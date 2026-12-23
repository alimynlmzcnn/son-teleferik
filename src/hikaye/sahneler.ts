import type { DenizSistemi, YanKarakter } from '../contracts/sahne';
import { M } from '../ui/dil';

/**
 * Kamera adları. "Üst" = zirve istasyonu, "alt" = varış istasyonu. Bir ad değişmedikçe kamera kesilmez, hareketini sürdürür.
 *
 * Açılış
 * - acilisPeron    Üst peronda diz boyu, geniş (24 mm). Solda kapanan kabin ve camda Ece, sağda istasyon kapısı, arkada alçak güneş.
 *                  Deniz sağdan koşarak girer, kabin soldan çıkar. Kamera çok yavaş sola kayar.
 * - acilisTelefon  Deniz'in sol omzunun arkasından (50 mm). Ön planda omuz, bere ve elindeki telefon; ortada uzaklaşan kabin netlikte.
 * - acilisKizak    Duvara yaslı Yadigâr'dan başlar, Deniz'i izleyerek kenara iner ve son 1,6 sn'de kesintisiz olarak sürüş kamerasının
 *                  konumuna, bakışına ve görüş açısına oturur. Son karesi sürüş kamerasının ilk karesidir.
 * Sonlar
 * - sonDurus       Alt istasyonun önünde kar hizasında (28 mm). Deniz ekrana doğru yan kayıp durur, kar merceğe savrulur. Arkada lambalar.
 * - sonKabin       İstasyon içinden dışarı (35 mm). Kabin sağdan gelir ve durur, Ece iner; Deniz solda, sırtı kısmen dönük.
 * - sonKizak       Kızağa yakın plan (70 mm): kilim, kıvrık burun, arkada netlik dışı üç çift bacak. Kemal eğilince yüzü kadraja girer.
 * - sonMerdiven    İstasyon merdiveni karşıdan (40 mm). Ece basamakta, sağında boş yer. Deniz soldan yorgun girer.
 * - sonKaranlik    Aynı merdivenin daha geniş ve uzak hâli (28 mm). İstasyon ışıkları sönük, tek ışık sokak lambası; Ece küçücük görünür.
 * - gizliKizak     Arka çıtanın üstünden: kazınmış 1974 ve kilimin kalkan ucu (85 mm makro). Yavaşça yaklaşır.
 * - gizliFoto      Eski fotoğrafın tam karşısı: aynı kızak, aynı yokuş, genç bir adam. Adım ortasında fotoğraf döner, arka yazısı okunur.
 */
export type KameraAdi =
  | 'acilisPeron' | 'acilisTelefon' | 'acilisKizak'
  | 'sonDurus' | 'sonKabin' | 'sonKizak' | 'sonMerdiven' | 'sonKaranlik' | 'gizliKizak' | 'gizliFoto';
export type DenizPozu = Parameters<DenizSistemi['sahnePozu']>[0];
export type YanPoz = Parameters<YanKarakter['poz']>[0];
/** Adım başladığında bir kez çalışacak sahne işi */
export type SahneIsi =
  | 'kabinKapisiKapan' | 'kabinKalk' | 'telefonTitre' | 'surusKamerasinaGec'
  | 'karPuskur' | 'kabinGel' | 'kabinKapisiAc' | 'istasyonIsiklariSon' | 'salepBardaklari' | 'kilimKalk' | 'fotoCevir' | 'muzikTam';
export interface SahneAdimi {
  t: number; sure: number; // sn
  kamera: KameraAdi;
  deniz: DenizPozu | null; ece: YanPoz | null; kemal: YanPoz | null; // null: kadrajda yok
  altyazi?: { kim: 'ece' | 'deniz' | 'kemal'; metin: string };
  is?: SahneIsi[];
}
export type SahneAdi = 'acilis' | 'kazandi' | 'kilPayi' | 'acikFark' | 'gizli';
export interface Sahne { ad: SahneAdi; sure: number; adimlar: readonly SahneAdimi[] }

