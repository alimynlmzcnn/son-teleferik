import * as THREE from 'three/webgpu';
import type { Kare } from '../contracts/sahne';
import type { KizakDurum } from '../contracts/types';
import { rng } from '../core/rng';
import { yukseklik } from '../track/arazi';
import { pufMalzeme, pufUV, T } from './ortak';
const { attribute, cameraPosition, cross, exp, float, length, mod, normalize, positionGeometry, smoothstep, step, uniform, uv, varying, vec2, vec3, vec4 } = T;

const SURE = 6, KIVILCIM = 2400, KAR = 260, KAGIT = 1100, CUBUK = 8;
// Zemin ızgarası bitiş noktasına göre: a ileri, b sağ (1 m aralık)
const A0 = -6, AN = 65, B0 = -16, BN = 33, MESALE_A = 8, MESALE_ARA = 8, MESALE_B = 4.3;
const RENK: [number, number, number][] = [[1, 0.16, 0.12], [1, 0.62, 0.08], [0.1, 0.85, 0.75], [0.62, 0.22, 1], [0.2, 0.5, 1], [0.35, 1, 0.25]];
const KAGIT_RENK = [0xd92b2b, 0xf2b01e, 0x127f8c, 0xe8e2d4, 0x6a3fb0, 0x1f5fd0].map((h) => new THREE.Color(h));
const ALTIN = new THREE.Color(0xf0b429);
const _v = new THREE.Vector3(), _p = new THREE.Vector3(), _o = new THREE.Vector3(), _e = new THREE.Vector3(), _q = new THREE.Quaternion(), _m = new THREE.Matrix4();
const SIFIR = new THREE.Matrix4().makeScale(0, 0, 0);

/** Örnek başına üç vec4 taşıyan kart yığını; veri CPU'da yazılır */
function kartlar(kap: number) {
  const g = new THREE.InstancedBufferGeometry(), veri = new Float32Array(kap * 12), tampon = new THREE.InstancedInterleavedBuffer(veri, 12);
  tampon.setUsage(THREE.DynamicDrawUsage);
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0]), 3));
  g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]), 2)); g.setIndex([0, 1, 2, 0, 2, 3]);
  ['iA', 'iB', 'iC'].forEach((n, i) => g.setAttribute(n, new THREE.InterleavedBufferAttribute(tampon, 4, i * 4)));
  g.instanceCount = kap;
  return { g, veri, tampon };
}
/** CPU parçacıkları: konum, hız, yaş, ömür, boy, sürtünme, yerçekimi, renk */
class Parcacik {
  static N = 14;
  d: Float32Array; bas = 0; canli = 0; k;
  constructor(public kap: number) { this.d = new Float32Array(kap * Parcacik.N); this.k = kartlar(kap); }
  dogur(x: number, y: number, z: number, vx: number, vy: number, vz: number, omur: number, boy: number, surt: number, g: number, r: number, gr: number, b: number) {
    const d = this.d, o = this.bas * Parcacik.N;
    d[o] = x; d[o + 1] = y; d[o + 2] = z; d[o + 3] = vx; d[o + 4] = vy; d[o + 5] = vz; d[o + 6] = 0; d[o + 7] = omur; d[o + 8] = boy; d[o + 9] = surt; d[o + 10] = g; d[o + 11] = r; d[o + 12] = gr; d[o + 13] = b;
    this.bas = (this.bas + 1) % this.kap; this.canli = 1;
  }
  /** kar: kabarcık (yaşla büyür, söner); değilse kıvılcım (hız yönünde uzar) */
  adim(dt: number, kar: boolean) {
    if (!this.canli) return;
    const d = this.d, v = this.k.veri; let say = 0;
    for (let i = 0; i < this.kap; i++) {
      const o = i * Parcacik.N, j = i * 12, omur = d[o + 7], yas = (d[o + 6] += dt);
      if (yas >= omur) { v[j + 3] = 0; continue; }
      say++;
      const s = Math.exp(-d[o + 9] * dt); d[o + 3] *= s; d[o + 4] = d[o + 4] * s - d[o + 10] * dt; d[o + 5] *= s;
      d[o] += d[o + 3] * dt; d[o + 1] += d[o + 4] * dt; d[o + 2] += d[o + 5] * dt;
      const t = yas / omur, giris = Math.min(1, yas * 14);
      v[j] = d[o]; v[j + 1] = d[o + 1]; v[j + 2] = d[o + 2];
      if (kar) {
        v[j + 3] = d[o + 8] * (0.45 + 1.1 * Math.sqrt(t));
        v[j + 4] = 0.8 * giris * (1 - t) * (1 - t * 0.4); v[j + 5] = i * 2.4 + yas * ((i % 5) - 2) * 0.5; v[j + 6] = i % 4; v[j + 7] = t;
        v[j + 8] = d[o + 11]; v[j + 9] = d[o + 12]; v[j + 10] = d[o + 13];
      } else {
        v[j + 3] = d[o + 8] * (1 - t * 0.5);
        v[j + 4] = d[o + 3]; v[j + 5] = d[o + 4]; v[j + 6] = d[o + 5];
        const son = t > 0.6 ? (1 - t) / 0.4 : 1, kirp = t > 0.45 ? 0.65 + 0.35 * Math.sin(yas * 34 + i) : 1, a = giris * son * kirp;
        v[j + 7] = a; v[j + 8] = d[o + 11]; v[j + 9] = d[o + 12]; v[j + 10] = d[o + 13];
      }
    }
    this.k.tampon.needsUpdate = true; this.canli = say;
  }
  temizle() { for (let i = 0; i < this.kap; i++) this.d[i * Parcacik.N + 7] = 0; this.k.veri.fill(0); this.k.tampon.needsUpdate = true; this.canli = 0; this.bas = 0; }
}
/** Önden alfa çarpımlı ekleme: gündüz göğünde ve karda renk yıkanmasın */
function parlak(m: THREE.MeshBasicNodeMaterial) {
  m.transparent = true; m.depthWrite = false; m.fog = false; m.side = THREE.DoubleSide; m.forceSinglePass = true;
  m.blending = THREE.CustomBlending; m.blendSrc = THREE.OneFactor; m.blendDst = THREE.OneMinusSrcAlphaFactor;
}

