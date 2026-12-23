import * as THREE from 'three/webgpu';
import { ara, gurultu, kar01, kis, rng, type Rng } from '../core/rng';
import { karoUv, type Karo } from './doku';

/** Yüzey parçası: köşe özniteliği aV.x = parça / 3 */
export const KABUK = 0, IGNE = 1, KAR = 2, DOLUKAR = 3;
/** aV.w içinde taşınan taç yarıçapı bu değere bölünür (m) */
export const TAC_AZAMI = 4;
export type Seviye = 0 | 1 | 2; // 2 = gölge

type V3 = [number, number, number];
const birim = (a: V3): V3 => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

/** Köşe biriktirici. Bütün bitkiler aynı köşe düzenini kullanır; böylece tek malzeme yeter. */
export class Geo {
  p: number[] = []; n: number[] = []; u: number[] = []; v: number[] = []; k: number[] = []; i: number[] = [];
  /** Köşe ekler; kabarma = karın kar=1 iken yukarı kabarması (m) */
  kose(p: V3, n: V3, uv: [number, number], parca: number, esnek: number, ao: number, tac: number, kabarma = 0): number {
    const m = birim(n);
    this.p.push(...p); this.n.push(...m); this.u.push(...uv);
    this.v.push(Math.round((parca / 3) * 255), Math.round(kis(esnek, 0, 1) * 255), Math.round(kis(ao, 0, 1) * 255), Math.round(kis(tac / TAC_AZAMI, 0, 1) * 255)); this.k.push(kabarma);
    return this.k.length - 1;
  }
  /** Satır başına s köşeli şeridi üçgenler. ters: sarım yönü */
  serit(b: number, satir: number, s: number, ters = false) {
    for (let r = 0; r < satir - 1; r++) for (let c = 0; c < s - 1; c++) {
      const a = b + r * s + c, d = a + s;
      if (ters) this.i.push(a, d, a + 1, a + 1, d, d + 1); else this.i.push(a, a + 1, d, a + 1, d + 1, d);
    }
  }
  bitir(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.p), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(this.n), 3));
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(this.u), 2));
    g.setAttribute('aV', new THREE.BufferAttribute(new Uint8Array(this.v), 4, true));
    g.setAttribute('aK', new THREE.BufferAttribute(new Float32Array(this.k), 1));
    g.setIndex(this.i); return g;
  }
}

interface TupAyar { yan: number; karo: Karo; esnek?: (t: number) => number; ao?: (t: number) => number; tac?: number; purtuk?: number; parca?: number }
/** Eğri boyunca kabuklu boru. yol: noktalar, r: yarıçaplar */
export function boru(g: Geo, yol: V3[], r: number[], a: TupAyar) {
  const b = g.k.length, n = yol.length; let once: V3 = [0, 0, 0];
  for (let j = 0; j < n; j++) {
    const q = yol[Math.min(n - 1, j + 1)], o = yol[Math.max(0, j - 1)], d = birim([q[0] - o[0], q[1] - o[1], q[2] - o[2]]);
    // Kesit çatısı: önceki yan vektörü taşı, burulma olmaz
    let s: V3 = j === 0 ? (Math.abs(d[1]) > 0.8 ? [1, 0, 0] : [0, 1, 0]) : once; const k = s[0] * d[0] + s[1] * d[1] + s[2] * d[2];
    s = birim([s[0] - d[0] * k, s[1] - d[1] * k, s[2] - d[2] * k]); once = s;
    const w: V3 = [d[1] * s[2] - d[2] * s[1], d[2] * s[0] - d[0] * s[2], d[0] * s[1] - d[1] * s[0]], t = j / (n - 1);
    for (let i = 0; i <= a.yan; i++) {
      const f = (i / a.yan) * Math.PI * 2, c = Math.cos(f), z = Math.sin(f), nn: V3 = [s[0] * c + w[0] * z, s[1] * c + w[1] * z, s[2] * c + w[2] * z];
      const rr = r[j] * (1 + (a.purtuk ?? 0) * gurultu((i % a.yan) * 1.7 + j * 0.31, j * 1.3, 17));
      g.kose([yol[j][0] + nn[0] * rr, yol[j][1] + nn[1] * rr, yol[j][2] + nn[2] * rr], nn, karoUv(a.karo, Math.abs((i / a.yan) * 2 - 1), j % 2), a.parca ?? KABUK, a.esnek?.(t) ?? 0, a.ao?.(t) ?? 1, a.tac ?? 0.4);
    }
  }
  g.serit(b, n, a.yan + 1);
}

