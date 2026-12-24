/**
 * Bütün ses hammaddesi burada sayılarla üretilir; kayıt dosyası yoktur.
 * DOM'a bağlı değildir: işçi iş parçacığında çalışır, ana iş parçacığını yormaz.
 */
import { kis, rng, type Rng } from '../core/rng';

export const SR = 48000;
const T2 = Math.PI * 2;
export type Ham = Float32Array[];

const dizi = (sn: number) => new Float32Array(Math.round(sn * SR));
const gur = (r: Rng) => r() * 2 - 1;

/** Zamanla değişebilen durum değişkenli süzgeç (TPT) */
class Suzgec {
  private a = 0; private b = 0; private g = 0; private k = 1; private n = 1; alt = 0; bant = 0; ust = 0;
  constructor(f: number, q = 0.707) { this.ayar(f, q); }
  ayar(f: number, q: number) { this.g = Math.tan((Math.PI * kis(f, 10, SR * 0.45)) / SR); this.k = 1 / q; this.n = 1 / (1 + this.g * (this.g + this.k)); }
  ver(x: number) {
    const v3 = x - this.b, v1 = this.n * (this.a + this.g * v3), v2 = this.b + this.g * v1;
    this.a = 2 * v1 - this.a; this.b = 2 * v2 - this.b;
    this.alt = v2; this.bant = v1 * this.k; this.ust = x - this.k * v1 - v2;
    return v2;
  }
}
/** Pembe gürültü (Kellet) */
function pembe(r: Rng) {
  let a = 0, b = 0, c = 0, d = 0;
  return () => { const w = gur(r); a = 0.99765 * a + w * 0.099046; b = 0.963 * b + w * 0.2965164; c = 0.57 * c + w * 1.0526913; d = w * 0.1848; return (a + b + c + d) * 0.22; };
}
/** Kip (rezonans) vuruşu: sönen sinüsler, tampona eklenir */
function kipler(o: Float32Array, bas: number, l: readonly (readonly [number, number, number])[], g: number) {
  const b = Math.max(0, Math.floor(bas));
  for (const [f, sure, gen] of l) {
    const n = Math.min(o.length - b, Math.floor(sure * SR * 1.4)), w = (T2 * f) / SR, c = 2 * Math.cos(w), so = Math.pow(0.001, 1 / (sure * SR)), so2 = so * so;
    let y1 = 0, y2 = -Math.sin(w) / so; // sin dizisi, sıfırdan başlar: tıklama yok
    for (let i = 0; i < n; i++) { const y = c * so * y1 - so2 * y2; y2 = y1; y1 = y; o[b + i] += y2 * gen * g; }
  }
}
function gurZarf(o: Float32Array, r: Rng, bas: number, sure: number, g: number, alcak: number, yuksek: number, atak = 0.002) {
  const b = Math.max(0, Math.floor(bas)), n = Math.min(o.length - b, Math.floor(sure * SR)), A = new Suzgec(alcak), Y = new Suzgec(yuksek);
  for (let i = 0; i < n; i++) { const t = i / SR; A.ver(gur(r)); Y.ver(A.alt); const son = 1 - i / n; o[b + i] += Y.ust * g * Math.min(1, t / atak) * Math.exp((-5 * i) / n) * son; }
}
function tepe(k: Ham, h = 0.9) { let m = 1e-9; for (const o of k) for (const v of o) m = Math.max(m, Math.abs(v)); for (const o of k) for (let i = 0; i < o.length; i++) o[i] *= h / m; return k; }
function kare(k: Ham, h = 0.1) { let m = 0, n = 0; for (const o of k) { n += o.length; for (const v of o) m += v * v; } const g = h / Math.sqrt(m / n + 1e-12); for (const o of k) for (let i = 0; i < o.length; i++) o[i] *= g; return k; }
/** Kenarları yumuşat: tek atımlık seslerin başı ve sonu sıfır olur */
function kenar(k: Ham, bas = 0.0008, son = 0.03) { for (const o of k) { const a = Math.floor(bas * SR), z = Math.floor(son * SR); for (let i = 0; i < a; i++) o[i] *= i / a; for (let i = 0; i < z; i++) o[o.length - 1 - i] *= i / z; } return k; }
/** Dikişsiz döngü: kuyruk başa eşit güçle karışır. uyumlu: periyodu döngüye oturan sesler doğrusal karışır. */
function dongu(sn: number, kanal: number, uret: (o: Float32Array, k: number) => void, uyumlu = false): Ham {
  const x = Math.floor(0.4 * SR), n = Math.round(sn * SR), cik: Ham = [];
  for (let k = 0; k < kanal; k++) {
    const h = new Float32Array(n + x); uret(h, k);
    const o = h.slice(0, n); for (let i = 0; i < x; i++) { const u = i / x, f = u * Math.PI * 0.5; o[i] = h[i] * (uyumlu ? u : Math.sin(f)) + h[n + i] * (uyumlu ? 1 - u : Math.cos(f)); }
    cik.push(o);
  }
  return cik;
}

