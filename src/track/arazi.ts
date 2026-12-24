import { ara, fbm, gurultu, kar01, kis } from '../core/rng';
import { rampaYuksekligi } from './rampa';
import { izdusum, N, ORNEK, OZEL, yolda, zdenS, type Izdusum, type YolNokta } from './parkur';

const iz: Izdusum = { s: 0, u: 0, uzaklik: 0 };
const yn: YolNokta = { x: 0, y: 0, z: 0, yon: 0, egrilik: 0, en: 0 };

/** Yol kenarından e metre dışarıda, yan yamacın yol kotuna göre yüksekliği. taraf: -1 sol, 1 sağ. */
function yamac(s: number, taraf: number, e: number, x: number, z: number): number {
  const kO = kar01(1020, 1160, s) * (1 - kar01(2040, 2140, s)), kK = kar01(2040, 2140, s) * (1 - kar01(2960, 3020, s)), kS = kar01(2960, 3020, s);
  const kZ = 1 - kO - kK - kS;
  let h = 0;
  if (kZ > 0.001) {
    const uz = Math.min(e, 150);
    const sol = -0.24 * uz - 0.24 * Math.max(0, Math.min(uz, 60) - 4) - 0.0008 * uz * uz, sag = 0.2 * uz + 0.0008 * uz * uz;
    h += kZ * ((taraf < 0 ? sol - 0.42 * Math.max(0, Math.min(e, 620) - 150) : sag + 0.12 * Math.max(0, Math.min(e, 500) - 150)) + fbm(x / 34, z / 34, 3, 5) * kis(e / 14, 0, 1) * 7 + Math.max(0, fbm(x / 15, z / 15, 3, 6)) * kis((e - 10) / 40, 0, 1) * 9);
  }
  if (kO > 0.001) h += kO * ((taraf < 0 ? -0.13 : 0.24) * Math.min(e, 140) + (taraf < 0 ? -0.22 : 0.16) * Math.max(0, Math.min(e, 520) - 140) + fbm(x / 22, z / 22, 3, 8) * kis(e / 9, 0, 1) * 3.6);
  if (kK > 0.001) h += kK * ((taraf < 0 ? -0.09 : 0.13) * Math.max(0, Math.min(e, 160) - 1) + fbm(x / 40, z / 40, 2, 9) * kis((e - 14) / 30, 0, 1) * 5);
  if (kS > 0.001) h += kS * (taraf < 0 ? -0.05 : 0.07) * Math.max(0, Math.min(e, 160) - 3);
  return h;
}

/** Yolun kendi yüzey biçimi (u, s) */
function yolProfili(s: number, u: number, yari: number): number {
  const a = Math.abs(u), e = a - yari;
  let h = 0;
  // Kenar yığını
  // Geçişler birkaç metreye yayılır: s'de ani değişim kenarda basamak olur.
  const yigin = 0.42 - 0.2 * kar01(2985, 3015, s) - 0.22 * kar01(3373, 3385, s) * (1 - kar01(3535, 3547, s));
  if (e > -1.1) h += yigin * kar01(-1.1, 0.5, e) * (1 - 0.55 * kar01(0.7, 2.6, e));
  // Virajlarda hafif yatıklık
  const k = yolda(s, yn).egrilik;
  h += -kis(k * 3.2, -0.09, 0.09) * kis(u, -yari, yari) * (1 - kar01(1, 9, e));
  // Pist dalgası
  if (e > 9) return h;
  const koy = kar01(2095, 2105, s);
  if (koy < 1) h += 0.05 * gurultu(s / 5.5, u / 3, 31) * (1 - koy);
  if (koy > 0 && s < 3000) h += 0.06 * gurultu(s / 3.1, u / 1.6, 32) * koy * (1 - kar01(2988, 3000, s));
  // Oluk
  if (s > OZEL.oluk[0] && s < OZEL.oluk[1]) h += 0;
  return h;
}
/** Basamaklı geçidin düz eğime farkı */
function basamak(s: number): number {
  const [a, b] = OZEL.merdiven;
  if (s < a || s > b) return 0;
  const n = OZEL.basamak, L = (b - a) / n, f = ((s - a) / L) % 1;
  return 0.27 * L * (f - kar01(0.78, 1, f)) * 0.95;
}

