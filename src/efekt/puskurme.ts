import type { Kare } from '../contracts/sahne';
import type { KizakDurum, Yerlesim, Yuzey } from '../contracts/types';
import { ara, gurultu, kar01, karma, kis, rng } from '../core/rng';
import { yukseklik, yukseklikTek } from '../track/arazi';
import { yolda } from '../track/parkur';
import type { Havuz } from './havuz';
import { U } from './ortak';
import { KOLON, Perde, type Serit } from './puskurme-perde';

/** Yüzey: r, g, b, toz miktarı, tane miktarı, perde alfası, yükselme */
const Y: Record<Yuzey, readonly number[]> = {
  ezilmis: [0.95, 0.97, 1, 1, 1, 0.9, 1], sehirkari: [0.88, 0.9, 0.94, 0.8, 0.9, 0.78, 0.85], incekar: [0.86, 0.85, 0.84, 0.75, 0.9, 0.7, 0.8],
  derin: [0.96, 0.98, 1, 1.5, 1.6, 1, 1.3], camur: [0.2, 0.125, 0.075, 0.2, 1.1, 0.5, 0.7], buz: [0.9, 0.96, 1, 0.3, 1.5, 0.35, 0.6], tas: [0.8, 0.82, 0.86, 0.5, 0.5, 0.4, 0.6],
};
/** Perde kolonları arası (m); demirin yarı aralığı */
const ARA = 0.17, DEMIR = 0.23;
interface Dal { s: number; x: number; y: number; z: number; boy: number; kar: number; gec: number; onde: boolean }
const DOKU = 48;
export class Puskurme {
  private r = rng(404); private zy = 0; private gx = 0; private gz = 0; private ox = 0; private oz = 0; private t = 0;
  private perde = new Perde(); private k = new Float32Array(KOLON); private ara_ = new Float32Array(KOLON);
  /** Demir başına: önceki kolon, toz ve tane birikimi */
  private yan = ([-1, 1] as const).map((t) => ({ t, s: t < 0 ? this.perde.sol : this.perde.sag, once: new Float32Array(KOLON), toz: 0, tane: 0 }));
  private _oran = 1; get oran() { return this._oran; } set oran(o: number) { this._oran = o; this.perde.oranAyarla(o); }
  private dallar: Dal[] = []; private di = 0; private oncekiS = 0;
  /** Etkin dökülmeler: [bitiş anı, başlangıç anı, dal no] */
  private etkin = new Float64Array(DOKU * 3).fill(-1);
  constructor(private puf: Havuz, private tane: Havuz, nesneler: readonly Yerlesim[]) {
    puf.mesh.add(this.perde.mesh);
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
  /** Tek toz parçası; zemin düzlemi son `zemin` çağrısından. gec: kaç saniye önce doğdu */
  private p(x: number, y: number, z: number, vx: number, vy: number, vz: number, om: number, b0: number, b1: number, a: number, s: number, yer: number, c: readonly number[], gec = 0) {
    const l = 0.96 + this.r() * 0.08;
    this.puf.dogur(this.t - gec, x, y, z, vx, vy, vz, om, b0, b1, a, this.r(), this.zy + this.gx * (x - this.ox) + this.gz * (z - this.oz), this.gx, this.gz, s, c[0] * l, c[1] * l, c[2] * l, yer);
  }
  private g(x: number, y: number, z: number, vx: number, vy: number, vz: number, om: number, b: number, a: number, s: number, c: readonly number[], gec = 0) {
    this.tane.dogur(this.t - gec, x, y, z, vx, vy, vz, om, b, b * 0.7, a, this.r(), this.zy + this.gx * (x - this.ox) + this.gz * (z - this.oz), this.gx, this.gz, s, c[0], c[1], c[2], 9.81);
  }
  sifirla(s: number) { this.puf.temizle(); this.tane.temizle(); this.perde.temizle(); this.etkin.fill(-1); this.oncekiS = s; this.di = this.bul(s); for (const y of this.yan) y.toz = y.tane = 0; }
  private bul(s: number) { let i = 0; while (i < this.dallar.length && this.dallar[i].s < s) i++; return i; }
  /** Yere çarpan kızağın çevresinde açılan kar halkası. İki yana yükselir, önü ve arkası alçak: takip kamerası sürücüyü ve yolu aradan görür. */
  private halka(x: number, z: number, guc: number, yon: number, hiz: number, c: readonly number[]) {
    const s = this.perde.halka(), M = Perde.HALKA_BOY, k = this.k, fx = Math.sin(yon), fz = -Math.cos(yon), tas = hiz * 0.5, no = this.r() * 90;
    for (let i = 0; i <= M; i++) {
      const a = (i / M) * 6.28319, il = Math.cos(a), ya = Math.sin(a), ox = fx * il - fz * ya, oz = fz * il + fx * ya, n1 = gurultu(il * 1.7 + no, ya * 1.7, 71), n2 = gurultu(il * 4.5, ya * 4.5 + no, 72);
      const X = x + fx * il * 0.62 - fz * ya * 0.34, Z = z + fz * il * 0.62 + fx * ya * 0.34, dis = guc * 1.9 * (1 + 0.25 * n1 + 0.14 * n2);
      k[0] = X; k[1] = this.zy + this.gx * (X - x) + this.gz * (Z - z) + 0.03; k[2] = Z; k[3] = this.t; k[4] = ox * dis; k[5] = oz * dis; k[6] = guc * 0.95 * (1 + 0.3 * n2 + 0.2 * n1) * (0.16 + 0.84 * ya * ya) * c[6]; k[7] = Math.min(0.6, 0.3 + guc * 0.09) * (0.1 + 0.9 * ya * ya) * c[5];
      k[8] = fx * tas; k[9] = fz * tas; k[10] = ox * 0.2; k[11] = oz * 0.2; k[12] = k[1] - 0.03; k[13] = this.gx; k[14] = this.gz; k[15] = (i / M) * 6; k[16] = c[0]; k[17] = c[1]; k[18] = c[2];
      this.perde.yaz(s, k); if (i < M) this.perde.ilerle(s);
    }
  }
  patlama(x: number, z: number, n: number, guc: number, yon: number, hiz: number, yz: Yuzey, halkali = true) {
    const r = this.r, c = Y[yz], o = this.oran, sx = Math.sin(yon), sz = -Math.cos(yon), fx = sx * hiz, fz = sz * hiz; this.zemin(x, z); if (halkali) this.halka(x, z, guc, yon, hiz, c);
    for (let i = 0, m = Math.round(n * 0.28 * o * Math.max(0.35, Math.min(1.3, c[3]))); i < m; i++) {
      const a = (r() < 0.5 ? 1.571 : 4.712) + (r() - 0.5) * 1.5, q = (0.4 + r()) * guc, il = Math.cos(a), ya = Math.sin(a), ox = sx * il - sz * ya, oz = sz * il + sx * ya, tas = 0.35 + r() * 0.3;
      this.p(x + ox * 0.4, this.zy + 0.08, z + oz * 0.4, ox * q * 1.5 + fx * tas, (0.25 + r() * 0.75) * guc * 0.75 * c[6], oz * q * 1.5 + fz * tas, 0.6 + r() * 0.7, 0.35, 0.9 + r() * 1.2, c[5] * 0.18, 2.6, 3.4, c);
    }
    for (let i = 0, m = Math.round(n * 6 * o * c[4]); i < m; i++) {
      const a = r() * 6.283, q = (0.3 + r() * 1.3) * guc, tas = 0.35 + r() * 0.55;
      this.g(x + Math.cos(a) * 0.35, this.zy + 0.06, z + Math.sin(a) * 0.35, Math.cos(a) * q * 1.7 + fx * tas, (0.4 + r() * 1.2) * guc * 1.35 * c[6], Math.sin(a) * q * 1.7 + fz * tas, 0.5 + r() * 0.8, 0.0025 + r() * r() * 0.007, 0.95, 0.7 + r(), c);
    }
  }
  guncelle(k: Kare, dt: number) {
    const d = k.d, hy = d.hareketYonu, v = d.hiz; this.t = U.saat.value;
    for (let i = 0; i < k.olaylar.length; i++) {
      const e = k.olaylar[i];
      if (e.tur === 'inis') this.patlama(e.x, e.z, 14 + Math.min(34, e.deger * 6), 1.3 + Math.min(3, e.deger * 0.42), hy, v, d.yuzey);
      else if (e.tur === 'kaza') this.patlama(e.x, e.z, 85, 4.2, hy, v * 0.7, d.yuzey === 'tas' ? 'sehirkari' : d.yuzey);
      else if (e.tur === 'surtunme') this.patlama(e.x, e.z, 9, 1.4, hy, v, d.yuzey, false);
    }
    if (dt > 0) for (let i = 0; i < 2; i++) this.demir(this.yan[i], d, dt, d.basladi && !d.havada && !d.kaza && v > 2.5);
    this.puf.yukle(); this.tane.yukle(); this.perde.yukle();
  }
  /** Tek demirin püskürmesi. Düz giderken alçak bir köpük; kaymada önde giden demir karı küreyip virajın dışına yay çizen perde atar. */
  private demir(q: { t: number; s: Serit; once: Float32Array; toz: number; tane: number }, d: KizakDurum, dt: number, etkin: boolean) {
    const s = q.s; if (!etkin && !s.acik) return;
    const r = this.r, c = Y[d.yuzey], k = this.k, t = q.t, v = d.hiz, L = v * dt, hy = d.hareketYonu, fx = Math.sin(hy), fz = -Math.cos(hy), bx = Math.sin(d.burun), bz = -Math.cos(d.burun), ox = -bz * t, oz = bx * t;
    const h = kis((v - 2.5) / 17, 0, 1), sf = Math.sin(d.burun - hy), as = Math.abs(sf), dis = t === (-Math.sign(sf) || 1), kk = dis ? kar01(0.12, 0.42, as * 2.1 * (d.kayma > 0.05 ? 1 : 0.35)) : 0, zor = t === -Math.sign(d.yatma) ? d.zorlanma * h : 0;
    s.m += L; const n1 = gurultu(s.m * 0.45, t * 3.1, 61), n2 = gurultu(s.m * 1.6, t * 5.3, 62);
    // Kürenen kar demirin yüzeyine dik çıkar; hızı kızağın yana giden payıdır
    const vn = v * as * 1.2 + 0.8, ya = ara(0.9 + 0.055 * v + zor * 2.6, Math.min(8, vn * 0.6), kk) * (1 + 0.16 * n1 + 0.1 * n2), yu = ara(0.7 + 0.055 * v + zor * 1.9, Math.min(4.2, 0.8 + vn * 0.36), kk) * (1 + 0.2 * n1 + 0.2 * n2) * c[6], ta = ara(0.3, 0.47, kk);
    const guc = etkin ? ara(0.1 + 0.3 * h + zor * 0.45, 0.3 + 0.32 * kis(v / 14, 0, 1), kk) * c[5] : 0, X = d.x + ox * DEMIR, Z = d.z + oz * DEMIR;
    this.zemin(X, Z); const z0 = this.zy, eD = (yukseklik(X + ox * 1.6, Z + oz * 1.6) - z0) / 1.6, eB = (z0 - yukseklik(X - bx * 1.2, Z - bz * 1.2)) / 1.2; this.gx = eD * ox + eB * bx; this.gz = eD * oz + eB * bz;
    k[0] = X; k[1] = z0 + 0.03; k[2] = Z; k[3] = this.t; k[4] = ox * ya; k[5] = oz * ya; k[6] = yu; k[7] = guc; k[8] = fx * v * ta; k[9] = fz * v * ta; k[10] = bx; k[11] = bz; k[12] = z0; k[13] = this.gx; k[14] = this.gz; k[15] = s.m; k[16] = c[0]; k[17] = c[1]; k[18] = c[2];
    if (!s.acik) { this.perde.ac(s); q.once.set(k); this.perde.yaz(s, k); this.perde.ilerle(s); }
    const A = this.ara_, O = q.once; let u = ARA - s.birik;
    for (; u <= L; u += ARA) { const f = u / L; for (let i = 0; i < KOLON; i++) A[i] = O[i] + (k[i] - O[i]) * f; this.perde.yaz(s, A); this.perde.ilerle(s); }
    s.birik = ARA - (u - L); this.perde.yaz(s, k); O.set(k); if (!etkin) { s.acik = false; return; }
    // Perdeye eşlik eden toz: aynı yörüngede, boşlukları doldurur
    q.toz += dt * this.oran * c[3] * ara(5 + 20 * h + zor * 34, 26 + 46 * kis(v / 15, 0.2, 1.2), kk);
    for (; q.toz >= 1; q.toz--) {
      const g = r(), b = g * L, w = 0.25 + r() * 0.8, al = (r() - 0.5) * 1.1, ka = ta * (0.7 + r() * 0.6);
      this.p(X + bx * al - fx * b, z0 + 0.05, Z + bz * al - fz * b, ox * ya * w + fx * v * ka, yu * w * (0.7 + r() * 0.6), oz * ya * w + fz * v * ka, 0.45 + r() * 0.6, ara(0.16, 0.3, kk), ara(0.45, 0.75, kk) * (0.7 + r() * 0.8), c[5] * ara(0.12 + 0.07 * h, 0.11, kk), 2.7, 4.6, c, g * dt);
    }
    // İnce taneler perdenin önünde, ondan hızlı
    q.tane += dt * this.oran * c[4] * ara(40 + 260 * h + zor * 320, 600 + 1500 * kis(v / 15, 0.2, 1.2), kk);
    for (; q.tane >= 1; q.tane--) {
      const g = r(), b = g * L, w = 0.45 + r() * 0.95, al = (r() - 0.5) * 1.15, yy = r(), ka = ta * (0.75 + r() * 0.75);
      this.g(X + bx * al - fx * b, z0 + 0.04, Z + bz * al - fz * b, ox * ya * w + fx * v * ka, (0.3 + yy * yy * 1.1) * (yu + 0.6) * (0.6 + w * 0.5), oz * ya * w + fz * v * ka, 0.35 + r() * 0.7, 0.0025 + r() * r() * ara(0.0055, 0.0105, kk), 0.95, 0.6 + r() * 0.8, c, g * dt);
    }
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
    const r = this.r, c = Y.derin, yog = (1 - n) * (1 - n) * this.oran * (0.5 + b.kar * 0.7), nP = yog * 95 * dt + r(), nG = yog * 2100 * dt + r();
    // Önce bir dal boşalır, sonra altındakiler: kaynak yüksekliği zamanla iner
    const ust = (6.6 - n * 3.2) * b.boy;
    for (let i = 1; i < nP; i++) { const a = r() * 6.283, q = Math.sqrt(r()) * 1.4 * b.boy; this.p(b.x + Math.cos(a) * q, b.y + ust * (0.45 + r() * 0.65), b.z + Math.sin(a) * q, Math.cos(a) * 0.35, -1.6 - r() * 2.4, Math.sin(a) * 0.35, 1.2 + r() * 0.9, 0.5, 1.6 + r() * 1.4, 0.34, 1.3, 5 + r() * 4, c); }
    for (let i = 1; i < nG; i++) { const a = r() * 6.283, q = Math.sqrt(r()) * 1.6 * b.boy; this.g(b.x + Math.cos(a) * q, b.y + ust * (0.4 + r() * 0.7), b.z + Math.sin(a) * q, Math.cos(a) * 0.4, -1 - r() * 2.5, Math.sin(a) * 0.4, 0.9 + r() * 0.8, 0.003 + r() * r() * 0.011, 0.95, 1.2 + r() * 1.6, c); }
  }
}
