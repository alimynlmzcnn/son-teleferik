import * as THREE from 'three/webgpu';
import { istasyonSonen } from '../yapi/malzeme';
import type { Kare } from '../contracts/sahne';
import { adimBul, SAHNELER, type KameraAdi, type Sahne, type SahneAdi, type SahneAdimi } from '../hikaye/sahneler';
import { kar01, kis } from '../core/rng';
import { TOPLAM, yandan, yolda } from '../track/parkur';
import { yukseklik } from '../track/arazi';
import { yolPayi } from '../karakter/yuruyus';
import type { Oyun } from './oyun';

const YB = [0, 1, 2, 3].map(() => new THREE.Vector3());
const v = new THREE.Vector3(), b = new THREE.Vector3(), q0 = new THREE.Quaternion(), p0 = new THREE.Vector3();
/** Parkur koordinatından dünya noktası; h zeminden yükseklik */
const P = (s: number, u: number, h: number, o: THREE.Vector3) => { const p = yandan(s, u); return o.set(p.x, yukseklik(p.x, p.z) + h, p.z); };

/** Eski fotoğraf: önü elle çizilmiş siyah beyaz kare, arkası el yazısı */
function foto() {
  const yap = (ciz: (c: CanvasRenderingContext2D) => void) => {
    const k = document.createElement('canvas'); k.width = 1024; k.height = 720; const c = k.getContext('2d')!; ciz(c);
    for (let i = 0; i < 26000; i++) { c.fillStyle = `rgba(${Math.random() < 0.5 ? '40,28,14' : '255,240,210'},${Math.random() * 0.07})`; c.fillRect(Math.random() * 1024, Math.random() * 720, 1.6, 1.6); }
    c.strokeStyle = 'rgba(90,65,35,.25)'; c.lineWidth = 2; for (const [x, y, X, Y] of [[0, 210, 160, 0], [860, 720, 1024, 560], [500, 0, 520, 720]]) { c.beginPath(); c.moveTo(x, y); c.lineTo(X, Y); c.stroke(); }
    const t = new THREE.CanvasTexture(k); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
  };
  const on = yap((c) => {
    c.fillStyle = '#e6d9bd'; c.fillRect(0, 0, 1024, 720); c.save(); c.beginPath(); c.rect(48, 44, 928, 632); c.clip();
    let g = c.createLinearGradient(0, 44, 0, 420); g.addColorStop(0, '#8f8265'); g.addColorStop(1, '#d9caa6'); c.fillStyle = g; c.fillRect(48, 44, 928, 632);
    const dag = (y: number, a: number, r: string, t: number) => { c.fillStyle = r; c.beginPath(); c.moveTo(0, 720); for (let x = 0; x <= 1024; x += 8) c.lineTo(x, y - Math.abs(Math.sin(x / 130 + t) * a + Math.sin(x / 47 + t * 3) * a * 0.35 + Math.sin(x / 19 + t) * a * 0.1)); c.lineTo(1024, 720); c.fill(); };
    dag(330, 120, '#a79a7b', 1); dag(380, 90, '#8d8166', 2.6);
    g = c.createLinearGradient(0, 330, 0, 700); g.addColorStop(0, '#efe5cb'); g.addColorStop(1, '#cdbf9c'); c.fillStyle = g; c.beginPath(); c.moveTo(0, 360); c.quadraticCurveTo(420, 400, 1024, 590); c.lineTo(1024, 720); c.lineTo(0, 720); c.fill();
    for (let i = 0; i < 16; i++) { const x = 60 + i * 27 + (i % 3) * 9, y = 366 + i * 5, h = 46 + (i * 37) % 48; c.fillStyle = '#4c4433'; for (let k = 0; k < 6; k++) { const w = 5 + k * 3.4, yy = y - h + (k * h) / 6; c.beginPath(); c.moveTo(x, yy - 8); c.lineTo(x + w, yy + 11); c.lineTo(x - w, yy + 11); c.fill(); } }
    // Kızak ve genç adam (yamaç aşağı oturuyor)
    c.save(); c.translate(600, 505); c.rotate(0.17); c.fillStyle = 'rgba(70,58,38,.45)'; c.beginPath(); c.ellipse(-20, 38, 190, 13, 0, 0, 7); c.fill();
    c.strokeStyle = '#2f2517'; c.lineCap = 'round'; c.lineWidth = 9; c.beginPath(); c.moveTo(-150, 30); c.lineTo(110, 30); c.quadraticCurveTo(165, 28, 158, -18); c.stroke(); c.lineWidth = 7; for (const x of [-110, -20, 70]) { c.beginPath(); c.moveTo(x, 28); c.lineTo(x, -4); c.stroke(); } c.lineWidth = 11; c.beginPath(); c.moveTo(-145, -6); c.lineTo(110, -6); c.stroke();
    c.lineWidth = 34; c.strokeStyle = '#3b3123'; c.beginPath(); c.moveTo(-62, -30); c.lineTo(20, -62); c.lineTo(88, -22); c.stroke(); c.lineWidth = 58; c.strokeStyle = '#5b4d37'; c.beginPath(); c.moveTo(-66, -44); c.lineTo(-40, -128); c.stroke();
    c.lineWidth = 21; c.strokeStyle = '#66573f'; c.beginPath(); c.moveTo(-36, -128); c.lineTo(18, -94); c.lineTo(66, -84); c.stroke(); c.beginPath(); c.moveTo(-46, -128); c.lineTo(-96, -178); c.lineTo(-104, -232); c.stroke();
    c.fillStyle = '#bda883'; c.beginPath(); c.arc(-26, -190, 27, 0, 7); c.fill(); c.fillStyle = '#33291b'; c.beginPath(); c.ellipse(-29, -206, 31, 16, -0.1, 0, 7); c.fill(); c.fillRect(-26, -207, 38, 7); c.strokeStyle = '#4b3d29'; c.lineWidth = 2.5; c.beginPath(); c.arc(-14, -186, 9, 0.2, 1.7); c.stroke(); c.fillRect(-12, -194, 5, 4);
    c.restore(); g = c.createRadialGradient(512, 340, 240, 512, 340, 660); g.addColorStop(0, 'rgba(60,40,10,0)'); g.addColorStop(1, 'rgba(50,32,8,.5)'); c.fillStyle = g; c.fillRect(0, 0, 1024, 720); c.restore();
  });
  const arka = yap((c) => { c.fillStyle = '#ddcfae'; c.fillRect(0, 0, 1024, 720); c.fillStyle = '#28344f'; c.textAlign = 'center'; c.translate(512, 350); c.rotate(-0.05); c.font = "italic 92px 'Snell Roundhand','Apple Chancery','Segoe Script',cursive"; c.fillText('Teleferikten hızlı.', 0, 0); c.font = "italic 80px 'Snell Roundhand','Apple Chancery','Segoe Script',cursive"; c.fillText('1974.', 170, 130); });
  const g = new THREE.Group(), ge = new THREE.PlaneGeometry(0.15, 0.105, 12, 8), y = ge.attributes.position; for (let i = 0; i < y.count; i++) y.setZ(i, Math.pow(Math.abs(y.getX(i)) / 0.075, 3) * 0.004);
  const m = (t: THREE.Texture, s: THREE.Side) => new THREE.MeshBasicNodeMaterial({ map: t, side: s, fog: false, color: 0xd8d2c8 }); const A = new THREE.Mesh(ge, m(on, THREE.FrontSide)), B = new THREE.Mesh(ge, m(arka, THREE.FrontSide)); B.rotation.y = Math.PI; B.position.z = -0.0006; g.add(A, B); return g;
}

