import * as THREE from 'three/webgpu';
import { ortakGurultu } from '../render/dokular';
import { havaKari, IsikMalzeme, T, U } from './ortak';
import { perdeDoku } from './puskurme-doku';
const { attribute, cameraPosition, cross, dot, exp, float, length, mix, normalize, positionGeometry, pow, sin, smoothstep, step, texture, varying, vec2, vec3, vec4 } = T;

/** Bir kolonun verisi: x y z t0 | uç hızı X Z Y, güç | taşıma X Z, burun X Z | zemin kotu, eğim X Z, iz metresi | r g b, parça no */
export const KOLON = 20;
const SIRA = 9, YAN = 112, HALKA = 42, HALKA_SAY = 3;
/** Kat: yatay hız, dikey hız, sürtünme, çekim | demir boyunca kayma, alfa, ömür, rüzgâr payı | doku sıklığı, doku kayması, tül payı, uç eğrisi */
const KATLAR = [
  [1, 1, 1.9, 8.8, 0, 1, 0.78, 0.12, 1 / 3, 0, 0, 1.3],
  [0.84, 1.24, 2.9, 4.8, -0.2, 0.7, 1.0, 0.5, 1 / 3, 0.41, 1, 1.12],
  [1.16, 0.62, 2.2, 8.8, 0.4, 0.75, 0.55, 0.1, 1 / 2, 0.73, 0.1, 1.5],
];
/** Halka tampondaki bir parça: soldaki demir, sağdaki demir ya da iniş halkası */
export interface Serit { bas: number; n: number; c: number; no: number; acik: boolean; birik: number; m: number; ilk: number; say: number }
/**
 * Demirden çıkan kar perdesi. CPU yalnız doğan kolonu yazar; her kolon uçana kadar kendi yörüngesini vertex aşamasında çizer, komşu kolonlar arası dolu yüzeydir.
 * Böylece yüzlerce üst üste kabarcık yerine ekranı bir iki kez örten tek bir yüzey olur: tek topak görünmez, dolu alan ucuz kalır.
 */
