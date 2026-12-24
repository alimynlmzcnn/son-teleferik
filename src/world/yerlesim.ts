import type { Engel, NesneTuru, Yerlesim } from '../contracts/types';
import type { Dunya } from '../sim/fizik';
import { ara, fbm, kar01, kis, rng } from '../core/rng';
import { izdusum, ORNEK, OZEL, TOPLAM, yandan, yolda } from '../track/parkur';
import { yukseklikTek as yukseklik } from '../track/arazi';
import { kabloYakin } from '../sim/kabin';
import { RAMPALAR } from '../track/rampa';

export const TOHUM = 1974;
export interface DunyaVerisi { nesneler: Yerlesim[]; engeller: Engel[]; lambalar: { x: number; y: number; z: number; s: number }[] }

const EV_ENLERI = [8, 9.5, 7.5, 10, 8.5, 11, 7, 9, 12, 8, 10.5, 9];
export const TABELALAR = ['Yıldız Fırını', 'Çınar Kıraathanesi', 'Terzi Nermin', 'Uludere Bakkaliyesi', 'Şifa Eczanesi', 'Güneş Kırtasiye', 'Usta Berber', 'İpek Kumaş', 'Kestane Şekeri', 'Tahta Oyuncak'];

let onbellek: DunyaVerisi | null = null;
export function dunyaKur(): DunyaVerisi {
  if (onbellek) return onbellek;
  const n: Yerlesim[] = [], e: Engel[] = [], lambalar: DunyaVerisi['lambalar'] = [];
  const r = rng(TOHUM);
  const koy = (tur: NesneTuru, cesit: number, s: number, u: number, o: Partial<Yerlesim> = {}): Yerlesim => {
    const p = yandan(s, u);
    const y: Yerlesim = { tur, cesit, x: p.x, z: p.z, y: yukseklik(p.x, p.z), donus: 0, olcek: 1, kar: 0.6, s, u, ...o };
    n.push(y); return y;
  };
  const daire = (y: Yerlesim, rr: number, h: number) => e.push({ sekil: 'daire', x: y.x, z: y.z, r: rr, alt: y.y - 1, ust: y.y + h, tur: y.tur });
  const kutu = (y: Yerlesim, en: number, derinlik: number, h: number) => e.push({ sekil: 'kutu', x: y.x, z: y.z, a: y.donus, en, derinlik, alt: y.y - 2, ust: y.y + h, tur: y.tur });
  const kenarUzak = (x: number, z: number) => { const i = izdusum(x, z); return { e: i.uzaklik - yolda(i.s).en / 2, s: i.s, u: i.u }; };

  // --- Ağaç, çalı, kaya: dünya ızgarasında titreşimli dağılım ---
  const dolu = new Map<string, number>();
  const zson = ORNEK.z[TOPLAM + 60];
  for (let z = 60; z > zson; z -= 4.2) {
    const merkez = ORNEK.x[Math.min(ORNEK.x.length - 1, Math.max(0, zBul(z)))];
    for (let dx = -170; dx <= 170; dx += 4.2) {
      const x = merkez + dx + (r() - 0.5) * 3.6, zz = z + (r() - 0.5) * 3.6;
      const a1 = r(), a2 = r(), a3 = r(), a4 = r();
      const k = kenarUzak(x, zz);
      if (k.e < 1.5) continue;
      const s = k.s, kume = fbm(x / 38, zz / 38, 2, 41);
      let yog = 0;
      if (s < 760) yog = k.e > 9 ? 0.012 + 0.05 * Math.max(0, kume) : 0;
      else if (s < 1100) yog = k.e > 4 ? ara(0.03, 0.5, kar01(760, 1080, s)) * (0.7 + kume) : 0;
      else if (s < 2060) yog = k.e < 3 ? 0.2 : 0.62 + 0.3 * kume;
      else if (s < 2180) yog = k.e > 5 ? ara(0.6, 0.12, kar01(2060, 2180, s)) : 0.08;
      else if (s < 2990) yog = k.e > 26 ? 0.2 + 0.4 * Math.max(0, kume) : k.e > 7 ? 0.03 : 0;
      else yog = k.e > 60 ? 0.05 : 0;
      if (s > OZEL.bosluk[0] - 6 && s < OZEL.bosluk[1] + 6 && k.e < 34) yog = 0;
      if (s > OZEL.dere[0] - 3 && s < OZEL.dere[1] + 3 && k.e < 30) yog *= 0.15;
      if (kabloYakin(x, zz) < 5.5) yog *= 0.05;
      if (a1 < yog) {
        const yakinSinir = s < 1100 ? 3.2 : 1.9;
        if (k.e < yakinSinir) continue;
        const cam = a2 < 0.3 ? 'cam' : 'goknar';
        const boy = s < 900 ? 0.45 + 0.35 * a3 : 0.72 + 0.6 * a3;
        const y: Yerlesim = { tur: cam, cesit: Math.floor(a4 * (cam === 'cam' ? 4 : 6)), x, z: zz, y: yukseklik(x, zz) - 0.12, donus: a3 * 43, olcek: boy, kar: s < 2100 ? 0.55 + 0.45 * a4 : 0.25 + 0.3 * a4, s, u: k.u };
        n.push(y);
        if (k.e < 24) daire(y, 0.27 * boy, 7);
        dolu.set(`${Math.round(x / 4)},${Math.round(zz / 4)}`, 1);
      } else if (a1 > 0.955 && k.e < 45 && s < 3000) {
        const y: Yerlesim = { tur: 'cali', cesit: Math.floor(a4 * 5), x, z: zz, y: yukseklik(x, zz) - 0.05, donus: a3 * 43, olcek: 0.6 + 0.8 * a2, kar: 0.5 * a2 + 0.3, s, u: k.u };
        n.push(y);
      } else if (a1 > (s < 1000 ? 0.925 : 0.942) && k.e < 90 && k.e > 2.6 && s < 2990) {
        const buyuk = s < 1000 && a2 > 0.75 && k.e > 7 ? 2.6 : 1;
        const olcek = (0.5 + 1.1 * a2) * buyuk;
        const y: Yerlesim = { tur: 'kaya', cesit: Math.floor(a4 * 8), x, z: zz, y: yukseklik(x, zz) - 0.18 * olcek, donus: a3 * 43, olcek, kar: 0.35 + 0.5 * a3, s, u: k.u };
        n.push(y);
        if (k.e < 24 && olcek > 0.7) daire(y, 0.72 * olcek, 0.9 * olcek);
      }
    }
  }

  // --- Zirve ---
  for (let s = 24; s < 880; s += 42) for (const t of [-1, 1]) {
    const en = yolda(s).en / 2, y = koy('direk', 0, s, t * (en + 1.1), { kar: 0.4 });
    daire(y, 0.05, 1.6);
  }
  // Kaya boğazı
  for (const [s, u, o, c] of [[905, -1, 4.2, 0], [922, -1, 4.8, 3], [942, -1, 4.0, 5], [908, 1, 4.6, 2], [928, 1, 4.1, 6], [948, 1, 4.9, 1]] as const) {
    const en = yolda(s).en / 2, y = koy('kaya', c, s, u * (en + 1.4 + o * 0.62), { olcek: o, donus: s * 0.7, kar: 0.55 }); y.y -= 0.7; daire(y, o * 0.68, o);
  }
  { const p = yolda(505); const y = koy('dagevi', 0, 505, 24, { donus: p.yon - 0.5, kar: 1 }); kutu(y, 9, 7, 6); }
  { const y = koy('istasyon', 0, 6, 19, { donus: 0, kar: 1 }); y.y = yukseklik(y.x - 9, y.z); kutu(y, 14, 16, 8); }

  // --- Orman ---
  const oa = OZEL.oluk;
  // Kısa yol olarak yolun sağ kenarında devrik kütüğün altından geçiş
  { const y = koy('kutuk', 0, (oa[0] + oa[1]) / 2, 1.2, { donus: yolda((oa[0] + oa[1]) / 2).yon + 0.16, en: 11, kar: 0.8 }); void y; }
  for (const s of [292, 392, 528, 672, 758, 858]) isaret(1100 + s);
  // --- Köy: çit, duvar, evler ---
  for (let s = 2130; s < 2990; s += 6) for (const t of [-1, 1]) {
    const a = yolda(s).en / 2 + 0.75, b = yolda(s + 6).en / 2 + 0.75;
    const blok = Math.floor(s / 48) + (t > 0 ? 7 : 0), tip = blok % 3;
    if (tip === 2 && Math.abs(yolda(s).egrilik) < 0.012 && !(s > 2520 && s < 2720)) continue;
    if (t > 0 && s > 2756 && s < 2776) continue; // köy çeşmesinin önü açık
    const p = yandan(s, t * a), q = yandan(s + 6, t * b), y = koy(tip === 1 || (s > 2540 && s < 2710) ? 'tasduvar' : 'cit', blok % 4, s + 3, 0, {});
    y.x = (p.x + q.x) / 2; y.z = (p.z + q.z) / 2; y.u = t * a; y.en = Math.hypot(q.x - p.x, q.z - p.z);
    y.donus = Math.atan2(q.x - p.x, -(q.z - p.z)); // uzun eksen -Z boyunca
    y.y = (yukseklik(p.x, p.z) + yukseklik(q.x, q.z)) / 2; y.boy = yukseklik(q.x, q.z) - yukseklik(p.x, p.z); // boy: uçlar arası kot farkı
    e.push({ sekil: 'cizgi', ax: p.x, az: p.z, bx: q.x, bz: q.z, r: 0.16, alt: y.y - 2, ust: y.y + 1.1, tur: y.tur });
  }
  let ev = 0;
  const evKoy = (s: number, t: number, bosluk: number, kat: number) => {
    const c = ev++ % 12, en = EV_ENLERI[c], der = 7 + (c % 3), p = yolda(s), yari = p.en / 2;
    const u = t * (yari + bosluk + der / 2);
    const q = yandan(s, u);
    // Viraj içlerinde yola taşanı atla
    const h = p.yon + (t > 0 ? -Math.PI / 2 : Math.PI / 2); // ön cephe yola bakar
    const c1 = Math.cos(h), s1 = Math.sin(h);
    let enAz = 1e9, tabanMin = 1e9, tabanMaks = -1e9;
    for (const ax of [-0.5, 0, 0.5]) for (const az of [-0.5, 0, 0.5]) {
      const X = q.x + c1 * ax * en + s1 * az * der, Z = q.z + s1 * ax * en - c1 * az * der;
      enAz = Math.min(enAz, kenarUzak(X, Z).e); const yy = yukseklik(X, Z); tabanMin = Math.min(tabanMin, yy); tabanMaks = Math.max(tabanMaks, yy);
    }
    if (enAz < bosluk * 0.7) return false;
    for (const o of n) if (o.tur === 'ev' && Math.hypot(o.x - q.x, o.z - q.z) < (en + (o.en ?? 9)) / 2 + 0.4) return false;
    // y: ön cephenin zemini; boy: temelin aşağı uzaması gereken miktar
    const on = yukseklik(q.x + s1 * der * 0.5, q.z - c1 * der * 0.5);
    const y: Yerlesim = { tur: 'ev', cesit: c, x: q.x, z: q.z, y: on, donus: h, olcek: kat, kar: s < 3000 ? 0.9 : 0.65, s, u, en, derinlik: der, boy: Math.max(0.5, on - tabanMin + 0.6) };
    n.push(y); kutu(y, en, der, 9);
    return true;
  };
  for (let s = 2190; s < 2985; s += 13) for (const t of [-1, 1]) {
    const meydan = s > OZEL.meydan[0] - 25 && s < OZEL.meydan[1] + 25;
    if (r() < (meydan ? 0.95 : 0.5)) evKoy(s + r() * 5, t, meydan ? 2.2 + r() * 1.5 : 4 + r() * 9, 1);
    if (r() < 0.5) evKoy(s, t, 24 + r() * 26, 1);
  }
  for (let s = 2240; s < 2960; s += 61) { const y = koy('odun', 0, s, (r() < 0.5 ? -1 : 1) * (yolda(s).en / 2 + 2.6), { donus: yolda(s).yon + Math.PI / 2, kar: 0.8 }); kutu(y, 2.6, 0.9, 1.3); }
  { const y = koy('cesme', 0, 2768, yolda(2768).en / 2 + 2.0, { donus: yolda(2768).yon - Math.PI / 2 }); kutu(y, 2.4, 1.3, 2); }
  for (let s = OZEL.meydan[0]; s <= OZEL.meydan[1]; s += 12) koy(((s / 12) | 0) % 2 ? 'camasir' : 'bayrak', (s / 12) | 0, s, 0, { donus: yolda(s).yon, en: yolda(s).en + 7, kar: 0 });
  for (const s of [2205, 2300, 2405, 2540, 2612, 2724, 2826]) isaret(s);
  // --- Şehir ---
  for (let s = 3010; s < 3775; s += 9.5) for (const t of [-1, 1]) {
    if (s > OZEL.pazar[0] - 5 && s < OZEL.pazar[1] + 5) { evKoy(s, t, 7.5, 2); continue; }
    if (s > 3735 && t > 0) continue;
    evKoy(s + r() * 2, t, 1.7 + r() * 0.7, r() < 0.45 ? 2 : 1);
    if (r() < 0.7) evKoy(s, t, 15 + r() * 14, 2);
    if (r() < 0.4) evKoy(s, t, 38 + r() * 30, 2);
  }
  for (let s = 3006; s < 3800; s += 6) for (const t of [-1, 1]) {
    // Kaldırım kenarı bariyeri (alçak taş); pazarda yok
    if (s > OZEL.pazar[0] && s < OZEL.pazar[1]) continue;
    const a = yolda(s).en / 2 + 0.95, b = yolda(s + 6).en / 2 + 0.95, p = yandan(s, t * a), q = yandan(s + 6, t * b);
    const y = koy('bariyer', 0, s + 3, 0); y.x = (p.x + q.x) / 2; y.z = (p.z + q.z) / 2; y.u = t * a; y.en = Math.hypot(q.x - p.x, q.z - p.z);
    y.donus = Math.atan2(q.x - p.x, -(q.z - p.z)); y.y = (yukseklik(p.x, p.z) + yukseklik(q.x, q.z)) / 2; y.boy = yukseklik(q.x, q.z) - yukseklik(p.x, p.z);
    e.push({ sekil: 'cizgi', ax: p.x, az: p.z, bx: q.x, bz: q.z, r: 0.14, alt: y.y - 2, ust: y.y + 0.9, tur: 'bariyer' });
  }
  for (let s = 2985, i = 0; s < 3830; s += 21, i++) {
    const t = i % 2 ? 1 : -1, y = koy('lamba', 0, s, t * (yolda(s).en / 2 + 1.25), { kar: 0.5 }); y.donus = yolda(s).yon + (t > 0 ? -Math.PI / 2 : Math.PI / 2);
    daire(y, 0.09, 4);
    const q = yandan(s, t * (yolda(s).en / 2 + 0.55)); lambalar.push({ x: q.x, y: y.y + 4.4, z: q.z, s });
  }
  for (const [s, t] of [[3032, 1], [3068, -1], [3105, 1], [3172, 1], [3186, 1], [3262, -1], [3345, 1], [3362, -1], [3585, 1], [3672, -1], [3690, 1], [3712, -1]] as const) {
    const p = yolda(s), y = koy('araba', (s / 3) | 0, s, t * (p.en / 2 - 0.15), { donus: p.yon, kar: 0.8 }); kutu(y, 1.65, 4.0, 1.4);
  }
  for (let s = OZEL.pazar[0] + 6, i = 0; s < OZEL.pazar[1]; s += 8, i++) for (const t of [-1, 1]) {
    const p = yolda(s), y = koy('tezgah', i + (t > 0 ? 3 : 0), s, t * (p.en / 2 + 1.7), { donus: p.yon + (t > 0 ? -Math.PI / 2 : Math.PI / 2), kar: 0.4 }); kutu(y, 3, 1.5, 1.2);
    if (i % 2 === (t > 0 ? 1 : 0)) koy('kasa', i, s + 3.6, t * (p.en / 2 - 0.4), { donus: r() * 6, kar: 0 }); // devrilir, engel değil
  }
  for (const s of [3115, 3200, 3282, 3540, 3614]) isaret(s);
  { const p = yolda(TOPLAM + 34), y = koy('istasyon', 1, TOPLAM + 34, p.en / 2 + 11, { donus: p.yon, kar: 0.8 }); y.y = yukseklik(p.x, p.z); kutu(y, 14, 16, 8); }

  // Rampa çıtaları: uzaktan okunsun diye iki yanda üçer bayraklı çıta. Engel değil, sıyırıp geçen düşmez.
  for (const rp of RAMPALAR) for (const t of [-1, 1]) for (const m of [rp.boy, rp.boy / 2, 0]) koy('direk', 0, rp.s - m, rp.u + t * (rp.en / 2 + 0.9), { kar: 0.3, olcek: m ? 1.2 : 1.8 });

  // Zirvede yolun belirsiz kaldığı iki açıklık: kenarın içine sık çıta. Engel değil.
  for (const [a, b] of [[250, 375], [650, 700]]) for (let s = a; s <= b; s += 12.5) for (const t of [-1, 1]) koy('direk', 0, s, t * (yolda(s).en / 2 - 0.6), { kar: 0.3, olcek: 1.6 });

  function isaret(s: number) {
    const p = yolda(s + 22), t = p.egrilik > 0 ? -1 : 1; // dış kenar; cesit 0: sağa, 1: sola
    const q = yolda(s + 16); koy('isaret', p.egrilik > 0 ? 0 : 1, s + 16, t * (q.en / 2 + 1.5), { donus: q.yon + Math.PI, kar: 0.4 });
  }
  onbellek = { nesneler: n, engeller: e, lambalar };
  return onbellek;
}
function zBul(z: number) { let a = 0, b = ORNEK.z.length - 1; while (b - a > 1) { const m = (a + b) >> 1; if (ORNEK.z[m] > z) a = m; else b = m; } return a; }

