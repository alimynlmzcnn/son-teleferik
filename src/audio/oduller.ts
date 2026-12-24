import type { PuanOlay } from '../contracts/ilerleme';
import type { SesSistemi } from '../contracts/sahne';
import type { Olay } from '../contracts/types';
import { rng } from '../core/rng';
import type { Motor } from './motor';
import type { Banka } from './muzik';
import { SR, telAdi } from './sentez';

/**
 * Ödül sesleri. Her ses (ezgi de olsa) tek tampona karılır: çalarken tek kaynak, yani "en çok 6 ses" gerçek sayıdır.
 * Perdeler müziğin re uşşak dizisinden; çeyrek ses yüzünden çınlamalar re, fa, sol, la, do ile sınırlı.
 */
type OdulAdi = Parameters<SesSistemi['odul']>[0];
interface Calan { ad: string; s: AudioBufferSourceNode; v: GainNode; son: number }
interface Kasa { tampon: Map<string, AudioBuffer>; calan: Calan[]; sira: number; sonJeton: number }
const EN_COK = 6, JETON_BOSLUK = 1.2;
const JETON_DIZI = [86, 89, 91, 93, 96, 98, 101, 103];
const T2 = Math.PI * 2, hz = (m: number) => 440 * Math.pow(2, (m - 69) / 12);
const kasalar = new WeakMap<Motor, Kasa>();
// Motorun efekt düzeyine bağlı arayüz çıkışı ve hammadde bankası
const ic = (m: Motor) => m as unknown as { arayuzG: GainNode; b: Banka };

// --- Tampona karma ---
/** Çan benzeri ton: temel, hafif akortsuz eşi ve çabuk sönen üst kipler */
function can(o: Float32Array, bas: number, m: number, sure: number, g: number, parlak = 1) {
  const b = Math.floor(bas * SR), f = hz(m);
  for (const [k, gen, omur] of [[1, 1, 1], [1.004, 0.45, 0.8], [2, 0.3 * parlak, 0.5], [2.76, 0.22 * parlak, 0.25], [5.4, 0.09 * parlak, 0.12]]) {
    if (f * k > 15000) continue;
    const n = Math.min(o.length - b, Math.floor(sure * SR)), w = (T2 * f * k) / SR, so = Math.exp(-6 / (sure * omur * SR));
    let e = g * gen;
    for (let i = 0; i < n; i++) { o[b + i] += Math.sin(w * i) * e * Math.min(1, i / 96) * Math.min(1, (n - i) / 240); e *= so; }
  }
}
/** Perdesi f0'dan f1'e kayan sinüs */
function kayan(o: Float32Array, bas: number, f0: number, f1: number, sure: number, g: number, atak = 0.008) {
  const b = Math.floor(bas * SR), n = Math.min(o.length - b, Math.floor(sure * SR));
  for (let i = 0, faz = 0; i < n; i++) { const u = i / n; faz += (T2 * f0 * Math.pow(f1 / f0, u)) / SR; o[b + i] += Math.sin(faz) * g * Math.min(1, i / (atak * SR)) * (1 - u) * (1 - u); }
}
/** Süpürülen bant geçiren gürültü: hava. tepeAn: zarfın en yüksek olduğu an (0..1) */
function hava(o: Float32Array, bas: number, sure: number, f0: number, f1: number, q: number, g: number, tepeAn = 0.3) {
  const b = Math.floor(bas * SR), n = Math.min(o.length - b, Math.floor(sure * SR)), r = rng(Math.round(f0 + f1)), k = 1 / q;
  let a = 0, c = 0;
  for (let i = 0; i < n; i++) {
    const u = i / n, w = Math.tan((Math.PI * f0 * Math.pow(f1 / f0, u)) / SR), p = 1 / (1 + w * (w + k)), v3 = r() * 2 - 1 - c, v1 = p * (a + w * v3), v2 = c + w * v1;
    a = 2 * v1 - a; c = 2 * v2 - c;
    const z = u < tepeAn ? u / tepeAn : (1 - u) / (1 - tepeAn);
    o[b + i] += v1 * k * z * z * g;
  }
}
/** Bankadaki hazır örnek (bağlama teli, düm): ezgiler müzikle aynı sazdan çıksın */
function ornek(o: Float32Array, m: Motor, ad: string, bas: number, g: number) {
  const x = ic(m).b.get(ad)?.getChannelData(0); if (!x) return;
  const b = Math.floor(bas * SR), n = Math.min(o.length - b, x.length);
  for (let i = 0; i < n; i++) o[b + i] += x[i] * g;
}
const tel = (o: Float32Array, m: Motor, nota: number, bas: number, g: number) => { ornek(o, m, telAdi('b', nota), bas, g); can(o, bas, nota + 12, 0.45, g * 0.16, 0.5); };

