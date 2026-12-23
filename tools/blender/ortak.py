"""Ortak üretim araçları: sayısal hacim (SDF) -> yüksek çözünürlüklü ağ -> sadeleştirme -> UV -> pişirme -> GLB.
Bütün koordinatlar three.js uzayındadır (Y yukarı, ön -Z, metre). Blender yalnız ara adımlarda kullanılır."""
import json, math, os, struct, sys, time
import numpy as np
import bpy, openvdb
from mathutils import Vector
from mathutils.bvhtree import BVHTree

KOK = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
VARLIK = os.path.join(KOK, 'public', 'varlik')
F = np.float32
_t0 = time.time()
def yaz(*a): print('[%6.1f]' % (time.time() - _t0), *a, flush=True)

# ---------------------------------------------------------------- matematik
def v(*a): return np.array(a, F)
def birim(a): return a / (np.linalg.norm(a, axis=-1, keepdims=True) + 1e-9)
def yumusak(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def smin(a, b, k):
    h = np.clip(0.5 + 0.5 * (b - a) / k, 0, 1); return b * (1 - h) + a * h - k * h * (1 - h)
def smax(a, b, k): return -smin(-a, -b, k)
def _karma(x, y, z, t):
    h = (x.astype(np.uint32) * np.uint32(374761393)) ^ (y.astype(np.uint32) * np.uint32(668265263)) ^ (z.astype(np.uint32) * np.uint32(2147483647 - 1274126177)) ^ np.uint32((t * 1274126177) & 0xffffffff)
    h = (h ^ (h >> np.uint32(13))) * np.uint32(1274126177); h = (h ^ (h >> np.uint32(15))) * np.uint32(2246822519)
    return ((h ^ (h >> np.uint32(16))) & np.uint32(0xffffff)).astype(F) / F(0xffffff)
def gur(x, y, z, t=0):
    """Düzgün değer gürültüsü -1..1"""
    x, y, z = np.broadcast_arrays(np.asarray(x, F), np.asarray(y, F), np.asarray(z, F))
    xi, yi, zi = np.floor(x), np.floor(y), np.floor(z); fx, fy, fz = x - xi, y - yi, z - zi
    xi, yi, zi = xi.astype(np.int64), yi.astype(np.int64), zi.astype(np.int64)
    u, w, q = (g * g * g * (g * (g * 6 - 15) + 10) for g in (fx, fy, fz)); s = 0
    for a in (0, 1):
        for b in (0, 1):
            for c in (0, 1):
                s = s + _karma(xi + a, yi + b, zi + c, t) * (u if a else 1 - u) * (w if b else 1 - w) * (q if c else 1 - q)
    return s * 2 - 1
def fbm(x, y, z, o=3, t=0):
    s, g, n = 0, 0.5, 0
    for i in range(o): s = s + g * gur(x * 2.03 ** i, y * 2.03 ** i, z * 2.03 ** i, t + i * 17); n += g; g *= 0.5
    return s / n
def g3(p, f, t=0, o=2): return fbm(p[:, 0] * f, p[:, 1] * f, p[:, 2] * f, o, t)

# ---------------------------------------------------------------- SDF ilkelleri (p: N,3)
def kure(p, c, r): return np.linalg.norm(p - c, axis=1) - r
def elips(p, c, r, R=None):
    q = p - c
    if R is not None: q = q @ np.asarray(R, F)
    r = np.asarray(r, F); k0 = np.linalg.norm(q / r, axis=1); k1 = np.linalg.norm(q / (r * r), axis=1)
    return k0 * (k0 - 1) / np.maximum(k1, 1e-6)
def boy_t(p, a, b):
    d = b - a; return ((p - a) @ d) / float(d @ d)
def konik(p, a, b, ra, rb):
    t = np.clip(boy_t(p, a, b), 0, 1); return np.linalg.norm(p - a - t[:, None] * (b - a), axis=1) - (ra + (rb - ra) * t)
def kutu(p, c, h, r, R=None):
    q = p - c
    if R is not None: q = q @ np.asarray(R, F)
    q = np.abs(q) - (np.asarray(h, F) - r)
    return np.linalg.norm(np.maximum(q, 0), axis=1) + np.minimum(q.max(1), 0) - r
def ara_deger(x, xs, ys):
    """Yumuşak (monoton kübik Hermite) ara değer"""
    xs, ys = np.asarray(xs, float), np.asarray(ys, float); i = np.clip(np.searchsorted(xs, x) - 1, 0, len(xs) - 2)
    h = np.diff(xs); d = np.diff(ys) / h; m = np.zeros(len(xs)); m[0], m[-1] = d[0], d[-1]
    for k in range(1, len(xs) - 1): m[k] = 0 if d[k - 1] * d[k] <= 0 else 2 * d[k - 1] * d[k] / (d[k - 1] + d[k])
    t = np.clip((x - xs[i]) / h[i], 0, 1); t2, t3 = t * t, t * t * t
    return ((2 * t3 - 3 * t2 + 1) * ys[i] + (t3 - 2 * t2 + t) * h[i] * m[i] + (-2 * t3 + 3 * t2) * ys[i + 1] + (t3 - t2) * h[i] * m[i + 1]).astype(F)
def ag(sdf, lo, hi, vok):
    """Seyrek değerlendirme + OpenVDB çokgenleme. Döner: (V, Q)"""
    lo, hi = np.asarray(lo, float), np.asarray(hi, float); B = 8
    n = (np.ceil((hi - lo) / vok / B).astype(int) + 1) * B; nb = n // B
    g = np.stack(np.meshgrid(*[np.arange(k) for k in nb], indexing='ij'), -1).reshape(-1, 3)
    mer = (lo + (g * B + (B - 1) / 2) * vok).astype(F); d0 = sdf(mer); yari = vok * (B / 2) * 1.75 * 1.35
    A = np.where(d0 > 0, F(4), F(-4)).reshape(nb).repeat(B, 0).repeat(B, 1).repeat(B, 2).astype(F)
    sec = g[np.abs(d0) < yari]; ic = np.stack(np.meshgrid(*[np.arange(B)] * 3, indexing='ij'), -1).reshape(-1, 3)
    for k in range(0, len(sec), 2000):
        s = sec[k:k + 2000]; idx = (s[:, None] * B + ic[None]).reshape(-1, 3); d = sdf((lo + idx * vok).astype(F)) / vok
        A[idx[:, 0], idx[:, 1], idx[:, 2]] = np.clip(d, -4, 4)
    G = openvdb.FloatGrid(4.0); G.copyFromArray(A); P, T, Q = G.convertToPolygons(isovalue=0.0, adaptivity=0.0)
    return (P * vok + lo).astype(F), Q.astype(np.int64)
def birlestir(liste):
    V, Q, n = [], [], 0
    for a, b in liste: V.append(a); Q.append(b + n); n += len(a)
    return np.concatenate(V), np.concatenate(Q)
def normaller(V, Q):
    T = np.concatenate([Q[:, [0, 1, 2]], Q[:, [0, 2, 3]]]) if Q.shape[1] == 4 else Q
    n = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]); N = np.zeros_like(V)
    for k in range(3):
        for e in range(3): N[:, e] += np.bincount(T[:, k], n[:, e], len(V)).astype(F)
    return birim(N)
