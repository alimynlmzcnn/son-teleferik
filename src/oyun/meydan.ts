import type { Meydan, YarisModu } from '../contracts/ilerleme';

// #m=1.<bölüm>.<süre ms>.<puan>.<ad>.<hayalet>.<sağlama>: sayılar 36 tabanında, ad UTF-8 + adres güvenli base64.
const MODLAR: readonly YarisModu[] = ['zirve', 'orman', 'koy', 'sehir', 'tam'];
const BICIM = /^#m=1\.([a-z]{1,5})\.([0-9a-z]{1,4})\.([0-9a-z]{1,5})\.([A-Za-z0-9_-]{0,86})\.([A-Za-z0-9_-]{0,6000})\.([0-9a-z]{1,7})$/;
const EN_UZUN = 6200, AD_BOYU = 16, SURE_EN_AZ = 20, SURE_EN_COK = 900, PUAN_EN_COK = 1e7;
const HAYALET = /^[A-Za-z0-9_-]{0,6000}$/;

/** FNV-1a. Sağlama yalnız yarım ya da bozulmuş bağlantıyı yakalar; sahteciliğe karşı koruma değildir. */
export function ozet32(s: string): number { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193); return h >>> 0; }
/** Yalnız Latin harfi, rakam ve tek boşluk. Latin dışı "harfler" arasında görünmez olanlar var. */
const temizAd = (ad: string) => Array.from(ad.normalize('NFC').replace(/[^\p{Script=Latin}0-9 ]/gu, '').replace(/ +/g, ' ').trim()).slice(0, AD_BOYU).join('').trim();
const adKodla = (ad: string) => btoa(String.fromCharCode(...new TextEncoder().encode(ad))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
function adCoz(k: string): string | null {
  try {
    const ad = new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(atob(k.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0)));
    return ad === temizAd(ad) ? ad : null;
  } catch { return null; }
}
/** 36 tabanında tek yazımı olan sayı; baştaki sıfır kuşkuludur */
const coz36 = (s: string) => { const n = parseInt(s, 36); return n.toString(36) === s ? n : null; };

/** Meydan okumayı adres parçasına çevirir: "#m=...". Kurala uymayan hayalet bağlantıya girmez. */
export function meydanKodla(m: Meydan): string {
  const g = ['1', m.mod, Math.round(m.sure * 1000).toString(36), Math.round(m.puan).toString(36), adKodla(temizAd(m.ad)), HAYALET.test(m.hayalet) ? m.hayalet : ''].join('.');
  return `#m=${g}.${ozet32(g).toString(36)}`;
}
/** Paylaşılacak adres. Oyun web adresinden açılmadıysa (masaüstü uygulaması) ya da koşu sınır dışıysa null. */
export function meydanBaglantisi(m: Meydan): string | null {
  if (typeof location === 'undefined' || !/^https?:$/.test(location.protocol)) return null;
  const parca = meydanKodla(m);
  return meydanOku(parca) ? location.origin + location.pathname + parca : null;
}
/** Adresten okur. Veri güvenilmezdir: boy, tür ve aralık denetlenir, kuşkuluysa null. */
export function meydanOku(parca: string): Meydan | null {
  if (typeof parca !== 'string' || parca.length > EN_UZUN) return null;
  const e = BICIM.exec(parca);
  if (!e) return null;
  const [, mod, sureK, puanK, adK, hayalet, saglama] = e;
  if (ozet32(parca.slice(3, parca.lastIndexOf('.'))).toString(36) !== saglama) return null;
  const ms = coz36(sureK), puan = coz36(puanK), ad = adCoz(adK);
  if (!MODLAR.includes(mod as YarisModu) || ms === null || ms < SURE_EN_AZ * 1000 || ms > SURE_EN_COK * 1000 || puan === null || puan > PUAN_EN_COK || ad === null) return null;
  return { mod: mod as YarisModu, sure: ms / 1000, puan, ad, hayalet };
}
