import * as THREE from 'three/webgpu';
import type { Ani } from '../contracts/ek';
import type { KizakDurum } from '../contracts/types';
import { yolda } from '../track/parkur';
import { dokuYap } from '../render/dokular';
import { yukseklik } from '../track/arazi';
import { rng } from '../core/rng';

const EN = 0.6, BOY = 0.4, SURE = 1.7, TOZ = 14;
const kisit = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v), yumusa = (v: number) => { v = kisit(v); return v * v * (3 - 2 * v); };

/** Zarf atlası: sol yarı eskimiş zarf yüzü, sağ yarı yazılı mektup kâğıdı, mühür bölgesi düz beyaz (rengi köşeden gelir). */
function kagitDoku(): THREE.CanvasTexture {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 384; const g = c.getContext('2d')!, r = rng(1961);
  const zemin = (x0: number, renk: string) => {
    g.save(); g.beginPath(); g.rect(x0, 0, 512, 342); g.clip(); g.fillStyle = renk; g.fillRect(x0, 0, 512, 342);
    for (let i = 0; i < 70; i++) { const x = x0 + r() * 512, y = r() * 342, q = 8 + r() * 60, l = g.createRadialGradient(x, y, 0, x, y, q); l.addColorStop(0, `rgba(140,92,40,${0.05 + r() * 0.1})`); l.addColorStop(1, 'rgba(140,92,40,0)'); g.fillStyle = l; g.fillRect(x - q, y - q, q * 2, q * 2); }
    g.strokeStyle = 'rgba(105,66,30,.55)'; g.lineWidth = 16; g.strokeRect(x0, 0, 512, 342); g.restore();
  };
  zemin(0, '#d9bd88'); zemin(512, '#efe0b8');
  g.strokeStyle = 'rgba(95,62,32,.6)'; g.lineWidth = 4; g.beginPath(); g.moveTo(6, 336); g.lineTo(206, 170); g.moveTo(506, 336); g.lineTo(306, 170); g.stroke();
  g.strokeStyle = 'rgba(50,38,30,.75)'; g.lineWidth = 5; for (const [y, u] of [[240, 190], [270, 150], [300, 110]]) { g.beginPath(); for (let x = 0; x < u; x += 8) g.lineTo(256 - u / 2 + x, y + Math.sin(x * 0.23) * 3 + r() * 5); g.stroke(); }
  g.fillStyle = '#8c3b2e'; g.fillRect(420, 236, 62, 76); g.fillStyle = '#e9d6a8'; g.fillRect(427, 243, 48, 62); g.fillStyle = '#3d5a66'; g.beginPath(); g.moveTo(429, 298); g.lineTo(450, 256); g.lineTo(473, 298); g.fill();
  g.lineWidth = 3; for (let y = 60; y < 310; y += 34) { g.beginPath(); for (let x = 560; x < 970 - r() * 120; x += 9) g.lineTo(x, y + r() * 9); g.stroke(); }
  g.fillStyle = '#fff'; g.fillRect(0, 344, 1024, 40);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

/** Köşeleri karede yerinde yazılan küçük dörtgen/üçgen yığını */
class Yama {
  geo = new THREE.BufferGeometry(); p: THREE.BufferAttribute; c: THREE.BufferAttribute;
  constructor(uv: number[], renk: number[], dizin: number[]) {
    const n = uv.length / 2;
    this.p = new THREE.BufferAttribute(new Float32Array(n * 3), 3); this.c = new THREE.BufferAttribute(new Float32Array(renk), renk.length / n);
    this.p.setUsage(THREE.DynamicDrawUsage); this.c.setUsage(THREE.DynamicDrawUsage);
    this.geo.setAttribute('position', this.p); this.geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); this.geo.setAttribute('color', this.c);
    this.geo.setAttribute('normal', new THREE.Float32BufferAttribute(Array.from({ length: n }, () => [0, 0.35, 0.94]).flat(), 3)); this.geo.setIndex(dizin);
  }
}

