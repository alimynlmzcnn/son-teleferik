import * as THREE from 'three/webgpu';
import type { DunyaVerisi } from '../world/yerlesim';
import type { KizakDurum } from '../contracts/types';
import { A } from '../render/atmosfer';
import { ortakGurultu } from '../render/dokular';
import { ara, rng } from '../core/rng';
import { yukseklik, yukseklikTek } from '../track/arazi';
import { OZEL, yolda } from '../track/parkur';
import { ileri, IsikMalzeme, lambaIsigi, T, U } from './ortak';
const { attribute, cos, dot, float, fract, max, mix, normalView, positionGeometry, positionWorld, sin, smoothstep, texture, uv, varying, vec2, vec3 } = T;

const HX = 0.25, HY = 0.14, HZ = 0.18, RP = 0.038;
function kasaGeo() {
  const l: THREE.BufferGeometry[] = [], r = rng(8), ek = (sx: number, sy: number, sz: number, x: number, y: number, z: number, eks: 0 | 1 | 2) => {
    const g = new THREE.BoxGeometry(sx, sy, sz), P = g.attributes.position, k = new Float32Array(P.count * 3), th = r(), dn = (r() - 0.5) * 0.02;
    for (let i = 0; i < P.count; i++) { const v = [P.getX(i), P.getY(i), P.getZ(i)]; k[i * 3] = v[eks]; k[i * 3 + 1] = v[(eks + 1) % 3] + v[(eks + 2) % 3]; k[i * 3 + 2] = th; }
    g.setAttribute('kLif', new THREE.BufferAttribute(k, 3)); g.rotateY(eks === 0 ? dn : 0); g.translate(x, y, z); l.push(g);
  };
  for (const a of [-1, 1]) for (const b of [-1, 1]) ek(0.03, HY * 2, 0.03, a * (HX - 0.027), 0, b * (HZ - 0.027), 1);
  for (let i = 0; i < 3; i++) { const y = -HY + 0.048 + i * 0.092; for (const t of [-1, 1]) { ek(HX * 2, 0.07, 0.011, 0, y, t * (HZ - 0.0055), 0); ek(0.011, 0.07, HZ * 2 - 0.024, t * (HX - 0.0055), y, 0, 2); } }
  for (let i = 0; i < 4; i++) ek(HX * 2 - 0.03, 0.01, 0.075, 0, -HY + 0.012, -HZ + 0.055 + i * 0.083, 0);
  const o = new THREE.BufferGeometry(), I: number[] = []; let b = 0;
  for (const g of l) { for (const i of g.index!.array) I.push(i + b); b += g.attributes.position.count; }
  for (const ad of ['position', 'normal', 'kLif']) { const d = new Float32Array(b * 3); let q = 0; for (const g of l) { d.set(g.attributes[ad].array, q); q += g.attributes[ad].array.length; } o.setAttribute(ad, new THREE.BufferAttribute(d, 3)); }
  o.setIndex(I); return o;
}
interface Cisim { m: number; i: number; g: number; h: number[]; ev: THREE.Vector3; evQ: THREE.Quaternion; p: THREE.Vector3; q: THREE.Quaternion; v: THREE.Vector3; w: THREE.Vector3; uyan: boolean; bekle: number }
interface Obek { x: number; z: number; s: number; vurdu: boolean }
const v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), q1 = new THREE.Quaternion(), m4 = new THREE.Matrix4(), BIR = new THREE.Vector3(1, 1, 1), YUK = new THREE.Vector3(0, 1, 0);

