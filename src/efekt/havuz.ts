import * as THREE from 'three/webgpu';
import { havaKari, IsikMalzeme, T, U } from './ortak';
import { tozDoku } from './puskurme-doku';
const { attribute, cameraPosition, cross, dot, exp, float, floor, fract, length, max, min, mix, normalize, positionGeometry, positionWorld, sin, smoothstep, step, texture, uv, varying, vec2, vec3, vec4 } = T;

const ADIM = 20;
/** Halka tampon: CPU yalnız doğuş verisi yazar, hareket kapalı formülle vertex aşamasında çözülür. */
export class Havuz {
  geo = new THREE.InstancedBufferGeometry();
  veri: Float32Array; private tampon: THREE.InstancedInterleavedBuffer;
  private bas = 0; private ilk = -1; private yeni = 0; sinir: number;
  mesh!: THREE.Mesh;
  constructor(public kap: number) {
    this.sinir = kap; this.veri = new Float32Array(kap * ADIM);
    for (let i = 0; i < kap; i++) this.veri[i * ADIM + 3] = -1e4;
    this.tampon = new THREE.InstancedInterleavedBuffer(this.veri, ADIM); // DynamicDrawUsage yok: three 0.188 böyle tamponu her geçişte baştan yükler, yayinla() aralığı boşa giderdi.
    this.geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0]), 3));
    this.geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]), 2)); this.geo.setIndex([0, 1, 2, 0, 2, 3]);
    ['hA', 'hB', 'hC', 'hD', 'hE'].forEach((n, i) => this.geo.setAttribute(n, new THREE.InterleavedBufferAttribute(this.tampon, 4, i * 4)));
    this.geo.instanceCount = kap;
  }
  /** Çok parametre: çağrı başına nesne oluşmasın diye. zy: zemin kotu, gx/gz: zemin eğimi */
  dogur(t: number, x: number, y: number, z: number, vx: number, vy: number, vz: number, omur: number, b0: number, b1: number, alfa: number, tohum: number, zy: number, gx: number, gz: number, surt: number, r: number, g: number, b: number, yer: number) {
    const v = this.veri, o = this.bas * ADIM;
    v[o] = x; v[o + 1] = y; v[o + 2] = z; v[o + 3] = t; v[o + 4] = vx; v[o + 5] = vy; v[o + 6] = vz; v[o + 7] = omur;
    v[o + 8] = b0; v[o + 9] = b1; v[o + 10] = alfa; v[o + 11] = tohum; v[o + 12] = zy; v[o + 13] = gx; v[o + 14] = gz; v[o + 15] = surt;
    v[o + 16] = r; v[o + 17] = g; v[o + 18] = b; v[o + 19] = yer;
    if (this.ilk < 0) this.ilk = this.bas;
    this.yeni++; this.bas = (this.bas + 1) % this.sinir;
  }
  yukle() {
    if (!this.yeni) return;
    const t = this.tampon;
    if (this.yeni >= this.sinir) t.addUpdateRange(0, this.sinir * ADIM);
    else if (this.ilk + this.yeni <= this.sinir) t.addUpdateRange(this.ilk * ADIM, this.yeni * ADIM);
    else { t.addUpdateRange(this.ilk * ADIM, (this.sinir - this.ilk) * ADIM); t.addUpdateRange(0, (this.ilk + this.yeni - this.sinir) * ADIM); }
    t.needsUpdate = true; this.ilk = -1; this.yeni = 0;
  }
  temizle() { for (let i = 0; i < this.kap; i++) this.veri[i * ADIM + 3] = -1e4; this.tampon.clearUpdateRanges(); this.tampon.addUpdateRange(0, this.veri.length); this.tampon.needsUpdate = true; this.bas = 0; this.ilk = -1; this.yeni = 0; }
  boyut(n: number) { this.sinir = Math.min(this.kap, Math.round(n)); this.geo.instanceCount = this.sinir; this.bas %= this.sinir; this.ilk = -1; this.yeni = 0; }
}
/** Doğrusal sürtünmeli kapalı yörünge: rüzgâra göre hız sönümü + limit düşüş hızı */
function yorunge() {
  const a = attribute('hA', 'vec4'), b = attribute('hB', 'vec4'), c = attribute('hC', 'vec4'), d = attribute('hD', 'vec4'), e = attribute('hE', 'vec4');
  const yas = U.saat.sub(a.w), canli = step(0, yas).mul(step(yas, b.w)), t = yas.div(b.w).clamp(0, 1), k = d.w, s = exp(k.mul(yas).negate());
  const E = float(1).sub(s).div(k), W = U.ruzgar.mul(0.55), g = e.w;
  const p = a.xyz.add(b.xyz.sub(W).mul(E)).add(W.mul(yas)).sub(vec3(0, g.div(k).mul(yas.sub(E)), 0)).toVar();
  const hiz = b.xyz.sub(W).mul(s).add(W).sub(vec3(0, g.div(k).mul(float(1).sub(s)), 0));
  const zemin = d.x.add(d.y.mul(p.x.sub(a.x))).add(d.z.mul(p.z.sub(a.z)));
  return { a, b, c, d, e, yas, canli, t, p, hiz, zemin };
}
/** Savrulan toz: hız yönüne yatık, yırtık kenarlı tül parçaları. Alfası düşük tutulur; tek tek değil, üst üste binince görünür. */
export function pufHavuzu(kap: number): Havuz {
  const h = new Havuz(kap), y = yorunge(), th = y.c.w, th2 = fract(th.mul(7.31));
  const boy = mix(y.c.x, y.c.y, float(1).sub(float(1).sub(y.t).pow(2.2))).mul(y.canli);
  const merkez = vec3(y.p.x, max(y.p.y, y.zemin.add(boy.mul(0.18))), y.p.z), uzak = length(merkez.sub(cameraPosition));
  // Doğuş hızının ekrandaki yönü: lifler savrulma boyunca uzanır, top gibi dönmez
  const sx = dot(y.b.xyz, U.sag), sy = dot(y.b.xyz, U.yuk), yatik = smoothstep(0.4, 3, length(vec2(sx, sy)));
  const aci = T.atan(sy, sx.add(1e-3)).add(th.sub(0.5).mul(mix(float(6.28), float(0.7), yatik))).add(y.yas.mul(th2.sub(0.5)).mul(0.9)), c = T.cos(aci), s = sin(aci);
  const kx = positionGeometry.x.mul(boy).mul(mix(float(1.15), float(1.75), yatik)), ky = positionGeometry.y.mul(boy).mul(0.82);
  const konum = merkez.add(U.sag.mul(kx.mul(c).sub(ky.mul(s)))).add(U.yuk.mul(kx.mul(s).add(ky.mul(c))));
  const no = floor(th.mul(3.999)), k0 = vec2(uv().x, mix(uv().y, float(1).sub(uv().y), step(0.5, th2))).clamp(0.01, 0.99).mul(0.5).add(vec2(T.mod(no, 2).mul(0.5), floor(no.div(2)).mul(0.5)));
  const vUV = varying(k0), vT = varying(vec4(y.e.xyz, y.t)), vD = varying(vec4(s, c.mul(float(1).sub(step(0.5, th2).mul(2))), positionGeometry.x.mul(s).add(positionGeometry.y.mul(c)).add(0.5), 0));
  const vG = varying(vec3(y.c.z.mul(smoothstep(1.4, 5, uzak)).mul(smoothstep(0, 0.1, y.t)).mul(float(1).sub(smoothstep(0.3, 1, y.t))), y.zemin, boy.max(0.02)));
  // Kar yüzeyiyle yumuşak kesişim: zemin düzlemi doğuşta CPU'dan gelir, derinlik kopyası gerekmez
  const kesis = smoothstep(-0.02, 0.26, positionWorld.y.sub(vG.y).div(vG.z)), d = texture(tozDoku(), vUV), kab = d.x.mul(2).sub(1).mul(vD.x).add(d.y.mul(2).sub(1).mul(vD.y));
  const esik = vT.w.mul(0.62).mul(d.a.mul(0.7).add(0.45)).add(d.a.sub(0.5).mul(0.12)).max(0), yog = d.b.sub(esik).max(0);
  const m = new IsikMalzeme({ transparent: true, depthWrite: false, fog: false });
  m.positionNode = konum; m.colorNode = vec4(vT.xyz, float(1).sub(exp(yog.mul(-2.6))).mul(vG.x).mul(kesis));
  havaKari(m, vT.xyz, exp(yog.mul(-1.5)), vD.z.mul(0.4).add(kab.mul(0.35)).add(d.b.mul(0.35)).clamp(0, 1), float(0.25));
  h.mesh = new THREE.Mesh(h.geo, m); h.mesh.name = 'puskurmeToz'; h.mesh.frustumCulled = false; h.mesh.receiveShadow = true; h.mesh.renderOrder = 6;
  return h;
}
/** Uçuşan ince taneler; hız yönünde uzar, güneşe karşı kıvılcımlanır */
export function taneHavuzu(kap: number): Havuz {
  const h = new Havuz(kap), y = yorunge();
  const uzak = length(y.p.sub(cameraPosition)), ham = mix(y.c.x, y.c.y, y.t), boy = max(ham, uzak.mul(0.00095));
  const bag = y.hiz.sub(U.kamHiz.mul(0.35)), bh = length(bag).max(0.01), yon = bag.div(bh), uzun = min(bh.mul(0.0042), 0.06);
  const yan = normalize(cross(yon, cameraPosition.sub(y.p)).add(vec3(0, 1e-4, 0)));
  const var_ = y.canli.mul(step(y.zemin.sub(0.03), y.p.y));
  const konum = y.p.add(yon.mul(positionGeometry.x.mul(uzun.add(boy.mul(2.4))))).add(yan.mul(positionGeometry.y.mul(boy).mul(2.4))).mul(var_).add(cameraPosition.mul(float(1).sub(var_)));
  const oranU = varying(uzun.add(boy.mul(2.4)).div(boy.mul(2.4)));
  const kis = sin(y.c.w.mul(97).add(y.yas.mul(y.c.w.mul(30).add(14)))).mul(0.5).add(0.5).pow(6);
  const v = varying(vec4(y.e.xyz, y.c.z.mul(ham.div(boy).pow(1.3)).mul(float(1).sub(smoothstep(0.6, 1, y.t))).mul(smoothstep(0.5, 1.7, uzak)).div(uzun.div(boy.mul(2.4)).mul(0.1).add(1)))), vk = varying(kis);
  const m = new IsikMalzeme({ transparent: true, depthWrite: false, fog: false });
  // Uçlara doğru sönen ince çizgi: dikdörtgen konfeti görünmez
  const q = vec2(uv().x.sub(0.5).abs().mul(oranU).sub(oranU.sub(1).mul(0.5)).max(0), uv().y.sub(0.5)), kuy = uv().x.sub(0.5).abs().mul(2);
  m.positionNode = konum; m.colorNode = vec4(v.xyz, exp(dot(q, q).mul(-13)).sub(0.04).max(0).mul(float(1).sub(kuy.mul(kuy).mul(0.55))).mul(v.w));
  havaKari(m, v.xyz.mul(vk.mul(0.5).add(0.95)), float(1), float(1), vk.mul(1.5).add(0.25));
  h.mesh = new THREE.Mesh(h.geo, m); h.mesh.name = 'puskurmeTane'; h.mesh.frustumCulled = false; h.mesh.receiveShadow = true; h.mesh.renderOrder = 7;
  return h;
}
