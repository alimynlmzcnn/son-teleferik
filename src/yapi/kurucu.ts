import * as THREE from 'three/webgpu';
import { ara } from '../core/rng';
import { DOSEME, K, LEVHA } from './dokular';

type V3 = [number, number, number];
class Tampon {
  f: Float32Array; n = 0;
  constructor(b: number) { this.f = new Float32Array(b); }
  yer(k: number) { if (this.n + k > this.f.length) { const y = new Float32Array(Math.max(this.f.length * 2, this.n + k)); y.set(this.f.subarray(0, this.n)); this.f = y; } }
}
const _c = new THREE.Color();
/** sRGB onaltılık renk -> doğrusal üçlü */
export const R = (hex: number): V3 => { _c.setHex(hex); return [_c.r, _c.g, _c.b]; };
export const carp = (a: V3, k: number): V3 => [a[0] * k, a[1] * k, a[2] * k];
export const karis = (a: V3, b: V3, t: number): V3 => [ara(a[0], b[0], t), ara(a[1], b[1], t), ara(a[2], b[2], t)];

/** Tek çizim çağrısında toplanan geometri yazıcısı. Köşe: konum3 normal3 uv2 renk4 ek4 */
export class Kurucu {
  private t = new Tampon(1 << 15); private d: Uint32Array = new Uint32Array(1 << 14); private dn = 0;
  private M = new THREE.Matrix4(); private yigin: THREE.Matrix4[] = []; private _m = new THREE.Matrix4();
  renk: V3 = [1, 1, 1]; katman: number = K.SIVA; kar = 1; isik = 0;
  /** Zemin düzlemi (dünya x,z -> y); kir ve kar sıçraması için */
  zemin: (x: number, z: number) => number = () => -1e3;
  /** Saçak altı dünya kotu; üst köşe gölgesi için */
  sacak = 1e3;
  uKay = 0; vKay = 0;
  get kose() { return this.t.n / 16; }
  get ucgen() { return this.dn / 3; }
  boya(katman: number, renk: V3, kar = 1, isik = 0) { this.katman = katman; this.renk = renk; this.kar = kar; this.isik = isik; return this; }
  it() { this.yigin.push(this.M.clone()); return this; }
  cek() { this.M.copy(this.yigin.pop()!); return this; }
  sifir() { this.M.identity(); this.yigin.length = 0; return this; }
  tasi(x: number, y: number, z: number) { this.M.multiply(this._m.makeTranslation(x, y, z)); return this; }
  don(a: number) { this.M.multiply(this._m.makeRotationY(a)); return this; }
  donX(a: number) { this.M.multiply(this._m.makeRotationX(a)); return this; }
  donZ(a: number) { this.M.multiply(this._m.makeRotationZ(a)); return this; }
  olcekle(x: number, y = x, z = x) { this.M.multiply(this._m.makeScale(x, y, z)); return this; }
  carpM(m: THREE.Matrix4) { this.M.multiply(m); return this; }
  matris() { return this.M; }
  dunya(x: number, y: number, z: number, o = new THREE.Vector3()) { return o.set(x, y, z).applyMatrix4(this.M); }
  v(x: number, y: number, z: number, nx: number, ny: number, nz: number, u: number, w: number): number {
    const e = this.M.elements, t = this.t; t.yer(16); const f = t.f; let i = t.n;
    const X = e[0] * x + e[4] * y + e[8] * z + e[12], Y = e[1] * x + e[5] * y + e[9] * z + e[13], Z = e[2] * x + e[6] * y + e[10] * z + e[14];
    // Kesme/dönme için yeterli: normal, sütun uzunluklarına göre düzeltilir
    const a = nx / (e[0] * e[0] + e[1] * e[1] + e[2] * e[2]), b = ny / (e[4] * e[4] + e[5] * e[5] + e[6] * e[6]), c = nz / (e[8] * e[8] + e[9] * e[9] + e[10] * e[10]);
    let NX = e[0] * a + e[4] * b + e[8] * c, NY = e[1] * a + e[5] * b + e[9] * c, NZ = e[2] * a + e[6] * b + e[10] * c; const l = Math.hypot(NX, NY, NZ) || 1; NX /= l; NY /= l; NZ /= l;
    f[i++] = X; f[i++] = Y; f[i++] = Z; f[i++] = NX; f[i++] = NY; f[i++] = NZ;
    const dz = this.katman < DOSEME.length, s = dz ? 1 / DOSEME[this.katman] : 1; f[i++] = u * s + (dz ? this.uKay : 0); f[i++] = w * s + (dz ? this.vKay : 0);
    f[i++] = this.renk[0]; f[i++] = this.renk[1]; f[i++] = this.renk[2]; f[i++] = this.isik;
    f[i++] = Y - this.zemin(X, Z); f[i++] = this.sacak - Y; f[i++] = this.katman; f[i++] = this.kar; t.n = i;
    return i / 16 - 1;
  }
  uc(a: number, b: number, c: number) { if (this.dn + 3 > this.d.length) { const y = new Uint32Array(this.d.length * 2); y.set(this.d); this.d = y; } this.d[this.dn++] = a; this.d[this.dn++] = b; this.d[this.dn++] = c; }
  /** Saat yönünün tersine dört köşe; uv metre cinsinden */
  dort(a: V3, b: V3, c: V3, d: V3, uv?: [number, number, number, number, number, number, number, number], n?: V3) {
    if (!n) { const ux = c[0] - a[0], uy = c[1] - a[1], uz = c[2] - a[2], wx = d[0] - b[0], wy = d[1] - b[1], wz = d[2] - b[2]; n = [uy * wz - uz * wy, uz * wx - ux * wz, ux * wy - uy * wx]; const l = Math.hypot(...n) || 1; n = [n[0] / l, n[1] / l, n[2] / l]; }
    if (!uv) { const L = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), H = Math.hypot(d[0] - a[0], d[1] - a[1], d[2] - a[2]); uv = [0, 0, L, 0, L, H, 0, H]; }
    const i = this.v(...a, ...n, uv[0], uv[1]); this.v(...b, ...n, uv[2], uv[3]); this.v(...c, ...n, uv[4], uv[5]); this.v(...d, ...n, uv[6], uv[7]);
    this.uc(i, i + 1, i + 2); this.uc(i, i + 2, i + 3);
  }
  /** Levha atlasından dik dörtgen: z=0 düzleminde, +z'ye bakar */
  levha(ad: string, x: number, y: number, w: number, h: number, z = 0, isik = 0) {
    const [a, b, c, d] = LEVHA[ad], k = [this.katman, this.renk, this.kar, this.isik] as const; this.boya(K.LEVHA, [1, 1, 1], 0, isik);
    this.dort([x - w / 2, y - h / 2, z], [x + w / 2, y - h / 2, z], [x + w / 2, y + h / 2, z], [x - w / 2, y + h / 2, z], [a, b, c, b, c, d, a, d]); this.boya(...k);
  }
  /** İki yüze (ön -Z ve arka +Z) aynı levha */
  levhaOn(ad: string, x: number, y: number, w: number, h: number, z: number, isik: number) { this.levha(ad, x, y, w, h, z + 0.35, isik); this.it().don(Math.PI); this.levha(ad, -x, y, w, h, z + 0.35, isik); this.cek(); }
  /** Küçük abajur ya da halka */
  torna2(x: number, y: number, z: number, r = 0.2, h = 0.14) { this.it().tasi(x, y, z); this.torna([[r, 0], [r * 0.9, h * 0.4], [r * 0.3, h]], 12); this.cek(); }
  /** Eksen hizalı kutu. Doku damarı en uzun kenarı izler. gizle: 'x-','x+','y-','y+','z-','z+' */
  kutu(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, gizle = '') {
    const a = x1 - x0, b = y1 - y0, c = z1 - z0, q = (x0 * 3.7 + y0 * 1.9 + z0 * 2.3) % 7;
    const yz = (p: V3, u: V3, w: V3, n: V3, L: number, H: number) => {
      const A: V3 = p, B: V3 = [p[0] + u[0], p[1] + u[1], p[2] + u[2]], D: V3 = [p[0] + w[0], p[1] + w[1], p[2] + w[2]], C: V3 = [B[0] + w[0], B[1] + w[1], B[2] + w[2]];
      const dik = (this.katman === K.AHSAP || this.katman === K.TAHTA) && H > L; this.dort(A, B, C, D, dik ? [q, 0, q, L, q + H, L, q + H, 0] : [q, q, q + L, q, q + L, q + H, q, q + H], n);
    };
    if (!gizle.includes('z+')) yz([x0, y0, z1], [a, 0, 0], [0, b, 0], [0, 0, 1], a, b);
    if (!gizle.includes('z-')) yz([x1, y0, z0], [-a, 0, 0], [0, b, 0], [0, 0, -1], a, b);
    if (!gizle.includes('x+')) yz([x1, y0, z1], [0, 0, -c], [0, b, 0], [1, 0, 0], c, b);
    if (!gizle.includes('x-')) yz([x0, y0, z0], [0, 0, c], [0, b, 0], [-1, 0, 0], c, b);
    if (!gizle.includes('y+')) yz([x0, y1, z1], [a, 0, 0], [0, 0, -c], [0, 1, 0], a, c);
    if (!gizle.includes('y-')) yz([x0, y0, z0], [a, 0, 0], [0, 0, c], [0, -1, 0], a, c);
  }
  /** İki nokta arasında dikdörtgen kesitli kiriş */
  kiris(a: V3, b: V3, w: number, h = w) {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), z = B.clone().sub(A), L = z.length(); z.divideScalar(L);
    const y0 = Math.abs(z.y) > 0.99 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0), x = y0.cross(z).normalize(), y = z.clone().cross(x);
    this.it().carpM(new THREE.Matrix4().makeBasis(x, y, z).setPosition(A)); this.kutu(-w / 2, -h / 2, 0, w / 2, h / 2, L); this.cek();
  }
  silindir(a: V3, b: V3, r0: number, r1: number, seg = 8, kapak = 3) {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), z = B.clone().sub(A), L = z.length(); z.divideScalar(L);
    const y0 = Math.abs(z.y) > 0.99 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0), x = y0.cross(z).normalize(), y = z.clone().cross(x);
    this.it().carpM(new THREE.Matrix4().makeBasis(x, y, z).setPosition(A)); const eg = (r0 - r1) / L, i0 = this.kose;
    for (let i = 0; i <= seg; i++) { const t = (i / seg) * Math.PI * 2, c = Math.cos(t), s = Math.sin(t), u = i / seg * Math.max(0.3, Math.round(6.28 * Math.max(r0, r1) * 2) / 2); this.v(c * r0, s * r0, 0, c, s, eg, 0, u); this.v(c * r1, s * r1, L, c, s, eg, L, u); }
    for (let i = 0; i < seg; i++) { const k = i0 + i * 2; this.uc(k, k + 2, k + 3); this.uc(k, k + 3, k + 1); }
    for (const [bit, zz, r, n] of [[1, 0, r0, -1], [2, L, r1, 1]] as const) if (kapak & bit && r > 0.001) {
      const o = this.v(0, 0, zz, 0, 0, n, r, r); for (let i = 0; i <= seg; i++) { const t = (i / seg) * Math.PI * 2; this.v(Math.cos(t) * r, Math.sin(t) * r, zz, 0, 0, n, r + Math.cos(t) * r, r + Math.sin(t) * r); }
      for (let i = 0; i < seg; i++) if (n > 0) this.uc(o, o + 1 + i, o + 2 + i); else this.uc(o, o + 2 + i, o + 1 + i);
    }
    this.cek();
  }
  /** Y ekseni çevresinde dönel yüzey: [r, y] aşağıdan yukarıya */
  torna(p: [number, number][], seg = 12) {
    const i0 = this.kose, n = p.length;
    for (let j = 0; j < n; j++) { const a = p[Math.max(0, j - 1)], b = p[Math.min(n - 1, j + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nr = (b[1] - a[1]) / l, ny = -(b[0] - a[0]) / l;
      for (let i = 0; i <= seg; i++) { const t = (i / seg) * Math.PI * 2; this.v(Math.cos(t) * p[j][0], p[j][1], Math.sin(t) * p[j][0], Math.cos(t) * nr, ny, Math.sin(t) * nr, p[j][1], (i / seg) * 0.6); } }
    const w = seg + 1; for (let j = 0; j < n - 1; j++) for (let i = 0; i < seg; i++) { const a = i0 + j * w + i; this.uc(a, a + w, a + w + 1); this.uc(a, a + w + 1, a + 1); }
  }
  /** Izgara yüzey: konum(i,j) ile; düzgün normaller hesaplanır */
  ag(nu: number, nv: number, f: (i: number, j: number) => V3, uv: (i: number, j: number, p: V3) => [number, number], boyaci?: (i: number, j: number) => void) {
    const P: V3[] = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) P.push(f(i, j)); const w = nu + 1, i0 = this.kose, al = (i: number, j: number) => P[j * w + i];
    const kapali = Math.hypot(P[0][0] - P[nu][0], P[0][1] - P[nu][1], P[0][2] - P[nu][2]) < 1e-5;
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const a = al(i > 0 ? i - 1 : kapali ? nu - 1 : 0, j), b = al(i < nu ? i + 1 : kapali ? 1 : nu, j), c = al(i, Math.max(0, j - 1)), d = al(i, Math.min(nv, j + 1));
      const x1 = b[0] - a[0], y1 = b[1] - a[1], z1 = b[2] - a[2], x2 = d[0] - c[0], y2 = d[1] - c[1], z2 = d[2] - c[2]; let n: V3 = [y1 * z2 - z1 * y2, z1 * x2 - x1 * z2, x1 * y2 - y1 * x2]; const l = Math.hypot(...n); n = l > 1e-9 ? [n[0] / l, n[1] / l, n[2] / l] : [0, 1, 0];
      boyaci?.(i, j); const p = al(i, j), t = uv(i, j, p); this.v(...p, ...n, t[0], t[1]);
    }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = i0 + j * w + i; this.uc(a, a + 1, a + w + 1); this.uc(a, a + w + 1, a + w); }
  }
  /** Z boyunca kesitlerden gövde. Kesit: [z, yAlt, yUst, yarıGenAlt, yarıGenUst, köşe üssü]; -Z'den +Z'ye */
  govde(ks: [number, number, number, number, number, number][], seg = 20, kapak = true, boyaci?: (aci: number, j: number) => void) {
    const nk = (k: (typeof ks)[0], t: number): V3 => { const c = Math.cos(t), s = Math.sin(t), p = 2 / k[5], cx = Math.sign(c) * Math.abs(c) ** p, sy = Math.sign(s) * Math.abs(s) ** p, f = sy * 0.5 + 0.5; return [cx * ara(k[3], k[4], f), ara(k[1], k[2], f), k[0]]; };
    this.ag(seg, ks.length - 1, (i, j) => nk(ks[j], (i / seg) * Math.PI * 2), (_i, _j, p) => [p[2], p[1] + p[0]], boyaci && ((i, j) => boyaci((i / seg) * Math.PI * 2, j)));
    if (kapak) for (const [k, n] of [[ks[0], -1], [ks[ks.length - 1], 1]] as const) { const o = this.v(0, (k[1] + k[2]) / 2, k[0], 0, 0, n, 0, 0); for (let i = 0; i <= seg; i++) { const p = nk(k, (i / seg) * Math.PI * 2); this.v(...p, 0, 0, n, p[0], p[1]); } for (let i = 0; i < seg; i++) if (n > 0) this.uc(o, o + 1 + i, o + 2 + i); else this.uc(o, o + 2 + i, o + 1 + i); }
  }
  /** z=0 düzleminde delikli duvar (+z dışarı). delik: [x0,y0,x1,y1] */
  duvar(x0: number, y0: number, x1: number, y1: number, delik: number[][] = []) {
    const xs = [...new Set([x0, x1, ...delik.flatMap((d) => [d[0], d[2]])])].filter((x) => x >= x0 && x <= x1).sort((a, b) => a - b), ys = [...new Set([y0, y1, ...delik.flatMap((d) => [d[1], d[3]])])].filter((y) => y >= y0 && y <= y1).sort((a, b) => a - b);
    for (let j = 0; j < ys.length - 1; j++) for (let i = 0; i < xs.length - 1; i++) {
      const mx = (xs[i] + xs[i + 1]) / 2, my = (ys[j] + ys[j + 1]) / 2; if (delik.some((d) => mx > d[0] && mx < d[2] && my > d[1] && my < d[3])) continue;
      let k = i; while (k + 1 < xs.length - 1 && !delik.some((d) => { const m2 = (xs[k + 1] + xs[k + 2]) / 2; return m2 > d[0] && m2 < d[2] && my > d[1] && my < d[3]; })) k++;
      const a = xs[i], b = xs[k + 1], c = ys[j], d = ys[j + 1], tahtaDik = this.katman === K.TAHTA && this.dikTahta;
      this.dort([a, c, 0], [b, c, 0], [b, d, 0], [a, d, 0], tahtaDik ? [c, a, c, b, d, b, d, a] : [a, c, b, c, b, d, a, d], [0, 0, 1]); i = k;
    }
  }
  dikTahta = false;
  bitir(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry(), b = new THREE.InterleavedBuffer(this.t.f.slice(0, this.t.n), 16);
    g.setAttribute('position', new THREE.InterleavedBufferAttribute(b, 3, 0)); g.setAttribute('normal', new THREE.InterleavedBufferAttribute(b, 3, 3)); g.setAttribute('uv', new THREE.InterleavedBufferAttribute(b, 2, 6));
    g.setAttribute('aRenk', new THREE.InterleavedBufferAttribute(b, 4, 8)); g.setAttribute('aEk', new THREE.InterleavedBufferAttribute(b, 4, 12));
    g.setIndex(new THREE.BufferAttribute(this.d.slice(0, this.dn), 1)); g.computeBoundingSphere(); this.t = new Tampon(0); this.d = new Uint32Array(0); return g;
  }
}
/** Pencere camı ve ışık lekesi gibi kendi malzemesi olan dörtgenler: konum3 normal3 uv2 ek4 */
export class DortKurucu {
  private f: number[] = []; private d: number[] = [];
  get bos() { return this.d.length === 0; }
  get ucgen() { return this.d.length / 3; }
  ekle(k: THREE.Vector3[], n: THREE.Vector3, ek: [number, number, number, number], uv = [0, 0, 1, 0, 1, 1, 0, 1]) {
    const i = this.f.length / 12; k.forEach((p, j) => this.f.push(p.x, p.y, p.z, n.x, n.y, n.z, uv[j * 2], uv[j * 2 + 1], ...ek)); this.d.push(i, i + 1, i + 2, i, i + 2, i + 3);
  }
  bitir() {
    const g = new THREE.BufferGeometry(), b = new THREE.InterleavedBuffer(new Float32Array(this.f), 12);
    g.setAttribute('position', new THREE.InterleavedBufferAttribute(b, 3, 0)); g.setAttribute('normal', new THREE.InterleavedBufferAttribute(b, 3, 3)); g.setAttribute('uv', new THREE.InterleavedBufferAttribute(b, 2, 6)); g.setAttribute('aP', new THREE.InterleavedBufferAttribute(b, 4, 8));
    g.setIndex(this.d); g.computeBoundingSphere(); return g;
  }
}
