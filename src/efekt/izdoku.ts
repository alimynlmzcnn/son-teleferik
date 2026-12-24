import * as THREE from 'three/webgpu';
import { rng } from '../core/rng';

const B = 512, M = B - 1;
const SX = new Float64Array(64), SY = new Float64Array(64);
/** Kenarı kırık, üstü kısmen düz kar parçalarını üst üste yığar. Doku kenarında sarılır; yarıçaplar piksel. */
function yigin(H: Float32Array, tohum: number, n: number, r0: number, r1: number, taban: number, boy: number) {
  const r = rng(tohum);
  for (let i = 0; i < n; i++) {
    const cx = (r() * B) | 0, cy = (r() * B) | 0, R = r0 + (r1 - r0) * r() * r(), a = r() * 6.283, ca = Math.cos(a) / R, sa = Math.sin(a) / R, e = 1 / (0.58 + r() * 0.42), k = Math.ceil(R * 1.12);
    const z = r() * taban, kes = 0.5 + r() * 0.42, tx = (r() - 0.5) * 0.75, ty = (r() - 0.5) * 0.75, f = r() * 6.283, g = r() * 6.283, b = (R / r1) * boy;
    for (let y = -k; y <= k; y++) { SX[y + k] = Math.sin((y * 3.7) / R + f) * 0.2; SY[y + k] = Math.sin((y * 3.3) / R + g); }
    for (let y = -k; y <= k; y++) {
      const ys = ((cy + y) & M) * B, yu = y * sa, yv = y * ca * e, sy = SY[y + k];
      for (let x = -k; x <= k; x++) {
        const u = x * ca + yu, v = yv - x * sa * e, d = u * u + v * v + SX[x + k] * sy; if (d >= 1) continue;
        const h = z + b * (Math.min(kes, Math.sqrt(1 - d)) + (u * tx + v * ty) * (1 - d)), o = ys + ((cx + x) & M); if (h > H[o]) H[o] = h;
      }
    }
  }
}
/** Kutu bulanıklığı, sarmalı */
function yumusat(H: Float32Array, r: number) {
  const o = new Float32Array(H.length), n = 1 / (2 * r + 1);
  for (let y = 0; y < B; y++) { let t = 0; const s = y * B; for (let x = -r; x <= r; x++) t += H[s + (x & M)]; for (let x = 0; x < B; x++) { o[s + x] = t * n; t += H[s + ((x + r + 1) & M)] - H[s + ((x - r) & M)]; } }
  const T = new Float32Array(B); for (let y = -r; y <= r; y++) { const s = (y & M) * B; for (let x = 0; x < B; x++) T[x] += o[s + x]; }
  for (let y = 0; y < B; y++) { const s = y * B, a = ((y + r + 1) & M) * B, b = ((y - r) & M) * B; for (let x = 0; x < B; x++) { H[s + x] = T[x] * n; T[x] += o[a + x] - o[b + x]; } }
}
/** Uçlardaki az sayıda pikseli kırparak 0..1'e yayar */
function olcekle(H: Float32Array, alt = 0.004, ust = 0.996) {
  let a = Infinity, b = -Infinity; for (const v of H) { if (v < a) a = v; if (v > b) b = v; }
  const S = new Uint32Array(1024), k = 1023 / (b - a || 1); for (const v of H) S[((v - a) * k) | 0]++;
  let t = 0, i = 0, j = 1023; while (t + S[i] < H.length * alt) t += S[i++]; t = 0; while (t + S[j] < H.length * (1 - ust)) t += S[j--];
  const y = a + i / k, g = k / Math.max(1, j - i); for (let q = 0; q < H.length; q++) { const v = (H[q] - y) * g; H[q] = v < 0 ? 0 : v > 1 ? 1 : v; }
}
/** İzin kabartması: R kırık kar yığını, G ince tane, B boyuna çizik, A seyrek kırıntı. 1 doku = 1,28 m, x iz boyunca. */
export function izKabartma(): Uint8Array {
  const n = B * B, yg = new Float32Array(n), tn = new Float32Array(n), t2 = new Float32Array(n), cz = new Float32Array(n), kr = new Float32Array(n), r = rng(711);
  // Yığın: iri parçaların arasını küçükler doldurur, altında geniş tümsekler
  for (let i = 0; i < n; i++) { yg[i] = r(); tn[i] = r(); } t2.set(yg); yumusat(yg, 9); olcekle(yg); for (let i = 0; i < n; i++) yg[i] *= 0.35;
  yigin(yg, 5, 4200, 2.2, 5, 0.4, 0.16); yigin(yg, 6, 1300, 4.5, 9.5, 0.36, 0.34); yigin(yg, 7, 230, 8, 17, 0.26, 0.62); yumusat(yg, 1); olcekle(yg);
  yigin(kr, 8, 520, 1.8, 4.2, 0, 0.42); yigin(kr, 9, 150, 3.5, 11, 0, 1); yumusat(kr, 1); olcekle(kr, 0, 0.999);
  yumusat(tn, 1); yumusat(tn, 1); yumusat(t2, 3); yumusat(t2, 2); olcekle(tn); olcekle(t2); for (let i = 0; i < n; i++) tn[i] = tn[i] * 0.55 + t2[i] * 0.45;
  // Çizikler: uçları incelen oluklar, kenarlarında ince dudak
  for (let i = 0; i < 230; i++) {
    const y0 = r() * B, x0 = (r() * B) | 0, L = (B * (0.1 + 0.85 * r() * r())) | 0, g = 0.7 + r() * r() * 3.2, d = 0.25 + r() * 0.75, f = r() * 6.283, k = Math.ceil(g * 2.2), sal = r() * 1.6;
    for (let j = 0; j < L; j++) { const q = j / L, uc = Math.min(1, Math.min(q, 1 - q) * 7) * d, yy = y0 + Math.sin(q * 5 + f) * sal, Y0 = Math.round(yy); for (let y = -k; y <= k; y++) { const c = (Y0 + y - yy) / g, w = Math.exp(-c * c); cz[((Y0 + y) & M) * B + ((x0 + j) & M)] -= uc * w * (1 - 0.62 * c * c); } }
  }
  olcekle(cz, 0.002, 0.998);
  const o = new Uint8Array(n * 4); for (let i = 0; i < n; i++) { const k = i * 4; o[k] = yg[i] * 255; o[k + 1] = tn[i] * 255; o[k + 2] = cz[i] * 255; o[k + 3] = kr[i] * 255; } return o;
}
export function izDokusu(): THREE.DataTexture {
  const t = new THREE.DataTexture(izKabartma(), B, B, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}