// --- Kızak yüzeyleri ---
interface Kar { alt: number; ust: number; tane: number; sure: number; taban: number; citir: number; govde: number; gicir?: number }
/** Kuru kar gıcırtısı: basılan kar taneleri yapışıp kayar; kısa, perdeli darbe dizileri */
function karGicirtisi(o: Float32Array, r: Rng, g: number) {
  for (let t = 0.03; t < o.length / SR - 0.15; t += 0.1 + r() * 0.22) {
    const su = 0.035 + r() * 0.07, f = 850 + r() * 850, h = 170 + r() * 170, kayma = 0.85 + r() * 0.35, guc = g * (0.45 + 0.55 * r());
    for (let u = 0; u < su; u += (1 / h) * (0.9 + r() * 0.2)) { const q = u / su, p = f * (1 + (kayma - 1) * q); kipler(o, (t + u) * SR, [[p, 0.006, 1], [p * 1.93, 0.004, 0.4]], guc * Math.sin(Math.PI * q)); }
  }
}
function kar(p: Kar, tohum: number): Ham {
  return kare(dongu(5.3, 2, (o, k) => {
    const r = rng(tohum + k * 7), r2 = rng(tohum + 99), Y = new Suzgec(p.alt), A = new Suzgec(p.ust, 0.6), C = new Suzgec(3100, 0.9), G = new Suzgec(210, 0.8), as = Math.exp(-1 / (p.sure * SR));
    let e = 0, e2 = 0, yav = 0; const olas = p.tane / SR;
    for (let i = 0; i < o.length; i++) {
      if (r2() < olas) { const g = Math.pow(r2(), 3); e += g * 0.8; if (g > 0.45) e2 += g; }
      e *= as; e2 *= 0.9965; yav += (gur(r) - yav) * 0.0006;
      const w = gur(r); A.ver(w); Y.ver(A.alt); C.ver(w); G.ver(w);
      o[i] = (Y.ust * (p.taban + Math.min(e, 2.2)) + C.bant * e2 * p.citir + G.bant * p.govde) * (1 + yav * 9);
    }
    if (p.gicir) { let m = 0; for (const v of o) m += v * v; karGicirtisi(o, rng(tohum + 55), p.gicir * Math.sqrt(m / o.length)); }
  }));
}
const TAHTA = [[172, 0.09, 0.8], [308, 0.075, 1], [523, 0.055, 0.7], [941, 0.035, 0.45], [1490, 0.02, 0.25]] as const;
const DEMIR = [[2130, 0.045, 0.22], [3390, 0.035, 0.16], [5210, 0.022, 0.1]] as const;
const kaydir = (l: readonly (readonly [number, number, number])[], f: number, s = 1) => l.map(([a, b, c]) => [a * f, b * s, c] as const);

function tas(): Ham {
  return kare(dongu(4.7, 2, (o, k) => {
    const r = rng(501), r2 = rng(502 + k), A = new Suzgec(2600), Y = new Suzgec(320);
    // Parke derzleri: düzensiz aralıklı çift vuruş (ön ve arka ağız)
    for (let t = 0.01; t < o.length / SR; t += 0.034 + r() * 0.032) {
      const g = 0.35 + 0.65 * r(), f = 0.9 + r() * 0.24, yan = r() < 0.5 ? 1 : 0.55, pay = k ? yan : 1.55 - yan;
      kipler(o, t * SR, kaydir(TAHTA, f, 0.8), g * pay * 0.5); kipler(o, (t + 0.0015) * SR, kaydir(DEMIR, f, 0.7), g * pay * 0.55); gurZarf(o, r, t * SR, 0.018, g * pay * 0.55, 3800, 500, 0.0008);
    }
    for (let i = 0; i < o.length; i++) { A.ver(gur(r2)); Y.ver(A.alt); o[i] += Y.ust * 0.12; }
  }));
}
function buz(): Ham {
  return kare(dongu(5.9, 2, (o, k) => {
    const r = rng(610 + k), a = new Suzgec(4700, 1.6), b = new Suzgec(7300, 2), c = new Suzgec(1900, 1.4), d = new Suzgec(130, 0.8), e = new Suzgec(2650, 30); let y1 = 0, y2 = 0;
    for (let i = 0; i < o.length; i++) {
      if (i % 64 === 0) { const t = i / SR; a.ayar(4700 + 500 * Math.sin(t * 2.1 + k) + 300 * Math.sin(t * 5.3), 1.6); e.ayar(2650 + 190 * Math.sin(t * 1.4) + 70 * Math.sin(t * 6.1 + k), 30); }
      const w = gur(r); y1 += (gur(r) - y1) * 0.0012; y2 += (gur(r) - y2) * 0.01; a.ver(w); b.ver(w); c.ver(w); d.ver(w); e.ver(w);
      o[i] = (a.bant * 0.8 + b.bant * 0.45) * (1 + y1 * 14 + y2 * 2.5) + c.bant * 0.16 + d.bant * 0.5 + e.bant * 5 * (0.7 + 0.3 * Math.sin((i / SR) * 3.2 + k));
    }
  }));
}
function camur(): Ham {
  return kare(dongu(4.9, 2, (o, k) => {
    const r = rng(700 + k), r2 = rng(710), A = new Suzgec(520, 0.8), Y = new Suzgec(90); let m = 0;
    for (let i = 0; i < o.length; i++) { m += (gur(r) - m) * 0.002; A.ver(gur(r)); Y.ver(A.alt); o[i] = Y.ust * (0.6 + Math.abs(m) * 16); }
    for (let t = 0; t < o.length / SR - 0.15; t += 0.04 + r2() * 0.17) { // şap, lok
      const n = Math.floor((0.03 + r2() * 0.06) * SR), f0 = 130 + r2() * 170, g = 0.25 * r2() * (k ? 0.6 + 0.4 * r2() : 1), b = Math.floor(t * SR); let f = 0;
      for (let i = 0; i < n; i++) { const u = i / n; f += (T2 * f0 * (1 + 1.3 * u * u)) / SR; o[b + i] += Math.sin(f) * g * Math.sin(Math.PI * u) ** 2; }
    }
  }));
}
/** Yan kayan ağızların kestiği kar: tırtıklı gövde ve yükselen serpinti */
function kesik(): Ham {
  return kare(dongu(4.3, 2, (o, k) => {
    const r = rng(800 + k), r2 = rng(811), A = new Suzgec(1150, 0.7), Y = new Suzgec(140); let faz = 0, h = 0, hiz = 34;
    for (let i = 0; i < o.length; i++) {
      if (i % 480 === 0) hiz = 26 + r2() * 22;
      faz += hiz / SR; if (faz > 1) { faz -= 1; h = 0.5 + 0.5 * r2(); }
      A.ver(gur(r)); Y.ver(A.alt); o[i] = Y.ust * (0.45 + h * Math.exp(-faz * 3) * 0.9 * Math.min(1, faz * 14));
    }
  }));
}
const serpinti = () => kar({ alt: 1500, ust: 8200, tane: 420, sure: 0.006, taban: 0.6, citir: 0.1, govde: 0 }, 850);

