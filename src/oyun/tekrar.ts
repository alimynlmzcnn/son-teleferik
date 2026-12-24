import * as THREE from 'three/webgpu';
import type { HayaletKare } from '../contracts/ilerleme';
import type { Engel } from '../contracts/types';
import { ara, kis } from '../core/rng';
import { kabloda } from '../sim/kabin';
import { yukseklikTek } from '../track/arazi';
import { yolda } from '../track/parkur';
import { DunyaSorgu } from '../world/yerlesim';
import { HayaletOynatici } from './hayalet';

export interface TekrarAn { t: number; tur: string }
const KENAR = 0, ON = 1, KUS = 2, ARKA = 3;
const SIRA = [KENAR, KUS, ARKA, ON];
const GORUS = [46, 52, 38, 62];
/** Anın değeri; listede olmayan olay seçilmez */
const DEGER: Record<string, number> = { numara: 6, havalanma: 5, inis: 4.5, kardanadam: 4, turbo: 3.5, yakinGecis: 3, kaymaBasla: 1 };
const SURE = 22, YAVAS = 0.35, YAVAS_YARI = 0.55, SON_BEKLEME = 1;
/** a..b: kayıt saati; an: kamerayı kuran an; yavas: ağır çekimli */
export interface Kesit { a: number; b: number; an: number; tip: number; yavas: boolean }

const bos = (): HayaletKare => ({ s: 0, x: 0, y: 0, z: 0, burun: 0, egim: 0, yalpa: 0, yatma: 0, kapanma: 0, kayma: 0 });

/** En değerli anlar birbirine binmeden seçilir, zaman sırasına dizilir; bitiş hep sonuncudur. */
export function kesitSec(sure: number, anlar: readonly TekrarAn[]): Kesit[] {
  const boy = 4, secilen: { t: number; d: number }[] = [], son = Math.max(0, sure - boy * 0.75);
  const uygun = (t: number) => t >= 0 && t < son - boy * 0.4 && secilen.every((s) => Math.abs(s.t - t) >= boy);
  for (const o of anlar.filter((o) => DEGER[o.tur] && Number.isFinite(o.t)).sort((p, q) => DEGER[q.tur] - DEGER[p.tur] || p.t - q.t)) if (secilen.length < 4 && uygun(o.t)) secilen.push({ t: o.t, d: DEGER[o.tur] });
  // Olaysız koşuda da yayın dolsun
  for (const f of [0.5, 0.25, 0.75, 0.1, 0.62, 0.38, 0.87]) if (secilen.length < 4 && uygun(sure * f)) secilen.push({ t: sure * f, d: 0 });
  const eniyi = secilen.reduce((e, s) => (s.d > e.d ? s : e), { t: -1, d: 0 });
  secilen.sort((p, q) => p.t - q.t);
  let onceki = 0, n = 0;
  const l: Kesit[] = secilen.map((s) => {
    const a = Math.max(onceki, s.t - boy * 0.5), b = Math.min(son, a + boy); onceki = b;
    const yavas = s === eniyi, tip = yavas ? ON : SIRA[n++ % SIRA.length];
    return { a, b, an: s.t, tip, yavas };
  });
  l.push({ a: Math.max(onceki, son), b: sure + SON_BEKLEME, an: Math.max(0, sure - 0.6), tip: l.at(-1)?.tip === KENAR ? ARKA : KENAR, yavas: false });
  return l.filter((k) => k.b - k.a > 1);
}

/** Bitişten sonra kendi inişinin yayını. Kamerayı yalnız basla ile bitir arasında yönetir. */
export class TekrarYonetmen {
  private H: HayaletOynatici | null = null; private kesitler: Kesit[] = []; private i = 0; private t = 0; private kesme = true;
  private k = bos(); private once = bos(); private bak = bos(); private cikti = { kare: this.k, hiz: 0 };
  private sorgu: DunyaSorgu | null = null; private sabit = new THREE.Vector3(); private ofset = new THREE.Vector3(); private hedef = new THREE.Vector3(); private yer = new THREE.Vector3();
  private tip = ARKA; private yan = 1; private kaldir = 0; private kam: THREE.PerspectiveCamera | null = null; private fov = 0;

