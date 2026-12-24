import * as THREE from 'three/webgpu';
import { A } from '../render/atmosfer';
import { ortakGurultu } from '../render/dokular';
import { parilti } from '../render/kar';
import { izDokusu } from './izdoku';
import { izStili } from './izstil';
import { bakis, IsikMalzeme, lambaIsigi, T, U } from './ortak';
const { abs, attribute, Break, cameraPosition, cameraViewMatrix, clamp, dFdx, dFdy, dot, exp, float, floor, Fn, fract, If, int, ivec2, length, log2, Loop, max, min, mix, normalize, normalView, positionGeometry, positionViewDirection, positionWorld, pow, property, select, sin, smoothstep, texture, textureLoad, uniform, varyingProperty, vec2, vec3, vec4 } = T;

/** Halka tampondaki satır, satır başına texel, enine arazi örneği, satır aralığı (m), örneklenen yarı genişlik (m) */
export const N = 1040, SUT = 15, KOL = 9, ARA = 0.25, YARI_EN = 1.26, YA = (2 * YARI_EN) / (KOL - 1);
/** Boyuna desenlerin ortak periyodu (m): bütün frekanslar 1/SAR'ın katıdır, uzun koşuda duyarlılık kaybolmaz */
const SAR = 64, f = (k: number) => k / SAR;
const ters = (x: any) => float(1).sub(x), can = (x: any, g: number) => exp(x.div(g).pow(2).negate());

/** İzin düz ve kaymalı kesiti (m). w: merkezden sağa metre, kirik: kenarı yer yer içeri ya da dışarı kaydıran pay. Köşe ve piksel aşaması aynı işlevi okur. */
const makro = (w: any, P: any, kirik: any, etek: any = float(0)) => {
  const a = abs(w), d = a.sub(P.yari).add(kirik).toVar(), sag = smoothstep(-0.02, 0.02, w).toVar(), B = mix(P.bL, P.bR, sag).toVar(), dis = mix(P.disL, P.disR, sag);
  const oluk = ters(smoothstep(0.019, 0.05, abs(d))), ic = ters(smoothstep(-0.1, -0.05, d)), sirt = smoothstep(0.024, P.S.max(1).mul(0.04).add(0.036), d).mul(exp(d.sub(P.S.max(1).mul(0.04).add(0.036)).max(0).div(B.mul(-0.042).sub(0.034).mul(P.S.mul(0.3).add(0.7)))));
  const duz = P.D.mul(oluk.mul(-0.043).sub(ic.mul(0.009))).add(P.S.mul(B.mul(sirt).mul(0.056).add(can(d.add(0.073), 0.022).mul(0.007))));
  // Kayma: iki demirin süpürdüğü geniş taban, dışarıda itilmiş kalın sırt, içeride kesik kenar
  const taban = ters(smoothstep(-0.02, 0.028, d)), duvar = smoothstep(-0.02, P.S.max(1).mul(0.05).add(0.045), d).mul(ters(smoothstep(P.S.max(1).mul(0.05).add(0.045), B.mul(0.15).add(0.17).add(P.S.max(1).mul(0.05)).sub(0.05), d.add(etek)))), kiyi = smoothstep(0, 0.03, d).mul(ters(smoothstep(0.035, 0.15, d)));
  const yan = P.D.mul(taban).mul(-0.04).add(P.S.mul(B).mul(mix(kiyi.mul(0.02), duvar.mul(0.108), dis)));
  const cukur = P.inis.mul(ters(smoothstep(P.yari.mul(0.5), P.yari.add(0.13), a))), h = mix(duz, yan, P.ky).sub(cukur.mul(0.075)).add(P.inis.mul(P.S).mul(sirt).mul(0.04)).mul(P.kur);
  return { d, B, h, oluk: oluk.mul(ters(P.ky)), ic: ic.mul(ters(P.ky)), taban: taban.mul(P.ky), tepe: mix(sirt, mix(kiyi.mul(0.5), duvar, dis), P.ky).mul(P.S).mul(B) };
};
const yay = (w: any, P: any) => w.add(T.sign(w).mul(smoothstep(0, 0.08, abs(w).sub(P.yari))).mul(P.S).mul(mix(float(0.05), float(0.09), P.ky))).toVar();
/** Kesit + kırık kar yığını. lod köşede yüksek tutulur ki ağ yalnız taşıyabileceği tümsekleri alsın. */
const kabartma = (D: any, gd: any, q: any, P: any, lod: any) => {
  // Doku yüzeyin yay uzunluğuyla gider: düşey izdüşüm dik yüzde topakları aşağı akan çizgilere çevirir
  const w = q.x, m = q.y, e = yay(w, P), a = texture(D, vec2(m.mul(f(50)), e.mul(0.78125).add(0.13))).level(lod), b = texture(D, vec2(m.mul(f(31)).add(0.37), e.mul(0.4844).add(0.41))).level(lod.sub(0.69).max(0)), y = texture(gd, vec2(m.mul(f(18)), w.mul(0.4))).level(lod.sub(3).max(0));
  const yg = a.r.mul(0.5).add(b.r.mul(0.5)).toVar(), k = makro(w, P, y.g.sub(0.5).mul(0.05).add(yg.sub(0.42).mul(0.018)), y.g.sub(0.5).mul(0.3).add(yg.sub(0.42).mul(0.12)));
  const yaka = smoothstep(0.012, 0.05, k.d).mul(ters(smoothstep(0.16, 0.36, k.d))), sac = smoothstep(0.05, 0.13, k.d).mul(ters(smoothstep(0.24, 0.66, k.d))), S = P.S.min(1.8), ezik = smoothstep(0.46, 0.64, y.b.mul(0.5).add(y.r.mul(0.5)));
  // Banda geri düşmüş kırıntılar ve hafif çökmeler ortayı da düz bırakmaz
  const h = k.h.add(yg.sub(0.42).mul(k.tepe.min(1.35).mul(0.042).add(yaka.mul(S).mul(0.021)).add(k.ic.mul(ezik).mul(0.014)).add(0.004)).add(b.a.mul(sac.mul(0.032).add(k.ic.mul(0.014)).mul(S))).add(y.r.sub(0.5).mul(k.ic.add(k.taban)).mul(0.03)).mul(P.kur)).toVar();
  return { k, h, a, b, y, yg, sac, ezik };
};