// --- Rüzgâr ve ortam döngüleri ---
const ruzgar = () => kare(dongu(11, 2, (o, k) => { const p = pembe(rng(900 + k * 5)), r = rng(907 + k); let a = 0, b = 0; for (let i = 0; i < o.length; i++) { a += (gur(r) - a) * 0.00008; b += (gur(r) - b) * 0.0006; o[i] = p() * (1 + kis(a * 60, -0.55, 0.9) + b * 7); } }));
/** Zirve ıslığı: kayaların arasında gezen dar bantlı rüzgâr */
const zirveUgultu = () => kare(dongu(13, 2, (o, k) => {
  const p = pembe(rng(930 + k)), a = new Suzgec(330, 5), b = new Suzgec(610, 6), c = new Suzgec(1100, 2);
  for (let i = 0; i < o.length; i++) {
    const t = i / SR, g = 0.5 + 0.5 * Math.sin(t * 0.48 + k * 0.7) * Math.sin(t * 0.91 + 1);
    if (i % 64 === 0) { a.ayar(300 + 120 * g + 25 * Math.sin(t * 1.7), 4); b.ayar(560 + 230 * g + 40 * Math.sin(t * 1.3 + k), 5); }
    const x = p(); a.ver(x); b.ver(x); c.ver(x); o[i] = (a.bant + b.bant * 0.6 * g + c.bant * 0.12) * (0.35 + g);
  }
}));
/** Orman: karın yuttuğu, uzak dal hışırtısı */
const ormanDongu = () => kare(dongu(9.7, 2, (o, k) => { const p = pembe(rng(950 + k)), A = new Suzgec(620, 0.6), B = new Suzgec(2300, 0.8); for (let i = 0; i < o.length; i++) { const t = i / SR, g = 0.6 + 0.4 * Math.sin(t * 0.65 + k * 0.5); const x = p(); A.ver(x); B.ver(x); o[i] = A.alt + B.bant * 0.14 * g * g; } }));
/** Şehir: uzak trafik uğultusu, arada geçen araçların lastik sesi */
const trafik = () => kare(dongu(15, 2, (o, k) => {
  const p = pembe(rng(970 + k)), A = new Suzgec(230, 0.7), B = new Suzgec(850, 0.7); let f1 = 0, f2 = 0;
  for (let i = 0; i < o.length; i++) {
    const t = i / SR, x = p(); A.ver(x); B.ver(x);
    const g1 = Math.exp(-(((t - 4 - k * 0.5) / 1.5) ** 2)), g2 = Math.exp(-(((t - 10.5 + k * 0.6) / 1.9) ** 2));
    f1 += (T2 * (61 - 7 * Math.tanh(t - 4))) / SR; f2 += (T2 * (74 - 6 * Math.tanh((t - 10.5) * 0.8))) / SR;
    o[i] = A.alt * 1.5 + B.bant * (0.13 + 0.55 * g1 + 0.42 * g2) + (Math.sin(f1) + 0.5 * Math.sin(2 * f1 + 1) + 0.3 * Math.sin(3 * f1)) * 0.05 * g1 + (Math.sin(f2) + 0.5 * Math.sin(2 * f2)) * 0.045 * g2;
  }
}));
const UNLU = [[720, 1250, 2550], [480, 1750, 2500], [330, 2150, 2800], [510, 900, 2500], [360, 820, 2400]];
/** Uzak insan sesi: anlaşılmayan, üst üste konuşma */
const insanlar = () => kare(dongu(11, 2, (o, k) => {
  const n = 7;
  for (let v = 0; v < n; v++) {
    const r = rng(1000 + v * 13), pay = Math.cos((v / (n - 1)) * 1.1 + (k ? 0 : 0.47)) ** 2 * (k ? 1 : 1), f0 = v % 2 ? 105 + v * 7 : 185 + v * 8;
    const F = [new Suzgec(500, 7), new Suzgec(1500, 9), new Suzgec(2500, 9)], rg = rng(1500 + v); let t = r() * 0.6, faz = 0;
    while (t < o.length / SR - 0.4) {
      const hece = 2 + Math.floor(r() * 7);
      for (let h = 0; h < hece && t < o.length / SR - 0.4; h++) {
        const su = 0.09 + r() * 0.12, u = UNLU[Math.floor(r() * 5)], p = f0 * (1.12 - 0.05 * h + r() * 0.12), b = Math.floor(t * SR), m = Math.floor(su * SR), g = (0.5 + 0.5 * r()) * pay;
        F.forEach((s, j) => s.ayar(u[j], 7));
        for (let i = 0; i < m; i++) { const z = Math.sin((Math.PI * i) / m); faz += (p * (1 - 0.06 * (i / m))) / SR; faz %= 1; const x = (faz < 0.6 ? faz * faz * (1.8 - 3 * faz) * 8 - 0.4 : -0.4) + gur(rg) * 0.12; F[0].ver(x); F[1].ver(x); F[2].ver(x); o[b + i] += (F[0].bant + F[1].bant * 0.5 + F[2].bant * 0.2) * z * g; }
        t += su + 0.015 + r() * 0.05;
      }
      t += 0.4 + r() * 2;
    }
  }
}));

