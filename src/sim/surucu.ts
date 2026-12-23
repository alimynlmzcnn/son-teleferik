import type { Girdi, KizakDurum } from '../contracts/types';
import { kis, rng, type Rng } from '../core/rng';
import { AYAR } from './fizik';
import { OZEL, TOPLAM, TUTUS, yandan, yolda, yuzeyAt } from '../track/parkur';
import { TRAKTOR, traktorYeri } from '../world/yerlesim';

export type Seviye = 'acemi' | 'orta' | 'usta';
interface P { gecikme: number; hata: number; tutus: number; kayma: number; kapan: number; hat: number; ileri: number; plan: number }
const PR: Record<Seviye, P> = {
  acemi: { gecikme: 26, hata: 0.5, tutus: 4.2, kayma: 0, kapan: 9, hat: 0, ileri: 0.62, plan: 0.9 },
  orta: { gecikme: 15, hata: 0.3, tutus: 5.0, kayma: 1.05, kapan: 0.3, hat: 0.15, ileri: 0.55, plan: 0.75 },
  usta: { gecikme: 6, hata: 0, tutus: 5.95, kayma: 1.16, kapan: 1, hat: 0.85, ileri: 0.5, plan: 1.0 },
};
/** Test ve denge için otomatik sürücü. Yalnızca oyuncunun basabildiği girdileri üretir. */
export class Surucu {
  private kuyruk: Girdi[] = []; private r: Rng; private p: P; private sapma = 0; private kayma = false;
  constructor(seviye: Seviye, tohum = 1, private tKoy0 = 0) { this.p = PR[seviye]; this.r = rng(tohum); }
  girdi(d: KizakDurum): Girdi {
    const p = this.p;
    if (this.r() < 0.01) this.sapma = (this.r() - 0.5) * 2 * p.hata;
    // İleri bakış noktası; hat>0 viraj içini kullanır
    const L = 3 + d.hiz * p.ileri, y = yolda(Math.min(d.s + L, TOPLAM + 60));
    let k2 = 0; for (let i = 0; i < 26; i += 4) k2 += yolda(d.s + i).egrilik / 7;
    let u = kis(k2 * 34, -1, 1) * p.hat * (y.en / 2 - 1.1) + this.sapma;
    if (d.s > 2100 && d.s < 3000) {
      const tr = traktorYeri(d.t - this.tKoy0), f = tr.s - d.s; if (f > -4 && f < 34 && tr.s < TRAKTOR.sSon - 4) u = -y.en / 2 + 1.0;
    }
    // Park etmiş araçlardan uzak dur
    if (d.s > 2990) u = kis(u, -(y.en / 2 - 1.9), y.en / 2 - 1.9);
    if (d.s > 3000 && d.s < 3730) u *= 0.6;
    const h = yandan(Math.min(d.s + L, TOPLAM + 60), u);
    const dx = h.x - d.x, dz = h.z - d.z, uz = Math.hypot(dx, dz);
    let a = Math.atan2(dx, -dz) - d.hareketYonu; while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI;
    const istek = (2 * Math.sin(a) * d.hiz * d.hiz) / uz; // saf takip
    const tut = TUTUS[yuzeyAt(d.s, d.u)];
    // Önümüzdeki virajlar için hız sınırı
    let asim = -9, kaymaGerek = false, duz = true;
    for (let m = 0; m < 46; m += 3) {
      const q = yolda(d.s + m), kk = Math.abs(q.egrilik); if (kk > 0.012 && m < 30) duz = false;
      if (kk < 0.004) continue;
      const v = Math.sqrt((p.kayma ? AYAR.tutusKayma * p.plan : p.tutus) / kk), izin = Math.sqrt(v * v + 2 * 3 * m);
      asim = Math.max(asim, d.hiz - izin);
      if (m < 5 && d.hiz * d.hiz * kk > p.tutus * tut) kaymaGerek = true;
    }
    if (p.kayma) this.kayma = this.kayma ? Math.abs(istek) > p.tutus * 0.8 * tut || kaymaGerek : (kaymaGerek || Math.abs(istek) > p.tutus * p.kayma * tut) && Math.abs(istek) > 2;
    const g: Girdi = {
      yon: kis(istek / (this.kayma ? AYAR.tutusKayma : AYAR.tutus) / tut, -1, 1),
      kapan: !this.kayma && asim < (p.kapan === 1 ? -0.6 : -2.2) && (duz || p.kapan === 1) && (p.kapan > 5 ? false : d.s % 100 < p.kapan * 100) && Math.abs(istek) < (p.kapan === 1 ? 4.2 : 3),
      kay: this.kayma, fren: asim > 0.2 || (p.kayma === 0 && d.hiz > 13.5),
    };
    if (!d.basladi) return { yon: 0, kapan: true, kay: false, fren: false };
    this.kuyruk.push(g);
    return this.kuyruk.length > p.gecikme ? this.kuyruk.shift()! : { yon: 0, kapan: false, kay: false, fren: false };
  }
}
void OZEL;