/** Çözümleyici arazi yüksekliği. Kaynak budur; oyun aşağıdaki ızgaradan okur. */
export function yukseklikHam(x: number, z: number): number {
  izdusum(x, z, -1, iz);
  // Parkurun iki ucu: arkada zirveye tırmanır, istasyondan sonra ovaya iner.
  const son = iz.s > N + 45 ? -0.2 * Math.min(iz.s - N - 45, 500) : iz.s < -28 ? 0.32 * Math.min(-28 - iz.s, 260) : 0;
  // Yolun olmadığı uçlarda düz şerit kalmasın
  const uc = Math.max(kar01(-6, -45, iz.s), kar01(N + 20, N + 70, iz.s));
  return son + govde(x, z) + rampaYuksekligi(iz.s, iz.u) + (uc > 0 ? uc * (fbm(x / 26, z / 26, 4, 61) * 7 + Math.max(0, fbm(x / 60, z / 60, 3, 62)) * 16) : 0);
}
function govde(x: number, z: number): number {
  const s0 = iz.s, u = iz.u, d = iz.uzaklik;
  const y0 = yolda(s0, yn).y, yari = yn.en / 2;
  const e = d - yari;
  const taraf = u < 0 ? -1 : 1;
  if (e <= 3.2) {
    const h = y0 + yolProfili(s0, u, yari) + basamak(s0);
    return e <= 0 ? h : h + yamac(s0, taraf, e, x, z) * kar01(0, 3.2, e);
  }
  // Uzakta: çevredeki yol kotlarının yumuşak ağırlığı; viraj içlerinde kırık oluşmaz.
  const lam = 1.6 + 0.3 * (e - 3.2), orta = zdenS(z);
  const r = Math.min(30 + d * 1.5, 330);
  const a = Math.max(0, Math.floor(Math.min(s0, orta) - r)), b = Math.min(N - 1, Math.ceil(Math.max(s0, orta) + r));
  const adim = d < 24 ? 2 : 5;
  let w = 0, t = 0, tu = 0, ts = 0;
  for (let i = a; i <= b; i += adim) {
    const dx = x - ORNEK.x[i], dz = z - ORNEK.z[i];
    const di = Math.sqrt(dx * dx + dz * dz) - d;
    if (di > lam * 7) continue;
    const g = Math.exp(-di / lam);
    const yan = (dx * Math.cos(ORNEK.yon[i]) + dz * Math.sin(ORNEK.yon[i])) / Math.max(1, d);
    w += g; t += g * ORNEK.y[i]; tu += g * kis(yan * 1.3, -1, 1); ts += g * i;
  }
  const ys = w > 0 ? t / w : y0, yu = w > 0 ? tu / w : taraf, ss = w > 0 ? ts / w : s0;
  const yk = yolProfili(s0, u, yari);
  const g = kis((yu + 1) / 2, 0, 1);
  // e=3,2'de yakın dalla aynı değerden başlasın: kesit s0'dan ağırlıklı ortalamaya yavaşça geçer.
  const gec = kar01(3.2, 12, e), sy = ara(s0, ss, gec);
  return ara(y0, ys, kar01(3.2, 14, e)) + yk + basamak(s0) * (1 - gec) + ara(yamac(sy, -1, e, x, z), yamac(sy, 1, e, x, z), kar01(3.2, 12, e) * g + (1 - kar01(3.2, 12, e)) * (taraf > 0 ? 1 : 0));
}

/** 0,5 m ızgara, 32 m parçalar; hem fizik hem çizim aynı değerleri okur. */
export const HUCRE = 0.5, PARCA = 32, PN = PARCA / HUCRE + 1;
const onbellek = new Map<number, Float32Array>();
const anahtar = (i: number, j: number) => (i + 4096) * 16384 + (j + 8192);
export function parca(i: number, j: number): Float32Array {
  const k = anahtar(i, j);
  let p = onbellek.get(k);
  if (!p) {
    p = new Float32Array(PN * PN);
    for (let b = 0; b < PN; b++) for (let a = 0; a < PN; a++) p[b * PN + a] = yukseklikHam(i * PARCA + a * HUCRE, j * PARCA + b * HUCRE);
    onbellek.set(k, p);
  }
  return p;
}
/** İş parçacığından gelen hazır parçayı önbelleğe koy */
export function parcaKoy(i: number, j: number, p: Float32Array) { const k = anahtar(i, j); if (!onbellek.has(k)) onbellek.set(k, p); }
/** Tek nokta için ucuz okuma: parça hazırsa ızgaradan, değilse doğrudan. Yalnız yerleşimde kullanılır. */
export function yukseklikTek(x: number, z: number): number {
  return onbellek.has(anahtar(Math.floor(x / PARCA), Math.floor(z / PARCA))) ? yukseklik(x, z) : yukseklikHam(x, z);
}
export function yukseklik(x: number, z: number): number {
  const i = Math.floor(x / PARCA), j = Math.floor(z / PARCA);
  const p = parca(i, j);
  const fx = (x - i * PARCA) / HUCRE, fz = (z - j * PARCA) / HUCRE;
  const a = Math.min(PN - 2, Math.floor(fx)), b = Math.min(PN - 2, Math.floor(fz)), tx = fx - a, tz = fz - b;
  const o = b * PN + a;
  return ara(ara(p[o], p[o + 1], tx), ara(p[o + PN], p[o + PN + 1], tx), tz);
}