/** Bir dal: kök yüksekliği, yön, boy, biçim. Her ayrıntı düzeyi aynı listeden kurulur. */
interface Dal { x: number; y: number; z: number; aci: number; L: number; W: number; egim: number; sark: number; kalk: number; karo: Karo; karo2: Karo; cadir: number; aoK: number; tac: number; kar: number; donme: number }
const nokta = (d: Dal, t: number, yan: number, W: number, cukur: number): V3 => {
  const r = d.L * t * (1 - 0.12 * d.sark * t), h = d.L * (d.egim * t - d.sark * t * t + d.kalk * t * t * t), c = Math.cos(d.aci), s = Math.sin(d.aci);
  return [d.x + c * r - s * yan * W * 0.5, d.y + h - Math.abs(yan) * W * cukur + yan * d.donme * W, d.z + s * r + c * yan * W * 0.5];
};
function dalYaz(g: Geo, d: Dal, sev: Seviye, gen = 1) {
  const c = Math.cos(d.aci), s = Math.sin(d.aci), W = d.W * gen, seg = sev === 0 ? (d.L > 1.7 ? 4 : d.L > 0.6 ? 3 : 2) : sev === 1 ? 2 : 1;
  const ao = (t: number, yan: number) => kis(d.aoK * (0.26 + 0.74 * Math.pow(t, 0.8)) * (1 - 0.12 * Math.abs(yan)), 0.05, 1);
  let b = g.k.length;
  const yanlar = sev === 2 ? [-1, 1] : [-1, 0, 1];
  for (let j = 0; j <= seg; j++) { const t = j / seg; for (const y of yanlar)
    g.kose(nokta(d, t, y, W, d.cadir), [c * 0.55 - s * y * 0.6, 0.62, s * 0.55 + c * y * 0.6], karoUv(d.karo, (y + 1) / 2, t), IGNE, t * t * 0.8 + 0.05, ao(t, y), d.tac); }
  g.serit(b, seg + 1, yanlar.length);
  if (sev < 2 && d.L > 0.35) { // sarkan sürgün perdesi: yandan bakınca dalın kalınlığı
    const n = sev === 0 ? 2 : 1, H = Math.min(0.75, 0.2 + d.W * 0.4) * (sev ? 1.25 : 1); b = g.k.length;
    for (let j = 0; j <= n; j++) { const t = 0.1 + (0.86 * j) / n, p = nokta(d, t, 0, W, 0);
      for (const y of [0, 1]) g.kose([p[0] - s * y * 0.06, p[1] - y * H * (1 - 0.85 * t * t), p[2] + c * y * 0.06], [c * 0.75, 0.12 - y * 0.35, s * 0.75], karoUv(d.karo2, d.karo2 === 'sarkan' ? y : 0.5 + 0.5 * y, t), IGNE, t * t * 0.8 + 0.05, ao(t, 0) * (0.85 - 0.35 * y), d.tac); }
    g.serit(b, n + 1, 2);
  }
  if (sev < 2 && d.kar > 0) { // kar kütlesi: iğnelerin üstünde kubbe kesitli ikinci yüzey
    const n = sev === 0 ? (d.L > 1.2 ? 3 : 2) : 1, sut = sev === 0 ? [-1, -0.42, 0.42, 1] : [-1, 0, 1]; b = g.k.length;
    for (let j = 0; j <= n; j++) { const t = 0.03 + (0.95 * j) / n, kabar = d.kar * (0.55 + 0.6 * Math.sin(Math.PI * Math.min(1, t * 0.9 + 0.1)));
      for (const y of sut) { const p = nokta(d, t, y * 0.95, W, d.cadir); p[1] += 0.016 - (Math.abs(y) < 0.5 ? 0 : 0.01);
        g.kose(p, [c * (0.2 + 0.4 * t) - s * y * 0.7, 0.85, s * (0.2 + 0.4 * t) + c * y * 0.7], karoUv(d.karo, (y * 0.95 + 1) / 2, t), KAR, t * t * 0.8 + 0.05, kis(ao(t, 0) + 0.25, 0, 1), d.tac, Math.abs(y) < 0.5 ? kabar : 0); } }
    g.serit(b, n + 1, sut.length);
  }
}
/** Gövde dibindeki kar yığını; ağacı zemine oturtur */
function dipKar(g: Geo, R: number, H: number, yan: number, r: Rng) {
  const b = g.k.length, f0 = r() * 9;
  for (const [q, h] of [[0.12, 1], [0.5, 0.6], [1, -1.6]]) for (let i = 0; i <= yan; i++) {
    const f = (i / yan) * Math.PI * 2, k = 1 + 0.28 * gurultu(Math.cos(f) * 1.4 + f0, Math.sin(f) * 1.4, 5);
    g.kose([Math.cos(f) * R * q * k, H * h, Math.sin(f) * R * q * k], [Math.cos(f) * 0.5, 1, Math.sin(f) * 0.5], karoUv('kabukG', i % 2, q), DOLUKAR, 0, 0.55 + 0.45 * q, 2.5);
  }
  g.serit(b, 3, yan + 1);
}
function govde(r: Rng, H: number, kalin: number, egik: number): (y: number) => V3 {
  const a = r() * 6.3, f = r() * 6.3; void kalin;
  return (y) => { const t = y / H; return [Math.cos(a) * egik * t * t * H + 0.05 * Math.sin(y * 0.8 + f) * t, y, Math.sin(a) * egik * t * t * H + 0.05 * Math.cos(y * 0.7 + f) * t]; };
}

