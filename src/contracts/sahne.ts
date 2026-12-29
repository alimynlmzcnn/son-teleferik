import type * as THREE from 'three/webgpu';
import type { HayaletKare, KomboDurum, PuanOlay, Secim } from './ilerleme';
import type { KabinDurum, Engel, KizakDurum, Olay, Yuzey } from './types';

export type Kalite = 'dusuk' | 'orta' | 'yuksek' | 'sinematik';
/** Her karede bütün sistemlere verilen salt okunur bilgi. Nesne yeniden kullanılır; saklamayın. */
export interface Kare {
  /** Bu koşunun bitiş metresi */
  bitis?: number;
  dt: number; // gerçek kare süresi (sn), en çok 0,1
  zaman: number; // sahne saati (sn)
  bolumSaati: number; // yarış saati (sn)
  kamera: THREE.PerspectiveCamera;
  d: KizakDurum; // iki adım arasında yumuşatılmış
  kabin: KabinDurum;
  gece: number; // 0 gündüz .. 1 mavi saat; pencereler ve lambalar bununla yanar
  olaylar: readonly Olay[]; // yalnız bu karede oluşanlar
  duraklatildi: boolean;
  kombo?: KomboDurum;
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
  /** Ara sahnede bakılan dünya noktası (null: serbest) ve konuşma; pozdan önce çağrılır */
  canli(hedef: THREE.Vector3 | null, konusuyor: boolean): void;
  /** Başın dünya yeri */
  basYeri(o: THREE.Vector3): THREE.Vector3;
  kizak: THREE.Object3D;
  /** Atölye seçimi; anında, yeni gölgelendirici derlemeden */
  stil(s: Secim): void;
}
/** src/karakter/hayalet.ts */
export interface HayaletSistemi { grup: THREE.Object3D; /** null gizler */ goster(k: HayaletKare | null, dt: number, zaman: number): void }
export interface YanKarakter { grup: THREE.Object3D; poz(ad: 'ayakta' | 'otur' | 'elSalla' | 'uyu' | 'telefon' | 'yuru', t: number): void; canli(hedef: THREE.Vector3 | null, konusuyor: boolean): void; basYeri(o: THREE.Vector3): THREE.Vector3 }
/** src/audio/index.ts */
export interface SesSistemi {
  baslat(): Promise<void>; // ilk tuşta
  guncelle(k: Kare, fark: number): void;
  arayuz(ad: 'sec' | 'tikla' | 'mesaj' | 'bitis' | 'rekor'): void;
  kaza(acik: boolean): void; // müzik boğuklaşır / geri gelir
  sonSahne(gizli: boolean): void;
  ayar(a: { genel: number; muzik: number; efekt: number }): void;
  sustur(sus: boolean): void;
  /** Kombo ve puan sesleri; sürüş olayları (jeton, sarj, turbo, numara) guncelle ile Kare.olaylar'dan gelir */
  puan(o: PuanOlay): void;
  /** Sonuç ve atölye anları. v: madalya 1..4, seviye numarası ya da sıra */
  odul(ad: 'madalya' | 'gorev' | 'seviye' | 'jetonSay' | 'satinal' | 'olmaz' | 'tak', v?: number): void;
}
export type { Yuzey };
