import { OLAGAN, type GunlukDurum, type GunlukInis, type Kural } from '../contracts/ilerleme';
import type { BolumId } from '../contracts/types';
import { rng } from '../core/rng';
import { M } from '../ui/dil';
import { kayitOku, kayitYaz, nesne, sayi } from '../ui/kayit';
import { ozet32 } from './meydan';

interface Sablon { ad: string; tanim: string; kural: Kural; gok?: string }
const s = (ad: string, tanim: string, k: Partial<Kural>, gok?: string): Sablon => ({ ad, tanim, kural: { ...OLAGAN, ...k }, gok });
/** Takvim sırası. Her gün bir sonrakine geçilir: aynı iniş ancak liste boyu kadar gün sonra döner. */
const SABLONLAR: readonly Sablon[] = [
  s('Buzlu sabah', 'Kızak yana kaçıyor.', { tutus: 0.72, surtunme: 0.8 }, 'sabah'),
  s('Jeton yağmuru', 'Her jeton üç sayılır.', { jeton: 3 }),
  s('Toz kar', 'Kar ağır, tutuş sağlam.', { tutus: 1.15, surtunme: 1.3 }),
  s('Ay ışığı', 'Gece inişi, jetonlar çift.', { jeton: 2 }, 'dolunay'),
  s('Cam gibi', 'Her yer kaygan ve hızlı.', { tutus: 0.68, surtunme: 0.65 }),
  s('Sis denizi', 'Sisin içinde çift jeton.', { jeton: 2 }, 'sis'),
  s('Yağlı kızak', 'Kızak durmak bilmiyor.', { surtunme: 0.6 }),
  s('Tipi günü', 'Kar bastırdı, kızak ağırlaştı.', { surtunme: 1.25 }, 'tipi'),
  s('Pembe şafak', 'Virajlarda tutuş fazla.', { tutus: 1.2 }, 'sabah'),
  s('Kutup gecesi', 'Gök yanıyor, her jeton üç sayılır.', { jeton: 3 }, 'kutup'),
  s('Ayaz', 'Sert kar: hızlı ama oynak.', { tutus: 0.85, surtunme: 0.7 }),
  s('Kara buz', 'Karanlıkta buz, frene güvenme.', { tutus: 0.7 }, 'dolunay'),
  s('Altın saat', 'Jetonlar çift.', { jeton: 2 }),
  s('Puslu sabah', 'Zemin nemli ve kaygan.', { tutus: 0.82 }, 'sis'),
  s('Sıkı tutuş', 'Kızak raydaymış gibi döner.', { tutus: 1.25 }),
  s('Lapa lapa', 'Yumuşak kar, çift jeton.', { tutus: 1.1, surtunme: 1.3, jeton: 2 }, 'tipi'),
  s('Gümüş gece', 'Don tuttu, kızak uçuyor.', { surtunme: 0.7 }, 'dolunay'),
  s('Yumuşak kar', 'Her metre emek ister.', { surtunme: 1.35 }),
  s('Fırtına öncesi', 'Zemin oynak, jetonlar çift.', { tutus: 0.8, jeton: 2 }, 'tipi'),
  s('Cömert dağ', 'Tutuş bol, jetonlar çift.', { tutus: 1.2, jeton: 2 }),
  s('Dedenin gecesi', 'Yeşil ışık altında hızlı kar.', { surtunme: 0.75 }, 'kutup'),
];
const BOLUMLER: readonly BolumId[] = ['zirve', 'orman', 'koy', 'sehir'];
const ODUL = 40, ODUL_ARTISI = 10, ODUL_TAVANI = 7, BOZUK_GUN = 30;

/** Yerel takvim günü, YYYY-AA-GG */
export function bugun(t = new Date()): string { const i = (n: number) => String(n).padStart(2, '0'); return `${t.getFullYear()}-${i(t.getMonth() + 1)}-${i(t.getDate())}`; }
/** Takvim gününün sıra numarası. UTC ile sayılır: yaz saati geçişi gün atlatmaz. Tarih değilse null. */
function gunNo(gun: unknown): number | null {
  const e = typeof gun === 'string' ? /^(\d{4})-(\d\d)-(\d\d)$/.exec(gun) : null;
  return e ? Date.UTC(+e[1], +e[2] - 1, +e[3]) / 864e5 : null;
}
/** Aynı gün herkese aynı iniş. odul serinin ilk günününkidir; sonraki günler gunlukOdul kadar büyür. */
export function gununInisi(gun: string): GunlukInis {
  const n = SABLONLAR.length, x = SABLONLAR[(((gunNo(gun) ?? 0) % n) + n) % n], mod = BOLUMLER[Math.floor(rng(ozet32(gun))() * BOLUMLER.length)];
  return { gun, mod, ad: x.ad, tanim: `${M.bolum[mod].ad}. ${x.tanim}`, kural: x.kural, odul: ODUL, gok: x.gok };
}
export const gunlukOdul = (seri: number) => ODUL + ODUL_ARTISI * (Math.min(Math.max(seri, 1), ODUL_TAVANI) - 1);

/** Kayıt ile istenen gün arasındaki ilişki. fark: kaç gün önce indi; eksi ise saat geri alınmış. */
function oku(gun: string) {
  const k = nesne(kayitOku('gunluk')), a = gunNo(k.gun), b = gunNo(gun);
  let fark = a === null || b === null ? null : b - a;
  // Çok ileri tarihli kayıt (yanlış kurulmuş saat) seriyi yıllarca kilitlemesin
  if (fark !== null && fark < -BOZUK_GUN) fark = null;
  return { fark, seri: fark === null ? 0 : Math.floor(Math.min(sayi(k.seri, 0), 1e5)), enIyi: fark === 0 ? sayi(k.enIyi, 0) || null : null };
}
/** seri: hâlâ sürdürülebilen seri; bir gün kaçtıysa 0 */
export function gunlukDurum(gun: string): GunlukDurum { const d = oku(gun); return { seri: d.fark !== null && d.fark > 1 ? 0 : d.seri, bugun: d.fark === 0, enIyi: d.enIyi }; }
/** Biten günlük koşuyu işler. odul yalnız günün ilk bitirişinde sıfırdan büyüktür. */
export function gunlukIsle(gun: string, sure: number): { seri: number; odul: number } {
  const d = oku(gun);
  if (d.fark !== null && d.fark < 0) return { seri: d.seri, odul: 0 }; // saat geri: kayda dokunma
  const seri = d.fark === 0 ? Math.max(d.seri, 1) : d.fark === 1 ? d.seri + 1 : 1;
  kayitYaz('gunluk', { gun, seri, enIyi: d.enIyi ? Math.min(d.enIyi, sure) : sure });
  return { seri, odul: d.fark === 0 ? 0 : gunlukOdul(seri) };
}