export class SahneOynatici {
  /** son sahne bitti: sonuç ekranında son kadraj durur */ tut = false; /** yüzleri aydınlatan sahne ışığı (şiddet 0: kapalı) */ isik = { x: 0, y: 0, z: 0, siddet: 0 };
  etkin = false; private s: Sahne | null = null; private t = 0; private bitince: (() => void) | null = null; private onceki: SahneAdimi | null = null; private altT = -1; private kes = true; private kamT = 0; private kamAd: KameraAdi | null = null;
  private foto: THREE.Group | null = null; private don = 0; private donH = 0; private vardi = new THREE.Vector3(); private yon = 0;
  constructor(private o: Oyun) {}
  basla(ad: SahneAdi, bitince: () => void) {
    this.s = SAHNELER[ad]; this.t = 0; this.bitince = bitince; this.onceki = null; this.altT = -1; this.etkin = true; this.kes = true; this.kamAd = null; this.don = this.donH = 0;
    this.o.arayuz.siyahBant(true); if (ad === 'gizli' && !this.foto) { this.foto = foto(); this.o.S.sahne.add(this.foto); } if (this.foto) this.foto.visible = false;
    if (ad !== 'acilis') { const d = this.o.gorsel; this.yon = d.hareketYonu; this.vardi.set(d.x + Math.sin(this.yon) * d.hiz * d.hiz / 15, 0, d.z - Math.cos(this.yon) * d.hiz * d.hiz / 15); this.vardi.y = yukseklik(this.vardi.x, this.vardi.z); }
  }
  /** Altyazı yalnız kendi adımında durur; sahne bitse de geçilse de silinir */
  private sus() { this.o.arayuz.altyazi('ece', ''); }
  dur() {
    this.tut = false; this.isik.siddet = 0; this.sus();
    if (!this.etkin && !this.s) return; this.etkin = false; this.s = null; const o = this.o; o.deniz.grup.visible = true; { const gv = o.deniz.grup.getObjectByName('govde'); if (gv) gv.visible = true; } o.deniz.canli(null, false); o.ece.canli(null, false); o.kemal.canli(null, false); o.deniz.sahnePozu('surus', 0); o.kemal.grup.visible = false; if (this.foto) this.foto.visible = false;
    istasyonSonen.value = 0;
    if (o.ece.grup.parent !== o.tel.eceYeri) { o.tel.eceYeri.add(o.ece.grup); o.ece.grup.position.set(0, 0, 0); o.ece.grup.rotation.set(0, 0, 0); } o.ece.grup.visible = true; o.ece.poz('ayakta', 0); o.arayuz.siyahBant(false); o.arayuz.karartma(0);
  }
  atla() { if (!this.etkin) return; this.sus(); const f = this.bitince, son = this.s!.ad !== 'acilis'; if (son) { this.etkin = false; this.tut = true; } else this.dur(); f?.(); }
  guncelle(dt: number, k: Kare) {
    const S = this.s!, o = this.o; this.t += dt; const a = adimBul(S, this.t); if (!a) { this.sus(); const f = this.bitince; if (S.ad === 'acilis') this.dur(); else { this.etkin = false; this.tut = true; } f?.(); return; }
    const yeni = a !== this.onceki, f = this.t - a.t; if (yeni) { this.onceki = a; if (a.altyazi) o.arayuz.altyazi(a.altyazi.kim, a.altyazi.metin); else this.sus(); if (a.is?.includes('fotoCevir')) this.donH = 1; if (a.is?.includes('telefonTitre')) o.ses.arayuz('mesaj'); }
    if (a.kamera !== this.kamAd) { this.kamAd = a.kamera; this.kamT = 0; this.kes = true; } this.kamT += dt;
    { const gv = o.deniz.grup.getObjectByName('govde'), kz = a.kamera === 'gizliKizak' || a.kamera === 'gizliFoto'; o.deniz.grup.visible = a.deniz !== null || kz; if (gv) gv.visible = a.deniz !== null; } this.bakislar(S.ad, a, k); if (a.deniz) o.deniz.sahnePozu(a.deniz, this.t); o.ece.grup.visible = a.ece !== null; o.kemal.grup.visible = a.kemal !== null; if (a.ece) o.ece.poz(a.ece, this.t); if (a.kemal) o.kemal.poz(a.kemal, this.t);
    if (S.ad === 'acilis') this.acilis(a, f, dt, k); else this.son(S.ad, a, f, k);
    this.kes = false;
  }
  /** Dinleyen konuşana, konuşan dinleyene bakar; söz yoksa gelene ya da kabine. Üç kişide konuşan iki dinleyici arasında gezinir */
  private bakislar(ad: SahneAdi, a: SahneAdimi, k: Kare) {
    const { deniz, ece, kemal } = this.o, soz = a.altyazi?.kim ?? null; if (ad === 'acilis') { YB[1].set(k.kabin.x, k.kabin.y - 2.2, k.kabin.z); deniz.canli(a.kamera === 'acilisTelefon' ? YB[1] : null, soz === 'deniz'); ece.canli(null, false); return; }
    const D = deniz.basYeri(YB[0]), E = ece.basYeri(YB[1]), K = kemal.basYeri(YB[2]), e = a.ece !== null && a.ece !== 'uyu', c = a.kemal !== null && (soz === 'kemal' || a.kemal === 'yuru' || a.kamera === 'sonKizak');
    if (soz === 'kemal' && a.kamera === 'sonKizak') { this.o.deniz.grup.getWorldPosition(YB[3]); YB[3].y += 0.35; } // "Yadigâr mı bu?": kızağa bakar
    const gez = Math.sin(this.t * 1.1) > 0.35;
    deniz.canli(soz === 'kemal' ? K : a.ece !== null ? E : null, soz === 'deniz');
    ece.canli(soz === 'kemal' || (c && !soz) ? K : D, soz === 'ece' && e);
    kemal.canli(soz === 'kemal' && a.kamera === 'sonKizak' ? YB[3] : soz === 'ece' || (soz === 'kemal' && gez) ? E : D, soz === 'kemal');
  }
  private bak(px: THREE.Vector3, hx: THREE.Vector3, fov: number) { const k = this.o.S.kam, z = yukseklik(px.x, px.z) + 0.3; if (px.y < z) px.y = z; k.position.copy(px); k.up.set(0, 1, 0); k.lookAt(hx); if (Math.abs(k.fov - fov) > 0.01) { k.fov = fov; k.updateProjectionMatrix(); } }
  private koy(g: THREE.Object3D, s: number, u: number, yon: number, h = 0) { P(s, u, h, v); g.position.copy(v); g.rotation.set(0, -yon, 0); }

