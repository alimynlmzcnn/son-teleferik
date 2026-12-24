import * as THREE from 'three/webgpu';
import * as TSL from 'three/tsl';
import { ara, gurultu, kar01, rng } from '../core/rng';
import { ortakGurultu } from './dokular';

// TSL tipleri uzun ifadelerde yetersiz kaldığı için gevşek kullanılır
const { abs, acos, atan, clamp, cross, dot, exp, float, floor, fract, hash, If, length, Loop, max, mix, normalize, oneMinus, pow, screenCoordinate, select, sign, sin, smoothstep, texture, vec2, vec3 } = TSL as any;

export type R3 = [number, number, number];
export type R4 = [number, number, number, number];
/** Parkurun bir metresindeki bütün ışık. Renkler doğrusal, açılar derece; iki anahtar arası yumuşak karışır. */
export interface GokAnahtar {
  s: number;
  /** ışık kaynağının yönü: kuzeyden sağa ve ufuktan yukarı */ az: number; el: number;
  ust: R3; /** ufkun üstündeki kuşak, w: gücü */ orta: R4; ufuk: R3; /** ışık yönündeki ufuk */ gufuk: R3; /** orta uzaklığın havası */ mavi: R3;
  gunes: R3; siddet: number; gok: R3; gokS: number; yer: R3;
  sis: number; /** ikinci sis: yoğunluk, üst kot, kenar yumuşaklığı, 6 km'de açık kalan pay */ katman: R4;
  /** kaynağın çevresindeki parlama */ hale: R3; /** diskin parlaklığı */ disk: number; /** huzme ve cam parıltısı payı */ isin: number; /** 22° buz halkası */ buz: number; /** güneş sütunu */ sutun: number; yildiz: number;
  bulut: R3; bulutG: R3; /** eşik, geçiş, örtü, sıklık */ bulutA: R4;
  poz: number; gece: number; doygun: number; kontrast: number; sicak: R3; golge: R3;
  /** kar yağışı çarpanı, buz tozu payı, en az rüzgâr (m/s), yerde savrulan kar */ hava: R4; /** yere yatan sis perdeleri: güç, akış hızı */ perde: [number, number];
}
export interface Gok {
  an: GokAnahtar[];
  /** ayın yarıçapı (derece); 0: güneş */ ay: number; kutup: number; samanyolu: number;
  /** sis üst kotu oyuncunun kotuna bağlı mı, dünyaya mı */ bagli: boolean;
  /** bulut denizi: kot farkı, dalga boyu payı (0: deniz yok), yakında açılma, altından vuran şehir ışığı */ deniz: R4;
  /** esintinin sisi dalgalandırma payı */ esinti: number; /** ağaç ve kumaş rüzgârı */ ruzgar: number;
  canli?: (o: GokAnahtar, t: number) => void;
}
/** Her anahtar bir öncekini devralır; yalnız değişen yazılır */
const dizi = (ilk: GokAnahtar, ...ek: (Partial<GokAnahtar> & { s: number })[]) => ek.reduce((l, e) => (l.push({ ...l[l.length - 1], ...e }), l), [ilk]);
const kat = (a: R3, k: number) => { a[0] *= k; a[1] *= k; a[2] *= k; };
/** 0..1 arasında ağır ağır gezinen değer */
const gezin = (t: number, tohum: number) => gurultu(t, 0.5, tohum) * 0.5 + 0.5;