def komsu_ort(V, F_, X, tur=1, k=0.5):
    """Laplace yumuşatma (X: tepe başına veri)"""
    m = F_.shape[1]; a = F_.reshape(-1); b = np.roll(F_, -1, 1).reshape(-1); a, b = np.concatenate([a, b]), np.concatenate([b, a])
    der = np.maximum(np.bincount(a, minlength=len(V)), 1); X = X.astype(F)
    for _ in range(tur):
        S = np.stack([np.bincount(a, X[b, j], len(V)) for j in range(X.shape[1])], 1) / der[:, None]; X = (X * (1 - k) + S * k).astype(F)
    return X
def silindir_uv(p, a, eksen, on, r):
    """Metre cinsinden silindirik UV. on: u=0 karşısı dikiş olur."""
    eksen = birim(eksen); on = birim(on - eksen * float(on @ eksen)); yan = np.cross(eksen, on); q = p - a
    return np.stack([np.arctan2(q @ yan, q @ on) * r, q @ eksen], 1), 2 * math.pi * r

# ---------------------------------------------------------------- Blender köprüsü
def B(V): return np.stack([V[:, 0], -V[:, 2], V[:, 1]], 1)
def Bt(V): return np.stack([V[:, 0], V[:, 2], -V[:, 1]], 1)
def temizle():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene; s.render.engine = 'CYCLES'; s.cycles.samples = 1; s.cycles.device = 'CPU'
def nesne(ad, V, Fa, renk=None):
    m = bpy.data.meshes.new(ad); Fa = np.asarray(Fa); k = Fa.shape[1]
    m.vertices.add(len(V)); m.vertices.foreach_set('co', B(V).astype(F).ravel())
    m.loops.add(Fa.size); m.loops.foreach_set('vertex_index', Fa.astype(np.int32).ravel())
    m.polygons.add(len(Fa)); m.polygons.foreach_set('loop_start', np.arange(0, Fa.size, k, dtype=np.int32))
    m.update(calc_edges=True); m.polygons.foreach_set('use_smooth', np.ones(len(Fa), bool))
    if renk is not None:
        a = m.color_attributes.new('renk', 'FLOAT_COLOR', 'POINT'); a.data.foreach_set('color', np.concatenate([renk, np.ones((len(V), 1))], 1).astype(F).ravel())
    if m.validate(): yaz('UYARI: geçersiz ağ', ad)
    o = bpy.data.objects.new(ad, m); bpy.context.scene.collection.objects.link(o); return o