// --- Tarifler: [süre sn, tepe genliği, doldurucu] ---
type Tarif = [number, number, (o: Float32Array, m: Motor) => void];
/** Madalya ezgileri: [nota, an, güç] */
const EZGI: readonly (readonly (readonly [number, number, number])[])[] = [
  [[62, 0, 0.8], [69, 0.16, 1]],
  [[62, 0, 0.7], [67, 0.13, 0.75], [69, 0.26, 0.8], [74, 0.42, 1]],
  [[62, 0, 0.7], [65, 0.11, 0.65], [69, 0.22, 0.75], [74, 0.33, 0.9], [72, 0.52, 0.6], [74, 0.63, 0.7], [81, 0.78, 1], [69, 0.8, 0.6], [62, 0.82, 0.6]],
  // Dedenin rekoru: temanın ilk cümlesi, sonra tam karar
  [[69, 0, 0.8], [70, 0.24, 0.75], [69, 0.48, 0.8], [67, 0.66, 0.7], [65, 0.9, 0.65], [67, 1.02, 0.7], [69, 1.2, 0.85], [74, 1.52, 1], [62, 1.54, 0.7], [69, 1.56, 0.65], [81, 1.9, 0.8], [77, 1.92, 0.5]],
];
const TARIF: Record<string, Tarif> = {
  jeton1: [0.3, 0.5, (o) => { can(o, 0, 86, 0.28, 1); }],
  jeton5: [0.5, 0.62, (o) => { can(o, 0, 86, 0.4, 1); can(o, 0.045, 93, 0.42, 0.7); can(o, 0, 74, 0.25, 0.35); }],
  jeton25: [0.95, 0.75, (o) => { can(o, 0, 74, 0.6, 0.6); can(o, 0, 86, 0.7, 1); can(o, 0.06, 93, 0.7, 0.8); can(o, 0.12, 98, 0.8, 0.7); hava(o, 0.05, 0.5, 6000, 11000, 2, 0.12); }],
  kademe1: [0.16, 0.34, (o) => { can(o, 0, 74, 0.12, 1); hava(o, 0, 0.03, 3000, 2500, 1.5, 0.8, 0.1); }],
  kademe2: [0.18, 0.42, (o) => { can(o, 0, 81, 0.14, 1); hava(o, 0, 0.03, 3800, 3200, 1.5, 0.8, 0.1); }],
  // Üçüncü tık "hazır" der: iki notalı, uzun
  kademe3: [0.55, 0.62, (o) => { can(o, 0, 86, 0.14, 0.9); can(o, 0.075, 93, 0.45, 1, 1.4); can(o, 0.075, 81, 0.35, 0.5); hava(o, 0, 0.03, 4600, 4000, 1.5, 0.8, 0.1); }],
  turbo: [0.95, 0.85, (o) => { hava(o, 0, 0.9, 350, 4200, 1.6, 1, 0.18); kayan(o, 0, 150, 46, 0.35, 0.9, 0.004); kayan(o, 0.01, hz(62), hz(86), 0.45, 0.22, 0.03); }],
  turboBit: [0.4, 0.2, (o) => { hava(o, 0, 0.38, 2200, 500, 1.4, 1, 0.15); }],
  numara: [0.85, 0.7, (o) => { hava(o, 0, 0.45, 600, 2800, 3, 0.7, 0.6); can(o, 0.1, 81, 0.3, 0.6); can(o, 0.19, 86, 0.3, 0.7); can(o, 0.28, 93, 0.55, 0.85); }],
  kilpayi: [0.34, 0.45, (o) => { hava(o, 0, 0.32, 1500, 3600, 14, 1, 0.55); hava(o, 0, 0.32, 700, 1200, 2, 0.18, 0.5); }],
  kasa: [0.7, 0.6, (o, m) => { can(o, 0, 81, 0.2, 0.7); can(o, 0.08, 86, 0.55, 1); can(o, 0.08, 74, 0.45, 0.5); ornek(o, m, 'dum0', 0.08, 0.5); }],
  dustu: [0.7, 0.5, (o) => { kayan(o, 0, hz(69), hz(67), 0.22, 0.8); kayan(o, 0.16, hz(65), hz(57), 0.5, 1); hava(o, 0, 0.5, 900, 200, 1, 0.3, 0.2); }],
  gorev: [1, 0.68, (o, m) => { tel(o, m, 69, 0, 0.8); tel(o, m, 74, 0.11, 1); can(o, 0.22, 93, 0.6, 0.35); }],
  seviye: [1.8, 0.82, (o, m) => { [62, 65, 67, 69, 72, 74].forEach((n, i) => tel(o, m, n, i * 0.075, 0.55 + i * 0.07)); for (const n of [86, 93, 98]) can(o, 0.5, n, 1.1, 0.22); ornek(o, m, 'dum0', 0.45, 0.8); hava(o, 0.05, 0.6, 1200, 8000, 2, 0.15, 0.75); }],
  say: [0.11, 0.3, (o) => { can(o, 0, 86, 0.09, 1, 0.7); }],
  satinal: [0.85, 0.7, (o) => { hava(o, 0, 0.05, 5000, 4000, 1.5, 0.7, 0.1); can(o, 0.02, 93, 0.3, 0.8); can(o, 0.1, 98, 0.65, 1); can(o, 0.1, 86, 0.5, 0.45); }],
  olmaz: [0.3, 0.38, (o) => { kayan(o, 0, hz(57), hz(56), 0.13, 1); kayan(o, 0.12, hz(53), hz(51), 0.17, 1); }],
  tak: [0.22, 0.5, (o) => { hava(o, 0, 0.04, 2600, 1800, 1.2, 0.8, 0.1); kayan(o, 0, 320, 170, 0.09, 1, 0.002); can(o, 0.035, 81, 0.18, 0.4); }],
};
EZGI.forEach((notalar, i) => {
  TARIF['madalya' + (i + 1)] = [notalar[notalar.length - 1][1] + 1.6, 0.72 + i * 0.07, (o, m) => {
    for (const [n, an, g] of notalar) tel(o, m, n, an, g);
    const son = i === 3 ? 1.52 : notalar[notalar.length - 1][1];
    if (i >= 1) ornek(o, m, 'dum0', son, 0.7);
    if (i >= 2) { for (const n of [86, 93, 98]) can(o, son, n, 1.3, 0.14); hava(o, son, 0.9, 5000, 10000, 1.5, 0.07, 0.15); }
  }];
});

