import type { HayaletKare, YarisModu } from '../contracts/ilerleme';
import type { KizakDurum } from '../contracts/types';
import { ara, kis } from '../core/rng';
import { DT } from '../sim/fizik';
import { yukseklikTek } from '../track/arazi';
import { izdusum } from '../track/parkur';
import { kayitOku, kayitYaz } from '../ui/kayit';

// Kayıt biçimi: [sürüm baytı][anahtar sayısı][bit akışı], adres güvenli base64. Anahtarlar arası doğrusaldır;
// kodlayıcı, ara örnekler sınırda kaldıkça anahtarı uzatır. s kaydedilmez (x,z'den bulunur), y zeminden yüksekliktir.
const SURUM = 2, UZUN = 6000, KISA = 2000, ANAHTAR_SINIRI = 4000, ZAMAN_SINIRI = 1200;
const ORNEK = 6 * DT, ORNEK_SINIRI = 20 * 920;
/** Örnek alanları. Anahtar kanalları T..H sırasındadır. */
const T = 0, X = 1, Z = 2, BURUN = 3, EGIM = 4, YALPA = 5, YATMA = 6, KAPANMA = 7, KAYMA = 8, H = 9, Y = 9, HIZ = 10, SICRA = 11, S = 12, N = 13;
const BIRIM = [DT, 1 / 16, 1 / 16, Math.PI / 64, 0.04, 0.04, 0.125, 0.125, 0.125, 0.05];
/** BURUN..KAYMA için izin verilen sapma */
const PAY = [0, 0, 0, 0.12, 0.09, 0.09, 0.3, 0.25, 0.25];

