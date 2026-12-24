import type { KomboDurum, PuanOlay } from '../contracts/ilerleme';
import type { KizakDurum, Olay } from '../contracts/types';

export const ZINCIR = {
  sure: 3.25, // zincirin ömrü (sn); botlarla ölçüldü, bkz. docs/suru/rapor/04.md
  jeton: 0.2, // bir jetonun çubuğa geri verdiği pay
  kaymaEnAz: 0.45, kaymaYol: 10, // sayılan iki kayma arasında gidilecek yol (m): yerinde kayma zincir örmez
};
/** Metre puanı ve kombo zinciri. Süreyi etkilemez. */
export class Puan {
  puan = 0; carpan = 1; kaza = 0; kombo: KomboDurum = { halka: 0, puan: 0, kalan: 0, carpan: 1 };
  private sonS = 0; private sonT = 0; private kazaS = -Infinity; private kaymaS = -Infinity; private cikti: PuanOlay[] = [];
  // Bu karenin yazılı hareketleri tek yazıda birleşir
  private ad = ''; private tur: PuanOlay['tur'] = 'kayma'; private toplam = 0; private seviye = 0;
  sifirla(s: number) { this.puan = 0; this.kaza = 0; this.sonS = s; this.sonT = 0; this.kazaS = this.kaymaS = -Infinity; this.kapat(); }
  /** Kontrol noktasına dönüş: gidilmiş yol ikinci kez puan vermez */
  konum(s: number) { this.sonS = Math.max(this.sonS, s); this.kaymaS = -Infinity; }
  /** Bu karede oluşanlar; dizi yeniden kullanılır */
  guncelle(d: KizakDurum, ol: readonly Olay[]): readonly PuanOlay[] {
    const c = this.cikti, k = this.kombo, dt = Math.max(0, d.t - this.sonT), once = k.carpan; this.sonT = d.t; c.length = 0;
    if (d.s > this.sonS) { this.puan += (d.s - this.sonS) * k.carpan; this.sonS = d.s; }
    // Süre olaylardan önce işler. Havada ve uzun kaymada durur: hareket sürerken zincir kopmaz.
    const suruyor = d.havada || (d.kaymaYonu !== 0 && d.kaymaSuresi > ZINCIR.kaymaEnAz);
    if (k.halka && !suruyor) { k.kalan -= dt / ZINCIR.sure; if (k.kalan <= 0) this.kasala(); }
    for (const o of ol) {
      // Bozuk bir değer toplamı kalıcı NaN yapmasın; kaza değerine bakılmadan işlenir
      if (o.tur !== 'kaza' && !Number.isFinite(o.deger)) continue;
      if (o.tur === 'yakinGecis') {
        const m = o.deger, sv = m < 0.3 ? 3 : m < 0.7 ? 2 : 1;
        this.hareket(d, 'kilpayi', 40 + Math.max(0, 1.15 - m) * 70, sv === 3 ? 'Saç teli' : sv === 2 ? 'Ucu ucuna' : 'Kıl payı', sv);
      } else if (o.tur === 'kaymaBit') {
        if (o.deger <= ZINCIR.kaymaEnAz || d.s < this.kaymaS + ZINCIR.kaymaYol) continue;
        this.kaymaS = d.s; this.hareket(d, 'kayma', Math.min(o.deger, 4) * 90, 'Kayma', o.deger > 1.6 ? 2 : 1);
      } else if (o.tur === 'inis') { if (d.havaSuresi > 0.3) this.hareket(d, 'ucus', d.havaSuresi * 200, 'Uçuş', d.havaSuresi > 0.8 ? 2 : 1); }
      else if (o.tur === 'numara') { const n = Math.abs(o.deger); this.hareket(d, 'numara', 250 * n * n, String(360 * n), 3); }
      else if (o.tur === 'turbo') this.hareket(d, 'turbo', 40 * o.deger, '', o.deger);
      else if (o.tur === 'kardanadam') this.hareket(d, 'kardanadam', 60, 'Kardan adam', 1);
      else if (o.tur === 'jeton') { if (o.deger > 0) this.jeton(o.deger); }
      else if (o.tur === 'kaza') { this.yaz(); this.dus(d.s); }
    }
    this.yaz();
    if (k.carpan > once) c.push({ tur: 'komboArti', puan: 0, metin: '', seviye: Math.min(3, k.carpan >> 1) });
    return c;
  }
  /** Bitişte açık zincir kasaya girer */
  bitir(): number { this.puan += this.kombo.puan; this.kapat(); return this.puan; }
  private hareket(d: KizakDurum, tur: PuanOlay['tur'], p: number, ad: string, seviye: number) {
    // Kazadan önce geçilmiş yerde hareket zinciri uzatır ama puan vermez: kaza döngüsüyle puan basılamaz.
    const k = this.kombo, puan = d.s > this.kazaS ? Math.round(p / 5) * 5 * k.carpan : 0;
    k.puan += puan; k.kalan = 1; k.halka++; k.carpan = this.carpan = Math.min(8, 1 + (k.halka >> 1));
    if (!ad) { this.cikti.push({ tur, puan, metin: '', seviye }); return; }
    // Yazının türü ve vurgusu en şiddetli harekete göre
    if (!this.ad || seviye > this.seviye) { this.tur = tur; this.seviye = seviye; }
    this.ad = this.ad ? `${this.ad} + ${ad}` : ad; this.toplam += puan;
  }
  private yaz() {
    if (!this.ad) return;
    this.cikti.push({ tur: this.tur, puan: this.toplam, metin: this.toplam ? `${this.ad} +${this.toplam}` : this.ad, seviye: this.seviye });
    this.ad = ''; this.toplam = 0; this.seviye = 0;
  }
  /** Jeton halka sayılmaz; zincir yoksa puanı doğrudan kasaya girer */
  private jeton(deger: number) {
    const k = this.kombo, puan = 5 * deger * k.carpan;
    if (k.halka) { k.puan += puan; k.kalan = Math.min(1, k.kalan + ZINCIR.jeton); } else this.puan += puan;
    this.cikti.push({ tur: 'jeton', puan, metin: '', seviye: 0 });
  }
  private kasala() {
    const k = this.kombo, p = k.puan; this.puan += p;
    this.cikti.push({ tur: 'komboBitti', puan: p, metin: k.halka > 2 && p ? `Zincir +${p}` : '', seviye: Math.min(3, k.halka >> 2) });
    this.kapat();
  }
  private dus(s: number) {
    const k = this.kombo, yarim = Math.round(k.puan / 10) * 5; this.kaza++; this.kazaS = Math.max(this.kazaS, s);
    if (!k.halka) return;
    this.puan += yarim; this.cikti.push({ tur: 'komboDustu', puan: yarim, metin: yarim ? `Zincir koptu +${yarim}` : 'Zincir koptu', seviye: 0 });
    this.kapat();
  }
  private kapat() { const k = this.kombo; k.halka = 0; k.puan = 0; k.kalan = 0; k.carpan = this.carpan = 1; }
}