function kasa(m: Motor): Kasa { let k = kasalar.get(m); if (!k) kasalar.set(m, (k = { tampon: new Map(), calan: [], sira: 0, sonJeton: -Infinity })); return k; }
function tampon(m: Motor, k: Kasa, ad: string): AudioBuffer {
  let b = k.tampon.get(ad); if (b) return b;
  const [sure, h, doldur] = TARIF[ad], o = new Float32Array(Math.round(sure * SR));
  doldur(o, m);
  let t = 1e-9; for (const v of o) t = Math.max(t, Math.abs(v));
  const son = Math.floor(0.02 * SR); for (let i = 0; i < o.length; i++) o[i] *= (h / t) * Math.min(1, (o.length - i) / son);
  b = m.ctx.createBuffer(1, o.length, SR); b.copyToChannel(o, 0); k.tampon.set(ad, b); return b;
}
function sus(k: Kasa, i: number, t: number) { const c = k.calan[i]; c.v.gain.setTargetAtTime(0, t, 0.008); c.s.stop(t + 0.05); k.calan.splice(i, 1); }
/** tek: aynı adlı önceki ses susar (sayma, ezgi üst üste binmesin) */
function cal(m: Motor, ad: string, t: number, g = 1, oran = 1, tek = false) {
  const k = kasa(m), c = m.ctx, an = Math.max(c.currentTime, t), b = tampon(m, k, ad);
  for (let i = k.calan.length - 1; i >= 0; i--) if (k.calan[i].son <= an) k.calan.splice(i, 1); else if (tek && k.calan[i].ad === ad) sus(k, i, an);
  while (k.calan.length >= EN_COK) sus(k, 0, an);
  const s = c.createBufferSource(), v = c.createGain(); // Yığılmada her yeni ses biraz kısılır: tepe tavana dayanmasın
  s.buffer = b; s.playbackRate.value = oran; v.gain.value = g * 0.88 * Math.min(1, 1.5 / Math.sqrt(k.calan.length + 1));
  s.connect(v).connect(ic(m).arayuzG); s.start(an); k.calan.push({ ad, s, v, son: an + b.duration / oran });
}
/** Art arda jetonlar dizide tırmanır; en üstte son üç perde arasında döner */
function jeton(m: Motor, deger: number, t: number) {
  const k = kasa(m); k.sira = t - k.sonJeton > JETON_BOSLUK ? 0 : k.sira + 1; k.sonJeton = t;
  const n = JETON_DIZI.length, i = k.sira < n ? k.sira : n - 3 + ((k.sira - n) % 3);
  cal(m, deger >= 25 ? 'jeton25' : deger >= 5 ? 'jeton5' : 'jeton1', t, 1, hz(JETON_DIZI[i]) / hz(JETON_DIZI[0]));
}

