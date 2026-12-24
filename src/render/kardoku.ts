import * as THREE from 'three/webgpu';
import { dosemeFbm, dosemeGurultu, dokuYap, normalDoku } from './dokular';
import { karma } from '../core/rng';

const yumusak = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** Rüzgâr kabuğu: keskin, oymalı kenarlı plakalar. 4 m döşeme; A = plaka maskesi */
export function kabukDokusu() {
  const alan = (u: number, v: number) => dosemeFbm(u * 4 + dosemeFbm(u * 6, v * 6, 6, 3, 51) * 1.6, v * 12 + dosemeFbm(u * 5, v * 5, 5, 3, 52) * 2.4, 4, 4, 53);
  return normalDoku(512, (u, v) => {
    const n = alan(u, v), p = yumusak(0.515, 0.535, n);
    return p * (0.55 + (n - 0.5) * 1.4) + dosemeFbm(u * 40, v * 40, 40, 2, 54) * 0.1;
  }, 5, (u, v) => yumusak(0.51, 0.54, alan(u, v)));
}

export const IZ_EN = 12, IZ_BOY = 24;
/** Eski kızak ve ayak izleri, parkur koordinatında (u, s). RG = -eğim, B = çukur, A = kenara atılan kar */
export function eskiIzDokusu() {
  const N = 1024, mx = IZ_EN / N, my = IZ_BOY / N, C = new Float32Array(N * N), K = new Float32Array(N * N);
  const yaz = (x: number, y: number, c: number, k: number) => { const i = (((y % N) + N) % N) * N + (((x % N) + N) % N); C[i] = Math.max(C[i], c); K[i] = Math.max(K[i], k); };
  const tur = Math.PI * 2;
  // Kızak izleri: iki kızak çizgisi, hafif salınır, yer yer silinir. Periyot tam sayı: döşeme dikişsiz.
  for (let t = 0; t < 6; t++) {
    const u0 = 1 + t * 1.9 + (karma(t, 1, 61) - 0.5) * 1.2, a = 0.2 + karma(t, 2, 61) * 0.55, kt = 1 + Math.floor(karma(t, 3, 61) * 2), faz = karma(t, 4, 61) * tur, guc = 0.35 + karma(t, 5, 61) * 0.6;
    for (let y = 0; y < N; y++) {
      const v = y / N, c = u0 + a * Math.sin(tur * kt * v + faz) + 0.08 * Math.sin(tur * 7 * v + faz * 3), g = guc * yumusak(0.3, 0.55, dosemeGurultu(t * 1.7, v * 6, 6, 62 + t));
      if (g <= 0) continue;
      for (const r of [-0.23, 0.23]) {
        const x0 = Math.floor((c + r - 0.13) / mx), x1 = Math.ceil((c + r + 0.13) / mx);
        for (let x = x0; x <= x1; x++) { const d = Math.abs(x * mx - c - r); yaz(x, y, g * (1 - yumusak(0.022, 0.055, d)), g * yumusak(0.045, 0.07, d) * (1 - yumusak(0.07, 0.12, d)) * (0.5 + karma(x >> 2, y >> 1, 63))); }
      }
    }
  }
  // Ayak izleri: sağ-sol adımlar, taban dişli
  for (let z = 0; z < 5; z++) {
    const u0 = 0.6 + z * 2.4 + karma(z, 1, 71), adim = 36 + Math.floor(karma(z, 2, 71) * 8), faz = karma(z, 3, 71) * tur;
    for (let n = 0; n < adim; n++) {
      if (dosemeGurultu(z * 2.3, (n / adim) * 4, 4, 72) < 0.42) continue;
      const v = n / adim, cx = u0 + 0.45 * Math.sin(tur * v + faz) + (n & 1 ? 0.13 : -0.13) + (karma(n, z, 73) - 0.5) * 0.08, cy = v * IZ_BOY + karma(n, z, 74) * 0.1, aci = (karma(n, z, 75) - 0.5) * 0.5, ca = Math.cos(aci), sa = Math.sin(aci);
      for (let y = Math.floor((cy - 0.26) / my); y <= (cy + 0.26) / my; y++) for (let x = Math.floor((cx - 0.22) / mx); x <= (cx + 0.22) / mx; x++) {
        const dx = x * mx - cx, dy = y * my - cy, a = dx * ca + dy * sa, b = dy * ca - dx * sa;
        const d = Math.hypot(a / (0.075 * (b > 0 ? 1.1 : 0.85)), b / 0.16) + (karma(x >> 1, y >> 1, 76) - 0.5) * 0.18;
        const dis = 0.82 + 0.18 * Math.sign(Math.sin(b * 150));
        yaz(x, y, (1 - yumusak(0.75, 1.05, d)) * dis, yumusak(0.95, 1.15, d) * (1 - yumusak(1.2, 1.6, d)) * (0.5 + karma(x >> 2, y >> 2, 77)));
      }
    }
  }
  const H = new Float32Array(N * N);
  for (let i = 0; i < N * N; i++) H[i] = -0.035 * C[i] + 0.012 * K[i];
  const at = (x: number, y: number) => H[((y + N) % N) * N + ((x + N) % N)];
  return dokuYap(N, (u, v, o) => {
    const x = Math.round(u * N), y = Math.round(v * N), i = y * N + x;
    o[0] = ((at(x - 1, y) - at(x + 1, y)) / (2 * mx)) * 0.5 + 0.5; o[1] = ((at(x, y - 1) - at(x, y + 1)) / (2 * my)) * 0.5 + 0.5; o[2] = C[i]; o[3] = K[i];
  });
}

/** Döküntü, 3 m döşeme: R = çam iğnesi ve dal kırığı, G = kum/cüruf tanesi, B = sulu kar lekesi */
export function dokuntuDokusu() {
  const N = 512, I = new Float32Array(N * N), K = new Float32Array(N * N);
  // Öbekli serpme: ağaç altı yoğun, arası temiz
  for (let n = 0; n < 1900; n++) {
    const x = karma(n, 1, 81) * N, y = karma(n, 2, 81) * N;
    if (dosemeGurultu((x / N) * 6, (y / N) * 6, 6, 82) < 0.55) continue;
    const a = karma(n, 3, 81) * Math.PI * 2, boy = 3 + karma(n, 4, 81) * (n % 60 ? 5 : 26);
    for (let t = 0; t < boy; t++) {
      const px = x + Math.cos(a) * t, py = y + Math.sin(a) * t;
      for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) { const q = (((Math.floor(py) + j + N) % N) * N) + ((Math.floor(px) + i + N) % N); I[q] = Math.max(I[q], 1 - 0.35 * Math.hypot(px - Math.floor(px) - i, py - Math.floor(py) - j)); }
    }
  }
  for (let n = 0; n < 5000; n++) {
    const x = Math.floor(karma(n, 1, 83) * N), y = Math.floor(karma(n, 2, 83) * N), r = karma(n, 3, 83) ** 3 * 2.6 + 0.6;
    for (let j = -3; j <= 3; j++) for (let i = -3; i <= 3; i++) { const q = (((y + j + N) % N) * N) + ((x + i + N) % N); K[q] = Math.max(K[q], 1 - yumusak(r * 0.6, r, Math.hypot(i, j))); }
  }
  const t: THREE.DataTexture = dokuYap(N, (u, v, o) => {
    const i = Math.round(v * N) * N + Math.round(u * N);
    o[0] = I[i]; o[1] = K[i]; o[2] = yumusak(0.5, 0.6, dosemeFbm(u * 5, v * 5, 5, 5, 84));
  });
  return t;
}
