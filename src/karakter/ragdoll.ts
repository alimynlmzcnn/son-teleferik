import RAPIER from '@dimforge/rapier3d-compat';
import * as THREE from 'three/webgpu';
import type { Engel, KizakDurum } from '../contracts/types';
import { yukseklik } from '../track/arazi';
import type { Iskelet, Yan } from './iskelet';

/** Fizik motoru ayrı dosyadan iner; bağlantı bir an koparsa bir kez daha denenir, yine olmazsa oyun hata ekranını gösterir */
export const rapierHazir = () => RAPIER.init().catch(() => new Promise((r) => setTimeout(r, 1200)).then(() => RAPIER.init()));
const G = 48, H = 0.75, IKI = [0, 1] as const; // yerel yükseklik alanı: hücre sayısı ve boyu
interface Parca { ad: string; g: RAPIER.RigidBody; p: THREE.Vector3; pp: THREE.Vector3; q: THREE.Quaternion; pq: THREE.Quaternion }
interface Sinir { a: Parca; b: Parca; enc: number; guc: number }
const v = new THREE.Vector3(), w = new THREE.Vector3(), q = new THREE.Quaternion(), r = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0);

/** Kaza fiziği. Her kazada dünya kurulur, bitince WASM belleği geri verilir. */
export class Ragdoll {
  private d: RAPIER.World | null = null; private P = new Map<string, Parca>(); private S: Sinir[] = []; private alan: ({ c: RAPIER.Collider; x: number; z: number } | null)[] = [null, null]; private bir = 0;
  t = 0; private adim = 1 / 90;
  get acik() { return this.d !== null; }
  konum(ad: string) { return this.P.get(ad)!.p; } donus(ad: string) { return this.P.get(ad)!.q; }

