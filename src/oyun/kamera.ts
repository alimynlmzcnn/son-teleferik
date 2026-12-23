import * as THREE from 'three/webgpu';
import type { KizakDurum } from '../contracts/types';
import type { Dunya } from '../sim/fizik';
import { ara, gurultu, kis } from '../core/rng';
import { yukseklik } from '../track/arazi';
import { yolda } from '../track/parkur';

const v = new THREE.Vector3(), hedef = new THREE.Vector3(), ileri = new THREE.Vector3();
/** Kritik sönümlü yay */
class Yay { d = 0; v = 0; constructor(public x = 0) { this.d = x; } adim(h: number, f: number, dt: number) { const a = f * f * (h - this.d) - 2 * f * this.v; this.v += a * dt; this.d += this.v * dt; return this.d; } sabit(x: number) { this.d = x; this.v = 0; } }
export class TakipKamera {
  yatmaAcik = true; sarsintiAcik = true;
  private yon = 0; private uz = new Yay(3.2); private yuk = new Yay(1.1); private fov = new Yay(62); private roll = new Yay(0); private yan = new Yay(0); private kot = new Yay(0); private bak = new Yay(0); private ilk = true; private itme = 0; private t = 0;
  constructor(public kam: THREE.PerspectiveCamera, private dunya: Dunya) {}
  sifirla() { this.ilk = true; }
  guncelle(d: KizakDurum, dt: number) {
    this.t += dt;
    const h = kis(d.hiz / 24, 0, 1), n = Math.max(1, Math.ceil(dt / 0.008)), a = dt / n;
    // Kamera hız yönünü gecikmeli izler; kaymada burnu değil gidişi takip eder
    let f = d.hareketYonu - this.yon; f = Math.atan2(Math.sin(f), Math.cos(f));
    if (this.ilk) { this.yon = d.hareketYonu; this.uz.sabit(ara(3.2, 4.2, h)); this.yuk.sabit(ara(1.1, 0.85, h)); this.fov.sabit(ara(62, 82, h)); this.roll.sabit(0); this.yan.sabit(0); this.kot.sabit(d.y); this.bak.sabit(0); this.ilk = false; this.itme = 0; }
    else this.yon += f * (1 - Math.exp(-dt * ara(4.5, 7.5, h)));
    const p = yolda(d.s + 8 + d.hiz * 0.75), q = kis(p.egrilik * 26, -1, 1);
    for (let i = 0; i < n; i++) {
      this.uz.adim(ara(3.2, 4.2, h) - d.kapanma * 0.15, 5, a); this.yuk.adim(ara(1.1, 0.85, h) + (d.havada ? 0.25 : 0), 5, a); this.fov.adim(ara(62, 82, h * h * 0.4 + h * 0.6), 3.4, a);
      this.roll.adim(this.yatmaAcik ? kis(d.yanalIvme / 8.5, -1, 1) * 9 : 0, 5.5, a); this.yan.adim(q * 0.55 + d.kaymaYonu * d.kayma * 0.45, 4, a); this.bak.adim(q, 3.6, a); this.kot.adim(d.y, 15, a);
    }
    this.kot.d = kis(this.kot.d, d.y - 0.55, d.y + 0.35);
    ileri.set(Math.sin(this.yon), 0, -Math.cos(this.yon));
    const sx = Math.cos(this.yon), sz = Math.sin(this.yon), k = this.kam;
    let uz = this.uz.d;
    v.set(d.x - ileri.x * uz + sx * this.yan.d, this.kot.d + this.yuk.d + 0.35, d.z - ileri.z * uz + sz * this.yan.d);
    // Engel: yana kay
    let it = 0;
    for (const e of this.dunya.engeller(v.x, v.z)) if (e.sekil === 'daire' && v.y < e.ust) { const dx = v.x - e.x, dz = v.z - e.z, m = e.r + 0.55 - Math.hypot(dx, dz); if (m > 0) it += m * (dx * sx + dz * sz >= 0 ? 1 : -1); }
      else if (e.sekil === 'kutu') { const ca = Math.cos(e.a), sa = Math.sin(e.a), dx = v.x - e.x, dz = v.z - e.z, lx = dx * ca + dz * sa, lz = dx * sa - dz * ca, mx = e.en / 2 + 0.5 - Math.abs(lx), mz = e.derinlik / 2 + 0.5 - Math.abs(lz); if (mx > 0 && mz > 0 && v.y < e.ust) { const m = Math.min(mx, mz), wx = mx < mz ? ca * Math.sign(lx) : sa * Math.sign(lz), wz = mx < mz ? sa * Math.sign(lx) : -ca * Math.sign(lz); it += m * Math.sign(wx * sx + wz * sz || 1); } }
    this.itme += (kis(it, -1.6, 1.6) - this.itme) * (1 - Math.exp(-dt * 12)); v.x += sx * this.itme; v.z += sz * this.itme;
    const ze = Math.max(yukseklik(v.x, v.z), yukseklik(v.x + ileri.x * 0.7, v.z + ileri.z * 0.7)) + 0.45; if (v.y < ze) v.y = ze;
    if (this.sarsintiAcik) { const g = (d.titresim * 0.022 + h * h * 0.004 + d.zorlanma * 0.007) * (d.havada ? 0.2 : 1), t = this.t; v.y += gurultu(t * 21, 0, 1) * g; v.x += gurultu(t * 17, 5, 2) * g * 0.7; }
    k.position.copy(v);
    const L = 9 + d.hiz * 0.35, y = yolda(d.s + L), kar = 0.42;
    hedef.set(ara(d.x + ileri.x * L, y.x, kar), 0, ara(d.z + ileri.z * L, y.z, kar));
    hedef.y = ara(this.kot.d + 0.55, y.y + 0.9, 0.62);
    k.up.set(0, 1, 0); k.lookAt(hedef);
    k.rotateZ((-this.roll.d * Math.PI) / 180 * 0.95);
    if (Math.abs(k.fov - this.fov.d) > 0.01) { k.fov = this.fov.d; k.updateProjectionMatrix(); }
    void this.bak;
  }
  /** Kaza: gövdeyi yumuşak izler */
  kaza(odak: THREE.Vector3, dt: number) {
    const k = this.kam; v.copy(k.position).sub(odak); v.y = 0; const l = v.length() || 1; v.multiplyScalar(4.4 / l); v.add(odak); v.y = Math.max(odak.y + 1.5, yukseklik(v.x, v.z) + 0.8);
    k.position.lerp(v, 1 - Math.exp(-dt * 2.6)); const z = yukseklik(k.position.x, k.position.z) + 0.6; if (k.position.y < z) k.position.y = z;
    this.bakis.lerp(odak, 1 - Math.exp(-dt * 7)); k.up.set(0, 1, 0); k.lookAt(this.bakis);
    k.fov += (58 - k.fov) * (1 - Math.exp(-dt * 2)); k.updateProjectionMatrix();
  }
  bakis = new THREE.Vector3();
}
