import * as THREE from 'three/webgpu';
import { ortakGurultu } from '../render/dokular';
import { kar01, kis, rng } from '../core/rng';

const doku = (d: Uint8Array, en: number, boy: number, sarS: boolean) => {
  const t = new THREE.DataTexture(d, en, boy, THREE.RGBAFormat); t.wrapS = sarS ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping; t.wrapT = THREE.ClampToEdgeWrapping;
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
};
/** Ortak gürültüden çift doğrusal okuma (0..1). Yeni fbm hesaplamak yüklemeyi yarım saniye uzatıyordu. k: 0 iri, 1 orta, 2 ince */
const oku = (u: number, v: number, k: number) => {
  const D = ortakGurultu().image.data as Uint8Array, x = u * 256, y = v * 256, a = Math.floor(x), b = Math.floor(y), fx = x - a, fy = y - b, at = (i: number, j: number) => D[((j & 255) * 256 + (i & 255)) * 4 + k];
  return ((at(a, b) * (1 - fx) + at(a + 1, b) * fx) * (1 - fy) + (at(a, b + 1) * (1 - fx) + at(a + 1, b + 1) * fx) * fy) / 255;
};
const EN = 512, BOY = 128;
let _perde: THREE.DataTexture | null = null;
/**
 * Püsküren karın perdesi. x: iz boyu (döşenir), y: 0 demir .. 1 uç. Demirden çıkan jetler dipte tek duvar olur, uçta ayrılıp toza dağılır; yırtık kenar buradan gelir.
 * R: kalın jetler ve taneler, G: ince tül, B: iri yoğunluk, A: ince pürüz
 */
export function perdeDoku(): THREE.DataTexture {
  if (_perde) return _perde;
  const r = rng(733), d = new Uint8Array(EN * BOY * 4);
  const jet = (say: number, en0: number, en1: number, boy0: number, damla: number) => {
    const a = new Float32Array(EN * BOY), yaz = (x: number, y: number, v: number) => { if (y >= 0 && y < BOY) a[y * EN + ((x % EN) + EN) % EN] += v; };
    for (let j = 0; j < say; j++) {
      const u0 = r() * EN, dil = oku(u0 / EN * 2, 0.31, 0), uz = kis((boy0 + (1.02 - boy0) * Math.pow(r(), 1.3)) * (0.45 + 1.1 * dil), 0.2, 1), w0 = en0 + r() * r() * en1, guc = 0.35 + r() * 0.65, eg = (r() - 0.5) * 40, kv = (r() - 0.5) * 16, fz = r() * 6.28;
      for (let y = 0; y < BOY; y++) {
        const v = y / (BOY - 1); if (v > uz) break;
        const c = u0 + eg * v * v + kv * Math.sin(v * 4.2 + fz) * v, w = w0 * (0.6 + 1.7 * v), k = guc * (1 - kar01(uz * 0.5, uz, v)) / (0.75 + 0.8 * v), R = Math.ceil(w * 2.2), m = Math.round(c);
        for (let x = -R; x <= R; x++) { const q = (x + m - c) / w; yaz(m + x, y, k * Math.exp(-q * q)); }
      }
      for (let i = 0; i < damla; i++) { // uçtan kopan taneler: hız yönünde uzun
        const v = uz * (0.55 + r() * 0.75); if (v > 0.96) continue; const X = Math.round(u0 + eg * v * v + (r() - 0.5) * (w0 * 3 + 14)), Y = Math.round(v * BOY), k = 0.3 + r() * 0.7;
        yaz(X, Y, k); yaz(X, Y + 1, k * 0.8); yaz(X, Y - 1, k * 0.5); yaz(X + 1, Y, k * 0.35); yaz(X - 1, Y, k * 0.35); if (r() < 0.3) { yaz(X, Y + 2, k * 0.6); yaz(X + 1, Y + 1, k * 0.5); }
      }
    }
    return a;
  };
  const kalin = jet(190, 1.6, 9, 0.5, 11), tul = jet(240, 2.5, 13, 0.68, 0);
  for (let y = 0; y < BOY; y++) for (let x = 0; x < EN; x++) {
    const i = y * EN + x, u = x / EN, v = y / BOY, o = i * 4, ince = oku(u * 3, v * 0.75, 2), dip = 1 - kar01(0, 0.42, v);
    d[o] = kis(1 - Math.exp(-(kalin[i] * 0.8 + dip * 0.7) * (0.5 + 1.0 * ince)), 0, 1) * 255; d[o + 1] = kis(1 - Math.exp(-(tul[i] * 0.42 + dip * 0.35) * (0.7 + 0.6 * ince)), 0, 1) * 255;
    d[o + 2] = kis((oku(u * 2, v * 0.5 + 0.2, 0) - 0.25) / 0.5, 0, 1) * 255; d[o + 3] = kis((oku(u * 5, v * 1.25, 2) - 0.2) / 0.6, 0, 1) * 255;
  }
  return (_perde = doku(d, EN, BOY, true));
}

