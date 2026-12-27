/** Kare sınırı: ekran 60 Hz'den hızlıysa aradaki kareleri atlar. Hedef zamana göre işler; 144 Hz gibi tam bölünmeyen ekranlarda da ortalama 60 kalır. */
export class KareSiniri {
  private hedef = 0;
  /** Kare çizilecekse true. t: tarayıcının kare zamanı (ms); adim 0 ise sınır yok */
  gec(t: number, adim: number): boolean {
    if (adim <= 0) { this.hedef = 0; return true; }
    if (t < this.hedef - 3) return false; // 3 ms pay: 60 Hz ekranda zaman titremesi kare atlatmasın
    this.hedef += adim; if (this.hedef <= t) this.hedef = t + adim; // geride kalınca birikmiş kareler art arda çizilmez
    return true;
  }
}
