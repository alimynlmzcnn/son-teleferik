import * as THREE from 'three/webgpu';
import { HUCRE, PARCA, parcaKoy, PN } from '../track/arazi';
import { BOLUMLER, izdusum, yolda } from '../track/parkur';
import { karMalzemesi } from './kar';
import IsParcacigi from './arazi.worker?worker';

const KARO = 64, BUYUK = 256, ADIM = [0.5, 1, 2, 4, 8, 16];
/** Bölüm başlarının yeri: R ile oraya dönülünce arazi ilk karede tam olmalı */
const BASLAR = BOLUMLER.map((b) => yolda(b.s0));
interface Karo { /** Bellekte tutulan düzeyler (bit) */ tut: number; boy: number; i: number; j: number; yolUzak: number; ag: (THREE.Mesh | undefined)[]; istenen: number; bekleyen: number; gorunen: number }
/** Kamera çevresinde uzaklığa göre ayrıntısı değişen arazi. Üretim iş parçacıklarında yapılır. */
export class AraziCizim {
  grup = new THREE.Group();
  malzeme = karMalzemesi();
  gorus = 1500; olcek = 1;
  private karolar = new Map<string, Karo>();
  private dizin = new Map<number, THREE.BufferAttribute>();
  private is: { w: Worker; dolu: number }[] = [];
  private kuyruk: { k: Karo; a: number; onc: number }[] = [];
  private kirli = false; private bekle = 0; private no = 0; private sonX = 1e9; private sonZ = 1e9;
  constructor() {
    this.grup.name = 'arazi';
    for (const b of [KARO, BUYUK]) for (const ad of ADIM) { const n = b / ad + 1; if (n < 140 && !this.dizin.has(n)) this.dizin.set(n, this.dizinYap(n)); }
    for (let i = 0; i < Math.min(5, Math.max(2, (navigator.hardwareConcurrency || 4) - 3)); i++) { const o = { w: new IsParcacigi(), dolu: 0 }; o.w.onmessage = (e) => { o.dolu--; this.geldi(e.data); this.dagit(); }; this.is.push(o); }
  }
  private dizinYap(n: number) {
    const q: number[] = [];
    for (let b = 0; b < n - 1; b++) for (let a = 0; a < n - 1; a++) { const k = b * n + a; if ((a + b) & 1) q.push(k, k + n, k + 1, k + 1, k + n, k + n + 1); else q.push(k, k + n, k + n + 1, k, k + n + 1, k + 1); }
    const etek = (ic: (a: number) => number, bas: number, ters: boolean) => { for (let a = 0; a < n - 1; a++) { const x = ic(a), y = ic(a + 1), X = bas + a, Y = bas + a + 1; if (ters) q.push(x, X, y, y, X, Y); else q.push(x, y, X, y, Y, X); } };
    const t = n * n; etek((a) => a, t, false); etek((a) => (n - 1) * n + a, t + n, true); etek((a) => a * n, t + 2 * n, true); etek((a) => a * n + n - 1, t + 3 * n, false);
    return new THREE.BufferAttribute(n * n + 4 * n > 65535 ? new Uint32Array(q) : new Uint16Array(q), 1);
  }
  private uzak(k: { i: number; j: number; boy: number }, x: number, z: number) {
    const b = k.boy, dx = Math.max(0, Math.abs(x - (k.i + 0.5) * b) - b / 2), dz = Math.max(0, Math.abs(z - (k.j + 0.5) * b) - b / 2);
    return Math.hypot(dx, dz) / this.olcek;
  }
  private duzey(k: Karo, d: number) {
    if (k.boy === BUYUK) return d < 900 ? 4 : 5;
    let l = d < 70 ? 0 : d < 170 ? 1 : d < 340 ? 2 : 3;
    const y = k.yolUzak; if (y > 14) l = Math.max(l, 1); if (y > 45) l = Math.max(l, 2); if (y > 200) l = Math.max(l, 3);
    return l;
  }
  private iste(boy: number, i: number, j: number, d: number): Karo {
    const ad = boy + ',' + i + ',' + j; let k = this.karolar.get(ad);
    if (!k) { const p = izdusum((i + 0.5) * boy, (j + 0.5) * boy); k = { tut: 0, boy, i, j, yolUzak: p.uzaklik - yolda(p.s).en / 2 - boy * 0.7, ag: [], istenen: 5, bekleyen: 0, gorunen: -1 }; this.karolar.set(ad, k); }
    const l = this.duzey(k, d); k.istenen = l; this.gor.add(ad);
    if (!k.ag[l] && !(k.bekleyen & (1 << l))) this.kuyruk.push({ k, a: l, onc: d });
    return k;
  }
  private gor = new Set<string>();
  /** Her karede çağrılır; yalnız kamera 8 m ilerleyince karoları yeniden değerlendirir */
  guncelle(x: number, z: number, zorla = false) {
    // Yüklenirken her gelen parça için değil, altı karede bir (ve kuyruk bitince) yeniden değerlendirilir
    const gelen = this.kirli && (++this.bekle >= 6 || this.hazir);
    if (!zorla && !gelen && Math.hypot(x - this.sonX, z - this.sonZ) < 8) { this.dagit(); return; }
    this.kirli = false; this.bekle = 0;
    this.sonX = x; this.sonZ = z; this.kuyruk.length = 0; this.gor.clear();
    const r = Math.ceil(this.gorus / BUYUK), ci = Math.floor(x / BUYUK), cj = Math.floor(z / BUYUK), o = { i: 0, j: 0, boy: BUYUK };
    for (let j = cj - r; j <= cj + r; j++) for (let i = ci - r; i <= ci + r; i++) {
      if ((i - ci) ** 2 + (j - cj) ** 2 > r * r) continue;
      o.i = i; o.j = j; const d = this.uzak(o, x, z);
      let kucukHazir = d < 330, buyuk = this.karolar.get(BUYUK + ',' + i + ',' + j);
      if (d < 380) { // yaklaşırken küçükler önden hazırlanır
        const ks: Karo[] = [];
        for (let b = 0; b < 4; b++) for (let a = 0; a < 4; a++) { const k = this.iste(KARO, i * 4 + a, j * 4 + b, this.uzak({ i: i * 4 + a, j: j * 4 + b, boy: KARO }, x, z)); if (!k.ag.some(Boolean)) kucukHazir = false; ks.push(k); }
        for (const k of ks) this.goster(k, kucukHazir);
      }
      if (!kucukHazir) { if (d >= 330 || !buyuk) buyuk = this.iste(BUYUK, i, j, d + 60); else this.gor.add(BUYUK + ',' + i + ',' + j); }
      if (buyuk) this.goster(buyuk, !kucukHazir);
    }
    // Kamera bölüm başındayken (yaklaşık 6 m geride durur) görünen karolar işaretlenir
    if (BASLAR.some((p) => Math.hypot(x - p.x, z - p.z) < 14)) for (const ad of this.gor) { const k = this.karolar.get(ad)!; k.tut |= 1 << k.istenen; }
    for (const [ad, k] of this.karolar) if (!this.gor.has(ad)) {
      k.ag.forEach((m, a) => { if (!m) return; if (k.tut & (1 << a)) m.visible = false; else this.birak(k, a); });
      k.gorunen = -1; if (!k.tut) this.karolar.delete(ad);
    }
    this.kuyruk.sort((a, b) => b.onc - a.onc); this.dagit();
  }
  private dagit() {
    for (const o of this.is) while (o.dolu < 2 && this.kuyruk.length) { const q = this.kuyruk.pop()!; q.k.bekleyen |= 1 << q.a; o.dolu++; o.w.postMessage({ no: this.no++, i: q.k.i, j: q.k.j, adim: ADIM[q.a], boy: q.k.boy }); }
  }
  get hazir() { return this.kuyruk.length === 0 && this.is.every((o) => o.dolu === 0); }
  get kalan() { return this.kuyruk.length + this.is.reduce((t, o) => t + o.dolu, 0); }
  private goster(k: Karo, acik: boolean) {
    let en = -1, f = 99; if (acik) for (let a = 0; a < ADIM.length; a++) if (k.ag[a] && Math.abs(a - k.istenen) < f) { f = Math.abs(a - k.istenen); en = a; }
    k.ag.forEach((m, a) => { if (m) m.visible = a === en; }); k.gorunen = en; if (en === k.istenen) this.temizle(k);
  }
  /** İstenen düzeyden iki basamaktan uzak ağları bırak */
  private temizle(k: Karo) { k.ag.forEach((m, a) => { if (m && a !== k.gorunen && !(k.tut & (1 << a)) && Math.abs(a - k.istenen) > 1) this.birak(k, a); }); }
  private birak(k: Karo, a: number) { const m = k.ag[a]!; this.grup.remove(m); m.geometry.dispose(); k.ag[a] = undefined; }
  private geldi(v: any) {
    const B = v.boy; if (v.adim === HUCRE && B === KARO) { // fizik ızgarası aynı değerleri kullanır
      const n = KARO / HUCRE + 1; for (let b = 0; b < 2; b++) for (let a = 0; a < 2; a++) { const p = new Float32Array(PN * PN); for (let y = 0; y < PN; y++) p.set(v.yuk.subarray((b * (PN - 1) + y) * n + a * (PN - 1), (b * (PN - 1) + y) * n + a * (PN - 1) + PN), y * PN); parcaKoy(v.i * (KARO / PARCA) + a, v.j * (KARO / PARCA) + b, p); }
    }
    const k = this.karolar.get(B + ',' + v.i + ',' + v.j); if (!k) return;
    const a = ADIM.indexOf(v.adim); k.bekleyen &= ~(1 << a); if (k.ag[a]) return;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(v.poz, 3)); g.setAttribute('normal', new THREE.BufferAttribute(v.nor, 3)); g.setAttribute('yuzey1', new THREE.BufferAttribute(v.y1, 4)); g.setAttribute('yuzey2', new THREE.BufferAttribute(v.y2, 4)); g.setIndex(this.dizin.get(B / v.adim + 1)!);
    const ort = (v.enAz + v.enCok) / 2; g.boundingSphere = new THREE.Sphere(new THREE.Vector3(B / 2, ort, B / 2), Math.hypot(B * 0.72, (v.enCok - v.enAz) / 2 + 4));
    const m = new THREE.Mesh(g, this.malzeme); m.position.set(v.i * B, 0, v.j * B); m.receiveShadow = true; m.castShadow = false; m.matrixAutoUpdate = false; m.updateMatrix();
    m.visible = false; k.ag[a] = m; this.grup.add(m); this.kirli = true;
  }
}