  basla(kod: string, anlar: TekrarAn[]): boolean {
    this.bitir();
    const H = new HayaletOynatici(kod); if (!H.gecerli || H.sure < 3) return false;
    this.H = H; this.kesitler = kesitSec(H.sure, anlar); this.i = 0; this.t = this.kesitler[0].a; this.kesme = true;
    this.sorgu ??= new DunyaSorgu(0);
    return true;
  }

  /** null: yayın bitti (ya da hiç başlamadı). hiz: kızağın m/sn hızı. Dönen nesne her karede aynıdır. */
  guncelle(dt: number, kam: THREE.PerspectiveCamera): { kare: HayaletKare; hiz: number } | null {
    const H = this.H; if (!H) return null;
    let K = this.kesitler[this.i];
    // Ağır çekime sert değil, yumuşak girilip çıkılır
    const hizlanma = K.yavas ? ara(YAVAS, 1, kis((Math.abs(this.t - K.an) - YAVAS_YARI) / 0.35, 0, 1)) : 1;
    if (!this.kesme) this.t += dt * hizlanma;
    if (this.t >= K.b) { if (++this.i >= this.kesitler.length) { this.i--; this.H = null; return null; } K = this.kesitler[this.i]; this.t = K.a; this.kesme = true; }
    const t = Math.min(this.t, H.sure), k = this.k;
    H.kare(t, k); H.kare(Math.max(0, t - 0.1), this.once);
    const yol = Math.hypot(k.x - this.once.x, k.z - this.once.z), sicradi = yol > 4;
    this.cikti.hiz = sicradi || this.t > H.sure ? 0 : yol / 0.1;
    this.kamera(dt, kam, K, sicradi);
    return this.cikti;
  }

  bitir() {
    this.H = null;
    if (this.kam) { this.kam.fov = this.fov; this.kam.updateProjectionMatrix(); this.kam = null; }
  }

  /** Kızağa göre istenen kamera yeri */
  private istek(tip: number, k: HayaletKare, o: THREE.Vector3) {
    const h = yolda(k.s).yon, ix = Math.sin(h), iz = -Math.cos(h), sx = Math.cos(h), sz = Math.sin(h);
    if (tip === ON) return o.set(k.x + ix * 4.5 + sx * 1.3 * this.yan, k.y + 0.75, k.z + iz * 4.5 + sz * 1.3 * this.yan);
    if (tip === ARKA) return o.set(k.x - ix * 3.4 + sx * 0.7 * this.yan, k.y + 1.5, k.z - iz * 3.4 + sz * 0.7 * this.yan);
    // Kuşbakışı teleferik tarafından bakar; kızak seçilsin diye kablonun kendisinden yakında durur
    const c = kabloda(k.s + 14), dx = c.x - k.x, dz = c.z - k.z, m = (9 * this.yan) / (Math.hypot(dx, dz) || 1);
    return o.set(k.x + dx * m - ix * 3, k.y + kis(c.y - 2 - k.y, 8, 11), k.z + dz * m - iz * 3);
  }

  /** Kamera zeminin ve engellerin dışında mı */
  private serbest(x: number, y: number, z: number): boolean {
    if (y < yukseklikTek(x, z) + 0.45) return false;
    const l: readonly Engel[] = this.sorgu!.engeller(x, z);
    for (let n = 0; n < l.length; n++) {
      const e = l[n], agac = e.tur === 'goknar' || e.tur === 'cam';
      // Çarpışma şekli gövdedir: dallar ve çatılar ondan geniş ve yüksek
      const pay = agac ? 1.1 : 0.5;
      if (y < e.alt || y > e.ust + (agac ? 4 : 1.5)) continue;
      if (e.sekil === 'daire') { if (Math.hypot(x - e.x, z - e.z) < e.r + pay) return false; }
      else if (e.sekil === 'cizgi') { const bx = e.bx - e.ax, bz = e.bz - e.az, f = kis(((x - e.ax) * bx + (z - e.az) * bz) / (bx * bx + bz * bz || 1), 0, 1); if (Math.hypot(x - e.ax - bx * f, z - e.az - bz * f) < e.r + pay) return false; }
      else { const dx = x - e.x, dz = z - e.z, c = Math.cos(e.a), s = Math.sin(e.a); if (Math.abs(dx * c + dz * s) < e.en / 2 + pay && Math.abs(dx * s - dz * c) < e.derinlik / 2 + pay) return false; }
    }
    return true;
  }
  /** p'den kızağa bakışı yer ya da engel kesmiyor mu */
  private gorur(p: THREE.Vector3, k: HayaletKare): boolean {
    for (let n = 0; n < 12; n++) { const f = n / 13; if (!this.serbest(ara(p.x, k.x, f), ara(p.y, k.y + 0.8, f), ara(p.z, k.z, f))) return false; }
    return true;
  }