/** Işık modelini IsikMalzeme'den alır; üstüne gök yansımasını ve sokak lambasının ıslak zemindeki parıltısını ekler. */
class IzMalzeme extends IsikMalzeme {
  puruz: any = float(0.9); f0: any = float(0.02); parlak: any = float(1);
  setupEnvironment(b: any): any { return b.environmentNode ? new (THREE as any).EnvironmentNode(b.environmentNode) : null; }
  /** Temel malzeme normalNode'u okumaz; gök ve lamba ışığı kabartmayı görsün diye burada verilir */
  setupNormal(): any { return vec3((this as any).normalNode); }
  setupVariants() { T.roughness.assign(this.puruz); }
  setupLightingModel(): any {
    const m = super.setupLightingModel(), dogrudan = m.direct.bind(m), dolayli = m.indirect.bind(m);
    m.direct = (v: any) => { // sokak lambası: komşu karla aynı düz yayınım, üstüne ıslak parıltı
      if (v.lightNode?.light?.isDirectionalLight) { dogrudan(v); return; } const r = v.reflectedLight;
      r.directDiffuse.addAssign(v.lightColor.mul(this.ortam).mul(dot(normalView, v.lightDirection).mul(0.94).add(0.06).max(0)).div(Math.PI)); r.directSpecular.addAssign(v.lightColor.mul(yansima(v.lightDirection, positionViewDirection, normalView, this.puruz, this.f0)).mul(this.parlak));
    };
    m.indirect = (b: any) => { // Karis'in çözümsel çevre BRDF'si
      dolayli(b); const nv = dot(normalView, positionViewDirection).clamp(0, 1), r = this.puruz, r0 = ters(r), a = min(r0.mul(r0), T.exp2(nv.mul(-9.28))).mul(r0).add(r.mul(-0.0275).add(0.0425));
      b.context.reflectedLight.indirectSpecular.addAssign(b.context.radiance.mul(this.f0.mul(a.mul(-1.04).add(r.mul(-0.572)).add(1.04)).add(a.mul(1.04).add(r.mul(0.022)).sub(0.04)).max(0)).mul(this.parlak));
    };
    return m;
  }
}
/** GGX parlama (n·l dahil) */
const yansima = (L: any, V: any, n: any, puruz: any, f0: any) => {
  const H = normalize(L.add(V)), nl = dot(n, L).max(0), nv = dot(n, V).max(0.05), nh = dot(n, H).max(0), a = puruz.mul(puruz).max(0.02), a2 = a.mul(a), q = nh.mul(nh).mul(a2.sub(1)).add(1), k = a.mul(0.5);
  return a2.div(q.mul(q).mul(Math.PI)).mul(f0.add(ters(f0).mul(pow(ters(dot(V, H).max(0)), 5)))).mul(nl).div(nl.mul(ters(k)).add(k).mul(nv.mul(ters(k)).add(k)).mul(4));
};