export const GOKLER: Record<string, Gok> = {
  // Güneş ufuktan yeni ayrılmış: şeftali ufuk, leylak gölge, vadide ışığı tutan ince sis
  sabah: {
    ay: 0, kutup: 0, samanyolu: 0, bagli: true, deniz: [-6, 0.8, 0, 0], esinti: 0, ruzgar: 0.55,
    an: dizi(
      { s: 0, az: 16, el: 5.4, ust: [0.075, 0.15, 0.43], orta: [0.85, 0.46, 0.66, 0.5], ufuk: [0.6, 0.45, 0.62], gufuk: [1.75, 0.76, 0.46], mavi: [0.31, 0.32, 0.6], gunes: [1, 0.54, 0.36], siddet: 8.2, gok: [0.5, 0.54, 1], gokS: 1.05, yer: [0.58, 0.46, 0.58], sis: 0.00035, katman: [0.004, -16, 6, 0.2], hale: [1.4, 0.7, 0.42], disk: 34, isin: 1, buz: 0.05, sutun: 0.7, yildiz: 0, bulut: [1.7, 0.8, 0.66], bulutG: [0.42, 0.36, 0.62], bulutA: [0.47, 0.22, 0.85, 0.05], poz: 0.92, gece: 0.12, doygun: 1.26, kontrast: 1.1, sicak: [1.02, 0.99, 1], golge: [0.004, 0.001, 0.01], hava: [0.5, 0.95, 0, 0], perde: [0.12, 0.02] },
      { s: 900 },
      { s: 1200, az: 24, el: 7, gufuk: [1.7, 0.78, 0.46], siddet: 7.8, sis: 0.0009, katman: [0.011, -5, 3.5, 0.15], perde: [0.42, 0.018], gokS: 1, poz: 0.98, hava: [0.7, 0.95, 0, 0] },
      { s: 2020 },
      { s: 2240, az: 10, el: 8, siddet: 7, katman: [0.0085, -5, 4, 0.18], perde: [0.3, 0.018], gece: 0.3, poz: 0.96 },
      { s: 2920 },
      { s: 3120, az: 12, el: 9.5, gufuk: [1.8, 0.86, 0.46], siddet: 7.2, katman: [0.0065, -5, 4, 0.18], perde: [0.2, 0.018], gece: 0.32 },
      { s: 3800 },
    ),
  },
  // Zirve sis denizinin üstünde güneşte; yol denize dalar, altında her uzaklık bir ton açılır
  sis: {
    ay: 0, kutup: 0, samanyolu: 0, bagli: false, deniz: [52, 0.82, 1, 0], esinti: 0, ruzgar: 0.35,
    an: dizi(
      { s: 0, az: -16, el: 15, ust: [0.045, 0.14, 0.42], orta: [0.5, 0.6, 0.78, 0.2], ufuk: [0.4, 0.53, 0.74], gufuk: [1.55, 0.98, 0.55], mavi: [0.17, 0.29, 0.52], gunes: [1, 0.74, 0.47], siddet: 6.4, gok: [0.46, 0.64, 1], gokS: 0.95, yer: [0.6, 0.62, 0.68], sis: 0.0004, katman: [0.02, 388, 9, 0.2], hale: [1.3, 0.85, 0.5], disk: 36, isin: 1, buz: 0, sutun: 0, yildiz: 0, bulut: [1.65, 1.2, 0.85], bulutG: [0.4, 0.5, 0.7], bulutA: [0.54, 0.22, 0.6, 0.04], poz: 0.84, gece: 0.1, doygun: 1.16, kontrast: 1.08, sicak: [1.01, 1, 0.99], golge: [0, 0.003, 0.008], hava: [0.12, 0.8, 0, 0], perde: [0, 0.012] },
      { s: 860 },
      { s: 1030, el: 16, az: -6, ust: [0.52, 0.57, 0.64], orta: [0.6, 0.64, 0.7, 0], ufuk: [0.62, 0.67, 0.74], gufuk: [1.25, 1.02, 0.78], mavi: [0.55, 0.61, 0.7], siddet: 3.6, gok: [0.8, 0.88, 1], gokS: 1.35, sis: 0.0004, katman: [0.0135, 388, 9, 0], hale: [0.6, 0.5, 0.38], disk: 4, isin: 0.75, bulutA: [0.56, 0.22, 0, 0.04], perde: [0.5, 0.012] },
      { s: 1240, az: 14, el: 14, ust: [0.36, 0.42, 0.5], ufuk: [0.45, 0.51, 0.59], gufuk: [1.12, 0.92, 0.7], mavi: [0.36, 0.43, 0.52], gunes: [1, 0.84, 0.64], siddet: 2.8, gokS: 1.2, hale: [0.5, 0.4, 0.29], disk: 3, isin: 0.8, gece: 0.4, poz: 0.98, perde: [0.8, 0.012] },
      { s: 2030 },
      { s: 2240, az: 4, el: 11, ust: [0.22, 0.27, 0.345], ufuk: [0.29, 0.345, 0.425], gufuk: [0.75, 0.58, 0.44], mavi: [0.23, 0.285, 0.37], siddet: 1.6, gok: [0.7, 0.82, 1], gokS: 0.92, yer: [0.3, 0.32, 0.37], hale: [0.26, 0.2, 0.15], disk: 1.4, isin: 0.45, gece: 0.76, poz: 1.12, katman: [0.0115, 388, 9, 0], perde: [0.65, 0.012] },
      { s: 2930 },
      { s: 3130, az: 6, el: 9, ust: [0.1, 0.135, 0.2], ufuk: [0.15, 0.185, 0.26], gufuk: [0.36, 0.3, 0.28], mavi: [0.115, 0.15, 0.225], gunes: [0.8, 0.82, 1], siddet: 0.7, gokS: 0.62, yer: [0.14, 0.16, 0.22], hale: [0.09, 0.075, 0.07], disk: 0.3, isin: 0.1, gece: 1, poz: 1.28, katman: [0.0125, 388, 9, 0], perde: [0.5, 0.012], doygun: 1.2 },
      { s: 3800 },
    ),
  },
  // Dolunay karşıda: gümüş kar, lacivert gölge, 22 derecelik buz halkası
  dolunay: {
    ay: 2.7, kutup: 0, samanyolu: 0, bagli: true, deniz: [0, 1, 0, 0.5], esinti: 0, ruzgar: 0.7,
    an: dizi(
      { s: 0, az: -10, el: 17, ust: [0.0016, 0.006, 0.03], orta: [0.02, 0.045, 0.12, 0], ufuk: [0.017, 0.04, 0.11], gufuk: [0.06, 0.1, 0.2], mavi: [0.013, 0.03, 0.09], gunes: [0.66, 0.8, 1], siddet: 2.6, gok: [0.2, 0.36, 1], gokS: 0.36, yer: [0.07, 0.1, 0.2], sis: 0.0003, katman: [0.0035, -14, 7, 0.2], hale: [0.11, 0.16, 0.27], disk: 0, isin: 0.3, buz: 0.012, sutun: 0, yildiz: 1.2, bulut: [0.2, 0.26, 0.4], bulutG: [0.012, 0.024, 0.065], bulutA: [0.5, 0.2, 0.8, 0.05], poz: 1.5, gece: 1, doygun: 1.12, kontrast: 1.1, sicak: [0.98, 1, 1.03], golge: [0, 0.0015, 0.006], hava: [0.4, 0.9, 0, 0], perde: [0.1, 0.012] },
      { s: 900 },
      { s: 1200, az: 8, el: 21, siddet: 3.2, gokS: 0.46, katman: [0.006, -6, 5, 0.18], perde: [0.3, 0.012] },
      { s: 2020 },
      { s: 2240, az: 2, el: 18, siddet: 2.5, gokS: 0.44 },
      { s: 2920 },
      { s: 3120, az: 1, el: 17, siddet: 2, gokS: 0.44, ufuk: [0.026, 0.042, 0.105], poz: 1.4 },
      { s: 3800 },
    ),
  },
  // Yatık kar, alçak karşıtlık; bulut aralandıkça güneş patlar
  tipi: {
    ay: 0, kutup: 0, samanyolu: 0, bagli: true, deniz: [0, 0, 0, 0], esinti: 1, ruzgar: 2.3,
    an: dizi(
      { s: 0, az: 10, el: 15, ust: [0.19, 0.25, 0.35], orta: [0.4, 0.46, 0.56, 0], ufuk: [0.29, 0.35, 0.46], gufuk: [0.85, 0.64, 0.43], mavi: [0.22, 0.28, 0.39], gunes: [1, 0.84, 0.63], siddet: 1.5, gok: [0.66, 0.8, 1], gokS: 0.85, yer: [0.3, 0.34, 0.42], sis: 0.0078, katman: [0, -10, 6, 0], hale: [0.5, 0.4, 0.28], disk: 0, isin: 0.7, buz: 0, sutun: 0, yildiz: 0, bulut: [0.7, 0.7, 0.72], bulutG: [0.3, 0.36, 0.46], bulutA: [0.4, 0.4, 0, 0.05], poz: 0.95, gece: 0.3, doygun: 1.1, kontrast: 1.04, sicak: [1, 1, 1.01], golge: [0, 0.003, 0.008], hava: [2.6, 0.12, 14, 1], perde: [0.9, 0.42] },
      { s: 950 },
      { s: 1200, az: 20, ust: [0.165, 0.215, 0.305], ufuk: [0.245, 0.3, 0.4], gufuk: [0.72, 0.54, 0.37], mavi: [0.195, 0.245, 0.345], sis: 0.0084, gece: 0.45, poz: 1.02, hava: [2.2, 0.12, 9, 0.7], perde: [0.7, 0.3] },
      { s: 2030 },
      { s: 2240, az: 6, ust: [0.13, 0.17, 0.24], ufuk: [0.19, 0.235, 0.315], gufuk: [0.56, 0.42, 0.3], mavi: [0.15, 0.19, 0.27], gokS: 0.8, yer: [0.25, 0.28, 0.34], hale: [0.3, 0.23, 0.16], gece: 0.8, poz: 1.12, hava: [2.2, 0.1, 11, 0.8] },
      { s: 2930 },
      { s: 3130, az: 4, ust: [0.075, 0.1, 0.155], ufuk: [0.12, 0.15, 0.215], gufuk: [0.32, 0.25, 0.22], mavi: [0.095, 0.122, 0.185], siddet: 0.8, gokS: 0.62, yer: [0.12, 0.14, 0.19], hale: [0.13, 0.1, 0.08], gece: 1, poz: 1.28, doygun: 1.16 },
      { s: 3800 },
    ),
    canli(o, t) { // 3-5 sn süren aralanmalar; geçiş bir saniyeden uzun, göz almaz
      const p = kar01(0.5, 0.82, gezin(t * 0.21, 5));
      o.siddet *= 1 + 3.6 * p; kat(o.gufuk, 0.8 + 0.75 * p); kat(o.hale, 0.35 + 1.7 * p); o.disk = 7 * p * p; o.sis *= 1.08 - 0.38 * p; o.gokS *= 1 + 0.12 * p;
    },
  },
  // Kuzey ışığı: ışığını kara da düşürür; yeşil vurur, gölge mora döner
  kutup: {
    ay: 0, kutup: 1, samanyolu: 0.12, bagli: true, deniz: [0, 1, 0, 0.45], esinti: 0, ruzgar: 0.6,
    an: dizi(
      { s: 0, az: -6, el: 34, ust: [0.0012, 0.0035, 0.018], orta: [0.01, 0.03, 0.06, 0], ufuk: [0.006, 0.02, 0.046], gufuk: [0.012, 0.05, 0.055], mavi: [0.006, 0.018, 0.045], gunes: [0.4, 0.95, 0.68], siddet: 1.05, gok: [0.46, 0.34, 1], gokS: 0.36, yer: [0.06, 0.12, 0.14], sis: 0.0003, katman: [0.0035, -14, 7, 0.2], hale: [0, 0, 0], disk: 0, isin: 0, buz: 0, sutun: 0, yildiz: 1.9, bulut: [0.03, 0.09, 0.09], bulutG: [0.006, 0.014, 0.03], bulutA: [0.6, 0.2, 0, 0.05], poz: 1.6, gece: 1, doygun: 1.24, kontrast: 1.08, sicak: [1, 1, 1], golge: [0.001, 0.001, 0.005], hava: [0.35, 0.92, 0, 0], perde: [0.08, 0.012] },
      { s: 900 },
      { s: 1200, az: 6, siddet: 1.45, gokS: 0.48, katman: [0.0055, -6, 5, 0.18], perde: [0.22, 0.012] },
      { s: 2020 },
      { s: 2240, az: 0, siddet: 1.25 },
      { s: 2920 },
      { s: 3120, az: 0, siddet: 1.1, gokS: 0.44, ufuk: [0.012, 0.026, 0.055], poz: 1.45 },
      { s: 3800 },
    ),
    canli(o, t) { // perde güçlendikçe kar yeşile, sönerken mora kayar
      const a = gezin(t * 0.09, 11), b = gezin(t * 0.06, 23); o.siddet *= 0.72 + 0.56 * a;
      o.gunes[0] = ara(o.gunes[0], 0.62, b * 0.5); o.gunes[1] = ara(o.gunes[1], 0.72, b * 0.5); o.gunes[2] = ara(o.gunes[2], 1, b * 0.5); o.gok[0] = ara(o.gok[0], 0.16, a * 0.4); o.gok[1] = ara(o.gok[1], 0.72, a * 0.4);
    },
  },
};
/** hava.ts'nin okuduğu sayılar; klasikte hepsi 0 */
export const HAVA = { pul: 0, ruzgar: 0, savrul: 0, perde: 0, akis: 0 };
const ALAN = Object.keys(GOKLER.sabah.an[0]) as (keyof GokAnahtar)[];
export const bosAnahtar = (): GokAnahtar => structuredClone(GOKLER.sabah.an[0]);
/** g göğünün s metresindeki ışığını o'ya yazar; ayırma yapmaz */
export function gokAni(g: Gok, s: number, t: number, o: GokAnahtar) {
  const L = g.an; let i = 0; while (i < L.length - 2 && L[i + 1].s <= s) i++;
  const a = L[i], b = L[i + 1], f = kar01(a.s, b.s, s);
  for (const k of ALAN) { const p = a[k], q = b[k]; if (typeof p === 'number') (o as any)[k] = ara(p, q as number, f); else for (let j = 0; j < p.length; j++) (o[k] as number[])[j] = ara(p[j], (q as number[])[j], f); }
  g.canli?.(o, t);
}