def oku(m):
    V = np.empty(len(m.vertices) * 3, F); m.vertices.foreach_get('co', V); m.calc_loop_triangles()
    T = np.empty(len(m.loop_triangles) * 3, np.int32); m.loop_triangles.foreach_get('vertices', T)
    return Bt(V.reshape(-1, 3)), T.reshape(-1, 3).astype(np.int64)
def ayikla(V, T):
    """Bozuk ve yinelenen üçgenleri, sahipsiz tepeleri atar"""
    a = np.linalg.norm(np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]), axis=1); T = T[a > 1e-9]
    _, i = np.unique(np.sort(T, 1), axis=0, return_index=True); T = T[np.sort(i)]; k = np.unique(T); e = np.zeros(len(V), np.int64); e[k] = np.arange(len(k)); return V[k], e[T]
def kirinti_at(V, T, enaz=0.012):
    """Köşegeni enaz metreden küçük kopuk parçaları siler"""
    e = np.arange(len(V))
    while True:
        y = e.copy(); m = e[T].min(1)
        for k in range(3): np.minimum.at(y, T[:, k], m)
        y = y[y]
        if (y == e).all(): break
        e = y
    lo, hi = np.full((len(V), 3), 9., F), np.full((len(V), 3), -9., F); np.minimum.at(lo, e, V); np.maximum.at(hi, e, V); iyi = np.linalg.norm(hi - lo, axis=1)[e] > enaz; n = int((~iyi).sum())
    if n: yaz('kırıntı tepe atıldı', n)
    return ayikla(V, T[iyi[T].all(1)])
def sadelestir(o, hedef):
    nt = sum(len(p.vertices) - 2 for p in o.data.polygons) if len(o.data.polygons) < 1000 else 2 * len(o.data.polygons)
    md = o.modifiers.new('sade', 'DECIMATE'); md.ratio = min(1, hedef / nt); md.use_collapse_triangulate = True
    e = o.evaluated_get(bpy.context.evaluated_depsgraph_get()); m = e.to_mesh(); r = oku(m); e.to_mesh_clear(); o.modifiers.remove(md); return ayikla(*r)
