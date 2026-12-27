import { kis } from '../core/rng';
/** Yuvarlak uçlu koni: a→b, yarıçap ra→rb; ez: yerel x'te yassılık (1 = yuvarlak) */
export interface Parca { a: [number, number, number]; b: [number, number, number]; ra: number; rb: number; kemik: number; k?: number; ez?: number }
export interface Ag { poz: Float32Array; nor: Float32Array; ix: Uint32Array; kemik: Uint16Array; agirlik: Float32Array }
const uzak = (p: Parca, x: number, y: number, z: number) => {
  const e = p.ez ?? 1, ax = p.a[0], ay = p.a[1], az = p.a[2], bx = p.b[0] - ax, by = p.b[1] - ay, bz = p.b[2] - az;
  const t = kis(((x - ax) * bx + (y - ay) * by + (z - az) * bz) / (bx * bx + by * by + bz * bz + 1e-9), 0, 1);
  const dx = (x - ax - bx * t) / e, dy = y - ay - by * t, dz = z - az - bz * t; // hypot V8'de yavaş; açılışta milyonlarca kez çağrılır
  return (Math.sqrt(dx * dx + dy * dy + dz * dz) - p.ra - (p.rb - p.ra) * t) * Math.min(1, e);
};
/** Parçaların yumuşak birleşimini "surface nets" ile tek ağa çevirir ve kemik ağırlıklarını uzaklıktan çıkarır. */
export function yumusakAg(ps: Parca[], h: number, kGenel: number, yayilma: number): Ag {
  const f = (x: number, y: number, z: number) => { let d = 1; for (const p of ps) { const k = p.k ?? kGenel, e = uzak(p, x, y, z), q = Math.max(k - Math.abs(d - e), 0) / k; d = Math.min(d, e) - q * q * k * 0.25; } return d; };
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  for (const p of ps) for (let i = 0; i < 3; i++) { const e = i ? 1 : Math.max(1, p.ez ?? 1); lo[i] = Math.min(lo[i], p.a[i] - p.ra * e, p.b[i] - p.rb * e); hi[i] = Math.max(hi[i], p.a[i] + p.ra * e, p.b[i] + p.rb * e); }
  const n = [0, 1, 2].map((i) => { lo[i] -= 2.5 * h; return Math.ceil((hi[i] - lo[i]) / h) + 3; }), [nx, ny, nz] = n;
  const F = new Float32Array(nx * ny * nz); let q = 0;
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) F[q++] = f(lo[0] + i * h, lo[1] + j * h, lo[2] + k * h);
  const id = new Int32Array(F.length).fill(-1), poz: number[] = [], nor: number[] = [], ke: number[] = [], ag: number[] = [], ix: number[] = [];
  const at = (i: number, j: number, k: number) => i + nx * (j + ny * k);
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let sx = 0, sy = 0, sz = 0, s = 0;
    for (let e = 0; e < 12; e++) { // hücre kenarları
      const ek = e >> 2, a = e & 1, b = (e >> 1) & 1, o = [0, 0, 0]; o[(ek + 1) % 3] = a; o[(ek + 2) % 3] = b; const u = [...o]; u[ek] = 1;
      const v0 = F[at(i + o[0], j + o[1], k + o[2])], v1 = F[at(i + u[0], j + u[1], k + u[2])]; if (v0 < 0 === v1 < 0) continue;
      const t = v0 / (v0 - v1); sx += o[0] + (u[0] - o[0]) * t; sy += o[1] + (u[1] - o[1]) * t; sz += o[2] + (u[2] - o[2]) * t; s++;
    }
    if (!s) continue;
    let x = lo[0] + (i + sx / s) * h, y = lo[1] + (j + sy / s) * h, z = lo[2] + (k + sz / s) * h, gx = 0, gy = 1, gz = 0; const e = h * 0.35;
    for (let it = 0; it < 2; it++) { gx = f(x + e, y, z) - f(x - e, y, z); gy = f(x, y + e, z) - f(x, y - e, z); gz = f(x, y, z + e) - f(x, y, z - e); const l = Math.hypot(gx, gy, gz) || 1, d = kis(f(x, y, z), -h, h) * 0.8; gx /= l; gy /= l; gz /= l; x -= gx * d; y -= gy * d; z -= gz * d; }
    id[at(i, j, k)] = poz.length / 3; poz.push(x, y, z); nor.push(gx, gy, gz);
    const w = new Map<number, number>(); let en = 1e9; for (const p of ps) en = Math.min(en, uzak(p, x, y, z));
    for (const p of ps) { const v = Math.exp(-(uzak(p, x, y, z) - en) / yayilma); w.set(p.kemik, Math.max(w.get(p.kemik) ?? 0, v)); }
    const l = [...w].sort((a, b) => b[1] - a[1]).slice(0, 4), t = l.reduce((a, b) => a + b[1], 0); for (let m = 0; m < 4; m++) { ke.push(l[m]?.[0] ?? 0); ag.push((l[m]?.[1] ?? 0) / t); }
  }
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const v = F[at(i, j, k)] < 0;
    const dort = (a: number, b: number, c: number, d: number) => { if (a >= 0 && b >= 0 && c >= 0 && d >= 0) ix.push(a, b, c, a, c, d); };
    if (v !== F[at(i + 1, j, k)] < 0) dort(id[at(i, j - 1, k - 1)], id[at(i, j, k - 1)], id[at(i, j, k)], id[at(i, j - 1, k)]);
    if (v !== F[at(i, j + 1, k)] < 0) dort(id[at(i - 1, j, k - 1)], id[at(i - 1, j, k)], id[at(i, j, k)], id[at(i, j, k - 1)]);
    if (v !== F[at(i, j, k + 1)] < 0) dort(id[at(i - 1, j - 1, k)], id[at(i, j - 1, k)], id[at(i, j, k)], id[at(i - 1, j, k)]);
  }
  // Sarım yönü yüzey normaline göre kesinleşir
  for (let t = 0; t < ix.length; t += 3) {
    const a = ix[t] * 3, b = ix[t + 1] * 3, c = ix[t + 2] * 3, x1 = poz[b] - poz[a], y1 = poz[b + 1] - poz[a + 1], z1 = poz[b + 2] - poz[a + 2], x2 = poz[c] - poz[a], y2 = poz[c + 1] - poz[a + 1], z2 = poz[c + 2] - poz[a + 2];
    if ((y1 * z2 - z1 * y2) * nor[a] + (z1 * x2 - x1 * z2) * nor[a + 1] + (x1 * y2 - y1 * x2) * nor[a + 2] < 0) { const g = ix[t + 1]; ix[t + 1] = ix[t + 2]; ix[t + 2] = g; }
  }
  return { poz: new Float32Array(poz), nor: new Float32Array(nor), ix: new Uint32Array(ix), kemik: new Uint16Array(ke), agirlik: new Float32Array(ag) };
}
