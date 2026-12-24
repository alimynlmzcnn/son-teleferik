import * as THREE from 'three/webgpu';
import type { Kare } from '../contracts/sahne';
import type { KizakDurum } from '../contracts/types';
import { kis, rng } from '../core/rng';
import { A } from '../render/atmosfer';
import { ortakGurultu } from '../render/dokular';
import { HUCRE, yukseklik } from '../track/arazi';
import { Havuz } from './havuz';
import { ileri, IsikMalzeme, lambaIsigi, pufDoku, pufUV, T, U } from './ortak';
const { abs, atan, attribute, cameraPosition, clamp, cross, dot, exp, float, floor, fract, length, max, min, mix, normalize, normalView, positionGeometry, positionWorld, sin, smoothstep, step, texture, uniform, uv, varying, vec2, vec3, vec4 } = T;

/** Kademe renkleri, doğrusal: [ana r g b, uç r g b]. 0 dolmamış soluk kıvılcım, 1 buz mavisi, 2 hardal, 3 kızıl-mor */
const RENK = [[0.5, 0.74, 1, 0.75, 0.9, 1], [0.03, 0.4, 1, 0.25, 0.82, 1], [1, 0.3, 0.001, 1, 0.52, 0.03], [1, 0.008, 0.13, 0.42, 0.015, 1]];
const KIVILCIM = [60, 210, 300, 400], LEKE = [0.4, 0.95, 1.7, 1.35], ERIM = [0.5, 0.95, 1.25, 1.7], OMUR = [0.24, 0.24, 0.32, 0.42];
const YN = 27, KN = 48, OZ = 9, CN = 96, KAP = 640, YARI = 0.225, ARKA = 0.5;
/** Önceden çarpılmış karışım: rgb ışık olarak eklenir, alfa alttaki karı kısar. Parlak gündüz karında renk yalnız böyle okunur. */
const KARISIM = { transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide, forceSinglePass: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor } as const;
const G = {
  konum: uniform(new THREE.Vector2()), kok: uniform(new THREE.Vector2()), // kızağın yeri; 64 m'ye yuvarlanmış kök (doku hassasiyeti için)
  burun: uniform(new THREE.Vector2(0, -1)), gidis: uniform(new THREE.Vector2(0, -1)),
  dolRenk: uniform(new THREE.Vector3()), dol: uniform(new THREE.Vector4(0, 0, 1, 0.6)), // ışık, çatlak parlaklığı, çatlak erimi, boş hücre oranı
  turRenk: uniform(new THREE.Vector3()), tur: uniform(new THREE.Vector4(0, 2, 0.3, 0)), // ışık, lekenin boyu, kuyruk ömrü, çizgi gücü
  cakRenk: uniform(new THREE.Vector3()), cak: uniform(0), adim: uniform(0),
  eks: uniform(new THREE.Vector3(0, 0, -1)), yan: uniform(new THREE.Vector3(1, 0, 0)), dik: uniform(new THREE.Vector3(0, 1, 0)),
  halka: [0, 1, 2].map(() => [uniform(new THREE.Vector4(0, 0, 1, 0)), uniform(new THREE.Vector4(0, 0, 0, 0.1))]), // x, z, yarıçap, güç · renk, kalınlık
};
const karma2 = (v: any) => fract(sin(dot(v, vec2(127.1, 311.7))).mul(43758.5453)), can = (x: any, g: number) => exp(x.div(g).pow(2).negate());
const isikMalzeme = () => { const m = new THREE.MeshBasicNodeMaterial(KARISIM); m.lights = false; return m; };
const agYap = (g: THREE.BufferGeometry, m: THREE.Material, sira: number) => { const a = new THREE.Mesh(g, m); a.frustumCulled = false; a.renderOrder = sira; return a; };
const oz = (g: THREE.BufferGeometry, ad: string, n: number, b: number) => { const a = new THREE.BufferAttribute(new Float32Array(n * b), b); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(ad, a); return a; };

