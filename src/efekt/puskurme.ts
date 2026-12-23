import type { Kare } from '../contracts/sahne';
import type { Yerlesim, Yuzey } from '../contracts/types';
import { karma, kis, rng } from '../core/rng';
import { yukseklik, yukseklikTek } from '../track/arazi';
import { yolda } from '../track/parkur';
import type { Havuz } from './havuz';
import { U } from './ortak';

/** Yüzey: r, g, b, bulut miktarı, tane miktarı, bulut alfası, yükselme */
const Y: Record<Yuzey, readonly number[]> = {
  ezilmis: [0.9, 0.92, 0.95, 1, 1, 0.5, 1], sehirkari: [0.76, 0.78, 0.82, 0.8, 0.9, 0.42, 0.85], incekar: [0.7, 0.68, 0.66, 0.6, 0.8, 0.36, 0.75],
  derin: [0.92, 0.94, 0.97, 1.7, 1.7, 0.62, 1.35], camur: [0.17, 0.105, 0.062, 0.22, 1.1, 0.3, 0.7], buz: [0.86, 0.93, 1, 0.35, 1.5, 0.2, 0.6], tas: [0.62, 0.63, 0.66, 0.5, 0.45, 0.24, 0.6],
};
interface Dal { s: number; x: number; y: number; z: number; boy: number; kar: number; gec: number; onde: boolean }
const DOKU = 48;
export class Puskurme {
  private r = rng(404); private bP = 0; private bT = 0; private bF = 0; private bG = 0; private zy = 0; private gx = 0; private gz = 0; private t = 0; oran = 1;
  private dallar: Dal[] = []; private di = 0; private oncekiS = 0;
  /** Etkin dökülmeler: [bitiş anı, başlangıç anı, dal no] */
  private etkin = new Float64Array(DOKU * 3).fill(-1);
  constructor(private puf: Havuz, private tane: Havuz, nesneler: readonly Yerlesim[]) {
    for (const n of nesneler) {
      if ((n.tur !== 'goknar' && n.tur !== 'cam') || n.s < 1080 || n.s > 2100 || n.kar < 0.5) continue;
      const e = Math.abs(n.u) - yolda(n.s).en / 2, h = karma(Math.round(n.x * 3), Math.round(n.z * 3), 21);
      if (e < 1.9 || e > 7.5 || h > 0.42) continue;
      // onde: geçişin sarsıntısı biraz ilerideki yol dışı ağaçta görülür; perde yolun dışında kalır, oyuncuya değmez
      const yl = yolda(n.s), t = Math.sign(n.u), ic = Math.max(0, 1.9 - e);
      this.dallar.push({ s: n.s, x: n.x + Math.cos(yl.yon) * t * ic, y: n.y, z: n.z + Math.sin(yl.yon) * t * ic, boy: n.olcek, kar: n.kar, gec: 0.3 + 0.5 * karma(Math.round(n.z), Math.round(n.x), 22), onde: h < 0.3 && e > 2.2 });
    }
    this.dallar.sort((a, b) => a.s - b.s);
  }
  private zemin(x: number, z: number, tek = false) {
    const f = tek ? yukseklikTek : yukseklik; this.zy = f(x, z); this.gx = (f(x + 0.7, z) - f(x - 0.7, z)) / 1.4; this.gz = (f(x, z + 0.7) - f(x, z - 0.7)) / 1.4; this.ox = x; this.oz = z;
  }
  private ox = 0; private oz = 0;
  /** Tek bulutçuk; zemin düzlemi son `zemin` çağrısından */
  private p(x: number, y: number, z: number, vx: number, vy: number, vz: number, om: number, b0: number, b1: number, a: number, s: number, yer: number, c: readonly number[]) {
    const l = 0.8 + this.r() * 0.28;
    this.puf.dogur(this.t, x, y, z, vx, vy, vz, om, b0, b1, a, this.r(), this.zy + this.gx * (x - this.ox) + this.gz * (z - this.oz), this.gx, this.gz, s, c[0] * l, c[1] * l, c[2] * l, yer);
  }
  private g(x: number, y: number, z: number, vx: number, vy: number, vz: number, om: number, b: number, a: number, s: number, c: readonly number[]) {
    this.tane.dogur(this.t, x, y, z, vx, vy, vz, om, b, b * 0.7, a, this.r(), this.zy + this.gx * (x - this.ox) + this.gz * (z - this.oz), this.gx, this.gz, s, c[0], c[1], c[2], 9.81);
  }
  sifirla(s: number) { this.puf.temizle(); this.tane.temizle(); this.etkin.fill(-1); this.oncekiS = s; this.di = this.bul(s); this.bP = this.bT = this.bF = this.bG = 0; }
  private bul(s: number) { let i = 0; while (i < this.dallar.length && this.dallar[i].s < s) i++; return i; }
  patlama(x: number, z: number, n: number, guc: number, yon: number, hiz: number, yz: Yuzey) {
    const r = this.r, c = Y[yz], o = this.oran, fx = Math.sin(yon) * hiz, fz = -Math.cos(yon) * hiz, sx = Math.sin(yon), sz = -Math.cos(yon), cx = -sz, cz = sx; this.zemin(x, z);
    for (let i = 0, m = Math.round(n * o * Math.max(0.35, Math.min(1.3, c[3]))); i < m; i++) {
      const a = r() * 6.283, q = (0.35 + r()) * guc, yan = Math.cos(a) * 0.62, boy = Math.sin(a) * 0.5 - 0.35, X = x + cx * yan + sx * boy, Z = z + cz * yan + sz * boy, dy = Math.sign(yan) * (0.5 + Math.abs(Math.cos(a))) * q * 1.35, db = -q * 0.5 * r();
      this.p(X, this.zy + 0.1, Z, cx * dy + sx * db + fx * (0.12 + r() * 0.3), (0.2 + r() * r() * 0.8) * guc * 0.95 * c[6], cz * dy + sz * db + fz * (0.12 + r() * 0.3), 0.6 + r() * 0.8, 0.3, 0.8 + r() * 1.3, Math.min(0.9, c[5] * 1.35), 2.6, 4.2, c);
    }
    for (let i = 0, m = Math.round(n * 4.5 * o * c[4]); i < m; i++) {
      const a = r() * 6.283, q = (0.2 + r() * 1.2) * guc;
      this.g(x + Math.cos(a) * 0.3, this.zy + 0.08, z + Math.sin(a) * 0.3, Math.cos(a) * q * 1.7 + fx * (0.3 + r() * 0.6), (0.4 + r() * 1.2) * guc * 1.3 * c[6], Math.sin(a) * q * 1.7 + fz * (0.3 + r() * 0.6), 0.6 + r() * 0.8, 0.006 + r() * 0.013, 0.9, 0.7 + r(), c);
    }
  }
  guncelle(k: Kare, dt: number) {
    const d = k.d, r = this.r, c = Y[d.yuzey], o = this.oran, hy = d.hareketYonu; this.t = U.saat.value;
    const fx = Math.sin(hy), fz = -Math.cos(hy), rx = Math.cos(d.burun), rz = Math.sin(d.burun), bx = Math.sin(d.burun), bz = -Math.cos(d.burun), v = d.hiz;
    for (let i = 0; i < k.olaylar.length; i++) {
      const e = k.olaylar[i];
      if (e.tur === 'inis') this.patlama(e.x, e.z, 14 + Math.min(34, e.deger * 6), 1.3 + Math.min(3, e.deger * 0.42), hy, v, d.yuzey);
      else if (e.tur === 'kaza') this.patlama(e.x, e.z, 85, 4.2, hy, v * 0.7, d.yuzey === 'tas' ? 'sehirkari' : d.yuzey);
      else if (e.tur === 'surtunme') this.patlama(e.x, e.z, 9, 1.4, hy, v, d.yuzey);
    }
    if (d.basladi && !d.havada && !d.kaza && v > 2.5 && dt > 0) {
      this.zemin(d.x, d.z);
      const h = kis((v - 2.5) / 17, 0, 1), f = d.burun - hy, kay = kis(Math.abs(Math.sin(f)) * 2, 0, 1) * (d.kayma > 0.05 ? 1 : 0.4), zor = Math.max(d.zorlanma * 0.6, kay);
      const kon = (i: number, n: number) => (i + r()) / n * dt;
      // İnce sis: iki demirin arkasından
      this.bP += dt * o * c[3] * (14 + 96 * h) * (1 + zor);
      for (let n = Math.floor(this.bP), i = 0; i < n; i++) {
        this.bP--; const t = r() < 0.5 ? -1 : 1, q = kon(i, n) * v, X = d.x + rx * 0.22 * t - bx * 0.45 - fx * q, Z = d.z + rz * 0.22 * t - bz * 0.45 - fz * q, y = this.zy + this.gx * (X - d.x) + this.gz * (Z - d.z), iv = 0.18 + r() * 0.24;
        this.p(X, y + 0.05, Z, fx * v * iv + rx * t * (0.3 + r() * 0.9), (0.25 + r() * 0.75) * (0.5 + h) * c[6], fz * v * iv + rz * t * (0.3 + r() * 0.9), 0.5 + r() * 0.8, 0.2, 0.55 + r() * 0.85 * (0.5 + h), c[5] * (0.6 + 0.6 * h), 2.8, 0.7, c);
      }
      this.bT += dt * o * c[4] * (60 + 420 * h) * (1 + zor * 0.6);
      for (let n = Math.floor(this.bT), i = 0; i < n; i++) {
        this.bT--; const t = r() < 0.5 ? -1 : 1, q = kon(i, n) * v, X = d.x + rx * (0.22 * t) + bx * (r() * 1.0 - 0.55) - fx * q, Z = d.z + rz * (0.22 * t) + bz * (r() * 1.0 - 0.55) - fz * q, y = this.zy + this.gx * (X - d.x) + this.gz * (Z - d.z), iv = 0.2 + r() * 0.55, yu = r() * r();
        this.g(X, y + 0.02, Z, fx * v * iv + rx * t * r() * 1.8, (0.4 + yu * 2.6) * (0.4 + h) * c[6], fz * v * iv + rz * t * r() * 1.8, 0.35 + r() * 0.6, 0.004 + r() * 0.008, 0.85, 0.9 + r(), c);
      }
      // Kayma: kızağın boyunca, dışa doğru yelpaze biçimli duvar
      if (kay > 0.12 && v > 4) {
        const dis = -Math.sign(f) || 1, ox = rx * dis, oz = rz * dis, g = kay * kis(v / 15, 0.35, 1.25);
        this.bF += dt * o * c[3] * 230 * g;
        for (let n = Math.floor(this.bF), i = 0; i < n; i++) {
          this.bF--; const al = r() * 1.25 - 0.62, q = kon(i, n) * v, X = d.x + bx * al + ox * 0.26 - fx * q, Z = d.z + bz * al + oz * 0.26 - fz * q, y = this.zy + this.gx * (X - d.x) + this.gz * (Z - d.z);
          const ac = 0.1 + Math.pow(r(), 1.7) * 0.95, sg = (0.34 + r() * 0.3) * v * g, dg = Math.cos(ac) * sg, yk = Math.sin(ac) * sg * 0.92 + 0.4, il = 0.34 + r() * 0.26; // yelpaze: açıldıkça yükselir
          this.p(X, y + 0.06, Z, ox * dg + fx * v * il, yk * c[6], oz * dg + fz * v * il, 0.5 + r() * 0.75, 0.28, 0.75 + r() * r() * 1.7, Math.min(0.95, c[5] * 1.75) * (1.1 - ac * 0.75), 1.9, 6.2, c);
        }
        this.bG += dt * o * c[4] * 1500 * g;
        for (let n = Math.floor(this.bG), i = 0; i < n; i++) {
          this.bG--; const al = r() * 1.25 - 0.62, q = kon(i, n) * v, X = d.x + bx * al + ox * 0.26 - fx * q, Z = d.z + bz * al + oz * 0.26 - fz * q, y = this.zy + this.gx * (X - d.x) + this.gz * (Z - d.z);
          const ac = 0.1 + r() * 1.05, sg = (0.3 + r() * 0.62) * v * g, dg = Math.cos(ac) * sg, il = 0.35 + r() * 0.35;
          this.g(X, y + 0.04, Z, ox * dg + fx * v * il, (Math.sin(ac) * sg + 0.3) * c[6], oz * dg + fz * v * il, 0.45 + r() * 0.75, 0.0055 + r() * r() * 0.02, 1, 0.5 + r() * 0.9, c);
        }
      }
    }
    this.orman(d.s, v, dt);
    this.puf.yukle(); this.tane.yukle();
  }
  private orman(s: number, v: number, dt: number) {
    const t = this.t, D = this.dallar;
    while (this.di < D.length && D[this.di].s < s + (D[this.di].onde ? 6 + v * 0.75 : 0)) {
      const b = D[this.di]; if (b.s > this.oncekiS - 1) this.ekle(this.di, b.onde ? t + (b.gec - 0.3) * 0.5 : t + b.gec); this.di++;
    }
    this.oncekiS = s;
    for (let j = 0; j < DOKU; j++) {
      const bit = this.etkin[j * 3]; if (bit < 0) continue; const b0 = this.etkin[j * 3 + 1]; if (t < b0) continue;
      const b = D[this.etkin[j * 3 + 2]], n = (t - b0) / (bit - b0); if (n >= 1) { this.etkin[j * 3] = -1; continue; }
      this.zemin(b.x, b.z, true); this.dok(b, n, dt);
    }
  }
  private ekle(i: number, t: number) { for (let j = 0; j < DOKU; j++) if (this.etkin[j * 3] < 0) { this.etkin[j * 3] = t + 0.95; this.etkin[j * 3 + 1] = t; this.etkin[j * 3 + 2] = i; return; } }
  private dok(b: Dal, n: number, dt: number) {
    const r = this.r, c = Y.derin, yog = (1 - n) * (1 - n) * this.oran * (0.5 + b.kar * 0.7), nP = yog * 190 * dt + r(), nG = yog * 2100 * dt + r();
    // Önce bir dal boşalır, sonra altındakiler: kaynak yüksekliği zamanla iner
    const ust = (6.6 - n * 3.2) * b.boy;
    for (let i = 1; i < nP; i++) { const a = r() * 6.283, q = Math.sqrt(r()) * 1.5 * b.boy; this.p(b.x + Math.cos(a) * q, b.y + ust * (0.45 + r() * 0.65), b.z + Math.sin(a) * q, Math.cos(a) * 0.35, -1.4 - r() * 2.2, Math.sin(a) * 0.35, 1.2 + r() * 0.9, 0.45, 1.5 + r() * 1.5, 0.36, 1.3, 5 + r() * 4, c); }
    for (let i = 1; i < nG; i++) { const a = r() * 6.283, q = Math.sqrt(r()) * 1.6 * b.boy; this.g(b.x + Math.cos(a) * q, b.y + ust * (0.4 + r() * 0.7), b.z + Math.sin(a) * q, Math.cos(a) * 0.4, -1 - r() * 2.5, Math.sin(a) * 0.4, 0.9 + r() * 0.8, 0.006 + r() * r() * 0.026, 0.95, 1.2 + r() * 1.6, c); }
  }
}
