import type { KizakDurum, Olay } from '../contracts/types';
import { kis, rng } from '../core/rng';
import { yukseklik } from '../track/arazi';
import { BOLUMLER, OZEL, yandan, yolda } from '../track/parkur';
import { RAMPALAR } from '../track/rampa';
import { dunyaKur, TRAKTOR } from '../world/yerlesim';
import { engelUzakligi, jetonlar } from './jeton';

export interface KardanAdam { no: number; s: number; x: number; y: number; z: number; yon: number }
/** Vuruş yarıçapı (m) */
export const VURUS = 0.95;
/** Vuruş çemberinin kenarı ideal çizgiden yarım metre dışarıda: devirmek küçük ve bilerek bir sapma ister */
export const SAPMA = VURUS + 0.5;
const ADET = 5;
/** Görülmeden gelinen yerler: sırt, boğaz, oluk, dere, boşluk inişi, merdiven ve traktör */
const YASAK: readonly (readonly [number, number])[] = [
  [OZEL.sirt - 20, OZEL.sirt + 60], [OZEL.kayaBogazi[0] - 15, OZEL.kayaBogazi[1] + 10], [OZEL.oluk[0] - 15, OZEL.oluk[1] + 10],
  [OZEL.dere[0] - 15, OZEL.dere[1] + 10], [OZEL.bosluk[0] - 25, OZEL.bosluk[1] + 45], [OZEL.merdiven[0] - 15, OZEL.merdiven[1] + 30], [TRAKTOR.s0 - 30, TRAKTOR.sSon + 40],
];

/** Usta sürücünün izlediği çizginin merkezden uzaklığı (m, sağa pozitif) */
export function idealU(s: number): number {
  let k = 0;
  for (let i = 0; i < 26; i += 4) k += yolda(s + i).egrilik / 7;
  return kis(k * 34, -1, 1) * 0.85 * (yolda(s).en / 2 - 1.1);
}

/** 30 m geriden bakan kızakçı, arada tümsek olmadan görüyor mu */
function gorunur(s: number, x: number, z: number): boolean {
  const g = yandan(s - 30, idealU(s - 30)), gx = g.x, gz = g.z, g0 = yukseklik(gx, gz) + 1.1, g1 = yukseklik(x, z) + 0.8;
  for (let t = 0.15; t < 0.9; t += 0.15) if (yukseklik(gx + (x - gx) * t, gz + (z - gz) * t) > g0 + (g1 - g0) * t) return false;
  return true;
}

function kur(): KardanAdam[] {
  const engeller = dunyaKur().engeller, J = jetonlar(), l: KardanAdam[] = [];
  BOLUMLER.forEach((b, bn) => {
    const r = rng(5200 + bn * 131), bas = b.s0 + (bn ? 40 : 150), son = b.s1 - 90, dilim = (son - bas) / ADET;
    for (let i = 0; i < ADET; i++) {
      let en = 1e9, iyi: Omit<KardanAdam, 'no'> | null = null;
      const taraf = r() < 0.5 ? -1 : 1;
      for (let s = bas + i * dilim; s < bas + (i + 1) * dilim; s += 3) {
        if (YASAK.some(([a, c]) => s > a && s < c) || RAMPALAR.some((p) => s > p.s - p.boy - 6 && s < p.s + 45)) continue;
        if (l.length && s - l[l.length - 1].s < 60) continue;
        const p = yolda(s), egri = Math.abs(p.egrilik) + Math.abs(yolda(s - 20).egrilik);
        for (const yan of [taraf, -taraf]) {
          const u = idealU(s) + yan * SAPMA;
          if (Math.abs(u) > p.en / 2 - 0.7) continue;
          const q = yandan(s, u), x = q.x, z = q.z;
          // Düzlük ve açık alan öne geçer; küçük bir rastgelelik aralıkların tekdüze olmasını önler
          const puan = egri * 40 + r() + (yan === taraf ? 0 : 0.3);
          if (puan >= en || engeller.some((e) => engelUzakligi(e, x, z) < 1.4) || J.some((j) => Math.abs(j.s - s) < 4 && (j.x - x) ** 2 + (j.z - z) ** 2 < 1.2) || !gorunur(s, x, z)) continue;
          en = puan; iyi = { s, x, y: yukseklik(x, z), z, yon: p.yon + Math.PI };
        }
      }
      if (iyi) l.push({ no: l.length, ...iyi });
    }
  });
  // İki uzun açıklığa (orman girişi, köy sonu) birer tane daha; çizginin yanındadır, çizgiyi değiştirmez.
  for (const [bas, son] of [[1090, 1140], [2900, 2945]]) {
    ara: for (let s = bas; s < son; s += 2) for (const yan of [1, -1]) {
      const p = yolda(s), u = idealU(s) + yan * SAPMA;
      if (Math.abs(u) > p.en / 2 - 0.7) continue;
      const { x, z } = yandan(s, u);
      if (engeller.some((e) => engelUzakligi(e, x, z) < 1.4) || J.some((j) => Math.abs(j.s - s) < 4 && (j.x - x) ** 2 + (j.z - z) ** 2 < 1.2) || !gorunur(s, x, z)) continue;
      l.push({ no: 0, s, x, y: yukseklik(x, z), z, yon: p.yon + Math.PI });
      break ara;
    }
  }
  return l.sort((a, b) => a.s - b.s).map((k, no) => ({ ...k, no }));
}

let liste: KardanAdam[] | null = null;
/** Yola dikilmiş kardan adamlar, s'ye göre sıralı. Çarpınca dağılır; kaza sayılmaz. */
export function kardanAdamlar(): readonly KardanAdam[] { return (liste ??= kur()); }

/** Bir koşunun kardan adamları. Tekrarlanabilir: yalnız kızağın durumuna bakar. */
export class KardanAdamSim {
  /** Kurulum dünyayı ister; ilk kullanımda yapılır ki yükleme ekranı beklemesin. */
  get liste() { return kardanAdamlar(); }
  devrik = new Uint8Array(64); sayi = 0;
  sifirla() { this.devrik.fill(0); this.sayi = 0; }
  /** Sabit adımda, KizakSim.adim'dan sonra. Dağılan her kardan adam için ol listesine 'kardanadam' olayı ekler. */
  kontrol(d: KizakDurum, ol: Olay[]) {
    if (d.kaza || d.hiz < 3) return;
    for (const k of this.liste) {
      if (k.s < d.s - 3 || this.devrik[k.no]) continue; if (k.s > d.s + 3) break;
      if ((k.x - d.x) ** 2 + (k.z - d.z) ** 2 > VURUS * VURUS || d.y > k.y + 1.6) continue;
      this.devrik[k.no] = 1; this.sayi++; d.hiz *= 0.97; ol.push({ tur: 'kardanadam', t: d.t, deger: d.hiz, x: k.x, y: k.y, z: k.z, no: k.no });
    }
  }
}
