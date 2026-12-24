import type { Jeton, Rampa } from '../contracts/ilerleme';
import type { Engel, KizakDurum, Olay } from '../contracts/types';
import { kis, rng, type Rng } from '../core/rng';
import { yukseklik } from '../track/arazi';
import { BOLUMLER, OZEL, TOPLAM, yandan, yolda, type Bolum } from '../track/parkur';
import { RAMPALAR } from '../track/rampa';
import { dunyaKur, TRAKTOR } from '../world/yerlesim';

const BOY = 0.62; // jeton merkezinin kardan yüksekliği
/** Bakır ve altın ile engel yüzeyi arasında en az bu kadar boşluk (m) */
export const PAY = 0.8;
/** Gümüşün engel yüzeyine uzaklığı: kıl payı geçiren mesafe */
export const RISK = [1.2, 1.6] as const;
/** Dizi boyları. Sabit çoklu: bölüm toplamı hep aralıkta kalır, sıra bölümden bölüme karışır. */
const DIZILER = [7, 5, 9, 6, 8, 5, 9, 7];
/** Bu sıradaki diziler bilerek hazır çizginin dışında, kenara doğru kabarır: toplamak için yolun genişliğini kullanmak gerekir */
const KENARDA = [1, 3, 4, 6];
/** Altın, ustalık isteyen yerde: kaya boğazı, devrik kütüğün altı, köyün en sert virajı, şehrin keskin dönüşü. yan: -1 sol, 1 sağ kenar */
const ALTIN = [{ s: 935, yan: 1 }, { s: (OZEL.oluk[0] + OZEL.oluk[1]) / 2, yan: 1 }, { s: 2640, yan: -1 }, { s: 3216, yan: 1 }];

/** Noktanın engel yüzeyine yatay uzaklığı; içerideyse negatif */
export function engelUzakligi(e: Engel, x: number, z: number): number {
  if (e.sekil === 'daire') return Math.hypot(x - e.x, z - e.z) - e.r;
  if (e.sekil === 'cizgi') {
    const bx = e.bx - e.ax, bz = e.bz - e.az, t = kis(((x - e.ax) * bx + (z - e.az) * bz) / (bx * bx + bz * bz), 0, 1);
    return Math.hypot(x - e.ax - bx * t, z - e.az - bz * t) - e.r;
  }
  const dx = x - e.x, dz = z - e.z, c = Math.cos(e.a), n = Math.sin(e.a);
  const px = Math.abs(dx * c + dz * n) - e.en / 2, pz = Math.abs(dx * n - dz * c) - e.derinlik / 2;
  return px > 0 && pz > 0 ? Math.hypot(px, pz) : Math.max(px, pz);
}

interface Aday { s: number; u: number; deger: 1 | 5 | 25; y?: number }

/**
 * Rampanın uçuş yayı: dudağa hiz m/s ile gelen kızağın yolu, y jetonun merkezidir.
 * yer: s metredeki kar yüksekliği; çıkış eğimi araziden okunur ki rampanın biçimi değişse de yay ona uysun.
 */
export function rampaYayi(r: Rampa, yer = (s: number) => { const q = yandan(s, r.u); return yukseklik(q.x, q.z); }, hiz = 17): { s: number; u: number; y: number }[] {
  const y0 = yer(r.s - 0.25), egim = y0 - yer(r.s - 1.25), l: { s: number; u: number; y: number }[] = [];
  for (let m = 1.5; m < 30; m += 2.4) {
    const t = (m + 0.25) / hiz, y = y0 + egim * (m + 0.25) - 4.905 * t * t;
    if (y - yer(r.s + m) < 0.15) break;
    l.push({ s: r.s + m, u: r.u, y: y + BOY });
  }
  return l;
}

/** Zirve çok geniş: çizgi merkezden, kenar dizisi çizgiden en çok bu kadar uzaklaşır (m). Bot ölçümüyle ayarlandı. */
const ENCOK_YAN = 6, ENCOK_KAYDIRMA = 3.5;

/** Virajda kayma çizgisi: dıştan gir, içi sıyır, dışa çık. Önündeki eğriliğin ortalaması bunu kendiliğinden verir. */
function cizgi(s: number): number {
  let k = 0;
  for (let i = 0; i < 26; i += 4) k += yolda(s + i).egrilik / 7;
  return kis(k * 34, -1, 1) * kis(yolda(s).en / 2 - 1.1, 0, ENCOK_YAN);
}

/** Dilim içinde en sert viraj; düzlükte rastgele bir yer */
function capa(a: number, b: number, r: Rng): number {
  let en = 0.006, yer = a + r() * (b - a);
  for (let s = a; s < b; s += 2) { const k = Math.abs(yolda(s).egrilik); if (k > en) { en = k; yer = s; } }
  return yer;
}