/** Başlangıç zamanları sürelerden hesaplanır; aralarda boşluk kalamaz. */
function sahne(ad: SahneAdi, ...l: Omit<SahneAdimi, 't'>[]): Sahne {
  let t = 0; const adimlar = l.map((a) => { const o = { t, ...a }; t = Math.round((t + a.sure) * 100) / 100; return o; });
  return { ad, sure: t, adimlar };
}
const S = M.sahne;
export const SAHNELER: Record<SahneAdi, Sahne> = {
  acilis: sahne('acilis',
    { sure: 1.8, kamera: 'acilisPeron', deniz: null, ece: 'ayakta', kemal: null, is: ['kabinKapisiKapan'] },
    { sure: 2.2, kamera: 'acilisPeron', deniz: 'kos', ece: 'elSalla', kemal: null, is: ['kabinKalk'] },
    { sure: 2.4, kamera: 'acilisTelefon', deniz: 'ayakta', ece: 'telefon', kemal: null, altyazi: { kim: 'ece', metin: S.sonKabin }, is: ['telefonTitre'] },
    { sure: 1.6, kamera: 'acilisTelefon', deniz: 'ayakta', ece: 'telefon', kemal: null, altyazi: { kim: 'deniz', metin: S.yavas } },
    { sure: 1.2, kamera: 'acilisKizak', deniz: 'kizakTut', ece: null, kemal: null, altyazi: { kim: 'ece', metin: S.sakin } },
    { sure: 1.2, kamera: 'acilisKizak', deniz: 'kizakTut', ece: null, kemal: null },
    { sure: 1.6, kamera: 'acilisKizak', deniz: 'surus', ece: null, kemal: null, altyazi: { kim: 'deniz', metin: S.asagida }, is: ['surusKamerasinaGec'] }),
  kazandi: sahne('kazandi',
    { sure: 3, kamera: 'sonDurus', deniz: 'surus', ece: null, kemal: null, is: ['karPuskur'] },
    { sure: 2.2, kamera: 'sonKabin', deniz: 'sevin', ece: 'ayakta', kemal: 'ayakta', is: ['kabinGel'] },
    { sure: 1.6, kamera: 'sonKabin', deniz: 'ayakta', ece: 'yuru', kemal: 'ayakta', is: ['kabinKapisiAc'] },
    { sure: 2.3, kamera: 'sonKabin', deniz: 'ayakta', ece: 'ayakta', kemal: 'ayakta', altyazi: { kim: 'ece', metin: S.yarinBen } },
    { sure: 2.4, kamera: 'sonKabin', deniz: 'ayakta', ece: 'ayakta', kemal: 'yuru', altyazi: { kim: 'kemal', metin: S.yarinKapali } },
    { sure: 3, kamera: 'sonKizak', deniz: 'ayakta', ece: 'ayakta', kemal: 'ayakta', altyazi: { kim: 'kemal', metin: S.yadigarMi } }),
  kilPayi: sahne('kilPayi',
    { sure: 2.4, kamera: 'sonDurus', deniz: 'surus', ece: 'otur', kemal: null, is: ['karPuskur', 'salepBardaklari'] },
    { sure: 2.4, kamera: 'sonMerdiven', deniz: 'yorgun', ece: 'otur', kemal: null },
    { sure: 3.2, kamera: 'sonMerdiven', deniz: 'yorgun', ece: 'otur', kemal: null, altyazi: { kim: 'ece', metin: S.seninki } }),
  acikFark: sahne('acikFark',
    { sure: 3, kamera: 'sonKaranlik', deniz: 'surus', ece: 'uyu', kemal: null, is: ['istasyonIsiklariSon'] },
    { sure: 2.4, kamera: 'sonMerdiven', deniz: 'yorgun', ece: 'uyu', kemal: null },
    { sure: 3.2, kamera: 'sonMerdiven', deniz: 'yorgun', ece: 'uyu', kemal: null, altyazi: { kim: 'ece', metin: S.bahar } }),
  // Fotoğrafın arkasındaki yazı görüntünün içindedir; metni M.sahne.foto, okunurluk için arayüz de gösterebilir.
  gizli: sahne('gizli',
    { sure: 3, kamera: 'sonDurus', deniz: 'surus', ece: null, kemal: null, is: ['karPuskur'] },
    { sure: 3.4, kamera: 'gizliKizak', deniz: null, ece: null, kemal: null, is: ['kilimKalk', 'muzikTam'] },
    { sure: 3.4, kamera: 'gizliFoto', deniz: null, ece: null, kemal: null },
    { sure: 5, kamera: 'gizliFoto', deniz: null, ece: null, kemal: null, is: ['fotoCevir'] }),
};
/** Etkin adım; sahne bittiyse null. */
export function adimBul(s: Sahne, t: number): SahneAdimi | null {
  for (const a of s.adimlar) if (t < a.t + a.sure) return a;
  return null;
}
/** Tam İniş ya da bölüm sonunda oynatılacak son. fark: sn, >0 oyuncu önde. */
export const sonSec = (fark: number, gizli: boolean): SahneAdi => (fark >= 0 ? (gizli ? 'gizli' : 'kazandi') : fark > -3 ? 'kilPayi' : 'acikFark');
