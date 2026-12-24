import * as THREE from 'three/webgpu';
import type { Kare } from '../contracts/sahne';
import { A } from '../render/atmosfer';
import { ortakGurultu } from '../render/dokular';
import { HAVA } from '../render/gok';
import { ara, kar01, karma, kis, rng } from '../core/rng';
import { yukseklikTek } from '../track/arazi';
import { yolda, type YolNokta } from '../track/parkur';
import { IsikMalzeme, ileri, lambaIsigi, T, U } from './ortak';
const { attribute, cameraPosition, cross, dot, float, length, max, min, mix, mod, normalize, positionGeometry, positionWorld, smoothstep, texture, uniform, uv, varying, vec2, vec3, vec4 } = T;

const kart = (g: THREE.InstancedBufferGeometry) => {
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0]), 3));
  g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]), 2)); g.setIndex([0, 1, 2, 0, 2, 3]); return g;
};
/** Kamerayı saran hacimde kar tanesi ve buz tozu. Dünyaya bağlıdır; hızlanınca çizgiye döner. */
export class HavaKari {
  mesh: THREE.Mesh; private geo = kart(new THREE.InstancedBufferGeometry()); private miktar = uniform(1); private cizgi = uniform(1); private akis = uniform(new THREE.Vector3()); private pul = uniform(0.5); private ek = uniform(new THREE.Vector3()); private dusus = uniform(0.9); /** tipide iri ve parlak tane */ private iri = uniform(1);
  private perde = new SisPerdesi(); private o = 1; readonly kap = 3400; /** tipide ulaşılan sayı */ private readonly azami = 8800;
  constructor() {
    const r = rng(5), v = new Float32Array(this.azami * 4); for (let i = 0; i < v.length; i++) v[i] = r();
    this.geo.setAttribute('aT', new THREE.InstancedBufferAttribute(v, 4)); this.geo.instanceCount = this.kap;
    const a = attribute('aT', 'vec4'), kutu = vec3(24, 11, 24);
    const sal = vec3(T.sin(U.saat.mul(a.w.mul(1.3).add(0.5)).add(a.x.mul(40))), T.sin(U.saat.mul(0.9).add(a.z.mul(50))).mul(0.4), T.cos(U.saat.mul(a.w.add(0.6)).add(a.y.mul(40)))).mul(0.35);
    const ham = a.xyz.mul(kutu).add(this.akis).add(sal).sub(cameraPosition);
    const rel = mod(ham.add(kutu.mul(0.5)), kutu).sub(kutu.mul(0.5)), p = rel.add(cameraPosition), uzak = length(rel);
    const buz = T.step(a.w, this.pul); // buz tozu: küçük ve kıvılcımlı; diğerleri pamuksu tane
    const ham2 = mix(a.w.mul(0.005).add(0.0045), a.w.mul(0.0025).add(0.003), buz), boy = max(ham2, uzak.mul(0.0012)).mul(this.iri);
    const hiz = U.ruzgar.add(this.ek).sub(vec3(0, this.dusus, 0)).sub(U.kamHiz), bh = length(hiz).max(0.01), yon = hiz.div(bh);
    const uzun = min(max(bh.sub(3), 0).mul(0.0085), 0.22).mul(this.cizgi), tam = uzun.add(boy.mul(2));
    const yan = normalize(cross(yon, rel).add(vec3(0, 1e-4, 0)));
    const konum = p.add(yon.mul(positionGeometry.x.mul(tam))).add(yan.mul(positionGeometry.y.mul(boy).mul(2)));
    const kenar = float(1).sub(smoothstep(8.5, 11.8, length(rel.xz))).mul(float(1).sub(smoothstep(4.2, 5.4, rel.y.abs()))).mul(smoothstep(1.6, 4.5, uzak));
    const parla = T.sin(a.x.mul(91).add(U.saat.mul(a.y.mul(6).add(3)))).mul(0.5).add(0.5).pow(5);
    const oranU = varying(tam.div(boy.mul(2))), v2 = varying(vec4(kenar.mul(ham2.mul(this.iri).div(boy).pow(1.3)).mul(this.iri).div(uzun.div(boy.mul(2)).mul(0.3).add(1)).mul(T.step(T.fract(a.w.mul(37.7)), this.miktar)), parla, buz, 0));
    const m = new IsikMalzeme({ transparent: true, depthWrite: false });
    const q = vec2(uv().x.sub(0.5).abs().mul(oranU).sub(oranU.sub(1).mul(0.5)).max(0), uv().y.sub(0.5));
    m.positionNode = konum; m.normalNode = vec3(0, 0.6, 0.8); m.colorNode = vec4(vec3(0.95), float(1).sub(smoothstep(0.08, 0.5, length(q))).mul(v2.x).mul(mix(float(0.8), float(0.95), v2.z)));
    m.yanit = () => vec3(1).mul(ileri(20).mul(mix(float(0.9), v2.y.mul(5).add(0.5), v2.z)).add(0.14)); m.ortam = vec3(0.92); m.ek = lambaIsigi(positionWorld).mul(0.9).add(A.ufuk.mul(this.iri.sub(1)));
    this.mesh = new THREE.Mesh(this.geo, m); this.mesh.frustumCulled = false; this.mesh.receiveShadow = true; this.mesh.renderOrder = 8; this.mesh.add(this.perde.mesh);
  }
  oranAyarla(o: number) { this.o = Math.min(1, o / 1.3); this.geo.instanceCount = Math.round(this.kap * this.o); this.perde.oranAyarla(o); }
  guncelle(dt: number, s: number) {
    const w = U.ruzgar.value as THREE.Vector3, a = this.akis.value as THREE.Vector3, e = this.ek.value as THREE.Vector3, W = Math.hypot(w.x, w.z), Y = A.yagis.value;
    // Tipinin rüzgârı mevsimlik esintinin üstüne eklenir; duraklatmada da yerinde kalsın diye ayrı uniform
    e.copy(w).multiplyScalar(HAVA.ruzgar > W ? HAVA.ruzgar / W - 1 : 0); this.dusus.value = 0.9 + HAVA.savrul * 1.7; this.cizgi.value = 1 + HAVA.savrul * 0.5; this.iri.value = 1 + HAVA.savrul * 1.3;
    a.x += (w.x + e.x) * dt; a.y -= this.dusus.value * dt; a.z += (w.z + e.z) * dt;
    this.geo.instanceCount = Math.round(this.kap * this.o * kis(Y, 1, this.azami / this.kap)); this.perde.guncelle(s, dt);
    // Kutu katları atılır: kayan nokta duyarlığı uzun oyunda bozulmaz
    a.x %= 24; a.y %= 11; a.z %= 24;
    const orman = kar01(1000, 1200, s), koy = kar01(2050, 2200, s), sehir = kar01(2950, 3080, s);
    this.miktar.value = ara(ara(ara(0.95, 0.5, orman), 0.4, koy), 0.75, sehir); this.pul.value = ara(ara(0.78, 0.6, orman), 0.25, Math.max(koy, sehir));
    if (A.stil.value) { this.miktar.value = kis(this.miktar.value * Y, 0, 1); this.pul.value = HAVA.pul; }
  }
}
const _y: YolNokta = { x: 0, y: 0, z: 0, yon: 0, egrilik: 0, en: 0 };
/** Yola çapraz duran, araziye uyan sis perdeleri; tipide savrulan kar perdesi olur. Parkura sabittir, içindeki doku rüzgârla akar: belirme ve sıçrama görülmez. */
class SisPerdesi {
  mesh: THREE.Mesh; private readonly kap = 22; private n = 22; private geo = new THREE.InstancedBufferGeometry(); private v = new Float32Array(22 * 16); private tampon = new THREE.InstancedInterleavedBuffer(this.v, 16); private yer = new Int32Array(22).fill(-1);
  private guc = uniform(0); private akis = uniform(0);
  constructor() {
    const B = 21, p: number[] = [], ix: number[] = []; for (let i = 0; i <= B; i++) for (let j = 0; j < 2; j++) { p.push(i / B, j, 0); if (i < B && !j) { const a = i * 2; ix.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); } }
    this.geo.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); this.geo.setIndex(ix); this.tampon.setUsage(THREE.DynamicDrawUsage); this.geo.instanceCount = this.kap;
    ['pA', 'pB', 'pC', 'pD'].forEach((n, i) => this.geo.setAttribute(n, new THREE.InterleavedBufferAttribute(this.tampon, 4, i * 4)));
    // pA: orta x, z, yön x, z · pB, pC: boyunca 8 kot · pD: tohum, uzunluk, yükseklik, yolun ortasına uzaklık
    const a = attribute('pA', 'vec4'), b = attribute('pB', 'vec4'), c = attribute('pC', 'vec4'), d = attribute('pD', 'vec4'), f = positionGeometry.x, g = f.mul(7).clamp(0, 6.999), i = g.floor(), k = g.sub(i);
    const al = (n: any) => mix(mix(mix(b.x, b.y, n.clamp(0, 1)), mix(b.z, b.w, n.sub(2).clamp(0, 1)), T.step(1.5, n)), mix(mix(c.x, c.y, n.sub(4).clamp(0, 1)), mix(c.z, c.w, n.sub(6).clamp(0, 1)), T.step(5.5, n)), T.step(3.5, n));
    const taban = mix(al(i), al(i.add(1)), k), boy = f.sub(0.5).mul(d.y), konum = vec3(a.x.add(a.z.mul(boy)), taban.sub(0.5).add(positionGeometry.y.mul(d.z)), a.y.add(a.w.mul(boy))), gor = cameraPosition.sub(konum), uz = length(gor);
    // Yolun üstünde seyrelir: 45 m ötedeki engel perdenin arkasında kaybolmaz
    const ortaya = boy.add(d.w).abs(), acik = smoothstep(3, 13, ortaya).mul(0.6).add(0.4), dik = float(1).sub(smoothstep(0.72, 0.97, dot(normalize(gor), vec3(a.z, 0, a.w)).abs()));
    const vv = varying(vec4(f, positionGeometry.y, d.x, smoothstep(7, 24, uz).mul(float(1).sub(smoothstep(105, 140, uz))).mul(acik).mul(dik))), by = varying(boy), gd = ortakGurultu();
    const n1 = texture(gd, vec2(by.mul(0.021).sub(this.akis).add(vv.z.mul(7)), vv.y.mul(0.16).add(vv.z.mul(3)))).r, n2 = texture(gd, vec2(by.mul(0.062).sub(this.akis.mul(1.7)), vv.y.mul(0.34).add(vv.z.mul(5)))).g;
    const alfa = smoothstep(0.36, 0.74, n1.mul(0.62).add(n2.mul(0.42))).mul(smoothstep(0, 0.2, vv.x)).mul(float(1).sub(smoothstep(0.8, 1, vv.x))).mul(smoothstep(0, 0.16, vv.y)).mul(float(1).sub(vv.y).pow(1.7)).mul(vv.w).mul(this.guc);
    const m = new IsikMalzeme({ transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true });
    m.positionNode = konum; m.normalNode = vec3(0, 0.7, 0.7); m.colorNode = vec4(vec3(0.95), alfa); m.yanit = () => vec3(1).mul(ileri(9).mul(1.1).add(0.13)); m.ortam = vec3(0.95); m.ek = lambaIsigi(positionWorld).mul(0.4);
    this.mesh = new THREE.Mesh(this.geo, m); this.mesh.frustumCulled = false; this.mesh.receiveShadow = true; this.mesh.renderOrder = 3; this.mesh.visible = false;
  }
  oranAyarla(o: number) { this.n = Math.max(8, Math.min(this.kap, Math.round(this.kap * o))); this.geo.instanceCount = this.n; this.yer.fill(-1); }
  guncelle(s: number, dt: number) {
    const g = HAVA.perde; this.guc.value = g; this.mesh.visible = g > 0.01; if (!this.mesh.visible) return; this.akis.value = (this.akis.value + HAVA.akis * dt) % 1024;
    const ARA = 132 / this.n, i0 = Math.max(0, Math.floor((s - 6) / ARA)); let degisti = false;
    for (let q = i0; q < i0 + this.n; q++) {
      const j = q % this.n; if (this.yer[j] === q) continue; this.yer[j] = q; degisti = true;
      const h1 = karma(q, 1, 41), h2 = karma(q, 2, 41), h3 = karma(q, 3, 41), p = yolda(q * ARA + 8, _y), u = (h1 - 0.5) * 34, uz = 30 + h2 * 22, a = p.yon + (h3 - 0.5) * 1.1, dx = Math.cos(a), dz = Math.sin(a), x = p.x + Math.cos(p.yon) * u, z = p.z + Math.sin(p.yon) * u, o = j * 16, v = this.v;
      v[o] = x; v[o + 1] = z; v[o + 2] = dx; v[o + 3] = dz; for (let k = 0; k < 8; k++) { const l = (k / 7 - 0.5) * uz; v[o + 4 + k] = yukseklikTek(x + dx * l, z + dz * l); }
      v[o + 12] = h1; v[o + 13] = uz; v[o + 14] = 2.2 + h2 * 3.4; v[o + 15] = u;
    }
    if (degisti) this.tampon.needsUpdate = true;
  }
}
/** Zirvede yüzeyi yalayan, yana savrulan rüzgâr karı: araziye uyan, güneşi geçiren ince şeritler */
export class YerKari {
  mesh: THREE.Mesh; private kap = 96; private n = 96; private geo = new THREE.InstancedBufferGeometry(); private tampon: THREE.InstancedInterleavedBuffer; private v = new Float32Array(96 * 12);
  private r = rng(91); private sira = 0; private birik = 0; private guc = uniform(1);
  constructor() {
    const B = 14, p: number[] = [], t: number[] = [], ix: number[] = [];
    for (let i = 0; i <= B; i++) for (let j = 0; j < 2; j++) { p.push(i / B, j - 0.5, 0); t.push(i / B, j); if (i < B && !j) { const a = i * 2; ix.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); } }
    this.geo.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); this.geo.setAttribute('uv', new THREE.Float32BufferAttribute(t, 2)); this.geo.setIndex(ix);
    for (let i = 0; i < this.kap; i++) this.v[i * 12 + 3] = -1e4;
    this.tampon = new THREE.InstancedInterleavedBuffer(this.v, 12); this.tampon.setUsage(THREE.DynamicDrawUsage);
    ['yA', 'yB', 'yC'].forEach((n, i) => this.geo.setAttribute(n, new THREE.InterleavedBufferAttribute(this.tampon, 4, i * 4))); this.geo.instanceCount = this.kap;
    // yA: başlangıç x, z, tohum, t0 · yB: yol boyunca 4 kot · yC: yön x, z, yol, ömür
    const a = attribute('yA', 'vec4'), b = attribute('yB', 'vec4'), c = attribute('yC', 'vec4'), yas = U.saat.sub(a.w), n = yas.div(c.w).clamp(0, 1);
    const boyu = a.z.mul(5).add(5.5), f = n.mul(c.z.sub(boyu)).add(positionGeometry.x.mul(boyu)).div(c.z); // 0..1 yol üzerinde
    const g = f.mul(3).clamp(0, 2.999), i0 = g.floor(), k = g.sub(i0);
    const k0 = mix(b.x, b.y, i0.clamp(0, 1)), y0 = mix(k0, b.z, i0.sub(1).clamp(0, 1)), y1 = mix(mix(b.y, b.z, i0.clamp(0, 1)), b.w, i0.sub(1).clamp(0, 1));
    const yonV = vec3(c.x, 0, c.y), taban = mix(y0, y1, k), dal = T.sin(f.mul(19).add(a.z.mul(40)).add(U.saat.mul(1.7))).mul(0.35);
    const orta = vec3(a.x, 0, a.y).add(yonV.mul(f.mul(c.z))).add(vec3(c.y.negate(), 0, c.x).mul(dal)).add(vec3(0, taban.add(0.12), 0));
    const gor = cameraPosition.sub(orta), bakV = normalize(gor), en = a.z.mul(0.4).add(0.55);
    const yan = normalize(vec3(0, 1, 0).add(vec3(c.y.negate(), 0, c.x).mul(a.z.sub(0.5).mul(1.2)))), konum = orta.add(yan.mul(positionGeometry.y.add(0.22).mul(en)));
    const vv = varying(vec4(f.mul(c.z), a.z, taban, float(1).sub(smoothstep(0.7, 1, n)).mul(smoothstep(0, 0.25, n)).mul(T.step(0, yas)).mul(T.step(yas, c.w)).mul(smoothstep(3, 9, length(gor))).mul(float(1).sub(smoothstep(0.75, 0.97, dot(bakV, yonV).abs())))));
    const gd = ortakGurultu(), q = uv();
    const n1 = texture(gd, vec2(vv.x.mul(0.05).sub(U.saat.mul(0.22)).add(vv.y.mul(7)), q.y.mul(0.3).add(vv.y.mul(3)))).g, n2 = texture(gd, vec2(vv.x.mul(0.16).sub(U.saat.mul(1.0)), q.y.mul(0.55).add(vv.y))).b;
    const ucu = smoothstep(0, 0.3, q.x).mul(float(1).sub(smoothstep(0.6, 1, q.x))), dik = smoothstep(0, 0.2, q.y).mul(float(1).sub(q.y).pow(2));
    const alfa = smoothstep(0.34, 0.72, n1.mul(0.6).add(n2.mul(0.5))).mul(ucu).mul(dik).mul(vv.w).mul(this.guc).mul(1.25).mul(smoothstep(-0.02, 0.16, positionWorld.y.sub(vv.z)));
    const m = new IsikMalzeme({ transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true });
    m.positionNode = konum; m.normalNode = vec3(0, 0.8, 0.6); m.colorNode = vec4(vec3(0.95), alfa); m.yanit = () => vec3(1).mul(ileri(14).mul(0.95).add(0.12)); m.ortam = vec3(0.95);
    this.mesh = new THREE.Mesh(this.geo, m); this.mesh.frustumCulled = false; this.mesh.receiveShadow = true; this.mesh.renderOrder = 5;
  }
  oranAyarla(o: number) { this.n = Math.min(this.kap, Math.round(this.kap * o)); this.geo.instanceCount = this.n; this.sira %= this.n; }
  guncelle(k: Kare, dt: number, tasi: boolean) {
    const sv = HAVA.savrul, hz = 1 + sv * 0.6, g = Math.max(1 - kar01(860, 1060, k.d.s), sv); this.mesh.visible = g > 0.01; this.guc.value = g; if (!this.mesh.visible) return;
    const w = U.ruzgar.value as THREE.Vector3, W = Math.hypot(w.x, w.z), dx = w.x / W, dz = w.z / W;
    this.birik += tasi ? this.n : (dt * this.n) / 2.3;
    const bas = this.sira; let say = 0;
    while (this.birik >= 1 && say < this.n) {
      this.birik--; say++;
      const i = this.sira, o = i * 12, r = this.r; this.sira = (this.sira + 1) % this.n;
      // Kameranın önünde, hız yönünde önde bir alana doğur
      const uz = 3 + Math.pow(r(), 1.3) * 52, yn = (r() - 0.5) * (14 + uz * 0.9), h = k.d.hareketYonu, yol = (13 + r() * 5) * hz, om = (1.7 + r() * 1.1) / hz;
      const x = k.d.x + Math.sin(h) * uz + Math.cos(h) * yn - dx * yol * 0.5, z = k.d.z - Math.cos(h) * uz + Math.sin(h) * yn - dz * yol * 0.5, v = this.v;
      v[o] = x; v[o + 1] = z; v[o + 2] = r(); v[o + 3] = U.saat.value - (tasi ? r() * om : 0);
      for (let j = 0; j < 4; j++) v[o + 4 + j] = yukseklikTek(x + dx * yol * j / 3, z + dz * yol * j / 3);
      v[o + 8] = dx; v[o + 9] = dz; v[o + 10] = yol; v[o + 11] = om;
    }
    this.birik = Math.min(this.birik, 4);
    if (say) { if (bas + say <= this.n) this.tampon.addUpdateRange(bas * 12, say * 12); else this.tampon.addUpdateRange(0, this.v.length); this.tampon.needsUpdate = true; }
  }
}