// --- Kayma dolusu ve turbo ---
/** Dolan kayma: ağızın altında toplanan hava ıslığı. Kademeyi çalma hızı taşır. */
const sarjTon = () => kare(dongu(3.7, 2, (o, k) => {
  const r = rng(1600 + k), a = new Suzgec(620, 22), b = new Suzgec(930, 26), c = new Suzgec(1860, 18);
  for (let i = 0; i < o.length; i++) { const t = i / SR, w = gur(r); a.ver(w); b.ver(w); c.ver(w); o[i] = (a.bant + b.bant * 0.6 + c.bant * 0.2) * (1 + 0.22 * Math.sin(T2 * 11 * t + k)); }
}));
/** Turbo rüzgârı: kulağın yanında yırtılan, dalgalanan hava */
const turboRuzgar = () => kare(dongu(4.1, 2, (o, k) => {
  const p = pembe(rng(1620 + k)), r = rng(1630 + k), A = new Suzgec(1250, 0.8), Y = new Suzgec(240); let m = 0;
  for (let i = 0; i < o.length; i++) { m += (gur(r) - m) * 0.0025; const x = p(); A.ver(x); Y.ver(x); o[i] = (A.bant * 1.3 + Y.ust * 0.3) * (1 + kis(m * 14, -0.5, 0.7)); }
}));
/** Turbo uğultusu: göğüste duyulan alçak gürleme */
const turboUgultu = () => kare(dongu(4.9, 2, (o, k) => {
  const p = pembe(rng(1640 + k)), a = new Suzgec(64, 7), b = new Suzgec(104, 6), c = new Suzgec(230, 1);
  for (let i = 0; i < o.length; i++) { const t = i / SR, x = p(); a.ver(x); b.ver(x); c.ver(x); o[i] = (a.bant * 1.4 + b.bant + c.alt * 0.22) * (1 + 0.16 * Math.sin(T2 * 7 * t)); }
}));
/** Turbo ateşlenişi (yukari) ve sönüşü: perdesi kayan hava */
function hamle(tohum: number, yukari: boolean): Ham {
  const r = rng(tohum), su = yukari ? 0.7 : 1.1, o = dizi(su), S = new Suzgec(500, 1.1), B = new Suzgec(130, 1.2);
  for (let i = 0; i < o.length; i++) { const t = i / SR, u = t / su; if (i % 16 === 0) S.ayar(yukari ? 350 + 2100 * Math.min(1, u * 2.4) : 1700 * Math.pow(0.16, u), 1.1); const w = gur(r); S.ver(w); B.ver(w); o[i] = (S.bant + B.bant * (yukari ? 1.6 * Math.exp(-t * 6) : 0.5)) * Math.min(1, t / (yukari ? 0.02 : 0.09)) * Math.pow(1 - u, yukari ? 1.8 : 1.4); }
  return tepe(kenar([o], 0.004, 0.15));
}
/** İnişin gövdesi: kızak ve yolcunun kara oturuşu */
function govde(): Ham { const r = rng(1660), o = dizi(0.5); let f = 0; for (let i = 0; i < o.length; i++) { const t = i / SR; f += (T2 * (52 + 60 * Math.exp(-t * 30))) / SR; o[i] = Math.sin(f) * Math.exp(-t * 10) * Math.min(1, t * 300); } gurZarf(o, r, 0, 0.22, 1.1, 420, 60, 0.006); gurZarf(o, r, 0.02 * SR, 0.3, 0.35, 2400, 500, 0.02); return tepe(kenar([o], 0.001, 0.15)); }
/** Kardan adam: yumuşak pat, savrulan kar, ardından seken teneke kova */
function kardanAdam(tohum: number): Ham {
  const r = rng(tohum), o = dizi(1.5); let f = 0;
  for (let i = 0; i < SR * 0.25; i++) { const t = i / SR; f += (T2 * (70 + 50 * Math.exp(-t * 30))) / SR; o[i] = Math.sin(f) * Math.exp(-t * 17) * Math.min(1, t * 250) * 0.8; }
  gurZarf(o, r, 0, 0.3, 1.5, 900, 90, 0.008); gurZarf(o, r, 0.02 * SR, 0.6, 0.35, 4200, 900, 0.05);
  const p = 0.92 + r() * 0.16;
  for (let j = 0, t = 0.11; j < 4; j++) { const g = Math.pow(0.62, j); kipler(o, t * SR, kaydir([[523, 0.2, 0.8], [1187, 0.15, 0.6], [1868, 0.1, 0.4], [2647, 0.07, 0.22], [3910, 0.04, 0.1]], p * (1 + 0.012 * j)), g * 0.34); gurZarf(o, r, t * SR, 0.012, g * 0.3, 4800, 700, 0.0006); t += (0.21 - j * 0.045) * (0.85 + r() * 0.3); }
  return tepe(kenar([o], 0.001, 0.2));
}

// --- Teleferik ---
const kablo = () => kare(dongu(8, 2, (o, k) => {
  const r = rng(1100 + k), A = new Suzgec(740, 7), B = new Suzgec(300, 1); const F = [49, 98, 98.375, 147.25, 196.25, 245.5, 294.625, 392.875], G = [0.35, 0.9, 0.7, 0.42, 0.34, 0.16, 0.13, 0.06];
  for (let i = 0; i < o.length; i++) { const t = i / SR; let y = 0; for (let j = 0; j < 8; j++) y += Math.sin(T2 * F[j] * t + j * 1.7 + k * (j % 3) * 0.6) * G[j]; const w = gur(r); A.ver(w); B.ver(w); o[i] = y * (0.8 + 0.2 * Math.sin(T2 * 0.5 * t)) + A.bant * 0.35 + B.bant * 0.35; }
}, true));
/** Makara: kablo ek yerlerinin tekerlekten geçişi */
const makara = () => kare(dongu(4, 1, (o) => {
  const r = rng(1200);
  for (let i = 0; i < 36; i++) {
    const t = 0.01 + i * 0.125 + (r() - 0.5) * 0.007, a = i % 4 === 0 ? 1 : 0.55 + r() * 0.2, f = 0.985 + r() * 0.03;
    kipler(o, t * SR, kaydir([[410, 0.05, 0.6], [1270, 0.05, 0.6], [2140, 0.045, 0.42], [3320, 0.03, 0.24], [4710, 0.02, 0.1]], f), a);
    kipler(o, (t + 0.021) * SR, kaydir([[530, 0.04, 0.4], [1540, 0.035, 0.32], [2790, 0.03, 0.2]], f), a * 0.7);
    gurZarf(o, r, t * SR, 0.02, a * 0.3, 4200, 900, 0.0006);
  }
}, true), 0.07);

