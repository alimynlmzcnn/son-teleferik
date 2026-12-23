import * as THREE from 'three/webgpu';
import { float, mix, sin, smoothstep, uv, vec3 } from 'three/tsl';
import { A } from '../render/atmosfer';

const N = 14, K = 6, BOL = 3, R = 0.0062;
/** Kızak ipi: iki uç bağı ve iki el arasında üç yaylı sarkma; tek ağ, sabit arabellek */
export class Ip {
  ag: THREE.Mesh; private p: THREE.BufferAttribute; private n: THREE.BufferAttribute;
  private sarkma = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()]; private hiz = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  private nok = Array.from({ length: N * BOL + 1 }, () => new THREE.Vector3()); private t = new THREE.Vector3(); private a = new THREE.Vector3(); private b = new THREE.Vector3(); private y = new THREE.Vector3(1, 0, 0);
  constructor() {
    const g = new THREE.BufferGeometry(), H = N * BOL + 1; this.p = new THREE.BufferAttribute(new Float32Array(H * (K + 1) * 3), 3); this.n = new THREE.BufferAttribute(new Float32Array(H * (K + 1) * 3), 3); this.p.setUsage(THREE.DynamicDrawUsage); this.n.setUsage(THREE.DynamicDrawUsage);
    const u = new Float32Array(H * (K + 1) * 2), ix: number[] = []; for (let i = 0; i < H; i++) for (let k = 0; k <= K; k++) { u[(i * (K + 1) + k) * 2] = k / K; u[(i * (K + 1) + k) * 2 + 1] = i / (H - 1); if (i < H - 1 && k < K) { const q = i * (K + 1) + k; ix.push(q, q + 1, q + K + 1, q + 1, q + K + 2, q + K + 1); } }
    g.setAttribute('position', this.p); g.setAttribute('normal', this.n); g.setAttribute('uv', new THREE.BufferAttribute(u, 2)); g.setIndex(ix);
    const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.95, side: THREE.DoubleSide }), s = sin(uv().x.mul(Math.PI * 4).add(uv().y.mul(900))), c = mix(vec3(0.16, 0.10, 0.05), vec3(0.42, 0.31, 0.17), smoothstep(-0.7, 0.6, s)); m.colorNode = c; m.emissiveNode = c.mul(A.gunesRenk as any).mul(float(0.25));
    this.ag = new THREE.Mesh(g, m); this.ag.castShadow = true; this.ag.receiveShadow = true; this.ag.frustumCulled = false; this.ag.name = 'ip';
  }
  /** Noktalar grup uzayında: sol bağ, sol el, sağ el, sağ bağ. sark: her bölümün duruş sarkması (m) */
  guncelle(dt: number, u: THREE.Vector3[], sark: number[], ivme: THREE.Vector3, zemin: number) {
    const g = ivme.length() || 1;
    for (let b = 0; b < BOL; b++) {
      const o = this.sarkma[b], v = this.hiz[b], n = Math.max(1, Math.ceil(dt / 0.01)), h = dt / n, kk = 190;
      for (let i = 0; i < n; i++) { v.x += (ivme.x / g * sark[b] - o.x) * kk * h; v.y += (ivme.y / g * sark[b] - o.y) * kk * h; v.z += (ivme.z / g * sark[b] - o.z) * kk * h; v.multiplyScalar(Math.exp(-7 * h)); o.addScaledVector(v, h); }
      const L = o.length(), m = sark[b] * 1.5 + 0.01; if (L > m) o.multiplyScalar(m / L);
      for (let i = 0; i <= N; i++) { const t = i / N, q = this.nok[b * N + i].lerpVectors(u[b], u[b + 1], t).addScaledVector(o, 4 * t * (1 - t)); if (q.y < zemin + R) q.y = zemin + R; }
    }
    const P = this.p.array as Float32Array, M = this.n.array as Float32Array, H = N * BOL + 1; this.y.set(1, 0, 0);
    for (let i = 0; i < H; i++) {
      this.t.copy(this.nok[Math.min(H - 1, i + 1)]).sub(this.nok[Math.max(0, i - 1)]).normalize(); this.a.copy(this.y).addScaledVector(this.t, -this.y.dot(this.t)); if (this.a.lengthSq() < 1e-4) this.a.set(0, 1, 0).addScaledVector(this.t, -this.t.y); this.a.normalize(); this.y.copy(this.a); this.b.crossVectors(this.t, this.a); const c = this.nok[i];
      for (let k = 0; k <= K; k++) { const f = (k / K) * Math.PI * 2, s = Math.sin(f), d = Math.cos(f), j = (i * (K + 1) + k) * 3, x = this.a.x * d + this.b.x * s, y = this.a.y * d + this.b.y * s, z = this.a.z * d + this.b.z * s; M[j] = x; M[j + 1] = y; M[j + 2] = z; P[j] = c.x + x * R; P[j + 1] = c.y + y * R; P[j + 2] = c.z + z * R; }
    }
    this.p.needsUpdate = this.n.needsUpdate = true;
  }
}
