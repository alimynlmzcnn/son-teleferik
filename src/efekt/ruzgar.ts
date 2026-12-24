import * as THREE from 'three/webgpu';
import type { Kare } from '../contracts/sahne';
import { ortakGurultu } from '../render/dokular';
import { kar01, rng } from '../core/rng';
import { yukseklikTek } from '../track/arazi';
import { IsikMalzeme, ileri, lambaIsigi, T, U } from './ortak';
const { attribute, cameraPosition, dot, float, length, max, mix, mod, positionGeometry, positionWorld, smoothstep, texture, uniform, uv, varying, vec2, vec3, vec4 } = T;

const DERIN = 13; // çizgilerin döndüğü derinlik (m)
/** Şerit: x 0..1 boyunca, y -0,5..0,5 enine */
const serit = (B: number) => {
  const g = new THREE.InstancedBufferGeometry(), p: number[] = [], t: number[] = [], ix: number[] = [];
  for (let i = 0; i <= B; i++) for (let j = 0; j < 2; j++) { p.push(i / B, j - 0.5, 0); t.push(i / B, j); if (i < B && !j) { const a = i * 2; ix.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); } }
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(t, 2)); g.setIndex(ix); return g;
};
const agYap = (g: THREE.InstancedBufferGeometry, m: IsikMalzeme, sira: number) => { const a = new THREE.Mesh(g, m); a.frustumCulled = false; a.renderOrder = sira; return a; };

/**
 * Hız hissi: gidiş eksenini saran ince kar çizgileri (yalnız ekranın çevresinde, yol açık kalır)
 * ve yerde rüzgârla kıvrılarak sürüklenen alçak kar.
 */
export class Ruzgar {
  grup = new THREE.Group();
  // Çizgiler
  private readonly cKap = 520; private cGeo = serit(3); private cizgiler: THREE.Mesh;
  private ileriV = uniform(new THREE.Vector3(0, 0, -1)); private sagV = uniform(new THREE.Vector3(1, 0, 0)); private ustV = uniform(new THREE.Vector3(0, 1, 0));
  private gor = uniform(new THREE.Vector2(1.49, 0.84)); private yol = uniform(0); private boy = uniform(1); private guc = uniform(0);
  // Yerde sürüklenen kar
  private readonly yKap = 110; private yGeo = serit(8); private yer: THREE.Mesh; private v = new Float32Array(110 * 12); private tampon: THREE.InstancedInterleavedBuffer;
  private saat = uniform(0); private yGuc = uniform(0); private r = rng(463); private n = 110; private sira = 0; private birik = 0; private ilk = true; private e = new THREE.Vector3();

  constructor() {
    this.grup.name = 'ruzgar';
    this.cizgiler = this.cizgiKur(); this.yer = this.yerKur();
    this.tampon = (this.yGeo.getAttribute('yA') as THREE.InterleavedBufferAttribute).data as THREE.InstancedInterleavedBuffer;
    this.grup.add(this.cizgiler, this.yer); this.sifirla();
  }

  private cizgiKur() {
    const g = this.cGeo, r = rng(461), t = new Float32Array(this.cKap * 4); for (let i = 0; i < t.length; i++) t[i] = r();
    g.setAttribute('aC', new THREE.InstancedBufferAttribute(t, 4)); g.instanceCount = this.cKap;
    const a = attribute('aC', 'vec4');
    // Açı yukarıdan ölçülür; alttaki dilim boş: kızağın önü hep temiz
    const aci = a.x.sub(0.5).mul(Math.PI * 1.6).add(Math.PI / 2), c = T.cos(aci), s = T.sin(aci), yari = a.y.mul(a.y).mul(3.6).add(1.5);
    const bas = mod(a.z.mul(DERIN).sub(this.yol), DERIN).add(0.7), x = positionGeometry.x, der = bas.add(x.mul(this.boy).mul(a.w.mul(0.8).add(0.6)));
    const radyal = this.sagV.mul(c).add(this.ustV.mul(s)), teget = this.ustV.mul(c).sub(this.sagV.mul(s));
    const eksen = this.ileriV.mul(der).add(radyal.mul(yari));
    // Uca doğru incelir; genişlik derinlikle büyür ki her uzaklıkta birkaç piksel kalsın
    const en = der.mul(0.0038).add(0.001).mul(float(1).sub(x.mul(0.75)));
    const rel = eksen.add(teget.mul(positionGeometry.y.mul(en)));
    const onde = max(dot(rel, U.geri).negate(), 0.05), ekr = vec2(dot(rel, U.sag).div(onde).div(this.gor.x), dot(rel, U.yuk).div(onde).div(this.gor.y));
    const cevre = smoothstep(0.5, 1.0, length(ekr)).mul(smoothstep(-0.95, -0.25, ekr.y).mul(0.6).add(0.4));
    const uc = smoothstep(0.8, 1.9, bas).mul(float(1).sub(smoothstep(DERIN * 0.55, DERIN, bas)));
    const sec = smoothstep(0, 0.12, this.guc.mul(1.12).sub(T.fract(a.w.mul(17.31))));
    const vv = varying(vec3(cevre.mul(uc).mul(sec), x, a.w));
    const q = uv();
    const alfa = float(1).sub(q.y.sub(0.5).abs().mul(2).pow(2)).mul(smoothstep(0, 0.12, vv.y)).mul(float(1).sub(vv.y).pow(0.8)).mul(vv.x).mul(vv.z.mul(0.4).add(0.6)).mul(this.guc.mul(0.25).add(0.45))
      // Kesintisiz cam çubuk gibi durmasın: boyunca tane tane
      .mul(T.sin(vv.y.mul(17).add(vv.z.mul(60))).mul(0.3).add(0.7));
    const m = new IsikMalzeme({ transparent: true, depthWrite: false });
    m.positionNode = cameraPosition.add(rel); m.normalNode = vec3(0, 0.6, 0.8); m.colorNode = vec4(vec3(0.95, 0.975, 1), alfa);
    m.yanit = () => vec3(1).mul(ileri(14).mul(0.9).add(0.34)); m.ortam = vec3(1.15); m.ek = lambaIsigi(positionWorld).mul(0.5);
    return agYap(g, m, 9);
  }