def uv_ac(V, T, agirlik, aci=72, bosluk=0.0012):
    """Tek nesnede akıllı açılım; agirlik: yüz başına ölçek (önemli parçaya fazla texel)."""
    o = nesne('uv', V, T); bpy.context.view_layer.objects.active = o; o.select_set(True)
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=math.radians(aci), island_margin=0.0, area_weight=0.3, correct_aspect=False)
    bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.average_islands_scale(); bpy.ops.object.mode_set(mode='OBJECT')
    u = np.empty(len(T) * 6, F); o.data.uv_layers.active.data.foreach_get('uv', u); u = u.reshape(-1, 2) * np.repeat(agirlik, 3)[:, None]
    o.data.uv_layers.active.data.foreach_set('uv', u.astype(F).ravel())
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.select_all(action='SELECT')
    bpy.ops.uv.pack_islands(rotate=True, scale=True, margin_method='ADD', margin=bosluk, shape_method='CONCAVE'); bpy.ops.object.mode_set(mode='OBJECT')
    o.data.uv_layers.active.data.foreach_get('uv', x := np.empty(len(T) * 6, F)); bpy.data.objects.remove(o); yaz('uv nan', int(np.isnan(x).sum())); return np.nan_to_num(x).reshape(-1, 3, 2)
def alcak(ad, V, T, uv):
    o = nesne(ad, V, T); l = o.data.uv_layers.new(name='UV'); l.data.foreach_set('uv', uv.astype(F).ravel()); return o
def teget(o):
    m = o.data; n = len(m.loops); m.calc_tangents(uvmap='UV'); N = np.empty(n * 3, F); T = np.empty(n * 3, F); s = np.empty(n, F)
    m.loops.foreach_get('normal', N); m.loops.foreach_get('tangent', T); m.loops.foreach_get('bitangent_sign', s)
    return Bt(N.reshape(-1, 3)), np.concatenate([Bt(T.reshape(-1, 3)), s[:, None]], 1)
def pisir(ciftler, boy, cikinti=0.012):
    """ciftler: [(yüksek, alçak)] -> (renk, normal) görüntüleri"""
    s = bpy.context.scene; s.render.bake.use_selected_to_active = True; s.render.bake.margin = 0; s.render.bake.use_clear = False
    im = {}
    for ad, dolgu in (('renk', (1, 0, 1, 1)), ('normal', (1, 0, 1, 1))):
        i = im[ad] = bpy.data.images.new(ad, boy, boy, alpha=False, float_buffer=False); i.colorspace_settings.name = 'Non-Color'; i.generated_color = dolgu
    m = bpy.data.materials.new('p'); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear()
    c = nt.nodes.new('ShaderNodeOutputMaterial'); e = nt.nodes.new('ShaderNodeEmission'); a = nt.nodes.new('ShaderNodeAttribute'); a.attribute_name = 'renk'
    nt.links.new(a.outputs['Color'], e.inputs['Color']); nt.links.new(e.outputs[0], c.inputs[0]); tx = nt.nodes.new('ShaderNodeTexImage'); nt.nodes.active = tx
    hepsi = [x for c_ in ciftler for x in c_[:2]]
    for o in hepsi: o.data.materials.append(m); o.hide_render = True
    for cift in ciftler:
        y, al = cift[:2]; y.hide_render = al.hide_render = False
        for o in bpy.data.objects: o.select_set(False)
        y.select_set(True); al.select_set(True); bpy.context.view_layer.objects.active = al
        ck = cift[2] if len(cift) > 2 else cikinti
        for ad, tur in (('renk', 'EMIT'), ('normal', 'NORMAL')):
            tx.image = im[ad]; bpy.ops.object.bake(type=tur, cage_extrusion=ck, max_ray_distance=ck * 2.6, margin=0, use_clear=False)
        y.hide_render = al.hide_render = True
    for i in im.values(): genislet(i, boy)
    return im['renk'], im['normal']
def genislet(i, boy, tur=12):
    """Boş texelleri komşu ada rengiyle doldurur (parçalar birbirinin üstüne taşmaz)"""
    A = np.empty(boy * boy * 4, F); i.pixels.foreach_get(A); A = A.reshape(boy, boy, 4); C = A[..., :3].copy(); D = ~((C[..., 0] > .99) & (C[..., 1] < .01) & (C[..., 2] > .99)); ort = C[D].mean(0)
    for _ in range(tur):
        T = np.zeros_like(C); n = np.zeros((boy, boy), F)
        for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0), (1, 1), (-1, -1), (1, -1), (-1, 1)): m = np.roll(D, (dy, dx), (0, 1)); T += np.roll(C, (dy, dx), (0, 1)) * m[..., None]; n += m
        y = ~D & (n > 0); C[y] = T[y] / n[y][:, None]; D = D | y
    C[~D] = ort; A[..., :3] = C; A[..., 3] = 1; i.pixels.foreach_set(A.ravel()); i.update()
