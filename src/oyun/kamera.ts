import * as THREE from 'three/webgpu';
import type { KizakDurum, Olay } from '../contracts/types';
import type { Dunya } from '../sim/fizik';
import { ara, gurultu, kis } from '../core/rng';
import { yukseklik } from '../track/arazi';
import { yolda } from '../track/parkur';

const v = new THREE.Vector3(), hedef = new THREE.Vector3(), ileri = new THREE.Vector3();
/** Kritik sönümlü yay. Kapalı çözümle ilerler: sonuç kare süresinin bölünüşüne bağlı değil */
class Yay {
  d: number; v = 0; constructor(x = 0) { this.d = x; }
  adim(h: number, f: number, dt: number) { const e = this.d - h, c = this.v + f * e, u = Math.exp(-f * dt); this.d = h + (e + c * dt) * u; this.v = (this.v - f * c * dt) * u; }
  /** Tek gidip dönen vuruş; en uzak nokta 1/f sn sonra ve tam `tepe` kadar */
  vur(tepe: number, f: number) { this.v += tepe * f * Math.E; }
  sabit(x: number) { this.d = x; this.v = 0; }
}
/** Turbo kademesine göre ek görüş açısı (derece) ve kameranın geride kalması (m) */
const ACILMA = [0, 8, 12, 16], GERI = [0, 0.4, 0.6, 0.85];
export class TakipKamera {
  yatmaAcik = true; sarsintiAcik = true;
  private yon = 0; private uz = new Yay(3.2); private yuk = new Yay(1.1); private fov = new Yay(62); private roll = new Yay(0); private yan = new Yay(0); private kot = new Yay(0); private bak = new Yay(0); private ilk = true; private itme = 0; private t = 0;
  private acil = new Yay(); private geri = new Yay(); private tepme = new Yay(); private cok = new Yay(); private titre = new Yay();
  /** Yayların hedefleri bir önceki karenin durumundan: basamak değişimi her kare hızında aynı anda başlar */
  private h = { uz: 3.2, yuk: 1.1, fov: 62, acil: 0, roll: 0, yan: 0, bak: 0 }; private onceY = 0; private onceYon = 0;
  constructor(public kam: THREE.PerspectiveCamera, private dunya: Dunya) {}
  sifirla() { this.ilk = true; }
  private hedefle(d: KizakDurum) {
    const n = kis(d.hiz / 24, 0, 1), T = this.h, p = yolda(d.s + 8 + d.hiz * 0.75), q = kis(p.egrilik * 26, -1, 1);
    const ucus = d.havada && d.havaSuresi > 0.12, kayma = d.havada ? 0 : d.kayma, k = d.kaymaYonu * kayma;
    T.uz = ara(3.2, 4.2, n) - d.kapanma * 0.15;
    T.yuk = ara(1.1, 0.85, n) - (ucus ? 0.3 : 0);
    T.fov = ara(62, 82, n * n * 0.4 + n * 0.6);
    T.acil = d.turbo > 0 ? ACILMA[d.turboGuc] : 0;
    T.roll = kis(d.yanalIvme / 8.5, -1, 1) * 9;
    // Kaymada kamera dışa süzülür, bakış dönüşün içine açılır
    T.yan = q * 0.55 * (1 - kayma) - k * 0.7;
    T.bak = k * 1.5;
  }
  /** ol: bu karede oluşan olaylar */
  guncelle(d: KizakDurum, dt: number, ol: readonly Olay[] = []) {
    this.t += dt;
    const h = kis(d.hiz / 24, 0, 1), T = this.h;
    if (this.ilk) {
      this.hedefle(d); this.yon = this.onceYon = d.hareketYonu; this.onceY = d.y; this.itme = 0; this.ilk = false;
      this.uz.sabit(T.uz); this.yuk.sabit(T.yuk); this.fov.sabit(T.fov); this.acil.sabit(T.acil); this.roll.sabit(T.roll); this.yan.sabit(T.yan); this.bak.sabit(T.bak); this.kot.sabit(d.y);
      for (const y of [this.geri, this.tepme, this.cok, this.titre]) y.sabit(0);
    }
    // Kamera hız yönünü gecikmeli izler; kaymada ve numarada burnu değil gidişi takip eder
    const orta = this.onceYon + Math.atan2(Math.sin(d.hareketYonu - this.onceYon), Math.cos(d.hareketYonu - this.onceYon)) / 2;
    this.yon += Math.atan2(Math.sin(orta - this.yon), Math.cos(orta - this.yon)) * (1 - Math.exp(-dt * ara(4.5, 7.5, h)));
    this.uz.adim(T.uz, 5, dt); this.yuk.adim(T.yuk, 5, dt); this.fov.adim(T.fov, 3.4, dt); this.acil.adim(T.acil, T.acil > this.acil.d ? 32 : 5, dt);
    this.roll.adim(T.roll, 5.5, dt); this.yan.adim(T.yan, 4, dt); this.bak.adim(T.bak, 3.6, dt); this.kot.adim((this.onceY + d.y) / 2, 15, dt);
    this.geri.adim(0, 5, dt); this.tepme.adim(0, 16, dt); this.cok.adim(0, 10, dt); this.titre.adim(0, 24, dt);
    this.kot.d = kis(this.kot.d, d.y - 0.55, d.y + 0.35);
    this.onceY = d.y; this.onceYon = d.hareketYonu; this.hedefle(d);
    // Vuruşlar yaylar ilerledikten sonra eklenir, sonraki karede görünür
    if (this.sarsintiAcik) for (const o of ol) {
      if (o.tur === 'turbo') { this.geri.vur(GERI[o.deger] ?? 0, 5); this.tepme.vur(0.03 + 0.02 * o.deger, 16); }
      else if (o.tur === 'inis') this.cok.vur(-0.4 * kis((o.deger - 1) / 8, 0, 1), 10);
      else if (o.tur === 'yakinGecis') this.titre.vur((Math.cos(this.yon) * (o.x - d.x) + Math.sin(this.yon) * (o.z - d.z) > 0 ? -1 : 1) * ara(0.09, 0.04, kis(o.deger / 1.15, 0, 1)), 24);
    }
    ileri.set(Math.sin(this.yon), 0, -Math.cos(this.yon));
    const sx = Math.cos(this.yon), sz = Math.sin(this.yon), k = this.kam;
    const ac = this.sarsintiAcik ? 1 : 0, uz = this.uz.d + this.geri.d * ac, yan = this.yan.d + this.titre.d * ac;
    v.set(d.x - ileri.x * uz + sx * yan, this.kot.d + this.yuk.d + 0.35 + (this.cok.d - this.tepme.d) * ac, d.z - ileri.z * uz + sz * yan);
    // Engel: yana kay
    let it = 0;
    for (const e of this.dunya.engeller(v.x, v.z)) if (e.sekil === 'daire' && v.y < e.ust) { const dx = v.x - e.x, dz = v.z - e.z, m = e.r + 0.55 - Math.hypot(dx, dz); if (m > 0) it += m * (dx * sx + dz * sz >= 0 ? 1 : -1); }
      else if (e.sekil === 'kutu') { const ca = Math.cos(e.a), sa = Math.sin(e.a), dx = v.x - e.x, dz = v.z - e.z, lx = dx * ca + dz * sa, lz = dx * sa - dz * ca, mx = e.en / 2 + 0.5 - Math.abs(lx), mz = e.derinlik / 2 + 0.5 - Math.abs(lz); if (mx > 0 && mz > 0 && v.y < e.ust) { const m = Math.min(mx, mz), wx = mx < mz ? ca * Math.sign(lx) : sa * Math.sign(lz), wz = mx < mz ? sa * Math.sign(lx) : -ca * Math.sign(lz); it += m * Math.sign(wx * sx + wz * sz || 1); } }
    this.itme += (kis(it, -1.6, 1.6) - this.itme) * (1 - Math.exp(-dt * 12)); v.x += sx * this.itme; v.z += sz * this.itme;
    const ze = Math.max(yukseklik(v.x, v.z), yukseklik(v.x + ileri.x * 0.7, v.z + ileri.z * 0.7)) + 0.45; if (v.y < ze) v.y = ze;
    if (this.sarsintiAcik) { const g = (d.titresim * 0.022 + h * h * 0.004 + d.zorlanma * 0.007) * (d.havada ? 0.2 : 1), t = this.t; v.y += gurultu(t * 15, 0, 1) * g; v.x += gurultu(t * 12, 5, 2) * g * 0.7; }
    k.position.copy(v);
    const L = 9 + d.hiz * 0.35, y = yolda(d.s + L), kar = 0.42;
    const ic = this.bak.d;
    hedef.set(ara(d.x + ileri.x * L, y.x, kar) + sx * ic, 0, ara(d.z + ileri.z * L, y.z, kar) + sz * ic);
    hedef.y = ara(this.kot.d + 0.55, y.y + 0.9, 0.62) + this.cok.d * 0.45 * ac;
    k.up.set(0, 1, 0); k.lookAt(hedef);
    const yatma = (this.yatmaAcik ? this.roll.d * 0.95 : 0) - this.titre.d * ac * 8;
    k.rotateZ((-kis(yatma, -9, 9) * Math.PI) / 180);
    const fov = this.fov.d + this.acil.d * ac;
    if (Math.abs(k.fov - fov) > 0.01) { k.fov = fov; k.updateProjectionMatrix(); }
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
