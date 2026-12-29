import * as THREE from 'three/webgpu';
import type { DenizSistemi, Kare } from '../contracts/sahne';
import type { Engel, KizakDurum, Olay } from '../contracts/types';
import { madalyaBul } from '../oyun/madalya';
import { Kabin } from '../sim/kabin';
import { A } from '../render/atmosfer';
import { yukseklik } from '../track/arazi';
import { yolda, type YolNokta } from '../track/parkur';
import { Ip } from './ip';
import { isaret, Iskelet, YANLAR, YayKemik } from './iskelet';
import type { MalzemeAyar } from './malzeme';
import { Yuruyus } from './yuruyus';
import { Bakis } from './canli';
import { ayaktaPoz, can, Yayli, yum } from './pozlar';
import { Ragdoll } from './ragdoll';

type SahneAd = Parameters<DenizSistemi['sahnePozu']>[0];
const { clamp: kis, lerp: ara } = THREE.MathUtils, V = () => new THREE.Vector3();
const h = V(), k = V(), o = V(), u = V(), n = V(), w = V(), z = V(), iv = V(), hv = V(), g0 = V(), yp: YolNokta = { x: 0, y: 0, z: 0, yon: 0, egrilik: 0, en: 0 }, qi = new THREE.Quaternion(), qa = new THREE.Quaternion(), M = new THREE.Matrix4(), Mi = new THREE.Matrix4();
const TUTUN = 0.268, BAR = -0.478; // öndeki ayak çubuğunun üstü ve yeri
const aci = (d: number) => { d %= Math.PI * 2; return d > Math.PI ? d - Math.PI * 2 : d < -Math.PI ? d + Math.PI * 2 : d; };

export class Deniz implements DenizSistemi {
  /** karakterYukle bağlar */
  stil: DenizSistemi['stil'] = () => {};
  grup = new THREE.Group(); govde = new THREE.Group(); ip = new Ip(); private rag = new Ragdoll();
  private yay: Record<string, YayKemik> = {}; private sahne: SahneAd = 'surus'; private sahneT = 0;
  // Yumuşatılmış poz değişkenleri
  private yat = 0; private kap = 0; private kay = 0; private kayYan = 1; private hava = 0; private bas = 0; private basY = 0; private cok = 0; private cokV = 0; private sars = 0; private eskiHava = false; private zor = 0;
  private vOnce = V(); private ivme = V(); private ilk = true; private kar = 0; private karEk = 0; private faz = 0; private t = 0; private d: KizakDurum | null = null; private kalkis = 0; private kalkanEl: 'L' | 'R' = 'R';
  // Sürüş anları: dolma, turbo, numara yumuşatılır; anlık vuruşlar yaya dürtü verir
  private sj = 0; private tb = 0; private nm = 0; private numY = 1; private sv = 0; private sevinT = 0; private cift = false;
  private atil = new Yayli(60, 11); private egil = new Yayli(70, 11); private omuz = new Yayli(80, 12); private egY = 1; private omY = 1;
  private kabinler = (['zirve', 'orman', 'koy', 'sehir', 'tam'] as const).map((m) => ({ m, k: new Kabin(m) }));
  private uclar = [V(), V(), V(), V()]; private sark = [0.02, 0.14, 0.02]; private odakV = V(); private ponEk = V(); private etekEk = { on: V(), yan: V(), arka: V() };
  constructor(private s: Iskelet, model: THREE.Object3D, public kizak: THREE.Object3D, private ayar: MalzemeAyar) {
    this.grup.name = 'deniz'; this.govde.name = 'govde'; this.grup.rotation.order = 'YXZ'; this.govde.add(model); this.grup.add(this.govde, kizak, this.ip.ag); kizak.rotation.order = 'YXZ';
    const Y = (ad: string, uc: [number, number, number], sert: number, son: number, enc: number, r: number) => (this.yay[ad] = new YayKemik(s, ad, uc, sert, son, enc, r));
    Y('ponpon', [0, 0.05, 0.004], 420, 8, 0.024, 1.1); Y('canta', [0, -0.17, 0.065], 300, 10, 0.022, 0); Y('cantaAlt', [0, -0.15, 0.01], 260, 9, 0.022, 0.3);
    for (const t of YANLAR) { Y('etekOn' + t, [0, -0.12, -0.02], 210, 9, 0.03, 0.55); Y('etekYan' + t, [0, -0.12, 0], 210, 9, 0.03, 0.7); Y('etekArka' + t, [0, -0.12, 0.01], 190, 8, 0.035, 0.9); }
    this.sifirla();
  }
  sahnePozu(ad: SahneAd, t: number) {
    if (this.rag.acik) this.sifirla(); if (ad !== this.sahne) { this.s.gecis(ad === 'surus' && this.sahne !== 'kizakTut' ? 0 : 0.45); this.sahne = ad; if (ad === 'surus') { this.kizak.position.set(0, 0, 0); this.kizak.rotation.set(0, 0, 0); } } this.sahneT = t;
    if (ad !== 'surus') { this.sahneCiz(0); this.ikincil(0); this.s.uygula(0); this.ipCiz(0); }
  }
  kazaBasla(d: KizakDurum, engeller: readonly Engel[] = []) {
    this.yerlestir(d); this.kizak.position.set(0, 0, 0); this.kizak.rotation.set(0, 0, 0); this.grup.updateMatrixWorld(true); this.rag.basla(this.s, this.grup.matrixWorld, this.kizak, d, engeller); this.kalkis = 0; this.karEk = Math.min(1, this.karEk + 0.35); this.odakV.copy(this.rag.konum('kalca'));
  }
  sifirla() {
    this.rag.bitir(); this.sahne = 'surus'; this.yat = this.kap = this.kay = this.hava = this.bas = this.basY = this.cok = this.cokV = this.sars = this.zor = this.sj = this.tb = this.nm = this.sv = this.sevinT = 0; this.atil.sifirla(); this.egil.sifirla(); this.omuz.sifirla(); this.ilk = true; this.eskiHava = false; this.ivme.set(0, 0, 0); this.kizak.position.set(0, 0, 0); this.kizak.rotation.set(0, 0, 0); for (const y in this.yay) this.yay[y].sifirla(); this.s.gecis(0);
    if (this.d) this.yerlestir(this.d); this.oturus(); this.ikincil(0); this.s.uygula(0); this.ipCiz(0);
  }
  odak(hedef: THREE.Vector3) { if (this.rag.acik) this.rag.oku('kalca', this.odakV, null); else { this.grup.updateWorldMatrix(true, false); this.odakV.copy(this.s.P[0]).applyMatrix4(this.grup.matrixWorld); } return hedef.copy(this.odakV); }

