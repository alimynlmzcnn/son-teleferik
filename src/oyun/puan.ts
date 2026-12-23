import type { KizakDurum, Olay } from '../contracts/types';
/** Kayma süresi, yakın geçiş, havada kalma ve kazasız seri. Süreyi etkilemez. */
export class Puan {
  puan = 0; carpan = 1; seri = 0; kaza = 0; private sonS = 0;
  sifirla(s: number) { this.puan = 0; this.carpan = 1; this.seri = 0; this.kaza = 0; this.sonS = s; }
  konum(s: number) { this.sonS = s; }
  guncelle(d: KizakDurum, ol: readonly Olay[]): string | null {
    let m: string | null = null; const c = () => Math.floor(this.carpan);
    if (d.s > this.sonS) { this.puan += (d.s - this.sonS) * c(); this.sonS = d.s; }
    for (const o of ol) {
      if (o.tur === 'yakinGecis') { const p = Math.round((40 + (1.15 - o.deger) * 70) / 10) * 10 * c(); this.puan += p; this.art(0.25); m = `Kıl payı +${p}`; }
      else if (o.tur === 'kaymaBit' && o.deger > 0.45) { const p = Math.round(o.deger * 9) * 10 * c(); this.puan += p; this.art(0.2); m = `Kayma +${p}`; }
      else if (o.tur === 'inis' && d.havaSuresi > 0.3) { const p = Math.round(d.havaSuresi * 20) * 10 * c(); this.puan += p; this.art(0.3); m = `Uçuş +${p}`; }
      else if (o.tur === 'surtunme') this.carpan = Math.max(1, this.carpan - 0.5);
      else if (o.tur === 'kaza') { this.carpan = 1; this.kaza++; }
    }
    return m;
  }
  private art(k: number) { this.carpan = Math.min(8, this.carpan + k); }
}