// Kâğıt: 0-3 gövde, 4-6 kapak, 7-19 mühür (merkez + 12), 20-28 mektup (3×3)
const MUHUR = 7, MEKTUP = 20;
function kagitYama(): Yama {
  const uv: number[] = [], renk: number[] = [], I: number[] = [];
  const ko = (u: number, v: number, r: number, g: number, b: number) => { uv.push(u, v); renk.push(r, g, b); };
  const V = (y: number) => 1 - y / 384; // atlasta piksel satırı
  ko(0, V(342), 1, 1, 1); ko(0.5, V(342), 1, 1, 1); ko(0.5, V(0), 1, 1, 1); ko(0, V(0), 1, 1, 1); I.push(0, 1, 2, 0, 2, 3);
  ko(0.01, V(8), 0.86, 0.8, 0.72); ko(0.49, V(8), 0.86, 0.8, 0.72); ko(0.25, V(190), 0.95, 0.9, 0.82); I.push(4, 6, 5);
  const kizil = new THREE.Color(0x9e1418), acik = new THREE.Color(0xd8352c);
  ko(0.5, V(364), acik.r, acik.g, acik.b);
  for (let i = 0; i < 12; i++) ko(0.5, V(364), kizil.r, kizil.g, kizil.b);
  for (let i = 0; i < 12; i++) I.push(MUHUR, MUHUR + 1 + i, MUHUR + 1 + ((i + 1) % 12));
  for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) ko(0.5 + i * 0.25, V(342 - j * 171), 1, 1, 1);
  for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) { const a = MEKTUP + j * 3 + i; I.push(a, a + 1, a + 4, a, a + 4, a + 3); }
  return new Yama(uv, renk, I);
}

// Işık: 0 hale, 1 kar üstündeki sıcak leke, 2-3 çapraz huzme, sonrası kor tanecikleri
const DORT = 4 + TOZ;
function isikYama(): Yama {
  const uv: number[] = [], renk: number[] = [], I: number[] = [];
  for (let q = 0; q < DORT; q++) {
    const [r, g, b, a] = q === 0 ? [1, 0.46, 0.07, 0.6] : q === 1 ? [1, 0.42, 0.05, 0.75] : q < 4 ? [1, 0.5, 0.06, 0.8] : [1, 0.72, 0.25, 1];
    const huzme = q === 2 || q === 3;
    for (let k = 0; k < 4; k++) { uv.push(k === 1 || k === 2 ? 1 : 0, huzme ? 0.5 : k > 1 ? 1 : 0); renk.push(r, g, b, huzme && k > 1 ? 0 : a); }
    const i = q * 4; I.push(i, i + 1, i + 2, i, i + 2, i + 3);
  }
  return new Yama(uv, renk, I);
}
/** Dörtgeni merkez ve iki yarım eksenle yazar */
function dortgen(p: THREE.BufferAttribute, q: number, x: number, y: number, z: number, ax: number, ay: number, az: number, bx: number, by: number, bz: number) {
  const i = q * 4;
  p.setXYZ(i, x - ax - bx, y - ay - by, z - az - bz); p.setXYZ(i + 1, x + ax - bx, y + ay - by, z + az - bz);
  p.setXYZ(i + 2, x + ax + bx, y + ay + by, z + az + bz); p.setXYZ(i + 3, x - ax + bx, y - ay + by, z - az + bz);
}

