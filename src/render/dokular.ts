import * as THREE from 'three/webgpu';
import { karma } from '../core/rng';

/** Döşenebilir (dikişsiz) değer gürültüsü */
export function dosemeGurultu(x: number, y: number, periyot: number, tohum: number): number {
  const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi;
  const m = (v: number) => ((v % periyot) + periyot) % periyot;
  const u = fx * fx * fx * (fx * (fx * 6 - 15) + 10), v = fy * fy * fy * (fy * (fy * 6 - 15) + 10);
  const a = karma(m(xi), m(yi), tohum), b = karma(m(xi + 1), m(yi), tohum), c = karma(m(xi), m(yi + 1), tohum), d = karma(m(xi + 1), m(yi + 1), tohum);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
export function dosemeFbm(x: number, y: number, periyot: number, oktav: number, tohum: number): number {
  let t = 0, g = 0.5, n = 0;
  for (let i = 0; i < oktav; i++) { t += g * dosemeGurultu(x, y, periyot, tohum + i * 13); n += g; x *= 2; y *= 2; periyot *= 2; g *= 0.5; }
  return t / n;
}
export function dokuYap(boy: number, f: (u: number, v: number, o: number[]) => void, srgb = false): THREE.DataTexture {
  const d = new Uint8Array(boy * boy * 4), o = [0, 0, 0, 1];
  for (let y = 0; y < boy; y++) for (let x = 0; x < boy; x++) {
    f(x / boy, y / boy, o); const i = (y * boy + x) * 4;
    for (let k = 0; k < 4; k++) d[i + k] = Math.max(0, Math.min(255, Math.round(o[k] * 255)));
  }
  const t = new THREE.DataTexture(d, boy, boy, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true;
  return t;
}
/** Yükseklik alanından RG = normal.xy, B = yükseklik, A = serbest kanal */
export function normalDoku(boy: number, h: (u: number, v: number) => number, guc: number, a?: (u: number, v: number) => number): THREE.DataTexture {
  const H = new Float32Array(boy * boy);
  for (let y = 0; y < boy; y++) for (let x = 0; x < boy; x++) H[y * boy + x] = h(x / boy, y / boy);
  const at = (x: number, y: number) => H[((y + boy) % boy) * boy + ((x + boy) % boy)];
  return dokuYap(boy, (u, v, o) => {
    const x = Math.round(u * boy), y = Math.round(v * boy);
    const dx = (at(x - 1, y) - at(x + 1, y)) * guc, dy = (at(x, y - 1) - at(x, y + 1)) * guc, l = Math.hypot(dx, dy, 1);
    o[0] = (dx / l) * 0.5 + 0.5; o[1] = (dy / l) * 0.5 + 0.5; o[2] = at(x, y); o[3] = a ? a(u, v) : 1;
  });
}
let _g: THREE.DataTexture | null = null;
/** Ortak 256² gürültü: R=fbm iri, G=fbm orta, B=fbm ince, A=beyaz gürültü */
export function ortakGurultu(): THREE.DataTexture {
  return (_g ??= dokuYap(256, (u, v, o) => {
    o[0] = dosemeFbm(u * 4, v * 4, 4, 5, 1); o[1] = dosemeFbm(u * 9, v * 9, 9, 4, 2); o[2] = dosemeFbm(u * 24, v * 24, 24, 3, 3); o[3] = karma(Math.round(u * 256), Math.round(v * 256), 9);
  }));
}
