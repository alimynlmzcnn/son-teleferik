import * as THREE from 'three/webgpu';
import type { Kalite, Kare, Sistem } from '../contracts/sahne';
import { ara, kar01 } from '../core/rng';
import type { DunyaVerisi } from '../world/yerlesim';
import { Duman } from './duman';
import { HavaKari, YerKari } from './hava';
import { pufHavuzu, taneHavuzu } from './havuz';
import { Iz } from './iz';
import { Kopek } from './kopek';
import { oran, U } from './ortak';
import { Kasalar, Ucusan } from './pazar';
import { Puskurme } from './puskurme';
import { Tavuklar } from './tavuk';

export { bacaYeri } from './duman';
export interface EfektSistemi extends Sistem { /** yapiKur sonucundaki `bacalar` buraya verilirse duman tam baca ağzından çıkar */ bacalarAyarla(l: readonly { x: number; y: number; z: number }[]): void }
/** Bütün parçacık, uçuşan nesne ve hayvanlar. Grup dünya kökünde, dönüşümsüz durmalı. */
export async function efektKur(dunya: DunyaVerisi, kalite: Kalite): Promise<EfektSistemi> {
  const grup = new THREE.Group(); grup.name = 'efekt';
  const puf = pufHavuzu(620), tane = taneHavuzu(3600), pus = new Puskurme(puf, tane, dunya.nesneler), hava = new HavaKari(), yer = new YerKari(), iz = new Iz(), duman = new Duman(dunya.nesneler);
  const kopek = new Kopek(dunya), tavuk = new Tavuklar(dunya), kasa = new Kasalar(dunya), ucusan = new Ucusan();
  grup.add(iz.mesh, duman.mesh, yer.mesh, puf.mesh, tane.mesh, hava.mesh, kopek.grup, tavuk.mesh, kasa.grup, ucusan.mesh);
  const kq = new THREE.Quaternion(), kp = new THREE.Vector3(), eski = new THREE.Vector3(), hz = new THREE.Vector3(); let ilk = true, kare = 0, gercekLamba = false, ot = 0, ox = 0, oz = 0;
  const L = dunya.lambalar, ks = dunya.nesneler.filter((n) => n.tur === 'kasa').map((n) => n.s), kasa0 = Math.min(...ks), kasa1 = Math.max(...ks);
  const kaliteAyarla = (k: Kalite) => { const o = oran(k); puf.boyut(480 * o); tane.boyut(2700 * o); pus.oran = o; hava.oranAyarla(o); yer.oranAyarla(o * 0.77); ucusan.oranAyarla(o); };
  kaliteAyarla(kalite);
  return {
    grup, kaliteAyarla, bacalarAyarla: (l) => duman.bacalarAyarla(l),
    guncelle(k: Kare) {
      const d = k.d, dt = k.duraklatildi ? 0 : k.dt, s = d.s;
      k.kamera.getWorldQuaternion(kq); k.kamera.getWorldPosition(kp);
      U.sag.value.set(1, 0, 0).applyQuaternion(kq); U.yuk.value.set(0, 1, 0).applyQuaternion(kq); U.geri.value.set(0, 0, 1).applyQuaternion(kq);
      const sifir = ilk || d.t < ot - 1e-4 || (d.x - ox) ** 2 + (d.z - oz) ** 2 > 25;
      if (dt > 0) { hz.copy(kp).sub(eski).divideScalar(dt); if (sifir || hz.lengthSq() > 2500) hz.set(0, 0, 0); (U.kamHiz.value as THREE.Vector3).lerp(hz, Math.min(1, dt * 14)); }
      eski.copy(kp); ot = d.t; ox = d.x; oz = d.z; U.saat.value += dt;
      // Zirvede sert yan rüzgâr, ormanda kesilir, aşağıda hafif esinti; ağır ağır soluklanır
      const g = ara(ara(6.4, 0.9, kar01(960, 1150, s)), 1.5, kar01(2050, 2250, s)) * (1 + 0.22 * Math.sin(k.zaman * 0.21) + 0.1 * Math.sin(k.zaman * 0.67)); U.ruzgar.value.set(g * 0.94, 0, g * 0.34);
      if (s > 2900) { let en = 1e9, b = 0; for (let i = 0; i < L.length; i++) { const u = (L[i].x - d.x) ** 2 + (L[i].z - d.z) ** 2; if (u < en) { en = u; b = i; } } U.lamba.value.set(L[b].x, L[b].y, L[b].z, gercekLamba ? 0 : 4.5); } else U.lamba.value.w = 0;
      if (sifir) { // Sahnede gerçek lamba ışığı varsa taklit katkı kapanır
        let kok: THREE.Object3D = grup; while (kok.parent) kok = kok.parent;
        gercekLamba = false; kok.traverse((o) => { if ((o as THREE.PointLight).isPointLight || (o as THREE.SpotLight).isSpotLight) gercekLamba = true; });
        pus.sifirla(s); iz.kopar(); kopek.sifirla(); tavuk.sifirla(); kasa.sifirla(); ucusan.sifirla(); }
      if (dt > 0 || ilk) { pus.guncelle(k, dt); iz.guncelle(d); kopek.guncelle(d, dt); tavuk.guncelle(d, dt); kasa.guncelle(d, dt); ucusan.guncelle(d); hava.guncelle(dt, s); yer.guncelle(k, dt, sifir); duman.guncelle(s, dt, sifir); }
      // Köy canlıları yalnız köyde çizilir; ilk kareler açık kalır ki gölgelendiriciler yüklemede derlensin
      const isinma = ++kare < 90; tavuk.mesh.visible = isinma || (s > 2650 && s < 2850); kasa.grup.visible = isinma || (s > kasa0 - 130 && s < kasa1 + 40);
      ilk = false;
    },
  };
}