/** Göknar çeşitleri: taç yarıçapı, taç başlangıcı, biçim üssü, sarkma, seyreklik, boy */
const GOKNAR = [
  { R: 2.35, y0: 1.1, us: 0.82, sark: 0.42, ara: 0.36, H: 13.2, egik: 0.004, bos: 0.03 },
  { R: 1.75, y0: 0.7, us: 0.7, sark: 0.6, ara: 0.34, H: 13.4, egik: 0.012, bos: 0.05 },
  { R: 2.7, y0: 2.3, us: 0.75, sark: 0.36, ara: 0.4, H: 12.8, egik: 0.006, bos: 0.1 },
  { R: 2.0, y0: 3.3, us: 0.62, sark: 0.52, ara: 0.38, H: 13.3, egik: 0.016, bos: 0.13 },
  { R: 2.55, y0: 0.35, us: 0.95, sark: 0.48, ara: 0.35, H: 12.4, egik: 0.003, bos: 0.02 },
  { R: 1.95, y0: 1.7, us: 0.6, sark: 0.7, ara: 0.42, H: 13.0, egik: 0.02, bos: 0.2 },
];
const CAM = [
  { R: 2.9, y0: 5.6, H: 13.0, egik: 0.02, ara: 0.34 }, { R: 2.4, y0: 4.2, H: 13.3, egik: 0.012, ara: 0.36 },
  { R: 3.2, y0: 6.6, H: 12.4, egik: 0.03, ara: 0.3 }, { R: 2.2, y0: 7.2, H: 13.3, egik: 0.016, ara: 0.3 },
];
const seyrelt = <T,>(l: T[], n: number, f: (d: T) => void) => { for (let i = 0; i < l.length; i += n) f(l[i]); };

