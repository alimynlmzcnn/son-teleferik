import * as THREE from 'three/webgpu';
import { gurultu, kar01, kis, ara, rng } from '../../core/rng';
import { yolda } from '../../track/parkur';
import { ortakGurultu } from '../../render/dokular';
import { pufMalzeme, pufUV, T, U } from '../ortak';
import type { Surpriz, SurprizKur } from './tur';

const { abs, attribute, cameraPosition, float, floor, fract, mix, normalize, normalWorld, oneMinus, positionGeometry, positionWorld, sin, cos, smoothstep, step, texture, uniform, uniformArray, uv, varying, vec2, vec3 } = T;

// Dağın yerel ekseni: x sağ, y yukarı (oyuncu kotuna göre), z izleyiciye; v = sırttan eteğe 0..1
const GEN = 560, DERIN = 430, UZAK = 900, NX = 240, NZ = 110, V0 = -0.3, V1 = 1.25;
/** Dağ ve bulutun büyütmesi, kot kaldırması: yakın pist sırtı eteği örttüğü için */
const OLCEK = 1.4, KALDIR = 85;
const TAC = 0.17, ETEK = 0.86, N_YOL = 24, KIRIK = 1.6, BITIS = 1150;
/** Çığ oluğunun ekseni ve yarı genişliği */
const eksen = (v: number) => 30 + 62 * Math.sin(v * 5.1 - 0.6) * kar01(0.1, 0.5, v) + 50 * v;
const yari = (v: number) => ara(58, 135, kar01(0.3, 0.9, v));
const sirtli = (x: number, y: number, t: number) => { let t0 = 0, g = 0.6, f = 1; for (let i = 0; i < 4; i++) { t0 += g * (1 - Math.abs(gurultu(x * f, y * f, t + i * 5))) ** 2; f *= 2.1; g *= 0.48; } return t0; };
const tepe = (x: number) => {
  const g = (m: number, w: number, h: number) => h * Math.exp(-(Math.abs((x - m) / w) ** 1.08));
  return -150 + Math.max(g(-20, 230, 335), g(-290, 150, 250), g(260, 180, 285)) + 78 * (sirtli(x / 130, 0.3, 41) - 0.55);
};
function yukseklikDag(x: number, v: number): number {
  const t = Math.max(tepe(x), -150), a = v < 0 ? Math.max(0, 1 + v * 3.2) : Math.max(0, 1 - v) ** 1.25;
  let h = -150 + (t + 150) * a - Math.max(0, v - 1) * 900;
  const w = x + 90 * gurultu(x / 210, v * 2.2, 42) + v * (x + 20) * -0.35; // kaburgalar sırttan yelpaze gibi açılır
  const oluk = Math.exp(-(((x - eksen(v)) / (yari(v) * 1.1)) ** 2)) * kar01(0.02, 0.2, v);
  h += (sirtli(w / 88, v * 1.3, 43) - 0.62) * 62 * kar01(0, 0.16, v) * (1 - 0.85 * oluk) * (1 - 0.5 * kar01(0.7, 1, v));
  h += gurultu(x / 27, v * 17, 44) * 5 * (1 - oluk * 0.7) - oluk * 20;
  return h;
}

