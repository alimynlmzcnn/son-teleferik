import * as THREE from 'three/webgpu';

export type Yan = 'L' | 'R';
export const YANLAR: readonly Yan[] = ['L', 'R'];
export const isaret = (t: Yan) => (t === 'L' ? -1 : 1);
type V3 = THREE.Vector3; type Q4 = THREE.Quaternion;
const V = () => new THREE.Vector3(), Q = () => new THREE.Quaternion();
const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1);
const m1 = new THREE.Matrix4(), m2 = new THREE.Matrix4(), a = V(), b = V(), c = V(), e = V(), f = V(), g = V(), h = V(), q1 = Q(), q2 = Q(), q3 = Q();
const kis = THREE.MathUtils.clamp;

/** (x, y) çiftinden dik taban kurar: X = x, Y = y'nin x'e dik bileşeni */
function taban(m: THREE.Matrix4, x: V3, y: V3) { a.copy(x).normalize(); b.copy(y).addScaledVector(a, -y.dot(a)); if (b.lengthSq() < 1e-8) b.set(a.y, a.z, a.x).addScaledVector(a, -(a.y * a.x + a.z * a.y + a.x * a.z)); b.normalize(); c.crossVectors(a, b); return m.makeBasis(a, b, c); }
/** (x0,y0) -> (x,y) çevirimi */
export function cevir(o: Q4, x0: V3, y0: V3, x: V3, y: V3): Q4 { taban(m1, x0, y0).transpose(); taban(m2, x, y); return o.setFromRotationMatrix(m2.multiply(m1)); }
export function eu(o: Q4, x: number, y: number, z: number): Q4 { return o.setFromAxisAngle(Y, y).multiply(q3.setFromAxisAngle(X, x)).multiply(q3.setFromAxisAngle(Z, z)); }

/**
 * Bütün kemiklerin duruş (bind) dönüşü birimdir; bu yüzden her kemiğin model uzayındaki dönüşü
 * doğrudan "bağlama pozundan farkı"dır. Çözücü model uzayında çalışır, sonda yerel dönüşlere çevirir.
 */
export class Iskelet {
  adlar: string[] = []; kemik: THREE.Bone[] = []; ana: number[] = []; i: Record<string, number> = {};
  /** bağlama konumu, anaya göre uzaklık */
  P0: V3[] = []; ofs: V3[] = [];
  /** çözülen model uzayı dönüşü ve konumu */
  D: Q4[] = []; P: V3[] = [];
  private onceki: Q4[] = []; private oncekiKok = V(); private kar = 0; private karSure = 0.35;
  S: number; private bk: Record<string, { u: V3; w: V3; pu: V3; L1: number; L2: number; f: V3; up: V3; n: V3; hw: V3; tb: V3 }> = {};
  private pe: Record<string, { i: number[]; eks: V3 }> = {};
  constructor(public kok: THREE.Object3D, ek: any) {
    this.S = ek.S; const d = (ad: string) => new THREE.Vector3().fromArray(ek[ad]);
    kok.updateMatrixWorld(true);
    kok.traverse((o: any) => { if (o.isBone) { const k = this.adlar.length; this.adlar.push(o.name); this.kemik.push(o); this.i[o.name] = k; this.ana.push(o.parent?.isBone ? this.i[o.parent.name] : -1); this.ofs.push(o.position.clone()); this.P0.push(this.ana[k] < 0 ? o.position.clone() : this.P0[this.ana[k]].clone().add(o.position)); this.D.push(Q()); this.P.push(this.P0[k].clone()); this.onceki.push(Q()); } });
    for (const t of YANLAR) {
      const kur = (ad: string, x: string, y: string, z: string) => { const A = this.p0(x), B_ = this.p0(y), C = this.p0(z), u = B_.clone().sub(A), w = C.clone().sub(B_), L1 = u.length(), L2 = w.length(); u.normalize(); w.normalize(); const pu = w.clone().addScaledVector(u, -w.dot(u)).negate().normalize(); this.bk[ad + t] = { u, w, pu, L1, L2, f: d('f' + t), up: d('q' + t).negate(), n: d('n' + t), hw: d('w' + t), tb: V() }; };
      kur('bacak', 'uyluk' + t, 'baldir' + t, 'ayak' + t); kur('kol', 'ustkol' + t, 'onkol' + t, 'el' + t);
      const w = d('w' + t), n = d('n' + t), bb = d('b_' + t);
      for (const p of 'ioykb') { const eks = p === 'b' ? new THREE.Vector3().crossVectors(this.p0('b3' + t).clone().sub(this.p0('b1' + t)).normalize(), n.clone().multiplyScalar(0.75).addScaledVector(bb, -0.65).normalize()).normalize() : new THREE.Vector3().crossVectors(w, n).normalize(); this.pe[p + t] = { i: [1, 2, 3].map((k) => this.i[p + k + t]), eks }; }
    }
  }
  p0(ad: string) { return this.P0[this.i[ad]]; }
  p(ad: string) { return this.P[this.i[ad]]; }
  d(ad: string) { return this.D[this.i[ad]]; }
  boy(ad: string) { const k = this.bk[ad]; return k.L1 + k.L2; }
  /** Ananın dönüşüyle konumu yeniler */
  yer(ad: string) { const k = this.i[ad], n = this.ana[k]; if (n >= 0) this.P[k].copy(this.ofs[k]).applyQuaternion(this.D[n]).add(this.P[n]); return this.P[k]; }
  don(ad: string, x: number, y: number, z: number) { eu(this.d(ad), x, y, z); return this.yer(ad); }
  ara(ad: string, x: string, y: string, t: number) { this.d(ad).copy(this.d(x)).slerp(this.d(y), t); this.yer(ad); }

