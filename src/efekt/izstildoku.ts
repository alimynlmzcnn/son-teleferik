import * as THREE from 'three/webgpu';
import { rng } from '../core/rng';

/** Kilim karesinin iz boyunca uzunluğu (m); eni izin enidir */
export const KILIM_BOY = 1.74;
const B = 512, M = B - 1, KX = 512, KY = 256, SIRA = 96, SUTUN = 24;
const bos = (en: number, boy: number) => {
  const t = new THREE.DataTexture(new Uint8Array(en * boy * 4), en, boy, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t;
};
let _kilim: THREE.DataTexture | null = null, _desen: THREE.DataTexture | null = null; const pisti = new Set<string>();
/** RGB: kızıl, hardal, lacivert boya payı; A: basılma derinliği */
export const kilimDoku = () => (_kilim ??= bos(KX, KY));
/** R buz çiçeği dalı, G çekirdeğe uzaklık (donma sırası), B kor plakasının kenarına uzaklık, A plaka kimliği */
export const desenDoku = () => (_desen ??= bos(B, B));
/** Desenler ilk seçimde pişer: klasik izle oynayan yüklemede beklemez. Doku boyu değişmediği için malzeme derlenmez. */
export function stilPisir(id: string) {
  if (pisti.has(id)) return; pisti.add(id);
  if (id === 'kilim') { const t = kilimDoku(); kilimPisir(t.image.data as Uint8Array); t.needsUpdate = true; }
  if (id === 'kristal' || id === 'koz') { const t = desenDoku(); (id === 'koz' ? korPisir : buzPisir)(t.image.data as Uint8Array); t.needsUpdate = true; }
}

// Yarım motifler, soldaki sütun izin ortası. K gövde, H hardal.
const KOC = ['...KKKKKK', '..KKKKKKKK', '..KK....KK', '..KK.KK.KK', '..KKKKK.KK', '...KKK..KK', '........KK', 'KK.....KKK', 'KKKKKKKKK', 'KKKKKKKK', 'KK', 'KK'];
const ELI = ['H', 'HH', 'HHH', 'HHHH', 'HHH', 'HH', 'KK', 'KKKKKKKKK', 'KKKKKKKKKK', 'KK......KK', 'KK......KK', 'KK..KK..KK', 'KK..KKKKKK', 'KK...KKKK', 'KKK', 'KKKK', 'KKKKKK', 'KKKKKKKK', 'KKKKKKKKKK', 'KKKKKKKKKK'];
/** x: merkezden dışa ilmek, y: iz boyunca sıra. 0 kar, 1 kızıl, 2 hardal, 3 lacivert */
function ilmek(x: number, y: number): number {
  if (x >= 16) { const t = y % 12, g = Math.min(t, 11 - t), q = x - 16; return q > 6 ? 0 : q <= g ? 1 : 6 - q <= 4 - g ? 2 : 0; } // kenar suyu: iç içe üçgenler
  if (x >= 12) return x === 13 || x === 14 ? 3 : 0;
  if (y < 48) { // baklava, iki ucunda koç boynuzu
    const dy = Math.abs(y - 23.5), d = x + 2 * Math.floor((dy + 0.5) / 3);
    if (d <= 10) return [2, 2, 3, 3, 0, 1, 1, 1, 0, 3, 3][d];
    if (dy > 12) return KOC[Math.round(23.5 - dy)]?.[x] === 'K' ? 1 : 0;
    return Math.abs(x - 10) + Math.abs(dy - 10.5) <= 1.5 ? 2 : 0;
  }
  const f = y - 50, i = f < 24 ? 0 : 1, r = 19 - (f - i * 24); // iki eli belinde, başları gidiş yönünde
  if (f < 0 || r < 0) return y === 71 || y === 72 ? (x % 5 > 2 ? 2 : 0) : 0;
  const c = ELI[r]?.[x]; return c === 'H' ? 2 : c === 'K' ? (i ? 3 : 1) : 0;
}
function kilimPisir(d: Uint8Array) {
  for (let j = 0; j < KY; j++) for (let i = 0; i < KX; i++) {
    const e = Math.abs(((j + 0.5) / KY) * 2 - 1) * SUTUN, b = ((i + 0.5) / KX) * SIRA, f = (2 * Math.PI) / SIRA;
    // Atkı gerginliği: sıralar hafifçe kayar, kenarlar cetvelle çizilmiş durmaz
    const x = Math.max(0, Math.min(SUTUN - 0.01, e + 0.17 * Math.sin(b * f * 9 + 1) + 0.1 * Math.sin(b * f * 23))), y = (b + 0.2 * Math.sin(e * 0.9) + 0.12 * Math.sin(e * 2.3 + 2) + SIRA) % SIRA;
    const c = ilmek(x | 0, y | 0), o = (j * KX + i) * 4, ip = Math.sin(Math.PI * (y % 1)) * (0.7 + 0.3 * Math.sin(Math.PI * (x % 1)));
    d[o] = c === 1 ? 255 : 0; d[o + 1] = c === 2 ? 255 : 0; d[o + 2] = c === 3 ? 255 : 0; d[o + 3] = c ? 165 + 90 * ip : 0;
  }
}
/** Pencere buzu: altı kollu çiçekler, her biri komşusuna değince durur */
function buzPisir(d: Uint8Array) {
  const r = rng(91), S: number[][] = [], n = 22, q4 = B / 4, kim = new Uint8Array(q4 * q4), H = new Float32Array(B * B), sar = (v: number) => v - B * Math.round(v / B);
  for (let i = 0; i < n; i++) { let en = -1, bx = 0, by = 0; for (let k = 0; k < 9; k++) { const x = r() * B, y = r() * B; let m = 1e9; for (const s of S) m = Math.min(m, Math.hypot(sar(x - s[0]), sar(y - s[1]))); if (m > en) { en = m; bx = x; by = y; } } S.push([bx, by, 0.7 + r() * 0.6]); }
  for (let y = 0; y < q4; y++) for (let x = 0; x < q4; x++) { let m = 1e9; for (let i = 0; i < n; i++) { const s = S[i], u = Math.hypot(sar(x * 4 + 2 - s[0]), sar(y * 4 + 2 - s[1])) / s[2]; if (u < m) { m = u; kim[y * q4 + x] = i; } } }
  const dal = (x: number, y: number, a: number, L: number, g: number, kat: number, no: number) => {
    const ara = (kat > 1 ? 6.5 : 4.2) * (0.85 + r() * 0.4), egri = (r() - 0.5) * 0.014; let sira = 3 + r() * 3;
    for (let i = 0; i < L; i++, x += Math.cos(a), y += Math.sin(a), a += egri) {
      const X = Math.round(x), Y = Math.round(y); if (kim[((Y & M) >> 2) * q4 + ((X & M) >> 2)] !== no) return;
      const q = 1 - i / L, gg = g * (0.3 + 0.7 * q), k = Math.ceil(gg + 0.7), p = 0.5 + 0.5 * q;
      for (let v = -k; v <= k; v++) for (let w = -k; w <= k; w++) { const h = p * (1 - Math.hypot(X + w - x, Y + v - y) / (gg + 0.9)), o = ((Y + v) & M) * B + ((X + w) & M); if (h > H[o]) H[o] = h; }
      if (kat && i >= sira) { sira = i + ara; const l = Math.min(i * 0.6 + 2, (L - i) * 0.66) * (0.65 + r() * 0.45); dal(x, y, a + 1.047, l, g * 0.6, kat - 1, no); dal(x, y, a - 1.047, l, g * 0.6, kat - 1, no); }
    }
  };
  S.forEach((s, no) => { const a0 = r() * 1.047; for (let k = 0; k < 6; k++) dal(s[0], s[1], a0 + k * 1.047, 92 * s[2], 2.3, 2, no); });
  for (let y = 0; y < B; y++) for (let x = 0; x < B; x++) { const s = S[kim[(y >> 2) * q4 + (x >> 2)]], o = (y * B + x) * 4; d[o] = Math.min(1, H[y * B + x]) * 255; d[o + 1] = Math.min(1, Math.hypot(sar(x - s[0]), sar(y - s[1])) / 92) * 255; }
}
/** Kor plakaları: eğri kenarlı hücreler. Uzaklık hücre sınırına diktir, çatlak her yerde aynı kalınlıkta kalır. */
function korPisir(d: Uint8Array) {
  const n = 12, h = B / n, r = rng(47), P = Array.from({ length: n * n }, () => [0.12 + r() * 0.76, 0.12 + r() * 0.76, r()]), f = (2 * Math.PI) / B, al = (i: number, j: number) => P[(((j % n) + n) % n) * n + (((i % n) + n) % n)];
  for (let y = 0; y < B; y++) for (let x = 0; x < B; x++) {
    const X = (x + 6 * Math.sin(y * f * 4 + 1) + 3 * Math.sin(y * f * 11 + x * f * 3) + 1.4 * Math.sin(y * f * 27 + 2)) / h, Y = (y + 6 * Math.sin(x * f * 5 + 2) + 3 * Math.sin(x * f * 12 + y * f * 2) + 1.4 * Math.sin(x * f * 29)) / h, I = Math.floor(X), J = Math.floor(Y);
    let m = 1e9, a = 0, b = 0, u = 0, v = 0, id = 0, e = 1e9;
    for (let j = J - 1; j <= J + 1; j++) for (let i = I - 1; i <= I + 1; i++) { const p = al(i, j), dx = i + p[0] - X, dy = j + p[1] - Y, q = dx * dx + dy * dy; if (q < m) { m = q; a = i; b = j; u = dx; v = dy; id = p[2]; } }
    for (let j = b - 1; j <= b + 1; j++) for (let i = a - 1; i <= a + 1; i++) { if (i === a && j === b) continue; const p = al(i, j), dx = i + p[0] - X, dy = j + p[1] - Y, l = Math.hypot(dx - u, dy - v); e = Math.min(e, ((dx + u) * (dx - u) + (dy + v) * (dy - v)) / (2 * l)); }
    const o = (y * B + x) * 4; d[o + 2] = Math.max(0, Math.min(1, e / 0.45)) * 255; d[o + 3] = id * 255;
  }
}