function dagKur(U_: Uni): THREE.Mesh {
  const P = new Float32Array((NX + 1) * (NZ + 1) * 3), Q = new Float32Array((NX + 1) * (NZ + 1) * 2), I: number[] = [];
  for (let j = 0; j <= NZ; j++) for (let i = 0; i <= NX; i++) {
    const x = (i / NX - 0.5) * 2 * GEN, v = V0 + (j / NZ) * (V1 - V0), k = j * (NX + 1) + i;
    const kenar = 1 - kar01(GEN * 0.72, GEN, Math.abs(x));
    P[k * 3] = x; P[k * 3 + 1] = ara(-330, yukseklikDag(x, v), kenar); P[k * 3 + 2] = v * DERIN + 14 * gurultu(x / 60, v * 9, 45);
    Q[k * 2] = v; Q[k * 2 + 1] = (x - eksen(v)) / yari(v);
    if (i < NX && j < NZ) I.push(k, k + NX + 1, k + 1, k + 1, k + NX + 1, k + NX + 2);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('oluk', new THREE.BufferAttribute(Q, 2)); g.setIndex(I); g.computeVertexNormals();
  const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.92 });
  const gd = ortakGurultu(), yer = attribute('position', 'vec3'), o = attribute('oluk', 'vec2'), v = o.x, l = o.y;
  const n1 = texture(gd, vec2(yer.x.div(190), yer.y.div(120))), n2 = texture(gd, vec2(yer.x.div(47), yer.z.div(61))), ince = texture(gd, vec2(yer.x.div(26), yer.y.div(75).add(yer.x.div(300))));
  // Kaya: dik yerlerde ve yatay tabakalarda; kar çizgileri aralarından süzülür
  const kaya = smoothstep(0.6, 0.76, oneMinus(normalWorld.y).add(n1.r.sub(0.5).mul(0.9)).add(n2.g.sub(0.5).mul(0.35)).add(0.26)).mul(smoothstep(0.34, 0.56, ince.r.add(n2.r.sub(0.5).mul(0.4))).mul(0.8).add(0.2));
  const tabaka = sin(yer.y.mul(0.19).add(n1.g.mul(9))).mul(0.5).add(0.5);
  let renk: any = mix(vec3(0.8, 0.84, 0.92).mul(n2.r.mul(0.16).add(0.9)), mix(vec3(0.028, 0.03, 0.048), vec3(0.11, 0.085, 0.08), tabaka), kaya);
  // Kopma: taç çizgisi iki yana yırtılır; altında kırık bloklu yatak, cephenin geçtiği yerde sürüklenme izleri
  const disli = n2.g.sub(0.5).mul(0.07).add(n1.r.sub(0.5).mul(0.09)).add(l.mul(l).mul(0.06));
  const tacV = float(TAC).add(disli), en = l.div(U_.kabuk);
  const icinde = oneMinus(smoothstep(0.75, 1.05, abs(l.add(ince.g.sub(0.5).mul(0.55))).div(U_.kabuk)));
  const yatak = smoothstep(-0.004, 0.006, v.sub(tacV)).mul(oneMinus(smoothstep(-0.02, 0.03, v.sub(U_.on)))).mul(icinde).mul(step(TAC + 0.001, U_.on));
  const serit = texture(gd, vec2(l.mul(2.3), v.mul(0.9))).r, blok = texture(gd, vec2(l.mul(3.1), v.mul(9))).g;
  renk = mix(renk, vec3(0.22, 0.3, 0.5).mul(serit.mul(1.3).add(0.3)).add(smoothstep(0.55, 0.7, blok).mul(0.3)), yatak.mul(0.92));
  const cizgi = oneMinus(smoothstep(0.011, 0.026, abs(v.sub(tacV)))).mul(oneMinus(smoothstep(U_.yirtik, U_.yirtik.add(0.06), abs(en)))).mul(step(0.001, U_.yirtik));
  renk = mix(renk, vec3(0.035, 0.06, 0.15), cizgi);
  m.colorNode = renk;
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.matrixAutoUpdate = true;
  return mesh;
}

interface Uni { on: any; t: any; yirtik: any; kabuk: any; sure: any; yol: THREE.Vector4[]; sag: any; ileri: any }
const BAS = 520, ART = 800, ETK = 300, SAY = BAS + ART + ETK;
/** Cephenin zaman içindeki yeri, 0..1: ağır kalkar, hızlanır, etekte yayılıp durur */
const ilerle = (p: number) => { const q = kis(p, 0, 1) ** 1.25; return q * q * (3 - 2 * q); };