  guncelle(kr: Kare) {
    const d = (this.d = kr.d), dt = kr.dt, a = this.ayar; this.t += dt; this.faz += dt * (9 + d.hiz * 2.4); a.faz.value = this.faz;
    const hz = this.rag.acik || this.sahne !== 'surus' ? 0 : d.hiz; a.hiz.value += ((yum(5, 23, hz) * (0.65 + 0.35 * d.kapanma)) - a.hiz.value) * (1 - Math.exp(-dt * 3));
    // Kar, yarış süresince birikir; A.zaman yalnız durağan sahnelerde çok yavaş ekler
    this.karEk = Math.max(0, this.karEk - dt * 0.02); this.kar = kis(kr.bolumSaati / 150, 0, 0.8) + kis(A.zaman.value * 0.00005, 0, 0.05) + this.karEk * 0.5; a.kar.value += (kis(this.kar, 0, 1) - a.kar.value) * (1 - Math.exp(-dt * 2)); 
    if (this.rag.acik) { this.ragCiz(dt); return; }
    this.yerlestir(d);
    if (this.sahne !== 'surus') { this.kizak.rotation.set(d.egim, 0, -d.yalpa); this.ivme.multiplyScalar(Math.exp(-dt * 8)); this.sahneCiz(dt); this.ikincil(dt); this.s.uygula(dt); this.ipCiz(dt); return; }
    const e = (v: number, h_: number, hizi: number) => v + (h_ - v) * (1 - Math.exp(-dt * hizi));
    this.anlar(kr, e); this.fizikIvme(d, dt); const yv = kis(d.yatma * 0.62 + (d.yanalIvme / 7) * 0.5, -1.15, 1.15); this.yat = e(this.yat, d.havada ? this.yat * 0.4 : yv, 12); this.kap = e(this.kap, d.kapanma, 11); this.zor = e(this.zor, d.zorlanma, 8);
    if (d.kaymaYonu) { if (this.kay < 0.08) this.kayYan = d.kaymaYonu; } const kh = d.kaymaYonu && d.kaymaYonu !== this.kayYan ? 0 : d.havada ? 0 : d.kayma; this.kay = e(this.kay, kh, 15); this.hava = e(this.hava, d.havada ? yum(0.04, 0.3, d.havaSuresi) : 0, d.havada ? 9 : 14);
    // İniş çökmesi: sönümlü yay
    if (this.eskiHava && !d.havada) { let vur = 4; for (const ol of kr.olaylar) if (ol.tur === 'inis') vur = ol.deger; this.cokV += kis(vur * 1.25, 2, 11) + this.nm * 4; } this.eskiHava = d.havada;
    for (const ol of kr.olaylar) if (ol.tur === 'surtunme') this.sars = 1; { const m = Math.max(1, Math.ceil(dt / 0.01)), q = dt / m; for (let i = 0; i < m; i++) { this.cokV += (-150 * this.cok - 15 * this.cokV) * q; this.cok += this.cokV * q; } this.cok = kis(this.cok, -0.12, 0.5); } this.sars = Math.max(e(this.sars, 0, 5), 0);
    // Bakış: virajın çıkışı (12 m ileri), hızla biraz daha uzağa
    yolda(d.s + 12 + d.hiz * 0.15, yp); this.bas = e(this.bas, kis(aci(yp.yon - d.burun), -1.05, 1.05), 7); this.basY = e(this.basY, kis(Math.atan2(yp.y - d.y, 12 + d.hiz * 0.15) - d.egim, -0.35, 0.3), 6);
    this.oturus(); this.ikincil(dt); this.s.uygula(dt); this.ipCiz(dt); const tit = d.havada ? 0 : d.titresim * yum(1, 12, d.hiz) + this.sars; this.kizak.position.y = Math.abs(can(this.t, 61)) * 0.003 * tit; this.kizak.rotation.set(can(this.t, 53, 1) * 0.004 * tit, 0, can(this.t, 47, 2) * 0.006 * tit);
  }
  private anlar(kr: Kare, e: (v: number, h_: number, hizi: number) => number) {
    const d = kr.d, dt = kr.dt, sarj = d.kaymaYonu && !d.havada ? kis(d.sarj / 3, 0, 1) : 0, don = d.havada ? Math.abs(d.donus) : 0;
    this.sj = e(this.sj, sarj, 7); this.tb = e(this.tb, d.turbo > 0 ? 0.4 + 0.2 * d.turboGuc : 0, 9); if (this.nm < 0.05 && don > 0.1) this.numY = Math.sign(d.donus); this.nm = e(this.nm, yum(0.25, 1.2, don), 10);
    for (const ol of kr.olaylar) {
      if (ol.tur === 'turbo') this.atil.v += 8 + 3 * ol.deger;
      else if (ol.tur === 'yakinGecis') { this.egY = this.tarafi(d, ol); this.egil.v += 20 * kis(1.45 - ol.deger, 0.5, 1.3); }
      else if (ol.tur === 'kardanadam') { this.omY = this.tarafi(d, ol); this.omuz.v += 22; }
      else if (ol.tur === 'bitis') this.sevin(kr);
    }
    this.atil.adim(dt); this.egil.adim(dt); this.omuz.adim(dt); this.sevinT = Math.max(0, this.sevinT - dt); this.sv = e(this.sv, this.sevinT > 0 ? 1 : 0, 6);
  }
  private tarafi(d: KizakDurum, ol: Olay) { return (ol.x - d.x) * Math.cos(d.burun) + (ol.z - d.z) * Math.sin(d.burun) < 0 ? -1 : 1; }
  /** Kare madalya taşımaz: hangi bölümde olduğumuz teleferiğin o anki yerinden bulunur */
  private sevin(kr: Kare) {
    let en = Infinity, mod = this.kabinler[0].m;
    for (const { m, k: kb } of this.kabinler) { const p = kb.durum(kr.bolumSaati), u_ = Math.hypot(p.x - kr.kabin.x, p.y - kr.kabin.y, p.z - kr.kabin.z); if (u_ < en) { en = u_; mod = m; } }
    const md = madalyaBul(mod, kr.d.t); if (md >= 3) { this.sevinT = 3.5; this.cift = md === 4; }
  }
  private yerlestir(d: KizakDurum) { const g = this.grup, y = this.sahne === 'surus'; g.position.set(d.x, d.y, d.z); g.rotation.set(y ? d.egim : 0, -d.burun, y ? -d.yalpa : 0); g.updateMatrix(); }
  private fizikIvme(d: KizakDurum, dt: number) {
    w.set(Math.sin(d.hareketYonu) * d.hiz, d.vy, -Math.cos(d.hareketYonu) * d.hiz); if (dt > 1e-4) { if (this.ilk || w.distanceTo(this.vOnce) > 9) { this.ivme.multiplyScalar(0.5); this.ilk = false; } else { z.copy(w).sub(this.vOnce).multiplyScalar(1 / dt); if (z.length() > 32) z.setLength(32); this.ivme.lerp(z, 1 - Math.exp(-dt / 0.045)); } this.vOnce.copy(w); }
  }
  /** Kızakta sürüş pozu: bütün girdiler sürekli karışır */
  private oturus() {
    const s = this.s, d = this.d, t = this.t, K = this.kap * (1 - this.hava * 0.7) * (1 - this.kay * 0.8), yt = this.yat * (1 + this.zor * 0.18), ky = this.kay * this.kayYan, H = this.hava, C = this.cok, hiz = d ? d.hiz : 0;
    const Sj = this.sj, N = this.nm, A_ = this.atil.x * 0.8 + this.tb * 0.45, Eg = this.egil.x, Om = this.omuz.x, Sv = this.sv, yk = this.kayYan * Sj, coku = Math.max(0, C);
    const tit = (d && !d.havada ? d.titresim : 0) * yum(1, 12, hiz) + this.sars * 1.6 + this.zor * 0.25 + Sj * Sj * 0.45, n1 = can(t, 34) * tit, n2 = can(t, 41, 2) * tit, nef = can(t, 1.7 + hiz * 0.05), yan = this.bas;
    // Sağa yatma = rotZ negatif. Kaymada gövde iç tarafa derin yatar.
    const R = -(yt * 0.44 + ky * 0.44 + yk * 0.2), yanEk = this.egY * Eg * 0.22 - this.omY * Om * 0.42, rz = (o_: number) => R * o_ + yanEk * o_ + n1 * 0.012;
    // Öne eğim payları (eksi = öne) ve omuz dönüşü
    const one = -(Sj * 0.24 + A_ * 0.42 + N * 0.5 + Eg * 0.2 + Om * 0.15) + Sv * 0.2, don = this.omY * Om * 0.55;
    s.P[0].set(yt * 0.035 + ky * 0.055 + yk * 0.04 - this.egY * Eg * 0.03 + this.omY * Om * 0.05, 0.397 + n2 * 0.004 + H * 0.045 - coku * 0.07 - Sj * 0.022 - N * 0.02, ara(0.235, 0.325, K) + C * 0.03 + Sj * 0.035 - A_ * 0.055);
    // Kapalıyken gövde zaten yatık: ek eğim azalır
    const ek = one * (1 - K * 0.65);
    s.don('kalca', ara(0.30, -0.02, K) - C * 0.35 + H * 0.06 + ek * 0.25, -yan * 0.06 + don * 0.2, rz(0.26)); s.don('bel', ara(0.19, -0.40, K) - C * 0.6 + H * 0.05 + ek * 0.55, -yan * 0.10 + don * 0.45, rz(0.48)); s.don('sirt', ara(0.05, -0.78, K) - C * 0.8 + n2 * 0.01 + ek * 0.8, -yan * 0.16 + don * 0.75, rz(0.78)); s.don('gogus', ara(-0.09, -1.04, K) - C * 0.85 + nef * 0.012 + H * 0.12 + n2 * 0.014 + ek, -yan * 0.24 + don, rz(1));
    const by = -yan * 0.86, bp = this.basY * 0.7 + 0.03 - K * 0.12 - C * 0.35 + n1 * 0.012 - ek * 0.55 - Eg * 0.55 + Sv * 0.2; s.don('boyun', ara(ara(-0.05, bp, 0.5), -0.55, K * 0.8), ara(-yan * 0.24, by, 0.5), rz(0.6)); s.don('bas', bp, by, rz(0.30) + n2 * 0.01 + this.egY * Eg * 0.3);
    const kizakUst = (x: number) => x; void kizakUst;
    for (const y of YANLAR) {
      const g = isaret(y), ic = ky * g > 0 ? this.kay : 0; // bu ayak kara basıyor mu
      // Ayak: çubukta topuk-taban teması; havada çekilir
      const eg = 0.26 + H * 0.12; o.set(g * 0.12, Math.sin(eg), -Math.cos(eg)); u.set(0, Math.cos(eg), Math.sin(eg)); h.set(g * 0.122, TUTUN + 0.003, BAR).addScaledVector(u, 0.0885).addScaledVector(o, -0.045); h.y += H * 0.055 + n1 * 0.002 + N * 0.05; h.z += H * 0.13 + N * 0.07;
      k.set(g * (0.34 + K * 0.45 + Math.max(0, -R * g) * 0.7 + H * 0.12 + coku * 0.9 + N * 0.35 + Sj * 0.18) + yt * 0.25, 1, -0.25 + K * 0.2);
      if (ic > 0.001) {
        z.set(g * 0.53, 0, -0.27 + can(t, 23) * 0.006 * ic); const yy = this.yerelZemin(z.x, z.z) + 0.0885 + 0.006; z.y = yy + Math.sin(Math.min(1, ic) * Math.PI) * 0.10; const e = yum(0, 1, ic); h.lerp(z, e); o.lerp(w.set(g * 0.42, 0.20, -1), e).normalize(); u.lerp(w.set(-g * 0.1, 1, 0.2), e).normalize(); k.lerp(w.set(g * 0.75, 1, -0.45), e);
      }
      s.bacak(y, h, k, o, u, 0);
      // Eller: ipte; yatınca iç el alçalır, dış el çeker. Kaymada iç el kara uzanır, havada kollar açılır
      const iy = kis(-R * g, -1, 1); h.set(g * 0.088 + yt * 0.05, 0.615 - iy * 0.05 + n2 * 0.008 - C * 0.12, -0.085 + iy * 0.035 + n1 * 0.004); h.lerp(z.set(g * 0.105 + yt * 0.03, 0.475, -0.215), K); k.set(g * 0.75, -0.75, 0.55); k.lerp(z.set(g * 1, -0.35, 0.3), K); o.set(-g * 0.22, 0.10, -1); n.set(-g * 0.95, -0.35, 0.05); let kp = 0.97;
      // Dolarken ip göğse çekilir, atılırken dirsekler geride kalır
      h.y += Sj * 0.025; h.z += Sj * 0.055 - A_ * 0.035; k.x += g * Sj * 0.35; k.z += A_ * 0.6;
      if (ic > 0.001) { const e = yum(0.15, 1, ic); z.set(g * 0.70, 0, 0.12); z.y = this.yerelZemin(z.x, z.z) + 0.075 + can(t, 19, 1) * 0.012; h.lerp(z, e); k.lerp(w.set(g * 0.4, 0.6, 0.9), e); o.lerp(w.set(g * 0.55, -0.75, 0.25), e); n.lerp(w.set(-g * 0.2, -0.65, -0.55), e); kp = ara(kp, 0.12, e); }
      if (H > 0.001) { const e = H * (1 - N) * (y === 'R' ? 1 : 0.75), dl = can(t, 5.2, g) * 0.05; h.lerp(z.set(g * (y === 'R' ? 0.60 : 0.46), (y === 'R' ? 1.04 : 0.86) + dl, 0.06 - dl * 0.5), e); k.lerp(w.set(g * 0.3, -1, 0.4), e); o.lerp(w.set(g, 0.45, -0.25), e); n.lerp(w.set(0, -0.8, -0.5), e); if (y === 'R') kp = ara(kp, 0.12, yum(0.2, 0.7, H)); }
      const kavra = g === this.numY ? N : 0;
      if (kavra > 0.001) { h.lerp(z.set(g * 0.225, 0.345, 0.01), kavra); k.lerp(w.set(g, 0.2, 0.7), kavra); o.lerp(w.set(-g * 0.15, -1, -0.15), kavra).normalize(); n.lerp(w.set(-g, 0, 0.1), kavra).normalize(); kp = ara(kp, 0.85, kavra); }
      const yum_ = y === 'R' || this.cift ? Sv : 0;
      if (yum_ > 0.001) { const vur = Math.sin(t * 9) * 0.5 + 0.5; h.lerp(z.set(g * (0.36 - vur * 0.05), 0.98 + vur * 0.16, -0.02), yum_); k.lerp(w.set(g, -0.6, 0.2), yum_); o.lerp(w.set(g * 0.1, 1, -0.15), yum_).normalize(); n.lerp(w.set(-g * 0.3, 0, -1), yum_).normalize(); kp = ara(kp, 1, yum_); }
      s.kol(y, h, k, o, n, 1); s.parmaklar(y, kp, 0.16);
    }
    this.tutR = 1 - Math.max(yum(0.2, 0.6, H), yum(0.1, 0.5, ky > 0 ? this.kay : 0), yum(0.1, 0.5, Sv), this.numY > 0 ? yum(0.1, 0.5, N) : 0); this.tutL = 1 - Math.max(yum(0.1, 0.5, ky < 0 ? this.kay : 0), this.cift ? yum(0.1, 0.5, Sv) : 0, this.numY < 0 ? yum(0.1, 0.5, N) : 0);
  }
  private tutL = 1; private tutR = 1;
  /** Grup uzayındaki (x,z) noktasının altında kar yüzeyinin yerel yüksekliği */
  private yerelZemin(x: number, zz: number) { const g = this.grup; w.set(x, 0, zz).applyQuaternion(g.quaternion).add(g.position); const y = yukseklik(w.x, w.z); return kis((y - w.y) / Math.max(0.6, Math.cos(g.rotation.x) * Math.cos(g.rotation.z)), -0.35, 0.35); }
  private zeminF = (x: number, zz: number) => this.d ? this.yerelZemin(x, zz) : 0;
  private yol = new Yuruyus(); private bakis = new Bakis(); private hedef: THREE.Vector3 | null = null; private konusuyor = false; private hv0 = new THREE.Vector3();
  canli(h: THREE.Vector3 | null, konusuyor: boolean) { this.hedef = h ? this.hv0.copy(h) : null; this.konusuyor = konusuyor; }
  basYeri(o: THREE.Vector3) { this.grup.updateWorldMatrix(true, false); return o.copy(this.s.p('bas')).applyMatrix4(this.grup.matrixWorld); }
  private sahneCiz(dt: number) {
    const ad = this.sahne, t = this.sahneT, kz = this.kizak, G = this.grup, yol = this.yol.olc(G.position.x, G.position.z, G.rotation.y, dt, this.s.S), canli = this.bakis.guncelle(this.hedef, this.konusuyor, G, this.s.p('bas'), dt); this.tutL = this.tutR = 0;
    if (ad === 'kos') { kz.position.set(0.12, this.zeminF(0.12, 1.55), 1.55); kz.rotation.y = Math.sin(t * 5) * 0.03; this.tutR = 1; ayaktaPoz(this.s, { tur: 'kos', t, zemin: this.zeminF, ipte: true, yol }); return; }
    kz.position.set(0, 0, 0);
    if (ad === 'kizakTut') ayaktaPoz(this.s, { tur: 'kizakTut', t, x: 0, z: 0.80, zemin: this.zeminF }); else ayaktaPoz(this.s, { tur: ad === 'surus' ? 'ayakta' : ad, t, x: 0.60, z: 0.05, zemin: this.zeminF, yol, canli });
  }
  private ikincil(dt: number) {
    const s = this.s; qi.copy(this.grup.quaternion).invert(); g0.set(0, -9.81, 0); iv.copy(g0).sub(this.ivme).applyQuaternion(qi).sub(g0); const d = this.d, hz = d && this.sahne === 'surus' && !this.rag.acik ? d.hiz : 0;
    const q = hz * hz * 0.05; hv.set(can(this.t, 13) * q * 0.35, can(this.t, 17, 1) * q * 0.4 + q * 0.15, q * (0.75 + 0.45 * can(this.t, 11, 3)));
    const geri = this.sahne === 'surus' && !this.rag.acik ? Math.max(0, this.atil.x) * 0.6 + this.tb * 0.7 : 0; // turboda ponpon geride kalır
    this.yay.ponpon.guncelle(dt, iv, hv, this.ponEk.set(0, -0.012 * geri, 0.055 * geri)); this.yay.canta.guncelle(dt, iv, hv, undefined, qa.copy(s.d('gogus')).slerp(s.d('sirt'), 0.45)); this.cantaYanas(); this.yay.cantaAlt.guncelle(dt, iv, hv, undefined, qa.copy(s.d('sirt')).slerp(s.d('bel'), 0.35)); s.d('kapak').copy(s.d('bas')); s.yer('kapak');
    for (const y of YANLAR) { // kalça büküldükçe ön etek uyluğun üstüne çıkar
      const g = isaret(y); w.copy(s.p('baldir' + y)).sub(s.p('uyluk' + y)).normalize().applyQuaternion(qa.copy(s.d('kalca')).invert()); const b = yum(0.35, 1, -w.z), a = Math.max(0, w.x * g); const E = this.etekEk; E.on.set(g * 0.01, 0.055 * b, -0.055 * b); E.yan.set(g * (0.02 * b + 0.05 * a), 0.02 * b, 0); E.arka.set(0, 0, 0.012 * b);
      this.yay['etekOn' + y].guncelle(dt, iv, hv, E.on); this.yay['etekYan' + y].guncelle(dt, iv, hv, E.yan); this.yay['etekArka' + y].guncelle(dt, iv, hv, E.arka); s.yer('sac1'); s.d('sac1').copy(s.d('bas')); s.d('sac2').copy(s.d('bas'));
    }
  }
  /** Gövde bükülünce sırttaki deri içeri çöker; göğse bağlı çanta da aynı kadar sokulmazsa havada kalır */
  private cantaYanas() {
    const s = this.s, i = s.i.canta, b = kis(s.d('gogus').angleTo(s.d('bel')) - 0.2, 0, 0.8) * s.S;
    s.kemik[i].position.copy(s.ofs[i]); s.kemik[i].position.y -= b * 0.07; s.kemik[i].position.z -= b * 0.11;
    s.P[i].copy(s.kemik[i].position).applyQuaternion(s.D[s.ana[i]]).add(s.P[s.ana[i]]);
  }
  private avuc(y: 'L' | 'R', o_: THREE.Vector3) { const s = this.s; return o_.copy(s.p('o1' + y)).lerp(s.p('o3' + y), 0.5).lerp(s.p('i2' + y), 0.4); }
  private ipCiz(dt: number) {
    const U = this.uclar, kz = this.kizak; kz.updateMatrix(); U[0].set(-0.072, 0.273, BAR).applyMatrix4(kz.matrix); U[3].set(0.072, 0.273, BAR).applyMatrix4(kz.matrix); qi.copy(this.grup.quaternion).invert(); iv.set(0, -9.81, 0).sub(this.ivme).applyQuaternion(qi); let zem = -9;
    // Bırakılan ip kızağın önünde ya da oturağında gevşek durur
    const bos = this.rag.acik || (this.sahne !== 'surus' && this.sahne !== 'kos'); this.avuc('L', h); this.avuc('R', k); z.set(-0.05, 0.30, -0.13).applyMatrix4(kz.matrix); w.set(0.07, 0.295, -0.18).applyMatrix4(kz.matrix);
    if (bos) { U[1].copy(z); U[2].copy(w); this.sark[0] = this.sark[2] = 0.03; this.sark[1] = 0.02; } else if (this.sahne === 'kos') { U[1].copy(k); U[2].copy(k).add(o.set(0.01, -0.01, 0.01)); this.sark[0] = this.sark[2] = 0.06; this.sark[1] = 0.05; zem = 0.0; }
    else { n.copy(h).lerp(k, 0.5); U[1].copy(k).add(o.set(-0.05, -0.06, 0)).lerp(h, this.tutL); U[2].copy(h).add(o.set(0.05, -0.06, 0)).lerp(k, this.tutR); const ac = U[1].distanceTo(U[2]); this.sark[0] = 0.022; this.sark[2] = 0.022; this.sark[1] = Math.max(0.03, 0.15 - ac * 0.2); }
    // İki el de havadaysa ip kızağın üstüne bırakılır
    if (this.cift && this.sv > 0.001 && this.sahne === 'surus' && !this.rag.acik) { U[1].lerp(z, this.sv); U[2].lerp(w, this.sv); }
    this.ip.guncelle(dt, U, this.sark, iv, zem);
  }
  /** Ragdoll gövdelerinden kemiklere */
  private ragCiz(dt: number) {
    const r = this.rag, s = this.s, g = this.grup; r.guncelle(dt); g.updateMatrix(); M.copy(g.matrix); Mi.copy(M).invert(); qi.copy(g.quaternion).invert(); const D = (kemik: string, ad: string) => { r.oku(ad, null, qa); s.d(kemik).copy(qi).multiply(qa); };
    r.oku('kalca', w, null); s.P[0].copy(w).applyMatrix4(Mi); D('kalca', 'kalca'); D('gogus', 'gogus'); D('bas', 'bas'); s.d('bel').copy(s.d('kalca')).slerp(s.d('gogus'), 0.33); s.d('sirt').copy(s.d('kalca')).slerp(s.d('gogus'), 0.68); for (const b of ['bel', 'sirt', 'gogus']) s.yer(b); s.ara('boyun', 'gogus', 'bas', 0.5); s.yer('bas');
    if (r.t > 3 && this.kalkis === 0) { this.kalkanEl = s.p('ustkolR').clone().applyMatrix4(M).y >= s.p('ustkolL').clone().applyMatrix4(M).y ? 'R' : 'L'; this.kalkis = 0.001; } if (this.kalkis > 0) this.kalkis = Math.min(1, this.kalkis + dt * 1.5); const kl = yum(0, 1, this.kalkis);
    if (kl > 0) { s.d('bas').slerp(qa.copy(s.d('gogus')).slerp(s.d('bas'), 0.4), kl * 0.5); s.yer('bas'); }
    for (const y of YANLAR) {
      D('kopru' + y, 'gogus'); s.yer('kopru' + y); D('ustkol' + y, 'ustkol' + y); s.yer('ustkol' + y); D('onkol' + y, 'onkol' + y); s.yer('onkol' + y); s.d('el' + y).copy(s.d('onkol' + y)); s.yer('el' + y); s.d('onkolB' + y).copy(s.d('onkol' + y)); s.yer('onkolB' + y); s.kolYardimci(y); let kp = 0.35;
      if (kl > 0 && y === this.kalkanEl) { // karın içinden kalkan el: dünya uzayında yukarı, hafif sallanır
        const sal = Math.sin(r.t * 6.5) * yum(3.5, 4, r.t); h.copy(s.p('ustkol' + y)).applyMatrix4(M); h.x += sal * 0.07; h.y += 0.50; h.applyMatrix4(Mi).lerp(z.copy(s.p('el' + y)), 1 - kl); o.set(sal * 0.4, 1, 0).applyQuaternion(qi); n.set(0, 0, 1).applyQuaternion(qi); k.set(0.3, -0.2, 1).applyQuaternion(qi); s.kol(y, h, k, o, n, kl); kp = ara(0.35, 0.05, kl);
      }
      s.parmaklar(y, kp, 0.2); D('uyluk' + y, 'uyluk' + y); s.yer('uyluk' + y); D('baldir' + y, 'baldir' + y); s.yer('baldir' + y); s.d('ayak' + y).copy(s.d('baldir' + y)); s.yer('ayak' + y); s.d('parmak' + y).copy(s.d('ayak' + y)); s.yer('parmak' + y); s.ara('kalcaY' + y, 'kalca', 'uyluk' + y, 0.5); s.ara('dizY' + y, 'uyluk' + y, 'baldir' + y, 0.5);
    }
    this.ivme.multiplyScalar(Math.exp(-dt * 6)); this.ikincil(dt); s.uygula(dt); r.oku('kizak', w, qa); this.kizak.position.copy(w).applyMatrix4(Mi); this.kizak.quaternion.copy(qi).multiply(qa); this.tutL = this.tutR = 0; this.ipCiz(dt); this.odakV.copy(s.P[0]).applyMatrix4(M);
  }
}
