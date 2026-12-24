import * as THREE from 'three/webgpu';
import type { KizakDurum, Yuzey } from '../contracts/types';
import { kis } from '../core/rng';
import { HUCRE, yukseklik } from '../track/arazi';
import { MU } from '../track/parkur';
import { ARA, izMalzemesi, KOL, N, SUT, YA, YARI_EN } from './izmalzeme';
import { U } from './ortak';

/** Yüzeye göre iz: r, g, b, ıslaklık, oluk derinliği, sırt yüksekliği, örtücülük, buz, çamur, taş, ince kar, şehir */
const YZ: Record<Yuzey, readonly number[]> = {
  ezilmis: [0.77, 0.82, 0.885, 0, 1, 1, 1, 0, 0, 0, 0, 0],
  derin: [0.8, 0.85, 0.91, 0, 2, 1.7, 1, 0, 0, 0, 0, 0],
  incekar: [0.7, 0.72, 0.77, 0, 0.62, 0.62, 1, 0, 0, 0, 1, 0],
  sehirkari: [0.52, 0.545, 0.6, 0.8, 0.72, 0.75, 1, 0, 0, 0, 0, 1],
  camur: [0.11, 0.072, 0.048, 1, 1, 0.85, 1, 0, 1, 0, 0, 0],
  buz: [0.8, 0.88, 0.95, 0.4, 0.12, 0.05, 0, 1, 0, 0, 0, 0],
  tas: [0.8, 0.83, 0.88, 0, 0.02, 0.05, 0, 0, 0, 1, 0, 0],
};
const G = 9.81, YAKIN = 96;
/** Çizilen arazi üçgeninin tam kotu: köşegenler hücrede dönüşümlü yön değiştirir, çift doğrusal okuma üçgenden sapar. */
function agKotu(x: number, z: number) {
  const X = x / HUCRE, Z = z / HUCRE, a = Math.floor(X), b = Math.floor(Z), u = X - a, v = Z - b, h = (i: number, j: number) => yukseklik((a + i) * HUCRE, (b + j) * HUCRE), h00 = h(0, 0), h11 = h(1, 1), h10 = h(1, 0), h01 = h(0, 1);
  if ((a + b) & 1) return u + v <= 1 ? h00 + (h10 - h00) * u + (h01 - h00) * v : h11 + (h01 - h11) * (1 - u) + (h10 - h11) * (1 - v);
  return v >= u ? h00 + (h01 - h00) * v + (h11 - h01) * u : h00 + (h10 - h00) * u + (h11 - h10) * v;
}
/** Kesit sütunları: x = a·yarı aralık + b. Oluk ve sırtta sık, dışarıda seyrek. */
function agKur(sutun: readonly (readonly [number, number])[], bol: number, ilk: number, adet: number) {
  const s = [...sutun].reverse().map(([a, b]) => [-a, -b]).concat([[0, 0]], sutun.map(([a, b]) => [a, b])), K = s.length, p: number[] = [], ix: number[] = [], g = new THREE.InstancedBufferGeometry();
  for (let j = 0; j <= bol; j++) for (const [a, b] of s) p.push(a, b, j / bol);
  for (let j = 0; j < bol; j++) for (let k = 0; k < K - 1; k++) { const o = j * K + k; ix.push(o, o + 1, o + K, o + K, o + 1, o + K + 1); }
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.setAttribute('sira', new THREE.InstancedBufferAttribute(Float32Array.from({ length: adet }, (_, i) => ilk + i), 1)); g.instanceCount = adet; return g;
}
const SIK = ([[0.3, 0], [0.55, 0], [0.78, 0], [1, -0.075], [1, -0.055], [1, -0.042], [1, -0.03], [1, -0.016], [1, 0], [1, 0.016], [1, 0.03], [1, 0.044], [1, 0.06], [1, 0.08], [1, 0.1], [1, 0.125], [1, 0.155], [1, 0.19], [1, 0.235], [1, 0.29], [1, 0.36], [1, 0.45], [1, 0.57], [1, 0.72]] as const), SEYREK = ([[0.6, 0], [1, -0.055], [1, 0], [1, 0.044], [1, 0.1], [1, 0.19], [1, 0.36], [1, 0.72]] as const);