  private acilis(a: SahneAdimi, f: number, dt: number, k: Kare) {
    const o = this.o, d = o.gorsel, T = this.t, kab = 9 + (T < 1.8 ? 0 : Math.pow(T - 1.8, 1.35) * 2.6); Object.assign(k.kabin, o.kabin.sDurum(kab, T));
    const yer = (s: number, u: number, yon: number) => { P(s, u, 0, v); d.x = v.x; d.y = v.y; d.z = v.z; d.burun = d.hareketYonu = yon; d.s = s; d.u = u; d.hiz = 0; d.egim = d.yalpa = 0; };
    if (a.kamera === 'acilisPeron') { const r = kis((T - 1.8) / 2.2, 0, 1); yer(5.2 + r * 8.8, 8.7 + r * 2.7, 0.2 + 0.1 * (1 - r)); P(25 - T * 0.35, 7.2, 1.0, v); b.set(k.kabin.x, k.kabin.y - 3.6, k.kabin.z); P(10, 10.5, 1.6, p0); b.lerp(p0, 0.5); this.bak(v, b, 46); }
    else if (a.kamera === 'acilisTelefon') { yer(17, 10.6, 0.12); P(14.9, 9.9, 1.78, v); v.y += Math.sin(T * 1.3) * 0.015; b.set(k.kabin.x, k.kabin.y - 2.6, k.kabin.z); this.bak(v, b, 33); }
    else {
      const sim = o.sim.d; Object.assign(d, sim); o.tk.sifirla(); o.tk.guncelle(d, 0.016); const kam = o.S.kam; p0.copy(kam.position); q0.copy(kam.quaternion); const fv = kam.fov;
      const w = kar01(0.5, 4, this.kamT), aci = d.burun + 2.35 * (1 - w); v.set(d.x - Math.sin(aci) * (2.5 + w), d.y + 0.75 + w * 0.6, d.z + Math.cos(aci) * (2.5 + w)); b.set(d.x, d.y + 0.72, d.z); this.bak(v, b, 38); kam.position.lerp(p0, w); kam.quaternion.slerp(q0, w); kam.fov = 38 + (fv - 38) * w; kam.updateProjectionMatrix();
    }
    void dt; void f;
  }
  /** a'dan b'ye yürütür: önce gittiği yöne bakar, varırken son yönüne döner */
  private yuru(g: THREE.Object3D, w: number, a: [number, number], c: [number, number], sonYon: number, N: (i: number, s: number, h: number, q: THREE.Vector3) => THREE.Vector3) {
    N(a[0], a[1], 0, v); N(c[0], c[1], 0, b); const yon = Math.atan2(b.x - v.x, -(b.z - v.z)), q = kar01(0.7, 1, w), fark = Math.atan2(Math.sin(sonYon - yon), Math.cos(sonYon - yon));
    N(a[0] + (c[0] - a[0]) * w, a[1] + (c[1] - a[1]) * w, 0, v); g.position.copy(v); g.rotation.set(0, -(yon + fark * q), 0);
  }
  private son(ad: SahneAdi, a: SahneAdimi, f: number, k: Kare) {
    const o = this.o, d = o.gorsel, D = this.vardi, y = this.yon, ix = Math.sin(y), iz = -Math.cos(y), sx = -iz, sz = ix; // ileri ve sağ
    if (ad === 'kazandi' || ad === 'gizli') Object.assign(k.kabin, o.kabin.sDurum(this.t < 1 ? 3768 : Math.min(PERON, 3768 + (PERON - 3768) * (1 - Math.pow(1 - kis((this.t - 1) / 4, 0, 1), 2))), this.t));
    else Object.assign(k.kabin, o.kabin.sDurum(PERON, this.t * 0.4));
    const N = (i: number, s: number, h: number, q: THREE.Vector3) => { q.set(D.x + ix * i + sx * s, 0, D.z + iz * i + sz * s); q.y = yukseklik(q.x, q.z) + h; return q; };
    // Yan karakterler dünyaya iner
    if (a.ece && !(a.kamera === 'sonKabin' && a.ece === 'ayakta' && f < 2.2 && this.t < 5.3)) { if (o.ece.grup.parent !== o.S.sahne) o.S.sahne.add(o.ece.grup); }
    istasyonSonen.value = ad === 'acikFark' ? kis((this.t - 0.5) / 2.2, 0, 1) : 0;
    const eg = o.ece.grup, kg = o.kemal.grup;
    if (a.kamera === 'sonMerdiven' || a.kamera === 'sonKaranlik' || ad === 'kilPayi') { const m = MERDIVEN; this.koy(eg, m.s, m.u, yolda(m.s).yon - Math.PI / 2, m.h); }
    else if (eg.parent === o.S.sahne) { if (a.kamera === 'sonKizak') { N(2.5, 1.5, 0, v); eg.position.copy(v); eg.rotation.set(0, -(y + Math.PI + 0.55), 0); } else this.yuru(eg, yolPayi((this.t - 5.2) / 3.2), [6.4, 6.4], [2.1, 4.5], y + Math.PI + 0.55, N); }
    if (a.kemal) this.yuru(kg, a.kamera === 'sonKizak' ? 1 : yolPayi((this.t - 7.9) / 3.5, 0.25, 0.35), [5.6, 3.6], [2.9, 0.5], y + Math.PI + 0.15, N);
    switch (a.kamera) {
      case 'sonDurus': N(5.6, 1.7, 0.42, v); b.set(d.x, d.y + 0.75, d.z); this.bak(v, b, 44); break;
      case 'sonKabin': N(-4.6 + this.kamT * 0.1, -2.5, 1.75, v); N(5.5, 3.4, 1.7, b); this.bak(v, b, 44); break;
      case 'sonKizak': N(-3.5 + this.kamT * 0.14, -2.5 + this.kamT * 0.1, 1.05, v); N(0.5, 0.45, 0.86, b); this.bak(v, b, 44); break;
      case 'sonMerdiven': { const m = MERDIVEN; P(m.s - 1.2, m.u - 5.6, 1.35, v); P(m.s, m.u, m.h + 0.65, b); this.bak(v, b, 36); if (a.deniz) { P(m.s + 1.5, m.u - 1.5, 0, p0); d.x = p0.x; d.y = p0.y; d.z = p0.z; d.burun = yolda(m.s).yon + 1.9; } break; }
      case 'sonKaranlik': { const m = MERDIVEN; P(m.s - 9 + this.kamT * 0.25, m.u - 13, 1.7, v); P(m.s, m.u, 1.6, b); this.bak(v, b, 44); break; }
      case 'gizliKizak': { const e = 1 - kar01(0, 3.4, this.kamT) * 0.35; const bx = Math.sin(d.burun), bz = -Math.cos(d.burun); v.set(d.x - bx * 1.5 * e + bz * -0.35, d.y + 0.62 * e, d.z - bz * 1.5 * e + bx * 0.35); b.set(d.x - bx * 0.5, d.y + 0.2, d.z - bz * 0.5); this.bak(v, b, 30); break; }
      case 'gizliFoto': { const F = this.foto!, kam = o.S.kam; F.visible = true; this.don += (this.donH - this.don) * 0.07; F.position.copy(kam.position).add(v.set(0, 0, -0.31 + this.kamT * 0.004).applyQuaternion(kam.quaternion)); F.quaternion.copy(kam.quaternion); F.rotateY(this.don * Math.PI + 0.03 * Math.sin(this.t)); F.rotateZ(0.03); break; }
    }
    { const I = this.isik; if (a.kamera === 'sonMerdiven') { const m = MERDIVEN; P(m.s - 1.8, m.u - 3.4, 2.6, v); } else N(-1.6, 1.2, 3.1, v); I.x = v.x; I.y = v.y; I.z = v.z; I.siddet = a.kamera === 'sonKaranlik' ? 0 : a.kamera === 'sonDurus' ? 7 : 16; }
    o.arayuz.karartma(kis((this.t - this.s!.sure + 0.5) / 0.5, 0, 0.6));
  }
}
/** Ece'nin oturduğu istasyon basamağı (parkur koordinatı) */
const PERON = TOPLAM + 7.5; // kablonun sonu, alt peron
export const MERDIVEN = (() => { const s = TOPLAM + 34, n = yolda(s), u = n.en / 2 + 5.35, q = yandan(s, u), y = yandan(s, 0); return { s, u, h: yukseklik(y.x, y.z) + 0.39 - yukseklik(q.x, q.z) }; })();