function bulutKur(u: Uni): THREE.Mesh {
  const g = new THREE.InstancedBufferGeometry(), r = rng(5407);
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0]), 3));
  g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]), 2)); g.setIndex([0, 1, 2, 0, 2, 3]);
  const A_ = new Float32Array(SAY * 4), B_ = new Float32Array(SAY * 4);
  // Çizim sırası: artçılar (yukarıda, uzakta), cephe, etek taşması
  const sira: [number, number][] = [];
  for (let i = 0; i < ART; i++) sira.push([1, (i + r()) / ART]);
  for (let i = 0; i < BAS; i++) sira.push([0, r()]);
  for (let i = 0; i < ETK; i++) sira.push([2, r()]);
  sira.forEach(([tur, k], i) => {
    let dogum = 0;
    if (tur === 1) { let a = 0, b = 1; for (let n = 0; n < 20; n++) { const m = (a + b) / 2; if (ilerle(m) < k) a = m; else b = m; } dogum = a; }
    A_.set([tur, k, (r() + r() - 1), r()], i * 4); B_.set([r(), r(), r(), dogum], i * 4);
  });
  g.setAttribute('cA', new THREE.InstancedBufferAttribute(A_, 4)); g.setAttribute('cB', new THREE.InstancedBufferAttribute(B_, 4)); g.instanceCount = SAY;
  const a = attribute('cA', 'vec4'), b = attribute('cB', 'vec4'), tur = a.x, k = a.y, yan = a.z, h = a.w;
  const bas = step(tur, 0.5), art = step(0.5, tur).mul(step(tur, 1.5)), etk = step(1.5, tur);
  const dizi = uniformArray(u.yol, 'vec4');
  const yol = (q: any) => { const f = q.clamp(0, 0.999).mul(N_YOL - 1), i = floor(f); return mix(dizi.element(i.toInt()), dizi.element(i.toInt().add(1)), fract(f)); };
  const on = u.on.sub(TAC).div(ETEK - TAC).clamp(0, 1); // cephe, yol üzerinde 0..1
  const t = u.t, p = t.sub(KIRIK).div(u.sure); // iniş oranı
  const buyu = smoothstep(0, 0.55, on);
  // Cephe: öne yuvarlanan loblar; lob merkezleri yan yana sıralı ki kenarı karnabahar gibi okunsun
  const lob = floor(yan.mul(0.5).add(0.5).mul(5)), evre = fract(t.mul(0.42).add(b.x).add(lob.mul(0.37))).mul(6.2832);
  const lobBoy = sin(lob.mul(2.4).add(1)).mul(0.28).add(0.95);
  const gerisi = k.mul(k).mul(0.3);
  const basQ = on.sub(gerisi).add(sin(lob.mul(1.9)).mul(0.035)).add(cos(evre).mul(0.028)).max(0);
  const basYuk = h.mul(ara_(10, 62, buyu)).mul(lobBoy).mul(oneMinus(k.mul(0.5))).add(sin(evre).mul(buyu).mul(10).mul(h));
  // Artçı: cephe geçtiği anda doğar, yavaşlar, kabarır, sonra çöker
  const yas = p.sub(b.w).mul(u.sure).max(0);
  const don = oneMinus(T.exp(yas.mul(-0.5)));
  const artQ = k.add(don.mul(0.07));
  const artYuk = h.mul(12).add(don.mul(h.mul(40).add(8))).sub(yas.mul(b.y.mul(1.6))).max(2);
  // Etek: cephe aşağı vardıktan sonra iki yana ve öne taşan alçak dalga
  const tas = t.sub(KIRIK).sub(u.sure.mul(0.74)).sub(b.w).sub(k.mul(1.6)).max(0), yay = oneMinus(T.exp(tas.mul(-0.3)));
  const q = basQ.mul(bas).add(artQ.mul(art)).add(on.sub(k.mul(0.12)).mul(etk));
  const merkez = yol(q);
  const K = float(OLCEK * 1.15);
  const genis = merkez.w.mul(u.kabuk);
  const yanal = yan.mul(bas.mul(0.95).add(art.mul(0.8)).add(etk.mul(yay.mul(1.7).add(0.5))));
  const yuk = basYuk.mul(bas).add(artYuk.mul(art)).add(etk.mul(h.mul(h).mul(yay.mul(70).add(8)))).mul(K);
  const boy = bas.mul(ara_(12, 40, buyu).mul(b.z.mul(0.9).add(0.45)).mul(lobBoy))
    .add(art.mul(don.mul(34).add(12).mul(b.z.mul(0.8).add(0.55)))).add(etk.mul(yay.mul(46).add(18).mul(b.z.mul(0.7).add(0.55)))).mul(u.kabuk.mul(0.4).add(0.6)).mul(K).mul(0.9);
  const ham = merkez.xyz.add(u.sag.mul(yanal.mul(genis))).add(vec3(0, yuk.add(boy.mul(0.22)), 0)).add(u.ileri.mul(etk.mul(yay).mul(60).add(sin(evre).mul(bas).mul(6))));
  // Yamaca gömülüp keskin kenar vermesin diye izleyiciye doğru çekilir
  const merk = ham.add(normalize(cameraPosition.sub(ham)).mul(boy.mul(0.7).add(12)));
  const konum = merk.add(U.sag.mul(positionGeometry.x.mul(boy))).add(U.yuk.mul(positionGeometry.y.mul(boy).mul(0.9)));
  const aci = b.x.mul(6.283).add(t.mul(b.y.sub(0.5)).mul(0.5)).add(evre.mul(bas).mul(0.12));
  const vA = varying(aci), vU = varying(pufUV(uv(), aci, floor(b.y.mul(3.999))));
  // Toz, taç çizgisi okunduktan sonra kalkar
  const basla = smoothstep(0, 0.9, t.sub(KIRIK));
  const son = t.sub(KIRIK).sub(u.sure);
  const guc = bas.mul(basla).mul(smoothstep(0, 0.05, on.sub(gerisi).add(0.03))).mul(0.95).mul(oneMinus(smoothstep(0.5, 6.5, son.add(h.mul(2)))))
    .add(art.mul(step(b.w, p)).mul(smoothstep(0, 0.5, yas)).mul(oneMinus(smoothstep(2.5, 8.5, yas.add(b.y.mul(2))))).mul(h.mul(-0.3).add(0.72)))
    .add(etk.mul(smoothstep(0, 0.8, tas)).mul(oneMinus(smoothstep(3, 9, tas))).mul(0.7));
  const vG = varying(guc);
  // Dip mavimsi ve koyu, tepe ak: kütle ağırlığı buradan okunur
  const dip = varying(smoothstep(0, 52, yuk.add(positionGeometry.y.mul(boy))));
  const renk = mix(vec3(0.28, 0.36, 0.56), vec3(0.83, 0.82, 0.86), dip).mul(b.z.mul(b.z).mul(0.45).add(0.74));
  const m = pufMalzeme({ konum, uv: vU, aci: vA, renk, yirt: float(0.2), guc: vG, parilti: 0.95, yogunluk: 1.6, ortam: 0.76 });
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 3;
  return mesh;
}
const ara_ = (a: number, b: number, t: any) => mix(float(a), float(b), t);