/** Bitiş kutlaması: meşale kıvılcımı, konfeti, havai fişek. Madalya büyüdükçe büyür. */
export class Kutlama {
  grup = new THREE.Group();
  private kiv = new Parcacik(KIVILCIM); private kar = new Parcacik(KAR);
  private kivAg: THREE.Mesh; private karAg: THREE.Mesh; private kagit: THREE.InstancedMesh; private isik: THREE.Mesh;
  private renkler = new THREE.InstancedBufferAttribute(new Float32Array(KAGIT * 3), 3);
  private kd = new Float32Array(KAGIT * 12); private kagitSay = 0; // x y z vx vy vz faz hız eksen(3) durdu
  private yerY = new Float32Array(AN * BN);
  private flas = [0, 1, 2, 3].map(() => ({ yer: uniform(new THREE.Vector3(0, 0, 12)), renk: uniform(new THREE.Vector3()) }));
  private mesaleU = uniform(0); private mesaleSon = uniform(0);
  private r = rng(911); private t = -1; private seviye = 0; private gece = -1; private oran = 1; private kare = 0;
  private ox = 0; private oy = 0; private oz = 0; private fx = 0; private fz = -1; private mesaleSayi = 0;
  private fisek: { t: number; x: number; y: number; z: number; renk: number; patladi: boolean; acik: boolean }[] = Array.from({ length: 12 }, () => ({ t: 0, x: 0, y: 0, z: 0, renk: 0, patladi: false, acik: false }));
  private fisekSay = 0; private fisekN = 0; private sira = 0; private birik = 0; private altinBirik = 0; private konfetiN = 0; private karN = 0;