/** Traktör: bölüm saatine bağlı. Köy bölümünde, yolun sağında yavaşça iner. */
export const TRAKTOR = { s0: 2395, hiz: 3.1, sSon: 2540, u: 1.75 };
export function traktorYeri(tKoy: number) {
  const s = kis(TRAKTOR.s0 + TRAKTOR.hiz * Math.max(0, tKoy), TRAKTOR.s0, TRAKTOR.sSon);
  const u = ara(TRAKTOR.u, yolda(s).en / 2 + 3.4, kar01(TRAKTOR.sSon - 22, TRAKTOR.sSon, s)); // sonunda tarlaya sapar
  const p = yandan(s, u); return { s, x: p.x, z: p.z, yon: p.yon };
}

const HB = 6;
export class DunyaSorgu implements Dunya {
  private g = new Map<number, Engel[]>();
  private bos: Engel[] = [];
  private tr: Engel[] = [{ sekil: 'kutu', x: 0, z: 0, a: 0, en: 1.7, derinlik: 3.4, alt: 0, ust: 0, tur: 'traktor' }];
  /** tKoy0: Köy bölümü başladığında bölüm saatinin değeri */
  constructor(public tKoy0 = 0) {
    for (const e of dunyaKur().engeller) {
      let x0: number, x1: number, z0: number, z1: number;
      if (e.sekil === 'daire') { const r = e.r + 2; x0 = e.x - r; x1 = e.x + r; z0 = e.z - r; z1 = e.z + r; }
      else if (e.sekil === 'kutu') { const r = Math.hypot(e.en, e.derinlik) / 2 + 2; x0 = e.x - r; x1 = e.x + r; z0 = e.z - r; z1 = e.z + r; }
      else { x0 = Math.min(e.ax, e.bx) - 2; x1 = Math.max(e.ax, e.bx) + 2; z0 = Math.min(e.az, e.bz) - 2; z1 = Math.max(e.az, e.bz) + 2; }
      for (let i = Math.floor(x0 / HB); i <= Math.floor(x1 / HB); i++) for (let j = Math.floor(z0 / HB); j <= Math.floor(z1 / HB); j++) {
        const k = i * 100003 + j; let l = this.g.get(k); if (!l) this.g.set(k, (l = [])); l.push(e);
      }
    }
  }
  engeller(x: number, z: number) { return this.g.get(Math.floor(x / HB) * 100003 + Math.floor(z / HB)) ?? this.bos; }
  hareketli(t: number) {
    const p = traktorYeri(t - this.tKoy0), e = this.tr[0] as Extract<Engel, { sekil: 'kutu' }>;
    e.x = p.x; e.z = p.z; e.a = p.yon; const y = yolda(p.s).y; e.alt = y - 2; e.ust = y + 2.4;
    return this.tr;
  }
}
