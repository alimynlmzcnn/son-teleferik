import * as THREE from 'three/webgpu';
import type { DunyaVerisi } from '../world/yerlesim';
import type { KizakDurum } from '../contracts/types';
import { kar01, karma, kis } from '../core/rng';
import { yukseklik } from '../track/arazi';
import { yolda } from '../track/parkur';
import { T } from './ortak';
import { tuyMalzeme } from './kopek';
import { yumusakAg, type Parca } from './yumusakag';
const { attribute, cos, float, fract, mix, mx_cell_noise_float, positionGeometry, sin, smoothstep, varying, vec3 } = T;

const N = 6;
interface Tavuk { s: number; u: number; uK: number; x: number; z: number; yon: number; t: number; kac: number; hx: number; hz: number }
/** Altı tavuk, tek çizim. Kanat, bacak ve boyun vertex aşamasında döner. */
export class Tavuklar {
  mesh: THREE.Mesh; private l: Tavuk[] = []; private yer: THREE.InstancedBufferAttribute; private anim: THREE.InstancedBufferAttribute; private z = 0;
  constructor(dunya: DunyaVerisi) {
    const govde: Parca[] = [], e = (l: Parca[], kemik: number, a: Parca['a'], b: Parca['b'], ra: number, rb: number, k = 0.04, ez = 1) => l.push({ a, b, ra, rb, kemik, k, ez });
    e(govde, 0, [0, 0.19, -0.055], [0, 0.21, 0.055], 0.092, 0.09); e(govde, 0, [0, 0.215, 0.06], [0, 0.27, 0.13], 0.082, 0.05); e(govde, 0, [0, 0.235, -0.1], [0, 0.345, -0.135], 0.056, 0.03);
    for (let i = -2; i <= 2; i++) e(govde, 0, [i * 0.007, 0.265, 0.11], [i * 0.024, 0.375 - Math.abs(i) * 0.018, 0.2 + Math.abs(i) * 0.005], 0.022, 0.017, 0.018, 0.6); // kuyruk yelpazesi
    e(govde, 1, [0, 0.372, -0.145], [0, 0.37, -0.155], 0.031, 0.028, 0.02);
    e(govde, 2, [0, 0.368, -0.178], [0, 0.36, -0.205], 0.011, 0.003, 0.006); // gaga
    for (let i = 0; i < 4; i++) e(govde, 3, [0, 0.4, -0.17 + i * 0.016], [0, 0.418 + (i === 1 ? 0.01 : 0.002), -0.168 + i * 0.019], 0.009, 0.006, 0.008, 0.6); for (const t of [-1, 1]) e(govde, 3, [t * 0.008, 0.35, -0.178], [t * 0.008, 0.33, -0.176], 0.009, 0.008, 0.006, 0.6);
    const bacak: Parca[] = [];
    for (const t of [-1, 1]) { e(bacak, 4, [t * 0.036, 0.15, 0.0], [t * 0.036, 0.1, 0.012], 0.03, 0.012, 0.02); e(bacak, 2, [t * 0.036, 0.1, 0.012], [t * 0.036, 0.012, 0], 0.0075, 0.0065, 0.008); for (const a of [-0.5, 0, 0.5, 3.1]) e(bacak, 2, [t * 0.036, 0.01, 0], [t * 0.036 + Math.sin(a) * 0.038, 0.006, -Math.cos(a) * (a > 2 ? 0.022 : 0.042)], 0.0065, 0.004, 0.006); }
    const kanat: Parca[] = []; e(kanat, 0, [0.092, 0.235, -0.05], [0.099, 0.2, 0.055], 0.042, 0.04, 0.03, 0.34); e(kanat, 0, [0.096, 0.21, 0.03], [0.086, 0.215, 0.135], 0.036, 0.014, 0.03, 0.34);
    const P: number[] = [], M: number[] = [], C: number[] = [], B: number[] = [], I: number[] = [];
    const ekle = (l: Parca[], h: number, tur: number, ayna = 1) => { const g = yumusakAg(l, h, 0.04, 0.006), o = P.length / 3; for (let i = 0; i < g.poz.length / 3; i++) { P.push(g.poz[i * 3] * ayna, g.poz[i * 3 + 1], g.poz[i * 3 + 2]); M.push(g.nor[i * 3] * ayna, g.nor[i * 3 + 1], g.nor[i * 3 + 2]); C.push(g.kemik[i * 4]); B.push(tur === 3 ? (g.poz[i * 3] > 0 ? 3 : 4) : tur); } for (let i = 0; i < g.ix.length; i += 3) ayna > 0 ? I.push(g.ix[i] + o, g.ix[i + 1] + o, g.ix[i + 2] + o) : I.push(g.ix[i] + o, g.ix[i + 2] + o, g.ix[i + 1] + o); };
    ekle(govde, 0.0085, 0); ekle(bacak, 0.0052, 3); ekle(kanat, 0.0085, 1); ekle(kanat, 0.0085, 2, -1);
    for (const t of [-1, 1]) { const g = new THREE.SphereGeometry(0.0052, 7, 5), o = P.length / 3; for (let i = 0; i < g.attributes.position.count; i++) { P.push(g.attributes.position.getX(i) + t * 0.0255, g.attributes.position.getY(i) + 0.379, g.attributes.position.getZ(i) - 0.161); M.push(g.attributes.normal.getX(i), g.attributes.normal.getY(i), g.attributes.normal.getZ(i)); C.push(5); B.push(0); } for (const i of g.index!.array) I.push(i + o); }
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(M, 3)); g.setAttribute('tBoya', new THREE.Float32BufferAttribute(C, 1)); g.setAttribute('tUzuv', new THREE.Float32BufferAttribute(B, 1)); g.setIndex(I);
    this.yer = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4); this.anim = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4); this.yer.setUsage(THREE.DynamicDrawUsage); this.anim.setUsage(THREE.DynamicDrawUsage);
    const cs = new Float32Array(N); for (let i = 0; i < N; i++) cs[i] = [0, 1, 2, 1, 3, 0][i];
    g.setAttribute('tYer', this.yer); g.setAttribute('tAnim', this.anim); g.setAttribute('tCesit', new THREE.InstancedBufferAttribute(cs, 1)); g.instanceCount = N;
    const p0 = positionGeometry, uz = attribute('tUzuv', 'float'), by = attribute('tBoya', 'float'), yer = attribute('tYer', 'vec4'), an = attribute('tAnim', 'vec4'), n0 = T.normalGeometry;
    const es = (v: number) => T.step(uz.sub(v).abs(), 0.1);
    // Kanat: omuz ekseninde (z) döner ve açılınca uzar · an: çırpma gücü, çırpma fazı, yürüyüş fazı, gagalama
    const tr = es(1).sub(es(2)), kA = an.x.mul(sin(an.y).mul(1.05).add(0.95)).mul(tr), kc = cos(kA), ks = sin(kA), kq = p0.sub(vec3(tr.mul(0.066), 0.262, 0)).mul(vec3(1, an.x.mul(1.25).add(1), an.x.mul(0.35).add(1)));
    const kan = vec3(kq.x.mul(kc).sub(kq.y.mul(ks)), kq.x.mul(ks).add(kq.y.mul(kc)), kq.z).add(vec3(tr.mul(0.066), 0.262, 0)), kanN = vec3(n0.x.mul(kc).sub(n0.y.mul(ks)), n0.x.mul(ks).add(n0.y.mul(kc)), n0.z);
    const bA = sin(an.z.add(es(4).mul(Math.PI))).mul(0.65).mul(an.w.lessThan(-0.5).select(float(1), float(0))).add(an.x.mul(0.7)), bq = p0.sub(vec3(0, 0.14, 0)), ba = vec3(bq.x, bq.y.mul(cos(bA)).sub(bq.z.mul(sin(bA))).add(0.14), bq.y.mul(sin(bA)).add(bq.z.mul(cos(bA))));
    const bw = smoothstep(0.23, 0.31, p0.y).mul(smoothstep(-0.06, -0.1, p0.z)), gA = an.w.max(0).mul(-1.75).mul(bw), gq = p0.sub(vec3(0, 0.245, -0.09)), gg = vec3(gq.x, gq.y.mul(cos(gA)).sub(gq.z.mul(sin(gA))).add(0.245), gq.y.mul(sin(gA)).add(gq.z.mul(cos(gA))).sub(0.09));
    const kn = es(1).add(es(2)), bc = es(3).add(es(4)), yerel = mix(mix(gg, kan, kn), ba, bc), nY = mix(n0, kanN, kn), c = cos(yer.w), s = sin(yer.w);
    // ileri = (sin h, 0, -cos h)
    const don = (v: any) => vec3(v.x.mul(c).sub(v.z.mul(s)), v.y, v.x.mul(s).add(v.z.mul(c)));
    const ce = varying(attribute('tCesit', 'float')), b = varying(by), pul = p0.mul(vec3(1, 46, 52)).add(vec3(0, sin(p0.z.mul(150)).mul(0.28), 0)), hu = mx_cell_noise_float(vec3(p0.x.sign(), pul.y.floor(), pul.z.add(T.mod(pul.y.floor(), 2).mul(0.5)).floor())), pulK = smoothstep(0.0, 0.55, fract(pul.y)), ince = mx_cell_noise_float(p0.mul(260));
    const beyaz = vec3(0.72, 0.69, 0.62), kizil = mix(vec3(0.3, 0.1, 0.032), vec3(0.42, 0.2, 0.06), hu), benek = mix(vec3(0.06), vec3(0.6), T.step(0.45, hu)), kara = vec3(0.022, 0.024, 0.028);
    const sec = (v: number, x: any, y: any) => ce.sub(v).abs().lessThan(0.5).select(x, y), kuy = varying(smoothstep(0.13, 0.19, p0.z));
    const tuy = mix(sec(0, beyaz, sec(1, kizil, sec(2, benek, kara))), vec3(0.03, 0.035, 0.03), kuy.mul(sec(1, float(0.9), float(0.1)))).mul(ince.mul(0.2).add(0.8)).mul(pulK.mul(0.38).add(0.66));
    const rn = b.greaterThan(4.5).select(vec3(0.008), b.greaterThan(3.5).select(tuy, b.greaterThan(2.5).select(vec3(0.42, 0.018, 0.012), b.greaterThan(1.5).select(vec3(0.42, 0.24, 0.06), tuy))));
    const m = tuyMalzeme(rn, mix(float(0.55), float(1), ince)); m.positionNode = don(yerel).add(yer.xyz); m.normalNode = T.transformNormalToView(varying(don(nY)));
    this.mesh = new THREE.Mesh(g, m); this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.frustumCulled = false;
    for (let i = 0; i < N; i++) {
      const s = 2753 + i * 8.6, t = i % 2 ? 1 : -1, p = yolda(s), en = p.en / 2; let uK = en + 0.34;
      for (let q = 3.4; q > 1.5; q -= 0.3) { // çitin ötesinde boş yer
        const X = p.x + Math.cos(p.yon) * t * (en + q), Z = p.z + Math.sin(p.yon) * t * (en + q); let bos = true;
        for (const o of dunya.engeller) { if (o.sekil === 'daire' ? Math.hypot(o.x - X, o.z - Z) < o.r + 0.4 : o.sekil === 'kutu' && Math.hypot(o.x - X, o.z - Z) < Math.hypot(o.en, o.derinlik) / 2 + 0.3) { bos = false; break; } }
        if (bos) { uK = en + q; break; }
      }
      this.l.push({ s, u: t * (en + 0.12), uK: t * uK, x: 0, z: 0, yon: 0, t: -1, kac: 0, hx: 0, hz: 0 });
    }
    this.sifirla();
  }
  sifirla() { this.l.forEach((q, i) => { const p = yolda(q.s); q.x = p.x + Math.cos(p.yon) * q.u; q.z = p.z + Math.sin(p.yon) * q.u; q.hx = p.x + Math.cos(p.yon) * q.uK + Math.sin(p.yon) * 1.6; q.hz = p.z + Math.sin(p.yon) * q.uK - Math.cos(p.yon) * 1.6; q.yon = karma(i, 3) * 6.28; q.t = -1; q.kac = Math.atan2(q.hx - q.x, -(q.hz - q.z)); }); }
  guncelle(d: KizakDurum, dt: number) {
    this.mesh.visible = d.s > 2640 && d.s < 2880; if (!this.mesh.visible) return; this.z += dt; const z = this.z;
    for (let i = 0; i < N; i++) {
      const q = this.l[i]; if (q.t < 0 && d.s > q.s - Math.max(8, d.hiz * 0.85) - karma(i, 9) * 2) q.t = 0;
      let x = q.x, y0 = 0, zz = q.z, cir = 0, yur = 0, gag = 0;
      if (q.t >= 0) {
        q.t += dt; const n = kis(q.t / 1.05, 0, 1), e = n * (1.6 - 0.6 * n); x += (q.hx - x) * e; zz += (q.hz - zz) * e; y0 = Math.sin(Math.PI * n) * 1.15 * (1 - 0.15 * karma(i, 5)); cir = kar01(0, 0.08, n) * (1 - kar01(0.9, 1, n) * 0.85) * (1 - kar01(1.05, 1.6, q.t)); yur = q.t > 1.05 ? 0 : 1;
        let f = q.kac - q.yon; while (f > Math.PI) f -= 6.28319; while (f < -Math.PI) f += 6.28319; q.yon += f * Math.min(1, dt * 11);
      } else { const c = (z * 0.42 + karma(i, 1) * 5) % 1; gag = c < 0.45 ? 0.55 + 0.45 * Math.abs(Math.sin(c * 28)) : 0.05; gag *= kar01(0, 0.08, c) * (1 - kar01(0.4, 0.5, c)) || 0.03; }
      const a = this.yer.array as Float32Array, b = this.anim.array as Float32Array, o = i * 4; a[o] = x; a[o + 1] = yukseklik(x, zz) + y0; a[o + 2] = zz; a[o + 3] = q.yon;
      b[o] = cir; b[o + 1] = z * 46 + i; b[o + 2] = z * 16 + i; b[o + 3] = yur ? -1 : gag;
    }
    this.yer.needsUpdate = this.anim.needsUpdate = true;
  }
}
