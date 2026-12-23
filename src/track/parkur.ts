import type { BolumId, Yuzey } from '../contracts/types';
import { ara, fbm, kar01, kis } from '../core/rng';

export interface Bolum {
  id: BolumId; ad: string; tanim: string; s0: number; s1: number;
  egim: number; gunes0: number; gunes1: number; hedef: number;
}
export const BOLUMLER: Bolum[] = [
  { id: 'zirve', ad: 'Zirve', tanim: 'Bulutların üstünde, son ışıkla.', s0: 0, s1: 1100, egim: 0.18, gunes0: 10, gunes1: 7.5, hedef: 66 },
  { id: 'orman', ad: 'Orman', tanim: 'Işık çubukları arasında, dar ve hızlı.', s0: 1100, s1: 2100, egim: 0.16, gunes0: 6.5, gunes1: 3.8, hedef: 72 },
  { id: 'koy', ad: 'Köy Yolu', tanim: 'Bacalar tütüyor, gün bitiyor.', s0: 2100, s1: 3000, egim: 0.13, gunes0: 2.8, gunes1: -0.6, hedef: 72 },
  { id: 'sehir', ad: 'Şehir', tanim: 'Işıklar yandı, istasyon aşağıda.', s0: 3000, s1: 3800, egim: 0.12, gunes0: -2.5, gunes1: -5, hedef: 72 },
];
export const TOPLAM = 3800;
/** Bitişten sonra durma alanı */
export const KUYRUK = 90;
export const bolumBul = (id: BolumId) => BOLUMLER.find((b) => b.id === id)!;
export const bolumAt = (s: number) => BOLUMLER.find((b) => s < b.s1) ?? BOLUMLER[3];

/** [bölüm içi metre, açı (derece, + sağ), yarıçap] */
type Viraj = [number, number, number];
const VIRAJ: Record<BolumId, Viraj[]> = {
  zirve: [[50, 22, 260], [285, -58, 56], [400, 46, 90], [525, -18, 130], [700, 44, 85], [800, -56, 58], [905, 24, 110], [1010, 6, 120]],
  orman: [[50, 26, 62], [120, -58, 46], [215, 62, 43], [310, -56, 44], [405, 54, 38], [550, -34, 70], [690, -46, 34], [775, 62, 40], [875, -50, 44], [955, 34, 60]],
  koy: [[50, 34, 48], [125, -60, 31], [215, 54, 33], [315, -42, 40], [455, 78, 19], [525, -88, 19], [640, 52, 30], [735, -44, 38], [815, 30, 60]],
  sehir: [[50, 42, 30], [120, -68, 24], [205, 64, 20], [290, -62, 21], [545, 50, 26], [620, -34, 42]],
};
/** Özellik noktaları (mutlak s) */
export const OZEL = {
  sirt: 600, kayaBogazi: [900, 965] as const,
  oluk: [1410, 1470] as const, dere: [1620, 1645] as const, bosluk: [1700, 1745] as const,
  meydan: [2790, 2850] as const, merdiven: [3392, 3404] as const, basamak: 18, pazar: [3440, 3530] as const, sonDuzluk: 3650,
};

export const N = TOPLAM + KUYRUK + 1;
const PX = new Float64Array(N), PY = new Float64Array(N), PZ = new Float64Array(N);
const PH = new Float64Array(N), PK = new Float64Array(N), PW = new Float64Array(N);
let hazir = false;

function yumusat(a: Float64Array, r: number) {
  const o = new Float64Array(a.length);
  for (let i = 0; i < a.length; i++) {
    let t = 0, w = 0;
    for (let k = -r; k <= r; k++) { const j = i + k; if (j < 0 || j >= a.length) continue; const g = r + 1 - Math.abs(k); t += a[j] * g; w += g; }
    o[i] = t / w;
  }
  a.set(o);
}

