import * as THREE from 'three/webgpu';
import { ara, karma, kis, rng, type Rng } from '../core/rng';
import { dosemeFbm, dosemeGurultu } from '../render/dokular';

/**
 * Yaprak atlası: 2048². Her karo kökten uca +v yönünde büyür.
 * renk: sRGB albedo + alfa.  bilgi: RG = karo düzleminde iğne normali, B = kabuk yüksekliği, A = ışık geçirgenliği.
 * kar (1024²): RG = kar yüzeyinin normali, B = kar yüksekliği (eşiklenince kar öbekleri kalır).
 */
export const ATLAS = 2048;
export type Karo = 'goknar1' | 'goknar2' | 'sarkan' | 'cam1' | 'cam2' | 'cubuk' | 'ardic' | 'kabukG' | 'kabukC';
/** x, y, en, boy (piksel) */
const K: Record<Karo, [number, number, number, number]> = {
  goknar1: [0, 0, 512, 1024], goknar2: [512, 0, 512, 1024], sarkan: [1024, 0, 512, 1024], cam1: [1536, 0, 512, 1024],
  cam2: [0, 1024, 512, 1024], cubuk: [512, 1024, 512, 1024], kabukG: [1024, 1024, 512, 512], kabukC: [1024, 1536, 512, 512], ardic: [1536, 1024, 512, 1024],
};
const PAY = 6;
/** Karo içi (0..1) koordinatı atlas uv'sine çevirir */
export function karoUv(k: Karo, u: number, v: number): [number, number] {
  const [x, y, w, h] = K[k];
  return [(x + PAY + u * (w - 2 * PAY)) / ATLAS, (y + PAY + v * (h - 2 * PAY)) / ATLAS];
}

type Ctx = CanvasRenderingContext2D;
interface Kalem { r: Ctx; n: Ctx; rnd: Rng }
const css = (c: number[], k = 1) => `rgb(${c.map((v) => Math.round(kis(v * k, 0, 255))).join(',')})`;

/** Tek iğne: renk tuvaline ton, normal tuvaline iğnenin kendi eğimi yazılır */
function igne(p: Kalem, x: number, y: number, a: number, L: number, w: number, renk: number[], ton: number, gecir = 1) {
  const dx = Math.cos(a), dy = Math.sin(a), bk = (p.rnd() - 0.5) * L * 0.18;
  const x2 = x + dx * L, y2 = y + dy * L, mx = x + dx * L * 0.55 - dy * bk, my = y + dy * L * 0.55 + dx * bk;
  const e = (p.rnd() - 0.5) * 1.5;
  p.r.strokeStyle = css(renk, ton); p.n.strokeStyle = `rgb(${Math.round(128 - dy * e * 90 + dx * 26)},${Math.round(128 + dx * e * 90 + dy * 26)},${Math.round(gecir * 255)})`;
  for (const c of [p.r, p.n]) { c.lineWidth = w; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(mx, my, x2, y2); c.stroke(); }
}
function dal(p: Kalem, x: number, y: number, x2: number, y2: number, w: number, w2: number, renk: number[]) {
  const n = 5;
  for (let i = 0; i < n; i++) {
    const a = i / n, b = (i + 1.15) / n;
    for (const c of [p.r, p.n]) {
      c.strokeStyle = c === p.r ? css(renk, 0.85 + p.rnd() * 0.3) : 'rgb(128,128,0)'; c.lineWidth = ara(w, w2, a);
      c.beginPath(); c.moveTo(ara(x, x2, a), ara(y, y2, a)); c.lineTo(ara(x, x2, b), ara(y, y2, b)); c.stroke();
    }
  }
}
const KABUK = [74, 58, 46], G_KOYU = [38, 57, 39], G_ORTA = [54, 80, 48], G_GENC = [86, 112, 60];
const karis = (a: number[], b: number[], t: number) => a.map((v, i) => ara(v, b[i], t));

