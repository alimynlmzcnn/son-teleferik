import * as THREE from 'three/webgpu';
import type { DunyaVerisi } from '../world/yerlesim';
import type { KizakDurum } from '../contracts/types';
import { A } from '../render/atmosfer';
import { ara, fbm, kar01, kis } from '../core/rng';
import { yukseklik } from '../track/arazi';
import { yolda, type YolNokta } from '../track/parkur';
import { bakis, IsikMalzeme, T } from './ortak';
import { yumusakAg, type Parca } from './yumusakag';
const { attribute, dot, float, max, mix, mx_cell_noise_float, normalLocal, normalView, normalWorld, normalize, positionLocal, positionViewDirection, pow, positionGeometry, smoothstep, varying, vec3 } = T;

/** Tüy ışığı: sarılmış yayınım + arkadan gelen güneşte uçları yanan kenar. t: 0 dip .. 1 uç */
export function tuyMalzeme(renk: any, t: any, uc = 1) {
  const m = new IsikMalzeme(), ao = mix(float(0.42), float(1), t);
  m.colorNode = renk;
  m.yanit = ({ L }) => {
    const n = dot(normalView, L), sar = max(n.add(0.3).div(1.3), 0), kenar = pow(float(1).sub(max(dot(normalView, positionViewDirection), 0)), 2.2), on = pow(max(dot(bakis(), A.gunesYon), 0), 3);
    return renk.mul(sar.mul(ao).div(Math.PI)).add(renk.mul(1.7).mul(kenar).mul(on.mul(0.6).add(0.05)).mul(t.mul(0.8).add(0.2)).mul(uc));
  };
  m.ortam = renk.mul(ao); void normalWorld;
  return m;
}
type V = [number, number, number];
const KEMIK: [number, V][] = [
  [-1, [0, 0.62, 0.05]], [0, [0, 0.62, -0.1]], [0, [0, 0.62, 0.2]], [1, [0, 0.68, -0.33]], [3, [0, 0.88, -0.52]], [4, [-0.07, 0.975, -0.545]], [4, [0.07, 0.975, -0.545]],
  [2, [0, 0.7, 0.43]], [7, [0, 0.79, 0.54]], [8, [0, 0.9, 0.53]],
  [1, [-0.1, 0.6, -0.27]], [10, [-0.105, 0.42, -0.2]], [11, [-0.1, 0.19, -0.24]], [1, [0.1, 0.6, -0.27]], [13, [0.105, 0.42, -0.2]], [14, [0.1, 0.19, -0.24]],
  [2, [-0.09, 0.6, 0.33]], [16, [-0.11, 0.4, 0.25]], [17, [-0.1, 0.21, 0.42]], [2, [0.09, 0.6, 0.33]], [19, [0.11, 0.4, 0.25]], [20, [0.1, 0.21, 0.42]],
];
function parcalar(): Parca[] {
  const p: Parca[] = [], e = (kemik: number, a: V, b: V, ra: number, rb: number, k?: number, ez?: number) => p.push({ a, b, ra, rb, kemik, k, ez });
  e(2, [0, 0.61, 0.36], [0, 0.625, 0.2], 0.118, 0.112); e(0, [0, 0.62, 0.2], [0, 0.61, 0.0], 0.112, 0.125); e(1, [0, 0.6, -0.02], [0, 0.575, -0.2], 0.135, 0.158); e(1, [0, 0.6, -0.2], [0, 0.63, -0.33], 0.15, 0.115);
  e(3, [0, 0.67, -0.33], [0, 0.86, -0.5], 0.112, 0.08); // boyun
  e(4, [0, 0.925, -0.545], [0, 0.915, -0.6], 0.077, 0.066, 0.045); e(4, [0, 0.905, -0.62], [0, 0.893, -0.76], 0.044, 0.03, 0.035); e(4, [0, 0.872, -0.61], [0, 0.866, -0.735], 0.03, 0.02, 0.022); e(4, [0, 0.905, -0.775], [0, 0.903, -0.782], 0.015, 0.013, 0.012);
  for (const t of [-1, 1]) {
    const s = t < 0 ? 0 : 3;
    e(4, [t * 0.045, 0.895, -0.585], [t * 0.03, 0.885, -0.64], 0.042, 0.03, 0.04); e(4, [t * 0.036, 0.952, -0.6], [t * 0.034, 0.945, -0.62], 0.02, 0.016, 0.025); // yanak, kaş
    e(t < 0 ? 5 : 6, [t * 0.066, 0.978, -0.545], [t * 0.103, 0.915, -0.56], 0.022, 0.011, 0.018); e(t < 0 ? 5 : 6, [t * 0.07, 0.97, -0.53], [t * 0.1, 0.93, -0.535], 0.017, 0.01, 0.018);
    e(10 + s, [t * 0.088, 0.6, -0.27], [t * 0.105, 0.43, -0.205], 0.078, 0.046); e(11 + s, [t * 0.105, 0.42, -0.2], [t * 0.1, 0.2, -0.24], 0.041, 0.025); e(12 + s, [t * 0.1, 0.19, -0.24], [t * 0.1, 0.05, -0.262], 0.024, 0.022, 0.025); e(12 + s, [t * 0.1, 0.03, -0.265], [t * 0.1, 0.024, -0.3], 0.029, 0.024, 0.02);
    e(16 + s, [t * 0.075, 0.585, 0.32], [t * 0.108, 0.41, 0.255], 0.108, 0.066); e(17 + s, [t * 0.108, 0.4, 0.255], [t * 0.1, 0.22, 0.415], 0.054, 0.023); e(18 + s, [t * 0.1, 0.21, 0.42], [t * 0.1, 0.05, 0.385], 0.024, 0.021, 0.025); e(18 + s, [t * 0.1, 0.03, 0.38], [t * 0.1, 0.024, 0.34], 0.028, 0.024, 0.02);
  }
  e(7, [0, 0.69, 0.42], [0, 0.79, 0.54], 0.042, 0.04); e(8, [0, 0.79, 0.54], [0, 0.9, 0.53], 0.042, 0.042, 0.03); e(9, [0, 0.9, 0.53], [0.02, 0.905, 0.43], 0.042, 0.028, 0.03);
  return p;
}
const KAT = 11;
const ang = (dz: number, dy: number) => Math.atan2(-dz, -dy);
interface Bacak { ust: number; kok: number; on: boolean; faz: number }
export const KOPEK = { s0: 2656, s1: 2716, basla: 2640 };

