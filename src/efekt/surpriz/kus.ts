import * as THREE from 'three/webgpu';
import type { KizakDurum } from '../../contracts/types';
import { ara, kar01, karma, kis, rng } from '../../core/rng';
import { A } from '../../render/atmosfer';
import { yukseklik } from '../../track/arazi';
import { TOPLAM, yolda } from '../../track/parkur';
import { dunyaKur, type DunyaVerisi } from '../../world/yerlesim';
import { IsikMalzeme, T, bakis } from '../ortak';
import { yumusakAg, type Parca } from '../yumusakag';
import type { Surpriz, SurprizKur } from './tur';
const { abs, attribute, cos, dot, float, max, mix, normalView, positionGeometry, positionViewDirection, pow, sin, smoothstep, uniform, varying, vec3 } = T;

const KARDA = 24, TELDE = 22, N = KARDA + TELDE, KIRPINTI = 4, TUY = 40, SARKMA = 0.42;
type V = [number, number, number];
interface Karga { x: number; y: number; z: number; yon: number; s: number; tel: number; gecik: number; boy: number; yanal: number }

/** Gövde yumuşak ağ, kanat ve bacak düz parça. Model -Z'ye bakar, ayak y=0. */
function kargaAg(): THREE.BufferGeometry {
  const P: number[] = [], Nn: number[] = [], Y: number[] = [], Kt: number[] = [], I: number[] = [];
  const nokta = (p: V, n: V, kisim: number, yan = 0, katli: V = p) => { P.push(...p); Nn.push(...n); Y.push(yan); Kt.push(...katli, kisim); return P.length / 3 - 1; };
  const ag = (ps: Parca[], h: number) => {
    const g = yumusakAg(ps, h, 0.035, 0.006), o = P.length / 3;
    for (let i = 0; i < g.poz.length / 3; i++) nokta([g.poz[i * 3], g.poz[i * 3 + 1], g.poz[i * 3 + 2]], [g.nor[i * 3], g.nor[i * 3 + 1], g.nor[i * 3 + 2]], g.kemik[i * 4]);
    for (const i of g.ix) I.push(i + o);
  };
  const e = (l: Parca[], kemik: number, a: V, b: V, ra: number, rb: number, ez = 1, k = 0.035) => l.push({ a, b, ra, rb, kemik, ez, k });
  const govde: Parca[] = [];
  e(govde, 0, [0, 0.165, -0.045], [0, 0.145, 0.06], 0.074, 0.052);
  e(govde, 0, [0, 0.142, 0.07], [0, 0.128, 0.165], 0.038, 0.02, 1.3);
  e(govde, 4, [0, 0.128, 0.16], [0, 0.118, 0.255], 0.017, 0.012, 2.6, 0.02); // kuyruk
  e(govde, 1, [0, 0.19, -0.085], [0, 0.238, -0.125], 0.052, 0.044);
  e(govde, 2, [0, 0.238, -0.155], [0, 0.218, -0.235], 0.021, 0.004, 0.8, 0.012);
  ag(govde, 0.0115);
  for (const t of [-1, 1]) {
    // bacak ve üç ön bir arka parmak
    const cubuk = (a: V, b: V, r: number) => {
      const g = new THREE.CylinderGeometry(r * 0.7, r, 1, 4, 1, true), v = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), L = v.length();
      g.scale(1, L, 1); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), v.normalize())); g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
      const o = P.length / 3, p = g.attributes.position, n = g.attributes.normal;
      for (let i = 0; i < p.count; i++) nokta([p.getX(i), p.getY(i), p.getZ(i)], [n.getX(i), n.getY(i), n.getZ(i)], 3);
      for (const i of g.index!.array) I.push(i + o);
    };
    const x = t * 0.032; cubuk([x, 0.115, 0.01], [x, 0.008, 0], 0.0085);
    for (const [dx, dz] of [[-0.022, -0.036], [0, -0.045], [0.022, -0.036], [0, 0.03]]) cubuk([x, 0.01, 0], [x + dx, 0.003, dz], 0.0055);
    // Kanat: açık biçim (x açıklık, z veter) ve katlı biçim (gövde yanında geriye uzanan bıçak)
    const kose = (x: number, z: number): [V, V] => {
      const w = kis((x - 0.04) / 0.48, 0, 1), v = kis((z + 0.09) / 0.18, 0, 1);
      return [[t * x, 0.19, z], [t * (0.079 - w * w * 0.066 - v * 0.006), 0.208 - v * 0.085 * (1 - w * 0.8) - w * 0.065, -0.065 + w * 0.3 + v * 0.02]];
    };
    const ucgen = (a: [number, number], b: [number, number], c: [number, number]) => {
      for (const yuz of [1, -1]) { // iki yüz: kanat altı kendi normaliyle aydınlanır
        const id = [a, b, c].map(([x, z]) => { const [ac, kp] = kose(x, z); return nokta([ac[0], ac[1] + yuz * 0.003, ac[2]], [0, yuz, 0], 5, t, [kp[0] + t * yuz * 0.002, kp[1], kp[2]]); });
        if (yuz * t > 0) I.push(id[0], id[2], id[1]); else I.push(id[0], id[1], id[2]);
      }
    };
    const on: [number, number][] = [[0.04, -0.068], [0.13, -0.092], [0.21, -0.098], [0.3, -0.082], [0.37, -0.066]], arka: [number, number][] = [[0.04, 0.078], [0.13, 0.1], [0.21, 0.09], [0.29, 0.082], [0.34, 0.062]];
    for (let i = 0; i < on.length - 1; i++) { ucgen(on[i], on[i + 1], arka[i + 1]); ucgen(on[i], arka[i + 1], arka[i]); }
    // el tüyleri: ayrık parmaklar
    const uc: [number, number][] = [[0.53, -0.062], [0.54, -0.022], [0.515, 0.022], [0.465, 0.062], [0.4, 0.095]];
    for (let i = 0; i < 5; i++) {
      const z0 = -0.066 + i * 0.0256, z1 = z0 + 0.027, [ux, uz] = uc[i];
      ucgen([0.34, z0], [ux, uz - 0.006], [ux - 0.012, uz + 0.012]); ucgen([0.34, z0], [ux - 0.012, uz + 0.012], [0.34, z1]);
    }
  }
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(Nn, 3));
  g.setAttribute('kYan', new THREE.Float32BufferAttribute(Y, 1)); g.setAttribute('kKatli', new THREE.Float32BufferAttribute(Kt, 4)); // w: kısım; WebGPU en çok 8 köşe tamponu alır
  g.setIndex(I);
  return g;
}

