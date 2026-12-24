import * as THREE from 'three/webgpu';
import type { Kalite, Kare } from '../contracts/sahne';
import type { Yerlesim } from '../contracts/types';
import { karma, rng } from '../core/rng';
import { yukseklikTek } from '../track/arazi';
import { pufHavuzu, taneHavuzu } from './havuz';
import { oran, U } from './ortak';

/** Aynı anda dökülen ağaç sayısı ve aynı ağacın dinlenme süresi (sn) */
const EN_COK = 6, BEKLE = 20;
const HUCRE = 8, anahtar = (i: number, j: number) => i * 8192 + j;
/** Dökülme süresi; topaklar başta, perde ardından */
const SURE = 1.5;

interface Agac { x: number; y: number; z: number; boy: number; kar: number; an: number }
interface Dokulme { agac: Agac | null; t0: number; yx: number; yz: number; zy: number; gx: number; gz: number; topak: number; sonraki: number }

/** Daldan dökülen kar: önce topaklar, sonra ince perde. İki çizim: kabarık bulutçuk ve tane havuzu. */
export class DalKari {
  grup = new THREE.Group();
  private puf = pufHavuzu(420);
  private tane = taneHavuzu(2600);
  private izgara = new Map<number, Agac[]>();
  private agaclar: Agac[] = [];
  private yuva: Dokulme[] = Array.from({ length: EN_COK }, () => ({ agac: null, t0: 0, yx: 0, yz: 0, zy: 0, gx: 0, gz: 0, topak: 0, sonraki: 0 }));
  /** Havadaki topakların çarpma anları: [an, x, y, z, boy] halkası */
  private carpma = new Float64Array(48 * 5).fill(-1);
  private ci = 0; private r = rng(4747); private son = -1e9; private oran = 1; private bP = 0; private bT = 0;

  constructor() { this.grup.name = 'dalkari'; this.grup.add(this.puf.mesh, this.tane.mesh); }

  bagla(nesneler: readonly Yerlesim[]) {
    this.izgara.clear(); this.agaclar.length = 0;
    for (const n of nesneler) {
      if ((n.tur !== 'goknar' && n.tur !== 'cam') || n.kar < 0.4) continue;
      // Her dal yüklü değil: orman sık, hepsi dökerse kar yağışına döner
      if (karma(Math.round(n.x * 3), Math.round(n.z * 3), 47) > 0.6) continue;
      const a: Agac = { x: n.x, y: n.y + 0.12, z: n.z, boy: n.olcek, kar: n.kar, an: -1e9 }, k = anahtar(Math.floor(n.x / HUCRE), Math.floor(n.z / HUCRE)), h = this.izgara.get(k);
      if (h) h.push(a); else this.izgara.set(k, [a]);
      this.agaclar.push(a);
    }
  }

  kaliteAyarla(k: Kalite) { this.oran = oran(k); this.puf.boyut(320 * this.oran); this.tane.boyut(2000 * this.oran); }

  sifirla() {
    this.puf.temizle(); this.tane.temizle(); this.carpma.fill(-1); this.son = -1e9; this.bP = this.bT = 0;
    for (const y of this.yuva) y.agac = null;
    for (const a of this.agaclar) a.an = -1e9;
  }

  guncelle(k: Kare, dt: number) {
    if (dt <= 0) return;
    const t = U.saat.value, d = k.d;
    if (d.basladi && !d.kaza && d.hiz > 11) this.ara(t, d.x, d.z, d.hareketYonu, d.hiz);
    for (let i = 0; i < EN_COK; i++) if (this.yuva[i].agac) this.dok(this.yuva[i], t, dt);
    this.carp(t);
    this.puf.yukle(); this.tane.yukle();
  }

  /** Kamera geride: ağaç yanımıza gelince değil, biraz önce silkelenir ki döküldüğü görülsün. */
  private ara(t: number, x: number, z: number, yon: number, hiz: number) {
    if (t - this.son < 0.28) return;
    const fx = Math.sin(yon), fz = -Math.cos(yon), ileri = 12 + hiz * 0.9, mx = x + fx * ileri * 0.5, mz = z + fz * ileri * 0.5, R = ileri * 0.5 + 8;
    const i1 = Math.floor((mx + R) / HUCRE), j1 = Math.floor((mz + R) / HUCRE);
    for (let i = Math.floor((mx - R) / HUCRE); i <= i1; i++) for (let j = Math.floor((mz - R) / HUCRE); j <= j1; j++) {
      const h = this.izgara.get(anahtar(i, j)); if (!h) continue;
      for (let n = 0; n < h.length; n++) {
        const a = h[n]; if (t - a.an < BEKLE) continue;
        const ax = a.x - x, az = a.z - z, on = ax * fx + az * fz, yan = Math.abs(az * fx - ax * fz);
        if (on < 8 || on > ileri || yan > 9 + 2 * a.boy) continue;
        const yuva = this.bos(); if (!yuva) return;
        this.basla(yuva, a, t, x + fx * on, z + fz * on); return;
      }
    }
  }
  private bos() { for (let i = 0; i < EN_COK; i++) if (!this.yuva[i].agac) return this.yuva[i]; return null; }

  private basla(y: Dokulme, a: Agac, t: number, yolX: number, yolZ: number) {
    a.an = t; this.son = t;
    // Kaynak ağacın yola bakan yüzünde: gövdenin içinde doğan kar dalların ardında kalır
    const dx = yolX - a.x, dz = yolZ - a.z, l = Math.hypot(dx, dz) || 1;
    y.agac = a; y.t0 = t; y.yx = dx / l; y.yz = dz / l; y.zy = yukseklikTek(a.x, a.z);
    const ux = a.x + y.yx * 2, uz = a.z + y.yz * 2, h = yukseklikTek(ux, uz), e = (h - y.zy) / 2;
    y.gx = e * y.yx; y.gz = e * y.yz;
    y.topak = Math.round((4 + this.r() * 3) * (0.5 + 0.5 * a.kar) * Math.max(0.6, this.oran)); y.sonraki = t;
  }