export function goknar(c: number, sev: Seviye): THREE.BufferGeometry {
  const P = GOKNAR[c], r = rng(300 + c * 31), g = new Geo(), H = P.H, mer = govde(r, H, 0.2, P.egik), dallar: Dal[] = [];
  let a0 = r() * 6;
  for (let y = P.y0; y < H - 0.55; y += P.ara * (0.75 + 0.5 * r()) * ara(1, 0.72, (y - P.y0) / (H - P.y0))) {
    const t = (y - P.y0) / (H - P.y0), dolgun = kar01(-0.12, 0.13, t), Ry = P.R * Math.pow(1 - t, P.us) * dolgun + 0.16, say = Math.round(ara(6.6, 4, t)), halka = 0.86 + 0.26 * r();
    a0 += 2.4;
    for (let i = 0; i < say; i++) {
      const aci = a0 + ((i + (r() - 0.5) * 0.55) / say) * Math.PI * 2;
      const L = Ry * halka * (0.76 + 0.42 * r()) * (1 + 0.2 * gurultu(Math.cos(aci) * 1.3 + c * 7, y * 0.32 + Math.sin(aci) * 1.3, 90 + c)); if (r() < P.bos) continue;
      const m = mer(y);
      dallar.push({ x: m[0], y: y + (r() - 0.5) * 0.12, z: m[2], aci, L, W: kis(L * 0.78, 0.36, 1.5) * (0.85 + 0.3 * r()), egim: ara(0.02, 0.62, t * t) + (r() - 0.5) * 0.14, sark: P.sark * ara(1.05, 0.55, t) * (0.8 + 0.4 * r()), kalk: 0.14 + 0.12 * r(),
        karo: r() < 0.5 ? 'goknar1' : 'goknar2', karo2: 'sarkan', cadir: 0.12 + 0.2 * r(), aoK: ara(0.72, 1, kar01(0, 0.35, t)), tac: Ry + 0.25, kar: (0.05 + 0.055 * Math.min(L, 2)) * (0.7 + 0.7 * r()), donme: (r() - 0.5) * 0.3 });
    }
  }
  const yan = sev === 0 ? 9 : sev === 1 ? 5 : 4, n = sev === 0 ? 12 : sev === 1 ? 4 : 3, yol: V3[] = [], rr: number[] = [];
  for (let j = 0; j <= n; j++) { const y = -0.3 + Math.pow(j / n, 1.15) * (H - 0.2); yol.push(mer(Math.max(0, y)).map((v, i) => (i === 1 ? y : v)) as V3); rr.push(0.185 * Math.pow(1 - j / (n + 0.25), 0.85) + 0.012 + 0.13 * Math.exp(-Math.max(0, y) * 3.2)); }
  boru(g, yol, rr, { yan, karo: 'kabukG', purtuk: sev ? 0 : 0.14, ao: (t) => { const y = t * H; return y < P.y0 ? ara(0.85, 0.6, y / P.y0) : 0.3; }, tac: 1.4 });
  if (sev === 0) {
    for (let i = 0; i < 9 && P.y0 > 0.9; i++) { const y = 0.7 + r() * (P.y0 + 0.5), a = r() * 6.3, m = mer(y), L = 0.3 + 0.6 * r(); // alttaki kuru dallar
      boru(g, [[m[0], y, m[2]], [m[0] + Math.cos(a) * L * 0.6, y - 0.05 * L, m[2] + Math.sin(a) * L * 0.6], [m[0] + Math.cos(a + 0.2) * L, y - 0.2 * L, m[2] + Math.sin(a + 0.2) * L]], [0.018, 0.012, 0.004], { yan: 3, karo: 'kabukG', ao: () => 0.6, tac: 1.4 }); }
  }
  if (sev < 2) dipKar(g, 0.55, 0.22, sev ? 6 : 10, r);
  if (sev === 0) for (const d of dallar) dalYaz(g, d, 0); else seyrelt(dallar, sev === 1 ? 3 : 4, (d) => dalYaz(g, d, sev, 1.75));
  // Tepe sürgünü
  const m = mer(H - 0.9);
  for (let i = 0; i < (sev ? 2 : 3); i++) dalYaz(g, { x: m[0], y: H - 1.05, z: m[2], aci: i * 2.1 + 0.4, L: 0.13, W: 0.42, egim: 7.5, sark: 0, kalk: 0, karo: 'goknar2', karo2: 'sarkan', cadir: 0, aoK: 1, tac: 0.4, kar: 0.015, donme: 0 }, sev);
  return g.bitir();
}

