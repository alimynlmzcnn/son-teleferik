import type { KizakDurum, Olay } from '../contracts/types';
import { rng, type Rng } from '../core/rng';
import { bolumAt, BOLUMLER, TOPLAM, yolda, type YolNokta } from '../track/parkur';
import { M } from '../ui/dil';

export type ReplikModu = 'zirve' | 'orman' | 'koy' | 'sehir' | 'tam';
/** Kare'nin bu sınıfa gereken parçası; Kare doğrudan verilebilir. */
export interface ReplikKare {
  bolumSaati: number;
  d: Pick<KizakDurum, 's' | 'hiz' | 'kaza' | 'basladi' | 'bitti'>;
  olaylar: readonly Olay[];
  /** Tavuk veya köpek yakınından geçildi. Sözleşmede olay türü yok; hayvan sistemi bunu verir. */
  hayvanYakin?: boolean;
}
export interface Replik { kim: 'ece'; metin: string; ms: number }

export const ARA = 8, ENCOK = 4, GOSTERIM = 2.5, ENAZ = 1.6, VIRAJ_ONCESI = 2;
/** Bu yanal ivmeyi (m/s²) aşan viraj kaymadan dönülmez: "keskin" (tasarım 5.5) */
export const KESKIN = 6;
const UZUN_KAYMA = 1; // sn
const SON = 150;
const AGAC = new Set(['goknar', 'cam']);

type Ad = Exclude<keyof typeof M.replik, 'kaza'>;
interface Bekleyen { ad: Ad | 'kaza'; son: number; oncelik: number }

const _n: YolNokta = { x: 0, y: 0, z: 0, yon: 0, egrilik: 0, en: 0 };
/** Şu anki hızla kaç saniye sonra keskin bir viraj başlıyor. Viraj içindeyken 0. */
export function keskineSure(s: number, hiz: number, ufuk = GOSTERIM + VIRAJ_ONCESI): number {
  const v = Math.max(hiz, 1);
  for (let m = 0; m <= v * ufuk; m += 2) if (v * v * Math.abs(yolda(s + m, _n).egrilik) > KESKIN) return m / v;
  return ufuk;
}

/** Ece'nin bölüm içi mesajları (tasarım 4.3). Saf mantık: DOM, saat ve Math.random kullanmaz. */
export class ReplikYoneticisi {
  private bekleyen: Bekleyen[] = [];
  private soylenen = new Set<Ad>();
  private sayi = 0; private sonT = -1e9; private bolum = ''; private bolumT = 0; private sonKazaT = 0;
  private onde: boolean | null = null; private kazada = false; private sonKaza = -1; private r: Rng;
  constructor(tohum = 1) { this.r = rng(tohum); }

  /** Yeni koşu. Son kaza repliği hatırlanır, böylece koşular arasında da art arda aynısı gelmez. */
  sifirla() {
    this.bekleyen.length = 0; this.soylenen.clear(); this.sayi = 0; this.sonT = -1e9; this.bolum = ''; this.bolumT = this.sonKazaT = 0; this.onde = null; this.kazada = false;
  }
  private ekle(ad: Ad | 'kaza', simdi: number, omur: number, oncelik = 1) {
    if (ad !== 'kaza' && this.soylenen.has(ad)) return;
    const b = this.bekleyen.find((x) => x.ad === ad);
    if (b) b.son = simdi + omur; else this.bekleyen.push({ ad, son: simdi + omur, oncelik });
  }