/** Koşuyu kaydeder. ekle() sabit adımda çağrılır; saat kazada da işler, konum kontrol noktasına sıçrayabilir. */
export class HayaletKayit {
  private v = new Float64Array(ORNEK_SINIRI * N); private n = 0;
  sifirla() { this.n = 0; }
  ekle(d: KizakDurum) {
    if (!d.basladi) return;
    const v = this.v; let i = this.n * N;
    const son = this.n ? v[i - N + T] : -1;
    if (d.t < son) { this.n = 0; i = 0; } // ilk kontrol noktasından önceki kaza saati sıfırlar
    else if (this.n && d.t - son < ORNEK - 1e-6 && !d.kaza && !d.bitti) return;
    // Kaza ve bitiş anı mutlaka yazılır; bir öncekine yapışıksa onun yerine geçer (anahtar zamanları ayrık kalsın).
    if (this.n > 1 && d.t - son < 3 * DT && !v[i - N + SICRA]) { this.n--; i -= N; }
    if (this.n >= ORNEK_SINIRI) return;
    const once = i - N, sicra = this.n > 0 && (d.t - v[once + T] > 2 * ORNEK || Math.hypot(d.x - v[once + X], d.z - v[once + Z]) > 4);
    // Tur açısı inişte bir anda sıfırlanır: açıyı sarmadan sürdür ki hayalet tersine dönmesin
    let a = d.burun + d.donus; if (this.n) a -= 2 * Math.PI * Math.round((a - v[once + BURUN]) / (2 * Math.PI));
    v[i + T] = d.t; v[i + X] = d.x; v[i + Z] = d.z; v[i + BURUN] = a; v[i + EGIM] = d.egim; v[i + YALPA] = d.yalpa;
    v[i + YATMA] = d.yatma; v[i + KAPANMA] = d.kapanma; v[i + KAYMA] = d.kayma * d.kaymaYonu; v[i + Y] = d.y; v[i + HIZ] = d.hiz; v[i + SICRA] = sicra ? 1 : 0; v[i + S] = d.s;
    this.n++;
  }
  /** Adres çubuğuna da sığan metin. Sığmayan uzun koşuda sapma payı büyür; yine sığmazsa boş döner. */
  kodla(): string {
    if (this.n < 3) return '';
    let a = Infinity, b = -Infinity; for (let i = 0; i < this.n; i++) { const s = this.v[i * N + S]; a = Math.min(a, s); b = Math.max(b, s); }
    const sinir = b - a > 1150 ? UZUN : KISA;
    for (let kat = 1; kat < 40; kat *= 1.45) { const k = this.yaz(kat); if (k && k.length <= sinir) return k; }
    return '';
  }
  private yaz(kat: number): string {
    const v = this.v, n = this.n, anahtar: number[][] = [];
    // Sıçrama anı geç yazılırsa hayalet o anda hâlâ eski yerinde görünür: o an aşağı yuvarlanır
    const nicele = (i: number) => BIRIM.map((birim, c) => {
      const o = i * N, g = (c === H ? v[o + Y] - yukseklikTek(v[o + X], v[o + Z]) : v[o + c]) / birim;
      return c === T && v[o + SICRA] ? Math.floor(g + 1e-6) : Math.round(g);
    });
    const uyar = (a: number, p: number[], b: number, q: number[]) => {
      for (let i = a; i <= b; i++) {
        const o = i * N, f = kis((v[o + T] - p[T] * BIRIM[T]) / Math.max(1e-6, (q[T] - p[T]) * BIRIM[T]), 0, 1), k = (c: number) => ara(p[c], q[c], f) * BIRIM[c];
        const x = k(X), z = k(Z);
        // Yavaşken aynı metre hatası daha çok saniye eder: pay hızla daralır.
        if (Math.hypot(x - v[o + X], z - v[o + Z], yukseklikTek(x, z) + k(H) - v[o + Y]) > kis(v[o + HIZ] * 0.015, 0.08, 0.16) * kat) return false;
        for (let c = BURUN; c <= KAYMA; c++) if (Math.abs(k(c) - v[o + c]) > PAY[c] * kat) return false;
      }
      return true;
    };
    let a = 0, p = nicele(0); anahtar.push([...p, 0]);
    while (a < n - 1) {
      let b = a + 1, q = nicele(b); const sicra = v[b * N + SICRA];
      if (!sicra) while (b + 1 < n && !v[(b + 1) * N + SICRA] && v[(b + 1) * N + T] - v[a * N + T] <= 1.2 * kat) { const r = nicele(b + 1); if (!uyar(a, p, b + 1, r)) break; b++; q = r; }
      if (q[T] <= p[T]) q[T] = p[T] + 1;
      anahtar.push([...q, sicra]); a = b; p = q;
    }
    if (anahtar.length > ANAHTAR_SINIRI) return '';
    const bayt: number[] = [SURUM, anahtar.length >> 8, anahtar.length & 255]; let bit = 0;
    const bitYaz = (d: number) => { if (!bit) bayt.push(0); if (d) bayt[bayt.length - 1] |= 128 >> bit; bit = (bit + 1) & 7; };
    /** Exp-Golomb: küçük sayı az bit */
    const say = (x: number, k: number) => { const u = x + (1 << k), m = 31 - Math.clz32(u); for (let i = k; i < m; i++) bitYaz(0); for (let i = m; i >= 0; i--) bitYaz((u >>> i) & 1); };
    const isaretli = (x: number, k: number) => say(x >= 0 ? 2 * x : -2 * x - 1, k);
    let once = new Array<number>(BIRIM.length).fill(0), vx = 0, vz = 0, ilk = true;
    for (const q of anahtar) {
      const dt = q[T] - once[T], sicra = q[BIRIM.length];
      say(dt, 4); bitYaz(sicra);
      // Konum, önceki hızla tahmin edilip yalnız farkı yazılır
      isaretli(q[X] - once[X] - Math.round(vx * dt), 2); isaretli(q[Z] - once[Z] - Math.round(vz * dt), 2);
      for (let c = BURUN; c <= H; c++) { const f = q[c] - once[c]; bitYaz(f ? 1 : 0); if (f) isaretli(f > 0 ? f - 1 : f, 0); }
      const duz = sicra || ilk; ilk = false; vx = duz ? 0 : (q[X] - once[X]) / dt; vz = duz ? 0 : (q[Z] - once[Z]) / dt; once = q;
    }
    return btoa(String.fromCharCode(...bayt)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
}

/** Çözülmüş anahtar alanları: 0..H kanallar (gerçek birimde), sonra sıçrama, s ve o ana dek varılan en uzak s */
const A_SICRA = 10, A_S = 11, A_EN = 12, A = 13;
/** Geçersiz her şeyde hata atar */
function coz(kod: string): Float64Array {
  if (typeof kod !== 'string' || kod.length > UZUN || !/^[A-Za-z0-9_-]+$/.test(kod)) throw 0;
  const h = atob(kod.replace(/-/g, '+').replace(/_/g, '/')), n = (h.charCodeAt(1) << 8) | h.charCodeAt(2);
  if (h.charCodeAt(0) !== SURUM || !(n >= 3 && n <= ANAHTAR_SINIRI)) throw 0;
  let yer = 24;
  const bitOku = () => { if (yer >= h.length * 8) throw 0; const b = (h.charCodeAt(yer >> 3) >> (7 - (yer & 7))) & 1; yer++; return b; };
  const say = (k: number) => { let m = k; while (!bitOku()) if (++m > 24) throw 0; let u = 1; for (let i = 0; i < m; i++) u = u * 2 + bitOku(); return u - (1 << k); };
  const isaretli = (k: number) => { const u = say(k); return u % 2 ? -(u + 1) / 2 : u / 2; };
  const v = new Float64Array(n * A), q = new Array<number>(BIRIM.length).fill(0), iz = { s: 0, u: 0, uzaklik: 0 };
  let vx = 0, vz = 0;
  for (let i = 0; i < n; i++) {
    const o = i * A, ot = q[T], ox = q[X], oz = q[Z], dt = say(4), sicra = bitOku();
    q[T] += dt; q[X] += Math.round(vx * dt) + isaretli(2); q[Z] += Math.round(vz * dt) + isaretli(2);
    for (let c = BURUN; c <= H; c++) if (bitOku()) { const f = isaretli(0); q[c] += f >= 0 ? f + 1 : f; }
    if ((i && dt < 1) || q[T] * BIRIM[T] > ZAMAN_SINIRI) throw 0;
    const duz = sicra || i === 0; vx = duz ? 0 : (q[X] - ox) / (q[T] - ot); vz = duz ? 0 : (q[Z] - oz) / (q[T] - ot);
    for (let c = 0; c <= H; c++) v[o + c] = q[c] * BIRIM[c];
    // Parkurdan kopuk ya da uçuk konum: bozuk veri
    const x = v[o + X], z = v[o + Z];
    if (!(Math.abs(x) < 1e4 && Math.abs(z) < 1e4 && Math.abs(v[o + H]) < 60)) throw 0;
    izdusum(x, z, duz ? -1 : v[o - A + A_S] + Math.hypot(x - v[o - A + X], z - v[o - A + Z]), iz);
    if (iz.uzaklik > 40) izdusum(x, z, -1, iz);
    if (iz.uzaklik > 60) throw 0;
    v[o + A_SICRA] = sicra; v[o + A_S] = iz.s; v[o + A_EN] = i ? Math.max(v[o - A + A_EN], iz.s) : iz.s;
  }
  if (h.length * 8 - yer >= 8) throw 0;
  return v;
}

/** Kaydı oynatır. Bozuk veride gecerli false olur, hiçbir işlev hata atmaz. */
export class HayaletOynatici {
  gecerli = false; sure = 0; private v: Float64Array = new Float64Array(0); private n = 0;
  constructor(kod: string) {
    try { this.v = coz(kod); this.n = this.v.length / A; this.sure = this.v[(this.n - 1) * A + T]; this.gecerli = true; } catch { /* bozuk kayıt: hayalet yok */ }
  }
  /** t anındaki durum; kayıt bittiyse ya da yoksa false */
  kare(t: number, o: HayaletKare): boolean {
    const v = this.v; if (!this.gecerli || !(t <= this.sure + BIRIM[T])) return false;
    let a = 0, b = this.n - 1; while (b - a > 1) { const m = (a + b) >> 1; if (v[m * A + T] <= t + 1e-6) a = m; else b = m; }
    if (t >= v[b * A + T] - 1e-6) a = b;
    const p = a * A, q = b * A, f = v[q + A_SICRA] && a !== b ? 0 : kis((t - v[p + T]) / Math.max(1e-6, v[q + T] - v[p + T]), 0, 1);
    o.x = ara(v[p + X], v[q + X], f); o.z = ara(v[p + Z], v[q + Z], f); o.y = yukseklikTek(o.x, o.z) + ara(v[p + H], v[q + H], f); o.s = ara(v[p + A_S], v[q + A_S], f);
    o.burun = ara(v[p + BURUN], v[q + BURUN], f); o.egim = ara(v[p + EGIM], v[q + EGIM], f); o.yalpa = ara(v[p + YALPA], v[q + YALPA], f);
    o.yatma = ara(v[p + YATMA], v[q + YATMA], f); o.kapanma = ara(v[p + KAPANMA], v[q + KAPANMA], f); o.kayma = ara(v[p + KAYMA], v[q + KAYMA], f);
    return true;
  }
  /** Hayaletin s noktasına ilk vardığı an */
  zaman(s: number): number | null {
    const v = this.v; // s konumdan yeniden bulunduğu için bitiş çizgisinde kıl kadar geride kalabilir
    if (!this.gecerli || !(v[(this.n - 1) * A + A_EN] >= s - 0.3)) return null;
    let a = 0, b = this.n - 1; while (b - a > 1) { const m = (a + b) >> 1; if (v[m * A + A_EN] >= s) b = m; else a = m; }
    const p = a * A, q = b * A;
    return ara(v[p + T], v[q + T], kis((s - v[p + A_S]) / Math.max(1e-6, v[q + A_S] - v[p + A_S]), 0, 1));
  }
}
export function hayaletOku(mod: YarisModu): HayaletOynatici | null { const k = kayitOku('hayalet:' + mod); if (typeof k !== 'string') return null; const h = new HayaletOynatici(k); return h.gecerli ? h : null; }
export const hayaletYaz = (mod: YarisModu, kod: string) => kayitYaz('hayalet:' + mod, kod);
