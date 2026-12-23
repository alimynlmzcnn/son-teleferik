"""Yadigâr kızağı. Kullanım: Blender --background --python tools/blender/kizak.py [-- --hizli]
Kök: iki kızak altının zemine değdiği orta nokta, ön -Z."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ortak import *
H8 = lambda s: np.array([int(s[i:i + 2], 16) / 255 for i in (1, 3, 5)], F)
RX = .19

def damar(V, ek, to, r):
    """Ahşap: ek = (boy, en, kalınlık) eksenleri; damar çizgisi, budak, ezik"""
    b, e, k = (V @ np.asarray(x, F) for x in ek); n1 = gur(b * 2.2, e * 9, to, 1); hal = e * 95 + n1 * 5 + k * 40 + to * 7.3; bud = 0
    ri = np.random.default_rng(to); m = 0
    for _ in range(2): c = ri.uniform(b.min(), b.max()); d = ri.uniform(e.min(), e.max()); q = np.sqrt(((b - c) / 2.2) ** 2 + (e - d) ** 2); hal = hal + 7 * np.exp(-(q / .012) ** 2); m = np.maximum(m, np.exp(-(q / .0065) ** 2))
    h = np.abs(np.sin(hal)); lif = 1 - np.abs(gur(b * 7, e * 420, k * 420, to + 2)); lif2 = gur(b * 14, e * 150, k * 150, to + 3); cat = np.clip(1 - np.abs(gur(b * 3.1, e * 60, k * 60, to + 4)) * 14, 0, 1) * (gur(b * 5, e * 20, to, 5) > .1)
    ez = g3(V, 26, to + 6, 2); yer = -.0011 * h ** 3 - .0009 * lif ** 4 + .0010 * ez - .0022 * cat; L = .80 + .28 * (1 - h ** 2) + .16 * lif2 - .3 * lif ** 6 * .6 - .55 * cat + .16 * g3(V, 7, to + 7)
    renk = H8(r)[None] * L[:, None]; renk = renk + (H8('#2E1C10') - renk) * (m * .75)[:, None]; gri = yumusak(-.1, .7, g3(V, 9, to + 8, 3)); renk = renk + (H8('#9C8F7C') * L[:, None] - renk) * (gri * .5)[:, None]; return yer, renk
def tahta(c, h, ek, to, r, vok=.0021, egri=0, oyma=None):
    """Kutu tahta; köşeleri yuvarlanmış ve aşınmış"""
    c, h = v(*c), v(*h); as_ = lambda p: .0018 * g3(p, 45, to + 20)
    def sdf(p): q = p.copy(); q[:, 1] -= egri * (p[:, 0] ** 2) + .0016 * gur(p[:, 2] * 5, to, 0, 3); return kutu(q, c, h, min(.0055, h.min() * .8)) + as_(p)
    V, Q = ag(sdf, c - h - .008, c + h + .008, vok); N = normaller(V, Q); yer, renk = damar(V - c, ek, to, r); kos = np.sort(h - np.abs(V - c), 1)[:, 1]; ks = yumusak(.0065, .001, kos); renk = renk + (H8('#C9A77A') - renk) * (ks * .55 * (.6 + .4 * g3(V, 30, to + 9)))[:, None]
    if oyma is not None: o = oyma(V) * (N[:, 2] > .5); yer = yer - .0042 * o; renk = renk + (H8('#2A170B') - renk) * (np.clip(o * 1.25, 0, 1) * .9)[:, None]; k = np.clip(oyma(V, .0022) - o, 0, 1) * (N[:, 2] > .5); renk = renk + (H8('#D8B98C') - renk) * (k * .5)[:, None]
    return V + N * yer[:, None].astype(F), Q, renk
def egri():
    """Kızak ağzı orta çizgisi (z, y) ve yükseklik; arkadan öne"""
    P = [(z, .0) for z in np.linspace(.555, -.36, 30)]; P[0] = (.555, .006); a = np.linspace(0, 1, 40)[1:]; R = .150
    for t in a: f = t * math.radians(158); r = R * (1 - .06 * t); P.append((-.36 - r * math.sin(f) * 1.35, R - .0 - (R - 0) * math.cos(f) * (1 - .10 * t) + .0))
    return np.array(P, F)
EG = egri()
def serit(p, x0, yarim_en, ic, dis):
    """Eğri boyunca süpürülmüş dikdörtgen: ic..dis eğriden içeri doğru uzaklık"""
    q = p[:, [2, 1]]; en = np.full(len(p), 9., F); isr = np.zeros(len(p), F); ta = np.zeros(len(p), F); n = len(EG) - 1; L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(EG, axis=0), axis=1))])
    for i in range(n):
        a, b = EG[i], EG[i + 1]; d = b - a; l2 = float(d @ d); t = np.clip(((q - a) @ d) / l2, 0, 1); r = q - a - t[:, None] * d; u = np.linalg.norm(r, axis=1); m = u < en; en = np.where(m, u, en); c = d[0] * r[:, 1] - d[1] * r[:, 0]; isr = np.where(m, np.sign(-c), isr); ta = np.where(m, L[i] + t * math.sqrt(l2), ta)
    s = en * isr; T = ta / L[-1]; ds = dis * (1 - .52 * yumusak(.62, .95, T)) * (1 - .35 * yumusak(.05, 0, T)); w = np.stack([np.abs(p[:, 0] - x0) - yarim_en, np.maximum(ic - s, s - ds)], 1); d = np.linalg.norm(np.maximum(w, 0), axis=1) + np.minimum(w.max(1), 0); return d, s, ta, L[-1]
RAK = {'1': [[(.1, .72), (.45, 1), (.45, 0)], [(.12, 0), (.8, 0)]], '9': [[(.78, .62), (.5, .46), (.18, .56), (.12, .8), (.35, 1), (.68, .95), (.78, .7), (.74, .3), (.5, 0), (.2, .06)]], '7': [[(.08, .98), (.84, 1), (.38, 0)], [(.3, .5), (.72, .5)]], '4': [[(.62, 0), (.62, 1), (.06, .32), (.9, .32)]]}
def oyma(V, ek=0):
    d = np.full(len(V), 9., F); H, W = .040, .030
    for i, r in enumerate('1974'):
        for y in RAK[r]:
            for a, b in zip(y, y[1:]):
                f = lambda q: v((i - 2) * .041 + .006 + q[0] * W + .0015 * math.sin(i * 7 + q[1] * 5), .2385 - H / 2 + q[1] * H + .0012 * math.cos(i * 5 + q[0] * 6)); A, B_ = f(a), f(b); u = B_ - A; q = V[:, :2] - A; t = np.clip(q @ u / float(u @ u), 0, 1); d = np.minimum(d, np.linalg.norm(q - t[:, None] * u, axis=1) + .0007 * np.abs(t - .5) * 2)
    return yumusak(.0033 + ek, .0009 + ek, d)

def kilim_renk(u, w):
    """u: enine metre (-.5..), w: boyuna metre. Soluk kırmızı zemin, baklava ve şerit motifleri"""
    z = H8('#8E2F28'); kr, la, si, ha = H8('#D3C3A0'), H8('#2D3A55'), H8('#2B211D'), H8('#B07A2C'); R = np.repeat(z[None], len(u), 0); px = .0042; u, w = np.round(u / px) * px, np.round(w / px) * px
    wm = np.mod(w + .5, .26) - .13; b = np.abs(np.mod(u + .055, .11) - .055) / .055 + np.abs(wm) / .062
    for e, c in ((1.0, kr), (.84, la), (.58, ha), (.36, z), (.18, kr)): R[(b < e)] = c
    s = np.abs(np.abs(wm) - .098)
    for e, c in ((.026, si), (.021, kr), (.015, z)): R[s < e] = c
    zg = np.abs(np.mod(u, .034) - .017) * .7 - .006; R[(np.abs(np.abs(wm) - .098 + zg) < .0042)] = ha; R[np.abs(np.abs(wm) - .128) < .004] = la; k = np.abs(np.abs(u) - .187) < .007; R[k] = si; return R
def kilim():
    z0, z1 = -.115, .455
    def yuz(p): # kilimin orta yüzeyi: oturakta düz, yanlarda sarkar
        x = np.abs(p[:, 0]); dal = .0035 * gur(p[:, 0] * 14, p[:, 2] * 9, 0, 41) + .002 * gur(p[:, 0] * 30, p[:, 2] * 34, 0, 42); return x, dal
    def sdf(p):
        x, dal = yuz(p); ust = kutu(np.stack([x, p[:, 1], p[:, 2] * 0], 1), v(0, .15, 0), (.186, .1055, 9), .016) - dal * .8 - .003 * np.clip(gur(p[:, 2] * 16, x * 0 + np.sign(p[:, 0]), 0, 43), 0, 1) * yumusak(.21, .16, p[:, 1]); alt = .176 + .012 * gur(p[:, 2] * 6, np.sign(p[:, 0]), 0, 44)
        return np.maximum(np.maximum(np.abs(ust) - .0042, alt - p[:, 1]), np.maximum(z0 + .006 * gur(p[:, 0] * 12, 0, 0, 45) - p[:, 2], p[:, 2] - z1 - .006 * gur(p[:, 0] * 12, 3, 0, 45))) 
    V, Q = ag(sdf, (-.215, .15, z0 - .02), (.215, .285, z1 + .02), .0024); N = normaller(V, Q); x = V[:, 0]; uz = np.where(V[:, 1] > .24, x, np.sign(x) * (.186 + np.clip(.25 - V[:, 1], 0, .2))); R = kilim_renk(uz, V[:, 2] - .17)
    so = yumusak(-.4, .6, g3(V, 7, 46, 3)); R = R + (R.mean(1, keepdims=True) * 1.1 + .06 - R) * (.12 + .28 * so)[:, None]; R *= (.92 + .16 * np.abs(np.sin(V[:, 2] / .0042 * math.pi)) + .12 * g3(V, 90, 47))[:, None]; as_ = yumusak(.35, .7, g3(V, 12, 48, 3)); R = R + (H8('#A08F78') - R) * (as_ * .5)[:, None]
    yer = .0009 * np.abs(np.sin(V[:, 2] / .0042 * math.pi)); L = [(V + N * yer[:, None].astype(F), Q, R)]; ri = np.random.default_rng(5)
    for zz, yon in ((z0, -1), (z1, 1)): # saçaklar
        for xx in np.arange(-.178, .18, .0135):
            a = v(xx, .2475, zz - yon * .004); b = a + v(ri.uniform(-.006, .006), -.006, yon * .016); c = b + v(ri.uniform(-.008, .008), -.018 + ri.uniform(-.004, .002), yon * .012); f = lambda p: np.minimum(konik(p, a, b, .0036, .0032), konik(p, b, c, .0032, .0046)) - .0009 * np.abs(np.sin(p[:, 0] * 1600))
            V, Q = ag(f, np.minimum(a, c) - .012, np.maximum(a, c) + .012, .0020); L.append((V, Q, np.repeat((H8('#C4B493') * ri.uniform(.8, 1.05))[None], len(V), 0)))
    return L
def ip_bag(c, r, eks, to, tur=4, k=.0036):
    """Sarılı ip bağı: eks ekseni çevresinde dikdörtgen kesite sarım"""
    c = v(*c); L = []
    def sdf(p):
        q = p - c; i = [a for a in range(3) if a != eks]; w = np.stack([np.abs(q[:, i[0]]) - r[0] + .006, np.abs(q[:, i[1]]) - r[1] + .006], 1); d = np.linalg.norm(np.maximum(w, 0), axis=1) + np.minimum(w.max(1), 0) - .006; a = np.arctan2(q[:, i[1]], q[:, i[0]]); s = q[:, eks] / (2 * k) + a / (2 * math.pi); m = np.clip(np.round(s), -tur / 2, tur / 2); return np.hypot(d - k * .4, (s - m) * 2 * k) - k * (1 + .12 * np.sin(a * 24 + s * 9))
    e = np.full(3, max(r) + .02, F); e[eks] = (tur + 2) * k * 1.3; V, Q = ag(lambda p: sdf(p) * .8, c - e, c + e, .0019); return V, Q, H8('#A78D62')[None] * (1 + .15 * g3(V, 120, to) + .15 * g3(V, 25, to + 1))[:, None]

def yap(hizli):
    temizle(); X, Y, Z = v(1, 0, 0), v(0, 1, 0), v(0, 0, 1); A, D, I = [], [], []; W = '#8A6340'
    for s in (-1, 1):
        for ad in ('a', 'd'):
            f = (lambda p: serit(p, s * RX, .0125, .006, .082)) if ad == 'a' else (lambda p: serit(p, s * RX, .0105, .0, .0068)); V, Q = ag(lambda p: f(p)[0] - (.002 if ad == 'a' else .0004), (s * RX - .03, -.02, -.60), (s * RX + .03, .37, .59), .0021 if ad == 'a' else .0018); N = normaller(V, Q); _, u, ta, L = f(V)
            if ad == 'a':
                M = np.stack([ta, u, V[:, 0] - s * RX], 1); yer, r = damar(M, (X, Y, Z), 3 + s, W); ks = yumusak(.004, .0125, np.abs(M[:, 2])) * np.maximum(yumusak(.012, .006, u), yumusak(.060, .080, u)); r = r + (H8('#C7A375') - r) * (ks * .5)[:, None]; A.append((V + N * yer[:, None].astype(F), Q, r, np.stack([u + V[:, 0], ta], 1)))
            else:
                pas = yumusak(-.1, .5, g3(V, 24, 61, 3)); r = H8('#6E6C6A')[None] * (1 + .18 * gur(V[:, 0] * 500, ta * 6, 0, 62))[:, None]; r = r + (H8('#7A4526') * (1 + .3 * g3(V, 90, 63))[:, None] - r) * (pas * .75)[:, None]; D.append((V, Q, r, np.stack([V[:, 0], ta], 1)))
        for i, z in enumerate((.40, .06, -.28)):
            V, Q, r = tahta((s * RX, .142, z), (.0145, .068, .021), (Y, Z, X), 10 + i * 2 + s, W); A.append((V, Q, r, V[:, [2, 1]])); V, Q, r = ip_bag((s * RX, .197, z), (.0175, .0235), 1, 70 + i, 3); I.append((V, Q, r))
    for i, z in enumerate((.40, .06, -.28)): V, Q, r = tahta((0, .215, z), (.205, .0125, .0205), (X, Z, Y), 20 + i, W); A.append((V, Q, r, V[:, [2, 0]]))
    for i in range(5): x = (i - 2) * .0735; V, Q, r = tahta((x, .2365 + .0008 * (i % 2), .065 + .006 * ((i * 7) % 3 - 1)), (.0335, .0085, .455), (Z, X, Y), 30 + i, '#93693F' if i % 2 else '#84603E'); A.append((V, Q, r, V[:, [0, 2]]))
    cb = lambda p: np.hypot(p[:, 1] - .258, p[:, 2] + .478) - .0125 - np.maximum(np.abs(p[:, 0]) - 1, 0); V, Q = ag(lambda p: np.maximum(cb(p) + .001 * g3(p, 30, 5), np.abs(p[:, 0]) - .212), (-.225, .235, -.505), (.225, .285, -.450), .002); N = normaller(V, Q); yer, r = damar(V - v(0, .258, -.478), (X, Y, Z), 44, W); A.append((V + N * yer[:, None].astype(F), Q, r, V[:, [1, 0]]))
    for s in (-1, 1): I.append(ip_bag((s * .072, .258, -.478), (.0135, .0135), 0, 80 + s, 4)); I.append(ip_bag((s * .180, .258, -.478), (.0140, .0140), 0, 84 + s, 3))
    V, Q, r = tahta((0, .2375, .541), (.208, .036, .0095), (X, Y, Z), 51, '#8E6640', .0013, 0, oyma); arka = (V, Q, r, V[:, [1, 0]]); K = kilim(); uvsuz = lambda L: [(a, b, c, a[:, [0, 2]] + a[:, [1, 1]]) for a, b, c in L]
    P = [('ahsap', A, 7800, (.82, .1, 5), .45, 1.0), ('arka', [arka], 1500, (.8, .1, 5), .45, 2.0), ('demir', D, 900, (.42, 0, 4), .0, .5), ('kilim', uvsuz(K), 3400, (.95, .6, 3), .7, 1.15), ('ip', uvsuz(I), 2600, (.92, .3, 3), .4, .7)]; H = []
    from mathutils.kdtree import KDTree
    for ad, L, bu, mal, kar, onem in P:
        V, Q = birlestir([(a[0], a[1]) for a in L]); r = np.concatenate([a[2] for a in L]); u = np.concatenate([a[3] for a in L]); yo = nesne('y_' + ad, V, Q, np.clip(r, .015, .98)); lV, T = sadelestir(yo, bu); kd = KDTree(len(V)); [kd.insert(x, i) for i, x in enumerate(V.tolist())]; kd.balance(); yk = np.array([kd.find(x)[1] for x in lV.tolist()]); H.append(dict(ad=ad, yo=yo, V=lV, T=T, uv=u[yk], mal=mal, kar=kar, onem=onem, tit=(yumusak(.23, .18, lV[:, 1]) if ad == 'kilim' else np.zeros(len(lV))))); yaz(ad, 'üçgen', len(T))
    V = np.concatenate([q['V'] for q in H]); n0 = np.cumsum([0] + [len(q['V']) for q in H]); T = np.concatenate([q['T'] + n0[i] for i, q in enumerate(H)]); uv = uv_ac(V, T, np.concatenate([np.full(len(q['T']), q['onem']) for q in H])); f = 0; c = []
    for q in H: q['luv'] = uv[f:f + len(q['T'])]; f += len(q['T']); q['lo'] = alcak('a_' + q['ad'], q['V'], q['T'], q['luv']); c.append((q['yo'], q['lo'], .004))
    ir, inr = pisir(c, 1024 if hizli else 2048); g = Glb(); m = g.malzeme('kizak', g.doku(kaydet(ir, 'kr', 80)), g.doku(kaydet(inr, 'kn', 80))); ao = ao_hesapla(V, normaller(V, T), T, 16 if hizli else 48, .16); S = {x: [] for x in ('P', 'N', 'T', 'u0', 'u1', 'm1', 'm2')}
    for i, q in enumerate(H):
        ix = q['T'].reshape(-1); n = len(ix); Nl, Tl = teget(q['lo']); pu, sh, de = q['mal']
        for a, x in (('P', q['V'][ix]), ('N', Nl), ('T', Tl), ('u0', q['luv'].reshape(-1, 2)), ('u1', q['uv'][ix]), ('m1', np.tile([round(pu * 255), round(sh * 255), de, 0], (n, 1))), ('m2', np.stack([ao[n0[i]:n0[i + 1]][ix] * 255, np.full(n, q['kar'] * 255), q['tit'][ix] * 160, np.zeros(n)], 1).round())): S[a].append(x)
    C = {a: np.concatenate(x) for a, x in S.items()}; me = ag_ekle(g, 'kizak', m, C['P'], C['N'], C['T'], C['u0'], C['u1'], {'_MAL': C['m1'], '_MAL2': C['m2']}); g.j['scenes'][0]['nodes'] = [g.dugum(name='kizak', mesh=me, extras=dict(ip=[[-.072, .273, -.478], [.072, .273, -.478]]))]; g.yaz(os.path.join(VARLIK, 'kizak.glb'))
if __name__ == '__main__': yap('--hizli' in sys.argv)