class Kargalar implements Surpriz {
  ad = 'kargalar'; grup = new THREE.Group(); s: [number, number] = [0, TOPLAM]; vakit = 'gunduz' as const;
  private l: Karga[] = Array.from({ length: N }, () => ({ x: 0, y: -999, z: 0, yon: 0, s: 0, tel: -1, gecik: 0, boy: 1, yanal: 0 }));
  private tohum = 1; private yerS = -1; private kalkis = -1; private saat = 0; private taraf = 1;
  private yer: THREE.InstancedBufferAttribute; private dur: THREE.InstancedBufferAttribute; private bas: THREE.InstancedBufferAttribute;
  private direkler = new THREE.Group(); private direk: THREE.Group[] = []; private teller: THREE.Mesh[] = [];
  private titre = uniform(0); private titreT = uniform(0);
  private kirpinti: THREE.InstancedMesh;
  private dunya: DunyaVerisi = dunyaKur();
  private _a: V = [0, 0, 0]; private _b: V = [0, 0, 0]; private _c: V = [0, 0, 0]; private _m: V = [0, 0, 0];
  private _yol = { x: 0, y: 0, z: 0, yon: 0, egrilik: 0, en: 0 };
  private _mat = new THREE.Matrix4(); private _q = new THREE.Quaternion(); private _e = new THREE.Euler(); private _v = new THREE.Vector3(); private _o = new THREE.Vector3();