function kur() {
  if (hazir) return;
  hazir = true;
  const egim = new Float64Array(N);
  for (const b of BOLUMLER) {
    for (const [a, aci, R] of VIRAJ[b.id]) {
      const rad = (aci * Math.PI) / 180, uz = Math.abs(rad) * R;
      // Yay uzunluğu tam metreye yuvarlanır, eğrilik açı korunacak biçimde düzeltilir.
      const n = Math.max(1, Math.round(uz));
      for (let i = 0; i < n; i++) PK[b.s0 + a + i] += rad / n;
    }
    for (let s = b.s0; s < b.s1; s++) {
      const l = s - b.s0;
      egim[s] = b.egim * (1 + 0.28 * Math.sin(l / 41 + b.s0) + 0.16 * Math.sin(l / 17.3 + 2));
    }
  }
  for (let s = 0; s < 40; s++) egim[s] = ara(0.10, 0.2, s / 40);
  // Zirvedeki sırt: düzlenir, sonra kırılır.
  for (let s = 560; s < 600; s++) egim[s] = ara(egim[s], 0.05, kar01(560, 585, s));
  for (let s = 600; s < 632; s++) egim[s] = 0.33;
  for (let s = 632; s < 662; s++) egim[s] = ara(0.29, 0.17, (s - 632) / 30);
  for (let s = 1615; s < 1650; s++) egim[s] = 0.09;
  for (let s = OZEL.merdiven[0]; s < OZEL.merdiven[1]; s++) egim[s] = 0.27;
  for (let s = TOPLAM; s < N; s++) egim[s] = ara(0.08, -0.03, kar01(0, 60, s - TOPLAM));
  yumusat(egim, 3);
  // Virajlar arası hafif kıvrım; imza düzlükleri düz kalır.
  yumusat(PK, 7);
  for (const b of BOLUMLER) {
    for (let s = b.s0; s < b.s1; s++) {
      const l = s - b.s0;
      let w: number;
      if (b.id === 'zirve') { w = 18 + 3.5 * Math.sin(l / 90); if (l < 160) w = 22; w = ara(w, 11, kar01(870, 900, l) * (1 - kar01(965, 1000, l))); w = ara(w, 9, kar01(1050, 1100, l)); }
      else if (b.id === 'orman') { w = 7.6 + 1.1 * Math.sin(l / 63); w = ara(w, 9, 1 - kar01(0, 40, l)); }
      else if (b.id === 'koy') { w = 6 + 0.8 * Math.sin(l / 47); w = ara(w, 7, kar01(690, 700, l) * (1 - kar01(745, 760, l))); if (l > 440 && l < 570) w = 7; }
      else { w = 6 + 1 * Math.sin(l / 39 + 1); if (l > 430 && l < 540) w = 8; if (l > 385 && l < 412) w = 5; if (l > 650) w = 8; }
      PW[s] = w;
    }
  }
  for (let s = TOPLAM; s < N; s++) PW[s] = 14;
  yumusat(PW, 8);
  let h = 0, x = 0, y = 0, z = 0;
  for (let s = 0; s < N; s++) {
    PX[s] = x; PY[s] = y; PZ[s] = z; PH[s] = h;
    const hm = h + PK[s] / 2;
    x += Math.sin(hm); z -= Math.cos(hm); y -= egim[s];
    h += PK[s];
  }
  // Son istasyon y=0 olsun
  const dy = PY[TOPLAM];
  for (let s = 0; s < N; s++) PY[s] -= dy;
}
kur();
/** 1 m aralıklı ham örnekler (salt okunur) */
export const ORNEK = { x: PX, y: PY, z: PZ, yon: PH, egrilik: PK, en: PW };

export interface YolNokta { x: number; y: number; z: number; yon: number; egrilik: number; en: number }
export function yolda(s: number, o: YolNokta = { x: 0, y: 0, z: 0, yon: 0, egrilik: 0, en: 0 }): YolNokta {
  const c = kis(s, 0, N - 1.001), i = Math.floor(c), f = c - i;
  o.x = ara(PX[i], PX[i + 1], f); o.y = ara(PY[i], PY[i + 1], f); o.z = ara(PZ[i], PZ[i + 1], f);
  o.yon = ara(PH[i], PH[i + 1], f); o.egrilik = ara(PK[i], PK[i + 1], f); o.en = ara(PW[i], PW[i + 1], f);
  return o;
}
/** Yol noktasından yanal kaymayla dünya konumu */
export function yandan(s: number, u: number) {
  const p = yolda(s);
  return { x: p.x + Math.cos(p.yon) * u, y: p.y, z: p.z + Math.sin(p.yon) * u, yon: p.yon };
}