export function cam(c: number, sev: Seviye): THREE.BufferGeometry {
  const P = CAM[c], r = rng(700 + c * 47), g = new Geo(), H = P.H, mer = govde(r, H, 0.2, P.egik), dallar: Dal[] = [], kollar: { yol: V3[]; r: number }[] = [];
  let a0 = r() * 6;
  for (let y = P.y0; y < H - 0.5; y += P.ara * (0.7 + 0.6 * r())) {
    const t = (y - P.y0) / (H - P.y0), R = P.R * Math.pow(Math.sin(Math.PI * kis(0.24 + t * 0.7, 0, 1)), 0.7) * (0.75 + 0.35 * r());
    for (let i = 0; i < 2; i++) {
      a0 += 2.0 + r() * 0.9; const L = R * (0.6 + 0.5 * r()) * (1 + 0.3 * gurultu(Math.cos(a0) * 1.2 + c * 5, Math.sin(a0) * 1.2 + y * 0.3, 60 + c)), m = mer(y), eg = ara(0.12, 0.75, t) + (r() - 0.5) * 0.25;
      const k = (q: number): V3 => [m[0] + Math.cos(a0) * L * q, y + L * (eg * q - 0.28 * q * q), m[2] + Math.sin(a0) * L * q];
      kollar.push({ yol: [k(0), k(0.45), k(0.85)], r: 0.026 + 0.024 * L });
      const say = L > 1.4 ? 4 : 3;
      for (let j = 0; j < say; j++) { const q = 0.34 + 0.5 * (j / (say - 1)), p = k(q), yan = j === say - 1 ? 0 : j % 2 ? 0.95 : -0.95, l = (0.62 + 0.3 * L * (1 - q * 0.4)) * (0.8 + 0.4 * r());
        dallar.push({ x: p[0], y: p[1], z: p[2], aci: a0 + yan + (r() - 0.5) * 0.4, L: l, W: l * 0.72, egim: 0.1 + 0.75 * r(), sark: 0.35 + 0.5 * r(), kalk: 0.1, karo: r() < 0.5 ? 'cam1' : 'cam2', karo2: r() < 0.5 ? 'cam1' : 'cam2', cadir: 0.12 + 0.2 * r(), aoK: ara(0.62, 1, kar01(0.1, 0.8, Math.hypot(p[0] - m[0], p[2] - m[2]) / P.R)), tac: R + 0.4, kar: 0.075 + 0.06 * r(), donme: (r() - 0.5) * 1.1 }); }
    }
  }
  const yan = sev === 0 ? 10 : sev === 1 ? 5 : 4, n = sev === 0 ? 13 : sev === 1 ? 5 : 3, yol: V3[] = [], rr: number[] = [];
  for (let j = 0; j <= n; j++) { const y = -0.3 + (j / n) * (H - 0.3); yol.push(mer(Math.max(0, y)).map((v, i) => (i === 1 ? y : v)) as V3); rr.push(0.2 * Math.pow(1 - j / (n + 0.4), 0.7) + 0.015 + 0.12 * Math.exp(-Math.max(0, y) * 3)); }
  boru(g, yol, rr, { yan, karo: 'kabukC', purtuk: sev ? 0 : 0.16, ao: (t) => (t * H < P.y0 ? 0.85 : 0.4), tac: 1.2 });
  if (sev < 2) { /* kolların hepsi kalır: atılan kolun sürgünleri havada dururdu */ kollar.forEach((k) => boru(g, sev ? [k.yol[0], k.yol[2]] : k.yol, sev ? [k.r * 1.1, k.r * 0.75] : [k.r, k.r * 0.8, k.r * 0.55], { yan: 3, karo: 'kabukC', ao: (t) => 0.35 + 0.4 * t, tac: 1.6, esnek: (t) => t * 0.2 })); dipKar(g, 0.58, 0.22, sev ? 6 : 10, r); }
  if (sev === 0) for (let i = 0; i < 6; i++) { const y = 1.6 + r() * (P.y0 - 1.6), a = r() * 6.3, m = mer(y), L = 0.25 + 0.7 * r(); boru(g, [[m[0], y, m[2]], [m[0] + Math.cos(a) * L, y + 0.05, m[2] + Math.sin(a) * L]], [0.024, 0.008], { yan: 3, karo: 'kabukC', tac: 1.2 }); }
  if (sev === 0) for (const d of dallar) dalYaz(g, d, 0); else seyrelt(dallar, sev === 1 ? 2 : 4, (d) => dalYaz(g, d, sev, sev === 1 ? 1.35 : 1.7));
  const m = mer(H - 0.8);
  for (let i = 0; i < 4; i++) dalYaz(g, { x: m[0], y: H - 0.95, z: m[2], aci: i * 1.6, L: 0.95, W: 0.7, egim: 0.75, sark: 0.1, kalk: 0, karo: 'cam2', karo2: 'cam1', cadir: 0.2, aoK: 1, tac: 1, kar: 0.07, donme: 0.1 }, sev);
  return g.bitir();
}