const KARE = 128;
let _toz: THREE.DataTexture | null = null;
/** Savrulan toz: 2x2 çeşit, x hız yönü. Yuvarlak ya da top biçimi yok; bükülmüş liflerden örülü, kenarı erimiş. RG: kabartı, B: yoğunluk, A: dağılma eşiği */
export function tozDoku(): THREE.DataTexture {
  if (_toz) return _toz;
  const B = KARE, H = [0, 1, 2, 3].map((h) => {
    const g = new Float32Array(B * B), t = 0.137 + h * 0.243; let m = 0;
    for (let y = 0; y < B; y++) for (let x = 0; x < B; x++) {
      const u = x / B, v = y / B, bx = oku(u * 0.62 + t, v * 0.62, 0) - 0.5, by = oku(u * 0.62, v * 0.62 + t, 0) - 0.5, X = u - 0.5 + bx * 0.36, Y = v - 0.5 + by * 0.4;
      const kenar = 1 - kar01(0.28, 1.04, Math.hypot(X / 0.49, Y / 0.41)), sinir = kar01(0.5, 0.33, Math.hypot(u - 0.5, v - 0.5));
      const lif = oku(u * 0.5 + by * 0.34 + t, v * 1.5 + bx * 0.5, 1), iri = oku(u * 0.9 + t, v * 1.1, 0), ince = oku(u * 0.9, v * 1.5 + t, 2), k = kenar * sinir * (0.1 + 1.5 * lif * lif + 0.9 * iri * iri) * (0.72 + 0.56 * ince);
      g[y * B + x] = k; m = Math.max(m, k);
    }
    return g.map((v) => Math.min(1, (v / m) * 1.25));
  });
  const d = new Uint8Array(B * B * 16);
  for (let Y = 0; Y < B * 2; Y++) for (let X = 0; X < B * 2; X++) {
    const h = (Y >= B ? 2 : 0) + (X >= B ? 1 : 0), x = X % B, y = Y % B, at = (a: number, b: number) => H[h][kis(b, 0, B - 1) * B + kis(a, 0, B - 1)], o = (Y * B * 2 + X) * 4;
    const dx = (at(x - 3, y) - at(x + 3, y)) * 3, dy = (at(x, y - 3) - at(x, y + 3)) * 3, l = Math.hypot(dx, dy, 1);
    d[o] = (dx / l * 0.5 + 0.5) * 255; d[o + 1] = (dy / l * 0.5 + 0.5) * 255; d[o + 2] = at(x, y) * 255; d[o + 3] = kis((oku(x / B * 0.6 + h * 0.31, y / B * 1.4, 1) * 0.6 + oku(x / B * 0.8, y / B * 1.5 + h * 0.2, 2) * 0.4 - 0.25) / 0.5, 0, 1) * 255;
  }
  return (_toz = doku(d, B * 2, B * 2, false));
}