  constructor() {
    // Kıvılcım: hız yönünde uzayan kart
    const km = new THREE.MeshBasicNodeMaterial(); parlak(km);
    {
      const a = attribute('iA', 'vec4'), b = attribute('iB', 'vec4'), c = attribute('iC', 'vec4'), hiz = b.xyz, h = length(hiz), yon = hiz.div(h.max(0.001));
      const uzak = length(a.xyz.sub(cameraPosition)), boy = a.w.max(uzak.mul(0.0028)).mul(step(0.001, a.w)), uzun = h.mul(0.085).min(2);
      const yan = normalize(cross(yon, cameraPosition.sub(a.xyz)).add(vec3(1e-4, 0, 0)));
      km.positionNode = a.xyz.add(yon.mul(positionGeometry.x.mul(uzun.add(boy.mul(2))))).add(yan.mul(positionGeometry.y.mul(boy).mul(2)));
      const o = varying(uzun.div(boy.mul(2).max(0.001)).add(1)), vc = varying(vec4(c.xyz, b.w));
      const q = vec2(uv().x.sub(0.5).abs().mul(o).sub(o.sub(1).mul(0.5)).max(0), uv().y.sub(0.5)), d = length(q);
      const sekil = float(1).sub(smoothstep(0.08, 0.5, d)).mul(vc.w), cekirdek = float(1).sub(smoothstep(0, 0.2, d));
      km.colorNode = vec4(vc.xyz.mul(sekil).mul(cekirdek.mul(2.2).add(1)), sekil.mul(0.75));
    }
    this.kivAg = new THREE.Mesh(this.kiv.k.g, km); this.kivAg.renderOrder = 9;
    // Kar fışkırması ve meşale dumanı: oyunun kabarcık malzemesi
    {
      const a = attribute('iA', 'vec4'), b = attribute('iB', 'vec4'), c = attribute('iC', 'vec4');
      const sag = T.cameraWorldMatrix.mul(vec4(1, 0, 0, 0)).xyz, yuk = T.cameraWorldMatrix.mul(vec4(0, 1, 0, 0)).xyz;
      const konum = a.xyz.add(sag.mul(positionGeometry.x.mul(a.w))).add(yuk.mul(positionGeometry.y.mul(a.w)));
      const aci = varying(b.y), vUV = varying(pufUV(uv(), b.y, b.z)), v = varying(vec4(c.xyz, b.x)), yas = varying(b.w);
      this.karAg = new THREE.Mesh(this.kar.k.g, pufMalzeme({ konum, uv: vUV, aci, renk: v.xyz, yirt: yas, guc: v.w.mul(smoothstep(0.8, 2.5, length(konum.sub(cameraPosition)))), parilti: 1.1, ortam: 1.15 }));
      this.karAg.renderOrder = 8;
    }
    // Konfeti ve meşale çubukları tek çizimde
    const g = new THREE.PlaneGeometry(1, 1); g.setAttribute('kRenk', this.renkler); this.renkler.setUsage(THREE.DynamicDrawUsage);
    const gm = new THREE.MeshStandardNodeMaterial({ roughness: 0.45, metalness: 0.1, side: THREE.DoubleSide });
    gm.colorNode = attribute('kRenk', 'vec3'); gm.emissiveNode = attribute('kRenk', 'vec3').mul(0.16);
    this.kagit = new THREE.InstancedMesh(g, gm, KAGIT); this.kagit.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    for (let i = 0; i < KAGIT; i++) this.kagit.setMatrixAt(i, SIFIR);
    // Karın üstüne düşen renk: araziyi izleyen ağ; meşale ışığı ve fişek çakmaları gölgelendiricide
    const zg = new THREE.PlaneGeometry(1, 1, AN - 1, BN - 1), ab = new Float32Array(AN * BN * 2);
    for (let j = 0; j < BN; j++) for (let i = 0; i < AN; i++) { ab[(j * AN + i) * 2] = A0 + i; ab[(j * AN + i) * 2 + 1] = B0 + j; }
    zg.setAttribute('ab', new THREE.BufferAttribute(ab, 2));
    const zm = new THREE.MeshBasicNodeMaterial(); parlak(zm); zm.polygonOffset = true; zm.polygonOffsetFactor = -4; zm.polygonOffsetUnits = -4;
    {
      const p = varying(attribute('ab', 'vec2'));
      const da = mod(p.x.sub(MESALE_A).add(MESALE_ARA / 2), MESALE_ARA).sub(MESALE_ARA / 2), db = p.y.abs().sub(MESALE_B);
      const pencere = step(MESALE_A - MESALE_ARA / 2, p.x).mul(step(p.x, this.mesaleSon));
      let c = vec3(1, 0.13, 0.05).mul(exp(da.mul(da).add(db.mul(db)).div(-3.5)).mul(pencere).mul(this.mesaleU));
      for (const f of this.flas) { const u = p.sub(f.yer.xy); c = c.add(f.renk.mul(exp(u.dot(u).div(f.yer.z.mul(f.yer.z)).negate()))); }
      const kenar = smoothstep(0, 5, p.x.sub(A0)).mul(smoothstep(0, 8, float(A0 + AN - 1).sub(p.x))).mul(smoothstep(0, 5, float(-B0).sub(p.y.abs())));
      c = c.mul(kenar);
      zm.colorNode = vec4(c.mul(0.8), c.r.max(c.g).max(c.b).mul(0.5).min(0.6));
    }
    this.isik = new THREE.Mesh(zg, zm); this.isik.renderOrder = 5;
    for (const m of [this.isik, this.kagit, this.karAg, this.kivAg]) { m.frustumCulled = false; this.grup.add(m); }
  }

