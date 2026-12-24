import type { Girdi, KizakDurum } from '../contracts/types';
import { kis, rng, type Rng } from '../core/rng';
import { AYAR, DT, G, TURBO } from './fizik';
import { yukseklik } from '../track/arazi';
import { ORNEK, TOPLAM, TUTUS, yandan, yolda, yuzeyAt } from '../track/parkur';
import { RAMPALAR } from '../track/rampa';
import { TRAKTOR, traktorYeri } from '../world/yerlesim';

export type Seviye = 'acemi' | 'orta' | 'usta';
/**
 * gecikme: tepki (adım). hat: viraj içini kullanma payı, bak: hattın baktığı yol (m), ileri: hedef noktanın uzaklığı (sn). plan: viraj hızı sınırının çarpanı.
 * turbo: virajda bilerek aranan en düşük kademe, 0 ise yalnız mecbur kalınca kayar. giris, cikis: kaymanın viraj başına ve sonuna uzaklığı (m).
 * buzPlan, buzIleri: kaygan zemini sezince geçilen plan ve ileri, sezi: sezme hızı (1/sn).
 * pay: hedef kademe için ayrılan ek süre (sn). kEn: bundan yumuşak virajda (1/m) turbo aranmaz. sabir: mecburi kaymayı 1. kademeye dek tutma olasılığı. tur: uçuş yetince numara atar.
 */