/** [ilk jetonun s'si, adet] */
const DOLGU: readonly (readonly [number, number])[] = [[710, 5], [1040, 5], [1150, 5], [1715, 5], [2482, 5], [2950, 4], [3008, 4], [3112, 5]];

function kur(): Jeton[] {
  const engeller = dunyaKur().engeller;
  const konum = engeller.map((e) => (e.sekil === 'cizgi' ? { e, x: (e.ax + e.bx) / 2, z: (e.az + e.bz) / 2 } : { e, x: e.x, z: e.z }));
  const yakinlar = (s: number) => { const p = yolda(s); return konum.filter((k) => Math.abs(k.x - p.x) < 26 && Math.abs(k.z - p.z) < 26).map((k) => k.e); };
  const bosluk = (l: Engel[], x: number, z: number) => l.reduce((m, e) => Math.min(m, engelUzakligi(e, x, z)), 99);
  const rampada = (s: number) => RAMPALAR.some((r) => s > r.s - r.boy - 3 && s < r.s + 24);

  /** Engele ya da yol dışına düşen yeri ortaya doğru çeker; olmazsa null */
  function yerlestir(s: number, u: number): number | null {
    const yari = yolda(s).en / 2 - 0.5, l = yakinlar(s);
    let v = kis(u, -yari, yari);
    for (let i = 0; i < 24; i++) {
      const q = yandan(s, v);
      if (bosluk(l, q.x, q.z) >= PAY) return v;
      v -= (Math.sign(v) || 1) * 0.25;
    }
    return null;
  }

  function bolum(b: Bolum, no: number): Aday[] {
    const r = rng(7400 + no * 97), ozel: Aday[] = [], bakir: Aday[] = [];
    const g = ALTIN[no], gu = yerlestir(g.s, g.yan * (yolda(g.s).en / 2 - 0.7));
    if (gu != null) ozel.push({ s: g.s, u: gu, deger: 25 });

    // Gümüş: yola en çok sokulan engellerin yanı. Aralıklı seçilir ki bölüme yayılsın.
    const adaylar: { s: number; u: number; ic: number }[] = [];
    for (const k of konum) {
      const p = yolda(b.s0);
      if (k.z > p.z + 60) continue;
      let s = -1, en = 1e9;
      for (let t = b.s0 + 30; t < b.s1 - 30; t += 2) { const q = yolda(t), d = (q.x - k.x) ** 2 + (q.z - k.z) ** 2; if (d < en) { en = d; s = t; } }
      const yari = yolda(s).en / 2;
      if (s < 0 || en > (yari + 8) ** 2 || rampada(s)) continue;
      const q = yandan(s, 0), yan = Math.sign((k.x - q.x) * Math.cos(q.yon) + (k.z - q.z) * Math.sin(q.yon)) || 1, l = yakinlar(s);
      // Yol ortasından engele doğru yürü: yüzeye 1,4 m kalan ilk nokta
      for (let a = 0; a <= yari + 0.5; a += 0.05) {
        const n = yandan(s, yan * a), m = engelUzakligi(k.e, n.x, n.z);
        if (m > RISK[1] - 0.05) continue;
        if (m >= RISK[0] && bosluk(l, n.x, n.z) >= RISK[0]) adaylar.push({ s, u: yan * a, ic: a / yari });
        break;
      }
    }
    // Yolun kenarında olan "riskli"dir; en kenardakiler önce
    adaylar.sort((x, y) => y.ic - x.ic || x.s - y.s);
    for (const a of adaylar) {
      if (ozel.filter((o) => o.deger === 5).length >= 6) break;
      if (ozel.every((o) => Math.abs(o.s - a.s) > 70)) ozel.push({ s: a.s, u: a.u, deger: 5 });
    }

    for (const rp of RAMPALAR) if (rp.s >= b.s0 && rp.s < b.s1) for (const n of rampaYayi(rp)) bakir.push({ ...n, deger: 1 });

    // Rampanın yayı bir dizinin yerini tutar
    const boylar = DIZILER.map((v) => [v, r()]).sort((x, y) => x[1] - y[1]).map((x) => x[0]).slice(RAMPALAR.filter((p) => p.s >= b.s0 && p.s < b.s1).length);
    const bas = b.s0 + 30, dilim = (b.s1 - 30 - bas) / boylar.length;
    for (let i = 0; i < boylar.length; i++) {
      const n = boylar[i], ara = 2.6 + r() * 0.7, uz = (n - 1) * ara, a = bas + i * dilim, son = a + dilim - 22;
      let s0 = kis(capa(a, son, r) - uz * (0.35 + r() * 0.3), a, son - uz);
      for (let k = 0; k < 8 && (rampada(s0) || rampada(s0 + uz)); k++) s0 = a + r() * (son - uz - a);
      if (rampada(s0) || rampada(s0 + uz)) continue;
      // Traktör sağdan iner: oradaki dizi soldan geçişi gösterir
      const traktor = s0 + uz > TRAKTOR.s0 && s0 < TRAKTOR.sSon;
      const salla = (r() < 0.5 ? -1 : 1) * (0.7 + r() * 0.8), dalga = 0.7 + r() * 0.5;
      // Virajda dış kenar, düzlükte yazı tura
      const orta = cizgi(s0 + uz / 2), dis = Math.abs(orta) > 0.8 ? -Math.sign(orta) : Math.sign(salla);
      for (let j = 0; j < n; j++) {
        const s = s0 + j * ara, p = yolda(s);
        const duz = 1 - kis(Math.abs(p.egrilik) * 60, 0, 1);
        const yay = Math.sin(((j + 0.5) / n) * Math.PI);
        let u = cizgi(s) + duz * salla * Math.sin((j / (n - 1)) * Math.PI * dalga);
        if (traktor) u = -(p.en / 2 - 1.8) + 0.2 * Math.sin(j * 0.8);
        else if (KENARDA.includes(i)) u += kis(dis * (p.en / 2 - 0.6) - u, -ENCOK_KAYDIRMA, ENCOK_KAYDIRMA) * Math.min(1, yay * 1.4);
        const v = yerlestir(s, u);
        if (v != null) bakir.push({ s, u: v, deger: 1 });
      }
    }
    return [...ozel, ...bakir.filter((c) => ozel.every((o) => Math.hypot(o.s - c.s, o.u - c.u) > 2.2))];
  }

  /** Hiçbir içeriğin kalmadığı açıklıklara sürüş çizgisinde birer dizi. Ayrı eklenir ki öteki dizilerin yeri oynamasın. */
  function dolgu(var_: Aday[]): Aday[] {
    return DOLGU.flatMap(([s0, n]) => Array.from({ length: n }, (_, j): Aday | null => {
      const s = s0 + j * 3, v = yerlestir(s, s > TRAKTOR.s0 && s < TRAKTOR.sSon ? -(yolda(s).en / 2 - 1.8) : cizgi(s));
      return v == null || var_.some((o) => Math.abs(o.s - s) < 12) ? null : { s, u: v, deger: 1 };
    }).filter((a) => a !== null));
  }

  const ana = BOLUMLER.flatMap(bolum);
  return [...ana, ...dolgu(ana)].filter((a) => a.s > 0 && a.s < TOPLAM).sort((a, b) => a.s - b.s).map((a, no) => {
    const q = yandan(a.s, a.u);
    return { no, s: a.s, u: a.u, x: q.x, y: a.y ?? yukseklik(q.x, q.z) + BOY, z: q.z, deger: a.deger };
  });
}

