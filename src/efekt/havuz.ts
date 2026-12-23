import * as THREE from 'three/webgpu';
import { IsikMalzeme, ileri, lambaIsigi, pufMalzeme, pufUV, T, U } from './ortak';
const { attribute, cameraPosition, cross, exp, float, length, max, min, mix, normalize, positionGeometry, positionWorld, smoothstep, step, uv, varying, vec2, vec3, vec4 } = T;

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
    this.tampon = new THREE.InstancedInterleavedBuffer(this.veri, ADIM); this.tampon.setUsage(THREE.DynamicDrawUsage);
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
/** Büyük, kabarık bulutçuklar */
export function pufHavuzu(kap: number): Havuz {
  const h = new Havuz(kap), y = yorunge();
  const boy = mix(y.c.x, y.c.y, float(1).sub(float(1).sub(y.t).pow(2.2))).mul(y.canli);
  const merkez = vec3(y.p.x, max(y.p.y, y.zemin.add(boy.mul(0.2))), y.p.z), uzak = length(merkez.sub(cameraPosition));
  const yakin = smoothstep(0.7, 3.2, uzak);
  const konum = merkez.add(U.sag.mul(positionGeometry.x.mul(boy))).add(U.yuk.mul(positionGeometry.y.mul(boy)));
  const aci = y.c.w.mul(6.283).add(y.yas.mul(y.c.w.sub(0.5)).mul(2.4));
  const vAci = varying(aci), vUV = varying(pufUV(uv(), aci, T.floor(y.c.w.mul(3.999))));
  const vT = varying(vec4(y.e.xyz, y.t)), vG = varying(vec3(y.c.z.mul(yakin).mul(smoothstep(0, 0.08, y.t)).mul(float(1).sub(smoothstep(0.35, 1, y.t))), y.zemin, boy.max(0.02)));
  // Kar yüzeyiyle yumuşak kesişim: zemin düzlemi doğuşta CPU'dan gelir, derinlik kopyası gerekmez
  const kesis = smoothstep(-0.02, 0.3, positionWorld.y.sub(vG.y).div(vG.z));
  const m = pufMalzeme({ konum, uv: vUV, aci: vAci, renk: vT.xyz, yirt: vT.w, guc: vG.x.mul(kesis), parilti: 1.15 });
  h.mesh = new THREE.Mesh(h.geo, m); h.mesh.frustumCulled = false; h.mesh.receiveShadow = true; h.mesh.renderOrder = 6;
  return h;
}
/** Uçuşan ince taneler; hız yönünde uzar, güneşe karşı kıvılcımlanır */
export function taneHavuzu(kap: number): Havuz {
  const h = new Havuz(kap), y = yorunge();
  const uzak = length(y.p.sub(cameraPosition)), ham = mix(y.c.x, y.c.y, y.t), boy = max(ham, uzak.mul(0.0011));
  const bag = y.hiz.sub(U.kamHiz.mul(0.35)), bh = length(bag).max(0.01), yon = bag.div(bh), uzun = min(bh.mul(0.0075), 0.13);
  const yan = normalize(cross(yon, cameraPosition.sub(y.p)).add(vec3(0, 1e-4, 0)));
  const var_ = y.canli.mul(step(y.zemin.sub(0.03), y.p.y));
  const konum = y.p.add(yon.mul(positionGeometry.x.mul(uzun.add(boy.mul(2))))).add(yan.mul(positionGeometry.y.mul(boy).mul(2))).mul(var_).add(cameraPosition.mul(float(1).sub(var_)));
  const oranU = varying(uzun.add(boy.mul(2)).div(boy.mul(2)));
  const kis = T.sin(y.c.w.mul(97).add(y.yas.mul(y.c.w.mul(30).add(14)))).mul(0.5).add(0.5).pow(6);
  const v = varying(vec4(y.e.xyz, y.c.z.mul(ham.div(boy).pow(1.4)).mul(float(1).sub(smoothstep(0.55, 1, y.t))).mul(smoothstep(0.4, 1.4, uzak)).div(uzun.div(boy.mul(2)).mul(0.16).add(1)))), vk = varying(kis);
  const m = new IsikMalzeme({ transparent: true, depthWrite: false });
  const q = vec2(uv().x.sub(0.5).abs().mul(oranU).sub(oranU.sub(1).mul(0.5)).max(0), uv().y.sub(0.5));
  const alfa = float(1).sub(smoothstep(0.12, 0.5, length(q))).mul(v.w);
  m.positionNode = konum; m.normalNode = vec3(0, 0.6, 0.8); m.colorNode = vec4(v.xyz, alfa);
  m.yanit = () => v.xyz.mul(ileri(18).mul(vk.mul(3.4).add(0.8)).add(0.17));
  m.ortam = v.xyz; m.ek = v.xyz.mul(lambaIsigi(positionWorld)).mul(vk.add(0.6));
  h.mesh = new THREE.Mesh(h.geo, m); h.mesh.frustumCulled = false; h.mesh.receiveShadow = true; h.mesh.renderOrder = 7;
  return h;
}
