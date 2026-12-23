import type { BolumId } from '../contracts/types';
import type { Kalite } from '../contracts/sahne';

export type Mod = BolumId | 'tam';
export const MODLAR: readonly Mod[] = ['zirve', 'orman', 'koy', 'sehir', 'tam'];
export type Eylem = 'sol' | 'sag' | 'kapan' | 'fren' | 'kay' | 'yeniden' | 'bolumSec' | 'klip' | 'gizle' | 'duraklat';
/** Değerler KeyboardEvent.code; klavye düzeninden bağımsızdır. */
export type Tuslar = Record<Eylem, string[]>;
export type KaliteSecimi = 'otomatik' | Kalite;
export const KALITELER: readonly KaliteSecimi[] = ['otomatik', 'dusuk', 'orta', 'yuksek', 'sinematik'];

export interface Ayarlar {
  kalite: KaliteSecimi;
  kameraYatma: boolean; sarsinti: boolean;
  bulaniklik: number; // 0..1
  buyukYazi: boolean; yuksekKontrast: boolean; renkKoru: boolean;
  ses: { genel: number; muzik: number; efekt: number }; // 0..1
  tuslar: Tuslar;
}
export interface Rekor {
  sure: number; puan: number;
  temiz: boolean; // en az bir kez kazasız ve kabinden önce bitirildi (gizli son için)
}
type Rekorlar = Partial<Record<Mod, Rekor>>;

export const varsayilanTuslar = (): Tuslar => ({
  sol: ['ArrowLeft', 'KeyA'], sag: ['ArrowRight', 'KeyD'], kapan: ['ArrowUp', 'KeyW'], fren: ['ArrowDown', 'KeyS'], kay: ['Space'],
  yeniden: ['KeyR'], bolumSec: ['KeyN'], klip: ['KeyC'], gizle: ['KeyH'], duraklat: ['Escape'],
});
const azHareket = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
export function varsayilanAyarlar(): Ayarlar {
  const az = azHareket();
  return {
    kalite: 'otomatik', kameraYatma: !az, sarsinti: !az, bulaniklik: az ? 0 : 0.5,
    buyukYazi: false, yuksekKontrast: typeof matchMedia === 'function' && matchMedia('(prefers-contrast: more)').matches, renkKoru: false,
    ses: { genel: 0.8, muzik: 0.7, efekt: 0.9 }, tuslar: varsayilanTuslar(),
  };
}

const ONEK = 'son-teleferik:1:';
/** Saklama kapalıysa bile oturum boyunca değerler burada yaşar. */
const bellek = new Map<string, string>();
function al(ad: string): unknown {
  let h: string | null | undefined = bellek.get(ad);
  if (h === undefined) { try { h = localStorage.getItem(ONEK + ad); } catch { h = null; } }
  if (!h) return null;
  try { return JSON.parse(h); } catch { return null; }
}
function yaz(ad: string, v: unknown) {
  const h = JSON.stringify(v);
  bellek.set(ad, h);
  try { localStorage.setItem(ONEK + ad, h); } catch { /* gizli kip veya dolu kota: bellekteki kopya yeter */ }
}

const nesne = (v: unknown): Record<string, unknown> => (v && typeof v === 'object' ? (v as Record<string, unknown>) : {});
const oran = (v: unknown, y: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : y);
const evet = (v: unknown, y: boolean) => (typeof v === 'boolean' ? v : y);

/** Eksik veya bozuk alanlar varsayılana döner. */
export function ayarlariOku(): Ayarlar {
  const v = varsayilanAyarlar(), k = nesne(al('ayar')), s = nesne(k.ses), t = nesne(k.tuslar);
  for (const e of Object.keys(v.tuslar) as Eylem[]) {
    const l = t[e];
    if (Array.isArray(l) && l.length && l.every((x) => typeof x === 'string')) v.tuslar[e] = l as string[];
  }
  return {
    kalite: KALITELER.includes(k.kalite as KaliteSecimi) ? (k.kalite as KaliteSecimi) : v.kalite,
    kameraYatma: evet(k.kameraYatma, v.kameraYatma), sarsinti: evet(k.sarsinti, v.sarsinti), bulaniklik: oran(k.bulaniklik, v.bulaniklik),
    buyukYazi: evet(k.buyukYazi, v.buyukYazi), yuksekKontrast: evet(k.yuksekKontrast, v.yuksekKontrast), renkKoru: evet(k.renkKoru, v.renkKoru),
    ses: { genel: oran(s.genel, v.ses.genel), muzik: oran(s.muzik, v.ses.muzik), efekt: oran(s.efekt, v.ses.efekt) },
    tuslar: v.tuslar,
  };
}
export const ayarlariYaz = (a: Ayarlar) => yaz('ayar', a);

export function rekorOku(mod: Mod): Rekor | null {
  const r = nesne(nesne(al('rekor'))[mod]);
  return typeof r.sure === 'number' && r.sure > 0 ? { sure: r.sure, puan: typeof r.puan === 'number' ? r.puan : 0, temiz: r.temiz === true } : null;
}
/** Koşuyu işler; yeni en iyi süre ise true döner. */
export function rekorYaz(mod: Mod, k: { sure: number; puan: number; kaza: number; kazandi: boolean }): boolean {
  const e = rekorOku(mod), yeni = !e || k.sure < e.sure, hepsi = nesne(al('rekor')) as Rekorlar;
  hepsi[mod] = { sure: e ? Math.min(e.sure, k.sure) : k.sure, puan: Math.max(e?.puan ?? 0, k.puan), temiz: (e?.temiz ?? false) || (k.kaza === 0 && k.kazandi) };
  yaz('rekor', hepsi);
  return yeni;
}
/** Gizli son: dört bölüm de (ayrı ayrı ya da Tam İniş'te) kazasız ve kabinden önce bitirildi. */
export const gizliSonAcik = () => !!rekorOku('tam')?.temiz || (['zirve', 'orman', 'koy', 'sehir'] as const).every((m) => rekorOku(m)?.temiz);