let liste: Jeton[] | null = null;
/** Bütün parkurun jetonları, s'ye göre sıralı. İlk çağrıda kurulur. */
export function jetonlar(): readonly Jeton[] { return (liste ??= kur()); }
/** Çekim yarıçapı (m) */
export const MIKNATIS = 1.2;
/** Turbonun her kademesinde çekime eklenen (m) */
export const MIKNATIS_TURBO = 0.5;
const KAPASITE = 512;
/** Bir koşunun jetonları. Tekrarlanabilir: yalnız kızağın durumuna bakar. */
export class JetonSim {
  /** Kurulum dünyayı ister; nesne yaratılırken değil ilk kullanımda yapılır ki yükleme ekranı beklemesin. */
  get liste() { return jetonlar(); }
  /** Bu koşuda toplananlar; sıra liste sırasıdır */
  alinan = new Uint8Array(KAPASITE);
  toplam = 0;
  constructor(public carpan = 1) {}
  sifirla() { this.alinan.fill(0); this.toplam = 0; }
  /** Sabit adımda, KizakSim.adim'dan sonra. Alınan her jeton için ol listesine 'jeton' olayı ekler. */
  kontrol(d: KizakDurum, ol: Olay[]) {
    if (!Number.isFinite(d.x + d.z)) return;
    const L = this.liste; let a = 0, b = L.length;
    while (a < b) { const m = (a + b) >> 1; if (L[m].s < d.s - 4) a = m + 1; else b = m; }
    const R = MIKNATIS + (d.turbo > 0 ? MIKNATIS_TURBO * d.turboGuc : 0);
    for (; a < L.length && L[a].s < d.s + 4; a++) {
      if (this.alinan[a]) continue;
      const j = L[a], dx = j.x - d.x, dz = j.z - d.z;
      if (dx * dx + dz * dz > R * R || Math.abs(j.y - d.y - 0.6) > 1.4) continue;
      this.alinan[a] = 1; this.toplam += j.deger * this.carpan;
      ol.push({ tur: 'jeton', t: d.t, deger: j.deger * this.carpan, x: j.x, y: j.y, z: j.z, no: a });
    }
  }
}