def kaydet(im, ad, kalite=90):
    y = os.path.join(bpy.app.tempdir, ad + '.webp'); im.file_format = 'WEBP'; im.save(filepath=y, quality=kalite); return open(y, 'rb').read()
def dizi_goruntu(A, ad):
    """A: (h,w,3) 0..1, ilk satır üst"""
    h, w = A.shape[:2]; i = bpy.data.images.new(ad, w, h, alpha=False); i.colorspace_settings.name = 'Non-Color'
    i.pixels.foreach_set(np.concatenate([A[::-1], np.ones((h, w, 1))], 2).astype(F).ravel()); i.update(); return i
def ao_hesapla(V, N, T, isin=40, uzak=0.22, tohum=3):
    t = BVHTree.FromPolygons(V.tolist(), T.tolist()); r = np.random.default_rng(tohum); d = birim(r.normal(size=(isin, 3))); s = np.empty(len(V), F)
    for i in range(len(V)):
        n = N[i]; o = Vector((V[i] + n * 0.004).tolist()); a = 0.0; w = 0.0
        for k in d:
            c = float(k @ n); q = k if c > 0 else -k; c = abs(c); w += c; h = t.ray_cast(o, Vector(q.tolist()), uzak)
            if h[3] is not None: a += c * (1 - h[3] / uzak) ** 0.7
        s[i] = 1 - a / max(w, 1e-6)
    return s

# ---------------------------------------------------------------- GLB
class Glb:
    def __init__(s): s.b = bytearray(); s.j = dict(asset=dict(version='2.0', generator='son-teleferik'), scene=0, scenes=[dict(nodes=[])], nodes=[], meshes=[], accessors=[], bufferViews=[], materials=[], textures=[], images=[], samplers=[dict(magFilter=9729, minFilter=9987, wrapS=10497, wrapT=10497)])
    def gorus(s, veri, hedef=None):
        while len(s.b) % 4: s.b.append(0)
        g = dict(buffer=0, byteOffset=len(s.b), byteLength=len(veri)); s.b += veri
        if hedef: g['target'] = hedef
        s.j['bufferViews'].append(g); return len(s.j['bufferViews']) - 1
    def eris(s, A, tur, norm=False, hedef=34962):
        ct = {np.dtype('f4'): 5126, np.dtype('u1'): 5121, np.dtype('i1'): 5120, np.dtype('u2'): 5123, np.dtype('u4'): 5125}[A.dtype]
        a = dict(bufferView=s.gorus(A.tobytes(), hedef), componentType=ct, count=len(A), type=tur)
        if norm: a['normalized'] = True
        if tur == 'VEC3' and ct == 5126: a['min'] = A.min(0).tolist(); a['max'] = A.max(0).tolist()
        s.j['accessors'].append(a); return len(s.j['accessors']) - 1
    def ikili(s, X, Y, tur, norm=False):
        """İki özniteliği tek tepe arabelleğinde örer (WebGPU en çok 8 arabellek)"""
        bv = s.gorus(np.concatenate([X, Y], 1).tobytes(), 34962); b = X.shape[1] * X.itemsize; s.j['bufferViews'][bv]['byteStride'] = 2 * b; r = []
        for k in range(2):
            a = dict(bufferView=bv, byteOffset=k * b, componentType=5126 if X.dtype == F else 5121, count=len(X), type=tur)
            if norm: a['normalized'] = True
            s.j['accessors'].append(a); r.append(len(s.j['accessors']) - 1)
        return r
    def doku(s, webp):
        s.j['images'].append(dict(bufferView=s.gorus(webp), mimeType='image/webp')); s.j['textures'].append(dict(sampler=0, extensions=dict(EXT_texture_webp=dict(source=len(s.j['images']) - 1))))
        s.j['extensionsUsed'] = s.j['extensionsRequired'] = ['EXT_texture_webp', 'KHR_mesh_quantization']; return len(s.j['textures']) - 1
    def malzeme(s, ad, renk=None, normal=None):
        m = dict(name=ad, pbrMetallicRoughness=dict(metallicFactor=0, roughnessFactor=0.8))
        if renk is not None: m['pbrMetallicRoughness']['baseColorTexture'] = dict(index=renk)
        if normal is not None: m['normalTexture'] = dict(index=normal)
        s.j['materials'].append(m); return len(s.j['materials']) - 1
    def dugum(s, **k): s.j['nodes'].append(k); return len(s.j['nodes']) - 1
    def yaz(s, yol):
        while len(s.b) % 4: s.b.append(0)
        s.j['buffers'] = [dict(byteLength=len(s.b))]; s.j = {k: x for k, x in s.j.items() if x != []}
        j = json.dumps(s.j, separators=(',', ':'), ensure_ascii=False).encode(); j += b' ' * (-len(j) % 4); os.makedirs(os.path.dirname(yol), exist_ok=True)
        open(yol, 'wb').write(struct.pack('<III', 0x46546C67, 2, 28 + len(j) + len(s.b)) + struct.pack('<II', len(j), 0x4E4F534A) + j + struct.pack('<II', len(s.b), 0x004E4942) + bytes(s.b))
        yaz(os.path.basename(yol), '%.2f MB' % (os.path.getsize(yol) / 1e6))