/**
 * Satır verisi (RGBA32F). 0: x, z, sağ.x, sağ.z · 1: boyuna metre, demir yarı aralığı, imzalı kayma, kızağın eğikliği (cot) · 2: alfa (-1 kopuk), doğuş anı, fren, iniş
 * 3: derinlik, sırt, ıslaklık, örtücülük · 4: r, g, b, buz · 5: çamur, taş, ince kar, şehir · 6..14: arazi kotu, yanal eğim, boyuna eğim
 */
export function izMalzemesi(veri: THREE.DataTexture) {
  const bas = uniform(0), son = uniform(0), ayrinti = uniform(1), D = izDokusu(), gd = ortakGurultu();
  const vA = varyingProperty('vec4', 'izA'), vB = varyingProperty('vec4', 'izB'), vC = varyingProperty('vec4', 'izC'), vD = varyingProperty('vec4', 'izD'), vE = varyingProperty('vec4', 'izE'), vF = varyingProperty('vec4', 'izF'), vG = varyingProperty('vec4', 'izG'), vH = varyingProperty('vec4', 'izH');
  const param = (b: any, c: any, bL: any, bR: any, kur: any) => ({ yari: b.x, ky: abs(b.y), disR: smoothstep(-0.05, 0.05, b.y), disL: ters(smoothstep(-0.05, 0.05, b.y)), egik: b.z, fren: b.w, inis: c.x, D: c.y, S: c.z, bL, bR, kur });

  const konum = Fn(() => {
    const g = positionGeometry, t = g.z, s = bas.sub(attribute('sira', 'float')), rb = select(s.lessThan(0), s.add(N), s).toVar(), ra = select(rb.lessThan(0.5), float(N - 1), rb.sub(1)).toVar();
    const al = (x: any, r: any) => textureLoad(veri, ivec2(int(x), int(r)));
    const a1 = al(1, ra).toVar(), b1 = al(1, rb).toVar(), a2 = al(2, ra).toVar(), b2 = al(2, rb).toVar(), c0 = mix(al(0, ra), al(0, rb), t).toVar(), c1 = mix(a1, b1, t).toVar(), c3 = mix(al(3, ra), al(3, rb), t).toVar(), c2 = mix(a2.max(vec4(0, -1e9, 0, 0)), b2.max(vec4(0, -1e9, 0, 0)), t).toVar();
    const yan = normalize(vec3(c0.z, 0, c0.w)).toVar(), ile = vec3(yan.z, 0, yan.x.negate()), w = g.x.mul(c1.y).add(g.y).toVar(), m = c1.x.sub(floor(a1.x.div(SAR)).mul(SAR)).toVar();
    const jf = clamp(w.add(YARI_EN).div(YA), 0, KOL - 1.001), j = floor(jf).toVar(), jt = jf.sub(j), kot = mix(mix(al(j.add(6), ra), al(j.add(7), ra), jt), mix(al(j.add(6), rb), al(j.add(7), rb), jt), t).toVar();
    // Kızağın altında iz daha oluşuyor: öndeki uçta sıfır, arkada tam
    const kur = ters(smoothstep(son.sub(0.5), son.add(0.42), c1.x)).toVar();
    const nL = texture(gd, vec2(m.mul(f(4)), 0.23)).level(0), nR = texture(gd, vec2(m.mul(f(4)), 0.71)).level(0), yuk = mix(al(6, ra).w, al(6, rb).w, t).toVar(), sirtB = (n: any, y: any) => n.g.sub(0.5).mul(3.1).add(n.b.sub(0.5).mul(2.2)).add(0.9).mul(y.max(-0.35).add(1)).clamp(0.18, 1.9);
    const bL = sirtB(nL, yuk).toVar(), bR = sirtB(nR, yuk.negate()).toVar(), k = kabartma(D, gd, vec2(w, m), param(vec4(c1.y, c1.z, c1.w, c2.z), vec4(c2.w, c3.x, c3.y, c3.w), bL, bR, kur), float(3.2));
    const p0 = vec3(c0.x, kot.x, c0.y).add(yan.mul(w)).toVar(), n = normalize(vec3(0, 1, 0).sub(yan.mul(kot.y)).sub(ile.mul(kot.z))).toVar(), bak = cameraPosition.sub(p0).toVar(), uz = length(bak).toVar();
    const h = select(k.h.lessThan(0), k.h.mul(ters(smoothstep(20, 45, uz))), k.h.mul(ters(smoothstep(40, 120, uz).mul(0.6)))).toVar();
    // Köşe, bakış ışını üzerinde kameraya çekilir: ekrandaki yeri değişmez ama derinliği arazinin önüne geçer. Çukurun payı arazi düzlemine kadardır; böylece zeminin altındaki oluk da görünür.
    const cuk = h.negate().max(0), yk = dot(bak, n).max(0.3).toVar(), pay = float(0.027).sub(cuk.mul(0.12).min(0.005)).div(yk).min(0.06).max(smoothstep(25, 90, uz).mul(0.045)).add(cuk.div(yk.add(cuk)));
    // Demirler arazi kotunda durur; hemen arkada iz biraz yukarıdan başlar ki kızak kara gömülü görünsün
    const gom = smoothstep(son.sub(1.5), son.sub(0.35), c1.x).mul(ters(smoothstep(0.1, 0.42, abs(w).sub(c1.y)))).mul(c3.x.min(1)).mul(0.026), p = p0.add(vec3(0, h.add(gom.mul(kur)), 0)).toVar();
    vA.assign(vec4(w, m, k.h, c2.x)); vB.assign(vec4(c1.y, c1.z, c1.w, c2.z)); vC.assign(vec4(c2.w, c3.x, c3.y, c3.w)); vD.assign(mix(al(4, ra), al(4, rb), t)); vE.assign(mix(al(5, ra), al(5, rb), t)); vF.assign(vec4(bL, bR, c3.z, c2.y)); vG.assign(vec4(n, c1.x)); vH.assign(vec4(yan.x, yan.z, kur, 0));
    return select(b2.x.lessThan(-0.5), cameraPosition.sub(vec3(0, 9999, 0)), p.add(cameraPosition.sub(p).mul(pay)));
  });

  const oN = property('vec3', 'izN'), oAlb = property('vec3', 'izAlb'), oAo = property('vec3', 'izAo'), oGol = property('float', 'izGol'), oPuruz = property('float', 'izPuruz'), oParlak = property('float', 'izParlak'), oGecir = property('float', 'izGecir'), oIsik = property('vec3', 'izIsik'), oPar = property('float', 'izPar');
  const renk = Fn(() => {
    const w0 = vA.x, m0 = vA.y, uz = length(positionWorld.sub(cameraPosition)).toVar(), V = bakis().toVar(), yan = normalize(vec3(vH.x, 0, vH.y)).toVar(), ile = vec3(yan.z, 0, yan.x.negate()).toVar(), nT = normalize(vG.xyz).toVar();
    const ax = vec2(dFdx(w0), dFdx(m0)).toVar(), ay = vec2(dFdy(w0), dFdy(m0)).toVar(), ayak = max(length(ax), length(ay)).max(1e-4).toVar(), kucuk = abs(ax.x.mul(ay.y).sub(ax.y.mul(ay.x))).div(ayak).max(1e-4).toVar(), lod = log2(ayak.mul(kucuk).sqrt().div(0.0025)).max(0).toVar();
    const P = param(vB, vC, vF.x, vF.y, vH.z), islak = vF.z, buz = vD.w, cam = vE.x, tas = vE.y, inceK = vE.z, sehir = vE.w;
    const doku = (x: any, y: any, l: any) => texture(D, vec2(x, y)).level(l), sis = ters(smoothstep(0.012, 0.03, ayak)).toVar();
    // Bütün ayrıntıyla yükseklik
    const kaba = (q: any) => kabartma(D, gd, q, P, lod);
    const tam = (q: any) => {
      const s = kaba(q), { k, y, a } = s, w = q.x, m = q.y, c = texture(D, vec2(m.mul(f(14)).add(0.11), w.mul(0.78125).add(0.5))).level(lod);
      const tek = (x: any) => fract(sin(floor(x).mul(12.9898)).mul(43758.5453)), dis = (x: any, u: number) => { const t = fract(x); return smoothstep(0, u, t).mul(ters(smoothstep(u + 0.04, 1, t))).mul(tek(x).mul(0.75).add(0.25)); };
      const dal = sin(m.mul(2 * Math.PI * f(1088)).add(w.mul(w).mul(38)).add(y.g.mul(21)).add(y.r.mul(9))).mul(0.5).add(0.5), tir = dis(m.sub(w.mul(P.egik)).mul(f(512)).add(y.g.mul(4.2)).add(y.r.mul(2.6)), 0.66), frn = dis(m.mul(f(704)).add(y.g.mul(3)).add(w.mul(w).mul(3)), 0.58);
      const h = s.h.add(c.b.sub(0.87).mul(k.oluk.mul(0.006).add(k.taban.mul(0.022)).add(k.ic.mul(0.0035)))
        .add(dal.mul(k.ic).mul(sis).mul(smoothstep(0.4, 0.62, y.r)).mul(0.0046))
        .add(tir.sub(0.2).mul(k.taban).mul(sis).mul(smoothstep(0.41, 0.59, y.b.mul(0.5).add(y.r.mul(0.5)))).mul(0.02))
        .add(frn.sub(0.22).mul(P.fren).mul(ters(smoothstep(0.02, 0.07, k.d))).mul(k.ic.mul(-0.45).add(1)).mul(sis).mul(0.021))
        .add(a.g.sub(0.5).mul(mix(float(0.0036), float(0.0008), k.oluk))).mul(P.D.min(1).max(P.S.min(1))).mul(P.kur)).toVar();
      return { ...s, h, c, dal, tir };
    };
    const orta = (q: any) => { const l = lod.add(0.6), e = yay(q.x, P), a = texture(D, vec2(q.y.mul(f(50)), e.mul(0.78125).add(0.13))).level(l), b = texture(D, vec2(q.y.mul(f(31)).add(0.37), e.mul(0.4844).add(0.41))).level(l), yg = a.r.mul(0.5).add(b.r.mul(0.5)), k = makro(q.x, P, yg.sub(0.42).mul(0.018)), sac = smoothstep(0.05, 0.13, k.d).mul(ters(smoothstep(0.24, 0.66, k.d))); return k.h.add(yg.sub(0.42).mul(k.tepe.min(1.35).mul(0.042).add(0.006)).add(b.a.mul(sac).mul(P.S.min(1.8)).mul(0.032)).mul(P.kur)); };
    // Kabartma içinde bakış ışınının değdiği yer
    const p = vec2(w0, m0).toVar(), vt = vec3(dot(V, yan), dot(V, ile), dot(V, nT)).toVar();
    If(uz.lessThan(ayrinti.mul(9)), () => {
      const G = P.S.mul(max(P.bL, P.bR)).mul(0.018).add(0.012).toVar(), yol = vt.xy.div(vt.z.negate().max(0.14)).toVar(), z = vA.z.add(G).toVar(), ho = vA.z.toVar(), ad = G.mul(2 / 9).toVar();
      Loop(9, () => {
        z.subAssign(ad); const q = vec2(w0, m0).add(yol.mul(vA.z.sub(z))).toVar(), h = kaba(q).h;
        If(h.greaterThanEqual(z), () => { const a = h.sub(z), b = z.add(ad).sub(ho).max(0); p.assign(vec2(w0, m0).add(yol.mul(vA.z.sub(z.add(ad.mul(a.div(a.add(b).max(1e-5)))))))); Break(); });
        ho.assign(h);
      });
    });
    const K = tam(p), h0 = K.h, d = K.k.d, ew = max(kucuk.mul(0.8), 0.0035).toVar(), em = max(ayak.mul(0.5), 0.005).toVar();
    const eg = vec2(tam(p.add(vec2(ew, 0))).h.sub(h0).div(ew), tam(p.add(vec2(0, em))).h.sub(h0).div(em)).clamp(-3, 3).mul(ters(smoothstep(50, 150, uz).mul(0.6))).toVar(); eg.divAssign(length(eg).mul(0.3).add(1)); // kar yığını dik durmaz, dik yüz folyo gibi parlamasın
    const n = normalize(nT.sub(yan.mul(eg.x)).sub(ile.mul(eg.y))).toVar(); oN.assign(n);
    // Örtülme: iki yana ufuk açısı
    const ufk = (y: number) => { const e = (x: number) => makro(p.x.add(x * y), P, float(0)).h.sub(h0).div(x), t = max(max(e(0.03), e(0.08)), max(e(0.18), 0)).toVar(); return t.div(t.mul(t).add(1).sqrt()); };
    const ao = ters(ufk(1).add(ufk(-1)).mul(0.5)).mul(K.yg.mul(0.55).add(0.72)).clamp(0.26, 1).toVar();
    // Güneşin alçaktan yalayan ışığında kabartmanın kendi gölgesi
    const L = A.gunesYon, lt = vec3(dot(L, yan), dot(L, ile), dot(L, nT)).toVar(), lh = length(lt.xy).max(0.05).toVar(), ly = lt.xy.div(lh).toVar(), egL = lt.z.max(0.075).div(lh).toVar(), ort = float(0).toVar(), sm = float(0.008).toVar();
    Loop(8, () => { const q = p.add(ly.mul(sm)); ort.assign(max(ort, orta(q).sub(h0).sub(sm.mul(egL)).div(sm.mul(0.11).add(0.003)))); sm.mulAssign(1.75); });
    oGol.assign(ters(smoothstep(0, 1, ort)));
    // --- Renk ---
    const taze = vec3(0.88, 0.905, 0.945), cu = clamp(h0.mul(-22), 0, 1).toVar(), tp = clamp(h0.mul(26), 0, 1).toVar(), sikis = K.k.ic.add(K.k.taban).add(K.k.oluk).clamp(0, 1).toVar(), leke = K.y.b.mul(0.5).add(K.y.r.mul(0.5)).toVar();
    const buzlu = smoothstep(0.47, 0.6, K.y.r).mul(K.k.oluk.add(K.k.taban.mul(0.4)).add(K.k.ic.mul(0.12))).mul(ters(max(max(cam, tas), sehir))).toVar();
    let c: any = vD.xyz.mul(K.y.g.mul(0.26).add(0.87)).mul(mix(vec3(1), vec3(0.88, 0.94, 0.99), sikis)); c = c.mul(mix(vec3(1), vec3(0.84, 0.91, 0.985), cu)); c = mix(c, vec3(0.42, 0.57, 0.72), buzlu.mul(0.72));
    c = mix(c, mix(taze, vD.xyz, max(cam, sehir.mul(0.5)).mul(0.75)), tp.max(K.b.a.mul(2).min(1)).mul(0.88)).mul(K.a.g.sub(0.5).mul(0.1).add(1));
    // İnce karda alttan çakıl çıkar, savrulan parçaların bir kısmı taştır; çamura kar karışır; şehirde demir asfaltı açar
    const cakil = mix(vec3(0.075, 0.055, 0.042), vec3(0.24, 0.205, 0.18), K.a.r.mul(K.a.g.mul(0.6).add(0.6))), acik = max(sikis.mul(smoothstep(0.47, 0.58, leke)).mul(smoothstep(0.25, 0.5, K.a.r).mul(0.6).add(0.4)), K.b.a.mul(2.4).min(1).mul(smoothstep(0.45, 0.5, K.y.g)));
    c = mix(c, cakil, inceK.mul(acik).mul(0.9)); c = mix(c, taze.mul(0.8), cam.mul(smoothstep(0.52, 0.62, K.yg)).mul(ters(sikis)).mul(0.6)); c = mix(c, vec3(0.03, 0.021, 0.015), cam.mul(K.k.oluk.max(K.k.taban.mul(0.7))).mul(0.75));
    const asf = sehir.mul(K.k.oluk.add(K.k.taban.mul(smoothstep(0.42, 0.6, leke)))).clamp(0, 1).toVar(); c = mix(c, vec3(0.045, 0.047, 0.054), asf.mul(0.86));
    // --- Örtücülük ---
    const icte = ters(smoothstep(0.045, 0.085, d)), yuk = smoothstep(0.0025, 0.009, h0), tuy = texture(gd, vec2(m0.add(abs(p.x).mul(1.7)).mul(f(26)), abs(p.x).mul(0.3).add(0.4))).toVar(), sv = ters(smoothstep(0.06, 0.72, d)).toVar();
    const toz = sv.mul(sv).mul(smoothstep(0.34, 0.66, tuy.r.mul(0.6).add(tuy.b.mul(0.4)))).mul(P.S.min(1)).mul(ters(cam)).mul(0.75);
    // Buzda ve taşta kabartma yok: çoklu kıl çizik, çatlak, sürtme tozu
    const kil = texture(D, vec2(p.y.mul(f(11)), p.x.mul(1.9).add(0.2))).level(lod.sub(0.5).max(0)).b, bant = ters(smoothstep(0.018, 0.05, abs(d))).toVar(), ic2 = ters(smoothstep(-0.01, 0.04, d)), kc = smoothstep(0.12, 0.55, ters(kil)).toVar();
    const catlak = ters(smoothstep(0.006, 0.022, abs(K.y.b.sub(0.5)))).mul(ters(smoothstep(0.05, 0.2, abs(d)))).mul(smoothstep(0.5, 0.6, K.y.r));
    const bA = max(max(kc.mul(max(bant, ic2.mul(P.ky))), bant.mul(K.a.g.mul(0.5).add(0.12))), max(catlak.mul(0.7), ters(smoothstep(0.02, 0.24, d)).mul(smoothstep(0.02, 0.05, d)).mul(smoothstep(0.55, 0.8, K.a.g)).mul(0.4)));
    const genis = ters(smoothstep(0.03, 0.085, abs(d))), tA = max(genis, ic2.mul(P.ky).mul(0.8)).mul(smoothstep(0.36, 0.56, K.y.b.mul(0.45).add(K.a.g.mul(0.35)).add(K.y.g.mul(0.2)))).mul(0.9), surt = bant.mul(kc).mul(tas).mul(0.8);
    c = mix(c, vec3(0.05, 0.05, 0.056), surt); oAlb.assign(c);
    const bit = ters(smoothstep(200, 250, son.sub(vG.w))), alfa = max(max(max(icte.mul(vC.w), yuk.mul(P.S.min(1))), toz), max(bA.mul(buz), max(tA, surt.mul(0.7)).mul(tas))).mul(vA.w).mul(bit).mul(smoothstep(0, 0.4, vH.z)).clamp(0, 1).toVar();
    // --- Stil ---
    const st = izStili({ m: vG.w.add(p.y.sub(m0)), u: p.x.div(P.yari.add(0.2)).clamp(-1, 1), yas: U.saat.sub(vF.w), kayma: P.ky, yer: positionWorld }); oAlb.assign(mix(oAlb, st.renk.xyz, st.renk.w)); oIsik.assign(st.isik);
    oAo.assign(pow(vec3(ao), vec3(1.25, 0.95, 0.68)));
    oPuruz.assign(mix(mix(float(0.88), float(0.34), K.k.oluk.max(K.k.taban.mul(0.6)).max(sikis.mul(0.35))), float(0.2), max(buzlu, max(islak.mul(max(cu, asf)), buz.mul(0.4))))); oParlak.assign(ao.sqrt().mul(mix(float(0.4), float(1.25), max(K.k.oluk, max(buzlu, islak.mul(sikis))))));
    oGecir.assign(tp.mul(ters(max(max(cam, tas), sehir.mul(0.7))))); oPar.assign(parilti(positionWorld, uz).mul(ters(max(max(cam, tas), sehir))).mul(mix(float(0.2), float(0.7), tp)));
    return vec4(oAlb, alfa);
  });

  const m = new IzMalzeme({ transparent: true, depthWrite: true, alphaTest: 0.012 });
  m.positionNode = konum(); m.colorNode = renk(); m.normalNode = normalize(cameraViewMatrix.mul(vec4(oN, 0)).xyz);
  m.puruz = oPuruz; m.parlak = oParlak; m.f0 = float(0.03);
  const gyat = normalize(vec3(A.gunesYon.x, 0.35, A.gunesYon.z));
  m.yanit = () => { const nl = dot(oN, A.gunesYon), v = bakis();
    return oAlb.mul(nl.mul(0.9).add(0.1).max(0)).div(Math.PI).mul(oGol).add(oAlb.mul(vec3(1, 0.86, 0.72)).mul(oGecir).mul(pow(max(dot(v, A.gunesYon), 0), 5)).mul(0.07)).add(vec3(1).mul(yansima(A.gunesYon, v.negate(), oN, oPuruz, float(0.03))).mul(oParlak).mul(oGol)).add(vec3(oPar.mul(3)).mul(oGol)); };
  m.ortam = oAlb.mul(oAo).mul(dot(oN, gyat).mul(0.42).add(0.8).max(0.3)); m.ek = oAlb.mul(lambaIsigi(positionWorld)).mul(0.35).add(oIsik);
  return { m, bas, son, ayrinti };
}