/** Kardaki ışık lekesi, elektrik çatlakları ve yayılan halkalar: araziye oturan tek ağ */
function yerKur(): THREE.Mesh {
  const g = new THREE.BufferGeometry(), ix: number[] = []; oz(g, 'position', YN * YN, 3);
  for (let j = 0; j < YN - 1; j++) for (let i = 0; i < YN - 1; i++) { const a = j * YN + i; ix.push(a, a + YN, a + 1, a + 1, a + YN, a + YN + 1); }
  g.setIndex(ix);
  const gd = ortakGurultu(), q = varying(positionGeometry.xz.sub(G.konum)), w = varying(positionGeometry.xz.sub(G.kok));
  const pz = texture(gd, w.mul(0.75)), puruz = pz.b.mul(1.2).add(pz.g.mul(0.8)), pul = smoothstep(0.86, 0.98, texture(gd, w.mul(4)).a), kar = puruz.add(pul.mul(2.6));
  // Demirlere uzaklık: iki ucu yuvarlak şerit
  const a = dot(q, G.burun), b = dot(q, vec2(G.burun.y.negate(), G.burun.x)), c = clamp(a, -0.55, 0.45), dx = a.sub(c), r = length(vec2(dx, b));
  const leke = r.div(0.62).pow(2).add(1).pow(-1.25), genis = r.div(0.8).pow(2).add(1).pow(-1.7);
  // Çatlak: demir çevresi hücrelere bölünür, her hücrede dışa giden kırık bir yol; saniyede 24 kez yeniden seçilir
  const uc = step(1e-3, abs(dx)), hc = c.add(atan(dx, abs(b)).mul(0.32)).div(0.16).add(step(0, b).mul(41)), hn = floor(hc);
  const h1 = karma2(vec2(hn, G.adim)), h2 = karma2(vec2(hn.add(13.7), G.adim.add(5.1)));
  const yol = texture(gd, vec2(r.mul(0.8).add(h1.mul(3.7)), hn.mul(0.131).add(G.adim.mul(0.317)))).level(0), sap = yol.g.sub(0.5).mul(1.1).add(yol.b.sub(0.5).mul(0.6));
  const uz = abs(fract(hc).sub(0.5).add(sap)).mul(0.16).mul(mix(float(1), max(r.div(0.32), 1), uc)), boyu = h1.mul(h1).mul(0.8).add(0.2).mul(G.dol.z);
  const yay = can(uz, 0.013).add(can(uz, 0.05).mul(0.28)).mul(step(G.dol.w, h2)).mul(float(1).sub(smoothstep(boyu.mul(0.45), boyu, r))).mul(G.dol.y);
  // Turboda ışık iki demirin arkasında uzar
  const geri = dot(q, G.gidis).negate().sub(0.3), b2 = dot(q, vec2(G.gidis.y.negate(), G.gidis.x));
  const hat = abs(b2).sub(YARI).div(0.13).pow(2).add(1).pow(-1.1).mul(0.75).add(can(b2, 1).mul(0.3)), tl = smoothstep(-1, 0.1, geri).mul(exp(max(geri, 0).div(G.tur.y).negate())).mul(hat).mul(G.tur.x);
  const sicak = mix(float(0.08), float(0.38), A.gece), dl = leke.mul(G.dol.x), cl = genis.mul(G.cak);
  let renk = G.dolRenk.mul(dl.mul(kar)).add(mix(G.dolRenk, vec3(1), sicak).mul(yay).mul(2.4)).add(G.turRenk.mul(tl.mul(kar))).add(G.cakRenk.mul(cl.mul(puruz))), ort = dl.mul(0.85).add(yay).add(tl.mul(0.75)).add(cl.mul(0.45));
  for (const [H, R] of G.halka) {
    const p = q.sub(H.xy), rr = length(p), n = texture(gd, p.div(rr.add(1e-3)).mul(0.5)).level(0), x = rr.sub(H.z.mul(n.r.sub(0.5).mul(0.16).add(1)));
    const on = exp(x.div(R.w).pow(2).negate()).mul(smoothstep(0.22, 0.5, n.g).mul(0.75).add(0.25)).mul(H.w), ic = exp(min(x, 0).div(R.w.mul(7))).mul(step(x, 0)).mul(smoothstep(0.3, 0.72, n.b)).mul(0.5).mul(H.w), m = max(on, ic);
    renk = renk.add(R.xyz.mul(m).mul(1.25)).add(vec3(1).mul(on).mul(sicak.mul(0.35))); ort = ort.add(m.mul(0.95));
  }
  const kenar = float(1).sub(smoothstep(5.3, 6.3, length(q))), m = isikMalzeme();
  m.colorNode = vec4(renk.mul(kenar).mul(mix(float(1), float(0.55), A.gece)), clamp(ort, 0, 0.92).mul(kenar).mul(mix(float(1), float(0.25), A.gece)));
  // Işın üzerinde kameraya çek: ekrandaki yeri değişmez, karla çakışmaz
  m.positionNode = positionGeometry.add(cameraPosition.sub(positionGeometry).mul(0.012));
  return agYap(g, m, 2);
}
/** Demirlerin ucundan uzanan iki ışık kuyruğu: kameraya dönük şerit, ince öz ve telli hale */
function kuyrukKur(): THREE.Mesh {
  const g = new THREE.BufferGeometry(), n = 2 * KN * 2, ix: number[] = []; oz(g, 'position', n, 3); oz(g, 'kT', n, 4); oz(g, 'kB', n, 4); // teğet, taraf · doğuş, güç, boyuna metre, demir
  for (let j = 0; j < 2; j++) for (let i = 0; i < KN - 1; i++) { const a = (j * KN + i) * 2; ix.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); }
  g.setIndex(ix);
  const kT = attribute('kT', 'vec4'), kB = attribute('kB', 'vec4'), t = U.saat.sub(kB.x).div(G.tur.z).clamp(0, 1);
  const W = exp(t.mul(-7)).mul(0.085).add(0.05).mul(float(1).sub(t.mul(0.6))).mul(step(0.004, kB.y)).mul(step(t, 0.999));
  const yanD = normalize(cross(kT.xyz, cameraPosition.sub(positionGeometry)).add(vec3(0, 1e-5, 0))), yer = positionGeometry.add(yanD.mul(kT.w.mul(W))), m = isikMalzeme();
  m.positionNode = yer.add(cameraPosition.sub(yer).mul(0.012));
  const e = varying(kT.w), v = varying(vec4(t, W, kB.y, kB.z)), dm = varying(kB.w), x = v.x, son = float(1).sub(x).pow(1.4).mul(v.z);
  const hl = texture(ortakGurultu(), vec2(v.w.mul(0.16).sub(U.saat.mul(0.9)), e.mul(0.11).add(dm.mul(0.43)))), tel = smoothstep(0.42, 0.75, hl.g), ozu = can(e.mul(v.y), 0.013), hale = float(1).sub(e.mul(e)).max(0).pow(2), jet = exp(x.mul(-14));
  const I = ozu.mul(2.6).add(hale.mul(tel.mul(1.1).add(0.25))).mul(jet.mul(1.5).add(1));
  m.colorNode = vec4(mix(G.turRenk, vec3(1), ozu.mul(mix(float(0.2), float(0.7), A.gece)).mul(float(1).sub(x))).mul(I).mul(son).mul(1.5), clamp(ozu.mul(0.9).add(hale.mul(tel.mul(0.5).add(0.2))), 0, 1).mul(son).mul(mix(float(0.95), float(0.3), A.gece)).min(1));
  return agYap(g, m, 8);
}
/** Kenardaki hız çizgileri: gidiş ekseni çevresinde kameraya koşan ince iğneler */
function cizgiKur(): THREE.Mesh<THREE.InstancedBufferGeometry> {
  const g = new THREE.InstancedBufferGeometry(), r = rng(77), P: number[] = [], ix: number[] = [], cA = new Float32Array(CN * 4), cB = new Float32Array(CN * 2);
  for (let i = 0; i < 5; i++) { P.push(i / 4, -1, 0, i / 4, 1, 0); if (i < 4) { const a = i * 2; ix.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); } }
  for (let i = 0; i < CN; i++) {
    let X = 0, Y = -9; while (Y < -0.95 || (Y < -0.3 && Math.abs(X) < 1.7)) { const a = r() * 6.283, R = 1.25 + r() * 1.5; X = Math.cos(a) * R * 1.4; Y = Math.sin(a) * R * 0.85 + 0.1; }
    cA.set([X, Y, r(), 2.6 + r() * 1.8], i * 4); cB.set([0.9 + r() * 1.7, 0.35 + r() * r() * 0.65], i * 2);
  }
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); g.setAttribute('cA', new THREE.InstancedBufferAttribute(cA, 4)); g.setAttribute('cB', new THREE.InstancedBufferAttribute(cB, 2)); g.setIndex(ix); g.instanceCount = CN;
  const a = attribute('cA', 'vec4'), b = attribute('cB', 'vec2'), x = positionGeometry.x, uzk = mix(float(7.5), float(-1.5), fract(a.z.add(U.saat.mul(a.w)))).add(x.mul(b.x)).toVar();
  const yer = cameraPosition.add(G.yan.mul(a.x)).add(G.dik.mul(a.y)).add(G.eks.mul(uzk)), yanD = normalize(cross(G.eks, cameraPosition.sub(yer)).add(vec3(0, 1e-5, 0))), m = isikMalzeme();
  // Ekran ortası boş kalsın: eksenden açısal uzaklıkla belirir
  const gor = smoothstep(0.5, 1.05, length(vec2(a.x.mul(0.62), a.y)).div(max(uzk, 0.25))).mul(smoothstep(0, 0.45, x)).mul(float(1).sub(smoothstep(0.55, 1, x))).mul(b.y).mul(G.tur.w);
  m.positionNode = yer.add(yanD.mul(positionGeometry.y.mul(max(uzk, 0.3)).mul(b.y.mul(0.0016).add(0.0009))));
  const e = varying(positionGeometry.y), s = varying(gor).mul(float(1).sub(e.mul(e)).max(0));
  m.colorNode = vec4(mix(vec3(0.86, 0.94, 1), G.turRenk, 0.4).mul(s).mul(mix(float(1.5), float(1), A.gece)), s.mul(mix(float(0.75), float(0.3), A.gece)));
  return agYap(g, m, 10) as THREE.Mesh<THREE.InstancedBufferGeometry>;
}
/** Kıvılcım, kar bulutu, çakma ve kar tanesi tek çizimde. hC.z = tür × 2 + alfa: 0 kıvılcım, 1 bulut, 2 çakma, 3 tane */
function parcaKur(): Havuz {
  const h = new Havuz(KAP), [a, b, c, d, e] = ['hA', 'hB', 'hC', 'hD', 'hE'].map((n) => attribute(n, 'vec4'));
  const tur = floor(c.z.div(2)), esit = (n: number) => step(n - 0.5, tur).mul(step(tur, n + 0.5)), kiv = esit(0), bul = esit(1), cak = esit(2), tan = esit(3), kart = bul.add(cak), alfa = c.z.sub(tur.mul(2));
  const yas = U.saat.sub(a.w), canli = step(0, yas).mul(step(yas, b.w)), t = yas.div(b.w).clamp(0, 1), k = d.w, s = exp(k.mul(yas).negate()), E = float(1).sub(s).div(k), W = U.ruzgar.mul(kiv.add(cak).oneMinus().mul(0.4).add(0.1).mul(cak.oneMinus()));
  const p0 = a.xyz.add(b.xyz.sub(W).mul(E)).add(W.mul(yas)).sub(vec3(0, e.w.div(k).mul(yas.sub(E)), 0)).toVar(), h0 = b.xyz.sub(W).mul(s).add(W).sub(vec3(0, e.w.div(k).mul(float(1).sub(s)), 0)).toVar();
  // Kıvılcım kardan seker, kar tanesi gömülür
  const zemin = d.x.add(d.y.mul(p0.x.sub(a.x))).add(d.z.mul(p0.z.sub(a.z))), dy = p0.y.sub(zemin), alt = step(dy, 0).mul(kiv);
  const p = vec3(p0.x, mix(p0.y, zemin.sub(dy.mul(0.4)), alt), p0.z).toVar(), hiz = vec3(h0.x, mix(h0.y, h0.y.mul(-0.4), alt), h0.z), bag = hiz.sub(U.kamHiz.mul(0.7)), bh = length(bag).max(0.01), yon = bag.div(bh);
  const uzak = length(p.sub(cameraPosition)), ham = mix(c.x, c.y, t), boy = max(ham, uzak.mul(0.0011)), uzun = min(bh.mul(mix(float(0.007), float(0.024), kiv)), mix(float(0.1), float(0.46), kiv));
  const yanD = normalize(cross(yon, cameraPosition.sub(p)).add(vec3(0, 1e-5, 0))), g = positionGeometry;
  const serit = yon.mul(g.x.mul(uzun.add(boy.mul(2)))).add(yanD.mul(g.y.mul(boy).mul(2))).mul(max(step(-0.03, dy), kiv));
  const kb = mix(c.x, c.y, float(1).sub(float(1).sub(t).pow(2.2))), kY = max(p.y, zemin.add(kb.mul(0.2))), kartK = vec3(0, kY.sub(p.y).mul(bul), 0).add(U.sag.mul(g.x.mul(kb).mul(cak.mul(1.8).add(1)))).add(U.yuk.mul(g.y.mul(kb)));
  const aci = c.w.mul(6.283).add(yas.mul(c.w.sub(0.5)).mul(2.4)), vUV = varying(pufUV(uv(), aci, floor(c.w.mul(3.999)))), vA = varying(aci), oranU = varying(uzun.add(boy.mul(2)).div(boy.mul(2)));
  const sonme = float(1).sub(t.mul(t)), vR = varying(vec4(e.xyz, alfa.mul(mix(ham.div(boy).pow(1.3), 1, kart)).mul(mix(sonme, smoothstep(0, 0.07, t).mul(float(1).sub(smoothstep(0.3, 1, t))), bul)).mul(smoothstep(0.35, mix(float(1.2), float(3), bul), uzak)))), vT = varying(vec4(t, kiv, bul, cak)), vS = varying(vec3(tan, zemin, kb.max(0.02))), vY = varying(yas);
  const u = uv(), qx = u.x.sub(0.5).abs().mul(oranU).sub(oranU.sub(1).mul(0.5)).max(0), rr = length(vec2(qx, u.y.sub(0.5))), ozu = can(rr, 0.17), hale = float(1).sub(smoothstep(0.08, 0.5, rr)), ucu = u.x.pow(1.5).mul(0.88).add(0.12);
  const kI = ozu.mul(1.7).add(hale.mul(0.55)).mul(ucu).mul(vT.y).mul(vR.w), cu = u.sub(0.5).mul(2), cr = length(cu), cI = can(cr, 0.26).mul(0.7).add(exp(abs(cu.y).mul(-34)).mul(exp(abs(cu.x).mul(-3.4))).mul(0.8)).mul(smoothstep(-0.02, 0.09, positionWorld.y.sub(vS.y))).mul(float(1).sub(smoothstep(0.75, 1, cr))).mul(vT.w).mul(vR.w);
  const D = texture(pufDoku(), vUV), yirt = vT.x.mul(0.5).mul(D.a.add(0.3)).add(D.a.sub(0.5).mul(0.22)).max(0), kes = smoothstep(-0.02, 0.3, positionWorld.y.sub(vS.y).div(vS.z)), bA = float(1).sub(exp(D.b.sub(yirt).max(0).mul(-2.6))).mul(kes).mul(vT.z).mul(vR.w), tA = hale.mul(vS.x).mul(vR.w), kA = bA.add(tA);
  const cs = T.cos(vA), sn = T.sin(vA), n0 = D.xy.mul(2).sub(1), n2 = vec2(n0.x.mul(cs).add(n0.y.mul(sn)), n0.y.mul(cs).sub(n0.x.mul(sn))), m = new IsikMalzeme(KARISIM), kr = vec3(0.9, 0.92, 0.95), gecir = exp(D.b.mul(-2.3));
  m.positionNode = p.add(mix(serit, kartK, kart).mul(canli)); m.normalNode = mix(vec3(0, 0.6, 0.8), normalize(vec3(n2, float(1).sub(dot(n2, n2)).max(0.05).sqrt())), vT.z);
  m.colorNode = vec4(1, 1, 1, kA.add(kI.mul(0.9).add(cI.mul(0.35)).mul(mix(float(1), float(0.25), A.gece))).clamp(0, 1));
  m.yanit = ({ L }) => { const w = dot(normalView, L).mul(0.5).add(0.5); return kr.mul(kA).mul(w.mul(w).mul(0.36).add(0.07).add(ileri().mul(mix(float(1), gecir, vT.z)).mul(2.4))); };
  m.ortam = kr.mul(vec3(1.02, 1.08, 1.2)).mul(kA).mul(vS.x.mul(0.7).add(1)); // tane gölgede karın önünde koyu benek gibi durmasın
  // Patlayan kar ilk anda turbonun ışığıyla boyanır
  m.ek = mix(vR.xyz, vec3(1), ozu.mul(mix(float(0.03), float(0.32), A.gece)).mul(vT.y)).mul(kI).mul(2.6).add(mix(vR.xyz, vec3(1), can(cr, 0.16).mul(0.6)).mul(cI).mul(2.4)).add(vR.xyz.mul(kA).mul(exp(vY.mul(-9))).mul(mix(float(0.7), float(0.4), A.gece))).add(kr.mul(kA).mul(lambaIsigi(positionWorld)).mul(0.6));
  h.mesh = agYap(h.geo, m, 9); h.mesh.receiveShadow = true;
  return h;
}