  /** seviye: madalya 0..4; d bitiş anındaki kızak */
  baslat(seviye: number, d: KizakDurum) {
    this.sifirla();
    this.seviye = Math.max(0, Math.min(4, Math.round(seviye))); this.t = 0; this.gece = -1; this.r = rng(911 + this.seviye);
    this.ox = d.x; this.oy = d.y; this.oz = d.z; this.fx = Math.sin(d.hareketYonu); this.fz = -Math.cos(d.hareketYonu);
    const P = this.isik.geometry.attributes.position as THREE.BufferAttribute;
    for (let j = 0; j < BN; j++) for (let i = 0; i < AN; i++) {
      const x = this.dx(A0 + i, B0 + j), z = this.dz(A0 + i, B0 + j), y = yukseklik(x, z);
      this.yerY[j * AN + i] = y; P.setXYZ(j * AN + i, x, y + 0.07, z);
    }
    P.needsUpdate = true;
    this.kivAg.visible = this.karAg.visible = this.kagit.visible = this.isik.visible = true;
  }
  private dx(a: number, b: number) { return this.ox + this.fx * a - this.fz * b; }
  private dz(a: number, b: number) { return this.oz + this.fz * a + this.fx * b; }
  /** Izgaradan zemin kotu; dışarıda kenar değeri */
  private yer(x: number, z: number) {
    const rx = x - this.ox, rz = z - this.oz;
    const a = Math.max(0, Math.min(AN - 1.001, rx * this.fx + rz * this.fz - A0)), b = Math.max(0, Math.min(BN - 1.001, -rx * this.fz + rz * this.fx - B0));
    const i = a | 0, j = b | 0, u = a - i, w = b - j, h = this.yerY, o = j * AN + i;
    return (h[o] * (1 - u) + h[o + 1] * u) * (1 - w) + (h[o + AN] * (1 - u) + h[o + AN + 1] * u) * w;
  }
  /** İlk karede gece/gündüz bilinir: sayılar ona göre kurulur */
  private kur(gece: number) {
    const s = this.seviye, geceMi = gece > 0.4; this.gece = gece;
    this.konfetiN = s === 0 ? 0 : Math.round((geceMi ? 0.45 : 1) * [0, 420, 640, 800, 960][s] * Math.min(1, this.oran));
    this.karN = Math.round((geceMi ? 0.7 : 1) * [34, 40, 46, 50, 54][s] * Math.min(1, this.oran));
    this.fisekSay = s < 3 ? 0 : s === 3 ? (geceMi ? 8 : 4) : (geceMi ? 12 : 7);
    this.mesaleSayi = s === 0 ? 0 : s === 1 ? 2 : 4; this.mesaleSon.value = MESALE_A + (this.mesaleSayi - 0.5) * MESALE_ARA;
    // Çubuklar listenin sonunda; yol yönüne bakan ince kartlar
    for (let i = 0; i < this.mesaleSayi * 2; i++) {
      const a = MESALE_A + (i >> 1) * MESALE_ARA, b = i & 1 ? MESALE_B : -MESALE_B, x = this.dx(a, b), z = this.dz(a, b), j = KAGIT - CUBUK + i;
      _q.setFromAxisAngle(_e.set(0, 1, 0), Math.atan2(-this.fx, -this.fz));
      this.kagit.setMatrixAt(j, _m.compose(_p.set(x, this.yer(x, z) + 0.28, z), _q, _o.set(0.07, 0.62, 1)));
      this.renkler.setXYZ(j, 0.2, 0.025, 0.02);
    }
    this.renkler.needsUpdate = true; this.kagit.instanceMatrix.needsUpdate = true;
  }
  private fiskir(n: number) {
    const r = this.r;
    for (let i = 0; i < n; i++) {
      const y = i & 1 ? 1 : -1, a = 8 + r() * 18, b = y * (3.8 + r() * 1.2), x = this.dx(a, b), z = this.dz(a, b), disa = y * (0.3 + r() * 2.2), ile = 1 + r() * 4;
      this.kar.dogur(x, this.yer(x, z) + 0.2, z, this.fx * ile - this.fz * disa, 2.5 + r() * 4.5, this.fz * ile + this.fx * disa, 0.8 + r() * 0.6, 0.22 + r() * 0.34, 1.4, 5, 0.9, 0.93, 0.98);
    }
  }
  private konfeti(n: number) {
    const r = this.r, k = this.kd, altinMi = this.seviye === 4;
    for (let i = 0; i < n && this.kagitSay < KAGIT - CUBUK; i++) {
      const j = this.kagitSay++, o = j * 12, y = j & 1 ? 1 : -1, a = 7 + r() * 17, b = y * (4 + r()), x = this.dx(a, b), z = this.dz(a, b), ic = -y * (0.5 + r() * 5), ile = -2 + r() * 8;
      k[o] = x; k[o + 1] = this.yer(x, z) + 0.6 + r() * 0.4; k[o + 2] = z;
      k[o + 3] = this.fx * ile - this.fz * ic; k[o + 4] = 4 + r() * 8; k[o + 5] = this.fz * ile + this.fx * ic;
      k[o + 6] = r() * 6.283; k[o + 7] = 5 + r() * 9;
      _e.set(r() - 0.5, r() - 0.5, r() - 0.5).normalize(); k[o + 8] = _e.x; k[o + 9] = _e.y; k[o + 10] = _e.z; k[o + 11] = 0;
      const c = altinMi && r() < 0.45 ? ALTIN : KAGIT_RENK[(r() * KAGIT_RENK.length) | 0]; this.renkler.setXYZ(j, c.r, c.g, c.b);
    }
    this.renkler.needsUpdate = true;
  }
  private kagitAdim(dt: number) {
    const k = this.kd, s = Math.exp(-2.4 * dt); let oynadi = false;
    for (let j = 0; j < this.kagitSay; j++) {
      const o = j * 12; if (k[o + 11]) continue; oynadi = true;
      const f = (k[o + 6] += k[o + 7] * dt);
      k[o + 3] *= s; k[o + 4] = k[o + 4] * s - 5.2 * dt; k[o + 5] *= s;
      const dusus = k[o + 4] < 0 ? 1 : 0; // süzülürken sağa sola salınır
      k[o] += (k[o + 3] + Math.sin(f * 0.7) * 0.7 * dusus) * dt; k[o + 1] += k[o + 4] * dt; k[o + 2] += (k[o + 5] + Math.cos(f * 0.53) * 0.7 * dusus) * dt;
      const zemin = this.yer(k[o], k[o + 2]) + 0.035;
      _e.set(k[o + 8], k[o + 9], k[o + 10]);
      if (k[o + 1] <= zemin) {
        k[o + 1] = zemin; k[o + 11] = 1;
        _q.setFromAxisAngle(_v.set(0, 1, 0), f).multiply(_qYatik); // karda yatık kalır
      } else _q.setFromAxisAngle(_e, f);
      this.kagit.setMatrixAt(j, _m.compose(_p.set(k[o], k[o + 1], k[o + 2]), _q, _o.set(0.11, 0.17, 1)));
    }
    if (oynadi) this.kagit.instanceMatrix.needsUpdate = true;
  }
  private mesale(dt: number, t: number) {
    const r = this.r, sonus = Math.min(1, t * 4) * Math.max(0, Math.min(1, (SURE - t) / 0.8));
    this.mesaleU.value = sonus * (0.55 + 0.08 * Math.sin(t * 23) + 0.05 * Math.sin(t * 57)) * (0.55 + this.gece * 0.6);
    if (!this.mesaleSayi || sonus <= 0) return;
    this.birik += dt * 55 * sonus * this.oran;
    for (; this.birik >= 1; this.birik--) {
      const i = this.sira++ % (this.mesaleSayi * 2), a = MESALE_A + (i >> 1) * MESALE_ARA, b = i & 1 ? MESALE_B : -MESALE_B, x = this.dx(a, b), z = this.dz(a, b), y = this.yer(x, z) + 0.6;
      // alev çekirdeği ve saçılan kıvılcım
      this.kiv.dogur(x, y, z, (r() - 0.5) * 0.5, 0.6 + r() * 1.1, (r() - 0.5) * 0.5, 0.22 + r() * 0.2, 0.11 + r() * 0.07, 2, -1, 9, 1.5, 0.35);
      if (r() < 0.45) this.kiv.dogur(x, y, z, (r() - 0.5) * 3.2, 1.5 + r() * 3, (r() - 0.5) * 3.2, 0.5 + r() * 0.6, 0.022, 0.8, 7, 8, 3, 0.5);
      if (r() < 0.07) this.kar.dogur(x, y + 0.3, z, (r() - 0.5) * 0.3 + 0.35, 1 + r() * 0.5, (r() - 0.5) * 0.3, 1.8, 0.45, 0.4, -0.2, 0.75, 0.24, 0.2);
    }
  }
  /** Hedef kadraja göre seçilir: ekranın sağ üstü, sonuç yazısından uzak */
  private fisekAt(kam: THREE.PerspectiveCamera) {
    const r = this.r, f = this.fisek[this.fisekN % this.fisek.length], n = this.fisekN++;
    const nx = [0.52, 0.2, 0.74, 0.38, 0.62, 0.08][n % 6] + (r() - 0.5) * 0.14, ny = [0.55, 0.68, 0.34, 0.42, 0.72, 0.56][n % 6] + (r() - 0.5) * 0.1;
    kam.getWorldPosition(_o); _v.set(nx, ny, 0.5).unproject(kam).sub(_o).normalize().multiplyScalar(42 + r() * 16).add(_o);
    f.x = _v.x; f.z = _v.z; f.y = Math.max(_v.y, this.yer(_v.x, _v.z) + 7); f.t = 0; f.renk = (n * 5 + this.seviye) % RENK.length; f.patladi = false; f.acik = true;
  }
  private fisekAdim(dt: number) {
    const r = this.r, CIK = 0.55;
    for (const f of this.flas) f.renk.value.multiplyScalar(Math.exp(-dt * 2.6));
    for (let i = 0; i < this.fisek.length; i++) {
      const f = this.fisek[i]; if (!f.acik) continue;
      f.t += dt;
      if (!f.patladi && f.t < CIK) { const u = 1 - f.t / CIK; this.kiv.dogur(f.x + (r() - 0.5) * 0.1, f.y - 16 * u * u, f.z, (r() - 0.5) * 0.6, 22 * u + 2, (r() - 0.5) * 0.6, 0.28, 0.075, 4, 2, 5, 3.2, 1.6); continue; }
      if (!f.patladi) {
        f.patladi = true; f.acik = false;
        const c = RENK[f.renk], c2 = RENK[(f.renk + 1) % RENK.length], n = Math.round(150 * Math.min(1, this.oran)), hiz = 15 + r() * 5;
        for (let j = 0; j < n; j++) {
          const y = 1 - 2 * (j + 0.5) / n, q = Math.sqrt(1 - y * y), a = j * 2.39996 + i, ic = j % 4 === 0, v = hiz * (ic ? 0.5 : 0.9 + r() * 0.2), k = ic ? c2 : c;
          this.kiv.dogur(f.x, f.y, f.z, Math.cos(a) * q * v, y * v, Math.sin(a) * q * v, 1.3 + r() * 0.7, 0.24, 1.9, 2.6, k[0] * 4.5, k[1] * 4.5, k[2] * 4.5);
        }
        this.kiv.dogur(f.x, f.y, f.z, 0, 0.01, 0, 0.22, 2.6, 0, 0, c[0] * 2 + 1, c[1] * 2 + 1, c[2] * 2 + 1); // patlama anı çakması
        const F = this.flas[i % this.flas.length], rx = f.x - this.ox, rz = f.z - this.oz, gu = 0.55 + this.gece * 0.75;
        F.yer.value.set(Math.max(4, Math.min(40, rx * this.fx + rz * this.fz)), Math.max(-8, Math.min(8, -rx * this.fz + rz * this.fx)), 15);
        F.renk.value.set(c[0] * gu, c[1] * gu, c[2] * gu);
      }
    }
  }
  private altin(dt: number, kam: THREE.PerspectiveCamera) {
    const r = this.r; this.altinBirik += dt * 170 * this.oran;
    kam.getWorldPosition(_o);
    for (; this.altinBirik >= 1; this.altinBirik--) {
      _v.set(-0.35 + r() * 1.35, 0.85 + r() * 0.55, 0.5).unproject(kam).sub(_o).normalize().multiplyScalar(13 + r() * 24).add(_o);
      this.kiv.dogur(_v.x, _v.y, _v.z, (r() - 0.5) * 0.8, -2 - r() * 2.5, (r() - 0.5) * 0.8, 1.5 + r() * 0.8, 0.07 + r() * 0.05, 0.3, 1.6, 5, 2.7, 0.35);
    }
  }
  guncelle(k: Kare, dt: number) {
    // İlk kareler açık kalır ki gölgelendiriciler yüklemede derlensin
    if (this.t < 0) { if (++this.kare === 90) this.gizle(); return; }
    if (dt <= 0) return;
    const ilk = this.gece < 0; if (ilk) this.kur(k.gece);
    const once = this.t, t = (this.t += dt), gecti = (z: number) => (ilk && z === 0) || (once < z && t >= z);
    if (gecti(0)) { this.fiskir(this.karN); this.konfeti(Math.round(this.konfetiN * 0.4)); }
    if (gecti(0.3)) this.fiskir(this.karN >> 1);
    if (gecti(0.8)) this.konfeti(Math.round(this.konfetiN * 0.35));
    if (gecti(1.7)) this.konfeti(Math.round(this.konfetiN * 0.25));
    if (this.fisekN < this.fisekSay && t >= 0.15 + this.fisekN * (4.3 / this.fisekSay)) this.fisekAt(k.kamera);
    if (this.seviye === 4 && t > 1.2 && t < SURE - 1.4) this.altin(dt, k.kamera);
    this.mesale(dt, t); this.fisekAdim(dt); this.kagitAdim(dt);
    this.kiv.adim(dt, false); this.kar.adim(dt, true);
    if (t > SURE && !this.kiv.canli && !this.kar.canli) this.isik.visible = this.kivAg.visible = this.karAg.visible = false;
  }
  private gizle() { this.kivAg.visible = this.karAg.visible = this.kagit.visible = this.isik.visible = false; }
  sifirla() {
    if (this.t < 0) return;
    this.t = -1; this.kare = 90; this.kiv.temizle(); this.kar.temizle();
    for (let i = 0; i < KAGIT; i++) this.kagit.setMatrixAt(i, SIFIR);
    this.kagit.instanceMatrix.needsUpdate = true; this.kagitSay = 0;
    this.fisekN = this.fisekSay = 0; this.sira = 0; this.birik = this.altinBirik = 0; this.mesaleSayi = 0; this.mesaleU.value = 0;
    for (const f of this.fisek) f.acik = false; for (const f of this.flas) f.renk.value.set(0, 0, 0);
    this.gizle();
  }
  oranAyarla(o: number) { this.oran = o; }
}
const _qYatik = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2 + 0.12);