let _ay: THREE.DataTexture | null = null, ayHazir = false;
const AY = 256;
/** Ay yüzünün boş dokusu; ilk dolunayda doldurulur ki yükleme uzamasın */
const ayDokusu = () => { if (_ay) return _ay; const t = new THREE.DataTexture(new Uint8Array(AY * AY * 4).fill(200), AY, AY, THREE.RGBAFormat); t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return (_ay = t); };
/** Görünen yüz: denizler (x, y, yarıçaplar, koyuluk) ve ışınlı kraterler (x, y, yarıçap, güç, ışın boyu) gerçek yerlerinde */
const DENIZ = [[-0.27, 0.5, 0.31, 0.27, 0.95], [0.28, 0.45, 0.17, 0.17, 1], [0.45, 0.15, 0.24, 0.18, 1], [0.83, 0.29, 0.07, 0.115, 1], [0.76, -0.07, 0.12, 0.2, 0.85], [0.53, -0.25, 0.09, 0.09, 0.8], [0.05, 0.23, 0.12, 0.08, 0.6], [-0.66, 0.33, 0.22, 0.33, 0.9], [-0.62, -0.02, 0.24, 0.2, 0.9], [-0.4, 0.06, 0.2, 0.15, 0.8], [-0.36, -0.2, 0.15, 0.12, 0.85], [-0.2, -0.36, 0.2, 0.15, 0.85], [-0.57, -0.42, 0.11, 0.11, 1], [0.02, 0.81, 0.42, 0.045, 0.55]];
const KRATER = [[-0.13, -0.67, 0.05, 1, 1.1], [-0.33, 0.17, 0.045, 0.6, 0.24], [-0.61, 0.14, 0.028, 0.45, 0.17], [-0.68, 0.4, 0.02, 0.5, 0.08], [0.66, 0.27, 0.016, 0.4, 0.12]];
export function ayCiz() {
  if (ayHazir) return; ayHazir = true;
  const G = ortakGurultu().image.data as Uint8Array, L = new Float32Array(AY * AY), n = (x: number, y: number, c: number) => G[((y & 255) * 256 + (x & 255)) * 4 + c] / 255 - 0.5, r = rng(74);
  for (let j = 0; j < AY; j++) for (let i = 0; i < AY; i++) {
    const x = i / 128 - 1, y = j / 128 - 1, wx = x + n(i, j, 1) * 0.26 + n(i * 3, j * 3, 1) * 0.06, wy = y + n(i + 97, j + 31, 1) * 0.26 + n(i * 3 + 50, j * 3, 1) * 0.06; let m = 0;
    for (const [a, b, p, q, k] of DENIZ) { const u = (wx - a) / p, v = (wy - b) / q, d = u * u + v * v; if (d < 1.4) m = Math.max(m, k * (1 - kar01(0.5, 1.4, d))); }
    let l = 0.88 + n(i, j, 2) * 0.34 + n(i * 3 + 9, j * 3, 2) * 0.16; l *= 1 - m * (0.6 + n(i * 2, j * 2, 2) * 0.35);
    for (const [a, b, c, k, uz] of KRATER) {
      const dx = x - a, dy = y - b, d = Math.hypot(dx, dy); if (d > uz * 1.9) continue;
      const an = Math.atan2(dy, dx) * 40.7, is = kar01(0.02, 0.24, n(Math.round(an), 40 + Math.round(c * 900), 1) + 0.1 + n(Math.round(an * 2), 9, 1) * 0.5);
      l += k * (is * 0.34 * Math.exp((-d / uz) * 1.6) * kar01(c, c * 2.2, d) + 0.2 * Math.exp(-((d / c / 1.3) ** 2))); if (k === 1) l -= 0.2 * Math.exp(-(((d - c * 1.6) / c / 0.4) ** 2));
    }
    L[j * AY + i] = l * (1 - 0.2 * Math.min(1, x * x + y * y) ** 4);
  }
  for (let q = 0; q < 130; q++) { // küçük kraterler: parlak kenar, koyu taban
    const a = r() * 6.283, w = Math.sqrt(r()) * 0.94, cx = (Math.cos(a) * w + 1) * 128, cy = (Math.sin(a) * w + 1) * 128, c = 1.4 + 4.6 * r() ** 3, k = 0.06 + r() * 0.08, R = c * 1.6;
    for (let j = Math.max(0, Math.floor(cy - R)); j <= Math.min(AY - 1, cy + R); j++) for (let i = Math.max(0, Math.floor(cx - R)); i <= Math.min(AY - 1, cx + R); i++) { const d = Math.hypot(i - cx, j - cy) / c; L[j * AY + i] += k * (Math.exp(-(((d - 1) / 0.35) ** 2)) - 1.1 * (1 - kar01(0.4, 1, d))); }
  }
  const t = ayDokusu(), d = t.image.data as Uint8Array; for (let i = 0; i < L.length; i++) { const v = Math.max(0, Math.min(1, L[i] * 0.95)) * 255; d[i * 4] = v; d[i * 4 + 1] = v * 0.965; d[i * 4 + 2] = v * 0.9; d[i * 4 + 3] = 255; } t.needsUpdate = true;
}