/** Dedenin zarfları: aynı anda yalnız en yakını görünür, bu yüzden toplam iki çizim. */
export class AniGorsel {
  grup = new THREE.Group();
  private anilar: readonly Ani[] = []; private yonler: number[] = []; private bulunan: ReadonlySet<number> = new Set();
  private yer: Ani | null = null; private uzak = 1; private taban = new Float32Array(4);
  private gorulen = new Set<number>(); private acilan: Ani | null = null; private t = 0; private isinma = 3;
  private kagit = kagitYama(); private isik = isikYama(); private zarf: THREE.Mesh; private hale: THREE.Mesh;
  constructor() {
    const harita = kagitDoku();
    // Işıksız: güneş çoğu yerde zarfın arkasında kalıyor, ışıklı malzemede kâğıt da mühür de çamura dönüyor
    const km = new THREE.MeshBasicNodeMaterial({ map: harita, vertexColors: true, side: THREE.DoubleSide });
    const nokta = dokuYap(64, (u, v, o) => { const d = Math.hypot(u - 0.5, v - 0.5) * 2; o[0] = o[1] = o[2] = 1; o[3] = Math.max(0, 1 - d) ** 1.6; });
    nokta.wrapS = nokta.wrapT = THREE.ClampToEdgeWrapping;
    const im = new THREE.MeshBasicNodeMaterial({ map: nokta, vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true });
    this.zarf = new THREE.Mesh(this.kagit.geo, km); this.hale = new THREE.Mesh(this.isik.geo, im); this.hale.renderOrder = 2;
    for (const m of [this.hale, this.zarf]) { m.frustumCulled = false; this.grup.add(m); }
    this.bicimle(0, 0);
  }
  bagla(anilar: readonly Ani[], bulunan: ReadonlySet<number>) { this.anilar = anilar; this.bulunan = bulunan; this.yonler = anilar.map((a) => yolda(a.s).yon); this.sifirla(); }
  sifirla() { this.acilan = null; this.t = 0; this.gorulen.clear(); for (const a of this.anilar) if (this.bulunan.has(a.id)) this.gorulen.add(a.id); }
  guncelle(d: KizakDurum, dt: number, zaman: number) {
    let hedef: Ani | null = null, yon = 0;
    for (let i = 0; i < this.anilar.length; i++) {
      const a = this.anilar[i];
      if (this.bulunan.has(a.id)) { if (!this.gorulen.has(a.id)) { this.gorulen.add(a.id); this.acilan = a; this.t = 0; } continue; }
      const f = a.s - d.s; if (f > -15 && f < 220 && (!hedef || a.s < hedef.s)) { hedef = a; yon = this.yonler[i]; }
    }
    if (this.acilan) { this.t += dt; if (this.t >= SURE) this.acilan = null; }
    const a = this.acilan ?? hedef;
    if (this.isinma > 0) this.isinma--;
    this.zarf.visible = this.hale.visible = !!a || this.isinma > 0;
    if (!a) { this.grup.scale.setScalar(0); return; }
    this.grup.scale.setScalar(1);
    if (a !== this.yer) this.tabanOku(a);
    this.uzak = Math.max(1, Math.min(3.2, (a.s - d.s) / 12)); // uzakta huzme kalınlaşır, yoksa 40 m'de seçilmez
    if (this.acilan) {
      // Sürücü zarfı saniyenin onda birinde geçer; açılış görülsün diye zarf kızağın önünde yukarı taşınır.
      const k = yumusa(this.t / 0.3), h = d.hareketYonu;
      this.grup.position.set(a.x + (d.x + Math.sin(h) * 2.6 - a.x) * k, a.y + (d.y + 1.7 - a.y) * k + this.t * 0.35, a.z + (d.z - Math.cos(h) * 2.6 - a.z) * k);
      this.grup.rotation.y = -h;
    } else { this.grup.position.set(a.x, a.y, a.z); this.grup.rotation.y = -yon; }
    this.bicimle(this.acilan ? this.t : 0, zaman);
  }
  /** Sıcak lekenin köşeleri karın eğimine oturur; düz disk yamaçta keskin kenarla kesiliyor */
  private tabanOku(a: Ani) {
    this.yer = a; const h = yolda(a.s).yon, c = Math.cos(h), s = Math.sin(h);
    for (let k = 0; k < 4; k++) { const x = k === 1 || k === 2 ? 1.3 : -1.3, z = k > 1 ? -1.3 : 1.3; this.taban[k] = yukseklik(a.x + x * c - z * s, a.z + x * s + z * c) - a.y + 0.07; }
  }
  private bicimle(t: number, zaman: number) {
    const acik = t > 0, p = this.kagit.p;
    const sal = acik ? Math.sin(t * 5) * 0.12 : Math.sin(zaman * 1.3) * 0.55, yuzen = acik ? 0 : Math.sin(zaman * 2.1) * 0.05;
    const cs = Math.cos(sal), sn = Math.sin(sal), egik = acik ? 0 : Math.sin(zaman * 0.9) * 0.07 - 0.08;
    const boy = 1 - yumusa((t - 0.75) / 0.5), ce = Math.cos(egik), se = Math.sin(egik);
    // Zarf düzlemindeki (x, y, derinlik) noktasını salınım ve eğimle yerine koyar
    const yaz = (i: number, x: number, y: number, z: number, olcek = boy) => {
      const ex = (x * ce - y * se) * olcek, ey = (x * se + y * ce) * olcek; z *= olcek;
      p.setXYZ(i, ex * cs + z * sn, ey + yuzen, -ex * sn + z * cs);
    };
    yaz(0, -EN, -BOY, 0); yaz(1, EN, -BOY, 0); yaz(2, EN, BOY, 0); yaz(3, -EN, BOY, 0);
    const kapak = yumusa(t / 0.22) * Math.PI * 0.9, uc = BOY * 1.12;
    yaz(4, -EN, BOY, 0.008); yaz(5, EN, BOY, 0.008); yaz(6, 0, BOY - Math.cos(kapak) * uc, 0.014 + Math.sin(kapak) * uc * 0.6);
    // Mühür kapaktan kopup savrulur
    const mx = t * 1.5, my = BOY - uc + 0.04 + t * 1.6 - t * t * 3.4, mr = 0.115 * (1 - yumusa((t - 0.5) / 0.4)), md = t * 9, mb = acik ? 1 : boy;
    yaz(MUHUR, mx, my, 0.055 + t, mb);
    for (let i = 0; i < 12; i++) { const a = md + i * Math.PI / 6, q = mr * (i % 3 === 0 ? 1.16 : i % 2 ? 0.94 : 1.04); yaz(MUHUR + 1 + i, mx + Math.cos(a) * q, my + Math.sin(a) * q, 0.035 + t, mb); }
    // Mektup: önce zarftan yükselir, sonra açılıp dalgalanarak uçar
    const cik = yumusa((t - 0.12) / 0.35), ucus = kisit((t - 0.55) / (SURE - 0.55)), mb2 = acik ? (0.85 + cik * 0.45) * (1 - yumusa((t - 1.3) / 0.4)) : 0;
    const don = Math.sin(ucus * 7) * 0.5 * ucus, cd = Math.cos(don), sd = Math.sin(don);
    for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) {
      const x = (i - 1) * EN * 0.82, y = (j - 1) * BOY * 0.95 * (0.35 + cik * 0.65);
      const dalga = Math.sin(t * 13 + i * 1.7 + j) * 0.1 * ucus + Math.abs(j - 1) * (1 - cik) * 0.1;
      yaz(MEKTUP + j * 3 + i, x * cd - y * sd + ucus * ucus * 1.4, x * sd + y * cd + cik * 0.62 + ucus * 0.9, 0.03 + cik * 0.1 + dalga, mb2);
    }
    p.needsUpdate = true;
    this.isikla(t, zaman, yuzen);
  }
  private isikla(t: number, zaman: number, yuzen: number) {
    const p = this.isik.p, acik = t > 0, sonme = 1 - yumusa((t - 0.5) / 0.9), nabiz = 1 + Math.sin(zaman * 3.2) * 0.09;
    const r = nabiz * (acik ? 1 + t * 1.6 : Math.sqrt(this.uzak)) * sonme;
    dortgen(p, 0, 0, yuzen, -0.12, 1.05 * r, 0, 0, 0, 0.95 * r, 0);
    // Leke ve huzme yalnız yerdeyken: açılışta zarf havaya taşınır
    const yer = acik ? 0 : 1, taban = -0.66, u = this.uzak;
    dortgen(p, 1, 0, taban, 0, 1.3 * yer, 0, 0, 0, 0, -1.3 * yer);
    for (let k = 0; k < 4; k++) p.setY(4 + k, this.taban[k]);
    for (let q = 0; q < 2; q++) dortgen(p, 2 + q, 0, taban + 3.2 * yer, -0.05, q ? 0 : 0.34 * u * yer, 0, q ? 0.34 * u * yer : 0, 0, 3.2 * yer, 0);
    for (let i = 0; i < TOZ; i++) {
      const f = acik ? kisit(t / SURE) : (zaman * 0.33 + i * 0.618) % 1, a = i * 2.399 + zaman * 0.7, q = acik ? 0.3 + f * 2.2 : 0.35 + (i % 4) * 0.13;
      const b = (acik ? 0.085 * (1 - f) : 0.05 * Math.sin(f * Math.PI));
      dortgen(p, 4 + i, Math.cos(a) * q, acik ? Math.sin(a * 1.7) * q * 0.7 + f * 0.5 : taban + f * 1.9, Math.sin(a) * q * 0.5, b, 0, 0, 0, b * 1.3, 0);
    }
    p.needsUpdate = true;
  }
}