  /** İki kemikli IK. hedef: bilek/ayak bileği (model uzayı), kutup: diz/dirseğin bakacağı yön */
  private uzuv(ad: 'bacak' | 'kol', t: Yan, ust: string, alt: string, uc: string, hedef: V3, kutup: V3) {
    const k = this.bk[ad + t], A = this.yer(ust + t); e.copy(hedef).sub(A); let L = e.length(); const enU = k.L1 + k.L2 - 0.004, enK = Math.abs(k.L1 - k.L2) + 0.06; L = L < 1e-5 ? 1e-5 : L; e.multiplyScalar(1 / L); L = kis(L, enK, enU);
    f.copy(kutup).addScaledVector(e, -kutup.dot(e)); if (f.lengthSq() < 1e-6) f.set(0, 0, -1).addScaledVector(e, e.z); f.normalize();
    const ca = kis((k.L1 * k.L1 + L * L - k.L2 * k.L2) / (2 * k.L1 * L), -1, 1), sa = Math.sqrt(1 - ca * ca);
    g.copy(e).multiplyScalar(ca * k.L1).addScaledVector(f, sa * k.L1); h.copy(e).multiplyScalar(L).sub(g); // üst ve alt kemik vektörleri
    cevir(this.d(ust + t), k.u, k.pu, g, f); cevir(this.d(alt + t), k.w, k.pu, h, f); this.yer(alt + t); this.yer(uc + t);
  }
  bacak(t: Yan, bilek: V3, kutup: V3, ayakOn: V3, ayakUst: V3, parmak = 0) {
    this.d('uyluk' + t).copy(this.d('kalca')); this.uzuv('bacak', t, 'uyluk', 'baldir', 'ayak', bilek, kutup); const k = this.bk['bacak' + t];
    cevir(this.d('ayak' + t), k.f, k.up, ayakOn, ayakUst); this.yer('ayak' + t); g.crossVectors(k.f, k.up).normalize(); this.d('parmak' + t).copy(this.d('ayak' + t)).multiply(q1.setFromAxisAngle(g, parmak)); this.yer('parmak' + t);
    this.ara('kalcaY' + t, 'kalca', 'uyluk' + t, 0.5); this.ara('dizY' + t, 'uyluk' + t, 'baldir' + t, 0.5);
  }
  kol(t: Yan, bilek: V3, kutup: V3, elOn: V3, avuc: V3, elKat = 1) {
    // Köprücük: kol yükseldikçe omuz da kalkar
    const gg = this.d('gogus'); this.d('kopru' + t).copy(gg); const O = this.yer('kopru' + t), k = this.bk['kol' + t]; e.copy(bilek).sub(O).applyQuaternion(q1.copy(gg).invert()); const s = isaret(t), yk = kis(e.y / 0.5 + 0.55, 0, 1.5), on = kis(-e.z / 0.5, -0.6, 1);
    this.d('kopru' + t).copy(gg).multiply(q1.setFromAxisAngle(Z, s * 0.30 * yk)).multiply(q2.setFromAxisAngle(Y, s * 0.20 * on));
    this.d('ustkol' + t).copy(this.d('kopru' + t)); this.uzuv('kol', t, 'ustkol', 'onkol', 'el', bilek, kutup);
    cevir(q1, k.hw, k.n, elOn, avuc); const E = this.d('el' + t).copy(this.d('onkol' + t)).slerp(q1, elKat); this.yer('el' + t);
    // Ön kol burulması: elin dönüşünün ön kol eksenindeki payı
    q1.copy(this.d('onkol' + t)).invert().multiply(E); const pr = q1.x * k.w.x + q1.y * k.w.y + q1.z * k.w.z; q2.set(k.w.x * pr, k.w.y * pr, k.w.z * pr, q1.w); if (q2.lengthSq() < 1e-6) q2.identity(); else q2.normalize(); if (q2.w < 0) q2.set(-q2.x, -q2.y, -q2.z, -q2.w);
    this.d('onkolB' + t).copy(this.d('onkol' + t)).multiply(q3.identity().slerp(q2, 0.6)); this.yer('onkolB' + t);
    this.kolYardimci(t);
  }
  kolYardimci(t: Yan) { this.d('ustkolB' + t).copy(this.d('ustkol' + t)); this.yer('ustkolB' + t); this.ara('omuzY' + t, 'kopru' + t, 'ustkol' + t, 0.5); this.ara('dirsekY' + t, 'ustkol' + t, 'onkol' + t, 0.5); }
  /** 0 açık .. 1 yumruk; ayri: parmakların birbirinden farkı */
  parmaklar(t: Yan, kap: number, ayri = 0.12, bas = kap) {
    const E = this.d('el' + t); let s = 0;
    for (const p of ['i', 'o', 'y', 'k']) { const k = this.pe[p + t]; let ac = -0.08; const kk = kis(kap + (s - 1.5) * ayri * 0.5, 0, 1.05), A = [1.18, 1.45, 0.95]; for (let j = 0; j < 3; j++) { ac += kk * A[j]; this.D[k.i[j]].copy(E).multiply(q1.setFromAxisAngle(k.eks, ac)); this.yerI(k.i[j]); } s++; }
    const k = this.pe['b' + t]; let ac = 0; const A = [0.35, 0.55, 0.7]; for (let j = 0; j < 3; j++) { ac += bas * A[j]; this.D[k.i[j]].copy(E).multiply(q1.setFromAxisAngle(k.eks, ac)); this.yerI(k.i[j]); }
  }
  private yerI(k: number) { const n = this.ana[k]; this.P[k].copy(this.ofs[k]).applyQuaternion(this.D[n]).add(this.P[n]); }
  /** Yeni poza yumuşak geçiş başlatır */
  gecis(sure: number) { this.karSure = sure; this.kar = sure > 0 ? 1 : 0; for (let k = 0; k < this.D.length; k++) this.onceki[k].copy(this.son[k] ?? this.D[k]); this.oncekiKok.copy(this.sonKok); }
  private son: Q4[] = []; private sonKok = V();
  /** Çözülen pozu kemiklere yazar */
  uygula(dt = 0) {
    if (this.kar > 0) { this.kar = Math.max(0, this.kar - dt / this.karSure); const w = this.kar * this.kar * (3 - 2 * this.kar); if (w > 0) { for (let k = 0; k < this.D.length; k++) this.D[k].slerp(this.onceki[k], w); this.P[0].lerp(this.oncekiKok, w); for (let k = 1; k < this.D.length; k++) this.yerI(k); } }
    for (let k = 0; k < this.D.length; k++) {
      const n = this.ana[k], B_ = this.kemik[k]; if (n < 0) { B_.position.copy(this.P[k]); B_.quaternion.copy(this.D[k]); } else B_.quaternion.copy(q1.copy(this.D[n]).invert()).multiply(this.D[k]);
      (this.son[k] ??= Q()).copy(this.D[k]);
    }
    this.sonKok.copy(this.P[0]);
  }
}

