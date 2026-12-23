import type * as THREE from 'three/webgpu';
import type { KabinDurum, Engel, KizakDurum, Olay, Yuzey } from './types';

export type Kalite = 'dusuk' | 'orta' | 'yuksek' | 'sinematik';
/** Her karede bütün sistemlere verilen salt okunur bilgi. Nesne yeniden kullanılır; saklamayın. */
export interface Kare {
  dt: number; // gerçek kare süresi (sn), en çok 0,1
  zaman: number; // sahne saati (sn)
  bolumSaati: number; // yarış saati (sn)
  kamera: THREE.PerspectiveCamera;
  d: KizakDurum; // iki adım arasında yumuşatılmış
  kabin: KabinDurum;
  gece: number; // 0 gündüz .. 1 mavi saat; pencereler ve lambalar bununla yanar
  olaylar: readonly Olay[]; // yalnız bu karede oluşanlar
  duraklatildi: boolean;
}
export interface Sistem {
  grup: THREE.Object3D;
  guncelle(k: Kare): void;
  kaliteAyarla?(k: Kalite): void;
}
/** src/karakter/index.ts */
export interface DenizSistemi extends Sistem {
  /** Kaza: o anki poz ve hızla ragdoll başlar. Kızak ayrı yuvarlanır. */
  kazaBasla(d: KizakDurum, engeller?: readonly Engel[]): void;
  /** Kaza bitti; anında oturuş pozuna dön (yükleme yok, bellek artışı yok). */
  sifirla(): void;
  /** Kaza kamerasının izlediği gövde merkezi (dünya) */
  odak(hedef: THREE.Vector3): THREE.Vector3;
  /** Ara sahne pozu */
  sahnePozu(ad: 'surus' | 'kos' | 'ayakta' | 'kizakTut' | 'sevin' | 'yorgun', t: number): void;
  kizak: THREE.Object3D;
}
export interface YanKarakter { grup: THREE.Object3D; poz(ad: 'ayakta' | 'otur' | 'elSalla' | 'uyu' | 'telefon' | 'yuru', t: number): void }
/** src/audio/index.ts */
export interface SesSistemi {
  baslat(): Promise<void>; // ilk tuşta
  guncelle(k: Kare, fark: number): void;
  arayuz(ad: 'sec' | 'tikla' | 'mesaj' | 'bitis' | 'rekor'): void;
  kaza(acik: boolean): void; // müzik boğuklaşır / geri gelir
  sonSahne(gizli: boolean): void;
  ayar(a: { genel: number; muzik: number; efekt: number }): void;
  sustur(sus: boolean): void;
}
export type { Yuzey };