/** Göknar sürgünü: iki yana ve üste dizilmiş kısa, küt iğneler */
function surgun(p: Kalem, x: number, y: number, a: number, L: number, igneL: number, ton: number, sik = 2.1) {
  const r = p.rnd, bk = (r() - 0.5) * 0.5; let cx = x, cy = y, ac = a;
  dal(p, x, y, x + Math.cos(a) * L * 0.96, y + Math.sin(a) * L * 0.96, 2.6, 1.2, KABUK);
  for (let d = 0; d < L; d += sik) {
    const t = d / L; ac = a + bk * t; cx += Math.cos(ac) * sik; cy += Math.sin(ac) * sik;
    const kis1 = igneL * (0.72 + 0.35 * Math.sin(Math.PI * Math.min(1, t * 1.1 + 0.12))), genc = t > 0.72 ? (t - 0.72) * 2.4 : 0;
    for (const s of [-1, 1]) {
      const c = karis(karis(G_KOYU, G_ORTA, r()), G_GENC, genc * r());
      igne(p, cx, cy, ac + s * (1.02 - 0.5 * t + (r() - 0.5) * 0.36), kis1 * (0.8 + 0.35 * r()), 1.75, c, ton * (0.7 + 0.5 * r()));
    }
    if (r() < 0.55) igne(p, cx, cy, ac + (r() - 0.5) * 0.9, kis1 * 0.62, 1.7, karis(G_ORTA, G_GENC, 0.35 * r() + genc), ton * (0.95 + 0.45 * r()));
  }
}
function goknarDali(p: Kalem, ox: number, oy: number, sek: number) {
  const r = p.rnd, X = ox + 256;
  dal(p, X, oy, X, oy + 960, 11, 3, KABUK);
  for (const kat of [0, 1]) { // alt kat koyu ve seyrek, üst kat aydınlık: çizimin içinde derinlik
    const ton = kat ? 1.05 : 0.55, bosluk = kat ? 58 : 92;
    for (const s of [-1, 1]) for (let y = 40 + kat * 22 + (s > 0 ? 26 : 0); y < 960; y += bosluk * (0.75 + 0.5 * r())) {
      const t = y / 1000, zarf = Math.pow(Math.sin(Math.PI * Math.min(1, (sek ? 0.2 : 0.3) + t * (sek ? 0.8 : 0.7))), 0.8), L = (252 * zarf + 14) * (0.52 + 0.55 * r()) * (kat ? 1 : 0.8);
      if (r() < 0.08) continue;
      const a = Math.PI / 2 - s * (1.0 - 0.45 * t + (r() - 0.5) * 0.3), by = oy + y;
      if (L > 75) for (const q of [-1, 1]) for (let d = 34 + r() * 22; d < L * 0.84; d += 36 + r() * 16)
        surgun(p, X + Math.cos(a) * d, by + Math.sin(a) * d, a + q * (0.7 + r() * 0.25), Math.min(66, (L - d) * 0.5 + 12) * (0.6 + 0.6 * r()), 12, ton * 0.92, 2.2);
      surgun(p, X, by, a, L, 13, ton);
    }
  }
  surgun(p, X, oy + 780, Math.PI / 2, 220, 13, 1.15);
}
/** Yandan görünen sarkan sürgünler: eksen u=0 kenarında, sürgünler +u yönüne iner */
function sarkanDal(p: Kalem, ox: number, oy: number) {
  const r = p.rnd;
  dal(p, ox + 14, oy, ox + 14, oy + 1010, 9, 4, KABUK);
  for (const kat of [0, 1]) for (let y = 8; y < 1005; y += 34 + r() * 26) {
    const L = (150 + 300 * r() * r() + 50 * r()) * (0.6 + 0.4 * Math.sin((y / 1010) * Math.PI)), a = 0.32 + (r() - 0.5) * 0.7;
    surgun(p, ox + 14, oy + y, a, L, 14, kat ? 0.98 : 0.55);
    for (let d = 40; d < L * 0.85; d += 34 + r() * 20) surgun(p, ox + 14 + Math.cos(a) * d, oy + y + Math.sin(a) * d, a + (r() < 0.5 ? -1 : 1) * (0.55 + 0.3 * r()), 26 + r() * 40, 13, kat ? 0.95 : 0.55, 2.5);
  }
}
const C_KOYU = [44, 62, 40], C_ORTA = [66, 88, 52], C_SARI = [104, 116, 62], C_KABUK = [112, 76, 52];
/** Çam püskülü: çıplak sürgün, ucunda her yana açılan uzun iğneler */
function puskul(p: Kalem, x: number, y: number, a: number, L: number, boy: number, ton: number) {
  const r = p.rnd;
  dal(p, x, y, x + Math.cos(a) * L, y + Math.sin(a) * L, 5, 3, C_KABUK);
  const kok = Math.max(0, L - 62), n = 74;
  for (let i = 0; i < n; i++) {
    const t = i / n, d = kok + (L - kok) * Math.pow(t, 0.8), s = r() < 0.5 ? -1 : 1, ac = a + s * (0.08 + (1.35 - 0.75 * t) * r());
    igne(p, x + Math.cos(a) * d, y + Math.sin(a) * d, ac, boy * (0.6 + 0.5 * r()), 2, karis(karis(C_KOYU, C_ORTA, r()), C_SARI, r() < 0.12 ? 0.7 : 0.14 * r()), ton * (0.65 + 0.6 * r()));
  }
}
function camDali(p: Kalem, ox: number, oy: number, sek: number) {
  const r = p.rnd, X = ox + 256;
  dal(p, X, oy, X, oy + 850, 12, 5, C_KABUK);
  for (const kat of [0, 1]) for (const s of [-1, 1]) for (let y = (sek ? 90 : 220) + (s > 0 ? 55 : 0); y < 800; y += (sek ? 118 : 140) * (0.75 + 0.5 * r())) {
    const t = y / 1000, a = Math.PI / 2 - s * (0.98 - 0.4 * t + (r() - 0.5) * 0.45), L = (90 + 100 * Math.sin(Math.PI * Math.min(1, t + 0.15))) * (0.65 + 0.5 * r()), ton = kat ? 1.08 : 0.6;
    puskul(p, X, oy + y, a, L, 60, ton);
    if (L > 100) for (const q of [-1, 1]) if (r() < 0.75) puskul(p, X + Math.cos(a) * L * 0.42, oy + y + Math.sin(a) * L * 0.42, a + q * (0.7 + 0.3 * r()), 58 + 34 * r(), 52, ton);
  }
  puskul(p, X, oy + 780, Math.PI / 2, 140, 68, 1.1); puskul(p, X, oy + 740, Math.PI / 2 - 0.6, 110, 60, 1); puskul(p, X, oy + 710, Math.PI / 2 + 0.65, 105, 60, 1);
}
/** Yapraksız çalı: çatallanan ince çubuklar, birkaç kuşburnu ve kuru yaprak */
function cubukDal(p: Kalem, x: number, y: number, a: number, L: number, w: number, d: number, sinir: [number, number]) {
  const r = p.rnd, n = 4; let cx = x, cy = y, ac = a;
  for (let i = 0; i < n; i++) {
    ac += (r() - 0.5) * 0.34; const kx = cx + (Math.cos(ac) * L) / n; if (kx < sinir[0] || kx > sinir[1]) return; const nx = kx, ny = cy + (Math.sin(ac) * L) / n, w1 = w * (1 - (i / n) * 0.55);
    dal(p, cx, cy, nx, ny, w1, w1 * 0.86, karis([88, 58, 46], [132, 84, 60], r())); cx = nx; cy = ny;
    if (d > 0) cubukDal(p, cx, cy, ac + (r() < 0.5 ? -1 : 1) * (0.35 + 0.45 * r()), L * (0.5 + 0.2 * r()), Math.max(2.6, w1 * 0.66), d - 1, sinir);
  }
  if (d === 0 && r() < 0.1) {
    const kus = r() < 0.45; p.r.fillStyle = css(kus ? [150, 34, 22] : [122, 82, 48], 0.75 + 0.5 * r()); p.n.fillStyle = 'rgb(128,128,210)';
    for (const c of [p.r, p.n]) { c.beginPath(); c.ellipse(cx, cy, kus ? 4.5 : 8, kus ? 6 : 4, ac, 0, 7); c.fill(); }
  }
}
function ardicDali(p: Kalem, ox: number, oy: number) {
  const r = p.rnd, X = ox + 256;
  dal(p, X, oy, X, oy + 900, 10, 3, KABUK);
  const kol = (x: number, y: number, a: number, L: number, ton: number) => { for (let d = 0; d < L; d += 2.2) for (const q of [-1, 1]) igne(p, x + Math.cos(a) * d, y + Math.sin(a) * d, a + q * (0.6 + 0.45 * r()), 17 * (1.1 - (0.5 * d) / L), 1.7, karis([46, 64, 50], [96, 116, 88], r() * 0.85), ton * (0.7 + 0.5 * r())); };
  for (const kat of [0, 1]) for (const s of [-1, 1]) for (let y = 50 + (s > 0 ? 40 : 0); y < 950; y += 74 + r() * 34) {
    const t = y / 1000, a = Math.PI / 2 - s * (0.72 - 0.25 * t + (r() - 0.5) * 0.4), L = (60 + 225 * Math.sin(Math.PI * Math.min(1, t * 0.75 + 0.25))) * (0.45 + 0.65 * r()), ton = kat ? 1.05 : 0.55;
    kol(X, oy + y, a, L, ton); for (let d = 40; d < L * 0.85; d += 40 + r() * 22) kol(X + Math.cos(a) * d, oy + y + Math.sin(a) * d, a + (r() < 0.5 ? -1 : 1) * (0.5 + 0.3 * r()), 30 + 46 * r(), ton);
  }
}

