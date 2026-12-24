/** Kasaba ligi: sunucusuz rakipler. Süreler tools/lig.sh ile bot sürüşlerinden ölçülüp tabloya yazılır. */
import type { LigDurum, Rakip } from '../contracts/ek';
import type { BolumId } from '../contracts/types';
import { ESIK } from './madalya';
import TABLO from './lig-tablo.json';

/** Yavaştan hızlıya: ad, unvan, geçilince söylediği */
const KASABALI: readonly (readonly [string, string, string])[] = [
  ['Nermin', 'Komşu teyze', 'Ben manzaraya bakıyordum, sayılmaz.'],
  ['Nuri', 'Fırıncı', 'Aklım fırındaki ekmekteydi.'],
  ['Sevim', 'Postacı', 'Bugün çanta ağırdı, yemin ederim.'],
  ['Yusuf', 'Bakkal', 'Deftere yazdım: bana bir yarış borcun var.'],
  ['Aysel', 'Öğretmen', 'Aferin. Yarın tahtada anlatırsın.'],
  ['Hasan', 'Muhtar', 'Bunu tutanağa geçirmesek olmaz mı?'],
  ['Can', 'Ece\'nin kuzeni', 'Kızağımın bağcığı çözüktü. Evet, bağcığı var.'],
  ['Hatice', 'Sütçü', 'Güğümler boş olsaydı görürdün.'],
  ['Salih', 'Teleferikçi', 'Ben aslında yukarı çıkan taraftayım.'],
  ['Dede', '1974 rekortmeni', 'Eh, o rekor bana yeterince arkadaşlık etti.'],
];
/** Dede'nin süresi madalya rekorunun kendisidir: ligde Dede'yi geçen, rekoru da almış olur. */
function sureler(mod: BolumId): number[] {
  const l: number[] = TABLO[mod];
  return [...l, Math.floor(Math.min(ESIK[mod][3], l[l.length - 1] - 0.2) * 100) / 100];
}
const gecti = (enIyi: number | null, sure: number) => enIyi !== null && enIyi <= sure;

export function ligDurum(mod: BolumId, enIyi: number | null): LigDurum {
  const rakipler: Rakip[] = sureler(mod).map((sure, i) => { const [ad, unvan, soz] = KASABALI[i]; return { ad, unvan, soz, sure, gecildi: gecti(enIyi, sure) }; });
  return { mod, rakipler, sira: 1 + rakipler.filter((r) => !r.gecildi).length, siradaki: rakipler.find((r) => !r.gecildi) ?? null };
}
/** once: koşudan önceki en iyi, simdi: bu koşunun süresi. Yalnız bu koşuyla ilk kez geçilenler, yavaştan hızlıya. */
export const ligGecilen = (mod: BolumId, once: number | null, simdi: number): Rakip[] => ligDurum(mod, simdi).rakipler.filter((r) => r.gecildi && !gecti(once, r.sure));
