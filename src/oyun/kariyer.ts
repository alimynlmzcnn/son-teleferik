import type { KariyerSatiri } from '../contracts/ek';
import type { KosuOzeti, YarisModu } from '../contracts/ilerleme';
import { BOLUMLER, TOPLAM } from '../track/parkur';
import { kayitOku, kayitYaz, nesne, sayi } from '../ui/kayit';

const boy = (m: YarisModu) => { const b = BOLUMLER.find((x) => x.id === m); return b ? b.s1 - b.s0 : TOPLAM; };
const virgul = (n: number) => n.toFixed(1).replace('.', ',');
const yol = (m: number) => (m < 1000 ? `${Math.round(m)} m` : `${virgul(m / 1000)} km`);
function havada(sn: number) {
  if (sn < 60) return `${sn && sn < 10 ? virgul(sn) : Math.floor(sn)} sn`;
  return `${Math.floor(sn / 60)} dk ${Math.floor(sn % 60)} sn`;
}

/** Bütün inişlerin toplamı. Kendi kaydını tutar. */
export class Kariyer {
  private k: { yol: number; inis: number; kazanma: number; zincir: number; hiz: number; adam: number; hava: number };
  constructor() {
    const v = nesne(kayitOku('kariyer')), inis = Math.floor(sayi(v.inis, 0));
    // Kazanma inişi geçemez; bozuk kayıt yüzde yüzün üstünü göstermesin
    this.k = { yol: sayi(v.yol, 0), inis, kazanma: Math.min(inis, Math.floor(sayi(v.kazanma, 0))), zincir: Math.floor(sayi(v.zincir, 0)), hiz: sayi(v.hiz, 0), adam: Math.floor(sayi(v.adam, 0)), hava: sayi(v.hava, 0) };
  }
  /** Koşu sonunda bir kez */
  isle(o: KosuOzeti) {
    const k = this.k;
    if (o.bitti) { k.inis++; k.yol += boy(o.mod); if (o.kazandi) k.kazanma++; }
    k.zincir = Math.max(k.zincir, sayi(o.enKombo, 0)); k.hiz = Math.max(k.hiz, sayi(o.enHiz, 0)); k.adam += sayi(o.kardanadam, 0); k.hava += sayi(o.hava, 0);
    kayitYaz('kariyer', k);
  }
  satirlar(): KariyerSatiri[] {
    const k = this.k, s = (ad: string, deger: string) => ({ ad, deger });
    return [
      s('Toplam yol', yol(k.yol)), s('İniş', `${k.inis}`), s('Kabini geçme', k.inis ? `%${Math.round((100 * k.kazanma) / k.inis)}` : 'henüz yok'),
      s('En uzun zincir', `${k.zincir} halka`), s('En yüksek hız', `${Math.round(k.hiz * 3.6)} km/sa`), s('Devrilen kardan adam', `${k.adam}`), s('Havada geçen süre', havada(k.hava)),
    ];
  }
}