/** Küp yüzüne serilmiş hücrelerde birer yıldız. Boyu pikselden küçülmez: kamera dönerken titremez. */
const yildizKati = (q: any, n: number, esik: number, guc: number, px: any, saat: any) => {
  const g = q.xy.mul(n), h = floor(g), f = g.sub(h), t = h.x.add(512).add(h.y.add(512).mul(1024)).add(q.z.mul(1048576)).toUint();
  const r1 = hash(t), r2 = hash(t.add(1000003)), r3 = hash(t.add(2000003)), r4 = hash(t.add(3000017));
  const m = pow(max(r3.sub(esik), 0).div(1 - esik), 3.2).mul(0.96).add(0.04).mul(r3.step(esik).oneMinus()), d = length(f.sub(vec2(r1, r2).mul(0.7).add(0.15))).div(n), w = px.mul(m.mul(0.5).add(0.62));
  const i = exp(d.mul(d).div(w.mul(w)).negate()).add(m.mul(0.05).mul(exp(d.div(px.mul(-3)))));
  return mix(vec3(1, 0.8, 0.62), vec3(0.7, 0.83, 1), r4).mul(i.mul(m).mul(guc).mul(sin(saat.mul(r4.mul(3).add(1.5)).add(r1.mul(40))).mul(0.22).add(0.82)));
};
const MN = new THREE.Vector3(0.62, -0.464, -0.63).normalize(), MT = new THREE.Vector3(MN.z, 0, -MN.x).normalize(), MB = new THREE.Vector3().crossVectors(MN, MT);
const v3 = (v: THREE.Vector3) => vec3(v.x, v.y, v.z);
const samanyolu = (yon: any) => {
  const g = ortakGurultu(), d = dot(yon, v3(MN)), u = atan(dot(yon, v3(MT)), dot(yon, v3(MB))).mul(0.6);
  const a = texture(g, vec2(u.mul(0.9), d.mul(1.3).add(0.2))).level(0).r, b = texture(g, vec2(u.mul(2.1).add(0.3), d.mul(3.1))).level(0).g, c = texture(g, vec2(u.mul(5.3), d.mul(7).add(0.6))).level(0).b;
  const d2 = d.mul(d), ic = exp(d2.mul(-130)), e = d.add(a.sub(0.5).mul(0.12)), toz = smoothstep(0.46, 0.66, b.mul(0.65).add(c.mul(0.35))).mul(exp(e.mul(e).mul(-220)));
  return mix(vec3(0.42, 0.55, 1), vec3(1, 0.8, 0.72), ic.mul(0.65)).mul(exp(d2.mul(-30)).mul(0.55).add(ic.mul(0.7)).mul(max(a.mul(1.5).sub(0.28).add(c.sub(0.5).mul(0.35)), 0)).mul(oneMinus(toz.mul(0.85))));
};
/** Kutup ışığı: kıvrımlı iki perde, üst üste yatay düzlemlerde örneklenir. Aynı yer noktası her düzlemde aynı parlaklıkta kalınca dikey ışınlar kendiliğinden çıkar. */
const perde = (yon: any, t: any) => {
  const N = 34, g = ortakGurultu(), top = vec3(0).toVar(), titre = fract(fract(dot(floor(screenCoordinate.xy), vec2(0.06711056, 0.00583715))).mul(52.9829189)), pay = float(1).div(yon.y.add(0.15)).toVar();
  Loop(N, ({ i }: any) => {
    const h = float(i).add(titre).div(N).toVar(), uz = h.mul(1.5).add(1).mul(pay), p0 = vec2(yon.x.mul(uz), yon.z.mul(uz).negate()).toVar();
    const w = texture(g, vec2(p0.x.mul(0.05).add(t.mul(0.0012)), p0.y.mul(0.05).add(0.3))).level(0).r.sub(0.5), w2 = texture(g, vec2(p0.x.mul(0.05).add(0.5), p0.y.mul(0.05).sub(t.mul(0.0009)))).level(0).g.sub(0.5);
    const x = p0.x.add(w2.mul(2.2)).toVar(), z = p0.y.add(w.mul(2.6)).toVar();
    const d1 = abs(z.add(x.mul(0.42)).sub(2.35).sub(sin(x.mul(0.9).add(t.mul(0.045))).mul(0.45))), d2 = abs(z.sub(x.mul(0.25)).sub(4.1).sub(sin(x.mul(0.7).sub(t.mul(0.03)).add(2)).mul(0.6)));
    const ince = texture(g, vec2(x.mul(0.42).add(t.mul(0.006)), t.mul(0.002).add(0.13))).level(0).b, orta = texture(g, vec2(x.mul(0.13).sub(t.mul(0.0035)), t.mul(0.0016).add(0.4))).level(0).g;
    const r = clamp(ince.sub(0.5).mul(2.4).add(orta.sub(0.5).mul(1.2)).add(0.45), 0, 1).toVar();
    const k1 = exp(d1.mul(-13)).add(exp(d1.mul(-2.6)).mul(0.07)).mul(smoothstep(0.34, 0.66, orta).mul(0.9).add(0.1)), k2 = exp(d2.mul(-9)).add(exp(d2.mul(-2.4)).mul(0.07)).mul(smoothstep(0.3, 0.62, oneMinus(orta)).mul(0.72).add(0.08));
    const hh = h.div(r.mul(0.7).add(0.3)).toVar(), al = hh.sub(0.03).div(0.03);
    const renk = vec3(0.05, 1, 0.38).mul(smoothstep(0, 0.045, hh).mul(exp(hh.mul(-3.2)))).add(vec3(0.5, 0.12, 0.95).mul(smoothstep(0.16, 0.6, hh).mul(exp(hh.mul(-1.5))).mul(0.7))).add(vec3(1, 0.25, 0.5).mul(exp(al.mul(al).negate()).mul(0.5)));
    top.addAssign(renk.mul(k1.add(k2)).mul(r.mul(r).mul(1.7).add(0.1)));
  });
  return top.mul(smoothstep(0, 0.1, yon.y).mul(9 / N));
};