def esle(sut):
    """Köşe (loop) verilerini ortak tepelere indirger. sut: [(dizi, hassasiyet)] -> (dizin, seçilen)"""
    K = np.concatenate([np.round(a.reshape(len(a), -1) / h).astype(np.int64) for a, h in sut], 1)
    _, i, t = np.unique(K, axis=0, return_index=True, return_inverse=True); sira = np.argsort(i); yer = np.empty_like(sira); yer[sira] = np.arange(len(i))
    return yer[t.reshape(-1)], i[sira]
def ag_ekle(g, ad, mal, P, N, Ta, uv0, uv1, ek, joint=None, w=None):
    """Loop başına veriler; ek: {ad: u8 Nx4}"""
    sut = [(P, 1e-5), (N, 2e-3), (Ta[:, 3:], 1), (uv0, 1e-5), (uv1, 1e-5)] + [(x.astype(F), 1) for x in ek.values()]
    I, s = esle(sut); f = lambda a: np.ascontiguousarray(a[s])
    at = dict(POSITION=g.eris(f(P).astype(F), 'VEC3'), NORMAL=g.eris(birim(f(N)).astype(F), 'VEC3'), TANGENT=g.eris(np.round(np.concatenate([birim(f(Ta)[:, :3]), f(Ta)[:, 3:]], 1) * 127).astype(np.int8), 'VEC4', True))
    at['TEXCOORD_0'], at['TEXCOORD_1'] = g.ikili(np.stack([f(uv0)[:, 0], 1 - f(uv0)[:, 1]], 1).astype(F), f(uv1).astype(F), 'VEC2')
    a, b = ek; at[a], at[b] = g.ikili(f(ek[a]).astype(np.uint8), f(ek[b]).astype(np.uint8), 'VEC4', True)
    if joint is not None:
        at['JOINTS_0'] = g.eris(f(joint).astype(np.uint8), 'VEC4')
        q = np.round(f(w) * 255).astype(np.int64); q[:, 0] += 255 - q.sum(1); at['WEIGHTS_0'] = g.eris(q.astype(np.uint8), 'VEC4', True)
    ix = g.eris(I.astype(np.uint16 if len(s) < 65535 else np.uint32), 'SCALAR', False, 34963); g.j['meshes'].append(dict(name=ad, primitives=[dict(attributes=at, indices=ix, material=mal)]))
    yaz(ad, 'üçgen', len(I) // 3, 'tepe', len(s)); return len(g.j['meshes']) - 1
