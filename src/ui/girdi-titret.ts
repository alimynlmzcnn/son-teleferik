import type { PuanTuru } from '../contracts/ilerleme';
import type { OlayTuru } from '../contracts/types';

/** Titreşim deseni: açık/kapalı süreleri ms (telefon), guc: oyun kolu motoru 0..1. */
export interface Titret { desen: number[]; guc: number }

const jetonBakir: Titret = { desen: [8], guc: 0.2 };
const jetonDolgun: Titret = { desen: [12], guc: 0.3 };
const jetonAltin: Titret = { desen: [16], guc: 0.4 };
/** Kademe k (1..3): üç vuruş, her kademede biraz daha uzun ve sert. */
const kademe: readonly Titret[] = [1, 2, 3].map((k) => ({ desen: [6 + 3 * k, 40, 9 + 4 * k, 40, 12 + 5 * k], guc: 0.15 + 0.1 * k }));
const turbo: readonly Titret[] = [1, 2, 3].map((k) => ({ desen: [90 + 15 * k], guc: 0.5 + 0.1 * k }));
const kilPayi: Titret = { desen: [18], guc: 0.4 };
const numara: Titret = { desen: [22, 45, 22], guc: 0.7 };
const kardanAdam: Titret = { desen: [28], guc: 0.5 };
const kaza: Titret = { desen: [150], guc: 1 };

/** Kıl payı: yakın geçiş olayında mesafe 0,22 m'den azsa. */
const KIL_PAYI_ESIK = 0.22;

/**
 * Olay türü ve değerinden titreşim deseni. Bilinmeyen ya da sessiz olaylarda null.
 * Dizi nesneleri önceden kurulur; her karede yeni dizi üretilmez.
 */
export function titretDeseni(tur: OlayTuru | PuanTuru, deger: number): Titret | null {
  switch (tur) {
    case 'jeton': return deger >= 25 ? jetonAltin : deger >= 5 ? jetonDolgun : jetonBakir;
    case 'sarj': return kademe[clampK(deger) - 1];
    case 'turbo': return turbo[clampK(deger) - 1];
    case 'yakinGecis': return deger < KIL_PAYI_ESIK ? kilPayi : null;
    case 'kilpayi': return kilPayi;
    case 'numara': return numara;
    case 'kardanadam': return kardanAdam;
    case 'kaza': return kaza;
    default: return null;
  }
}

/** Aynı karede birden çok titreşim gelirse en güçlüsü (eşitlikte uzunu) kazanır. */
export function oncelikli(liste: readonly Titret[]): Titret | null {
  let en: Titret | null = null, enSure = 0;
  for (const t of liste) {
    const sure = t.desen.reduce((a, b) => a + b, 0);
    if (!en || t.guc > en.guc || (t.guc === en.guc && sure > enSure)) { en = t; enSure = sure; }
  }
  return en;
}

function clampK(k: number): 1 | 2 | 3 {
  return k >= 3 ? 3 : k <= 1 ? 1 : 2;
}