// --- Tek atımlıklar ---
/** Yanından geçiş. Tepe her zaman VUUS_TEPE saniyesinde. */
export const VUUS_TEPE = 0.13;
function vuus(tohum: number, tur: 'agac' | 'ince' | 'buyuk'): Ham {
  const r = rng(tohum), son = tur === 'buyuk' ? 0.62 : tur === 'agac' ? 0.44 : 0.3, o = dizi(VUUS_TEPE + son), S = new Suzgec(800, 0.8), A = new Suzgec(170, 0.8), H = new Suzgec(3500, 0.7);
  const f = tur === 'agac' ? 760 + r() * 260 : tur === 'ince' ? 1500 + r() * 500 : 430 + r() * 120, oncesi = tur === 'buyuk' ? 0.05 : 0.036, sonrasi = tur === 'buyuk' ? 0.15 : tur === 'agac' ? 0.095 : 0.055; let dal = 0;
  for (let i = 0; i < o.length; i++) {
    const t = i / SR - VUUS_TEPE, z = t < 0 ? Math.exp(-((t / oncesi) ** 2) * 0.6) : Math.exp(-Math.pow(t / sonrasi, 1.15));
    if (i % 16 === 0) S.ayar(f * (1.25 - 0.55 * Math.tanh(t * 14)), 0.9);
    if (r() < 0.004) dal = r(); dal *= 0.996; // iğnelerin hışırtısı
    const w = gur(r); S.ver(w); A.ver(w); H.ver(w);
    o[i] = z * (S.bant * 1.15 + A.bant * (tur === 'ince' ? 0.3 : tur === 'buyuk' ? 1.7 : 1.0) + H.ust * (tur === 'agac' ? 0.1 + 0.34 * dal : 0.06));
  }
  return tepe(kenar([o], 0.012, 0.09));
}
function gicirti(tohum: number): Ham { // yapış-kay darbeleriyle uyarılan ahşap
  const r = rng(tohum), su = 0.22 + r() * 0.38, o = dizi(su + 0.12), f = 0.86 + r() * 0.3, h0 = 48 + r() * 45, h1 = h0 * (0.7 + r() * 0.9);
  for (let t = 0.004; t < su; ) { const u = t / su, h = h0 + (h1 - h0) * u, g = Math.sin(Math.PI * Math.pow(u, 0.7)) * (0.55 + 0.45 * r()); kipler(o, t * SR, kaydir([[395, 0.022, 0.7], [742, 0.02, 1], [1160, 0.016, 0.75], [1870, 0.011, 0.35], [2720, 0.007, 0.16]], f * (1 + 0.05 * u)), g); t += (1 / h) * (0.88 + r() * 0.24); }
  return tepe(kenar([o]));
}
function inis(tohum: number): Ham {
  return tepe(kenar([0, 1].map((k) => {
    const o = dizi(0.95), r = rng(tohum), r2 = rng(tohum + 50 + k); let f = 0;
    for (let i = 0; i < SR * 0.4; i++) { const t = i / SR; f += (T2 * (46 + 52 * Math.exp(-t * 26))) / SR; o[i] += Math.sin(f) * Math.exp(-t * 13) * Math.min(1, t * 500) * 0.95; }
    kipler(o, 0.002 * SR, kaydir(TAHTA, 0.85 + r() * 0.15, 1.3), 0.42); kipler(o, (0.055 + r() * 0.02) * SR, kaydir(TAHTA, 1.05, 1), 0.2); kipler(o, 0.004 * SR, DEMIR, 0.16);
    gurZarf(o, r2, 0, 0.3, 1.0, 2300, 160, 0.004); gurZarf(o, r2, 0.03 * SR, 0.8, 0.42, 6500, 1500, 0.05); return o;
  }), 0.0006, 0.1));
}
function carpma(tohum: number, tur: 'ahsap' | 'tas' | 'kar'): Ham {
  return tepe(kenar([0, 1].map((k) => {
    const o = dizi(2.3), r = rng(tohum), r2 = rng(tohum + 70 + k); let f = 0;
    for (let i = 0; i < SR * 0.6; i++) { const t = i / SR; f += (T2 * (38 + 66 * Math.exp(-t * 20))) / SR; o[i] += Math.sin(f) * Math.exp(-t * 9) * Math.min(1, t * 400); }
    gurZarf(o, r2, 0, 0.4, tur === 'kar' ? 1.2 : 0.75, tur === 'tas' ? 3200 : 1900, 120, 0.002);
    const n = tur === 'kar' ? 2 : 6;
    for (let j = 0; j < n; j++) { const t = j === 0 ? 0.002 : 0.03 + r() * 0.42, g = j === 0 ? 0.8 : 0.5 * r(), yan = r(), pay = k ? 0.5 + 0.5 * yan : 1 - 0.5 * yan; kipler(o, t * SR, kaydir(TAHTA, 0.7 + r() * 0.8, 1.6), g * pay); gurZarf(o, r2, t * SR, 0.03, g * 0.7 * pay, 5200, 900, 0.0006); if (tur === 'tas') kipler(o, t * SR, kaydir(DEMIR, 0.8 + r() * 0.5, 1.5), g * pay); }
    // Karda yuvarlanma: seyrekleşen boğuk vuruşlar ve inen toz
    for (let j = 0, t = 0.38; j < 5; j++) { gurZarf(o, r2, t * SR, 0.24, 0.5 - j * 0.085, 750, 70, 0.018); t += 0.19 + j * 0.05 + r() * 0.05; }
    gurZarf(o, r2, 0.05 * SR, 2.2, 0.38, 5800, 1300, 0.12); return o;
  }), 0.0006, 0.3));
}
function surtme(tohum: number, sert: boolean): Ham {
  const o = dizi(0.6), r = rng(tohum), Y = new Suzgec(sert ? 1900 : 900, 0.9); let e = 0;
  for (let t = 0.002; t < 0.34; t += 0.009 + r() * 0.017) { const g = Math.exp(-t * 6) * (0.4 + 0.6 * r()); kipler(o, t * SR, kaydir(TAHTA, sert ? 1.25 : 0.95, 0.55), g * 0.5); if (sert) kipler(o, t * SR, kaydir(DEMIR, 0.9 + r() * 0.2, 0.6), g * 0.6); }
  for (let i = 0; i < o.length; i++) { const t = i / SR; if (r() < 0.006) e = r(); e *= 0.997; Y.ver(gur(r)); o[i] += Y.bant * (0.3 + e) * Math.exp(-t * 7.5) * Math.min(1, t * 250) * 1.1; }
  return tepe(kenar([o], 0.0008, 0.1));
}
function savurma(tohum: number): Ham { const r = rng(tohum), o = dizi(0.6), S = new Suzgec(1400, 0.6), B = new Suzgec(260, 0.8); for (let i = 0; i < o.length; i++) { const t = i / SR; if (i % 16 === 0) S.ayar(3300 - 1900 * Math.min(1, t * 3), 0.6); const w = gur(r); S.ver(w); B.ver(w); o[i] = (S.bant + B.bant * 0.8) * Math.min(1, t / 0.035) * Math.exp(-t * 6.5); } return tepe(kenar([o], 0.004, 0.12)); }
function dal(tohum: number): Ham { const r = rng(tohum), o = dizi(0.7), n = 2 + Math.floor(r() * 3); let t = 0.004; for (let j = 0; j < n; j++) { const g = j === n - 1 ? 1 : 0.3 + 0.4 * r(), f = 1.5 + r() * 0.9; kipler(o, t * SR, kaydir(TAHTA, f, 0.7), g * 0.6); gurZarf(o, r, t * SR, 0.022, g, 6500, 700, 0.0005); t += 0.03 + r() * 0.13; } return tepe(kenar([o], 0.0005, 0.2)); }
function karDus(tohum: number): Ham { const r = rng(tohum), o = dizi(1.1); gurZarf(o, r, 0, 0.85, 0.35, 5200, 1500, 0.2); gurZarf(o, r, 0.24 * SR, 0.4, 1, 620, 60, 0.018); gurZarf(o, r, 0.36 * SR, 0.3, 0.4, 500, 60, 0.02); return tepe(kenar([o], 0.004, 0.2)); }
/** Hayvan sesi: gırtlak darbesi + formantlar + nefes */
function girtlak(o: Float32Array, r: Rng, bas: number, sure: number, f0: (u: number) => number, F: number[], q: number, nefes: number, g: number, atak = 0.12) {
  const b = Math.floor(bas * SR), n = Math.min(o.length - b, Math.floor(sure * SR)), S = F.map((f) => new Suzgec(f, q)); let faz = 0, tit = 0;
  for (let i = 0; i < n; i++) {
    const u = i / n, z = Math.min(1, u / atak) * Math.pow(1 - u, 1.1); tit += (gur(r) - tit) * 0.01; faz += (f0(u) * (1 + tit * 0.5)) / SR; if (faz > 1) faz -= 1;
    const acik = 1 + 0.12 * Math.sin(Math.PI * u); if (i % 32 === 0) S.forEach((s, j) => s.ayar(F[j] * acik, q));
    const x = (1 - 2 * faz + (faz < 0.08 ? 1.6 : 0)) * (1 - nefes) + gur(r) * nefes; let y = 0; for (let j = 0; j < S.length; j++) { S[j].ver(x); y += S[j].bant / (1 + j * 0.55); }
    o[b + i] += Math.tanh(y * 1.5) * z * g;
  }
}
function kopek(tohum: number): Ham { const r = rng(tohum), n = 2 + Math.floor(r() * 3), o = dizi(n * 0.42 + 0.5), p = 330 + r() * 130; let t = 0.01; for (let j = 0; j < n; j++) { const su = 0.13 + r() * 0.06, g = 0.75 + 0.25 * r(), k = p * (0.95 + r() * 0.12); girtlak(o, r, t, su, (u) => k * (0.8 + 0.75 * Math.sin(Math.PI * Math.min(1, u * 1.25 + 0.12))) * 0.8, [620, 1180, 2300], 4, 0.38, g, 0.08); t += su + 0.13 + r() * 0.24; } return tepe(kenar([o], 0.002, 0.1)); }
function tavuk(tohum: number): Ham { const r = rng(tohum), n = 4 + Math.floor(r() * 4), o = dizi(n * 0.24 + 0.9); let t = 0.01; for (let j = 0; j < n; j++) { const son = j === n - 1 && r() < 0.6, su = son ? 0.34 : 0.045 + r() * 0.03, k = 520 + r() * 110; girtlak(o, r, t, su, (u) => k * (son ? 1.1 + 0.55 * Math.sin(Math.PI * u) : 1.15 - 0.5 * u), [1050, 1950, 3300], 5, 0.2, son ? 0.9 : 0.6 + 0.3 * r(), 0.14); t += su + 0.09 + r() * 0.12; } return tepe(kenar([o], 0.002, 0.1)); }
/** Uzak hayvan çanı: dövme bakırın uyumsuz kipleri */
function can(tohum: number): Ham { const r = rng(tohum), o = dizi(2.1), f = 610 + r() * 260; let t = 0.002; const n = 2 + Math.floor(r() * 4); for (let j = 0; j < n; j++) { kipler(o, t * SR, [[f, 0.75, 0.9], [f * 1.52, 0.5, 0.55], [f * 2.31, 0.36, 0.4], [f * 3.07, 0.22, 0.22], [f * 4.4, 0.12, 0.1]], 0.35 + 0.65 * r()); t += 0.16 + r() * 0.26; } return tepe(kenar([o], 0.0008, 0.3)); }
function korna(): Ham { const o = dizi(0.75), S = new Suzgec(1300, 0.8); for (let i = 0; i < o.length; i++) { const t = i / SR; let y = 0; for (const f of [392, 494]) for (let h = 1; h < 8; h++) y += Math.sin(T2 * f * h * t + h) / (h * 1.2); S.ver(y); o[i] = S.alt; } let e = 0; for (let i = 0; i < o.length; i++) { const t = i / SR; e += ((t < 0.2 || (t > 0.3 && t < 0.58) ? 1 : 0) - e) * 0.0015; o[i] *= e; } return tepe(kenar([o], 0.005, 0.05)); }
/** Nefes: soğuk havada ağızdan. al = içeri */
function nefes(tohum: number, al: boolean): Ham { const r = rng(tohum), su = al ? 0.5 + r() * 0.1 : 0.72 + r() * 0.15, o = dizi(su), F = al ? [1250, 2350, 4300] : [640, 1420, 2700], S = F.map((f) => new Suzgec(f * (0.95 + r() * 0.1), 1.9)), A = new Suzgec(5200); for (let i = 0; i < o.length; i++) { const u = i / o.length, z = al ? Math.pow(Math.sin(Math.PI * Math.pow(u, 1.4)), 1.4) : Math.pow(Math.sin(Math.PI * Math.pow(u, 0.55)), 1.6); const w = gur(r); let y = 0; S.forEach((s, j) => { s.ver(w); y += s.bant / (1 + j * 0.7); }); A.ver(y + w * 0.05); o[i] = A.alt * z; } return tepe(kenar([o], 0.03, 0.08)); }