  /** Kesme anında kamera türü, yanı ve sabit yeri seçilir */
  private kur(K: Kesit) {
    const H = this.H!, m = this.bak, anlar = [K.a + 0.2, K.an, Math.min(H.sure, K.b) - 0.3];
    this.tip = K.tip; this.yan = this.i % 2 ? 1 : -1; this.kaldir = 0;
    if (K.tip === KENAR) {
      H.kare(K.an, m); const s = m.s;
      let iyi = 0;
      for (const ileri of [5, 0, 10]) for (const yan of [this.yan, -this.yan]) for (const ust of [1.6, 3.5]) for (const uzak of [3, 1.2]) {
        const y = yolda(s + ileri), u = yan * (y.en / 2 + uzak), p = this.yer.set(y.x + Math.cos(y.yon) * u, 0, y.z + Math.sin(y.yon) * u);
        p.y = yukseklikTek(p.x, p.z) + ust;
        if (!this.serbest(p.x, p.y, p.z)) continue;
        let puan = 0; for (const t of anlar) { H.kare(t, m); if (Math.hypot(m.x - p.x, m.z - p.z) < 45 && this.gorur(p, m)) puan++; }
        if (puan > iyi) { iyi = puan; this.sabit.copy(p); }
      }
      if (iyi < 2) this.tip = ARKA;
    } else {
      // Kesit boyunca kızağı en çok gören yan; ev ya da ağaç kuşbakışını kapatıyorsa arkaya geçilir
      let iyi = -1, iyiYan = this.yan;
      for (const yan of [this.yan, -this.yan]) {
        this.yan = yan; let puan = 0; for (const t of anlar) { H.kare(t, m); if (this.gorur(this.istek(K.tip, m, this.yer), m)) puan++; }
        if (puan > iyi) { iyi = puan; iyiYan = yan; }
      }
      this.yan = iyiYan; if (K.tip === KUS && iyi < anlar.length) this.tip = ARKA;
    }
  }

  private kamera(dt: number, kam: THREE.PerspectiveCamera, K: Kesit, sicradi: boolean) {
    const k = this.k, kesme = this.kesme; this.kesme = false;
    if (!this.kam) { this.kam = kam; this.fov = kam.fov; }
    if (kesme) { this.kur(K); kam.fov = GORUS[this.tip]; kam.updateProjectionMatrix(); }
    const p = this.hedef;
    if (this.tip === KENAR) p.copy(this.sabit);
    else {
      // Yumuşatma kızağa göre yapılır; yoksa hızda kamera geride kalır
      this.istek(this.tip, k, p).sub(this.yer.set(k.x, k.y, k.z));
      if (kesme || sicradi) this.ofset.copy(p); else this.ofset.lerp(p, 1 - Math.exp(-dt * 5));
      p.copy(this.yer).add(this.ofset);
    }
    let gerek = 0; while (gerek < 60 && !this.serbest(p.x, p.y + gerek, p.z)) gerek += 0.3;
    // Engelden anında yükselir, ardından yavaşça iner
    this.kaldir = kesme ? gerek : Math.max(gerek, this.kaldir - dt * 2.5);
    let y = p.y + this.kaldir; while (y < p.y + 60 && !this.serbest(p.x, y, p.z)) y += 0.3;
    // Yol kenarındaki kamera yayın gibi yakınlaştırır: uzaktaki kızak nokta kalmasın
    if (this.tip === KENAR) { const f = kis((2 * Math.atan(3.5 / Math.hypot(k.x - p.x, k.y - y, k.z - p.z)) * 180) / Math.PI, 22, 52); kam.fov = kesme ? f : ara(kam.fov, f, 1 - Math.exp(-dt * 4)); kam.updateProjectionMatrix(); }
    kam.position.set(p.x, y, p.z); kam.up.set(0, 1, 0); kam.lookAt(k.x, k.y + 0.6, k.z); kam.updateMatrixWorld();
  }
}