export class Kopek {
  grup = new THREE.Group();
  private kem: THREE.Bone[] = []; private aci = new Float32Array(KEMIK.length);
  private bacak: Bacak[] = [{ ust: 16, kok: 2, on: false, faz: 0 }, { ust: 19, kok: 2, on: false, faz: 0.09 }, { ust: 10, kok: 1, on: true, faz: 0.47 }, { ust: 13, kok: 1, on: true, faz: 0.58 }];
  s = KOPEK.s0; u = 0; hiz = 0; private faz = 0; private yon = 0; private kip = 0; private yurus = 0; private zaman = 0; private taraf = 1; private cikisS = 2722; private cikisU = 0; private bas = 0; private yn: YolNokta = { x: 0, y: 0, z: 0, yon: 0, egrilik: 0, en: 0 };
  constructor(dunya: DunyaVerisi) {
    const ag = yumusakAg(parcalar(), 0.0175, 0.07, 0.022), nV = ag.poz.length / 3, renk = new Float32Array(nV * 3), kur = new Float32Array(nV);
    const boya = (i: number, r: number, g: number, b: number, t: number) => { renk[i * 3] = ara(renk[i * 3], r, t); renk[i * 3 + 1] = ara(renk[i * 3 + 1], g, t); renk[i * 3 + 2] = ara(renk[i * 3 + 2], b, t); };
    for (let i = 0; i < nV; i++) {
      const x = ag.poz[i * 3], y = ag.poz[i * 3 + 1], z = ag.poz[i * 3 + 2], ny = ag.nor[i * 3 + 1], l = fbm(x * 9 + z * 6, y * 9, 2, 12) * 0.5 + 0.5, kb = ag.kemik[i * 4];
      boya(i, 0.4, 0.27, 0.145, 1); boya(i, 0.27, 0.175, 0.095, kar01(0.3, 1, ny) * 0.7 * kar01(0.55, 0.7, y)); // sırt koyu
      boya(i, 0.56, 0.45, 0.32, Math.max(kar01(0.55, 0.42, y), kar01(-0.2, -0.8, ny) * 0.8) * 0.85); boya(i, 0.5, 0.36, 0.21, l * 0.35);
      const agiz = kar01(-0.63, -0.675, z + Math.max(0, y - 0.9) * 0.6); boya(i, 0.022, 0.018, 0.016, agiz * 0.96); boya(i, 0.03, 0.022, 0.018, kb === 5 || kb === 6 ? 0.9 : 0);
      boya(i, 0.05, 0.036, 0.026, kar01(0.045, 0.012, Math.hypot(Math.abs(x) - 0.036, y - 0.928, z + 0.625)) * 0.85); boya(i, 0.1, 0.07, 0.045, kb === 9 ? 0.75 : 0);
      let u = 0.024; if (kb === 3) u = 0.046; if (kb === 1 && z < -0.2) u = 0.036; if (kb >= 7 && kb <= 9) u = 0.058; if (kb === 4 || kb === 5 || kb === 6) u = ara(0.015, 0.005, agiz); if (kb >= 10 && y < 0.42) u = ara(0.007, 0.018, kar01(0.15, 0.42, y)); if ((kb === 16 || kb === 19) && z > 0.36) u = 0.042;
      const tn = ((y - 0.67) * 0.19 + (z + 0.33) * -0.17) / (0.19 * 0.19 + 0.17 * 0.17); // boyun ekseninde tasma
      if (kb === 3 || kb === 4) { const c = kar01(0.075, 0.05, Math.abs(tn - 0.62)); if (z > -0.56 && y > 0.7) { boya(i, 0.3, 0.035, 0.022, c); u *= 1 - c; } }
      kur[i] = u;
    }
    // Gözler ve burun parlaklığı: ağa eklenen küçük küreler
    const poz = [...ag.poz], nor = [...ag.nor], rk = [...renk], kr = [...kur], ke = [...ag.kemik], aw = [...ag.agirlik], ix = [...ag.ix];
    const kure = (x: number, y: number, z: number, r: number, c: V) => { const g = new THREE.SphereGeometry(r, 10, 8), o = poz.length / 3, P = g.attributes.position, M = g.attributes.normal; for (let i = 0; i < P.count; i++) { poz.push(P.getX(i) + x, P.getY(i) + y, P.getZ(i) + z); nor.push(M.getX(i), M.getY(i), M.getZ(i)); rk.push(...c); kr.push(0); ke.push(4, 0, 0, 0); aw.push(1, 0, 0, 0); } for (const i of g.index!.array) ix.push(i + o); };
    for (const t of [-1, 1]) kure(t * 0.036, 0.929, -0.648, 0.0115, [0.02, 0.01, 0.005]);
    kure(0, 0.908, -0.794, 0.0145, [0.012, 0.011, 0.011]);
    const kur1 = (katlar: number[]) => {
      const n = poz.length / 3, m = katlar.length, g = new THREE.BufferGeometry(), t = new Float32Array(n * m), ii: number[] = [];
      const cok = (a: number[]) => { const o = new Float32Array(a.length * m); for (let k = 0; k < m; k++) o.set(a, k * a.length); return o; };
      for (let k = 0; k < m; k++) { t.fill(katlar[k], k * n, (k + 1) * n); for (const i of k && katlar[0] > 0 || katlar[0] > 0 ? [...ag.ix] : ix) ii.push(i + k * n); }
      g.setAttribute('position', new THREE.BufferAttribute(cok(poz), 3)); g.setAttribute('normal', new THREE.BufferAttribute(cok(nor), 3)); g.setAttribute('kRenk', new THREE.BufferAttribute(cok(rk), 3)); g.setAttribute('kKur', new THREE.BufferAttribute(cok(kr), 1)); g.setAttribute('kKat', new THREE.BufferAttribute(t, 1));
      const si = new Uint16Array(ke.length * m); for (let k = 0; k < m; k++) si.set(ke, k * ke.length);
      g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(cok(aw), 4)); g.setIndex(ii); return g;
    };
    const t = attribute('kKat', 'float'), ku = attribute('kKur', 'float'), vt = varying(t), hu = mx_cell_noise_float(positionGeometry.mul(vec3(330, 330, 190))), tutam = T.mx_noise_float(positionGeometry.mul(38)).mul(0.5).add(0.5);
    const rn = varying(attribute('kRenk', 'vec3')).mul(tutam.mul(0.35).add(0.8)).mul(hu.sub(0.5).mul(smoothstep(0.004, 0.03, varying(ku))).mul(0.32).add(1));
    const govde = tuyMalzeme(rn, max(vt, varying(ku).lessThan(0.004).select(float(0.9), float(0)))), kurk = tuyMalzeme(rn, vt);
    kurk.positionNode = positionLocal.add(normalize(normalLocal.add(vec3(0, -0.45, 0.95).mul(t))).mul(ku.mul(t)));
    kurk.maskNode = hu.mul(tutam.mul(0.55).add(0.6)).greaterThan(vt.mul(vt).mul(0.86).add(0.05)).and(varying(ku).greaterThan(0.003));
    KEMIK.forEach(([a, p], i) => { const b = new THREE.Bone(); const q = a < 0 ? [0, 0, 0] : KEMIK[a][1]; b.position.set(p[0] - q[0], p[1] - q[1], p[2] - q[2]); this.kem.push(b); if (a >= 0) this.kem[a].add(b); void i; });
    this.kem[0].updateMatrixWorld(true); const isk = new THREE.Skeleton(this.kem);
    const m1 = new THREE.SkinnedMesh(kur1([0]), govde), m2 = new THREE.SkinnedMesh(kur1(Array.from({ length: KAT }, (_, i) => (i + 1) / KAT)), kurk);
    m1.add(this.kem[0]); m1.bind(isk, new THREE.Matrix4()); m2.bind(isk, new THREE.Matrix4());
    m1.castShadow = true; for (const m of [m1, m2]) { m.receiveShadow = true; m.frustumCulled = false; this.grup.add(m); } this.kurk = m2;
    // Çıkış: çit ya da duvarla kapalı olmayan ilk nokta
    const p0 = yolda(KOPEK.s0); this.taraf = yolda(2642).egrilik < 0 ? 1 : -1; void p0;
    for (let s = KOPEK.s1; s < 2760; s += 1) {
      let bos = true; for (const e of dunya.engeller) { if (e.sekil !== 'cizgi') continue; const p = yolda(s), X = p.x + Math.cos(p.yon) * this.taraf * (p.en / 2 + 0.75), Z = p.z + Math.sin(p.yon) * this.taraf * (p.en / 2 + 0.75); const bx = e.bx - e.ax, bz = e.bz - e.az, q = kis(((X - e.ax) * bx + (Z - e.az) * bz) / (bx * bx + bz * bz), 0, 1); if (Math.hypot(X - e.ax - bx * q, Z - e.az - bz * q) < 2.6) { bos = false; break; } }
      if (bos) { this.cikisS = s; this.cikisU = 3.1; break; } if (s === 2759) { this.cikisS = 2726; this.cikisU = 0.12; }
    }
    this.sifirla();
  }
  sifirla() { this.s = KOPEK.s0; this.u = this.taraf * (yolda(this.s).en / 2 + 0.12); this.hiz = 0; this.kip = 0; this.yurus = 0; this.faz = 0.3; this.bas = 0; const p = yolda(this.s); this.yon = p.yon + this.taraf * -1.9; this.yerlestir(0); }
  /** Kat kat tüy (174 bin üçgen) yalnız yakında çizilir */ private kurk!: THREE.Object3D;
  private yerlestir(dt: number) {
    const p = yolda(this.s, this.yn), x = p.x + Math.cos(p.yon) * this.u, z = p.z + Math.sin(p.yon) * this.u, g = this.grup; void dt;
    g.position.set(x, yukseklik(x, z) - 0.012, z);
    const fx = Math.sin(this.yon), fz = -Math.cos(this.yon), e = Math.atan2(yukseklik(x + fx * 0.35, z + fz * 0.35) - yukseklik(x - fx * 0.35, z - fz * 0.35), 0.7); g.rotation.set(e, -this.yon, 0, 'YXZ');
  }
  guncelle(d: KizakDurum, dt: number) {
    this.grup.visible = d.s > 2500 && d.s < 2860; if (!this.grup.visible) return; this.kurk.visible = Math.abs(this.s - d.s) < 45; this.zaman += dt;
    const ps = this.s, pu = this.u, en = yolda(this.s, this.yn).en / 2, yolYon = this.yn.yon;
    if (this.kip === 0 && d.s > KOPEK.basla) this.kip = 1;
    if (this.kip === 1) {
      // Hep kızağın biraz önünde; oyuncu kendi kenarına yaklaşırsa öne kaçar
      const ayni = Math.abs(d.u - this.u) < 1.5, ara_ = ayni ? 6 : 3.4, hv = kis(d.hiz + (d.s + ara_ - this.s) * 1.7, 4, 21);
      this.hiz += kis(hv - this.hiz, -14 * dt, 17 * dt); this.s += this.hiz * dt; const hu = this.taraf * (en + 0.12); this.u += kis(hu - this.u, -1.5 * dt, 1.5 * dt);
      if (this.s >= this.cikisS - 5) this.kip = 2;
    } else if (this.kip === 2) {
      const hu = this.taraf * (en + this.cikisU), kalan = Math.abs(hu - this.u); this.hiz += kis((kalan > 0.4 ? 5 : 0) - this.hiz, -11 * dt, 0);
      const yanal = Math.min(kalan, Math.min(this.hiz, 6.5) * 0.75 * dt); this.u += Math.sign(hu - this.u) * yanal; this.s += Math.max(0, this.hiz * (kalan > 0.4 ? 0.8 : 1)) * dt; if (this.hiz < 0.05 && kalan < 0.45) { this.kip = 3; this.hiz = 0; }
    }
    // Kesin güvence: gövdeler asla kesişmez
    if (this.kip < 3 && Math.abs(this.s - d.s) < 1.7 && Math.abs(this.u - d.u) < 1.05) this.s = ara(this.s, d.s + (this.s < d.s ? -1.75 : 1.75), Math.min(1, dt * 30)); // arkadaysa arkada kalır, öne sıçramaz
    let hy = this.yon;
    if (this.kip === 1 || this.kip === 2 && this.hiz > 0.4) hy = yolYon + Math.atan2(this.u - pu, Math.max(1e-4, this.s - ps));
    else if (this.kip === 3) hy = Math.atan2(d.x - this.grup.position.x, -(d.z - this.grup.position.z));
    let f = hy - this.yon; while (f > Math.PI) f -= 6.28319; while (f < -Math.PI) f += 6.28319; const don = kis(f * Math.min(1, dt * 9), -5 * dt, 5 * dt); this.yon += don;
    this.yurus += kis(kis(this.hiz / 5, Math.abs(f) > 0.25 && this.kip === 3 ? 0.18 : 0, 1) - this.yurus, -dt * 3.5, dt * 5);
    this.faz = (this.faz + dt * (this.yurus > 0.02 ? 1.7 + this.hiz * 0.085 : 0)) % 1;
    this.yerlestir(dt); this.poz(d, dt);
  }
  /** Döner dörtnal: arka çift, uçuş, ön çift, toparlanma. Ayaklar ters kinematikle yere basar. */
  private poz(d: KizakDurum, dt: number) {
    const w = this.yurus, F = this.faz * 6.28319, a = this.aci, K = this.kem, z = this.zaman, basim = 0.2, L = Math.min(0.78, 0.25 + this.hiz * 0.05) * w;
    const yk = w * (-0.055 + 0.05 * Math.sin(F * 1 - 2.4)) + (1 - w) * 0.004 * Math.sin(z * 9); K[0].position.y = KEMIK[0][1][1] + yk;
    a[1] = -0.2 * w * Math.cos(F) + 0.05 * w; a[2] = 0.3 * w * Math.cos(F - 0.2) - 0.04 * w; K[1].rotation.x = a[1]; K[2].rotation.x = a[2];
    K[1].scale.setScalar(1 + (1 - w) * 0.012 * Math.sin(z * 9)); // soluma
    for (const b of this.bacak) {
      const u = b.ust, rA = KEMIK[u][1], rB = KEMIK[u + 1][1], rC = KEMIK[u + 2][1], kk = KEMIK[b.kok][1], c = Math.cos(a[b.kok]), s = Math.sin(a[b.kok]);
      const dy = rA[1] - kk[1], dz = rA[2] - kk[2], Sy = kk[1] + yk + dy * c - dz * s, Sz = kk[2] + dy * s + dz * c;
      const tz = b.on ? -0.285 : 0.36, L1 = Math.hypot(rB[1] - rA[1], rB[2] - rA[2]), L2 = Math.hypot(rC[1] - rB[1], rC[2] - rB[2]), L3 = Math.hypot(rC[1] - 0.03, rC[2] - tz), r3 = ang(tz - rC[2], 0.03 - rC[1]);
      const p = (this.faz - b.faz + 2) % 1; let fz = tz - (b.on ? 0.04 : 0.08) * w, fy = 0.03, a3 = r3;
      if (p < basim) { const q = p / basim; fz += L * (q - 0.5); a3 += w * ara(b.on ? 0.1 : 0.15, b.on ? -0.55 : -0.75, q); }
      else { const q = (p - basim) / (1 - basim), e = kar01(0.05, 0.92, q), k = Math.sin(Math.PI * Math.pow(q, 0.85)); fz += L * (0.5 - e * 1.12 + 0.12 * kar01(0.9, 1, q)); fy += w * k * (b.on ? 0.25 : 0.21); a3 += w * (ara(b.on ? -0.55 : -0.75, b.on ? 0.1 : 0.15, q) - k * (b.on ? 1.35 : 0.55)); }
      const Wy = fy + Math.cos(a3) * L3, Wz = fz + Math.sin(a3) * L3; let Dy = Wy - Sy, Dz = Wz - Sz; const D = kis(Math.hypot(Dy, Dz), Math.abs(L1 - L2) + 0.02, (L1 + L2) * 0.995), t0 = ang(Dz, Dy);
      const k1 = Math.acos(kis((L1 * L1 + D * D - L2 * L2) / (2 * L1 * D), -1, 1)), a1 = t0 + (b.on ? -k1 : k1); Dy = Sy - Math.cos(t0) * D - (Sy - Math.cos(a1) * L1); Dz = Sz - Math.sin(t0) * D - (Sz - Math.sin(a1) * L1);
      const a2 = ang(Dz, Dy), g1 = a1 - ang(rB[2] - rA[2], rB[1] - rA[1]), g2 = a2 - ang(rC[2] - rB[2], rC[1] - rB[1]), g3 = a3 - r3;
      K[u].rotation.x = g1 - a[b.kok]; K[u + 1].rotation.x = g2 - g1; K[u + 2].rotation.x = g3 - g2;
    }
    // Baş: koşarken öne uzanır ve sabit kalır; dururken oyuncuyu izler
    let f = Math.atan2(d.x - this.grup.position.x, -(d.z - this.grup.position.z)) - this.yon; while (f > Math.PI) f -= 6.28319; while (f < -Math.PI) f += 6.28319;
    const bk = kis(f, -1.2, 1.2) * (1 - w * 0.75); this.bas += (bk - this.bas) * Math.min(1, dt * 6 + 1e-6);
    K[3].rotation.set(-0.5 * w - a[1] * 0.8 + 0.06 * w * Math.sin(F + 1), -this.bas * 0.45, 0); K[4].rotation.set(0.34 * w + 0.05 * Math.sin(z * 1.3) * (1 - w), -this.bas * 0.5, (1 - w) * 0.12 * Math.sin(z * 0.6));
    const ku = 0.5 * w * (0.6 + 0.5 * Math.sin(F + 2)); K[5].rotation.set(-0.3 * w, 0, -ku); K[6].rotation.set(-0.3 * w, 0, ku);
    const sal = Math.sin(z * 8.5) * (1 - w) * 0.45; K[7].rotation.set(0.45 * w + 0.16 * w * Math.sin(F + 2.4), sal, 0); K[8].rotation.set(0.75 * w + 0.2 * w * Math.sin(F + 1.6), sal * 0.7, 0); K[9].rotation.set(0.95 * w + 0.22 * w * Math.sin(F + 0.9), sal * 0.5, 0);
  }
}
