import type { KabinDurum } from '../contracts/types';
import { ara, kar01, kis } from '../core/rng';
import { BOLUMLER, bolumAt, N, ORNEK, TOPLAM, yandan } from '../track/parkur';
import tablo from './kabin-tablo.json';

/** Direkler: kablo hattı yola yumuşak biçimde eşlik eder. */
export interface Direk { s: number; x: number; y: number; z: number; zemin: number }
const ARALIK = 95;
/** Yumuşatılmış hat: yolun ±70 m ortalaması + yanal açıklık */
function hat(s: number) {
  let x = 0, z = 0, n = 0;
  for (let k = -70; k <= 70; k += 10) { const i = Math.round(kis(s + k, 0, N - 1)); x += ORNEK.x[i]; z += ORNEK.z[i]; n++; }
  x /= n; z /= n;
  return { x, z };
}
function aciklik(s: number) { // sağa metre
  let a = -13;
  a = ara(a, -7, kar01(1640, 1700, s) * (1 - kar01(1760, 1830, s)));
  a = ara(a, 0, kar01(3560, 3680, s));
  a = ara(a, 14, kar01(3760, 3830, s));
  if (s < 90) a = ara(17, a, kar01(20, 90, s));
  return a;
}
function yukseklikHedef(s: number) {
  let h = 15;
  h = ara(h, 19, kar01(1050, 1200, s) * (1 - kar01(1600, 1680, s)));
  h = ara(h, 7.5, kar01(1650, 1705, s) * (1 - kar01(1745, 1810, s)));
  h = ara(h, 19, kar01(1800, 1900, s) * (1 - kar01(2050, 2150, s)));
  h = ara(h, 17, kar01(3000, 3100, s) * (1 - kar01(3600, 3700, s)));
  h = ara(h, 10, kar01(3650, 3760, s));
  h = ara(h, 5.2, kar01(3780, 3830, s));
  if (s < 60) h = ara(5.2, h, kar01(5, 60, s));
  return h;
}
export const DIREKLER: Direk[] = [];
for (let s = 8; s <= TOPLAM + 40; s += ARALIK) {
  const sk = Math.min(s, TOPLAM + 34), p = hat(sk), i = Math.round(sk), a = aciklik(sk), yon = ORNEK.yon[i] * 0.5;
  let x = p.x + Math.cos(yon) * a, z = p.z + Math.sin(yon) * a;
  if (sk < 20 || sk > TOPLAM) { const q = yandan(sk, a); x = q.x; z = q.z; }
  DIREKLER.push({ s: sk, x, z, y: ORNEK.y[i] + yukseklikHedef(sk) + 1.2, zemin: ORNEK.y[i] });
}
/** Direk yolun içine düşerse dışarı it */
for (const d of DIREKLER) {
  let en = 1e9, e = 0;
  for (let i = Math.max(0, d.s - 90) | 0; i < Math.min(N, d.s + 90); i++) { const q = Math.hypot(d.x - ORNEK.x[i], d.z - ORNEK.z[i]); if (q < en) { en = q; e = i; } }
  const ger = ORNEK.en[e] / 2 + 3.5;
  if (en < ger) { const h = ORNEK.yon[e], sg = (d.x - ORNEK.x[e]) * Math.cos(h) + (d.z - ORNEK.z[e]) * Math.sin(h) > 0 ? 1 : -1; d.x = ORNEK.x[e] + Math.cos(h) * ger * sg; d.z = ORNEK.z[e] + Math.sin(h) * ger * sg; }
}
const SARKMA = 2.6;
/** Kablo üzerinde s'ye karşılık gelen nokta (sarkma eğrisiyle) */
export function kabloda(s: number, o = { x: 0, y: 0, z: 0, yon: 0, f: 0, i: 0 }) {
  let i = 0; while (i < DIREKLER.length - 2 && DIREKLER[i + 1].s < s) i++;
  const a = DIREKLER[i], b = DIREKLER[i + 1], f = kis((s - a.s) / (b.s - a.s), 0, 1);
  o.x = ara(a.x, b.x, f); o.z = ara(a.z, b.z, f); o.y = ara(a.y, b.y, f) - SARKMA * 4 * f * (1 - f);
  o.yon = Math.atan2(b.x - a.x, -(b.z - a.z)); o.f = f; o.i = i;
  return o;
}
export function kabloYakin(x: number, z: number): number {
  let en = 1e9;
  for (let i = 0; i < DIREKLER.length - 1; i++) {
    const a = DIREKLER[i], b = DIREKLER[i + 1]; if (z > a.z + 60 || z < b.z - 60) continue;
    const bx = b.x - a.x, bz = b.z - a.z, t = kis(((x - a.x) * bx + (z - a.z) * bz) / (bx * bx + bz * bz), 0, 1);
    en = Math.min(en, Math.hypot(x - a.x - bx * t, z - a.z - bz * t));
  }
  return en;
}
/**
 * Kabinin zaman çizelgesi: Orta sürücünün ölçülmüş süreleri x 0,96. Oyuncuya göre asla değişmez.
 * tablo[bolum] = 10 m aralıklı süreler; tablo.tam = Tam İniş süreleri.
 */
export type KabinModu = 'zirve' | 'orman' | 'koy' | 'sehir' | 'tam';
const T = tablo as Record<KabinModu, number[]>;
export const KABIN_ORAN = 0.96;
export class Kabin {
  private t: number[]; private s0: number;
  constructor(public mod: KabinModu) { this.t = T[mod]; this.s0 = mod === 'tam' ? 0 : BOLUMLER.find((b) => b.id === mod)!.s0; }
  get sure() { return this.t[this.t.length - 1] * KABIN_ORAN; }
  /** Kabin s noktasına ne zaman varır */
  zaman(s: number): number {
    const f = kis((s - this.s0) / 10, 0, this.t.length - 1.0001), i = Math.floor(f);
    return ara(this.t[i], this.t[i + 1], f - i) * KABIN_ORAN;
  }
  konum(t: number): number {
    const h = t / KABIN_ORAN, L = this.t;
    if (h >= L[L.length - 1]) return Math.min(TOPLAM + 34, this.s0 + (L.length - 1) * 10 + (h - L[L.length - 1]) * 7);
    let a = 0, b = L.length - 1; while (b - a > 1) { const m = (a + b) >> 1; if (L[m] <= h) a = m; else b = m; }
    return this.s0 + (a + kis((h - L[a]) / Math.max(1e-6, L[b] - L[a]), 0, 1)) * 10;
  }
  /** >0: oyuncu önde (sn) */
  fark(s: number, t: number) { return this.zaman(s) - t; }
  durum(t: number): KabinDurum { return this.sDurum(this.konum(Math.max(0, t)), t); }
  /** Verilen s'de kabin (menü ve ara sahne de kullanır) */
  sDurum(s: number, t: number): KabinDurum {
    const k = kabloda(s);
    const uz = Math.min(k.f, 1 - k.f) * ARALIK, darbe = Math.exp(-uz / 7);
    return { s, x: k.x, y: k.y, z: k.z, yon: k.yon, direkGecis: darbe, salinim: 0.035 * Math.sin(t * 1.35) + 0.02 * Math.sin(t * 0.83 + 1) + 0.09 * Math.exp(-(k.f * ARALIK) / 16) * Math.sin(t * 3.1) };
  }
}
void bolumAt;