  private zemin(y: Dokulme, x: number, z: number) { return y.zy + y.gx * (x - y.agac!.x) + y.gz * (z - y.agac!.z); }

  private dok(y: Dokulme, t: number, dt: number) {
    const a = y.agac!, r = this.r, n = (t - y.t0) / SURE;
    if (n >= 1) { y.agac = null; return; }
    // Yola bakan yüzün iki yanına yayılan dal uçları; yükseldikçe taç daralır
    const boy = a.boy, sx = -y.yz, sz = y.yx;
    while (y.topak > 0 && t >= y.sonraki) {
      y.topak--; y.sonraki = t + 0.02 + r() * 0.1;
      const h = (2.2 + r() * 3.6) * boy, q = (3 * boy - h * 0.3) * (0.85 + r() * 0.3), yan = (r() - 0.5) * 1.6 * boy;
      const x = a.x + y.yx * q + sx * yan, z = a.z + y.yz * q + sz * yan, zy = this.zemin(y, x, z), Y = a.y + h, c = 0.3 + r() * r() * 0.5, vx = y.yx * (0.3 + r() * 0.7), vz = y.yz * (0.3 + r() * 0.7);
      this.puf.dogur(t, x, Y, z, vx, -0.4 - r(), vz, 2 + r() * 0.5, c, c * 1.5, 1, r(), zy, y.gx, y.gz, 0.25, 0.94, 0.96, 1, 8.5);
      // Topağın peşinden sürüklenen kırıntılar
      for (let i = 0; i < 16 * this.oran; i++) this.tane.dogur(t, x + (r() - 0.5) * c, Y + (r() - 0.3) * c, z + (r() - 0.5) * c, vx + (r() - 0.5) * 1.2, -r() * 2, vz + (r() - 0.5) * 1.2, 0.7 + r() * 0.8, 0.012 + r() * r() * 0.035, 0.008, 1, r(), zy, y.gx, y.gz, 0.9, 0.95, 0.97, 1, 8);
      const i = this.ci * 5, dusus = Math.sqrt(2 * Math.max(0.2, Y - zy) / 7.8);
      this.ci = (this.ci + 1) % 48; this.carpma[i] = t + dusus; this.carpma[i + 1] = x + vx * dusus * 0.85; this.carpma[i + 2] = zy; this.carpma[i + 3] = z + vz * dusus * 0.85; this.carpma[i + 4] = c;
    }
    if (n < 0.08) return;
    // Perde: önce üst dallar boşalır, kaynak zamanla aşağı iner
    const yog = (1 - n) * (1 - n) * this.oran * (0.5 + a.kar * 0.7), ust = (6 - n * 3) * boy;
    for (this.bP += yog * 85 * dt; this.bP >= 1; this.bP--) {
      const h = ust * (0.4 + r() * 0.65), q = (2.9 * boy - h * 0.3) * (0.7 + r() * 0.5), yan = (r() - 0.5) * 2 * boy, x = a.x + y.yx * q + sx * yan, z = a.z + y.yz * q + sz * yan;
      this.puf.dogur(t, x, a.y + h, z, y.yx * r() * 0.5, -1.4 - r() * 1.8, y.yz * r() * 0.5, 1.3 + r() * 0.9, 0.35, 1.1 + r() * 1.2, 0.3, r(), this.zemin(y, x, z), y.gx, y.gz, 1.4, 0.93, 0.95, 1, 4 + r() * 3);
    }
    for (this.bT += yog * 1400 * dt; this.bT >= 1; this.bT--) {
      const h = ust * (0.35 + r() * 0.7), q = (3 * boy - h * 0.3) * (0.6 + r() * 0.65), yan = (r() - 0.5) * 2.2 * boy, x = a.x + y.yx * q + sx * yan, z = a.z + y.yz * q + sz * yan;
      this.tane.dogur(t, x, a.y + h, z, y.yx * r() * 0.6 + (r() - 0.5) * 0.4, -0.8 - r() * 2, y.yz * r() * 0.6 + (r() - 0.5) * 0.4, 1 + r() * 0.9, 0.01 + r() * r() * 0.034, 0.006, 0.95, r(), this.zemin(y, x, z), y.gx, y.gz, 1.3, 0.93, 0.95, 1, 4 + r() * 3);
    }
  }

  /** Yere inen topak dağılır */
  private carp(t: number) {
    const c = this.carpma, r = this.r;
    for (let i = 0; i < c.length; i += 5) {
      if (c[i] < 0 || t < c[i]) continue;
      c[i] = -1;
      const x = c[i + 1], y = c[i + 2], z = c[i + 3], b = c[i + 4];
      for (let j = 0; j < 3; j++) { const a = r() * 6.283; this.puf.dogur(t, x, y + 0.12, z, Math.cos(a) * 1.2, 0.3 + r() * 0.6, Math.sin(a) * 1.2, 0.7 + r() * 0.5, b * 0.7, b * 3, 0.5, r(), y, 0, 0, 2.6, 0.93, 0.95, 1, 1.5); }
      for (let j = 0; j < 18 * this.oran; j++) { const a = r() * 6.283, v = 0.5 + r() * 2; this.tane.dogur(t, x, y + 0.05, z, Math.cos(a) * v, 0.8 + r() * 2, Math.sin(a) * v, 0.5 + r() * 0.5, 0.008 + r() * 0.018, 0.006, 0.9, r(), y, 0, 0, 1, 0.95, 0.97, 1, 9.81); }
    }
  }
}