  private yerKur() {
    const g = this.yGeo;
    const t = new THREE.InstancedInterleavedBuffer(this.v, 12); t.setUsage(THREE.DynamicDrawUsage);
    ['yA', 'yB', 'yC'].forEach((n, i) => g.setAttribute(n, new THREE.InterleavedBufferAttribute(t, 4, i * 4))); g.instanceCount = this.yKap;
    // yA: x, z, doğum, ömür · yB: yol boyunca 3 kot, tohum · yC: yön x, z, yol, boy
    const a = attribute('yA', 'vec4'), b = attribute('yB', 'vec4'), c = attribute('yC', 'vec4');
    const yas = this.saat.sub(a.z), nn = yas.div(a.w).clamp(0, 1), x = positionGeometry.x;
    const toplam = c.z.add(c.w), ara = nn.mul(c.z).add(x.mul(c.w)), f = ara.div(toplam);
    const taban = mix(mix(b.x, b.y, f.mul(2).clamp(0, 1)), b.z, f.mul(2).sub(1).clamp(0, 1));
    const yon = vec3(c.x, 0, c.y), dik = vec3(c.y.negate(), 0, c.x);
    const kivrim = T.sin(ara.mul(1.7).add(b.w.mul(40)).sub(this.saat.mul(2.2))).mul(0.22).add(T.sin(ara.mul(0.7).add(b.w.mul(91))).mul(0.3));
    const en = b.w.mul(0.45).add(0.3).mul(T.sin(x.mul(Math.PI)).mul(0.7).add(0.3));
    const orta = vec3(a.x, 0, a.y).add(yon.mul(ara)).add(dik.mul(kivrim)).add(vec3(0, taban, 0));
    // Kenarlardan biri hafif kalkık: alçak kameradan bakınca tamamen yassılaşıp kaybolmaz
    const konum = orta.add(dik.mul(positionGeometry.y.mul(en))).add(vec3(0, positionGeometry.y.add(0.5).mul(b.w.mul(0.22).add(0.14)).mul(T.sin(x.mul(Math.PI)).add(0.15)).add(0.02), 0));
    const uzaklik = length(orta.sub(cameraPosition));
    const gorunur = smoothstep(0, 0.2, nn).mul(float(1).sub(smoothstep(0.65, 1, nn))).mul(T.step(0, yas)).mul(smoothstep(2.5, 7, uzaklik)).mul(float(1).sub(smoothstep(30, 48, uzaklik)));
    const vv = varying(vec3(gorunur, b.w, ara)), q = uv(), gd = ortakGurultu();
    const n1 = texture(gd, vec2(vv.z.mul(0.11).add(vv.y.mul(7)), q.y.mul(0.45).add(vv.y.mul(3)))).g;
    const n2 = texture(gd, vec2(vv.z.mul(0.45).sub(this.saat.mul(0.6)).add(vv.y), q.y.mul(1.3))).b;
    const kenar = smoothstep(0, 0.3, q.x).mul(float(1).sub(smoothstep(0.55, 1, q.x))).mul(float(1).sub(smoothstep(0.35, 1, q.y))).mul(smoothstep(0, 0.12, q.y));
    const alfa = smoothstep(0.34, 0.72, n1.mul(0.55).add(n2.mul(0.55))).mul(kenar).mul(vv.x).mul(this.yGuc).mul(1.2).clamp(0, 0.9);
    const m = new IsikMalzeme({ transparent: true, depthWrite: false });
    m.positionNode = konum; m.normalNode = vec3(0, 1, 0); m.colorNode = vec4(vec3(0.97, 0.985, 1), alfa);
    m.yanit = () => vec3(1).mul(ileri(14).mul(1.1).add(0.3)); m.ortam = vec3(1.05); m.ek = lambaIsigi(positionWorld).mul(0.7);
    const ag = agYap(g, m, 6); ag.receiveShadow = true; return ag;
  }