function kabukYaz(renk: Uint8ClampedArray, bilgi: Uint8ClampedArray, ox: number, oy: number, cam: boolean) {
  const B = 512, H = new Float32Array(B * B);
  for (let y = 0; y < B; y++) for (let x = 0; x < B; x++) {
    const u = x / B, v = y / B, eg = (dosemeFbm(u * 6, v * 6, 6, 3, 71) - 0.5) * 0.12;
    // Dikey çatlaklar: esnetilmiş gürültünün sırtları; çamda iri levhalar
    const a = Math.abs(dosemeFbm((u + eg) * (cam ? 9 : 14), v * (cam ? 3 : 4), cam ? 9 : 14, 1, 72) * 2 - 1), b = Math.abs(dosemeGurultu((u - eg) * (cam ? 18 : 30), v * (cam ? 7 : 9), cam ? 18 : 30, 73) * 2 - 1);
    H[y * B + x] = kis(Math.pow(Math.min(a * 2.1, 1), 0.6) * 0.62 + Math.pow(Math.min(b * 1.7, 1), 0.7) * 0.22 + dosemeFbm(u * 32, v * 32, 32, 3, 74) * 0.26, 0, 1);
  }
  const at = (x: number, y: number) => H[((y + B) % B) * B + ((x + B) % B)];
  for (let y = 0; y < B; y++) for (let x = 0; x < B; x++) {
    const i = ((oy + y) * ATLAS + ox + x) * 4, h = H[y * B + x], u = x / B, v = y / B;
    const liken = dosemeFbm(u * 5, v * 5, 5, 4, 75), t = Math.pow(h, 1.4);
    let c = cam ? karis([42, 28, 22], [138, 92, 64], t) : karis([34, 29, 26], [98, 88, 78], t);
    if (liken > 0.6) c = karis(c, [112, 120, 100], kis((liken - 0.6) * 4, 0, 0.5) * h);
    renk[i] = c[0]; renk[i + 1] = c[1]; renk[i + 2] = c[2]; renk[i + 3] = 255;
    bilgi[i] = kis(128 + (at(x - 1, y) - at(x + 1, y)) * 330, 0, 255); bilgi[i + 1] = kis(128 + (at(x, y - 1) - at(x, y + 1)) * 330, 0, 255); bilgi[i + 2] = h * 255; bilgi[i + 3] = 0;
  }
}
function bulanik(k: Float32Array, w: number, h: number, r: number): Float32Array {
  let a = k; const b = new Float32Array(w * h), n = 2 * r + 1;
  for (let gec = 0; gec < 2; gec++) {
    for (let y = 0; y < h; y++) { let t = 0; for (let x = -r; x <= r; x++) t += a[y * w + kis(x, 0, w - 1)]; for (let x = 0; x < w; x++) { b[y * w + x] = t / n; t += a[y * w + Math.min(w - 1, x + r + 1)] - a[y * w + Math.max(0, x - r)]; } }
    const c = new Float32Array(w * h);
    for (let x = 0; x < w; x++) { let t = 0; for (let y = -r; y <= r; y++) t += b[kis(y, 0, h - 1) * w + x]; for (let y = 0; y < h; y++) { c[y * w + x] = t / n; t += b[Math.min(h - 1, y + r + 1) * w + x] - b[Math.max(0, y - r) * w + x]; } }
    a = c;
  }
  return a;
}
/** Mip zinciri: alfa her düzeyde ilk düzeyin kapladığı alanı koruyacak biçimde ölçeklenir; uzakta iğneler erimez. */
function mipler(d: Uint8Array, boy: number, alfaKoru: boolean): { data: Uint8Array; width: number; height: number }[] {
  const z = [{ data: d, width: boy, height: boy }];
  const T = 128, D = 512; // kaplama 512'lik karelerde ayrı ayrı ölçülür
  const hedef: number[] = [];
  if (alfaKoru) for (let q = 0; q < 16; q++) { let n = 0; const qx = (q % 4) * D, qy = (q >> 2) * D; for (let y = 0; y < D; y += 2) for (let x = 0; x < D; x += 2) if (d[((qy + y) * boy + qx + x) * 4 + 3] > T) n++; hedef.push((n * 4) / (D * D)); }
  while (z[z.length - 1].width > 1) {
    const o = z[z.length - 1], w = o.width, m = w >> 1, y1 = new Uint8Array(m * m * 4), s = o.data;
    for (let y = 0; y < m; y++) for (let x = 0; x < m; x++) {
      const i = (y * 2 * w + x * 2) * 4, j = i + w * 4, k = (y * m + x) * 4;
      if (alfaKoru) {
        const a0 = s[i + 3] + 1, a1 = s[i + 7] + 1, a2 = s[j + 3] + 1, a3 = s[j + 7] + 1, t = a0 + a1 + a2 + a3;
        for (let c = 0; c < 3; c++) y1[k + c] = (s[i + c] * a0 + s[i + 4 + c] * a1 + s[j + c] * a2 + s[j + 4 + c] * a3) / t;
        y1[k + 3] = (t - 4) / 4;
      } else for (let c = 0; c < 4; c++) y1[k + c] = (s[i + c] + s[i + 4 + c] + s[j + c] + s[j + 4 + c] + 2) >> 2;
    }
    z.push({ data: y1, width: m, height: m });
  }
  if (alfaKoru) for (let l = 1; l < z.length && z[l].width >= 16; l++) {
    const w = z[l].width, e = w / 4, a = z[l].data;
    for (let q = 0; q < 16; q++) {
      const qx = (q % 4) * e, qy = (q >> 2) * e, hist = new Uint32Array(256);
      for (let y = 0; y < e; y++) for (let x = 0; x < e; x++) hist[a[((qy + y) * w + qx + x) * 4 + 3]]++;
      let n = 0, v = 255; const ist = hedef[q] * e * e; if (hedef[q] > 0.98 || ist < 1) continue;
      while (v > 1 && n < ist) n += hist[v--];
      const k = T / Math.max(v, 12);
      for (let y = 0; y < e; y++) for (let x = 0; x < e; x++) { const i = ((qy + y) * w + qx + x) * 4 + 3; a[i] = Math.min(255, a[i] * k); }
    }
  }
  return z;
}
function dokuKur(d: Uint8Array, boy: number, srgb: boolean, alfaKoru: boolean) {
  const x = new THREE.DataTexture(d, boy, boy, THREE.RGBAFormat);
  x.mipmaps = mipler(d, boy, alfaKoru) as any; x.generateMipmaps = false; x.magFilter = THREE.LinearFilter; x.minFilter = THREE.LinearMipmapLinearFilter;
  x.anisotropy = 4; if (srgb) x.colorSpace = THREE.SRGBColorSpace; x.needsUpdate = true; return x;
}
export interface Atlas { renk: THREE.DataTexture; bilgi: THREE.DataTexture; kar: THREE.DataTexture }
let _a: Atlas | null = null;
export function atlasKur(): Atlas {
  if (_a) return _a;
  const tuval = () => { const c = document.createElement('canvas'); c.width = c.height = ATLAS; return c.getContext('2d', { willReadFrequently: true })!; };
  const r = tuval(), n = tuval(); n.fillStyle = 'rgb(128,128,0)'; n.fillRect(0, 0, ATLAS, ATLAS);
  const p: Kalem = { r, n, rnd: rng(77) };
  const ciz = (k: Karo, f: (x: number, y: number) => void) => {
    const [x, y, w, h] = K[k];
    for (const c of [r, n]) { c.save(); c.beginPath(); c.rect(x + 2, y + 2, w - 4, h - 4); c.clip(); c.lineCap = 'round'; }
    f(x, y + PAY); r.restore(); n.restore();
  };
  ciz('goknar1', (x, y) => goknarDali(p, x, y, 0)); ciz('goknar2', (x, y) => goknarDali(p, x, y, 1)); ciz('sarkan', (x, y) => sarkanDal(p, x, y));
  ciz('cam1', (x, y) => camDali(p, x, y, 0)); ciz('cam2', (x, y) => camDali(p, x, y, 1)); ciz('ardic', (x, y) => ardicDali(p, x, y));
  ciz('cubuk', (x, y) => { for (let i = 0; i < 6; i++) cubukDal(p, x + 256 + (i - 2.5) * 9, y, Math.PI / 2 + (i - 2.5) * 0.085, 520 + 230 * p.rnd(), 7, 3, [x + 12, x + 500]); });
  const rd = r.getImageData(0, 0, ATLAS, ATLAS).data, nd = n.getImageData(0, 0, ATLAS, ATLAS).data;
  // Kar yüksekliği: iğne yoğunluğunun bulanığı + topaklanma gürültüsü. Normal, 8 bite inmeden önce hesaplanır (basamaklanmaz).
  const KB = ATLAS / 2, kd = new Uint8Array(KB * KB * 4);
  for (const k of Object.keys(K) as Karo[]) {
    const [ox, oy, w, h] = K[k], qw = w >> 1, qh = h >> 1, a = new Float32Array(qw * qh), kabuk = k.startsWith('kabuk'); let to = [0, 0, 0], ta = 0;
    if (!kabuk) {
      for (let y = 0; y < qh; y++) for (let x = 0; x < qw; x++) { const i = ((oy + y * 2) * ATLAS + ox + x * 2) * 4; a[y * qw + x] = (rd[i + 3] + rd[i + 7] + rd[i + ATLAS * 4 + 3] + rd[i + ATLAS * 4 + 7]) / 1020; if (rd[i + 3] > 200) { for (let c = 0; c < 3; c++) to[c] += rd[i + c]; ta++; } }
      to = to.map((v) => (v / Math.max(ta, 1)) * 0.85);
    }
    const ince = kabuk ? a : bulanik(a, qw, qh, 3), kalin = kabuk ? a : bulanik(a, qw, qh, 9), z = k === 'cubuk' ? 1.12 : 1, H = new Float32Array(qw * qh);
    for (let y = 0; y < qh; y++) for (let x = 0; x < qw; x++) {
      const o = y * qw + x, g = dosemeFbm(x / 21, y / 21, 64, 3, 81), g2 = dosemeGurultu(x / 7, y / 7, 64, 83), kenar = kis(Math.min(x, qw - 1 - x, y, qh - 1 - y) / 9, 0, 1);
      H[o] = kabuk ? 0.75 + 0.25 * g : kis((Math.pow(ince[o], 1.4) * 0.8 + kalin[o] * 0.42) * z * (0.42 + 1.05 * g + 0.16 * g2) * kenar, 0, 1);
    }
    const at = (x: number, y: number) => H[kis(y, 0, qh - 1) * qw + kis(x, 0, qw - 1)];
    for (let y = 0; y < qh; y++) for (let x = 0; x < qw; x++) {
      const i = (((oy >> 1) + y) * KB + (ox >> 1) + x) * 4, G = 5, dx = (at(x - 1, y) - at(x + 1, y)) * G, dy = (at(x, y - 1) - at(x, y + 1)) * G, l = Math.hypot(dx, dy, 1);
      kd[i] = 128 + (dx / l) * 127; kd[i + 1] = 128 + (dy / l) * 127; kd[i + 2] = H[y * qw + x] * 255; kd[i + 3] = 255;
    }
    if (!kabuk) for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = ((oy + y) * ATLAS + ox + x) * 4; nd[i + 3] = nd[i + 2]; nd[i + 2] = 128;
      if (rd[i + 3] < 12) { rd[i] = to[0]; rd[i + 1] = to[1]; rd[i + 2] = to[2]; if (rd[i + 3] < 3) rd[i + 3] = 0; }
    }
  }
  kabukYaz(rd as any, nd as any, K.kabukG[0], K.kabukG[1], false); kabukYaz(rd as any, nd as any, K.kabukC[0], K.kabukC[1], true);
  return (_a = { renk: dokuKur(new Uint8Array(rd.buffer), ATLAS, true, true), bilgi: dokuKur(new Uint8Array(nd.buffer), ATLAS, false, false), kar: dokuKur(kd, KB, false, false) });
}
void karma;