// --- Çalgılar ---
/** Karplus-Strong tel: çift telli kurs, tezene yeri, tekne rezonansı. m: MIDI perdesi (küsuratlı olabilir) */
function tel(m: number, tanbur: boolean, tohum: number): Ham {
  const r = rng(tohum), f = 440 * Math.pow(2, (m - 69) / 12), su = tanbur ? 2.9 : 2.3, o = dizi(su);
  const kurs = tanbur ? [[0, 1], [0.045, 0.8]] : m < 65 ? [[-0.018, 1], [0.022, 0.85], [12.02, 0.3]] : [[-0.018, 1], [0.022, 0.85]];
  for (const [ince, g] of kurs) {
    const ff = f * Math.pow(2, ince / 12), b = tanbur ? 0.36 : 0.2, t60 = (tanbur ? 5.2 : 5.6) * Math.pow(220 / ff, 0.45), ro = Math.pow(0.001, 1 / (ff * t60)), L = SR / ff - b, n = Math.floor(L - 0.3), fr = L - n, c = (1 - fr) / (1 + fr);
    const h = new Float32Array(n), A = new Suzgec(tanbur ? 2600 : 3000, 0.6), yer = Math.max(2, Math.floor(n * (tanbur ? 0.19 : 0.17)));
    const ham = new Float32Array(n); // Tezenenin bıraktığı köşe: harmonikler düzenli azalır; az gürültü her vuruşa pürüz katar
    const kos = Math.exp((-T2 * (tanbur ? 420 : 760)) / SR); let e = 0; for (let i = 0; i < 2 * n; i++) { e = e * kos + (i % n === 0 ? 1 : 0); A.ver(gur(r)); ham[i % n] = e + A.alt * 0.1; }
    for (let i = 0; i < n; i++) h[i] = ham[i] - ham[(i + n - yer) % n] * 0.72;
    let p = 0, x1 = 0, apx = 0, apy = 0;
    for (let i = 0; i < o.length; i++) { const x = h[p], al = ro * ((1 - b) * x + b * x1); x1 = x; const y = c * al + apx - c * apy; apx = al; apy = y; h[p] = y; p = p + 1 === n ? 0 : p + 1; o[i] += x * g; }
  }
  // Tekne ve göğüs
  const D = new Suzgec(70), B = tanbur ? [[190, 3, 0.5], [420, 3.5, 0.45], [980, 2.5, 0.25]] : [[265, 3.5, 0.6], [560, 4, 0.55], [1350, 1.2, 0.16], [2700, 1.5, 0.16]], S = B.map(([a, q]) => new Suzgec(a, q)), U = new Suzgec(tanbur ? 3800 : 7000, 0.6);
  for (let i = 0; i < o.length; i++) { D.ver(o[i]); const x = D.ust; let y = x * 0.6; S.forEach((s, j) => { s.ver(x); y += s.bant * B[j][2]; }); U.ver(y); o[i] = U.alt; }
  tepe([o], 0.8); gurZarf(o, r, 0, 0.012, tanbur ? 0.1 : 0.2, 5200, 1500, 0.0008); // tezene
  return tepe(kenar([o], 0.0012, 0.5), 0.8);
}
function bas(): Ham { const o = dizi(1.9), f = 73.416, S = new Suzgec(500, 0.7), r = rng(1300); for (let i = 0; i < o.length; i++) { const t = i / SR, z = Math.min(1, t / 0.006) * Math.exp(-t * 2.1); let y = Math.sin(T2 * f * t) + 0.5 * Math.sin(T2 * 2 * f * t + 0.4) * Math.exp(-t * 3) + 0.24 * Math.sin(T2 * 3 * f * t) * Math.exp(-t * 5) + 0.1 * Math.sin(T2 * 4 * f * t) * Math.exp(-t * 8); y += gur(r) * 0.12 * Math.exp(-t * 130); S.ver(y); o[i] = S.alt * z; } return tepe(kenar([o], 0.002, 0.3), 0.8); }
function dum(tohum: number): Ham { const r = rng(tohum), o = dizi(0.8); let f = 0; for (let i = 0; i < o.length; i++) { const t = i / SR; f += (T2 * (68 + 38 * Math.exp(-t * 32))) / SR; o[i] = (Math.sin(f) * Math.exp(-t * 8.5) + 0.22 * Math.sin(f * 1.59) * Math.exp(-t * 17)) * Math.min(1, t * 350); } gurZarf(o, r, 0, 0.07, 0.35, 1300, 120, 0.003); return tepe(kenar([o], 0.001, 0.2)); }
function tek(tohum: number): Ham { const r = rng(tohum), o = dizi(0.32), f = 0.97 + r() * 0.06; kipler(o, 0, kaydir([[318, 0.13, 0.7], [506, 0.1, 0.55], [742, 0.07, 0.4], [1180, 0.05, 0.25]], f), 0.8); gurZarf(o, r, 0, 0.055, 0.7, 3600, 700, 0.0012); return tepe(kenar([o], 0.001, 0.1)); }
function zil(tohum: number): Ham { const r = rng(tohum), o = dizi(0.12); gurZarf(o, r, 0, 0.1, 1, 9500, 4200, 0.006); return tepe(kenar([o], 0.002, 0.03)); }
/** Açık hava yankısı: seyrek erken yansımalar, kararan kuyruk */
function yanki(): Ham { return [0, 1].map((k) => { const o = dizi(2.4), r = rng(1400 + k), A = new Suzgec(5000); for (let i = 0; i < o.length; i++) { const t = i / SR; if (i % 256 === 0) A.ayar(700 + 4200 * Math.exp(-t * 2.2), 0.6); A.ver(gur(r)); o[i] = A.alt * Math.exp(-t * 2.9) * Math.min(1, t / 0.03) * 0.5; } for (let j = 0; j < 7; j++) o[Math.floor((0.017 + r() * 0.11) * SR)] += (r() < 0.5 ? -1 : 1) * (0.5 - j * 0.05); let e = 0; for (const v of o) e += v * v; const g = 1 / Math.sqrt(e); for (let i = 0; i < o.length; i++) o[i] *= g; return kenar([o], 0.001, 0.3)[0]; }); }

