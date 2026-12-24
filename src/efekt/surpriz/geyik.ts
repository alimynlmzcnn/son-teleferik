import * as THREE from 'three/webgpu';
import type { KizakDurum } from '../../contracts/types';
import { ara, fbm, kar01, kis, rng } from '../../core/rng';
import { yukseklik } from '../../track/arazi';
import { izdusum, OZEL, yandan, yolda, type YolNokta } from '../../track/parkur';
import { dunyaKur } from '../../world/yerlesim';
import { pufHavuzu, taneHavuzu } from '../havuz';
import { tuyMalzeme } from '../kopek';
import { T, U } from '../ortak';
import { yumusakAg, type Ag, type Parca } from '../yumusakag';
import type { Surpriz, SurprizKur } from './tur';
const { attribute, float, mx_noise_float, positionGeometry, varying } = T;

type V = [number, number, number];
// 0 bel, 1 göğüs, 2 sağrı, 3 boyun dibi, 4 boyun ortası, 5 baş, 6-7 kulak, 8 kuyruk, 9-14 ön bacaklar, 15-20 arka bacaklar
const KEMIK: [number, V][] = [
  [-1, [0, 1.02, 0.05]], [0, [0, 1.02, -0.1]], [0, [0, 1.03, 0.2]], [1, [0, 1.1, -0.36]], [3, [0, 1.32, -0.55]], [4, [0, 1.54, -0.69]], [5, [-0.06, 1.62, -0.69]], [5, [0.06, 1.62, -0.69]], [2, [0, 1.14, 0.5]],
  [1, [-0.12, 0.98, -0.32]], [9, [-0.12, 0.66, -0.26]], [10, [-0.115, 0.37, -0.32]], [1, [0.12, 0.98, -0.32]], [12, [0.12, 0.66, -0.26]], [13, [0.115, 0.37, -0.32]],
  [2, [-0.12, 1.02, 0.34]], [15, [-0.14, 0.71, 0.24]], [16, [-0.13, 0.46, 0.48]], [2, [0.12, 1.02, 0.34]], [18, [0.14, 0.71, 0.24]], [19, [0.13, 0.46, 0.48]],
];
function parcalar(erkek: boolean): Parca[] {
  const p: Parca[] = [], e = (kemik: number, a: V, b: V, ra: number, rb: number, k?: number, ez?: number) => p.push({ a, b, ra, rb, kemik, k, ez });
  e(1, [0, 1.015, -0.3], [0, 1.0, -0.02], 0.23, 0.2, 0.1, 0.78); e(0, [0, 1.04, -0.02], [0, 1.045, 0.24], 0.19, 0.195, 0.1, 0.8); e(2, [0, 1.055, 0.24], [0, 1.06, 0.4], 0.215, 0.17, 0.09, 0.84);
  e(3, [0, 1.08, -0.36], [0, 1.32, -0.56], erkek ? 0.17 : 0.14, erkek ? 0.1 : 0.078, 0.09, 0.72); e(4, [0, 1.32, -0.56], [0, 1.54, -0.69], erkek ? 0.1 : 0.078, 0.064, 0.05, 0.85);
  e(5, [0, 1.565, -0.7], [0, 1.545, -0.78], 0.088, 0.074, 0.04, 0.9); e(5, [0, 1.535, -0.8], [0, 1.475, -0.98], 0.056, 0.034, 0.04, 0.85);
  for (const t of [-1, 1]) {
    const k = t < 0 ? 6 : 7, o = t < 0 ? 0 : 3;
    e(k, [t * 0.065, 1.61, -0.69], [t * 0.14, 1.7, -0.67], 0.028, 0.046, 0.022); e(k, [t * 0.14, 1.7, -0.67], [t * 0.215, 1.79, -0.65], 0.046, 0.012, 0.022);
    e(9 + o, [t * 0.12, 0.99, -0.31], [t * 0.12, 0.66, -0.26], 0.105, 0.05); e(10 + o, [t * 0.12, 0.66, -0.26], [t * 0.115, 0.37, -0.32], 0.05, 0.032, 0.03); e(11 + o, [t * 0.115, 0.37, -0.32], [t * 0.115, 0.08, -0.32], 0.03, 0.027, 0.02); e(11 + o, [t * 0.115, 0.06, -0.33], [t * 0.115, 0.025, -0.36], 0.033, 0.038, 0.012);
    e(15 + o, [t * 0.1, 1.03, 0.33], [t * 0.14, 0.73, 0.26], 0.145, 0.075, 0.07); e(16 + o, [t * 0.14, 0.71, 0.25], [t * 0.13, 0.46, 0.48], 0.072, 0.036, 0.035); e(17 + o, [t * 0.13, 0.46, 0.48], [t * 0.13, 0.08, 0.44], 0.032, 0.027, 0.02); e(17 + o, [t * 0.13, 0.06, 0.43], [t * 0.13, 0.025, 0.4], 0.033, 0.038, 0.012);
  }
  e(8, [0, 1.15, 0.54], [0, 1.02, 0.6], 0.05, 0.035, 0.03);
  return p;
}
function geometri(ag: Ag, erkek: boolean): THREE.BufferGeometry {
  const nV = ag.poz.length / 3, poz = [...ag.poz], nor = [...ag.nor], ke = [...ag.kemik], aw = [...ag.agirlik], ix = [...ag.ix], rk = new Array<number>(nV * 3);
  for (let i = 0; i < nV; i++) {
    const x = ag.poz[i * 3], y = ag.poz[i * 3 + 1], z = ag.poz[i * 3 + 2], ny = ag.nor[i * 3 + 1], kb = ag.kemik[i * 4];
    const c: V = erkek ? [0.2, 0.105, 0.05] : [0.27, 0.15, 0.07];
    const boya = (r: number, g: number, b: number, t: number) => { if (t > 0) { c[0] = ara(c[0], r, t); c[1] = ara(c[1], g, t); c[2] = ara(c[2], b, t); } };
    boya(0.11, 0.06, 0.033, kar01(0.4, 1, ny) * kar01(1.05, 1.22, y) * 0.75);
    boya(0.5, 0.4, 0.27, kar01(-0.3, -0.85, ny) * kar01(0.55, 0.75, y) * 0.9); // karın
    boya(0.06, 0.036, 0.024, (kb >= 3 && kb <= 4 ? (erkek ? 0.65 : 0.2) : 0) * kar01(-0.45, -0.6, z + (y - 1.3) * 0.5) * 0.8 + kar01(0.62, 0.35, y) * 0.75);
    // Açık sağrı: uzaktan kaçan geyiği geyik yapan işaret
    const sag = kar01(0.36, 0.47, z) * kar01(0.8, 0.9, y) * kar01(1.27, 1.19, y);
    boya(0.86, 0.76, 0.56, sag); boya(0.04, 0.025, 0.018, kb === 8 ? kar01(0.05, 0.012, Math.abs(x)) * kar01(0.2, 0.6, ny) : 0);
    if (kb === 5) { boya(0.55, 0.46, 0.34, kar01(-0.87, -0.92, z) * 0.85); boya(0.018, 0.014, 0.012, kar01(-0.945, -0.97, z)); }
    if (kb === 6 || kb === 7) { boya(0.55, 0.42, 0.3, kar01(-0.2, -0.7, ag.nor[i * 3 + 2])); boya(0.04, 0.025, 0.018, kar01(1.72, 1.77, y)); }
    boya(0.015, 0.012, 0.01, kar01(0.085, 0.05, y));
    const l = 1 + fbm(x * 7 + z * 5, y * 7, 2, 31) * 0.3; rk[i * 3] = c[0] * l; rk[i * 3 + 1] = c[1] * l; rk[i * 3 + 2] = c[2] * l;
  }
  const ekle = (g: THREE.BufferGeometry, c: V) => { const o = poz.length / 3, P = g.attributes.position, M = g.attributes.normal; for (let i = 0; i < P.count; i++) { poz.push(P.getX(i), P.getY(i), P.getZ(i)); nor.push(M.getX(i), M.getY(i), M.getZ(i)); rk.push(...c); ke.push(5, 0, 0, 0); aw.push(1, 0, 0, 0); } for (const i of g.index!.array) ix.push(i + o); g.dispose(); };
  const a = new THREE.Vector3(), b = new THREE.Vector3(), q = new THREE.Quaternion(), dik = new THREE.Vector3(0, 1, 0);
  const dal = (A: V, B: V, ra: number, rb: number, c: V) => { a.set(...A); b.set(...B).sub(a); const L = b.length(), g = new THREE.CylinderGeometry(rb, ra, L * 1.08, 6, 1); g.applyQuaternion(q.setFromUnitVectors(dik, b.normalize())); g.translate(a.x + b.x * L / 2, a.y + b.y * L / 2, a.z + b.z * L / 2); ekle(g, c); };
  for (const t of [-1, 1]) {
    ekle(new THREE.SphereGeometry(0.019, 8, 6).translate(t * 0.072, 1.575, -0.77), [0.008, 0.005, 0.004]);
    if (!erkek) continue;
    const koyu: V = [0.13, 0.085, 0.05], acik: V = [0.62, 0.52, 0.36];
    const n: V[] = [[t * 0.04, 1.63, -0.72], [t * 0.17, 1.83, -0.66], [t * 0.29, 2.0, -0.62], [t * 0.31, 2.18, -0.66], [t * 0.26, 2.34, -0.74]];
    for (let i = 0; i < 4; i++) dal(n[i], n[i + 1], 0.032 - i * 0.005, 0.027 - i * 0.005, i < 2 ? koyu : acik);
    dal(n[0], [t * 0.13, 1.76, -0.93], 0.022, 0.006, acik); dal(n[1], [t * 0.24, 2.03, -0.86], 0.02, 0.006, acik); dal(n[2], [t * 0.46, 2.19, -0.64], 0.018, 0.005, acik); dal(n[3], [t * 0.4, 2.31, -0.56], 0.015, 0.005, acik);
  }
  dal([0, 1.487, -0.995], [0, 1.48, -1.012], 0.026, 0.016, [0.012, 0.01, 0.01]);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(poz, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('gRenk', new THREE.Float32BufferAttribute(rk, 3));
  g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(ke, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(aw, 4)); g.setIndex(ix); return g;
}

/** Sıçrama döngüsünün anahtarları: [faz, üst, orta, alt] eklem açıları; artı ileri */
const ON = [[0, 0.15, 0.2, -1.5], [0.2, 0.75, 0.15, -1.2], [0.45, 0.95, -0.05, -0.1], [0.57, 0.5, 0, 0], [0.72, -0.45, 0, -0.05], [0.86, -0.25, 0.35, -1.8]];
const ARKA = [[0, 0.3, 0.05, -0.1], [0.14, -0.5, -0.1, 0.15], [0.3, -0.95, -0.45, 0.5], [0.52, -0.45, 0.35, -0.7], [0.74, 0.45, 0.6, -1.0], [0.9, 0.7, 0.15, -0.35]];
function egri(k: number[][], q: number, j: number) {
  let i = k.length - 1; while (i > 0 && k[i][0] > q) i--;
  const a = k[i], b = k[(i + 1) % k.length], u = (q - a[0]) / ((b[0] - a[0] + 1) % 1);
  return ara(a[j], b[j], u * u * (3 - 2 * u));
}

const ADIM = 140, SERIT = 17, E0 = 2.1, DE = 0.45, BEKLE = 0, BAK = 1, KOS = 2;
interface Govde {
  ag: THREE.SkinnedMesh; kem: THREE.Bone[]; boy: number;
  /** Metre başına yol kenarından uzaklık */
  yol: Float32Array;
  s0: number; s: number; hiz: number; faz: number; kip: number; sure: number; gecikme: number; hizSon: number; yon: number; kosu: number; bas: number; bakis: number;
}
interface Govdeli { x: number; z: number; s: number; u: number; r: number }

class Geyik implements Surpriz {
  ad = 'geyik'; grup = new THREE.Group(); s: [number, number] = [1150, 2050]; vakit = 'hep' as const;
  /** Koşu başında seçilen yer: ilk geyiğin metresi ve yolun tarafı */
  yer = { s: 1300, taraf: 1 };
  private govde: Govde[] = []; private adaylar: { s: number; taraf: number; p: number }[] = []; private agac: Govdeli[] = [];
  private puf = pufHavuzu(220); private tane = taneHavuzu(500); private r = rng(5); private yn: YolNokta = { x: 0, y: 0, z: 0, yon: 0, egrilik: 0, en: 0 };
  constructor() {
    for (const n of dunyaKur().nesneler) if ((n.tur === 'goknar' || n.tur === 'cam' || n.tur === 'kaya') && n.s > 1100 && n.s < 2100) this.agac.push({ x: n.x, z: n.z, s: n.s, u: n.u, r: n.olcek * (n.tur === 'goknar' ? 1.5 : n.tur === 'cam' ? 0.5 : 0.7) });
    // Yer, görüş ışınıyla seçilir: yol kenarındaki kar dudağı ve dallar geyiği gizlemesin
    const hepsi: { s: number; taraf: number; p: number }[] = [];
    for (let s = 1180; s < 1900; s += 6) for (const taraf of [-1, 1]) {
      if (s + 100 > OZEL.bosluk[0] && s < OZEL.bosluk[1] + 5 || s + 80 > OZEL.dere[0] && s < OZEL.dere[1] || s + 40 > OZEL.oluk[0] && s < OZEL.oluk[1]) continue;
      let p = 0;
      // [kameranın metresi, hedefin metresi]: fark ediş, kaçışın başı ve ortası
      for (const [k, h] of [[-55, 8], [-42, 8], [-28, 12], [-8, 30], [15, 55]]) p += this.kapali(s + k, s + h, taraf);
      let d = 0; for (let k = -40; k < 20; k += 4) d += yolda(s + k, this.yn).egrilik; hepsi.push({ s, taraf, p: p + Math.abs(d) * 2 });
    }
    hepsi.sort((a, b) => a.p - b.p);
    for (const h of hepsi) { if (this.adaylar.every((o) => Math.abs(o.s - h.s) > 70)) this.adaylar.push(h); if (this.adaylar.length === 5) break; }
    const geo = [true, false].map((erkek) => geometri(yumusakAg(parcalar(erkek), 0.024, 0.05, 0.028), erkek));
    const renk = varying(attribute('gRenk', 'vec3')).mul(mx_noise_float(positionGeometry.mul(55)).mul(0.22).add(mx_noise_float(positionGeometry.mul(9)).mul(0.14)).add(1));
    const m = tuyMalzeme(renk, float(0.85), 0.8);
    for (let i = 0; i < 3; i++) {
      const kem = KEMIK.map(([a, p]) => { const b = new THREE.Bone(), q = a < 0 ? [0, 0, 0] : KEMIK[a][1]; b.position.set(p[0] - q[0], p[1] - q[1], p[2] - q[2]); return b; });
      KEMIK.forEach(([a], k) => { if (a >= 0) kem[a].add(kem[k]); }); kem[0].updateMatrixWorld(true);
      const ag = new THREE.SkinnedMesh(geo[i ? 1 : 0], m), boy = [1.3, 1.18, 1][i]; ag.add(kem[0]); ag.bind(new THREE.Skeleton(kem), new THREE.Matrix4()); ag.scale.setScalar(boy);
      ag.castShadow = ag.receiveShadow = true; ag.frustumCulled = false; this.grup.add(ag);
      this.govde.push({ ag, kem, boy, yol: new Float32Array(ADIM), s0: 0, s: 0, hiz: 0, faz: 0, kip: BEKLE, sure: 0, gecikme: 0, hizSon: 12, yon: 0, kosu: 0, bas: 0, bakis: 0 });
    }
    this.grup.add(this.puf.mesh, this.tane.mesh); this.baslat(0);
  }
  /** Kameradan geyiğin gövdesine giden ışında engel sayısı */
  private kapali(sk: number, sh: number, taraf: number) {
    const k = yandan(sk, 0), yari = yolda(sh).en / 2, h = yandan(sh, taraf * (yari + 3.2)), ky = yukseklik(k.x, k.z) + 2.6, hy = yukseklik(h.x, h.z) + 0.9, dx = h.x - k.x, dz = h.z - k.z, L = dx * dx + dz * dz;
    let n = 0;
    for (let i = 1; i < 24; i++) { const t = i / 24; if (yukseklik(k.x + dx * t, k.z + dz * t) > ara(ky, hy, t)) { n += 3; break; } }
    for (const a of this.agac) { const t = ((a.x - k.x) * dx + (a.z - k.z) * dz) / L; if (t > 0.08 && t < 1 && Math.hypot(a.x - k.x - dx * t, a.z - k.z - dz * t) < a.r) n++; }
    return n;
  }
  baslat(tohum: number) {
    const r = rng(9100 + tohum), a = this.adaylar[Math.floor(r() * this.adaylar.length)];
    this.yer.s = a.s; this.yer.taraf = a.taraf;
    this.govde.forEach((g, i) => {
      g.s0 = a.s + [9, 0, 17][i] + r() * 3; g.gecikme = [0.45, 0.7, 0.95][i] + r() * 0.15; g.hizSon = 10.6 - i * 0.25 + r() * 0.6;
      g.faz = r(); this.yolCiz(g, a.taraf, [3, 2.3, 3.9][i]);
    });
    this.sifirla();
  }
  /** Ağaçların arasından, yola hiç yaklaşmayan yol: şeritler üzerinde en ucuz geçiş (dinamik programlama) */
  private yolCiz(g: Govde, taraf: number, bas: number) {
    const yakin = this.agac.filter((a) => a.s > g.s0 - 12 && a.s < g.s0 + ADIM + 12 && a.u * taraf > 0);
    const mal = new Float64Array(ADIM * SERIT), geri = new Int8Array(ADIM * SERIT);
    for (let i = 0; i < ADIM; i++) {
      const s = g.s0 + i, yari = yolda(s).en / 2, hedef = ara(bas, 6, kar01(45, 120, i));
      for (let j = 0; j < SERIT; j++) {
        const e = E0 + j * DE, p = yandan(s, taraf * (yari + e)); let c = (e - hedef) ** 2 * (i ? 0.06 : 0.8);
        for (const a of yakin) { const d = Math.hypot(a.x - p.x, a.z - p.z); if (d < 1.8) c += (1.8 - d) ** 2 * 14 + (d < 0.85 ? 60 : 0); }
        const iz = izdusum(p.x, p.z); if (iz.uzaklik - yolda(iz.s).en / 2 < 1.8) c += 1e5;
        let en = 0, k0 = 0;
        if (i) { en = 1e18; for (let k = -1; k <= 1; k++) { if (j + k < 0 || j + k >= SERIT) continue; const v = mal[(i - 1) * SERIT + j + k] + k * k * 1.2; if (v < en) { en = v; k0 = k; } } }
        mal[i * SERIT + j] = c + en; geri[i * SERIT + j] = k0;
      }
    }
    let j = 0; for (let k = 1; k < SERIT; k++) if (mal[(ADIM - 1) * SERIT + k] < mal[(ADIM - 1) * SERIT + j]) j = k;
    for (let i = ADIM - 1; i >= 0; i--) { g.yol[i] = E0 + j * DE; j += geri[i * SERIT + j]; }
    // Basamakları yumuşat
    for (let t = 0; t < 4; t++) for (let i = 1; i < ADIM - 1; i++) g.yol[i] = (g.yol[i - 1] + g.yol[i] * 2 + g.yol[i + 1]) / 4;
  }
  sifirla() {
    this.puf.temizle(); this.tane.temizle(); this.r = rng(5); this.grup.visible = false;
    for (const g of this.govde) { g.s = g.s0; g.hiz = 0; g.kip = BEKLE; g.sure = 0; g.kosu = 0; g.bas = 1; g.bakis = 0; g.faz = (g.faz % 1 + 1) % 1; g.yon = 9; }
  }
  guncelle(d: KizakDurum, dt: number, zaman: number) {
    const s0 = this.yer.s; this.grup.visible = d.s > s0 - 220 && d.s < s0 + ADIM + 40; if (!this.grup.visible) return;
    const tetik = s0 - d.s < 60;
    for (let i = 0; i < 3; i++) {
      const g = this.govde[i];
      if (g.kip === BEKLE && tetik) { g.kip = BAK; g.sure = 0; }
      if (g.kip !== BEKLE) g.sure += dt;
      if (g.kip === BAK && g.sure > g.gecikme) { g.kip = KOS; g.faz = 0.9; }
      const sonda = g.s - g.s0 > ADIM - 16, hedef = g.kip === KOS && !sonda ? g.hizSon : 0;
      g.hiz += kis(hedef - g.hiz, -12 * dt, 16 * dt); g.s = Math.min(g.s0 + ADIM - 2, g.s + g.hiz * dt);
      g.kosu += kis((g.kip === KOS ? kis(g.hiz / 6, 0, 1) : 0) - g.kosu, -3 * dt, 6 * dt);
      const onceki = g.faz; if (g.kosu > 0.01) g.faz = (g.faz + dt * 1.55 / g.boy) % 1;
      this.yerlestir(g, d, dt, zaman + i * 2.3);
      // Arka ayak itişi ve ön ayak inişi kar kaldırır
      if (g.kosu > 0.5 && dt > 0) { if (onceki < 0.1 && g.faz >= 0.1) this.savur(g, 0.45, 1.25); if (onceki < 0.58 && g.faz >= 0.58) this.savur(g, -0.45, 0.8); }
    }
    this.puf.yukle(); this.tane.yukle();
  }
  private yerlestir(g: Govde, d: KizakDurum, dt: number, z: number) {
    const i = kis(g.s - g.s0, 0, ADIM - 1.001), k = Math.floor(i), e = ara(g.yol[k], g.yol[k + 1], i - k), taraf = this.yer.taraf;
    const p = yolda(g.s, this.yn), u = taraf * (p.en / 2 + e), x = p.x + Math.cos(p.yon) * u, zz = p.z + Math.sin(p.yon) * u;
    const w = g.kosu, q = g.faz, a = g.ag, K = g.kem;
    // Otlarken yola yan durur: silüet en iyi yandan okunur
    const kosuYon = p.yon + taraf * Math.atan((g.yol[k + 1] - g.yol[k]) * 1.0), dur = p.yon + taraf * (1.25 - (g.boy - 1) * 3);
    const hy = g.kip === KOS ? kosuYon : dur; if (g.yon === 9) g.yon = hy; else { let f = hy - g.yon; f = Math.atan2(Math.sin(f), Math.cos(f)); g.yon += kis(f * Math.min(1, dt * 10), -7 * dt, 7 * dt); }
    const hop = 0.55 * Math.max(0, Math.sin(Math.PI * (q - 0.1) / 0.46)) + 0.12 * Math.max(0, Math.sin(Math.PI * (q - 0.72) / 0.28));
    a.position.set(x, yukseklik(x, zz) - 0.05 + hop * w, zz);
    const fx = Math.sin(g.yon), fz = -Math.cos(g.yon), egim = Math.atan2(yukseklik(x + fx * 0.6, zz + fz * 0.6) - yukseklik(x - fx * 0.6, zz - fz * 0.6), 1.2);
    a.rotation.set(egim + 0.2 * w * Math.cos(6.28319 * (q - 0.22)), -g.yon, 0, 'YXZ');
    for (let b = 0; b < 4; b++) {
      const arka = b > 1, ilk = 9 + b * 3, t = arka ? ARKA : ON, f = (q + (b & 1) * 0.045) % 1;
      for (let j = 0; j < 3; j++) K[ilk + j].rotation.x = w * egri(t, f, j + 1);
    }
    // Baş: otlarken yerde, fark edince dik ve oyuncuya dönük, koşarken hafif öne
    const otla = g.kip === BEKLE ? 1 : 0; g.bas += (otla - g.bas) * Math.min(1, dt * (otla ? 3 : 8));
    let f = Math.atan2(d.x - x, -(d.z - zz)) - g.yon; f = Math.atan2(Math.sin(f), Math.cos(f)); g.bakis += (kis(f, -1.9, 1.9) * (g.kip === BAK ? 1 : g.kip === KOS && g.hiz < 1 ? 0.8 : 0) - g.bakis) * Math.min(1, dt * 7);
    const o = g.bas, gevis = Math.sin(z * 5) * 0.05 * o, salla = w * Math.sin(6.28319 * q);
    K[3].rotation.set(-1.45 * o - 0.3 * w + 0.12 * salla, g.bakis * 0.3, 0); K[4].rotation.set(-0.85 * o - 0.1 * w, g.bakis * 0.3, 0); K[5].rotation.set(1.15 * o + 0.3 * w - 0.08 * salla + gevis, g.bakis * 0.4, 0);
    const kulak = Math.pow(Math.max(0, Math.sin(z * 1.7)), 30) * 0.5;
    K[6].rotation.set(-0.5 * w, 0, -0.25 * w + kulak); K[7].rotation.set(-0.5 * w, 0, 0.25 * w - kulak * 0.4);
    K[8].rotation.x = -1.6 * Math.max(w, g.kip === BAK ? 0.7 : 0); // kaçarken kuyruk kalkar
    K[1].rotation.x = -0.1 * w * Math.cos(6.28319 * q); K[2].rotation.x = 0.16 * w * Math.cos(6.28319 * (q - 0.1));
  }
  /** boy: gövde boyunca yer (artı geri), m: miktar */
  private savur(g: Govde, boy: number, m: number) {
    const r = this.r, fx = Math.sin(g.yon), fz = -Math.cos(g.yon), x = g.ag.position.x - fx * boy, z = g.ag.position.z - fz * boy, y = yukseklik(x, z), t = U.saat.value;
    for (let i = 0, n = Math.round(7 * m); i < n; i++) {
      const a = r() * 6.283, v = 0.4 + r() * 1.3;
      this.puf.dogur(t, x + Math.cos(a) * 0.2, y + 0.12, z + Math.sin(a) * 0.2, Math.cos(a) * v + fx * (g.hiz * 0.18 - 1), 0.8 + r() * 1.9 * m, Math.sin(a) * v + fz * (g.hiz * 0.18 - 1), 0.6 + r() * 0.7, 0.22, 0.6 + r() * 0.8, 0.8, r(), y, 0, 0, 2.6, 0.86, 0.89, 0.96, 3.6);
    }
    for (let i = 0, n = Math.round(22 * m); i < n; i++) {
      const a = r() * 6.283, v = 0.3 + r() * 1.8;
      this.tane.dogur(t, x, y + 0.1, z, Math.cos(a) * v + fx * g.hiz * 0.25, 1.2 + r() * 3 * m, Math.sin(a) * v + fz * g.hiz * 0.25, 0.6 + r() * 0.6, 0.012 + r() * 0.022, 0.01, 0.95, r(), y, 0, 0, 1, 0.92, 0.94, 1, 9.81);
    }
  }
}

export const kur: SurprizKur = () => new Geyik();