/** Kızak yakından geçince fırlayan ahşap kasalar ve portakallar; kendi küçük balistiği, sıfırlamada geri gelir. */
export class Kasalar {
  grup = new THREE.Group(); private c: Cisim[] = []; private o: Obek[] = []; private mk: THREE.InstancedMesh; private mp: THREE.InstancedMesh; private r = rng(31);
  constructor(dunya: DunyaVerisi) {
    const ks: Cisim[] = [], ps: Cisim[] = [], r = this.r;
    for (const n of dunya.nesneler) if (n.tur === 'kasa') {
      const gi = this.o.length; this.o.push({ x: n.x, z: n.z, s: n.s, vurdu: false });
      const koy = (l: Cisim[], m: number, lx: number, y: number, lz: number, d: number) => {
        const cs = Math.cos(n.donus), sn = Math.sin(n.donus), x = n.x + cs * lx - sn * lz, z = n.z + sn * lx + cs * lz, h = m ? RP : HY;
        const ev = new THREE.Vector3(x, yukseklikTek(n.x, n.z) + h + y, z), nx = (yukseklikTek(x - 0.3, z) - yukseklikTek(x + 0.3, z)) / 0.6, nz = (yukseklikTek(x, z - 0.3) - yukseklikTek(x, z + 0.3)) / 0.6;
        ev.y -= nx * (x - n.x) + nz * (z - n.z); const evQ = new THREE.Quaternion().setFromUnitVectors(YUK, v1.set(nx, 1, nz).normalize()).multiply(q1.setFromAxisAngle(YUK, -n.donus + d));
        l.push({ m, i: l.length, g: gi, h: m ? [RP, RP, RP] : [HX, HY, HZ], ev, evQ, p: ev.clone(), q: evQ.clone(), v: new THREE.Vector3(), w: new THREE.Vector3(), uyan: false, bekle: 0 });
      };
      koy(ks, 0, -0.27, 0, 0, 0.06); koy(ks, 0, 0.29, 0, 0.05, -0.12); koy(ks, 0, 0.02, HY * 2 + 0.005, 0.02, 0.35 + r() * 0.3);
      for (const [cx, cy, ad] of [[-0.27, 0, 6], [0.29, 0, 6], [0.02, HY * 2 + 0.005, 11]] as const) for (let i = 0; i < ad; i++) koy(ps, 1, cx + ((i % 4) - 1.5) * 0.083 + (i > 7 ? 0.03 : 0), cy + (i > 7 ? 0.205 : 0.15) + r() * 0.012, (Math.floor((i % 8) / 4) - 0.5) * 0.12 + (r() - 0.5) * 0.03, 0);
    }
    const ah = new THREE.MeshStandardNodeMaterial({ roughness: 0.85 }), lif = varying(attribute('kLif', 'vec3')), gd = ortakGurultu();
    const da = texture(gd, vec2(lif.x.mul(0.9).add(lif.z.mul(5)), lif.y.mul(7).add(lif.z))).b, ge = texture(gd, vec2(lif.x.mul(2.2), lif.z.mul(9).add(lif.y))).r;
    ah.colorNode = mix(vec3(0.2, 0.115, 0.055), vec3(0.4, 0.27, 0.15), da.mul(0.75).add(ge.mul(0.45)).sub(0.1)).mul(lif.z.mul(0.35).add(0.75)); ah.roughnessNode = float(0.92).sub(da.mul(0.25));
    const po = new THREE.MeshStandardNodeMaterial(), gz = texture(gd, T.normalGeometry.xy.mul(1.6).add(T.normalGeometry.z)).b;
    po.colorNode = mix(vec3(0.62, 0.15, 0.008), vec3(0.8, 0.29, 0.015), gz); po.roughnessNode = float(0.38).add(gz.mul(0.25));
    this.mk = new THREE.InstancedMesh(kasaGeo(), ah, ks.length); this.mp = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(RP, 2), po, ps.length); this.c = [...ks, ...ps];
    for (const m of [this.mk, this.mp]) { m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.grup.add(m); }
    this.sifirla();
  }
  private yaz(c: Cisim) { (c.m ? this.mp : this.mk).setMatrixAt(c.i, m4.compose(c.p, c.q, BIR)); }
  sifirla() { for (const o of this.o) o.vurdu = false; for (const c of this.c) { c.p.copy(c.ev); c.q.copy(c.evQ); c.v.set(0, 0, 0); c.w.set(0, 0, 0); c.uyan = false; c.bekle = 0; this.yaz(c); } this.mk.instanceMatrix.needsUpdate = this.mp.instanceMatrix.needsUpdate = true; }
  guncelle(d: KizakDurum, dt: number) {
    this.grup.visible = d.s > OZEL.pazar[0] - 230 && d.s < OZEL.pazar[1] + 120; if (!this.grup.visible || dt <= 0) return; const r = this.r;
    const fx = Math.sin(d.hareketYonu), fz = -Math.cos(d.hareketYonu);
    for (let g = 0; g < this.o.length; g++) {
      const o = this.o[g]; if (o.vurdu || d.hiz < 3) continue; const dx = o.x - d.x, dz = o.z - d.z, il = dx * fx + dz * fz, ya = -dx * fz + dz * fx;
      if (il > d.hiz * dt + 0.75 || il < -0.9 || Math.abs(ya) > 1.55 || d.y - yukseklik(o.x, o.z) > 1.2) continue; o.vurdu = true;
      const yt = Math.sign(ya) || 1, sx = -fz * yt, sz = fx * yt, guc = d.hiz * (1 - Math.abs(ya) * 0.28);
      for (const c of this.c) if (c.g === g) {
        const f = c.m ? 0.35 + r() * 0.75 : 0.34 + r() * 0.42, yn = (0.12 + r() * 0.26) * guc;
        c.v.set(fx * guc * f + sx * yn, 1.6 + r() * 3.1 + guc * 0.07, fz * guc * f + sz * yn); c.w.set((r() - 0.5) * 16, (r() - 0.5) * 12, (r() - 0.5) * 16).addScaledVector(v1.set(-fz, 0, fx), -guc * 0.5); c.uyan = true; c.bekle = c.m ? r() * 0.05 : 0;
      }
    }
    const adim = Math.max(1, Math.ceil(dt / 0.017)), h = dt / adim; let deg = false;
    for (const c of this.c) {
      if (!c.uyan) continue; deg = true;
      for (let a = 0; a < adim; a++) {
        c.v.y -= 9.81 * h; c.p.addScaledVector(c.v, h); const wl = c.w.length(); if (wl > 1e-4) c.q.premultiply(q1.setFromAxisAngle(v1.copy(c.w).divideScalar(wl), wl * h)).normalize();
        // Yönelime göre düşey yarı boy
        let des = 0, enk = 0, eks = 0; for (let k = 0; k < 3; k++) { v1.set(k === 0 ? 1 : 0, k === 1 ? 1 : 0, k === 2 ? 1 : 0).applyQuaternion(c.q); des += Math.abs(v1.y) * c.h[k]; if (Math.abs(v1.y) > enk) { enk = Math.abs(v1.y); eks = k; } }
        if (c.m) des = RP; const x = c.p.x, z = c.p.z, y = yukseklik(x, z), e = 0.25, nx = (yukseklik(x - e, z) - yukseklik(x + e, z)) / (2 * e), nz = (yukseklik(x, z - e) - yukseklik(x, z + e)) / (2 * e);
        if (c.p.y < y + des) {
          c.p.y = y + des; v2.set(nx, 1, nz).normalize(); const vn = c.v.dot(v2);
          if (vn < 0) { c.v.addScaledVector(v2, -vn * (vn < -0.7 ? 1.32 : 1)); if (!c.m && vn < -1) { c.w.x += (r() - 0.5) * 5; c.w.z += (r() - 0.5) * 5; } }
          c.v.multiplyScalar(Math.exp(-(c.m ? 0.75 : 3.4) * h)); // portakal yuvarlanır, kasa sürtünür
          const s0 = c.v.length(); if (s0 > 0) c.v.multiplyScalar(Math.max(0, 1 - (c.m ? 2.2 : 6) * h / s0)); // sabit sürtünme: yamaçta da durur
          v1.crossVectors(v2, c.v).divideScalar(c.m ? RP : 0.24); c.w.lerp(v1, c.m ? 0.5 : 0.12);
          const hz = c.v.length();
          if (!c.m && hz < 1.6) { v1.set(eks === 0 ? 1 : 0, eks === 1 ? 1 : 0, eks === 2 ? 1 : 0).applyQuaternion(c.q); if (v1.y < 0) v2.negate(); q1.setFromUnitVectors(v1, v2); c.q.premultiply(q1.slerp(m0, Math.exp(-9 * h))).normalize(); c.w.multiplyScalar(Math.exp(-8 * h)); }
          if (hz < (c.m ? 0.3 : 0.16)) { c.bekle += h; if (c.bekle > 0.7) { c.uyan = false; break; } } else c.bekle = 0;
        }
      }
      this.yaz(c);
    }
    if (deg) this.mk.instanceMatrix.needsUpdate = this.mp.instanceMatrix.needsUpdate = true;
  }
}
const m0 = new THREE.Quaternion();