class Cig implements Surpriz {
  ad = 'cig'; grup = new THREE.Group(); s: [number, number] = [150, 1050]; vakit = 'gunduz' as const;
  private u: Uni = { on: uniform(TAC), t: uniform(0), yirtik: uniform(0), kabuk: uniform(1), sure: uniform(10), yol: Array.from({ length: N_YOL }, () => new THREE.Vector4()), sag: uniform(new THREE.Vector3(1, 0, 0)), ileri: uniform(new THREE.Vector3(0, 0, 1)) };
  private dag = dagKur(this.u);
  private bulut = bulutKur(this.u);
  private tetik = 420; private t = 0;
  constructor() { this.grup.add(this.dag, this.bulut); this.grup.visible = false; }
  baslat(tohum: number) {
    const r = rng(tohum ^ 0x0c16);
    this.tetik = 300 + r() * 260; this.u.sure.value = 9.5 + r() * 1.5; this.u.kabuk.value = 0.9 + r() * 0.3;
    this.sifirla(); this.grup.visible = true;
    // Dağ, kopma anında oyuncunun sol önünde, vadinin karşısında durur
    const p = yolda(this.tetik + 130), az = kis(p.yon - 0.66, -1.0, -0.56), d = this.dag;
    d.scale.setScalar(OLCEK); d.position.set(p.x + Math.sin(az) * UZAK, p.y + KALDIR, p.z - Math.cos(az) * UZAK); d.rotation.y = -az; d.updateMatrixWorld(true);
    this.u.sag.value.set(Math.cos(az), 0, Math.sin(az)); this.u.ileri.value.set(-Math.sin(az), 0, Math.cos(az));
    for (let i = 0; i < N_YOL; i++) {
      const v = ara(TAC, ETEK, i / (N_YOL - 1)), x = eksen(v), w = this.u.yol[i];
      const n = new THREE.Vector3(x, yukseklikDag(x, v), v * DERIN).applyMatrix4(d.matrixWorld);
      w.set(n.x, n.y, n.z, yari(v) * OLCEK);
    }
  }
  guncelle(d: { s: number }, dt: number, _zaman: number) {
    if (!this.grup.visible) return;
    if (d.s > BITIS) { this.grup.visible = false; return; }
    if (this.t === 0 && d.s < this.tetik) return;
    this.t += dt; const t = this.t, u = this.u;
    u.t.value = t; u.yirtik.value = 1.15 * kar01(0, KIRIK, t);
    u.on.value = ara(TAC, ETEK, ilerle((t - KIRIK) / u.sure.value));
    this.bulut.visible = t > KIRIK && t < KIRIK + u.sure.value + 12;
  }
  sifirla() { this.t = 0; this.u.t.value = 0; this.u.yirtik.value = 0; this.u.on.value = TAC; this.grup.visible = false; this.bulut.visible = false; }
}
export const kur: SurprizKur = () => new Cig();