export interface SurucuAyari {
  gecikme: number; hata: number; tutus: number; kayma: number; kapan: number; hat: number; bak: number; ileri: number; plan: number;
  turbo: number; giris: number; cikis: number; pay: number; kEn: number; sabir: number; tur: boolean; buzPlan: number; buzIleri: number; sezi: number;
}
const YOK = { bak: 22, turbo: 0, giris: 0, cikis: 0, pay: 0, kEn: 0, sabir: 0, tur: false, buzPlan: 0.68, buzIleri: 0.55, sezi: 4 };
const PR: Record<Seviye, SurucuAyari> = {
  acemi: { ...YOK, gecikme: 26, hata: 0.5, tutus: 4.2, kayma: 0, kapan: 9, hat: 0, ileri: 0.62, plan: 0.9 },
  orta: { ...YOK, gecikme: 15, hata: 0.3, tutus: 5.0, kayma: 1.05, kapan: 0.3, hat: 0.15, ileri: 0.55, plan: 0.68, sabir: 0.3 },
  usta: { gecikme: 6, hata: 0, tutus: 5.95, kayma: 1.06, kapan: 1, hat: 0.68, bak: 27.92, ileri: 0.82, plan: 1.23, turbo: 2, giris: 3.88, cikis: -1.77, pay: 0.31, kEn: 0.0105, sabir: 1, tur: true, buzPlan: 0.95, buzIleri: 0.8, sezi: 5 },
};
interface Viraj { a: number; b: number; y: number; k: number }
let liste: Viraj[] | null = null;
/** Parkurun virajları: başı, sonu, yönü ve en büyük eğriliği */
function virajlar(): readonly Viraj[] {
  if (liste) return liste;
  const l: Viraj[] = [], e = ORNEK.egrilik;
  for (let i = 0; i < TOPLAM; i++) {
    const y = Math.sign(e[i]), a = i; let k = 0;
    while (i < TOPLAM && e[i] * y >= 0.006) k = Math.max(k, e[i++] * y);
    if (i - a > 12) l.push({ a, b: i, y, k });
  }
  return (liste = l);
}
const DUR: Girdi = { yon: 0, kapan: false, kay: false, fren: false };
/** Test ve denge için otomatik sürücü. Yalnızca oyuncunun basabildiği girdileri üretir. */
export class Surucu {
  private kuyruk: Girdi[] = []; private r: Rng; private p: SurucuAyari; private sapma = 0; private kayma = false; private sabirli = false; private ucuyor = false; private tur = 0; private tutus = 1;
  /** ek: ölçüm için tek tek ayar değiştirir */
  constructor(seviye: Seviye, tohum = 1, private tKoy0 = 0, ek: Partial<SurucuAyari> = {}) { this.p = { ...PR[seviye], ...ek }; this.r = rng(tohum); }
  girdi(d: KizakDurum): Girdi {
    const p = this.p;
    if (this.r() < 0.01) this.sapma = (this.r() - 0.5) * 2 * p.hata;
    // İleri bakış noktası; hat>0 viraj içini kullanır
    const tk = p.kayma ? this.hisset(d) : 1, L = 3 + d.hiz * (tk < 1 ? p.buzIleri : p.ileri), y = yolda(Math.min(d.s + L, TOPLAM + 60));
    let k2 = 0; for (let i = 0; i < 7; i++) k2 += yolda(d.s + (i * p.bak) / 6).egrilik / 7;
    let u = kis(k2 * 34, -1, 1) * p.hat * (y.en / 2 - 1.1) + this.sapma;
    if (d.s > 2100 && d.s < 3000) {
      const tr = traktorYeri(d.t - this.tKoy0), f = tr.s - d.s; if (f > -4 && f < 34 && tr.s < TRAKTOR.sSon - 4) u = -y.en / 2 + 1.0;
    }
    if (p.tur) for (const r of RAMPALAR) if (r.s - d.s > -1 && r.s - d.s < 32) u = r.u;
    // Park etmiş araçlardan uzak dur
    if (d.s > 2990) u = kis(u, -(y.en / 2 - 1.9), y.en / 2 - 1.9);
    if (d.s > 3000 && d.s < 3730) u *= 0.6;
    const h = yandan(Math.min(d.s + L, TOPLAM + 60), u);
    const dx = h.x - d.x, dz = h.z - d.z, uz = Math.hypot(dx, dz);
    let a = Math.atan2(dx, -dz) - d.hareketYonu; while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI;
    const istek = (2 * Math.sin(a) * d.hiz * d.hiz) / uz; // saf takip
    const tut = TUTUS[yuzeyAt(d.s, d.u)] * tk;
    // Önümüzdeki virajlar için hız sınırı
    let asim = -9, gerek = false, duz = true;
    for (let m = 0; m < 46; m += 3) {
      const q = yolda(d.s + m), kk = Math.abs(q.egrilik); if (kk > 0.012 && m < 30) duz = false;
      if (kk < 0.004) continue;
      const v = Math.sqrt((p.kayma ? AYAR.tutusKayma * tk * (tk < 1 ? p.buzPlan : p.plan) : p.tutus) / kk), izin = Math.sqrt(v * v + 2 * 3 * tk * m);
      asim = Math.max(asim, d.hiz - izin);
      if (m < 5 && d.hiz * d.hiz * kk > p.tutus * tut) gerek = true;
    }
    if (p.kayma) this.kaymaSec(d, istek, gerek, tut);
    let yon = istek / (this.kayma ? AYAR.tutusKayma : AYAR.tutus) / tut;
    // Kayarken kızak kendiliğinden döner; usta yönü buna göre ayarlar
    if (p.turbo && this.kayma) yon = d.kaymaYonu ? (yon - 0.45 * d.kaymaYonu) / 0.75 : Math.sign(yon) * Math.max(0.3, Math.abs(yon));
    let g: Girdi = {
      yon: kis(yon, -1, 1),
      kapan: !this.kayma && asim < (p.kapan === 1 ? -0.6 : -2.2) && (duz || p.kapan === 1) && (p.kapan > 5 ? false : d.s % 100 < p.kapan * 100) && Math.abs(istek) < (p.kapan === 1 ? 4.2 : 3),
      kay: this.kayma, fren: asim > 0.2 || (p.kayma === 0 && d.hiz > 13.5),
    };
    if (p.tur) g = this.numara(d) ?? g;
    if (!d.basladi) return { ...DUR, kapan: true };
    this.kuyruk.push(g);
    return this.kuyruk.length > p.gecikme ? this.kuyruk.shift()! : { ...DUR };
  }
  /** Zeminin tutuşunu verdiği yön ile kızağın gerçek dönüşünü karşılaştırarak sezer; olağan karda 1 */
  private hisset(d: KizakDurum): number {
    const p = this.p, kay = d.kaymaYonu !== 0 && d.kayma > 0.9, yuk = kay ? Math.abs(kis(d.yatma * 0.75 + d.kaymaYonu * 0.45, -1, 1)) * AYAR.tutusKayma : d.kayma < 0.05 ? Math.abs(d.yatma) * AYAR.tutus * (1 - (1 - AYAR.kapaliDonus) * d.kapanma) : 0;
    if (!d.havada && d.hiz > 7 && yuk > 1.5) this.tutus += (kis(Math.abs(d.yanalIvme) / yuk / TUTUS[d.yuzey], 0.3, 1) - this.tutus) * DT * p.sezi;
    return this.tutus < 0.88 ? this.tutus : 1;
  }
  private kaymaSec(d: KizakDurum, istek: number, gerek: boolean, tut: number) {
    const p = this.p, zor = Math.abs(istek) > p.tutus * p.kayma * tut;
    if (!p.turbo) {
      const once = this.kayma; this.kayma = once ? Math.abs(istek) > p.tutus * 0.8 * tut || gerek : (gerek || zor) && Math.abs(istek) > 2;
      if (this.kayma && !once) this.sabirli = this.r() < p.sabir;
      if (this.kayma && (this.sabirli ? d.sarj >= 1 : d.sarj > 0.75)) this.kayma = false;
      return;
    }
    // Usta: kalan viraja sığan en yüksek kademeyi seçer, o kadar süre kalınca kaymaya başlar, bir sonrakine yetişemeyecekse bırakır
    const c = virajlar().find((v) => v.b - p.cikis > d.s), T = TURBO.dolum;
    if (!c || d.havada) { this.kayma = false; return; }
    const kalan = (c.b - p.cikis - Math.max(d.s, c.a)) / Math.max(d.hiz, 4);
    if (!this.kayma) {
      let hedef = 0; for (let i = 0, t = 0; i < 3; i++) { t += T[i]; if (i + 1 >= p.turbo && kalan > t + 0.05) hedef = t; }
      this.kayma = istek * c.y > 1 && d.s > c.a - p.giris && ((hedef > 0 && c.k > p.kEn && kalan < hedef + p.pay) || gerek || zor);
      return;
    }
    const n = Math.floor(d.sarj), sonraki = n < 3 ? (n + 1 - d.sarj) * T[n] + p.gecikme * DT : Infinity;
    let k = 0; for (let m = 2; m <= 12; m += 5) k = Math.max(k, yolda(d.s + m).egrilik * c.y);
    if (kalan <= 0 || (sonraki > kalan && d.hiz * d.hiz * k < AYAR.tutus * tut)) this.kayma = false;
  }
  /** Havada: uçuş yetiyorsa tam tur atar, yetmiyorsa hiç başlamaz. Yerdeyse null. */
  private numara(d: KizakDurum): Girdi | null {
    if (!d.havada) { this.ucuyor = false; return null; }
    if (!this.ucuyor) {
      this.ucuyor = true; let t = 0; const vx = Math.sin(d.hareketYonu) * d.hiz, vz = -Math.cos(d.hareketYonu) * d.hiz;
      while (t < 2 && d.y + d.vy * t - (G * t * t) / 2 > yukseklik(d.x + vx * t, d.z + vz * t)) t += 0.05;
      this.tur = Math.max(0, Math.floor((t - 0.1 - this.p.gecikme * DT) / TURBO.turSuresi));
    }
    return this.tur && Math.abs(d.donus) < this.tur * 2 * Math.PI - 1.4 ? { ...DUR, yon: Math.sign(yolda(d.s + 40).egrilik) || 1, kay: true } : { ...DUR };
  }
}