/** 0,1 ardıç; 2,3 yapraksız kuşburnu; 4 kar altında kalmış bodur ardıç */
export function cali(c: number, sev: 0 | 2): THREE.BufferGeometry {
  const r = rng(1200 + c * 13), g = new Geo(), cubuk = c === 2 || c === 3, n = cubuk ? 13 : c === 4 ? 26 : 38, H = [1.1, 0.85, 1.25, 1.05, 0.7][c], Y = [0.85, 1.15, 0.8, 1.0, 1.05][c];
  for (let i = 0; i < n; i++) {
    const aci = i * 2.399 + r() * 0.5, dis = Math.sqrt((i + 0.5) / n), L = Math.hypot(H * (1.05 - 0.5 * dis), Y * dis) * (0.85 + 0.35 * r()), eg = (H * (1.12 - 0.72 * dis)) / Math.max(0.2, Y * dis);
    const L2 = L / Math.sqrt(1 + eg * eg);
    dalYaz(g, { x: (r() - 0.5) * 0.16, y: -0.04, z: (r() - 0.5) * 0.16, aci, L: L2, W: cubuk ? L * 0.62 : L * 0.42, egim: eg * 1.12, sark: eg * 0.16, kalk: 0, karo: cubuk ? 'cubuk' : 'ardic', karo2: cubuk ? 'cubuk' : 'ardic', cadir: cubuk ? 0 : 0.2, aoK: 0.95, tac: Y, kar: cubuk ? 0.012 : 0.05 + 0.04 * r(), donme: (r() - 0.5) * (cubuk ? 1.4 : 0.7) }, sev);
  }
  if (cubuk && sev === 0) for (let i = 0; i < 6; i++) { const a = i * 1.05 + r(), e = 0.25 + 0.4 * r(), h = H * (0.55 + 0.3 * r()); boru(g, [[0, -0.1, 0], [Math.cos(a) * e * 0.35, h * 0.5, Math.sin(a) * e * 0.35], [Math.cos(a) * e, h, Math.sin(a) * e]], [0.013, 0.009, 0.004], { yan: 3, karo: 'kabukC', esnek: (t) => t * t * 0.7, tac: Y }); }
  if (sev === 0) dipKar(g, c === 4 ? 0.8 : 0.6, c === 4 ? 0.34 : 0.14, 12, r);
  return g.bitir();
}

/**
 * Devrik gövde. Yerel eksen: uzun eksen -Z (donus kuralı), y=0 yol zemini, gövde ekseni ortada 1,25 m.
 * arka/on: uçların altındaki zeminin ortaya göre yüksekliği; kök tabağı ve kırık dallar buraya basar.
 */
