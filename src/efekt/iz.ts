import * as THREE from 'three/webgpu';
import type { KizakDurum, Yuzey } from '../contracts/types';
import { A } from '../render/atmosfer';
import { ortakGurultu } from '../render/dokular';
import { yukseklik } from '../track/arazi';
import { bakis, IsikMalzeme, lambaIsigi, T, U } from './ortak';
const { abs, attribute, cameraPosition, clamp, dot, exp, float, max, mix, normalize, positionLocal, positionWorld, pow, reflect, smoothstep, texture, uniform, vec2, vec3, vec4, cameraViewMatrix } = T;

const N = 1040, K = 11, ARA = 0.25;
/** Yüzeye göre iz: [r, g, b, güç] */
const RENK: Record<Yuzey, [number, number, number, number]> = {
  ezilmis: [0.87, 0.9, 0.94, 0.9], sehirkari: [0.5, 0.53, 0.58, 0.6], incekar: [0.6, 0.58, 0.56, 1], derin: [0.82, 0.85, 0.9, 1], camur: [0.13, 0.085, 0.055, 0.9], buz: [0.86, 0.92, 0.97, 0.5], tas: [0.5, 0.5, 0.52, 0.45],
};
/** Kızağın bıraktığı iki oluk, ortadaki ezilme ve kaymadaki geniş sıyrık: 260 m'lik halka tamponlu şerit. */
export class Iz {
  mesh: THREE.Mesh; private geo = new THREE.BufferGeometry();
  private poz = new Float32Array(N * K * 3); private nor = new Float32Array(N * K * 3);
  private yan = new Float32Array(N * K * 4); private bilgi = new Float32Array(N * K * 4); private renk = new Float32Array(N * K * 4);
  private oz: THREE.BufferAttribute[] = [];
  private bas = 0; private uz = 0; private lx = 0; private lz = 0; private acik = false; private yon = 0; private uzU = uniform(0);
  private rk = [0.8, 0.83, 0.88, 1]; private kirli0 = -1; private kirliN = 0;
  constructor() {
    const g = this.geo, ek = (ad: string, d: Float32Array, n: number) => { const a = new THREE.BufferAttribute(d, n); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(ad, a); this.oz.push(a); };
    ek('position', this.poz, 3); ek('normal', this.nor, 3); ek('iYan', this.yan, 4); ek('iBilgi', this.bilgi, 4); ek('iRenk', this.renk, 4);
    const ix = new Uint32Array(N * (K - 1) * 6); let q = 0;
    for (let i = 0; i < N; i++) for (let k = 0; k < K - 1; k++) { const a = i * K + k, b = ((i + 1) % N) * K + k; ix[q++] = a; ix[q++] = a + 1; ix[q++] = b; ix[q++] = b; ix[q++] = a + 1; ix[q++] = b + 1; }
    g.setIndex(new THREE.BufferAttribute(ix, 1));
    // iYan: yan.x, yan.z, enine metre, iki demirin yarı aralığı · iBilgi: boyuna metre, kayma, alfa, dış taraf
    const y = attribute('iYan', 'vec4'), b = attribute('iBilgi', 'vec4'), r = attribute('iRenk', 'vec4'), w = y.z, kay = b.y;
    const gd = ortakGurultu(), boyuna = b.x;
    const nB = texture(gd, vec2(boyuna.mul(0.21), w.mul(0.35))).g.sub(0.5), nI = texture(gd, vec2(boyuna.mul(1.1), w.mul(2.7))).b.sub(0.5);
    const cizik = texture(gd, vec2(boyuna.mul(0.045), w.mul(3.1))).b.sub(0.5);
    const can = (d: any, g2: number) => exp(d.div(g2).pow(2).negate());
    const h = (o: any) => { // iz kesiti (metre)
      const a = abs(o), d = a.sub(y.w);
      const oluk = can(d, 0.034).mul(-0.046).add(can(d.sub(0.078), 0.036).mul(0.011)).add(can(d.add(0.075), 0.032).mul(0.006));
      const orta = float(1).sub(smoothstep(y.w.sub(0.09), y.w.sub(0.02), a)).mul(-0.004);
      const siyrik = float(1).sub(smoothstep(y.w.sub(0.06), y.w.add(0.06), a)).mul(-0.05).add(can(o.mul(b.w).sub(y.w).sub(0.13), 0.1).mul(0.075)).add(can(a.sub(y.w).sub(0.1), 0.06).mul(0.018));
      return mix(oluk.add(orta), siyrik, kay);
    };
    const e = 0.012, h0 = h(w), dh = h(w.add(e)).sub(h(w.sub(e))).div(2 * e);
    const m = new IsikMalzeme({ transparent: true, depthWrite: false });
    const cukur = clamp(h0.mul(-20), 0, 1), kabart = clamp(h0.mul(40), 0, 1);
    const yanV = vec3(y.x, 0, y.y), ileriV = vec3(y.y, 0, y.x.negate());
    const nW = normalize(T.normalLocal.sub(yanV.mul(dh.add(cizik.mul(kay).mul(1.3)).add(nI.mul(0.6)))).add(ileriV.mul(nB.mul(0.5))));
    m.normalNode = normalize(cameraViewMatrix.transformDirection ? cameraViewMatrix.transformDirection(nW) : cameraViewMatrix.mul(vec4(nW, 0)).xyz);
    // Olukta gök ışığı kar içinde yol alır: maviye kayar, tümden kararmaz
    const alb = r.xyz.mul(mix(vec3(1), vec3(0.42, 0.56, 0.86), cukur.mul(0.85))).mul(nI.mul(0.25).add(1)).add(kabart.mul(0.07).mul(r.x));
    const kenar = clamp(max(abs(h0).mul(48), mix(float(0), float(0.75), kay).mul(float(1).sub(smoothstep(y.w.sub(0.1), y.w.add(0.16), abs(w))))), 0, 1);
    const son = float(1).sub(smoothstep(200, 250, this.uzU.sub(boyuna)));
    const alfa = kenar.mul(b.z).mul(son).mul(r.w).mul(nB.mul(0.8).add(0.92)).clamp(0, 0.96);
    m.colorNode = vec4(alb, alfa);
    // Işın üzerinde kameraya doğru çek: ekrandaki yeri değişmez, z-çakışması olmaz
    m.positionNode = positionLocal.add(cameraPosition.sub(positionLocal).mul(0.007));
    const pul = smoothstep(0.71, 0.8, texture(gd, vec2(boyuna.mul(3.1), w.mul(3.1))).a), yansi = pow(max(dot(reflect(bakis(), nW), A.gunesYon), 0), 9);
    m.yanit = () => alb.mul(max(dot(nW, A.gunesYon), 0)).div(Math.PI).add(vec3(1).mul(yansi).mul(pul.mul(0.75).add(0.05)).mul(kabart.add(0.12)).mul(r.x));
    m.ortam = alb.mul(mix(float(1), float(0.72), cukur)); m.ek = alb.mul(lambaIsigi(positionWorld)).mul(0.35);
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.receiveShadow = true; this.mesh.renderOrder = 1;
    void U;
  }
  private kesit(i: number, x: number, z: number, yon: number, yari: number, kay: number, alfa: number, dis: number) {
    const cx = Math.cos(yon), cz = Math.sin(yon), HW = yari + 0.2 + kay * 0.2, e = 0.4;
    let nx = yukseklik(x - e, z) - yukseklik(x + e, z), nz = yukseklik(x, z - e) - yukseklik(x, z + e); const l = Math.hypot(nx, nz, 2 * e); nx /= l; nz /= l; const ny = 2 * e / l;
    for (let k = 0; k < K; k++) {
      const w = ((k / (K - 1)) * 2 - 1) * HW, v = i * K + k, X = x + cx * w, Z = z + cz * w;
      this.poz[v * 3] = X; this.poz[v * 3 + 1] = yukseklik(X, Z) + 0.012; this.poz[v * 3 + 2] = Z;
      this.nor[v * 3] = nx; this.nor[v * 3 + 1] = ny; this.nor[v * 3 + 2] = nz;
      const o = v * 4;
      this.yan[o] = cx; this.yan[o + 1] = cz; this.yan[o + 2] = w; this.yan[o + 3] = yari;
      this.bilgi[o] = this.uz; this.bilgi[o + 1] = kay; this.bilgi[o + 2] = alfa; this.bilgi[o + 3] = dis;
      for (let j = 0; j < 4; j++) this.renk[o + j] = this.rk[j];
    }
    if (this.kirli0 < 0) this.kirli0 = i;
  }
  kopar() { this.acik = false; }
  guncelle(d: KizakDurum) {
    const hedef = RENK[d.yuzey]; for (let j = 0; j < 4; j++) this.rk[j] += (hedef[j] - this.rk[j]) * 0.12;
    if (d.havada || d.kaza || !d.basladi) this.acik = false;
    else {
      let dy = d.hareketYonu - this.yon; while (dy > Math.PI) dy -= 6.28319; while (dy < -Math.PI) dy += 6.28319;
      this.yon = this.acik ? this.yon + Math.max(-0.12, Math.min(0.12, dy)) : d.hareketYonu; // çarpmada kesitler birbirini kesmesin
      const f = d.burun - d.hareketYonu, yari = 0.235 * Math.abs(Math.cos(f)) + 0.52 * Math.abs(Math.sin(f)), kay = Math.min(1, Math.abs(Math.sin(f)) * 2.1), dis = -Math.sign(d.kaymaYonu) || 1;
      if (!this.acik) { // sıfır alfalı çift kesitle yeni parça
        this.uz += 0.01; this.ileri(); this.ileri(); this.kesit(this.bas, d.x, d.z, this.yon, yari, kay, 0, dis);
        this.lx = d.x; this.lz = d.z; this.acik = true; this.ileri();
      }
      let dx = d.x - this.lx, dz = d.z - this.lz, L = Math.hypot(dx, dz);
      while (L > ARA) {
        const o = ARA / L; this.lx += dx * o; this.lz += dz * o; this.uz += ARA;
        this.kesit(this.bas, this.lx, this.lz, this.yon, yari, kay, 1, dis); this.ileri();
        dx = d.x - this.lx; dz = d.z - this.lz; L = Math.hypot(dx, dz);
      }
      const u0 = this.uz; this.uz += L; this.kesit(this.bas, d.x, d.z, this.yon, yari, kay, 1, dis);
      this.kesit((this.bas + 1) % N, d.x, d.z, this.yon, yari, kay, 0, dis); this.uzU.value = this.uz; this.uz = u0;
    }
    this.yukle();
  }
  private ileri() { this.bas = (this.bas + 1) % N; this.kirliN++; }
  private yukle() {
    if (this.kirli0 < 0) return;
    const n = this.kirliN + 2, a = this.kirli0;
    for (const o of this.oz) {
      const s = K * o.itemSize;
      if (n >= N) o.addUpdateRange(0, N * s);
      else if (a + n <= N) o.addUpdateRange(a * s, n * s);
      else { o.addUpdateRange(a * s, (N - a) * s); o.addUpdateRange(0, (a + n - N) * s); }
      o.needsUpdate = true;
    }
    this.kirli0 = -1; this.kirliN = 0;
  }
}