export class Perde {
  mesh: THREE.Mesh; readonly sol: Serit; readonly sag: Serit; private halkalar: Serit[] = []; private hi = 0; private no = 1;
  private n = YAN * 2 + HALKA * HALKA_SAY; private v = new Float32Array(this.n * KOLON * 2); private tampon: THREE.InstancedInterleavedBuffer; private geo = new THREE.InstancedBufferGeometry();
  constructor() {
    const ser = (bas: number, n: number): Serit => ({ bas, n, c: 0, no: 0, acik: false, birik: 0, m: 0, ilk: -1, say: 0 });
    this.sol = ser(0, YAN); this.sag = ser(YAN, YAN); for (let i = 0; i < HALKA_SAY; i++) this.halkalar.push(ser(YAN * 2 + i * HALKA, HALKA));
    const P: number[] = [], K: number[][] = [[], [], []], I: number[] = [], g = this.geo;
    KATLAR.forEach((k, j) => {
      const o = P.length / 3;
      for (let i = 0; i < SIRA; i++) for (let e = 0; e < 2; e++) { P.push(e, i / (SIRA - 1), j); for (let q = 0; q < 3; q++) K[q].push(...k.slice(q * 4, q * 4 + 4)); }
      for (let i = 0; i < SIRA - 1; i++) { const a = o + i * 2; I.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); }
    });
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); K.forEach((k, j) => g.setAttribute('pK' + j, new THREE.Float32BufferAttribute(k, 4))); g.setIndex(I);
    this.bosalt(); this.tampon = new THREE.InstancedInterleavedBuffer(this.v, KOLON * 2); this.tampon.setUsage(THREE.DynamicDrawUsage);
    for (let j = 0; j < 10; j++) g.setAttribute('pV' + j, new THREE.InterleavedBufferAttribute(this.tampon, 4, j * 4)); g.instanceCount = this.n;
    this.mesh = new THREE.Mesh(g, malzeme()); this.mesh.name = 'puskurmePerde'; this.mesh.frustumCulled = false; this.mesh.receiveShadow = true; this.mesh.renderOrder = 6.5;
  }
  private bosalt() { this.v.fill(0); for (let i = 0; i < this.n * 2; i++) { this.v[i * KOLON + 3] = -1e4; this.v[i * KOLON + 19] = -1 - i; } }
  temizle() { this.bosalt(); for (const s of [this.sol, this.sag, ...this.halkalar]) { s.c = s.say = 0; s.ilk = -1; s.acik = false; s.birik = 0; } this.tampon.clearUpdateRanges(); this.tampon.addUpdateRange(0, this.v.length); this.tampon.needsUpdate = true; }
  /** Yeni parça: önceki kolonlarla arasında yüzey çizilmez */
  ac(s: Serit) { s.no = this.no++; s.acik = true; s.birik = 0; this.ilerle(s); }
  ilerle(s: Serit) { s.c = (s.c + 1) % s.n; }
  /** Etkin kolonu yazar: kendi parçasının başı, önceki parçanın sonu */
  yaz(s: Serit, k: Float32Array) {
    k[19] = s.no; const v = this.v, a = (s.bas + s.c) * KOLON * 2, b = (s.bas + (s.c - 1 + s.n) % s.n) * KOLON * 2 + KOLON;
    for (let i = 0; i < KOLON; i++) v[a + i] = v[b + i] = k[i];
    if (s.ilk < 0) { s.ilk = s.c; s.say = 1; } else s.say = Math.min(s.n, ((s.c - s.ilk + s.n) % s.n) + 1);
  }
  /** Düşük kalitede en altta süpüren kat çizilmez */
  oranAyarla(o: number) { this.geo.setDrawRange(0, (o < 0.5 ? 2 : KATLAR.length) * (SIRA - 1) * 6); }
  halka(): Serit { const s = this.halkalar[this.hi = (this.hi + 1) % HALKA_SAY]; this.ac(s); return s; }
  static readonly HALKA_BOY = HALKA - 2;
  yukle() { this.yukle1(this.sol); this.yukle1(this.sag); for (let i = 0; i < HALKA_SAY; i++) this.yukle1(this.halkalar[i]); }
  private yukle1(s: Serit) {
    if (s.ilk < 0) return; const w = KOLON * 2, t = this.tampon, a = (s.ilk - 1 + s.n) % s.n, n = Math.min(s.n, s.say + 1);
    if (a + n <= s.n) t.addUpdateRange((s.bas + a) * w, n * w); else { t.addUpdateRange((s.bas + a) * w, (s.n - a) * w); t.addUpdateRange(s.bas * w, (a + n - s.n) * w); }
    t.needsUpdate = true; s.ilk = -1; s.say = 0;
  }
}
function malzeme(): THREE.Material {
  const al = (o: number) => ({ a: attribute('pV' + o, 'vec4'), b: attribute('pV' + (o + 1), 'vec4'), c: attribute('pV' + (o + 2), 'vec4'), d: attribute('pV' + (o + 3), 'vec4'), e: attribute('pV' + (o + 4), 'vec4') });
  const A = al(0), B = al(5), uc = positionGeometry.x, sira = positionGeometry.y, K = attribute('pK0', 'vec4'), L = attribute('pK1', 'vec4'), M = attribute('pK2', 'vec4');
  /** Kolonun v sırasının şimdiki yeri; w: zeminden yükseklik */
  const yer = (o: typeof A, v: any) => {
    const yas = U.saat.sub(o.a.w).max(0), k = K.z, E = float(1).sub(exp(k.mul(yas).negate())).div(k), W = U.ruzgar.mul(L.w), y = v.mul(0.88).add(0.12).mul(K.x), t = v.mul(0.5).add(0.5);
    const hiz = vec3(o.b.x.mul(y).add(o.c.x.mul(t)), o.b.z.mul(pow(v, M.w)).mul(K.y), o.b.y.mul(y).add(o.c.y.mul(t))).sub(W), m = o.d.w;
    // Savrulma: yüzey düz kâğıt gibi durmasın, yaşlandıkça dalgalansın
    const sv = vec3(sin(m.mul(2.3).add(yas.mul(6)).add(L.x.mul(9))), sin(m.mul(3.4).sub(yas.mul(7)).add(v.mul(4))).mul(0.55), sin(m.mul(1.7).add(yas.mul(5)).add(L.x.mul(5)).add(2))).mul(yas.mul(v.mul(0.8).add(0.2)).mul(0.22));
    const p = o.a.xyz.add(vec3(o.c.z, 0, o.c.w).mul(L.x)).add(hiz.mul(E)).add(W.mul(yas)).add(sv).sub(vec3(0, K.w.div(k).mul(yas.sub(E)), 0)), z = o.d.x.add(o.d.y.mul(p.x.sub(o.a.x))).add(o.d.z.mul(p.z.sub(o.a.z)));
    return vec4(p.x, p.y.max(z.add(0.015)), p.z, p.y.sub(z));
  };
  const pA = yer(A, sira).toVar(), pB = yer(B, sira).toVar(), p = mix(pA, pB, uc).toVar(), dv = 0.07, pd = mix(yer(A, sira.add(dv)), yer(B, sira.add(dv)), uc), yas = U.saat.sub(mix(A.a.w, B.a.w, uc)).max(0), n = yas.div(L.z);
  // Ayrı parçalar, halka tamponun dikişi ve ömrü bitenler tek noktaya çöker: alan üretmez
  const acik = step(A.e.w.sub(B.e.w).abs(), 0.5).mul(step(A.a.w, B.a.w.add(1e-4))).mul(step(U.saat.sub(B.a.w), L.z)), gor = p.xyz.sub(cameraPosition), uzak = length(gor).max(0.01);
  const yuz = normalize(cross(pB.xyz.sub(pA.xyz).add(vec3(1e-4, 0, 0)), pd.xyz.sub(p.xyz).add(vec3(0, 1e-4, 0)))), aci = dot(yuz, gor.div(uzak)).abs(); // yandan bakınca kâğıt kenarı görünmesin
  const guc = mix(A.b.w, B.b.w, uc).mul(L.y).mul(smoothstep(1.4, 5.5, uzak)).mul(smoothstep(0.02, 0.34, aci).mul(0.88).add(0.12));
  const vP = varying(vec4(mix(A.d.w, B.d.w, uc).mul(M.x).add(M.y), sira, n, p.w)), vG = varying(vec4(guc, M.z, 0, 0)), renk = varying(mix(A.e.xyz, B.e.xyz, uc));
  const m = new IsikMalzeme({ transparent: true, depthWrite: false, fog: false });
  m.positionNode = mix(A.a.xyz, p.xyz, acik);
  const gd = ortakGurultu(), v = vP.y, yn = vP.z, bk = texture(gd, vec2(vP.x.mul(0.9).add(vG.y.mul(0.3)), v.mul(0.3).sub(yn.mul(0.12)))).rg.sub(0.5);
  const j = texture(perdeDoku(), vec2(vP.x.add(bk.x.mul(v).mul(0.09)), v.add(bk.y.mul(0.16).mul(v)).clamp(0.01, 0.99))), lif = mix(j.r, j.g, vG.y), ham = lif.mul(j.b.mul(0.75).add(0.6));
  // Yaşlandıkça önce ince yerler açılır: perde delinir, liflere ayrılır, söner
  const gec = yn.sub(0.14).max(0), esik = gec.mul(gec.mul(0.4).add(0.66)).add(j.a.sub(0.5).mul(yn.mul(0.5).add(0.12))).max(0), yog = ham.sub(esik).max(0).div(float(1.02).sub(yn.mul(0.55)));
  // Dip yalnız demirin ağzında dolu: yere inen kısım çekilir, yoksa kar üstünde beyaz bir şerit gibi yatar
  const agiz = float(1).sub(smoothstep(0, 0.1, yn)), dip = mix(smoothstep(0.02, 0.4, v), float(1), agiz), yerden = smoothstep(0, 0.16, vP.w.add(agiz.mul(0.07)));
  const alfa = float(1).sub(exp(yog.mul(-3.3))).mul(vG.x).mul(dip).mul(yerden).mul(float(1).sub(smoothstep(0.7, 1, yn)));
  m.colorNode = vec4(renk, alfa.clamp(0, 0.97)); // Güneşe karşı parıltı kısık: tam güçte perde beyaza patlayıp yolu örtüyor
  havaKari(m, renk, exp(yog.mul(-1.7)), lif.mul(j.a.mul(0.6).add(0.5)).mul(v.mul(0.75).add(0.4)).clamp(0, 1), float(0.22));
  return m;
}