export function kutuk(en: number, arka: number, on: number): THREE.BufferGeometry {
  const r = rng(91), g = new Geo(), E = 1.25, n = 18, yol: V3[] = [], rr: number[] = [];
  const mer = (t: number): V3 => [0.09 * Math.sin(t * 5 + 1), E + 0.05 * Math.sin(t * 7), en / 2 - t * en]; // t=0 kök ucu (+Z)
  for (let j = 0; j <= n; j++) { const t = j / n; yol.push(mer(t)); rr.push(0.225 * ara(1.1, 0.86, t) + 0.16 * Math.exp(-t * 26)); }
  boru(g, yol, rr, { yan: 14, karo: 'kabukG', purtuk: 0.12, ao: () => 0.9, tac: 0.5 });
  { // kırık uç yüzeyi
    const u = yol[n], b = g.kose([u[0], u[1], u[2] - 0.1], [0, 0, -1], karoUv('kabukC', 0.5, 0.5), KABUK, 0, 1, 0.5); let once = -1;
    for (let i = 0; i <= 12; i++) { const f = (i / 12) * 6.2832, q = g.kose([u[0] + Math.cos(f) * 0.2, u[1] + Math.sin(f) * 0.2, u[2] + 0.02 - 0.22 * r()], [Math.cos(f) * 0.4, Math.sin(f) * 0.4, -1], karoUv('kabukC', i % 2, 0.9), KABUK, 0, 1, 0.5); if (once >= 0) g.i.push(b, q, once); once = q; }
  }
  // Kök tabağı: gövdeden dışa ve aşağı kıvrılan kökler + topraklı göbek
  for (let i = 0; i < 17; i++) {
    const f = (i / 17) * 6.2832 + (r() - 0.5) * 0.3, L = (Math.sin(f) > 0 ? 0.55 : 0.85) + 0.5 * r(), z = en / 2, c = Math.cos(f), s = Math.sin(f), asagi = s < 0 ? Math.min(L * 1.25, (E - arka + 0.25) / Math.max(0.35, -s)) : L, k = 0.055 + 0.05 * r();
    boru(g, [[c * 0.1, E + s * 0.1, z - 0.1], [c * asagi * 0.4, E + s * asagi * 0.4, z + 0.16], [c * asagi * 0.75, E + s * asagi * 0.75, z + 0.12 + 0.2 * r()], [c * asagi + (r() - 0.5) * 0.3, E + s * asagi + (r() - 0.5) * 0.2, z + 0.1 + 0.4 * r()]], [k * 1.7, k, k * 0.6, 0.008], { yan: 5, karo: 'kabukG', ao: () => 0.75, purtuk: 0.3, tac: 0.8 });
  }
  { const b = g.k.length; for (let j = 0; j <= 4; j++) for (let i = 0; i <= 14; i++) { const f = (i / 14) * 6.2832, q = j / 4, R = 0.72 * q * (1 + 0.3 * gurultu(Math.cos(f) * 2, Math.sin(f) * 2, 7)); g.kose([Math.cos(f) * R, E + Math.sin(f) * R, en / 2 + 0.2 - 0.3 * q * q + 0.06 * gurultu(i * 1.3, j * 2.1, 8)], [Math.cos(f) * q, Math.sin(f) * q, 0.9], karoUv('kabukG', Math.abs((i / 7) - 1), q), KABUK, 0, 0.55, 0.8); } g.serit(b, 5, 15, true); }
  // Kırık dallar; ön uçtakiler zemine basan ayaklar
  const dallar: [number, number, number, number][] = [[0.93, -1.95, 0, 0.1], [0.84, -1.12, 0, 0.085], [0.97, -1.4, 0, 0.07], [0.72, 0.5, 0.7, 0.045], [0.6, 2.4, 0.5, 0.04], [0.52, 1.2, 0.35, 0.035], [0.4, 0.1, 0.45, 0.04], [0.33, 2.9, 0.6, 0.035], [0.8, 2.0, 0.9, 0.04], [0.24, 1.7, 0.3, 0.035]];
  for (const [t, f, L0, k] of dallar) {
    const m = mer(t), c = Math.cos(f), s = Math.sin(f), zem = ara(0, on, (t - 0.5) * 2), L = L0 || (m[1] - zem + 0.15) / -s;
    boru(g, [m, [m[0] + c * L * 0.5 + 0.09 * L * (r() - 0.5), m[1] + s * L * 0.46, m[2] - 0.2 * L * r()], [m[0] + c * L, m[1] + s * L, m[2] - 0.3 * L]], [k * 1.3, k, L0 ? k * 0.55 : k * 0.6], { yan: 6, karo: 'kabukG', purtuk: 0.2, tac: 0.6 });
  }
  // Uçta kalan birkaç yeşil dal; yol açıklığına sarkmaz
  for (let i = 0; i < 34; i++) { const t = 0.8 + 0.19 * r(), m = mer(t), a = -Math.PI / 2 + (r() - 0.5) * 4.4; dalYaz(g, { x: m[0], y: m[1] + 0.12 - 0.3 * r(), z: m[2], aci: a, L: 0.8 + 0.7 * r(), W: 0.95, egim: 0.35 - 1.3 * r(), sark: 0.4, kalk: 0, karo: 'goknar1', karo2: 'sarkan', cadir: 0.25, aoK: 0.9, tac: 0.9, kar: 0.08, donme: (r() - 0.5) * 0.4 }, 0); }
  { // Üstte boydan boya kar: kubbe kesit, düzensiz kenar, yer yer kopuk
    const S = 34, C = 6, b = g.k.length;
    for (let j = 0; j <= S; j++) { const t = 0.015 + 0.965 * (j / S), m = mer(t), R = 0.225 * ara(1.1, 0.86, t) + 0.16 * Math.exp(-t * 26), dol = kis(0.75 + 0.65 * gurultu(t * 9, 3, 21), 0.12, 1.25) * (j === 0 || j === S ? 0.1 : 1);
      for (let i = 0; i <= C; i++) { const q = (i / C) * 2 - 1, f = q * (0.95 + 0.2 * gurultu(t * 14, i, 22)) * Math.min(1, 0.6 + dol * 0.4), kal = (1 - q * q) * 0.17 * dol, rad = R + 0.012;
        g.kose([m[0] + Math.sin(f) * rad * 1.04, m[1] + Math.cos(f) * rad - Math.abs(q) * 0.015, m[2]], [Math.sin(f * 1.35), Math.cos(f * 1.2), 0.25 * gurultu(t * 20, i, 23)], karoUv('kabukG', i % 2, j % 2), DOLUKAR, 0, 1, 3, kal); } }
    g.serit(b, S + 1, C + 1);
  }
  return g.bitir();
}