/** Pazarda ve meydanda rüzgârla sıçrayan kuru yaprak ve kâğıtlar; kızak geçince savrulur. Tek çizim. */
export class Ucusan {
  mesh: THREE.Mesh; private n = 150; private yer = new Float32Array(150 * 4); private it: THREE.InstancedBufferAttribute; private g = new THREE.InstancedBufferGeometry();
  constructor() {
    const r = rng(63), b = new Float32Array(this.n * 4), P: number[] = [], V: number[] = [], I: number[] = [];
    for (let j = 0; j <= 3; j++) for (let i = 0; i <= 3; i++) { P.push(i / 3 - 0.5, 0, j / 3 - 0.5); V.push(i / 3, j / 3); if (i < 3 && j < 3) { const a = j * 4 + i; I.push(a, a + 4, a + 1, a + 1, a + 4, a + 5); } }
    for (let i = 0; i < this.n; i++) {
      const pz = i < 105, s = pz ? ara(OZEL.pazar[0] - 4, OZEL.pazar[1] + 6, r()) : ara(OZEL.meydan[0] - 20, OZEL.meydan[1] + 15, r()), p = yolda(s), u = (r() - 0.5) * (p.en + (pz ? 5 : 2)), x = p.x + Math.cos(p.yon) * u, z = p.z + Math.sin(p.yon) * u, y = yukseklikTek(x, z);
      this.yer.set([x, y + 0.012, z, r()], i * 4); b.set([(yukseklikTek(x + 0.5, z) - yukseklikTek(x - 0.5, z)), (yukseklikTek(x, z + 0.5) - yukseklikTek(x, z - 0.5)), r() < 0.72 ? 0 : 1, r()], i * 4);
    }
    const g = this.g; g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(V, 2)); g.setIndex(I);
    this.it = new THREE.InstancedBufferAttribute(new Float32Array(this.n * 4), 4); this.it.setUsage(THREE.DynamicDrawUsage); for (let i = 0; i < this.n; i++) this.it.setX(i, -1e4);
    g.setAttribute('uA', new THREE.InstancedBufferAttribute(this.yer, 4)); g.setAttribute('uB', new THREE.InstancedBufferAttribute(b, 4)); g.setAttribute('uK', this.it); g.instanceCount = this.n;
    const a = attribute('uA', 'vec4'), q = attribute('uB', 'vec4'), k = attribute('uK', 'vec4'), n = fract(U.saat.div(q.w.mul(5).add(5)).add(a.w)), hop = n.div(0.5).clamp(0, 1), ky = U.saat.sub(k.x).max(0), kv = T.step(k.x, U.saat);
    const kE = float(1).sub(T.exp(ky.mul(-1.5))).mul(kv), kH = ky.mul(1.25).mul(T.exp(ky.mul(-1.25))).mul(2.7).mul(k.w).mul(kv); // geçiş savurması
    const rz = T.normalize(vec3(U.ruzgar.x, 0, U.ruzgar.z)), yol = rz.mul(hop.mul(float(2).sub(hop)).sub(0.5).mul(q.w.mul(2.5).add(1.5))).add(vec3(k.y, 0, k.z).mul(kE).mul(k.w).mul(3.2));
    const hv = sin(hop.mul(Math.PI)).mul(a.w.mul(0.7).add(0.15)).add(kH), uc = smoothstep(0, 0.15, hv), boy = mix(q.w.mul(0.035).add(0.055), q.w.mul(0.09).add(0.14), q.z).mul(smoothstep(0, 0.04, n)).mul(float(1).sub(smoothstep(0.96, 1, n)));
    const t = U.saat.mul(q.w.mul(5).add(4)).add(a.w.mul(60)), ax = sin(t).mul(1.25).mul(uc), az = cos(t.mul(0.77)).mul(1.1).mul(uc), ay = a.w.mul(40).add(U.saat.mul(uc).mul(0.0)).add(t.mul(0.35).mul(uc));
    const bk = positionGeometry.x.mul(positionGeometry.x).mul(mix(float(0.9), float(0.35), q.z)), y0 = vec3(positionGeometry.x, bk, positionGeometry.z.mul(mix(float(1.35), float(1.3), q.z)));
    const dX = (v: any, w: any) => vec3(v.x, v.y.mul(cos(w)).sub(v.z.mul(sin(w))), v.y.mul(sin(w)).add(v.z.mul(cos(w)))), dZ = (v: any, w: any) => vec3(v.x.mul(cos(w)).sub(v.y.mul(sin(w))), v.x.mul(sin(w)).add(v.y.mul(cos(w))), v.z), dY = (v: any, w: any) => vec3(v.x.mul(cos(w)).add(v.z.mul(sin(w))), v.y, v.z.mul(cos(w)).sub(v.x.mul(sin(w))));
    const d3 = (v: any) => dY(dZ(dX(v, ax), az), ay), c = yol.add(d3(y0).mul(boy)), kon = a.xyz.add(c).add(vec3(0, q.x.mul(c.x).add(q.y.mul(c.z)).add(hv), 0));
    const m = new IsikMalzeme({ side: THREE.DoubleSide }), tr = varying(q.z), th = varying(a.w), uy = uv().sub(0.5), dam = smoothstep(0.02, 0.05, uy.x.abs()).mul(smoothstep(0.02, 0.06, sin(uy.y.mul(34).add(uy.x.abs().mul(20))).abs())).mul(0.25).add(0.75);
    const yaprak = uy.x.abs().lessThan(cos(uy.y.mul(3.1)).pow(1.3).mul(0.36).mul(sin(uy.y.mul(46)).mul(0.09).add(1)));
    m.maskNode = tr.greaterThan(0.5).or(yaprak); const rn = mix(mix(vec3(0.2, 0.075, 0.018), vec3(0.36, 0.19, 0.035), th).mul(dam), vec3(0.62, 0.58, 0.48).mul(sin(uy.y.mul(52)).greaterThan(0.55).and(uy.x.abs().lessThan(0.36)).select(float(0.72), float(1))), tr);
    m.positionNode = kon; m.normalNode = T.transformNormalToView(varying(d3(vec3(positionGeometry.x.mul(-1.2), 1, 0)))).normalize(); m.colorNode = rn;
    m.yanit = ({ L }) => { const nl = dot(normalView, L); return rn.div(Math.PI).mul(max(nl, 0).add(max(nl.negate(), 0).mul(0.75))).add(rn.mul(ileri(12)).mul(0.5)); }; m.ortam = rn; m.ek = rn.mul(lambaIsigi(positionWorld)).mul(0.5);
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.receiveShadow = true; void A;
  }
  sifirla() { for (let i = 0; i < this.n; i++) this.it.setX(i, -1e4); this.it.needsUpdate = true; }
  oranAyarla(o: number) { this.g.instanceCount = Math.round(this.n * Math.min(1, o)); }
  guncelle(d: KizakDurum) {
    this.mesh.visible = d.s > OZEL.meydan[0] - 170 && d.s < OZEL.pazar[1] + 80; if (!this.mesh.visible || d.hiz < 3 || d.havada) return;
    const a = this.it.array as Float32Array, t = U.saat.value as number; let deg = false;
    for (let i = 0; i < this.n; i++) { const o = i * 4, dx = this.yer[o] - d.x, dz = this.yer[o + 2] - d.z, l = dx * dx + dz * dz; if (l < 5.3 && a[o] < 0) { const u = Math.sqrt(l) + 0.1, g = Math.min(1.25, d.hiz / 14) * (1.25 - u * 0.3), fx = Math.sin(d.hareketYonu), fz = -Math.cos(d.hareketYonu); a[o] = t; a[o + 1] = dx / u * 0.6 + fx * 0.75; a[o + 2] = dz / u * 0.6 + fz * 0.75; a[o + 3] = g; deg = true; } }
    if (deg) this.it.needsUpdate = true;
  }
}