/** Kızağın bıraktığı iz: 260 m'lik halka tampon. Her satır yolun bir kesitidir; biçimi köşe aşaması, dokusu piksel aşaması kurar. */
export class Iz {
  mesh = new THREE.Group();
  private veri = new Float32Array(N * SUT * 4); private doku = new THREE.DataTexture(this.veri, SUT, N, THREE.RGBAFormat, THREE.FloatType); private mz = izMalzemesi(this.doku);
  private bas = 0; private uz = 0; private lx = 0; private lz = 0; private acik = false; private yon = 0; private p = Float64Array.from(YZ.ezilmis);
  private eski = { x: 1e9, z: 0, t: 0, hiz: 0, yon: 9, burun: 9 }; private fren = 0; private inisUz = -99; private inisG = 0; private vy = 0; private kay = 0; private yari = 0.235; private egik = 0; private yuk = 0;
  constructor() {
    for (let i = 0; i < N; i++) this.veri[(i * SUT + 2) * 4] = -1;
    this.doku.minFilter = this.doku.magFilter = THREE.NearestFilter; this.doku.generateMipmaps = false; this.doku.needsUpdate = true;
    for (const g of [agKur(SIK, 4, 0, YAKIN), agKur(SEYREK, 1, YAKIN, N - YAKIN - 1)]) { const m = new THREE.Mesh(g, this.mz.m); m.frustumCulled = false; m.receiveShadow = true; m.renderOrder = 1; this.mesh.add(m); }
  }
  /** Kalite oranı 0,4..1,3: düşükte kabartma içi ışın izleme kapanır */
  oranAyarla(o: number) { this.mz.ayrinti.value = o < 0.5 ? 0 : o; }
  /** alfa -1: önceki satırla arada iz yok */
  private satir(i: number, x: number, z: number, uz: number, alfa: number) {
    const v = this.veri, o = i * SUT * 4, cx = Math.cos(this.yon), cz = Math.sin(this.yon), p = this.p, q = uz - this.inisUz, e = 0.45;
    v[o] = x; v[o + 1] = z; v[o + 2] = cx; v[o + 3] = cz; v[o + 4] = uz; v[o + 5] = this.yari; v[o + 6] = this.kay; v[o + 7] = this.egik;
    v[o + 8] = alfa; v[o + 9] = U.saat.value; v[o + 10] = this.fren; v[o + 11] = this.inisG * Math.exp(-(((q - 0.55) / 0.5) ** 2)); v[o + 12] = p[4]; v[o + 13] = p[5]; v[o + 14] = p[3]; v[o + 15] = p[6];
    v[o + 16] = p[0]; v[o + 17] = p[1]; v[o + 18] = p[2]; v[o + 19] = p[7]; v[o + 20] = p[8]; v[o + 21] = p[9]; v[o + 22] = p[10]; v[o + 23] = p[11];
    for (let k = 0; k < KOL; k++) {
      const w = k * YA - YARI_EN, X = x + cx * w, Z = z + cz * w, c = o + 24 + k * 4;
      v[c] = agKotu(X, Z); v[c + 3] = this.yuk; v[c + 1] = (yukseklik(X + cx * e, Z + cz * e) - yukseklik(X - cx * e, Z - cz * e)) / (2 * e); v[c + 2] = (yukseklik(X + cz * e, Z - cx * e) - yukseklik(X - cz * e, Z + cx * e)) / (2 * e);
    }
  }
  private ileri() { this.bas = (this.bas + 1) % N; }
  kopar() { this.acik = false; this.inisG = 0; this.fren = 0; this.eski.x = 1e9; }
  /** Uzun oturumda boyuna metre büyüyüp duyarlılığı düşürmesin */
  private sar() { if (this.uz < 4096) return; const k = Math.floor((this.uz - 400) / 64) * 64; for (let i = 0; i < N; i++) this.veri[(i * SUT + 1) * 4] -= k; this.uz -= k; this.inisUz -= k; }
  private baslat(d: KizakDurum, geri: number) {
    this.sar(); this.uz += 3; const fx = Math.sin(this.yon), fz = -Math.cos(this.yon); this.lx = d.x - fx * geri; this.lz = d.z - fz * geri; this.acik = true; this.ileri(); this.satir(this.bas, this.lx, this.lz, this.uz, -1);
  }
  /** Başlamadan duran kızağın arkasına onu oraya getiren kısa iz serilir: başlangıç çizgisi boş kalmaz, atölyede stil görünür */
  private seril(d: KizakDurum) {
    const n = 44, X = new Float64Array(n + 1), Z = new Float64Array(n + 1); let h = d.burun; X[0] = d.x; Z[0] = d.z;
    for (let i = 1; i <= n; i++) { h += 0.032 * Math.sin(i * 0.17); X[i] = X[i - 1] - Math.sin(h) * ARA; Z[i] = Z[i - 1] + Math.cos(h) * ARA; }
    this.sar(); this.uz += 3; this.acik = true; for (let j = 0; j < 12; j++) this.p[j] = YZ[d.yuzey][j]; this.kay = this.fren = this.yuk = 0; this.yari = 0.235;
    for (let i = n; i > 0; i--) { this.yon = Math.atan2(X[i - 1] - X[i], Z[i] - Z[i - 1]); this.ileri(); this.uz += ARA; this.satir(this.bas, X[i], Z[i], this.uz, i === n ? -1 : 1); } this.lx = X[1]; this.lz = Z[1];
  }
  guncelle(d: KizakDurum) {
    if (!d.basladi && !this.acik && !d.havada) this.seril(d);
    const e = this.eski, yol = Math.hypot(d.x - e.x, d.z - e.z), dt = d.t - e.t;
    if (d.havada || d.kaza) { if (this.acik) { this.acik = false; this.bitir(); } this.vy = d.vy; e.x = d.x; e.z = d.z; e.t = d.t; e.hiz = d.hiz; return; }
    if (this.acik && yol < 1e-4 && e.burun === d.burun) return;
    // Yüzey, kayma ve fren yolla yumuşar
    const y = YZ[d.yuzey], a = this.acik ? 1 - Math.exp(-yol / 0.45) : 1; for (let j = 0; j < y.length; j++) this.p[j] += (y[j] - this.p[j]) * a;
    let f = d.burun - d.hareketYonu; f = Math.atan2(Math.sin(f), Math.cos(f)); const sf = Math.sin(f), ks = kis(Math.abs(sf) * 2.1, 0, 1) * (Math.sign(f) || 1), b = this.acik ? 1 - Math.exp(-yol / 0.22) : 1;
    this.kay += (-ks - this.kay) * b; this.yari += (0.235 * Math.abs(Math.cos(f)) + 0.52 * Math.abs(sf) - this.yari) * b; this.egik += (kis(Math.cos(f) / (sf || 1e-3), -2.4, 2.4) - this.egik) * b;
    this.yuk += (kis(d.yanalIvme / 9, -0.8, 0.8) - this.yuk) * b; // virajda dış demir derine basar
    if (dt > 0 && dt < 0.2 && this.acik) { // fren durumda yazmaz; eğimin vereceği ivmeden eksik kalan yavaşlama frendir
      const s = Math.sin(d.hareketYonu), c = -Math.cos(d.hareketYonu), eg = Math.atan((yukseklik(d.x - s * 0.9, d.z - c * 0.9) - yukseklik(d.x + s * 0.9, d.z + c * 0.9)) / 1.8), bek = G * (Math.sin(eg) - MU[d.yuzey]) - 0.0037 * d.hiz * d.hiz - 0.05 * Math.abs(d.yanalIvme);
      this.fren += ((d.kayma > 0.1 || d.hiz < 1.5 ? 0 : kis((bek - (d.hiz - e.hiz) / dt - 1.1) / 1.3, 0, 1)) - this.fren) * (1 - Math.exp(-dt / 0.12));
    }
    let dy = d.hareketYonu - this.yon; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); const enc = 0.05 + yol * 0.7; this.yon = this.acik ? this.yon + kis(dy, -enc, enc) : d.hareketYonu;
    if (!this.acik) {
      const inis = d.havaSuresi > 0.12 && e.x < 1e8 && e.t < d.t; this.baslat(d, inis ? 0.6 : 0.35);
      if (inis) { this.inisUz = this.uz; this.inisG = kis(0.35 + d.havaSuresi * 0.7 + Math.max(0, -this.vy - 2) * 0.07, 0.4, 1.15); }
    }
    let dx = d.x - this.lx, dz = d.z - this.lz, L = Math.hypot(dx, dz);
    if (L > 40) { this.lx = d.x - dx * 40 / L; this.lz = d.z - dz * 40 / L; dx = d.x - this.lx; dz = d.z - this.lz; L = 40; }
    while (L > ARA) { const o = ARA / L; this.lx += dx * o; this.lz += dz * o; this.uz += ARA; this.ileri(); this.satir(this.bas, this.lx, this.lz, this.uz, 1); dx = d.x - this.lx; dz = d.z - this.lz; L = Math.hypot(dx, dz); }
    // Canlı uç: kızağın ortası ve demirlerin burnu her karede yeniden yazılır
    const s = Math.sin(this.yon), c = -Math.cos(this.yon), o1 = (this.bas + 1) % N, o2 = (this.bas + 2) % N; this.satir(o1, d.x, d.z, this.uz + L, 1); this.satir(o2, d.x + s * 0.45, d.z + c * 0.45, this.uz + L + 0.45, 1);
    this.mz.bas.value = o2; this.mz.son.value = this.uz + L; this.doku.needsUpdate = true;
    e.x = d.x; e.z = d.z; e.t = d.t; e.hiz = d.hiz; e.burun = d.burun;
  }
  /** Havalanınca açık uç kapanır; canlı satırlar tamponda kalıcı olur */
  private bitir() { this.ileri(); this.ileri(); this.uz = this.veri[(this.bas * SUT + 1) * 4]; this.veri[(this.bas * SUT + 2) * 4] = 0; this.mz.bas.value = this.bas; this.doku.needsUpdate = true; }
}