/** z azalan olduğu için kaba arama: z -> s */
export function zdenS(z: number): number {
  let a = 0, b = N - 1;
  while (b - a > 1) { const m = (a + b) >> 1; if (PZ[m] > z) a = m; else b = m; }
  return a;
}
export interface Izdusum { s: number; u: number; uzaklik: number }
const _iz: Izdusum = { s: 0, u: 0, uzaklik: 0 };
/** En yakın yol noktası. ipucu verilirse yalnızca çevresine bakar (fizik için). */
export function izdusum(x: number, z: number, ipucu = -1, o: Izdusum = _iz): Izdusum {
  let a: number, b: number, adim: number;
  if (ipucu >= 0) { a = Math.max(0, Math.floor(ipucu) - 14); b = Math.min(N - 1, a + 30); adim = 1; }
  else {
    // En yakın nokta z-komşusundan en fazla, z-komşusunun uzaklığı kadar ötededir.
    const s = zdenS(z), d = Math.abs(x - PX[s]) + 4;
    let r = Math.min(d * 1.6 + 20, 420);
    a = Math.max(0, Math.floor(s - r)); b = Math.min(N - 1, Math.ceil(s + r)); adim = 3;
  }
  let en = 1e18, ei = a;
  for (let i = a; i <= b; i += adim) { const dx = x - PX[i], dz = z - PZ[i], d = dx * dx + dz * dz; if (d < en) { en = d; ei = i; } }
  if (adim > 1) for (let i = Math.max(0, ei - 3); i <= Math.min(N - 1, ei + 3); i++) { const dx = x - PX[i], dz = z - PZ[i], d = dx * dx + dz * dz; if (d < en) { en = d; ei = i; } }
  // Komşu iki parçaya kesin izdüşüm
  let es = ei, eu = 0, ed = 1e18;
  for (let k = -1; k <= 0; k++) {
    const i = ei + k; if (i < 0 || i >= N - 1) continue;
    const ax = PX[i], az = PZ[i], bx = PX[i + 1] - ax, bz = PZ[i + 1] - az, L = bx * bx + bz * bz;
    const uc = i === N - 2 ? 1e9 : 1, bas = i === 0 ? -1e9 : 0;
    const t = kis(((x - ax) * bx + (z - az) * bz) / L, bas, uc);
    const dx = x - ax - bx * t, dz = z - az - bz * t, d = dx * dx + dz * dz;
    if (d < ed) { ed = d; es = i + t; eu = (dx * -bz + dz * bx) / Math.sqrt(L); }
  }
  o.s = es; o.uzaklik = Math.sqrt(ed); o.u = eu >= 0 ? o.uzaklik : -o.uzaklik;
  return o;
}

export const MU: Record<Yuzey, number> = { ezilmis: 0.04, sehirkari: 0.05, incekar: 0.06, tas: 0.06, camur: 0.11, buz: 0.02, derin: 0.16 };
export const TUTUS: Record<Yuzey, number> = { ezilmis: 1, sehirkari: 1, incekar: 0.97, tas: 0.92, camur: 1, buz: 0.5, derin: 0.9 };
export const PURUZ: Record<Yuzey, number> = { ezilmis: 0.12, sehirkari: 0.2, incekar: 0.35, tas: 1, camur: 0.3, buz: 0.04, derin: 0.2 };

export function yuzeyAt(s: number, u: number): Yuzey {
  const yari = yolda(s, _y).en / 2;
  if (Math.abs(u) > yari + 0.7) return 'derin';
  if (s >= OZEL.dere[0] && s <= OZEL.dere[1]) return 'buz';
  if (s < 2100) return 'ezilmis';
  if (s < 3000) {
    const n = fbm(s / 26, u / 5 + 9, 2, 77);
    if (s > 2770 && s < 2870) return 'tas';
    if (n > 0.27) return 'camur';
    if (n < -0.16) return 'incekar';
    return 'ezilmis';
  }
  if (s >= OZEL.merdiven[0] && s <= OZEL.merdiven[1]) return 'tas';
  if (s > 3440 && s < 3530) return 'tas';
  return 'sehirkari';
}
const _y: YolNokta = { x: 0, y: 0, z: 0, yon: 0, egrilik: 0, en: 0 };
/** Güneş yüksekliği (derece) */
export function gunesAcisi(s: number): number {
  const b = bolumAt(s), i = BOLUMLER.indexOf(b), t = (s - b.s0) / (b.s1 - b.s0);
  const v = ara(b.gunes0, b.gunes1, kis(t, 0, 1));
  const son = BOLUMLER[i + 1];
  return son && s > b.s1 - 60 ? ara(v, son.gunes0, kar01(b.s1 - 60, b.s1, s)) : v;
}