  basla(s: Iskelet, grup: THREE.Matrix4, kizak: THREE.Object3D, dr: KizakDurum, engeller: readonly Engel[]) {
    this.bitir(); const D = (this.d = new RAPIER.World({ x: 0, y: -9.81, z: 0 })); D.timestep = this.adim; D.integrationParameters.numSolverIterations = 8; this.t = 0; this.bir = 0;
    const gq = q.setFromRotationMatrix(grup).clone(), S = s.S, ix = Math.sin(dr.hareketYonu), iz = -Math.cos(dr.hareketYonu), sx = -iz, sz = ix, yan = dr.yatma !== 0 ? Math.sign(dr.yatma) : dr.u > 0 ? -1 : 1;
    // Hız: devam eden atalet. Çarpmada gövde engelin yanından savrulur.
    let hi = dr.hiz * 0.92, hy = 1.6, hs = 0; if (dr.kaza === 'carpma') { hi = -Math.min(2.2, dr.hiz * 0.16); hs = yan * Math.min(3.2, dr.hiz * 0.22); hy = 2.6 + Math.min(1.8, dr.hiz * 0.08); if (engeller.length) { hi = dr.hiz * 0.7; hs *= 0.5; } } else if (dr.kaza === 'inis') { hi = dr.hiz * 0.8; hy = 2.4; } else hs = yan * -1.2;
    const vx = ix * hi + sx * hs, vz = iz * hi + sz * hs, hiz = Math.hypot(vx, vz);
    const ekle = (ad: string, kemik: string, uc: THREE.Vector3 | null, yari: number, kutle: number, ofs?: THREE.Vector3) => {
      const p = s.p(kemik).clone().applyMatrix4(grup), dq = gq.clone().multiply(s.d(kemik)); const b = D.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(p.x, p.y, p.z).setRotation(dq).setLinvel(vx, hy, vz).setAngularDamping(1.6).setLinearDamping(0.05).setCcdEnabled(true));
      let c: RAPIER.ColliderDesc; const o = ofs ?? new THREE.Vector3(); if (uc) { const L = uc.length(); r.setFromUnitVectors(Y, w.copy(uc).normalize()); c = RAPIER.ColliderDesc.capsule(Math.max(0.01, L / 2 - yari * 0.55), yari).setRotation(r); o.addScaledVector(uc, 0.5); } else c = RAPIER.ColliderDesc.ball(yari);
      D.createCollider(c.setTranslation(o.x, o.y, o.z).setMass(kutle).setFriction(0.55).setRestitution(0.05).setCollisionGroups(0x0002_0001), b);
      const k: Parca = { ad, g: b, p, pp: p.clone(), q: dq, pq: dq.clone() }; this.P.set(ad, k); return k;
    };
    const uz = (x: string, y: string, k = 1) => s.p0(y).clone().sub(s.p0(x)).multiplyScalar(k);
    const kal = ekle('kalca', 'kalca', new THREE.Vector3(0.12 * S, 0, 0), 0.125 * S, 12, new THREE.Vector3(-0.06 * S, -0.02 * S, 0)), gog = ekle('gogus', 'gogus', new THREE.Vector3(0, 0.12 * S, 0), 0.15 * S, 16, new THREE.Vector3(0, -0.02 * S, 0.02 * S)), bas = ekle('bas', 'bas', null, 0.115 * S, 4.5, new THREE.Vector3(0, 0.085 * S, 0));
    const ekl = (a: Parca, b: Parca, kemik: string, anaKemik: string, enc: number, guc: number, eks?: THREE.Vector3, lim?: [number, number]) => {
      const an = s.p(kemik).clone().sub(s.p(anaKemik)).applyQuaternion(s.d(anaKemik).clone().invert()), j = eks ? RAPIER.JointData.revolute(an, { x: 0, y: 0, z: 0 }, eks) : RAPIER.JointData.spherical(an, { x: 0, y: 0, z: 0 }); const m = D.createImpulseJoint(j, a.g, b.g, true); m.setContactsEnabled(false);
      if (lim) (m as RAPIER.RevoluteImpulseJoint).setLimits(lim[0], lim[1]); this.S.push({ a, b, enc, guc });
    };
    ekl(kal, gog, 'gogus', 'kalca', 0.75, 90); ekl(gog, bas, 'bas', 'gogus', 0.6, 26);
    for (const t of ['L', 'R'] as Yan[]) {
      const uk = ekle('ustkol' + t, 'ustkol' + t, uz('ustkol' + t, 'onkol' + t), 0.06 * S, 2.2), on = ekle('onkol' + t, 'onkol' + t, uz('onkol' + t, 'el' + t, 1.35), 0.05 * S, 1.8), uy = ekle('uyluk' + t, 'uyluk' + t, uz('uyluk' + t, 'baldir' + t), 0.08 * S, 7), ba = ekle('baldir' + t, 'baldir' + t, uz('baldir' + t, 'ayak' + t, 1.12), 0.062 * S, 4);
      ekl(gog, uk, 'ustkol' + t, 'gogus', 1.5, 16); ekl(kal, uy, 'uyluk' + t, 'kalca', 1.15, 60);
      // Dirsek ve diz: bükülme ekseni bağlama pozundan; sıfır açı bağlama bükümüdür
      const me = (x: string, y: string, z: string) => { const a = uz(x + t, y + t).normalize(), b = uz(y + t, z + t).normalize(); return { e: new THREE.Vector3().crossVectors(a, b).normalize(), f: a.angleTo(b) }; };
      const de = me('ustkol', 'onkol', 'el'), di = me('uyluk', 'baldir', 'ayak'); ekl(uk, on, 'onkol' + t, 'ustkol' + t, 9, 0, de.e, [-de.f + 0.05, 2.35 - de.f]); ekl(uy, ba, 'baldir' + t, 'uyluk' + t, 9, 0, di.e, [-di.f + 0.05, 2.3 - di.f]);
    }
    // Kızak
    kizak.updateWorldMatrix(true, false); const kp = new THREE.Vector3(), kq = new THREE.Quaternion(); kizak.matrixWorld.decompose(kp, kq, w); const c = dr.kaza === 'carpma', kb = D.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(kp.x, kp.y, kp.z).setRotation(kq).setLinvel(c ? -ix * 1.6 - sx * hs * 0.6 : ix * hi * 0.75 - sx * yan * 1.8, c ? 2.4 : 2.0, c ? -iz * 1.6 - sz * hs * 0.6 : iz * hi * 0.75 - sz * yan * 1.8).setAngvel({ x: sx * -2.2 + ix * yan * 3.5, y: yan * 2.4, z: sz * -2.2 + iz * yan * 3.5 }).setAngularDamping(0.5).setLinearDamping(0.1).setCcdEnabled(true));
    D.createCollider(RAPIER.ColliderDesc.roundCuboid(0.19, 0.03, 0.52, 0.015).setTranslation(0, 0.235, 0).setMass(5).setFriction(0.35).setCollisionGroups(0x0004_0001), kb); for (const e of [-0.19, 0.19]) D.createCollider(RAPIER.ColliderDesc.cuboid(0.013, 0.055, 0.5).setTranslation(e, 0.055, 0).setMass(1.5).setFriction(0.18).setCollisionGroups(0x0004_0001), kb);
    this.P.set('kizak', { ad: 'kizak', g: kb, p: kp, pp: kp.clone(), q: kq, pq: kq.clone() });
    // Savrulma: öne takla + yana dönüş (açısal hız bütün gövdeye ortak uygulanır; poz ilk karede değişmez)
    const om = v.set(sx * -1, 0, sz * -1).multiplyScalar(-Math.min(3.4, 1 + hiz * 0.13) * (c ? -0.7 : 1)).add(w.set(ix, 0.5, iz).multiplyScalar(yan * 1.4)).clone(), mrk = kal.p.clone();
    for (const k of this.P.values()) if (k.ad !== 'kizak') { const dd = k.p.clone().sub(mrk).cross(om).negate(); k.g.setLinvel({ x: vx + dd.x, y: hy + dd.y, z: vz + dd.z }, true); k.g.setAngvel(om, true); }
    for (const e of engeller) { let o: RAPIER.ColliderDesc | null = null; const hh = Math.min(6, (e.ust - e.alt) / 2), my = e.alt + hh; if (e.sekil === 'daire') o = RAPIER.ColliderDesc.cylinder(hh, e.r).setTranslation(e.x, my, e.z); else if (e.sekil === 'kutu') o = RAPIER.ColliderDesc.cuboid(e.en / 2, hh, e.derinlik / 2).setTranslation(e.x, my, e.z).setRotation(q.setFromAxisAngle(Y, -e.a)); else { const L = Math.hypot(e.bx - e.ax, e.bz - e.az); o = RAPIER.ColliderDesc.cuboid(L / 2, hh, e.r).setTranslation((e.ax + e.bx) / 2, my, (e.az + e.bz) / 2).setRotation(q.setFromAxisAngle(Y, -Math.atan2(e.bz - e.az, e.bx - e.ax))); } D.createCollider(o.setFriction(0.4).setCollisionGroups(0x0001_ffff)); }
    const ox = (vx / (hiz || 1)) * Math.min(12, hiz), oz = (vz / (hiz || 1)) * Math.min(12, hiz);
    this.zemin(0, kal.p.x + ox, kal.p.z + oz); this.zemin(1, kp.x + ox, kp.z + oz);
  }
  /** Gövdeye (0) ve kızağa (1) ayrı yükseklik alanı: kızak gövdeden onlarca metre ayrılır. Sınıra yaklaşınca taşınır */
  private zemin(n: 0 | 1, x: number, z: number) {
    const D = this.d!, eski = this.alan[n]; if (eski) D.removeCollider(eski.c, false); const h = new Float32Array((G + 1) * (G + 1)), L = G * H;
    for (let j = 0; j <= G; j++) for (let i = 0; i <= G; i++) h[j * (G + 1) + i] = yukseklik(x - L / 2 + j * H, z - L / 2 + i * H) - 0.045; // gövde kara biraz gömülür
    // her alan yalnız kendi cisimleriyle çarpışır; örtüştükleri yerde temas ikiye katlanmaz
    this.alan[n] = { x, z, c: D.createCollider(RAPIER.ColliderDesc.heightfield(G, G, h, { x: L, y: 1, z: L }).setTranslation(x, 0, z).setFriction(0.6).setCollisionGroups(n ? 0x0001_0004 : 0x0001_0002)) };
  }
  guncelle(dt: number) {
    const D = this.d; if (!D) return; this.t += dt; this.bir = Math.min(this.bir + dt, 0.1); const h = this.adim;
    while (this.bir >= h) {
      this.bir -= h; for (const n of IKI) { const p = this.P.get(n ? 'kizak' : 'kalca')!.p, a = this.alan[n]!; if (Math.max(Math.abs(p.x - a.x), Math.abs(p.z - a.z)) > (G * H) / 2 - 4) this.zemin(n, p.x, p.z); }
      for (const k of this.P.values()) { // kar direnci: yere yakınken hız emilir
        const t = k.g.translation(), y = t.y - yukseklik(t.x, t.z), a = k.ad === 'kizak' ? THREE.MathUtils.clamp(1 - y / 0.25, 0, 1) * 0.5 : THREE.MathUtils.clamp(1 - (y - 0.05) / 0.3, 0, 1) * (this.t > 1.6 ? 3.2 : 1.35); k.g.setLinearDamping(0.05 + a); k.g.setAngularDamping((k.ad === 'kizak' ? 0.5 : 1.6) + a * 1.6);
      }
      for (const s of this.S) if (s.guc > 0) { // küresel eklemler için yumuşak sınır
        const ad = s.a.g.rotation() as any; q.copy(ad).invert(); r.copy(s.b.g.rotation() as any).premultiply(q); if (r.w < 0) r.set(-r.x, -r.y, -r.z, -r.w); const a = 2 * Math.acos(Math.min(1, r.w)), f = a > s.enc ? (a - s.enc) * s.guc + 0.02 * s.guc : 0; if (f > 0) { v.set(r.x, r.y, r.z).normalize().applyQuaternion(q.copy(ad)).multiplyScalar(Math.min(f, s.guc) * h); s.a.g.applyTorqueImpulse(v, true); s.b.g.applyTorqueImpulse(v.negate(), true); }
      }
      for (const k of this.P.values()) { k.pp.copy(k.g.translation() as any); k.pq.copy(k.g.rotation() as any); }
      D.step();
      for (const k of this.P.values()) { k.p.copy(k.g.translation() as any); k.q.copy(k.g.rotation() as any); }
    }
  }
  /** Adımlar arası yumuşatılmış konum/dönüş */
  oku(ad: string, p: THREE.Vector3 | null, o: THREE.Quaternion | null) { const k = this.P.get(ad)!, f = this.bir / this.adim; if (p) p.lerpVectors(k.pp, k.p, f); if (o) o.copy(k.pq).slerp(k.q, f); }
  bitir() { this.d?.free(); this.d = null; this.alan = [null, null]; this.P.clear(); this.S.length = 0; }
}