  constructor() {
    const g = kargaAg() as THREE.InstancedBufferGeometry;
    const nitelik = (ad: string) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(ad, a); return a; };
    this.yer = nitelik('kYer'); this.dur = nitelik('kDur'); this.bas = nitelik('kBas'); g.instanceCount = N;
    const m = this.malzeme(), mesh = new THREE.Mesh(g, m); mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false;
    this.direkKur();
    const kg = new THREE.BufferGeometry(); kg.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -1, 0.34, 0, 0, 0, 0, 1, -0.34, 0, 0], 3)); kg.setIndex([0, 2, 1, 0, 3, 2]); kg.computeVertexNormals();
    const km = new THREE.MeshStandardNodeMaterial({ side: THREE.DoubleSide, roughness: 0.9 });
    this.kirpinti = new THREE.InstancedMesh(kg, km, N * KIRPINTI + TUY); this.kirpinti.frustumCulled = false; this.kirpinti.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    const beyaz = new THREE.Color(0.85, 0.88, 0.95), siyah = new THREE.Color(0.012, 0.013, 0.018);
    this._mat.makeScale(0, 0, 0);
    for (let i = 0; i < this.kirpinti.count; i++) { this.kirpinti.setColorAt(i, i < N * KIRPINTI ? beyaz : siyah); this.kirpinti.setMatrixAt(i, this._mat); }
    this.grup.add(mesh, this.direkler, this.kirpinti); this.grup.name = 'kargalar';
  }

  private malzeme() {
    const p0 = positionGeometry, n0 = T.normalGeometry, paket = attribute('kKatli', 'vec4'), katli = paket.xyz, kisim = paket.w, yan = attribute('kYan', 'float');
    const yer = attribute('kYer', 'vec4'), dur = attribute('kDur', 'vec4'), bas = attribute('kBas', 'vec4');
    const acik = dur.x, faz = dur.y, egim = dur.z, yatis = dur.w, gaga = bas.x, bak = bas.y, boy = bas.z, guc = bas.w;
    const es = (v: number) => T.step(abs(kisim.sub(v)), 0.1);
    const xy = (v: any, a: any) => { const c = cos(a), s = sin(a); return vec3(v.x.mul(c).sub(v.y.mul(s)), v.x.mul(s).add(v.y.mul(c)), v.z); };
    // baş: gagalama (x ekseni) ve sağa sola bakma (y ekseni)
    const basA = es(1).add(es(2)), pv = vec3(0, 0.175, -0.07);
    const basDon = (v: any) => { const a = gaga.mul(-1.5).mul(basA), b = bak.mul(basA), y = v.y.mul(cos(a)).sub(v.z.mul(sin(a))), z = v.y.mul(sin(a)).add(v.z.mul(cos(a))); return vec3(v.x.mul(cos(b)).sub(z.mul(sin(b))), y, v.x.mul(sin(b)).add(z.mul(cos(b)))); };
    const govdeP = basDon(p0.sub(pv)).add(pv);
    // uçarken bacaklar karnın altında geriye toplanır
    const kalca = vec3(0, 0.115, 0.01), bq = p0.sub(kalca), bacakA = acik.mul(-1.45), bacakP = vec3(bq.x, bq.y.mul(cos(bacakA)).sub(bq.z.mul(sin(bacakA))), bq.y.mul(sin(bacakA)).add(bq.z.mul(cos(bacakA)))).add(kalca);
    // kuyruk açılır
    const kuyrukP = vec3(p0.x.mul(acik.mul(smoothstep(0.15, 0.26, p0.z)).mul(1.1).add(1)), p0.y, p0.z);
    // kanat: omuzdan çırpar, bilekten ucu gecikir
    const th1 = guc.mul(sin(faz).mul(0.95).add(0.12)).add(float(1).sub(guc).mul(0.16)), th2 = guc.mul(sin(faz.sub(1.15))).mul(0.75).add(float(1).sub(guc).mul(0.05));
    const omuz = vec3(yan.mul(0.045), 0.19, 0), bilek = vec3(yan.mul(0.22), 0.19, 0);
    const disM = smoothstep(0.17, 0.27, abs(p0.x));
    const w1 = xy(p0.sub(bilek), th2.mul(yan).mul(disM)).add(bilek), w2 = xy(w1.sub(omuz), th1.mul(yan)).add(omuz);
    const kanatP = mix(katli, w2, acik), kanatN = xy(xy(n0, th2.mul(yan).mul(disM)), th1.mul(yan));
    const govdeler = es(0).add(basA), kanat = es(5);
    const yerel = govdeP.mul(govdeler).add(bacakP.mul(es(3))).add(kuyrukP.mul(es(4))).add(kanatP.mul(kanat)).mul(boy);
    const nY = mix(mix(n0, basDon(n0), basA), mix(vec3(yan, 0.25, 0).normalize(), kanatN, acik), kanat);
    // yatış (z), eğim (x), yön (y)
    const don = (v: any) => {
      const a = vec3(v.x.mul(cos(yatis)).add(v.y.mul(sin(yatis))), v.y.mul(cos(yatis)).sub(v.x.mul(sin(yatis))), v.z);
      const b = vec3(a.x, a.y.mul(cos(egim)).sub(a.z.mul(sin(egim))), a.y.mul(sin(egim)).add(a.z.mul(cos(egim))));
      const c = cos(yer.w), s = sin(yer.w);
      return vec3(b.x.mul(c).sub(b.z.mul(s)), b.y, b.x.mul(s).add(b.z.mul(c)));
    };
    const m = new IsikMalzeme({ side: THREE.DoubleSide });
    const vk = varying(kisim), boz = varying(T.step(0.7, T.fract(float(T.instanceIndex).mul(0.618034)))), vp = varying(p0);
    // leş kargasının boz yeleği: baş, göğüs ön yüzü, kanat ve kuyruk kara kalır
    const yelek = boz.mul(T.step(vk, 0.5)).mul(smoothstep(-0.09, -0.04, vp.z)).mul(smoothstep(0.14, 0.09, vp.z));
    const kara = vec3(0.006, 0.007, 0.011), renk = mix(mix(kara, vec3(0.13, 0.12, 0.12), yelek), vec3(0.035, 0.03, 0.026), T.step(1.5, vk).mul(T.step(vk, 3.5)));
    // düz kanat yandan bakınca baştan başa "kenar" olur; orada parıltı kısılır, yoksa karga soluk görünür
    const kenar = () => pow(float(1).sub(abs(dot(normalView, positionViewDirection))), 3).mul(mix(float(1), float(0.12), T.step(4.5, vk)));
    m.colorNode = renk;
    m.yanit = ({ L }: { L: unknown }) => {
      const on = pow(max(dot(bakis(), A.gunesYon), 0), 3);
      return renk.mul(max(dot(normalView, L).add(0.3).div(1.3), 0).div(Math.PI)).add(vec3(0.012, 0.018, 0.04).mul(kenar().mul(on.add(0.45)))); // tüyün mavi parıltısı
    };
    m.ortam = renk.add(vec3(0.004, 0.007, 0.016).mul(kenar()));
    m.positionNode = don(yerel).add(yer.xyz);
    m.normalNode = T.transformNormalToView(varying(don(nY)).normalize()).mul(T.faceDirection);
    return m;
  }

  private direkKur() {
    const ahsap = new THREE.MeshStandardNodeMaterial({ color: 0x4a3626, roughness: 0.95 });
    const kar = new THREE.MeshStandardNodeMaterial({ color: 0xe8eef8, roughness: 0.8 });
    const fincan = new THREE.MeshStandardNodeMaterial({ color: 0x2a4a44, roughness: 0.35 });
    const ekle = (g: THREE.Group, geo: THREE.BufferGeometry, m: THREE.Material, x: number, y: number) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, 0); o.castShadow = o.receiveShadow = true; o.frustumCulled = false; g.add(o); };
    const govde = new THREE.CylinderGeometry(0.09, 0.14, 1, 9); govde.translate(0, -0.5, 0);
    for (let i = 0; i < 2; i++) {
      // grubun kökü direğin tepesi: gövde aşağı doğru ölçeklenir
      const d = new THREE.Group(); ekle(d, govde, ahsap, 0, 0.12);
      for (const y of [0, -0.62]) { ekle(d, new THREE.BoxGeometry(0.62, 0.09, 0.09), ahsap, 0, y - 0.1); ekle(d, new THREE.CylinderGeometry(0.03, 0.045, 0.1, 7), fincan, 0, y - 0.02); }
      ekle(d, new THREE.SphereGeometry(0.11, 10, 5, 0, Math.PI * 2, 0, Math.PI / 2), kar, 0, 0.12);
      this.direk.push(d); this.direkler.add(d);
    }
    // tel birim boyda (x: 0..1); köşede sarkma ve kalkış titreşimi eklenir
    const tg = new THREE.CylinderGeometry(1, 1, 1, 5, 40, true); tg.rotateZ(-Math.PI / 2); tg.translate(0.5, 0, 0);
    const tm = new THREE.MeshStandardNodeMaterial({ color: 0x14161c, roughness: 0.6, metalness: 0.3 });
    const p = positionGeometry, u = p.x, orta = u.mul(float(1).sub(u)).mul(4);
    tm.positionNode = vec3(p.x, p.y.mul(0.02).sub(orta.mul(SARKMA)).add(sin(u.mul(Math.PI * 3)).mul(sin(this.titreT.mul(17))).mul(this.titre)), p.z.mul(0.02));
    for (let i = 0; i < 2; i++) { const t = new THREE.Mesh(tg, tm); t.frustumCulled = false; t.castShadow = true; this.teller.push(t); this.direkler.add(t); }
  }

  baslat(tohum: number) { this.tohum = tohum; this.sifirla(); }
  sifirla() {
    this.yerS = -1; this.kalkis = -1; this.saat = 0; this.titre.value = 0;
    this.direkler.visible = false;
    (this.yer.array as Float32Array).fill(-999); this.yer.needsUpdate = true;
    this._mat.makeScale(0, 0, 0); for (let i = 0; i < this.kirpinti.count; i++) this.kirpinti.setMatrixAt(i, this._mat);
    this.kirpinti.instanceMatrix.needsUpdate = true;
  }

  /** Direkler parkurun iki yanında boş ve düz yere dikilebiliyor mu */
  private uygun(s: number): boolean {
    const p = yolda(s, this._yol);
    if (Math.abs(p.egrilik) > 0.006) return false;
    const c = Math.cos(p.yon), sn = Math.sin(p.yon), u = p.en / 2 + 2.3, orta = yukseklik(p.x, p.z);
    for (const t of [-1, 1]) {
      const x = p.x + c * u * t, z = p.z + sn * u * t;
      if (Math.abs(yukseklik(x, z) - orta) > 2.2) return false;
      for (const e of this.dunya.engeller) if ((e.sekil === 'daire' && Math.hypot(e.x - x, e.z - z) < e.r + 1) || (e.sekil === 'kutu' && Math.hypot(e.x - x, e.z - z) < Math.hypot(e.en, e.derinlik) / 2 + 1)) return false;
    }
    return true;
  }

  /** Koşunun ilk karesinde, oyuncunun ilerisine kurar; böylece hangi bölümde başlanırsa başlansın görülür */
  private yerlestir(s0: number) {
    const r = rng(this.tohum * 977 + 13);
    let s = kis(s0 + 150 + r() * 220, 60, TOPLAM - 110), telVar = false;
    for (let i = 0; i < 40 && !telVar; i++) { const a = kis(s + (i % 2 ? -1 : 1) * Math.ceil(i / 2) * 8, 60, TOPLAM - 110); if (this.uygun(a)) { s = a; telVar = true; } }
    this.yerS = s; this.taraf = r() < 0.5 ? -1 : 1;
    const p = yolda(s), c = Math.cos(p.yon), sn = Math.sin(p.yon), U = p.en / 2 + 2.3;
    const ux = [p.x - c * U, p.x + c * U], uz = [p.z - sn * U, p.z + sn * U];
    const tepe = Math.max(yukseklik(ux[0], uz[0]), yukseklik(ux[1], uz[1]), yukseklik(p.x, p.z)) + 4.9;
    this.direkler.visible = telVar;
    for (let i = 0; i < 2; i++) {
      const d = this.direk[i]; d.position.set(ux[i], tepe, uz[i]); d.rotation.set(0, -p.yon, 0); d.children[0].scale.y = tepe - yukseklik(ux[i], uz[i]) + 0.6;
      const t = this.teller[i]; t.position.set(ux[0], tepe + 0.02 - i * 0.62, uz[0]); t.rotation.set(0, -p.yon, 0); t.scale.set(2 * U, 1, 1);
    }
    for (let i = 0; i < N; i++) {
      const k = this.l[i], telde = telVar && i >= KARDA; k.boy = 1.5 + r() * 0.4;
      if (telde) {
        const j = i - KARDA, alt = j % 3 === 2 ? 1 : 0;
        // küçük öbekler hâlinde, aralarda boşluk
        const f = kis(0.06 + (j + (r() - 0.5) * 0.7) / TELDE * 0.88 + Math.sin(j * 1.9) * 0.018, 0.04, 0.96);
        k.tel = alt; k.x = ara(ux[0], ux[1], f); k.z = ara(uz[0], uz[1], f); k.y = tepe + 0.02 - alt * 0.62 - 4 * f * (1 - f) * SARKMA;
        k.yon = p.yon + Math.PI + (r() - 0.5) * 0.7 + (r() < 0.18 ? Math.PI : 0); k.s = s; k.yanal = (f - 0.5) * 2 * U;
        k.gecik = 0.55 + Math.floor(r() * 3) * 0.34 + r() * 0.2;
      } else {
        // üç öbek: oyuncunun yolu üstünde, telin önünde
        const o = i % 3, a = r() * 6.283, q = Math.sqrt(r()) * 3.4;
        const ks = s - 13 + o * 6.5 + Math.sin(a) * q * 1.3, ku = [-0.42, 0.34, -0.05][o] * p.en / 2 + Math.cos(a) * q;
        const y = yolda(ks); k.tel = -1; k.x = y.x + Math.cos(y.yon) * ku; k.z = y.z + Math.sin(y.yon) * ku; k.y = yukseklik(k.x, k.z) - 0.008;
        k.yon = r() * 6.283; k.s = ks; k.yanal = ku;
        k.gecik = o * 0.27 + r() * 0.28;
      }
    }
  }

  /** Sürü merkezi parkuru izleyerek ilerler, yükselir, sonra yana kırılıp uzaklaşır */
  private merkez(t: number, o: V) {
    const ileri = 10 + 11 * Math.min(t, 5) + 9 * Math.max(t - 5, 0), ac = Math.max(t - 3.6, 0);
    const p = yolda(Math.min(this.yerS + ileri, TOPLAM), this._yol), yanal = this.taraf * (Math.sin(t * 0.9) * 3.5 + ac * ac * 2.1);
    const tasma = Math.max(this.yerS + ileri - TOPLAM, 0);
    o[0] = p.x + Math.cos(p.yon) * yanal + Math.sin(p.yon) * tasma; o[2] = p.z + Math.sin(p.yon) * yanal - Math.cos(p.yon) * tasma;
    // yokuşla birlikte dalmaz; yoksa tepenin ardında kaybolur
    o[1] = Math.max(p.y, yolda(this.yerS, this._yol).y - ileri * 0.03) + 4 + Math.min(t, 3) + ac * 2.4;
  }

  /** Kalkıştan t sn sonraki konum: önce dik bir sıçrama, sonra sürünün içindeki yerine */
  private konum(i: number, t: number, o: V) {
    const k = this.l[i], h1 = karma(i, 7), h2 = karma(i, 19), h3 = karma(i, 29);
    const p = yolda(k.s, this._yol), sx = Math.cos(p.yon), sz = Math.sin(p.yon), fx = Math.sin(p.yon), fz = -Math.cos(p.yon);
    const dis = (k.yanal < 0 ? -1 : 1) * (2 + h1 * 3.5), ileri = 3 + h2 * 5;
    const bt = t * t / (t + 0.35), bx = k.x + (sx * dis + fx * ileri) * bt, bz = k.z + (sz * dis + fz * ileri) * bt, by = k.y + (3.6 + h3 * 2.4) * t / (1 + t * 0.22);
    const w = kar01(0.25, 2.6, t);
    if (w <= 0) { o[0] = bx; o[1] = by; o[2] = bz; return; }
    const tg = t + k.gecik, m = this._m; this.merkez(tg, m);
    const a = tg * (1.5 + h3 * 0.5) * this.taraf + h1 * 6.283, rr = (1.4 + 5.2 * Math.sqrt(h2)) * (0.55 + 0.45 * kar01(1, 5, tg));
    o[0] = ara(bx, m[0] + Math.cos(a) * rr, w); o[2] = ara(bz, m[2] + Math.sin(a) * rr * 1.25, w);
    o[1] = ara(by, m[1] + Math.sin(a * 0.8 + h2 * 9) * 1.7 + (h3 - 0.5) * 2.6, w);
  }

  guncelle(d: KizakDurum, dt: number) {
    if (this.yerS < 0) this.yerlestir(d.s);
    this.saat += dt;
    const z = this.saat, kalan = this.yerS - d.s;
    if (this.kalkis < 0 && kalan < 20 + d.hiz && kalan > -30) this.kalkis = z;
    const tau = this.kalkis < 0 ? -1 : z - this.kalkis;
    this.titreT.value = z; this.titre.value = tau > 0.5 ? 0.16 * Math.exp(-(tau - 0.5) * 0.9) : 0;
    const Y = this.yer.array as Float32Array, D = this.dur.array as Float32Array, B = this.bas.array as Float32Array;
    for (let i = 0; i < N; i++) {
      const k = this.l[i], o = i * 4, t = tau < 0 ? -1 : tau - k.gecik, h = karma(i, 3);
      let x = k.x, y = k.y, zz = k.z, yon = k.yon, acik = 0, faz = 0, egim = 0, yatis = 0, gaga = 0, bak = 0, guc = 0, boy = k.boy;
      if (t < 0) {
        // gagalama, etrafa bakma, küçük sekmeler; kalkıştan hemen önce başlar dikilir
        const tik = Math.floor(z * 1.7 + h * 20), huy = karma(i * 31 + tik, 5), f = (z * 1.7 + h * 20) % 1, uyarik = tau >= 0 || kalan < 75;
        bak = (karma(i * 17 + Math.floor(z * 1.1 + h * 9), 11) - 0.5) * 1.8;
        if (k.tel < 0 && !uyarik) {
          if (huy < 0.45) { gaga = Math.sin(Math.PI * kis(f * 1.6, 0, 1)) * 0.95; bak *= 0.2; } else if (huy > 0.86) { y += Math.sin(Math.PI * kis(f * 2.4, 0, 1)) * 0.09; }
        } else if (huy > 0.93) { acik = Math.sin(Math.PI * f) * 0.55; faz = z * 20; guc = 0.4; }
        egim = k.tel < 0 ? -gaga * 0.4 : 0.06 * Math.sin(z * 2 + h * 7);
      } else if (t < 11) {
        const a = this._a, b = this._b, c = this._c; this.konum(i, t, a); this.konum(i, t + 0.09, b); this.konum(i, t + 0.18, c);
        const vx = b[0] - a[0], vy = b[1] - a[1], vz = b[2] - a[2], yatay = Math.hypot(vx, vz), hy = Math.atan2(vx, -vz);
        let don = Math.atan2(c[0] - b[0], -(c[2] - b[2])) - hy; while (don > Math.PI) don -= 6.28319; while (don < -Math.PI) don += 6.28319;
        x = a[0]; y = a[1]; zz = a[2];
        const cik = kar01(0, 0.3, t);
        let f = hy - k.yon; while (f > Math.PI) f -= 6.28319; while (f < -Math.PI) f += 6.28319;
        yon = yatay > 0.02 ? k.yon + f * cik : k.yon;
        acik = kar01(0, 0.14, t); egim = Math.atan2(vy, yatay + 1e-4) * 0.75 + (1 - kar01(0.2, 1.4, t)) * 0.45 * cik; yatis = kis(don * 9, -0.9, 0.9) * kar01(0.3, 1.2, t);
        const suzul = kar01(0.25, 0.7, Math.sin(t * 1.9 + h * 30)) * kar01(2.2, 3.2, t);
        guc = 1 - suzul; faz = t * (31 - 9 * kar01(0.8, 2.5, t)) + h * 6.283;
        y -= Math.sin(faz) * 0.05 * guc;
        boy *= 1 - kar01(9, 11, t);
      } else boy = 0;
      Y[o] = x; Y[o + 1] = y; Y[o + 2] = zz; Y[o + 3] = yon;
      D[o] = acik; D[o + 1] = faz; D[o + 2] = egim; D[o + 3] = yatis;
      B[o] = gaga; B[o + 1] = bak; B[o + 2] = boy; B[o + 3] = guc;
    }
    this.yer.needsUpdate = this.dur.needsUpdate = this.bas.needsUpdate = true;
    if (tau >= 0 && tau < 7) this.savur(tau);
  }

  /** Kalkışta ayak altından kar, havada süzülen tek tük tüy */
  private savur(tau: number) {
    for (let j = 0; j < this.kirpinti.count; j++) {
      const tuy = j >= N * KIRPINTI, i = tuy ? (j - N * KIRPINTI) % N : Math.floor(j / KIRPINTI), k = this.l[i];
      const h = karma(j, 61), h2 = karma(j, 67), h3 = karma(j, 71), t = tau - k.gecik - (tuy ? 0.2 + h * 0.5 : 0), omur = tuy ? 3.5 + h2 * 2 : 0.5 + h2 * 0.5;
      let olcek = 0;
      if (t > 0 && t < omur && (tuy || k.tel < 0)) {
        const a = h * 6.283;
        if (tuy) {
          this.konum(i, 0.2 + h * 0.5, this._a);
          this._v.set(this._a[0] + Math.cos(a) * t * 0.35 + Math.sin(t * 2.6 + a) * 0.3, Math.max(this._a[1] + t * 0.5 * Math.max(1 - t, 0) - t * 0.55, k.y - 4.6 * (k.tel < 0 ? 0 : 1) + 0.02), this._a[2] + Math.sin(a) * t * 0.35);
          this._e.set(Math.sin(t * 3 + a) * 0.9, a + t * 1.3, Math.cos(t * 2.4 + a) * 0.7); olcek = 0.085 * (1 - kar01(omur - 0.7, omur, t));
        } else {
          const hiz = 0.5 + h2 * 1.6;
          this._v.set(k.x + Math.cos(a) * hiz * t, k.y + 0.05 + (1 + h3 * 2.2) * t - 4.9 * t * t * 0.8, k.z + Math.sin(a) * hiz * t);
          this._e.set(t * 9 + a, a, t * 7); olcek = 0.06 * (0.5 + h3) * (1 - t / omur);
        }
      }
      if (olcek > 0) this._mat.compose(this._v, this._q.setFromEuler(this._e), this._o.setScalar(olcek)); else this._mat.makeScale(0, 0, 0);
      this.kirpinti.setMatrixAt(j, this._mat);
    }
    this.kirpinti.instanceMatrix.needsUpdate = true;
  }
}

export const kur: SurprizKur = () => new Kargalar();
