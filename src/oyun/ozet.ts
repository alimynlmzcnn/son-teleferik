import type { KosuOzeti, YarisModu } from '../contracts/ilerleme';
import type { KizakDurum, NesneTuru, Olay } from '../contracts/types';

/** Görevlerin sözleşmedeki sayaçlardan fazlasına bakan kısmı */
export interface Ozet extends KosuOzeti { yakinTur: Partial<Record<NesneTuru, number>>; traktorKapan: number }

/** Bozuk bir kare en büyükleri ve süreleri kalıcı olarak NaN yapmasın */
const sonlu = (v: number) => (Number.isFinite(v) ? v : 0);
const bos = (mod: YarisModu, gunluk: boolean): Ozet => ({ yakinTur: {}, traktorKapan: 0, mod, gunluk, bitti: false, kazandi: false, sure: 0, fark: 0, puan: 0, kaza: 0, jeton: 0, yakin: 0, enKombo: 0, kayma: 0, enKayma: 0, turbo: [0, 0, 0], hava: 0, enHava: 0, numara: 0, kardanadam: 0, enHiz: 0, kapan: 0 });
/** Koşu boyunca sayar; karede bir çağrılır. Kontrol noktasına dönüş sayacı sıfırlamaz. */
export class OzetToplayici {
  o = bos('zirve', false); private sonT = 0;
  sifirla(mod: YarisModu, gunluk: boolean) { this.o = bos(mod, gunluk); this.sonT = 0; }
  guncelle(d: KizakDurum, olaylar: readonly Olay[], kombo: number) {
    const o = this.o, t = Number.isFinite(d.t) ? d.t : this.sonT, dt = Math.max(0, t - this.sonT); this.sonT = t;
    o.enHiz = Math.max(o.enHiz, sonlu(d.hiz)); o.enKombo = Math.max(o.enKombo, sonlu(kombo)); if (d.kapanma > 0.8) o.kapan += dt;
    for (const e of olaylar) {
      if (e.tur === 'jeton') o.jeton += e.deger;
      else if (e.tur === 'yakinGecis') { o.yakin++; if (e.ad) o.yakinTur[e.ad] = (o.yakinTur[e.ad] ?? 0) + 1; if (e.ad === 'traktor' && d.kapanma > 0.8) o.traktorKapan++; }
      else if (e.tur === 'kaymaBit') { o.kayma += e.deger; o.enKayma = Math.max(o.enKayma, e.deger); }
      else if (e.tur === 'turbo') o.turbo[Math.min(3, Math.max(1, e.deger)) - 1]++;
      else if (e.tur === 'inis') { o.hava += d.havaSuresi; o.enHava = Math.max(o.enHava, d.havaSuresi); }
      else if (e.tur === 'numara') o.numara += Math.abs(e.deger);
      else if (e.tur === 'kardanadam') o.kardanadam++;
      else if (e.tur === 'kaza') o.kaza++;
    }
  }
  bitir(s: Pick<KosuOzeti, 'bitti' | 'kazandi' | 'sure' | 'fark' | 'puan'>): Ozet { return Object.assign(this.o, s); }
}
