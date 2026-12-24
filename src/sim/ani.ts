import type { Ani } from '../contracts/ek';
import type { KizakDurum, Olay } from '../contracts/types';
import { kis } from '../core/rng';
import { ANI_METINLERI } from '../hikaye/ani';
import { yukseklik } from '../track/arazi';
import { yandan, yolda } from '../track/parkur';
import { kayitOku, kayitYaz } from '../ui/kayit';
import { dunyaKur } from '../world/yerlesim';
import { engelUzakligi, PAY } from './jeton';

const BOY = 0.7;
/** Toplama yarıçapı (m) */
export const ANI_YARICAP = 1.3;
/** Parkur sırasıyla [s, taraf]. taraf 0: virajın dışı. Sabit taraf, ipucundaki nesnenin durduğu yandır. */
const YERLER: readonly (readonly [number, -1 | 0 | 1])[] = [
  [234, 0], [510, 1], [956, 0], [1290, 0], [1434, 1], [1962, 0],
  [2362, 0], [2768, 1], [2832, 0], [3228, 0], [3486, 0], [3732, 0],
];

/** Usta botun izlediği çizgi (sim/surucu.ts); zarf bunun uzağında durur */
export function idealU(s: number): number {
  let k = 0;
  for (let i = 0; i < 26; i += 4) k += yolda(s + i).egrilik / 7;
  return kis(k * 34, -1, 1) * 0.85 * (yolda(s).en / 2 - 1.1);
}

interface Konum { u: number; x: number; y: number; z: number }
let konumlar: Konum[] | null = null;
function kur(): Konum[] {
  const { engeller, nesneler } = dunyaKur();
  return YERLER.map(([s, taraf], i) => {
    // Odunların yanı yerleşimde rastgele: ipucu doğru kalsın diye yığından okunur
    const odun = i === 6 ? nesneler.find((n) => n.tur === 'odun' && Math.abs(n.s - s) < 30) : undefined;
    const yan = odun ? Math.sign(odun.u) : taraf || -Math.sign(idealU(s)) || 1;
    let u = yan * (yolda(s).en / 2 - 0.45);
    // Yalnız zarfın değil, yaklaşma şeridinin de engelsiz olması gerekir
    const kapali = () => {
      for (let t = s - 8; t <= s + 3; t++) { const q = yandan(t, u); if (engeller.some((e) => engelUzakligi(e, q.x, q.z) < PAY)) return true; }
      return false;
    };
    for (let k = 0; k < 24 && kapali(); k++) u -= yan * 0.25;
    const q = yandan(s, u);
    return { u, x: q.x, y: yukseklik(q.x, q.z) + BOY, z: q.z };
  });
}
const konum = (i: number) => (konumlar ??= kur())[i];

/** Metinler hemen hazır; yerler dünyayı istediği için ilk okunduğunda kurulur. */
export const ANILAR: readonly Ani[] = ANI_METINLERI.map((m, id) => ({
  id, s: YERLER[id][0], ...m,
  get u() { return konum(id).u; }, get x() { return konum(id).x; }, get y() { return konum(id).y; }, get z() { return konum(id).z; },
}));

const KAYIT = 'ani';
/** Albüm koşular arasında kalır; `yeni` yalnız bu koşunundur. */
export class AniSim {
  yeni: number[] = [];
  bulunan: Set<number>;
  constructor() {
    const k = kayitOku(KAYIT);
    this.bulunan = new Set(Array.isArray(k) ? k.filter((v): v is number => Number.isInteger(v) && v >= 0 && v < ANILAR.length) : []);
  }
  sifirla() { this.yeni.length = 0; }
  /** Sabit adımda, KizakSim.adim'dan sonra */
  kontrol(d: KizakDurum, ol: Olay[]) {
    for (let i = 0; i < ANILAR.length; i++) {
      const a = ANILAR[i];
      if (Math.abs(a.s - d.s) > 4 || this.bulunan.has(i)) continue;
      const dx = a.x - d.x, dz = a.z - d.z;
      if (dx * dx + dz * dz > ANI_YARICAP * ANI_YARICAP || Math.abs(a.y - d.y - 0.6) > 1.4) continue;
      this.bulunan.add(i); this.yeni.push(i); kayitYaz(KAYIT, [...this.bulunan]);
      // Olay türü sözleşmeye eklenene kadar (rapordaki istek) dönüştürülür
      ol.push({ tur: 'ani' as Olay['tur'], t: d.t, deger: i, x: a.x, y: a.y, z: a.z, no: i });
    }
  }
}