/** Turbo görselleri: dolarken demirlerden kademe renginde kıvılcım ve karda elektrik, bırakışta çakma, halka ve kar patlaması, sürerken ışık kuyruğu ve hız çizgileri. */
export class TurboEfekt {
  grup = new THREE.Group();
  private r = rng(1414); private h = parcaKur(); private yer = yerKur(); private kuy = kuyrukKur(); private ciz = cizgiKur();
  private o = 1; private kare = 0; private t = 0; private sonT = -9; private bD = 0; private bS = 0;
  private dol = 0; private dolKad = 0; private sur = 0; private surKad = 1; private kg = 0; private cak = 0; private cg = 0;
  private px = 0; private pz = 0; private gv = 0; private yol = 0; private zy = 0; private gx = 0; private gz = 0;
  private iz = new Float32Array(KN * OZ); /** x, z, doğuş, ömür, yarıçap, kademe, güç, kalınlık */ private hal = new Float32Array(3 * 8); private hs = 0;
  private bitis = new Float32Array(KAP); private bn = 0; private saat = 0;
  /** Denetim: şu an yaşayan parça sayısı */
  canliSayi() { let n = 0; for (const b of this.bitis) if (b > this.saat) n++; return n; }
  constructor() { this.grup.name = 'turbo'; this.grup.add(this.yer, this.kuy, this.h.mesh, this.ciz); }
  oranAyarla(o: number) { this.o = o; this.ciz.geometry.instanceCount = Math.round(CN * kis(o, 0.4, 1)); }
  sifirla() { this.h.temizle(); this.bitis.fill(0); this.iz.fill(0); this.hal.fill(0); this.dol = this.dolKad = this.sur = this.kg = this.cak = this.cg = this.bD = this.bS = 0; this.sonT = -9; }
  private zemin(d: KizakDurum) { this.zy = yukseklik(d.x, d.z); this.gx = (yukseklik(d.x + 0.7, d.z) - yukseklik(d.x - 0.7, d.z)) / 1.4; this.gz = (yukseklik(d.x, d.z + 0.7) - yukseklik(d.x, d.z - 0.7)) / 1.4; }
  /** tur 0 kıvılcım, 1 bulut, 2 çakma, 3 tane. y: yerden yükseklik */
  private p(d: KizakDurum, tur: number, sv: number, x: number, y: number, z: number, vx: number, vy: number, vz: number, om: number, b0: number, b1: number, alfa: number, surt: number, yer: number) {
    const c = RENK[sv], u = tur === 0 && this.r() < 0.36 ? 3 : 0, zy = this.zy + this.gx * (x - d.x) + this.gz * (z - d.z);
    this.h.dogur(this.t, x, zy + y, z, vx, vy, vz, om, b0, b1, tur * 2 + alfa, this.r(), zy, this.gx, this.gz, surt, c[u], c[u + 1], c[u + 2], yer); this.sonT = this.t;
    this.bitis[this.bn] = this.saat + om; this.bn = (this.bn + 1) % KAP;
  }
  private halka(d: KizakDurum, sv: number, gec: number, omur: number, R: number, guc: number, kalin: number) { const o = this.hs * 8, H = this.hal; this.hs = (this.hs + 1) % 3; H[o] = d.x; H[o + 1] = d.z; H[o + 2] = this.t + gec; H[o + 3] = omur; H[o + 4] = R; H[o + 5] = sv; H[o + 6] = guc; H[o + 7] = kalin; }
  private cakma(d: KizakDurum, sv: number, guc: number, boy: number) {
    const c = RENK[sv], g = this.gv, h = d.hareketYonu; this.cak = Math.max(this.cak, guc); G.cakRenk.value.set(c[0], c[1], c[2]);
    this.p(d, 2, sv, d.x - Math.sin(d.burun) * 0.62, 0.07, d.z + Math.cos(d.burun) * 0.62, Math.sin(h) * g, 0, -Math.cos(h) * g, 0.13 + guc * 0.05, boy, boy * 0.55, 0.95, 0.02, 0);
  }
  /** Kademe doldu: kızağın çevresine yassı kıvılcım tacı */
  private kademe(d: KizakDurum, sv: number) {
    const r = this.r, fx = Math.sin(d.hareketYonu) * this.gv, fz = -Math.cos(d.hareketYonu) * this.gv;
    this.halka(d, sv, 0, 0.34, 0.95 + 0.3 * sv, 0.9, 0.034); this.cakma(d, sv, 0.4 + 0.08 * sv, 0.5 + 0.08 * sv);
    for (let i = 0, n = (18 + 10 * sv) * this.o; i < n; i++) { const a = r() * 6.283, q = 2.4 + r() * 3.4, cx = Math.cos(a), cz = Math.sin(a); this.p(d, 0, sv, d.x + cx * 0.3, 0.04, d.z + cz * 0.3, fx * 0.94 + cx * q, 0.4 + r() * 2, fz * 0.94 + cz * q, 0.16 + r() * 0.2, 0.005 + r() * 0.006, 0.003, 0.95, 1.6, 7); }
  }
  /** Bırakış: iki yana açılan kar kanadı, geriye savrulan kıvılcım, halka ve çakma */
  private birak(d: KizakDurum, sv: number) {
    const r = this.r, o = this.o, g = this.gv, eksik = d.hiz - g, fx = Math.sin(d.hareketYonu), fz = -Math.cos(d.hareketYonu), rx = -fz, rz = fx, c = RENK[sv]; G.dolRenk.value.set(c[0], c[1], c[2]); this.dolKad = sv; this.surKad = sv;
    this.halka(d, sv, 0, 0.42 + 0.03 * sv, 2.1 + 0.85 * sv, 1, 0.05); if (sv > 1) this.halka(d, sv, 0.07, 0.4, 1.3 + 0.55 * sv, 0.65, 0.032); this.cakma(d, sv, 1, 0.75 + 0.12 * sv);
    const at = (tur: number, n: number, il0: number, il1: number, y0: number, y1: number, yk: number, om0: number, om1: number, b0: number, b1: number, b2: number, al: number, surt: number, yer: number) => {
      for (let i = 0; i < n; i++) {
        const t = i & 1 ? 1 : -1, il = d.hiz * (il0 + r() * il1) - eksik, y = t * (y0 + r() * y1), al0 = 0.3 + r() * 0.4, u = r(), b = b0 + r() * b1;
        this.p(d, tur, sv, d.x + rx * t * 0.2 - fx * al0, 0.05, d.z + rz * t * 0.2 - fz * al0, fx * il + rx * y, 0.4 + u * u * yk, fz * il + rz * y, om0 + r() * om1, b, tur === 1 ? b + 0.45 + r() * b2 : b * 0.6, al, surt, yer);
      }
    };
    at(1, (10 + 7 * sv) * o, 0.34, 0.34, 1.4, 3.4, 2.4, 0.42, 0.45, 0.26, 0.14, 0.95, 0.72, 2.4, 2.2); at(3, (34 + 26 * sv) * o, 0.25, 0.5, 0.5, 4.6, 3.6, 0.4, 0.45, 0.005, 0.009, 0, 0.95, 1.1, 9.81); at(0, (30 + 26 * sv) * o, 0.2, 0.55, 0.3, 3.6, 3.4, 0.18, 0.3, 0.005, 0.007, 0, 1, 1.4, 7);
  }
  private akis(d: KizakDurum, dt: number, sv: number, dolus: boolean, n0: number) {
    const r = this.r, v = d.hiz, g = this.gv, fx = Math.sin(d.hareketYonu), fz = -Math.cos(d.hareketYonu), bx = Math.sin(d.burun), bz = -Math.cos(d.burun), rx = -bz, rz = bx;
    const f = Math.sin(d.burun - d.hareketYonu), dis = Math.abs(f) > 0.03 ? -Math.sign(f) : -d.kaymaYonu || 1, n = Math.floor(n0);
    for (let i = 0; i < n; i++) {
      const q = ((i + r()) / n) * dt * g, ta = r() < (dolus ? 0.72 : 0.5) ? dis : -dis, al = dolus ? 0.2 - r() * 0.75 : -ARKA, X = d.x + rx * YARI * ta + bx * al - fx * q, Z = d.z + rz * YARI * ta + bz * al - fz * q, u = r(), w = r();
      // Yarısı kar perdesinin dışına, geriye savrulur; yoksa gündüz tozun içinde kaybolur
      const geriye = dolus && r() < 0.5, geri = 1.2 + r() * (geriye ? 0.62 : dolus ? 0.42 : 0.6) * v, yan = geriye ? -dis * (w * 3.4 - 0.7) : dolus ? dis * (0.3 + w * w * 4.4) + ta * 0.4 : ta * w * 1.1, yk = geriye ? 0.4 + u * 2.1 : dolus ? 0.6 + u * u * 3.8 : 0.2 + u * u * 1.8;
      this.p(d, 0, sv, X, 0.03, Z, fx * (g - geri) + rx * yan, yk, fz * (g - geri) + rz * yan, 0.15 + r() * (dolus ? 0.34 : 0.2), (dolus ? 0.0065 : 0.0045) + r() * (dolus ? 0.009 : 0.006), 0.004, sv ? 1 : 0.6, 2, 7);
    }
    return n0 - n;
  }
  private kuyruk(d: KizakDurum, dt: number, duran: boolean) {
    const I = this.iz, bx = Math.sin(d.burun), bz = -Math.cos(d.burun), fx = Math.sin(d.hareketYonu), fz = -Math.cos(d.hareketYonu), b = d.hiz * dt;
    if (duran) for (let i = 0; i < KN; i++) for (let j = 0; j < 6; j += 3) { const o = i * OZ + j; I[o] -= fx * b; I[o + 2] -= fz * b; I[o + 1] = yukseklik(I[o], I[o + 2]) + 0.05; }
    if (Math.hypot(d.x - bx * ARKA - (I[OZ] + I[OZ + 3]) / 2, d.z - bz * ARKA - (I[OZ + 2] + I[OZ + 5]) / 2) > 0.26) I.copyWithin(OZ, 0, (KN - 1) * OZ);
    for (let j = 0; j < 2; j++) { const s = j * 2 - 1, X = d.x - bz * YARI * s - bx * ARKA, Z = d.z + bx * YARI * s - bz * ARKA; I[j * 3] = X; I[j * 3 + 1] = d.havada ? d.y + 0.05 - Math.sin(d.egim) * ARKA - Math.sin(d.yalpa) * YARI * s : yukseklik(X, Z) + 0.05; I[j * 3 + 2] = Z; }
    this.yol += b; I[6] = this.t; I[7] = this.kg; I[8] = this.yol;
    const g = this.kuy.geometry, P = g.attributes.position as THREE.BufferAttribute, kT = g.attributes.kT as THREE.BufferAttribute, kB = g.attributes.kB as THREE.BufferAttribute, p = P.array, q = kT.array, w = kB.array;
    for (let j = 0, v = 0; j < 2; j++) for (let i = 0; i < KN; i++) {
      const o = i * OZ, on = Math.max(0, i - 1) * OZ + j * 3, ar = Math.min(KN - 1, i + 1) * OZ + j * 3, tx = I[on] - I[ar], ty = I[on + 1] - I[ar + 1], tz = I[on + 2] - I[ar + 2], l = Math.hypot(tx, ty, tz) || 1;
      for (let s = -1; s < 2; s += 2, v++) { p[v * 3] = I[o + j * 3]; p[v * 3 + 1] = I[o + j * 3 + 1]; p[v * 3 + 2] = I[o + j * 3 + 2]; q[v * 4] = tx / l; q[v * 4 + 1] = ty / l; q[v * 4 + 2] = tz / l; q[v * 4 + 3] = s; w[v * 4] = I[o + 6]; w[v * 4 + 1] = I[o + 7]; w[v * 4 + 2] = I[o + 8]; w[v * 4 + 3] = j; }
    }
    P.needsUpdate = kT.needsUpdate = kB.needsUpdate = true;
  }
  private yerDose(d: KizakDurum) {
    const a = this.yer.geometry.attributes.position as THREE.BufferAttribute, p = a.array, x0 = (Math.round(d.x / HUCRE) - (YN - 1) / 2) * HUCRE, z0 = (Math.round(d.z / HUCRE) - (YN - 1) / 2) * HUCRE;
    for (let j = 0, o = 0; j < YN; j++) for (let i = 0; i < YN; i++) { const X = x0 + i * HUCRE, Z = z0 + j * HUCRE; p[o++] = X; p[o++] = yukseklik(X, Z) + 0.015; p[o++] = Z; }
    a.needsUpdate = true; G.konum.value.set(d.x, d.z); G.kok.value.set(Math.floor(d.x / 64) * 64, Math.floor(d.z / 64) * 64);
  }
  guncelle(k: Kare, dt: number) {
    if (k.duraklatildi) return; this.saat += dt;
    const d = k.d, t = this.t = U.saat.value, o = this.o, fx = Math.sin(d.hareketYonu), fz = -Math.cos(d.hareketYonu), yum = (h: number) => 1 - Math.exp(-dt * h);
    const b = d.hiz * dt, duran = b > 0.02 && (d.x - this.px) * fx + (d.z - this.pz) * fz < b * 0.2; // denetim pozunda kızak yerinde sayar
    this.px = d.x; this.pz = d.z; this.gv = duran ? 0 : d.hiz; this.zemin(d);
    this.cak *= Math.exp(-dt * 11);
    for (let i = 0; i < k.olaylar.length; i++) { const e = k.olaylar[i], sv = kis(Math.round(e.deger), 1, 3); if (e.tur === 'sarj') this.kademe(d, sv); else if (e.tur === 'turbo') this.birak(d, sv); }
    const acik = !d.kaza && !d.bitti, s = acik ? d.sarj : 0, sv = Math.min(3, Math.floor(s)), hD = s < 0.02 ? 0 : sv ? 0.72 + 0.28 * Math.min(1, s - sv + (sv > 2 ? 1 : 0)) : 0.4 * s;
    if (hD > 0) this.dolKad = sv; this.dol += (hD - this.dol) * yum(hD > this.dol ? 22 : 10);
    const ta = acik && d.turbo > 0 && d.turboGuc > 0 ? kis(d.turbo / 0.2, 0.3, 1) : 0; if (ta) this.surKad = d.turboGuc; const tk = this.surKad;
    this.sur += (ta - this.sur) * yum(ta > this.sur ? 26 : 6); this.kg += (ta - this.kg) * yum(ta > this.kg ? 40 : 16); this.cg += (ta * (0.5 + 0.17 * tk) - this.cg) * yum(ta ? 12 : 4.5);
    if (hD > 0 && !d.havada && d.hiz > 3) this.bD = this.akis(d, dt, sv, true, this.bD + dt * o * KIVILCIM[sv] * (sv ? 1 : s)); if (ta && !d.havada) this.bS = this.akis(d, dt, tk, false, this.bS + dt * o * (40 + 26 * tk));
    // Uniform'lar
    const tit = 0.84 + 0.16 * Math.sin(t * 61) * Math.sin(t * 37 + 1.3), hv = d.havada ? Math.exp(-Math.max(0, d.y - this.zy) * 1.6) : 1, c = RENK[this.dolKad], q = RENK[tk], R = G.dolRenk.value as THREE.Vector3, yR = yum(30);
    if (hD > 0) R.set(R.x + (c[0] - R.x) * yR, R.y + (c[1] - R.y) * yR, R.z + (c[2] - R.z) * yR);
    G.turRenk.value.set(q[0], q[1], q[2]); G.burun.value.set(Math.sin(d.burun), -Math.cos(d.burun)); G.gidis.value.set(fx, fz); G.adim.value = Math.floor(t * 24) % 997; G.cak.value = this.cak * 0.95;
    G.dol.value.set(this.dol * LEKE[this.dolKad] * tit * hv, (this.dol * (this.dolKad ? 1 : 0.35) + this.cak) * hv, ERIM[this.dolKad] + this.cak * 0.9, 0.74 - 0.11 * this.dolKad - this.cak * 0.15); G.tur.value.set(this.sur * (0.75 + 0.15 * tk) * tit * hv, 1.3 + 0.45 * tk, OMUR[tk], this.cg);
    let hl = false; const H = this.hal;
    for (let i = 0; i < 3; i++) {
      const j = i * 8, y = (t - H[j + 2]) / (H[j + 3] || 1), [a, e] = G.halka[i], var_ = H[j + 3] > 0 && y < 1; if (var_) hl = true;
      if (!var_ || y < 0) { a.value.w = 0; continue; }
      // Halka kızakla birlikte gider, ömrü boyunca hafifçe geride kalır; böylece kamera içinden geçer
      const m = this.gv * dt * 0.86, z = RENK[H[j + 5]]; H[j] += fx * m; H[j + 1] += fz * m;
      a.value.set(H[j] - d.x, H[j + 1] - d.z, 0.25 + H[j + 4] * (1 - Math.pow(1 - y, 2.6)), H[j + 6] * Math.pow(1 - y, 1.3)); e.value.set(z[0], z[1], z[2], H[j + 7] * (1.15 - 0.55 * y));
    }
    const isin = ++this.kare < 90, yA = isin || hl || this.dol > 0.004 || this.sur > 0.004 || this.cak > 0.004, kA = isin || this.sur > 0.002;
    this.yer.visible = yA; if (yA) this.yerDose(d);
    this.kuy.visible = kA; this.kuyruk(d, dt, duran);
    if ((this.ciz.visible = isin || this.cg > 0.01)) { const e = (yukseklik(d.x + fx * 3, d.z + fz * 3) - yukseklik(d.x - fx * 3, d.z - fz * 3)) / 6; G.eks.value.set(fx, e, fz).normalize(); G.yan.value.set(-fz, 0, fx); G.dik.value.crossVectors(G.yan.value, G.eks.value); }
    this.h.mesh.visible = isin || t - this.sonT < 1.2; this.h.yukle();
  }
}
