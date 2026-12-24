/** İlerleme sözleşmesi: jeton, kombo, madalya, görev, atölye, hayalet, günün inişi, meydan okuma. */
import type { LigDurum, Rakip, Rozet } from './ek';
import type { BolumId } from './types';

export type YarisModu = BolumId | 'tam';

/** Günün inişinin çarpanları; 1 olağan. Koşu boyunca değişmez, simülasyon tekrarlanabilir kalır. */
export interface Kural { tutus: number; surtunme: number; jeton: number }
export const OLAGAN: Kural = { tutus: 1, surtunme: 1, jeton: 1 };

/** Eski teleferik jetonu: 1 bakır, 5 gümüş, 25 altın. x,y,z jetonun merkezi. */
export interface Jeton { no: number; s: number; u: number; x: number; y: number; z: number; deger: 1 | 5 | 25 }
/** Kar rampası. s: dudağın yeri, u: ortası, boy: yaklaşma uzunluğu, en: genişlik, yuk: dudak yüksekliği (m) */
export interface Rampa { s: number; u: number; boy: number; en: number; yuk: number }

export type PuanTuru = 'kilpayi' | 'kayma' | 'ucus' | 'numara' | 'jeton' | 'turbo' | 'kardanadam' | 'komboArti' | 'komboBitti' | 'komboDustu';
/** metin boşsa ekranda yazı çıkmaz. seviye 0..3: vurgunun şiddeti */
export interface PuanOlay { tur: PuanTuru; puan: number; metin: string; seviye: number }
/** halka: zincirdeki hareket sayısı, puan: henüz kasaya girmemiş puan, kalan 0..1: zincirin kopmasına kalan süre */
export interface KomboDurum { halka: number; puan: number; kalan: number; carpan: number }

/** Tek koşunun sayacı; görevler ve sonuç ekranı bundan beslenir. Süreler sn, hızlar m/s. */
export interface KosuOzeti {
  mod: YarisModu; gunluk: boolean; bitti: boolean; kazandi: boolean; sure: number; fark: number; puan: number; kaza: number;
  jeton: number; yakin: number; enKombo: number; kayma: number; enKayma: number; turbo: [number, number, number];
  hava: number; enHava: number; numara: number; kardanadam: number; enHiz: number; kapan: number;
}
/** 0 yok, 1 bronz, 2 gümüş, 3 altın, 4 dedenin 1974 rekoru */
export type Madalya = 0 | 1 | 2 | 3 | 4;
export interface Gorev { id: string; metin: string; ilerleme: number; hedef: number; xp: number; jeton: number }
export interface GorevSonuc { biten: Gorev[]; aktif: Gorev[]; xp: number; jeton: number; seviyeOnce: number; seviyeSonra: number }
/** alt, ust: bu seviyenin XP aralığı */
export interface SeviyeDurum { no: number; ad: string; xp: number; alt: number; ust: number }

export type EsyaTuru = 'boya' | 'mont' | 'bere' | 'iz' | 'gok';
export const ESYA_TURLERI: readonly EsyaTuru[] = ['boya', 'mont', 'bere', 'iz', 'gok'];
/** seviye: satın almak için gereken oyuncu seviyesi. renk: arayüzdeki örnek için CSS renkleri */
export interface Esya { id: string; tur: EsyaTuru; ad: string; tanim: string; fiyat: number; seviye: number; renk: readonly string[] }
export type Secim = Record<EsyaTuru, string>;
export const ILK_SECIM: Secim = { boya: 'yadigar', mont: 'hardal', bere: 'bordo', iz: 'klasik', gok: 'klasik' };

export interface HayaletKare { s: number; x: number; y: number; z: number; burun: number; egim: number; yalpa: number; yatma: number; kapanma: number; kayma: number }
/** gun: yerel takvimle YYYY-AA-GG */
export interface GunlukInis { gun: string; mod: YarisModu; ad: string; tanim: string; kural: Kural; odul: number; /** Günün göğü (atölyedeki gok kimliği); yoksa oyuncunun seçimi */ gok?: string }
export interface GunlukDurum { seri: number; bugun: boolean; enIyi: number | null }
/** Bağlantıyla gelen her alan güvenilmezdir; meydanOku sınırları uygular. */
export interface Meydan { mod: YarisModu; sure: number; puan: number; ad: string; hayalet: string }

/** Sonuç ekranının ödül bölümü */
export interface SonucEk {
  enIyi: number | null; // bu koşudan önceki en iyi süre
  madalya: { once: Madalya; simdi: Madalya; sonraki: { madalya: Madalya; kalan: number } | null } | null; // günün inişinde null
  jeton: number; cuzdan: number; enKombo: number; gorev: GorevSonuc; ozet?: KosuOzeti;
  /** Bu koşuda geçilen kasabalılar ve yeni alınan rozetler */
  lig: Rakip[]; rozet: Rozet[];
  gunluk: { seri: number; odul: number } | null;
  meydan: { ad: string; sure: number; gecti: boolean } | null;
}
/** Menüdeki ilerleme bölümü */
export interface MenuEk {
  jeton: number; seviye: SeviyeDurum; gorev: Gorev[]; madalya: Record<YarisModu, Madalya>; lig: Record<BolumId, LigDurum>;
  /** gunluk.odul bugün alınacak ödüldür; bugün inildiyse 0 */
  gunluk: GunlukInis & GunlukDurum; meydan: { ad: string; mod: YarisModu; sure: number } | null;
}