  /** @param fark sn, >0 oyuncu önde */
  guncelle(k: ReplikKare, fark: number, mod: ReplikModu): Replik | null {
    const t = k.bolumSaati, d = k.d;
    if (!d.basladi || d.bitti) return null;
    if (t < this.sonT - 1 || t < this.bolumT) this.sifirla(); // saat geri sardı: yeni koşu
    const b = bolumAt(d.s).id, bitis = mod === 'tam' ? TOPLAM : BOLUMLER.find((x) => x.id === mod)!.s1, kalan = bitis - d.s;
    if (b !== this.bolum) {
      this.bolum = b; this.bolumT = t; this.sayi = 0; this.bekleyen.length = 0;
      if (b === 'orman') this.ekle('ormanGiris', t, 9, 3); else if (b === 'koy') this.ekle('koyGiris', t, 12, 3); else if (b === 'sehir') this.ekle('sehirGiris', t, 12, 3);
    }
    // Kaza
    if (d.kaza && !this.kazada) { this.sonKazaT = t; this.bekleyen.length = 0; this.ekle('kaza', t, 4, 5); }
    this.kazada = !!d.kaza; if (this.kazada) this.sonKazaT = t;

    for (const o of k.olaylar) {
      if (o.tur === 'kaymaBit' && o.deger >= UZUN_KAYMA) this.ekle('uzunKayma', t, 4, 2);
      else if (o.tur === 'yakinGecis' && b === 'orman' && o.ad && AGAC.has(o.ad)) this.ekle('agacYakin', t, 4, 2);
    }
    if (b === 'koy' && k.hayvanYakin) this.ekle('hayvanYakin', t, 4, 4);
    if (b === 'orman' && t - Math.max(this.bolumT, this.sonKazaT) >= 20) this.ekle('ormanKazasiz', t, 6);
    // Öne geçme: 0,3 sn'lik ölü bant titremeyi yutar. İlk belirlenen taraf geçiş sayılmaz.
    const yan = fark > 0.3 ? true : fark < -0.3 ? false : this.onde;
    if (yan !== null && yan !== this.onde) { if (b === 'zirve' && this.onde !== null) { this.dusur('denizOnde', 'kabinOnde'); this.ekle(yan ? 'denizOnde' : 'kabinOnde', t, 6, 2); } this.onde = yan; }
    if (b === 'sehir' && t - this.bolumT > ARA && Math.abs(fark) > 0.3) { this.dusur('sehirOnde', 'sehirGeride'); this.ekle(fark > 0 ? 'sehirOnde' : 'sehirGeride', t, 1); }
    // Son 150 m için hem yer hem 8 sn sessizlik ayrılır.
    const sonda = kalan <= SON, yaklasti = kalan <= SON + d.hiz * ARA && Math.abs(fark) < 3;
    this.dusur('hadi');
    if (sonda && Math.abs(fark) < 2) this.ekle('hadi', t, 1, 9);

    if (!this.bekleyen.length) return null;
    this.bekleyen = this.bekleyen.filter((x) => x.son >= t);
    if (t - this.sonT < ARA || this.sayi >= ENCOK) return null;
    let s: Bekleyen | null = null;
    for (const x of this.bekleyen) {
      if (this.kazada !== (x.ad === 'kaza')) continue;
      if (x.ad !== 'hadi' && (yaklasti || (this.sayi >= ENCOK - 1 && bitis <= BOLUMLER.find((q) => q.id === b)!.s1))) continue;
      if (!s || x.oncelik > s.oncelik) s = x;
    }
    if (!s) return null;
    // Balon, keskin virajdan 2 sn önce kapanmış olmalı. Kazada yol akmaz.
    const sure = this.kazada ? GOSTERIM : Math.min(GOSTERIM, keskineSure(d.s, d.hiz) - VIRAJ_ONCESI);
    if (sure < (s.ad === 'hadi' ? 0.8 : ENAZ)) return null;
    let metin: string;
    if (s.ad === 'kaza') {
      const L = M.replik.kaza; let i = Math.floor(this.r() * (this.sonKaza < 0 ? L.length : L.length - 1)); if (this.sonKaza >= 0 && i >= this.sonKaza) i++;
      this.sonKaza = i; metin = L[i];
    } else { this.soylenen.add(s.ad); metin = M.replik[s.ad]; }
    this.dusur(s.ad); this.sayi++; this.sonT = t;
    return { kim: 'ece', metin, ms: Math.round(sure * 1000) };
  }
  private dusur(...ad: (Ad | 'kaza')[]) { for (let i = this.bekleyen.length - 1; i >= 0; i--) if (ad.includes(this.bekleyen[i].ad)) this.bekleyen.splice(i, 1); }
}