/** Sönümlü yay: kemik ucunu bir vektör kadar kaydırıp dönüşe çevirir. Model uzayında çalışır. */
export class YayKemik {
  o = V(); v = V(); uc: V3; k: number;
  constructor(private s: Iskelet, public ad: string, uc: [number, number, number], private sert: number, private son: number, private enc: number, private ruzgar: number) { this.uc = new THREE.Vector3(...uc).multiplyScalar(s.S); this.k = s.i[ad]; }
  sifirla() { this.o.set(0, 0, 0); this.v.set(0, 0, 0); }
  /** ivme: model uzayında sanki-kuvvet (yerçekimi + eylemsizlik), hava: rüzgâr kuvveti; ek: duruşa eklenen kayma */
  guncelle(dt: number, ivme: V3, hava: V3, ek?: V3, taban?: Q4) {
    const n = Math.max(1, Math.ceil(dt / 0.009)), h_ = dt / n;
    for (let i = 0; i < n; i++) { this.v.addScaledVector(this.o, -this.sert * h_).addScaledVector(ivme, h_).addScaledVector(hava, this.ruzgar * h_).multiplyScalar(Math.exp(-this.son * h_)); this.o.addScaledVector(this.v, h_); }
    const L = this.o.length(), m = this.enc * this.s.S; if (L > m) { this.o.multiplyScalar(m / L); this.v.multiplyScalar(0.6); }
    const an = taban ?? this.s.D[this.s.ana[this.k]]; a.copy(this.uc).applyQuaternion(an); b.copy(a).add(this.o); if (ek) b.add(c.copy(ek).applyQuaternion(an)); a.normalize(); b.normalize();
    this.s.D[this.k].setFromUnitVectors(a, b).multiply(an); this.s.yer(this.ad);
  }
}