/** Bağlamada kullanılan perdeler: uşşak ikincisi (63,55 ve 75,55) tampereman dışıdır. */
export const BAGLAMA = [57, 58, 60, 62, 63.15, 63.55, 65, 65.9, 67, 69, 70, 72, 74, 75.15, 75.55, 77, 77.9, 79, 81];
export const TANBUR = [43, 45, 46, 48, 50, 51, 53, 54, 55, 57, 58, 60, 62];
export const telAdi = (t: 'b' | 't', m: number) => `${t}${Math.round(m * 100)}`;

export const TARIF: Record<string, () => Ham> = {
  ruzgar, zirveUgultu, ormanDongu, trafik, insanlar, kablo, makara, tas, buz, camur, kesik, serpinti,
  ezilmis: () => kar({ alt: 480, ust: 4200, tane: 260, sure: 0.005, taban: 0.42, citir: 0.35, govde: 0.55, gicir: 0.55 }, 400),
  sehirkari: () => kar({ alt: 700, ust: 5600, tane: 190, sure: 0.004, taban: 0.38, citir: 0.75, govde: 0.4, gicir: 0.85 }, 420),
  incekar: () => kar({ alt: 1100, ust: 7000, tane: 150, sure: 0.003, taban: 0.45, citir: 0.9, govde: 0.7, gicir: 0.7 }, 440),
  derin: () => kar({ alt: 220, ust: 1700, tane: 70, sure: 0.014, taban: 0.75, citir: 0.05, govde: 0.8 }, 460),
  bas, korna, yanki, sarjTon, turboRuzgar, turboUgultu, govde,
  turboAtes: () => hamle(1650, true), turboIn: () => hamle(1651, false),
};
const cogalt = (ad: string, n: number, f: (i: number) => Ham) => { for (let i = 0; i < n; i++) TARIF[ad + i] = () => f(i); };
cogalt('agac', 6, (i) => vuus(2000 + i, 'agac')); cogalt('ince', 3, (i) => vuus(2020 + i, 'ince')); cogalt('buyuk', 3, (i) => vuus(2040 + i, 'buyuk'));
cogalt('gicir', 8, (i) => gicirti(2100 + i)); cogalt('inis', 3, (i) => inis(2200 + i)); cogalt('cAhsap', 2, (i) => carpma(2300 + i, 'ahsap')); cogalt('cTas', 2, (i) => carpma(2310 + i, 'tas')); cogalt('cKar', 2, (i) => carpma(2320 + i, 'kar'));
cogalt('sAhsap', 3, (i) => surtme(2400 + i, false)); cogalt('sTas', 3, (i) => surtme(2410 + i, true)); cogalt('savur', 3, (i) => savurma(2500 + i));
cogalt('dal', 4, (i) => dal(2600 + i)); cogalt('karDus', 2, (i) => karDus(2620 + i)); cogalt('kopek', 4, (i) => kopek(2700 + i)); cogalt('tavuk', 3, (i) => tavuk(2720 + i)); cogalt('can', 4, (i) => can(2740 + i));
cogalt('nefesAl', 3, (i) => nefes(2800 + i, true)); cogalt('nefesVer', 3, (i) => nefes(2820 + i, false)); cogalt('dum', 2, (i) => dum(2900 + i)); cogalt('tek', 3, (i) => tek(2910 + i)); cogalt('zil', 3, (i) => zil(2920 + i)); cogalt('adam', 2, (i) => kardanAdam(2940 + i));
BAGLAMA.forEach((m, i) => { TARIF[telAdi('b', m)] = () => tel(m, false, 3000 + i); }); TANBUR.forEach((m, i) => { TARIF[telAdi('t', m)] = () => tel(m, true, 3100 + i); });
