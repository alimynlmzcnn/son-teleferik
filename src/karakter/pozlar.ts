import * as THREE from 'three/webgpu';
import { isaret, YANLAR, type Iskelet } from './iskelet';

const kis = THREE.MathUtils.clamp, ara = THREE.MathUtils.lerp;
export const yum = (a: number, b: number, x: number) => { const t = kis((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const h = new THREE.Vector3(), k = new THREE.Vector3(), o = new THREE.Vector3(), u = new THREE.Vector3(), n = new THREE.Vector3(), t0 = new THREE.Vector3();
/** Düşük frekanslı, tekrarsız canlılık gürültüsü */
export const can = (t: number, f: number, t2 = 0) => Math.sin(t * f + t2) * 0.6 + Math.sin(t * f * 1.73 + t2 * 2.1 + 1.3) * 0.4;

/** Sönümlü yay: v'ye dürtü verilir, x sıfırdan yumuşakça kalkıp geri döner */
export class Yayli {
  x = 0; v = 0;
  constructor(private sert: number, private son: number) {}
  sifirla() { this.x = this.v = 0; }
  adim(dt: number) { const n = Math.max(1, Math.ceil(dt / 0.01)), q = dt / n; for (let i = 0; i < n; i++) { this.v += (-this.sert * this.x - this.son * this.v) * q; this.x += this.v * q; } this.x = kis(this.x, -0.4, 1.3); }
}

export type AyaktaTur = 'ayakta' | 'yuru' | 'kos' | 'telefon' | 'elSalla' | 'sevin' | 'yorgun' | 'kizakTut';
export interface AyaktaAyar { tur: AyaktaTur; t: number; x?: number; z?: number; yas?: number; zemin?: (x: number, z: number) => number; ipte?: boolean }

/** Ayakta duran, yürüyen ve jest yapan bütün pozlar. Ölçüler 1,76 m boy içindir, S ile ölçeklenir. */
export function ayaktaPoz(s: Iskelet, a: AyaktaAyar) {
  const S = s.S, t = a.t, yas = a.yas ?? 0, x0 = a.x ?? 0, z0 = a.z ?? 0, tur = a.tur, zemin = a.zemin ?? (() => 0);
  const adim = tur === 'yuru' ? 1 : tur === 'kos' ? 2 : 0, f = t * (adim === 2 ? 2.75 : 0.98) * Math.PI * 2, nef = can(t, tur === 'yorgun' ? 4.2 : 1.5), sal = can(t, 0.55, 2);
  let eg = 0.02 + yas * -0.05, cok = 0.012, kx = 0, ky = 0;
  if (adim === 1) { eg = -0.06; cok = 0.02 - 0.014 * Math.cos(2 * f); } if (adim === 2) { eg = -0.30; cok = 0.055 + 0.032 * Math.cos(2 * f + 0.6); }
  if (tur === 'yorgun') { eg = -0.62; cok = 0.12; } if (tur === 'kizakTut') { eg = -0.92; cok = 0.27; }
  const zip = tur === 'sevin' ? Math.max(0, Math.sin(t * 7.4)) * 0.16 : 0; if (tur === 'sevin') { cok = 0.03 + Math.max(0, -Math.sin(t * 7.4)) * 0.11; eg = 0.06; }
  if (!adim && tur !== 'kizakTut') { kx = sal * 0.018; ky = sal * 0.03; }
  const zy = zemin(x0 * S, z0 * S) / S, P0 = s.P[0];
  P0.set(x0 + kx, 0.955 - cok + zip + zy, z0 + (tur === 'yorgun' ? 0.13 : tur === 'kizakTut' ? 0.20 : 0)).multiplyScalar(S);
  const dn = adim ? Math.sin(f) * (adim === 2 ? 0.16 : 0.09) : ky; // kalça-omuz karşı dönüşü
  s.don('kalca', eg * 0.55, dn, -kx * 1.2 + (adim ? Math.cos(f) * 0.03 : 0)); s.don('bel', eg * 0.8, dn * 0.4, kx * 0.6); s.don('sirt', eg + yas * -0.06, -dn * 0.4, kx * 1.2); s.don('gogus', eg * 1.12 - 0.02 - yas * 0.06 + nef * 0.012, -dn * 0.9, kx);
  let by = can(t, 0.37, 4) * 0.16, bx = 0.02 + can(t, 0.5, 1) * 0.03; if (adim) by *= 0.3; if (tur === 'telefon') { bx = -0.42; by = 0.12; } if (tur === 'yorgun') bx = -0.38 + nef * 0.04; if (tur === 'kizakTut') bx = -0.05; if (tur === 'sevin') bx = 0.16; if (tur === 'elSalla') bx = 0.05;
  s.don('boyun', ara(eg, bx, 0.5), by * 0.45, 0); s.don('bas', bx, by, can(t, 0.41, 7) * 0.03);
  for (const y of YANLAR) {
    const g = isaret(y), fz = f + (y === 'L' ? 0 : Math.PI); let ax = 0.105, az = -0.02 + (y === 'L' ? -0.05 : 0.05), ay = 0, eg2 = 0, dis = 0.16, par = 0;
    if (adim) { const c = Math.cos(fz), sn = Math.sin(fz), al = adim === 2 ? 0.40 : 0.27, kalk = adim === 2 ? 0.26 : 0.10; ax = adim === 2 ? 0.055 : 0.075; az = -sn * al + (adim === 2 ? 0.03 : 0); ay = Math.max(0, c) * kalk + (adim === 2 && c < 0 ? 0 : 0); eg2 = c > 0 ? -0.75 * Math.max(0, -sn) * (adim === 2 ? 1.2 : 0.8) + 0.25 * Math.max(0, sn) : -0.55 * yum(0.55, 1, -sn); if (c <= 0 && sn < -0.55) { ay += 0.05 * yum(0.55, 1, -sn); par = 0.45 * yum(0.55, 1, -sn); } dis = 0.05; }
    if (tur === 'yorgun') { ax = 0.17; az = -0.02; } if (tur === 'kizakTut') { ax = 0.12; az = y === 'L' ? 0.02 : 0.42; if (y === 'R') { eg2 = -0.5; ay = 0.05; par = 0.4; } } if (tur === 'sevin') { ax = 0.14; ay = zip * 0.9; eg2 = -zip * 3; }
    const gy = zemin((x0 + g * ax) * S, (z0 + az) * S) / S; h.set(x0 + g * ax, 0.0885 + gy + ay, z0 + az).multiplyScalar(S); o.set(g * dis, Math.sin(eg2), -Math.cos(eg2)).normalize(); u.set(0, Math.cos(eg2), Math.sin(eg2)); k.set(g * (tur === 'yorgun' || tur === 'kizakTut' ? 0.32 : 0.14), 0.15, -1); s.bacak(y, h, k, o, u, par);
    // Kollar: omuzdan doğal sarkış, jestler ayrı
    const om = t0.copy(s.p0('kopru' + y)).set(0, 0, 0).copy(s.p0('ustkol' + y)).sub(s.p0('gogus')).applyQuaternion(s.d('gogus')).add(s.p('gogus')); let kap = 0.34, elk = 0.55;
    h.set(om.x / S + g * 0.10, om.y / S - 0.50, om.z / S - 0.075 + can(t, 0.9, g * 2) * 0.008); k.set(g * 0.5, -0.2, 1); o.set(g * 0.02, -1, -0.22); n.set(-g, 0, -0.18);
    if (adim) { const w = Math.sin(fz) * (adim === 2 ? 0.30 : 0.17); if (adim === 2) { if (y === 'R' && a.ipte) { h.set(om.x / S + 0.10, om.y / S - 0.38, om.z / S + 0.30); o.set(0, -0.5, 0.8); kap = 0.95; } else { h.set(om.x / S + g * (0.03 - Math.max(0, w) * 0.35), om.y / S - 0.24 + Math.max(0, w) * 0.42, om.z / S - 0.16 - w); o.set(-g * 0.2, 0.45, -1); kap = 0.75; n.set(-g, -0.1, 0); } k.set(g * 0.35, -0.7, 1); } else { h.z -= w; h.y += Math.abs(w) * 0.12; o.z -= w; } }
    if (tur === 'yorgun') { h.set(x0 + g * 0.185, 0.575 + zy, z0 - 0.105); k.set(g * 1, 0.1, 0.5); o.set(-g * 0.15, -0.75, -0.7); n.set(0, -0.7, 0.75); kap = 0.35; elk = 1; }
    if (tur === 'kizakTut') { h.set(x0 + g * 0.17, 0.325 + zy, z0 - 0.235); k.set(g * 1, 0.25, 0.35); o.set(-g * 0.05, -0.55, -0.85); n.set(0, -0.85, 0.5); kap = 0.75; elk = 1; }
    if (tur === 'telefon') { if (y === 'R') { h.set(om.x / S - 0.10, om.y / S - 0.17, om.z / S - 0.30); o.set(-0.45, 0.55, -0.6); n.set(-0.35, 0.45, 0.8); k.set(0.6, -1, 0.2); kap = 0.52; elk = 1; } else { h.set(om.x / S + 0.10, om.y / S - 0.27, om.z / S - 0.25); o.set(0.8, 0.12, -0.4); n.set(0.1, 0.4, 0.9); k.set(-0.6, -1, 0.3); kap = 0.4; elk = 1; } }
    if (tur === 'elSalla' && y === 'R') { const w = Math.sin(t * 8.5); h.set(om.x / S + 0.17 + w * 0.035, om.y / S + 0.30, om.z / S - 0.16); o.set(w * 0.42, 1, -0.1); n.set(0, 0.05, -1); k.set(1, -0.7, 0.2); kap = 0.04; elk = 1; }
    if (tur === 'sevin') { const w = Math.sin(t * 7.4 + g); h.set(om.x / S + g * 0.20, om.y / S + 0.44 + w * 0.02, om.z / S - 0.10); o.set(g * 0.12, 1, -0.05); n.set(-g * 0.4, 0, -1); k.set(g, -0.1, -0.35); kap = 0.95; elk = 1; }
    if (yas && tur === 'ayakta') { h.set(x0 + g * 0.07 + kx, om.y / S - 0.44, om.z / S + 0.215); o.set(-g * 0.9, -0.4, 0.1); n.set(0, 0.1, 1); k.set(g, -0.1, 0.5); kap = 0.3; elk = 1; } // eller arkada
    s.kol(y, h.multiplyScalar(S), k, o, n, elk); s.parmaklar(y, kap, 0.18);
  }
}
/** Bir basamağa ya da banka oturma. y: oturma yüksekliği (m) */
export function oturPoz(s: Iskelet, a: { t: number; tur: 'otur' | 'uyu' | 'telefon' | 'elSalla'; y: number }) {
  const S = s.S, t = a.t, uy = a.tur === 'uyu', nef = can(t, uy ? 1.0 : 1.5), Y = a.y;
  const eg = uy ? 0.02 : a.tur === 'telefon' ? -0.16 : -0.06 + can(t, 0.4) * 0.02, yn = uy ? 0.16 : can(t, 0.33, 2) * 0.03; s.P[0].set(0, Y + 0.142 * S, 0.02);
  s.don('kalca', 0.14, 0, 0); s.don('bel', eg + 0.06, 0, yn * 0.4); s.don('sirt', eg - 0.04, 0, yn * 0.8); s.don('gogus', eg - 0.12 + nef * 0.014, 0, yn); const by = uy ? 0.1 : a.tur === 'telefon' ? 0.1 : can(t, 0.29, 3) * 0.35, bx = uy ? -0.68 + nef * 0.02 : a.tur === 'telefon' ? -0.48 : 0.03 + can(t, 0.45) * 0.05;
  s.don('boyun', ara(eg - 0.1, bx, 0.5), by * 0.4, yn * 1.2); s.don('bas', bx, by, uy ? 0.38 : yn);
  for (const y of YANLAR) {
    const g = isaret(y); h.set(g * 0.115 * S, 0.0885 * S, (-0.43 + (y === 'L' ? 0.05 : -0.03)) * S + can(t, 0.6, g) * 0.004); k.set(g * 0.15, 1, -0.5); o.set(g * 0.18, 0, -1); u.set(0, 1, 0); s.bacak(y, h, k, o, u);
    const Q = s.d('gogus'), G = s.p('gogus'); t0.copy(s.p0('ustkol' + y)).sub(s.p0('gogus')).applyQuaternion(Q).add(G); let kap = 0.3;
    h.set(g * 0.115 * S, s.p('kalca').y + 0.125 * S, -0.235 * S); o.set(-g * 0.35, -0.12, -1); n.set(-g * 0.1, -1, 0.05); k.set(g, -0.5, 0.4);
    if (uy) { h.set(-g * 0.055 * S, t0.y - 0.27 * S + (y === 'L' ? 0.045 : 0) * S, t0.z - (0.185 + (y === 'L' ? 0.035 : 0)) * S); o.set(-g, 0.18, 0.25); n.set(0, 0.0, 1); k.set(g, -0.9, 0.2); kap = 0.4; }
    if (a.tur === 'telefon') { h.set(t0.x - g * 0.105 * S, t0.y - 0.20 * S, t0.z - 0.29 * S); o.set(-g * 0.45, 0.45, -0.7); n.set(-g * 0.3, 0.5, 0.75); k.set(g * 0.7, -1, 0.1); kap = 0.5; }
    if (a.tur === 'elSalla' && y === 'R') { const w = Math.sin(t * 8.5); h.set(t0.x + (0.17 + w * 0.035) * S, t0.y + 0.29 * S, t0.z - 0.17 * S); o.set(w * 0.42, 1, -0.1); n.set(0, 0.05, -1); k.set(1, -0.7, 0.2); kap = 0.04; }
    s.kol(y, h, k, o, n, 1); s.parmaklar(y, kap, 0.2);
  }
}