  oranAyarla(o: number) {
    const k = Math.min(1, o); this.cGeo.instanceCount = Math.round(this.cKap * k);
    this.n = Math.round(this.yKap * k); this.yGeo.instanceCount = this.n; this.sira %= this.n;
  }

  sifirla() {
    this.ilk = true; this.birik = 0; this.sira = 0; this.guc.value = 0; this.yGuc.value = 0;
    for (let i = 0; i < this.yKap; i++) { this.v[i * 12 + 2] = 1e9; this.v[i * 12 + 3] = 1; }
    this.tampon.needsUpdate = true;
  }

  guncelle(k: Kare, dt: number) {
    const d = k.d, h = d.hareketYonu, kam = k.kamera, ilk = this.ilk;
    // Hız çizgileri: 17 m/s üstünde; kapanma sıklaştırır, turbo uzatır
    const hizli = kar01(16.5, 23, d.hiz), turbo = d.turbo > 0 ? d.turboGuc / 3 : 0;
    const hedef = d.kaza ? 0 : Math.min(1, hizli * (0.5 + 0.3 * d.kapanma) + (turbo > 0 ? 0.25 + 0.25 * turbo : 0));
    // Sokak aralarında duvarların üstüne binmesin: şehirde seyrek
    const acik = 1 - 0.35 * kar01(2900, 3100, d.s);
    this.guc.value += (hedef * acik - this.guc.value) * (ilk ? 1 : 1 - Math.exp(-dt * 5));
    const boy = 0.5 + 0.8 * kar01(17, 28, d.hiz) + (turbo > 0 ? 0.45 + 0.75 * turbo : 0);
    this.boy.value += (boy - this.boy.value) * (ilk ? 1 : 1 - Math.exp(-dt * 6));
    this.yol.value = (this.yol.value + d.hiz * (1 + 0.5 * turbo) * dt) % DERIN;
    this.cizgiler.visible = ilk || this.guc.value > 0.01;
    kam.getWorldDirection(this.e);
    const f = this.ileriV.value.set(Math.sin(h), this.e.y, -Math.cos(h)).normalize();
    this.sagV.value.set(Math.cos(h), 0, Math.sin(h)); this.ustV.value.crossVectors(this.sagV.value, f);
    const t = Math.tan((kam.fov * Math.PI) / 360); this.gor.value.set(t * kam.aspect, t);

    // Yerde sürüklenen kar: zirvede bol, aşağı indikçe azalır; duran kızağın çevresinde söner
    const bol = 1 - 0.55 * kar01(900, 1150, d.s) - 0.15 * kar01(2000, 2200, d.s) - 0.18 * kar01(2900, 3100, d.s);
    const y = kar01(1, 11, d.hiz);
    this.yGuc.value += (y * (0.7 + 0.45 * bol) - this.yGuc.value) * (ilk ? 1 : 1 - Math.exp(-dt * 3));
    this.saat.value += dt; this.yer.visible = ilk || this.yGuc.value > 0.01;
    const adet = Math.max(1, Math.round(this.n * bol));
    this.birik += ilk ? adet : dt * (adet / 1.8);
    const w = U.ruzgar.value as THREE.Vector3, W = Math.hypot(w.x, w.z) || 1, wx = w.x / W, wz = w.z / W, r = this.r, v = this.v;
    let say = 0;
    while (this.birik >= 1 && say < adet) {
      this.birik--; say++;
      const o = this.sira * 12; this.sira = (this.sira + 1) % this.n;
      // Kameranın göreceği alana, kızağın varacağı yere doğur
      const omur = 1.4 + r() * 1.2, uz = -2 + Math.pow(r(), 1.2) * 34 + d.hiz * omur * 0.35, yn = (r() - 0.5) * (7 + Math.max(0, uz) * 0.35);
      const yol = 3 + W * (0.6 + r() * 0.5), boyu = 1.6 + r() * 2.8;
      // Rüzgâr durgunken de kar gidiş yönüne dik hafifçe süzülür
      const x = d.x + Math.sin(h) * uz + Math.cos(h) * yn - (wx * yol) / 2, z = d.z - Math.cos(h) * uz + Math.sin(h) * yn - (wz * yol) / 2, L = yol + boyu;
      v[o] = x; v[o + 1] = z; v[o + 2] = this.saat.value - (ilk ? r() * omur : 0); v[o + 3] = omur;
      for (let j = 0; j < 3; j++) v[o + 4 + j] = yukseklikTek(x + (wx * L * j) / 2, z + (wz * L * j) / 2);
      v[o + 7] = r(); v[o + 8] = wx; v[o + 9] = wz; v[o + 10] = yol; v[o + 11] = boyu;
    }
    this.birik = Math.min(this.birik, 4);
    if (say) this.tampon.needsUpdate = true;
    this.ilk = false;
  }
}