/** Sürüşteki yeni olaylar: jeton, sarj, turbo, turboBit, numara. t: AudioContext saati */
export function olayCal(m: Motor, o: Olay, t: number) {
  if (o.tur === 'jeton') jeton(m, o.deger, t);
  else if (o.tur === 'sarj') cal(m, 'kademe' + Math.max(1, Math.min(3, o.deger)), t);
  else if (o.tur === 'turbo') cal(m, 'turbo', t, 0.6 + 0.2 * Math.min(3, o.deger), 1.1 - 0.07 * Math.min(3, o.deger), true);
  else if (o.tur === 'turboBit') cal(m, 'turboBit', t);
  else if (o.tur === 'numara') cal(m, 'numara', t, 1, Math.abs(o.deger) > 1 ? hz(89) / hz(86) : 1);
}
/** Kombo ve puan */
export function puanCal(m: Motor, o: PuanOlay) {
  const t = m.ctx.currentTime;
  if (o.tur === 'kilpayi') cal(m, 'kilpayi', t, 0.55 + 0.15 * o.seviye, 0.9 + 0.1 * o.seviye, true);
  else if (o.tur === 'komboBitti') { if (o.metin) cal(m, 'kasa', t, 0.75 + 0.08 * o.seviye); }
  else if (o.tur === 'komboDustu') cal(m, 'dustu', t);
}
/** Sonuç ekranı ve atölye */
export function odulCal(m: Motor, ad: OdulAdi, v = 0) {
  const t = m.ctx.currentTime;
  if (ad === 'madalya') cal(m, 'madalya' + Math.max(1, Math.min(4, v || 1)), t, 1, 1, true);
  // v sayılan sıra: perde iki oktav içinde tırmanır
  else if (ad === 'jetonSay') cal(m, 'say', t, 1, hz(JETON_DIZI[Math.max(0, v) % JETON_DIZI.length]) / hz(86), true);
  else cal(m, ad, t, 1, 1, true);
}
