import * as THREE from 'three/webgpu';
import { isaret, YANLAR, type Iskelet } from './iskelet';
import { vurus, type Canli } from './canli';
import { ayakYolu, kosu, type Ayak, type Yuruyus } from './yuruyus';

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
const HH = new THREE.Vector3(), HO = new THREE.Vector3(), HN = new THREE.Vector3(), HK = new THREE.Vector3();
export interface AyaktaAyar { tur: AyaktaTur; t: number; x?: number; z?: number; yas?: number; zemin?: (x: number, z: number) => number; ipte?: boolean; /** Gerçek yer değiştirme: varsa ayakta, yürü ve koş pozları adımı buradan alır */ yol?: Yuruyus; /** Bakış ve konuşma */ canli?: Canli }
const AY: Ayak = { ileri: 0, yuk: 0, egim: 0, parmak: 0 }, TAU = Math.PI * 2;

/** Ayakta duran, yürüyen ve jest yapan bütün pozlar. Ölçüler 1,76 m boy içindir, S ile ölçeklenir. */
export function ayaktaPoz(s: Iskelet, a: AyaktaAyar) {
  const S = s.S, t = a.t, yas = a.yas ?? 0, x0 = a.x ?? 0, z0 = a.z ?? 0, tur = a.tur, zemin = a.zemin ?? (() => 0);
  const Y = a.yol && (tur === 'ayakta' || tur === 'yuru' || tur === 'kos') ? a.yol : null, hz = Y ? Y.hiz : 0, W = yum(0.05, 0.9, hz), R = kosu(hz), fz0 = Y ? Y.faz : 0; // W: yürüyüş payı, R: koşu payı
  const nef = can(t, tur === 'yorgun' ? 4.2 : 1.5), sal = can(t, 0.55, 2), C = tur === 'kizakTut' || tur === 'telefon' ? null : a.canli ?? null, soz = C ? C.soz * (tur === 'yorgun' ? 0.4 : 1) : 0, bp = C ? C.pay * (tur === 'yorgun' ? 0.75 : 1) : 0;
  let eg = 0.02 + yas * -0.05, cok = 0.012, kx = 0, ky = 0;
  if (W) { eg += -0.05 * W - 0.15 * R - kis((Y as Yuruyus).ivme * 0.035, -0.09, 0.12); cok += 0.016 * W + 0.055 * R + 0.015 * W * (1 - R) * Math.cos(2 * TAU * (fz0 - 0.06)) + 0.036 * R * Math.cos(2 * TAU * (fz0 - 0.18)); }
  if (tur === 'yorgun') { eg = -0.62; cok = 0.12; } if (tur === 'kizakTut') { eg = -0.92; cok = 0.27; }
  /* sevinme: iki kol havada zıplama ile tek yumruk sallama arasında gidip gelir */ const cos0 = tur === 'sevin' ? yum(-0.35, 0.35, Math.sin(t * 2.1 - 5.2)) : 0, zip = tur === 'sevin' ? Math.max(0, Math.sin(t * 7.4)) * (0.05 + 0.11 * cos0) : 0; if (tur === 'sevin') { cok = 0.03 + Math.max(0, -Math.sin(t * 7.4)) * (0.05 + 0.06 * cos0); eg = 0.06; }
  if (tur !== 'kizakTut') { kx = sal * 0.03 * (1 - W); ky = sal * 0.045 * (1 - W); }
  // Ağırlık basan bacağa kayar; kalça öndeki bacakla, omuzlar karşı bacakla döner; boştaki yanda kalça hafif düşer
  const bas0 = Math.cos(TAU * (fz0 - 0.31)); kx -= 0.026 * W * (1 - 0.55 * R) * bas0;
  const zy = zemin(x0 * S, z0 * S) / S, P0 = s.P[0];
  P0.set(x0 + kx, 0.955 - cok + zip + zy, z0 + (tur === 'yorgun' ? 0.13 : tur === 'kizakTut' ? 0.20 : 0)).multiplyScalar(S);
  const dn = ky - W * ara(0.1, 0.17, R) * Math.cos(TAU * fz0), om0 = -ky * 0.9 + W * ara(0.12, 0.24, R) * Math.cos(TAU * (fz0 - 0.03)), dus = -0.05 * W * (1 - 0.4 * R) * bas0;
  s.don('kalca', eg * 0.55, dn, -kx * 1.2 * (1 - W) + dus); s.don('bel', eg * 0.8, ara(dn, om0, 0.35), kx * 0.6 * (1 - W) + dus * 0.35); s.don('sirt', eg + yas * -0.06, ara(dn, om0, 0.7), kx * 1.2 * (1 - W) - dus * 0.25); s.don('gogus', eg * 1.12 - 0.02 - yas * 0.06 + nef * 0.012, om0, kx * (1 - W) - dus * 0.4);
  let by = can(t, 0.37, 4) * 0.16, bx = 0.02 + can(t, 0.5, 1) * 0.03; by *= 1 - 0.6 * W; bx += 0.02 * Math.cos(2 * TAU * (fz0 - 0.1)) * W; if (tur === 'telefon') { bx = -0.42; by = 0.12; } if (tur === 'yorgun') bx = -0.38 + nef * 0.04; if (tur === 'kizakTut') bx = -0.05; if (tur === 'sevin') bx = 0.16; if (tur === 'elSalla') bx = 0.05;
  let bz = can(t, 0.41, 7) * 0.03;
  if (C && bp > 0.001) { // göğüs payın bir kısmını alır; baş hedefte kalır, ara sıra küçük kaçamak bakış
    by = ara(by, C.yan + can(t, 0.8, 5) * 0.05, bp); bx = ara(bx, C.dik + 0.02, bp); s.don('gogus', eg * 1.12 - 0.02 - yas * 0.06 + nef * 0.012, om0 + C.yan * 0.22 * bp * (1 - 0.6 * W), kx * (1 - W) - dus * 0.4);
  }
  if (soz) { bx += soz * (Math.sin(t * 5.1) * 0.035 + Math.sin(t * 8.3 + 1) * 0.022 - 0.01); by += soz * Math.sin(t * 1.9 + 0.5) * 0.06; bz += soz * Math.sin(t * 1.3 + 2) * 0.07; }
  s.don('boyun', ara(eg, bx, 0.5), by * 0.45, bz * 0.4); s.don('bas', bx, by, bz);
  for (const y of YANLAR) {
    const g = isaret(y), fz = fz0 + (y === 'L' ? 0 : 0.5); let ax = 0.105, az = -0.02 + (y === 'L' ? -0.05 : 0.05), ay = 0, eg2 = 0, dis = 0.16, par = 0;
    if (Y && W) { const q = ayakYolu(fz, hz, AY); ax = ara(ax, 0.085 - 0.02 * R, W); az *= 1 - W; ax += g * Y.dx * q.ileri; az += Y.dz * q.ileri; ay = q.yuk; eg2 = q.egim; par = q.parmak; dis = ara(dis, 0.08, W); }
    if (tur === 'yorgun') { ax = 0.17; az = -0.02; } if (tur === 'kizakTut') { ax = 0.12; az = y === 'L' ? 0.02 : 0.42; if (y === 'R') { eg2 = -0.5; ay = 0.05; par = 0.4; } } if (tur === 'sevin') { ax = 0.14; ay = zip * 0.9; eg2 = -zip * 3; }
    const gy = zemin((x0 + g * ax) * S, (z0 + az) * S) / S; h.set(x0 + g * ax, 0.0885 + gy + ay, z0 + az).multiplyScalar(S); o.set(g * dis, Math.sin(eg2), -Math.cos(eg2)).normalize(); u.set(0, Math.cos(eg2), Math.sin(eg2)); k.set(g * (tur === 'yorgun' || tur === 'kizakTut' ? 0.32 : 0.14), 0.15, -1); s.bacak(y, h, k, o, u, par);
    // Kollar: omuzdan doğal sarkış, jestler ayrı
    const om = t0.copy(s.p0('kopru' + y)).set(0, 0, 0).copy(s.p0('ustkol' + y)).sub(s.p0('gogus')).applyQuaternion(s.d('gogus')).add(s.p('gogus')); let kap = 0.34, elk = 0.55;
    h.set(om.x / S + g * 0.10, om.y / S - 0.50, om.z / S - 0.075 + can(t, 0.9, g * 2) * 0.008); k.set(g * 0.5, -0.2, 1); o.set(g * 0.02, -1, -0.22); n.set(-g, 0, -0.18);
    if (Y && W) { // karşı kol önde; önde dirsek bükülür, arkada açılır. Koşuda dirsek hep bükük
      const w = -Math.cos(TAU * (fz - 0.05)) * W, on = Math.max(0, w), ge = Math.max(0, -w);
      if (R > 0.5 && y === 'R' && a.ipte) { h.set(om.x / S + 0.10, om.y / S - 0.38 + w * 0.02, om.z / S + 0.30); o.set(0, -0.5, 0.8); kap = 0.95; k.set(g * 0.35, -0.7, 1); }
      else { h.x += g * (-0.02 * W - on * ara(0.05, 0.16, R)); h.y += on * ara(0.07, 0.2, R) + ge * 0.035 + R * 0.24 - 0.045 * W * (1 - R); h.z -= w * ara(0.2, 0.24, R) + R * 0.1 - 0.07 * W * (1 - R); o.set(-g * 0.12 * on, ara(-1, 0.35, R) + on * 0.35, -0.22 - on * 0.5 - R * 0.8); k.set(g * 0.4, ara(-0.2, -0.7, R), 1); kap = ara(0.34, 0.72, R); }
    }
    if (tur === 'yorgun') { h.set(x0 + g * 0.185, 0.575 + zy, z0 - 0.105); k.set(g * 1, 0.1, 0.5); o.set(-g * 0.15, -0.75, -0.7); n.set(0, -0.7, 0.75); kap = 0.35; elk = 1; }
    if (tur === 'kizakTut') { h.set(x0 + g * 0.17, 0.325 + zy, z0 - 0.235); k.set(g * 1, 0.25, 0.35); o.set(-g * 0.05, -0.55, -0.85); n.set(0, -0.85, 0.5); kap = 0.75; elk = 1; }
    if (tur === 'telefon') { if (y === 'R') { h.set(om.x / S - 0.10, om.y / S - 0.17, om.z / S - 0.30); o.set(-0.45, 0.55, -0.6); n.set(-0.35, 0.45, 0.8); k.set(0.6, -1, 0.2); kap = 0.52; elk = 1; } else { h.set(om.x / S + 0.10, om.y / S - 0.27, om.z / S - 0.25); o.set(0.8, 0.12, -0.4); n.set(0.1, 0.4, 0.9); k.set(-0.6, -1, 0.3); kap = 0.4; elk = 1; } }
    if (tur === 'elSalla' && y === 'R') { const w = Math.sin(t * 8.5); h.set(om.x / S + 0.17 + w * 0.035, om.y / S + 0.30, om.z / S - 0.16); o.set(w * 0.42, 1, -0.1); n.set(0, 0.05, -1); k.set(1, -0.7, 0.2); kap = 0.04; elk = 1; }
    if (tur === 'sevin') { const w = Math.sin(t * 7.4 + g); h.set(om.x / S + g * 0.20, om.y / S + 0.44 + w * 0.02, om.z / S - 0.10); o.set(g * 0.12, 1, -0.05); n.set(-g * 0.4, 0, -1); k.set(g, -0.1, -0.35); kap = 0.95; elk = 1;
      const T = 1 - cos0, y0 = y === 'R' ? Math.max(0, Math.sin(t * 7.4)) : 0; // yumruk: sağ kol göğüsten yukarı vurur, sol kol belde
      if (y === 'R') { h.lerp(HH.set(om.x / S + 0.13, om.y / S - 0.1 + 0.3 * y0, om.z / S - 0.24 + 0.06 * y0), T); o.lerp(HO.set(-0.1, 1, -0.25), T); n.lerp(HN.set(-0.7, 0, 0.7), T); k.lerp(HK.set(0.7, -1, 0.1), T); }
      else { h.lerp(HH.set(om.x / S - 0.12, om.y / S - 0.44, om.z / S - 0.04), T); o.lerp(HO.set(0.3, -0.9, -0.3), T); n.lerp(HN.set(1, 0, -0.1), T); k.lerp(HK.set(-1, 0, 0.6), T); } }
    if (yas && (tur === 'ayakta' || tur === 'yuru')) { h.set(x0 + g * 0.07 + kx, om.y / S - 0.44, om.z / S + 0.215); o.set(-g * 0.9, -0.4, 0.1); n.set(0, 0.1, 1); k.set(g, -0.1, 0.5); kap = 0.3; elk = 1; } // eller arkada
    if (soz > 0.001 && (tur === 'ayakta' || tur === 'yuru')) { // anlatan el: göğüs önünde açık avuç, sözle vurur; öbür el daha az
      const J = yum(0, 0.8, soz) * (y === 'R' ? 0.55 + 0.45 * vurus(t, 0) : (yas ? 0 : 0.5) * vurus(t, 2.6)), w = vurus(t * 1.7, g * 1.9);
      h.lerp(HH.set(om.x / S + g * (0.02 + 0.05 * w), om.y / S - 0.33 + 0.07 * w, om.z / S - 0.27 - 0.04 * w), J); o.lerp(HO.set(-g * 0.35, 0.3 + 0.25 * w, -0.85), J); n.lerp(HN.set(-g * 0.55, 0.8, 0.2), J); k.lerp(HK.set(g * 0.6, -1, 0.35), J); kap = ara(kap, 0.16, J); elk = Math.max(elk, J);
    }
    s.kol(y, h.multiplyScalar(S), k, o, n, elk); s.parmaklar(y, kap, 0.18);
  }
}
/** Bir basamağa ya da banka oturma. y: oturma yüksekliği (m) */
export function oturPoz(s: Iskelet, a: { t: number; tur: 'otur' | 'uyu' | 'telefon' | 'elSalla'; y: number; canli?: Canli }) {
  const S = s.S, t = a.t, uy = a.tur === 'uyu', nef = can(t, uy ? 1.0 : 1.5), Y = a.y, C = uy || a.tur === 'telefon' ? null : a.canli ?? null, soz = C ? C.soz : 0;
  const eg = uy ? 0.02 : a.tur === 'telefon' ? -0.16 : -0.06 + can(t, 0.4) * 0.02, yn = uy ? 0.16 : can(t, 0.33, 2) * 0.03; s.P[0].set(0, Y + 0.142 * S, 0.02);
  s.don('kalca', 0.14, 0, 0); s.don('bel', eg + 0.06, 0, yn * 0.4); s.don('sirt', eg - 0.04, 0, yn * 0.8); s.don('gogus', eg - 0.12 + nef * 0.014, C ? C.yan * 0.2 * C.pay : 0, yn); let by = uy ? 0.1 : a.tur === 'telefon' ? 0.1 : can(t, 0.29, 3) * 0.35, bx = uy ? -0.68 + nef * 0.02 : a.tur === 'telefon' ? -0.48 : 0.03 + can(t, 0.45) * 0.05;
  if (C) { by = ara(by, C.yan, C.pay) + soz * Math.sin(t * 1.9 + 0.5) * 0.06; bx = ara(bx, C.dik + 0.02, C.pay) + soz * (Math.sin(t * 5.1) * 0.035 + Math.sin(t * 8.3 + 1) * 0.022); }
  s.don('boyun', ara(eg - 0.1, bx, 0.5), by * 0.4, yn * 1.2); s.don('bas', bx, by, uy ? 0.38 : yn);
  for (const y of YANLAR) {
    const g = isaret(y); h.set(g * 0.115 * S, 0.0885 * S, (-0.43 + (y === 'L' ? 0.05 : -0.03)) * S + can(t, 0.6, g) * 0.004); k.set(g * 0.15, 1, -0.5); o.set(g * 0.18, 0, -1); u.set(0, 1, 0); s.bacak(y, h, k, o, u);
    const Q = s.d('gogus'), G = s.p('gogus'); t0.copy(s.p0('ustkol' + y)).sub(s.p0('gogus')).applyQuaternion(Q).add(G); let kap = 0.3;
    h.set(g * 0.115 * S, s.p('kalca').y + 0.125 * S, -0.235 * S); o.set(-g * 0.35, -0.12, -1); n.set(-g * 0.1, -1, 0.05); k.set(g, -0.5, 0.4);
    if (uy) { h.set(-g * 0.055 * S, t0.y - 0.27 * S + (y === 'L' ? 0.045 : 0) * S, t0.z - (0.185 + (y === 'L' ? 0.035 : 0)) * S); o.set(-g, 0.18, 0.25); n.set(0, 0.0, 1); k.set(g, -0.9, 0.2); kap = 0.4; }
    if (a.tur === 'telefon') { h.set(t0.x - g * 0.105 * S, t0.y - 0.20 * S, t0.z - 0.29 * S); o.set(-g * 0.45, 0.45, -0.7); n.set(-g * 0.3, 0.5, 0.75); k.set(g * 0.7, -1, 0.1); kap = 0.5; }
    if (a.tur === 'elSalla' && y === 'R') { const w = Math.sin(t * 8.5); h.set(t0.x + (0.17 + w * 0.035) * S, t0.y + 0.29 * S, t0.z - 0.17 * S); o.set(w * 0.42, 1, -0.1); n.set(0, 0.05, -1); k.set(1, -0.7, 0.2); kap = 0.04; }
    if (soz > 0.001 && a.tur === 'otur' && y === 'R') { const w = vurus(t * 1.7, 1.9), J = yum(0, 0.8, soz) * (0.55 + 0.45 * vurus(t, 0)); h.lerp(HH.set(t0.x + (0.03 + 0.05 * w) * S, t0.y - (0.3 - 0.06 * w) * S, t0.z - 0.28 * S), J); o.lerp(HO.set(-0.3, 0.3 + 0.2 * w, -0.85), J); n.lerp(HN.set(-0.5, 0.8, 0.2), J); k.lerp(HK.set(0.6, -1, 0.35), J); kap = ara(kap, 0.16, J); }
    s.kol(y, h, k, o, n, 1); s.parmaklar(y, kap, 0.2);
  }
}