/**
 * Atölye göklerinin kubbesi: c, sisin de kullandığı sade gökle gelir (ufuk dikişsiz kalsın diye), üstüne yıldız, perde, disk ve bulut eklenir.
 * Bütün dallar tek gölgelendiricidedir; gök değişince yalnız uniform değişir.
 */
export function atolyeKubbesi(A: any, yon: any, px: any, c: any) {
  const g = ortakGurultu(), y = max(yon.y, 0), L = A.gunesYon, mu = clamp(dot(yon, L), -1, 1).toVar(), aci = acos(mu).toVar();
  const yat = normalize(vec2(yon.x, yon.z.add(1e-5))), lyat = normalize(vec2(L.x, L.z)), muh = dot(yat, lyat).mul(0.5).add(0.5), kus = y.sub(0.17).div(0.13);
  c.assign(mix(c, A.orta.xyz, exp(kus.mul(kus).negate()).mul(A.orta.w)));
  If(A.yildiz.greaterThan(0.001), () => {
    const a = abs(yon).toVar(), q = select(a.y.greaterThan(max(a.x, a.z)), vec3(yon.x.div(a.y), yon.z.div(a.y), 1), select(a.x.greaterThan(a.z), vec3(yon.y.div(a.x), yon.z.div(a.x), sign(yon.x).add(4)), vec3(yon.x.div(a.z), yon.y.div(a.z), sign(yon.z).add(7)))).toVar();
    c.addAssign(yildizKati(q, 34, 0.93, 2.2, px, A.zaman).add(yildizKati(q, 88, 0.9, 0.55, px, A.zaman)).mul(A.yildiz.mul(smoothstep(0, 0.25, yon.y))));
    c.addAssign(samanyolu(yon).mul(A.kutup.y.mul(smoothstep(0.02, 0.3, yon.y))));
  });
  If(A.kutup.x.greaterThan(0.001).and(yon.y.greaterThan(0.004)), () => { c.addAssign(perde(yon, A.zaman).mul(A.kutup.x)); });
  // Kaynağın çevresi: geniş parlama, buz halkası (iç kenarı kızıl), güneş sütunu
  c.addAssign(A.hale.mul(exp(aci.mul(-7)).mul(0.35).add(exp(aci.mul(-24)).mul(0.8)).add(exp(aci.mul(-90)).mul(1.5))));
  c.addAssign(mix(vec3(1, 0.8, 0.66), vec3(0.85, 0.93, 1), smoothstep(0.375, 0.43, aci)).mul(smoothstep(0.372, 0.392, aci).mul(exp(max(aci.sub(0.392), 0).mul(-15))).mul(A.sus.x)));
  const yan = yon.x.mul(lyat.y).sub(yon.z.mul(lyat.x)), dik = yon.y.sub(L.y), en = yan.div(abs(dik).mul(0.07).add(0.013));
  c.addAssign(A.gunesUfuk.mul(exp(en.mul(en).negate()).mul(exp(abs(dik).mul(select(dik.greaterThan(0), float(-7), float(-22))))).mul(smoothstep(0, 0.2, mu)).mul(A.sus.y)));
  If(A.ay.greaterThan(0.001), () => {
    const sag = normalize(cross(vec3(0, 1, 0), L)), p = vec2(dot(yon, sag).negate(), dot(yon, cross(L, sag))).div(A.ay), r = length(p), k = px.div(A.ay);
    // Kuzey yarıkürede doğan ay biraz sola yatıktır
    const d = vec2(p.x.mul(0.94).sub(p.y.mul(0.34)), p.x.mul(0.34).add(p.y.mul(0.94)));
    c.assign(mix(c, texture(ayDokusu(), d.mul(0.5).add(0.5)).rgb.mul(1.75), oneMinus(smoothstep(oneMinus(k), k.add(1), r)).mul(smoothstep(0, 0.2, mu))));
  }).Else(() => { c.addAssign(A.gunesRenk.mul(oneMinus(smoothstep(0.0135, 0.0155, aci)).mul(A.sus.z))); });
  If(A.bulutAyar.z.greaterThan(0.001), () => {
    const p = yon.xz.div(yon.y.max(0).add(0.11)).mul(A.bulutAyar.w).add(vec2(A.zaman.mul(0.0011), A.zaman.mul(-0.0004)));
    const or = (q: any) => texture(g, q.mul(vec2(0.9, 1.7))).r.mul(0.5).add(texture(g, q.mul(vec2(2.3, 5.2)).add(0.37)).g.mul(0.32)).add(texture(g, q.mul(vec2(7.1, 11)).add(0.71)).b.mul(0.18));
    const n = or(p), k = smoothstep(A.bulutAyar.x, A.bulutAyar.x.add(A.bulutAyar.y), n).mul(smoothstep(0.015, 0.16, yon.y)), li = clamp(n.sub(or(p.add(lyat.mul(0.035)))).mul(5).add(0.5), 0, 1);
    // İnce kenar ışığı geçirir: kaynağa yaklaştıkça bulutun çevresi yanar
    const renk = mix(A.bulutGolge, A.bulutRenk, li.mul(0.6).add(muh.mul(muh).mul(0.4))).add(A.hale.mul(k.mul(oneMinus(k)).mul(4).mul(exp(aci.mul(-3.2))).mul(1.6)));
    c.assign(mix(c, renk, k.mul(A.bulutAyar.z)));
  });
}
