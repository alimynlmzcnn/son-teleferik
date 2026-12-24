import type { Rampa } from '../contracts/ilerleme';
import { kar01 } from '../core/rng';

/** Kar rampaları, s'ye göre sıralı. Tek kaynak budur: yüksekliği arazi.ts, jeton yaylarını jeton.ts buradan okur. */
export const RAMPALAR: readonly Rampa[] = [
  { s: 204, u: -1.4, boy: 4.5, en: 4, yuk: 1.2 },
  { s: 516, u: 1.4, boy: 4.5, en: 4, yuk: 1.1 },
  { s: 1576, u: 0.6, boy: 4.5, en: 3.2, yuk: 1.1 },
  { s: 1940, u: -0.6, boy: 5, en: 3.2, yuk: 0.9 },
  { s: 2692, u: -0.4, boy: 5.5, en: 2.4, yuk: 1.3 },
  { s: 3732, u: 0, boy: 5, en: 3, yuk: 1.3 },
];

/** Dudağın ardı: kısa bir omuz, sonra inişi dikleştirip vuruşu yumuşatan uzun etek (m) */
const ARKA = 4, ETEK = 0.3, ETEK_BAS = 9, ETEK_SON = 22;

/** Rampanın (s, u) noktasında düz yamaca eklediği yükseklik */
export function rampaYuksekligi(s: number, u: number): number {
  for (const r of RAMPALAR) {
    const m = s - r.s;
    if (m <= -r.boy || m >= ETEK_SON) continue;
    // Yanlar 1,4 m'de söner: 0,5 m ızgarada testere dişi olmaz.
    const yan = 1 - kar01(r.en / 2 - 0.5, r.en / 2 + 0.9, Math.abs(u - r.u));
    if (yan <= 0) continue;
    // Girişte de dudakta da kırık yok: ortadaki dik yüz fırlatır, yuvarlak dudak jeton yayını gerçek uçuşa yakın tutar.
    if (m <= 0) return yan * r.yuk * kar01(-r.boy, 0, m);
    return yan * r.yuk * ((1 - ETEK) * (1 - kar01(0, ARKA, m)) + ETEK * (1 - kar01(ETEK_BAS, ETEK_SON, m)));
  }
  return 0;
}
