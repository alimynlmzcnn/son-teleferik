import type { Madalya, YarisModu } from '../contracts/ilerleme';
import tablo from './madalya-tablo.json';

export const MADALYA_ADI: Record<Madalya, string> = { 0: '', 1: 'Bronz', 2: 'Gümüş', 3: 'Altın', 4: 'Dedenin rekoru' };
/** Bölüm başına bronz, gümüş, altın ve dede süresi (sn). Sıra gevşekten sıkıya. Tablo tools/madalya.sh ölçümüyle üretilir. */
const { _olcum: _, ...esikTablo } = tablo;
export const ESIK = esikTablo as unknown as Record<YarisModu, readonly [number, number, number, number]>;
/** Ölçümün dayanağı (yalnız denetim ve rapor için) */
export const MADALYA_OLCUM = tablo._olcum as unknown as Record<YarisModu, Record<string, number>>;

export function madalyaBul(mod: YarisModu, sure: number): Madalya {
  const e = ESIK[mod];
  if (!e || !Number.isFinite(sure)) return 0;
  let m = 0;
  for (const x of e) if (sure <= x) m++;
  return m as Madalya;
}
/** Bir üst madalya ve ona kalan süre; en üstteyse null */
export function sonrakiMadalya(mod: YarisModu, sure: number): { madalya: Madalya; kalan: number } | null {
  const m = madalyaBul(mod, sure); return m === 4 ? null : { madalya: (m + 1) as Madalya, kalan: sure - ESIK[mod][m] };
}
