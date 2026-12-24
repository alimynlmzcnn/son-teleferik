import * as THREE from 'three/webgpu';
import { abs, attribute, cameraPosition, dot, float, max, mix, normalView, oneMinus, positionViewDirection, positionWorld, pow, sin, smoothstep, uniform, vec3 } from 'three/tsl';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import type { HayaletKare } from '../contracts/ilerleme';
import type { HayaletSistemi, Kare } from '../contracts/sahne';
import type { KizakDurum } from '../contracts/types';
import { A } from '../render/atmosfer';
import { yukseklikTek } from '../track/arazi';
import { Deniz } from './deniz';
import { Iskelet } from './iskelet';
import { malzemeAyar } from './malzeme';

const TOZ = 150, OMUR = 0.9, IZGARA = 6, YARI = 1.5;
const kis = THREE.MathUtils.clamp, yum = THREE.MathUtils.smoothstep;
const karma = (i: number) => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

/**
 * Kendi en iyi inişinin yarı saydam görüntüsü. Poz, ikinci bir Deniz ile çözülür; gövde, kızak, ip,
 * buz tozu ve kardaki ışık aynı malzemeyi paylaşır, hangisi olduğunu hV.x (0, 1, 2) söyler.
 */
export class HayaletGorsel implements HayaletSistemi {
  grup = new THREE.Group();
  private ikiz: Deniz; private gorunurluk = uniform(1);
  private d: KizakDurum = { t: 0, basladi: true, x: 0, y: 0, z: 0, hiz: 0, vy: 0, hareketYonu: 0, burun: 0, yatma: 0, kapanma: 0, kayma: 0, kaymaYonu: 0, kaymaSuresi: 0, havada: false, havaSuresi: 0, egim: 0, yalpa: 0, yanalIvme: 0, zorlanma: 0, s: 0, u: 0, yuzey: 'ezilmis', titresim: 0, sarj: 0, turbo: 0, turboGuc: 0, donus: 0, kaza: null, bitti: false };
  private kare = { d: this.d, dt: 0, bolumSaati: 0, olaylar: [] } as unknown as Kare;
  private var_ = false;
  // Buz tozu: halka arabellek; her tanenin doğum yeri, hızı ve yaşı
  private toz: THREE.BufferGeometry; private tp = new Float32Array(TOZ * 3); private tv = new Float32Array(TOZ * 3); private ty = new Float32Array(TOZ).fill(OMUR); private sira = 0; private birikim = 0;
  private isik: THREE.BufferGeometry; private kamera = new THREE.Vector3();

  constructor(deniz: THREE.Object3D, kizak: THREE.Object3D) {
    const model = clone(deniz), k = kizak.clone(true);
    this.ikiz = new Deniz(new Iskelet(model, deniz.userData), model, k, malzemeAyar());
    this.grup.name = 'hayalet'; this.grup.visible = false; this.grup.add(this.ikiz.grup);

    const hV = attribute('hV', 'vec4') as any, tur = hV.x, govdeMi = oneMinus(smoothstep(0.4, 0.6, tur)), isikMi = smoothstep(1.4, 1.6, tur), tozMu = oneMinus(govdeMi).sub(isikMi);
    const z = A.zaman as any, nv = abs(dot(normalView, positionViewDirection as any)), kenar = pow(oneMinus(nv), mix(float(1.4), float(2.2), A.gece as any));
    // Titreşim: yukarı akan ince çizgiler ve düzensiz bir soluk alma
    const cizgi = pow(sin(positionWorld.y.mul(80).sub(z.mul(7))).mul(0.5).add(0.5), 6), nabiz = sin(z.mul(11)).mul(sin(z.mul(17.3))).mul(0.07).add(0.96);
    const govdeRenk = mix(mix(vec3(0.0, 0.018, 0.2), vec3(0.004, 0.06, 0.45), A.gece as any), mix(vec3(0.0, 0.0, 0.055), vec3(0.22, 0.85, 2.1), A.gece as any), kenar).add(vec3(0.02, 0.12, 0.35).mul(cizgi).mul(mix(float(0.35), float(1), A.gece as any)));
    const govdeA = mix(float(0.78), float(0.36), A.gece as any).add(kenar.mul(0.42)).add(cizgi.mul(0.05)).mul(nabiz).mul(smoothstep(2, 5.5, positionWorld.sub(cameraPosition).length()));
    const r = max(oneMinus(hV.zw.length()), 0), tozA = r.mul(r).mul(hV.y), isikA = r.mul(r).mul(hV.y);
    const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, fog: false });
    m.colorNode = govdeRenk.mul(govdeMi).add(vec3(0.2, 0.6, 1.5).mul(tozMu)).add(vec3(0.02, 0.25, 1.0).mul(isikMi));
    m.opacityNode = govdeA.mul(govdeMi).add(tozA.mul(tozMu)).add(isikA.mul(isikMi)).mul(this.gorunurluk as any);
    // Önce yalnız derinlik: kolun, gövdenin arkasında kalan yüzler üst üste binmez
    const on = new THREE.MeshBasicNodeMaterial({ transparent: true, colorWrite: false, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 4 });

    const aglar: THREE.Mesh[] = []; this.ikiz.grup.traverse((o) => { if ((o as THREE.Mesh).isMesh) aglar.push(o as THREE.Mesh); });
    for (const ag of aglar) {
      // Geometri asıl karakterle ortak; yalnız hV eklenen ince bir kopya
      const g = new THREE.BufferGeometry(), e = ag.geometry; g.index = e.index; for (const ad of ['position', 'normal', 'skinIndex', 'skinWeight']) { const a = e.getAttribute(ad); if (a) g.setAttribute(ad, a); }
      g.setAttribute('hV', new THREE.BufferAttribute(new Float32Array(g.getAttribute('position').count * 4), 4)); ag.geometry = g; ag.material = m; ag.castShadow = ag.receiveShadow = false; ag.frustumCulled = false; ag.renderOrder = 9;
      const s = (ag as unknown as THREE.SkinnedMesh).isSkinnedMesh ? (ag as unknown as THREE.SkinnedMesh) : null, kopya = s ? new THREE.SkinnedMesh(g, on) : new THREE.Mesh(g, on);
      if (s) (kopya as unknown as THREE.SkinnedMesh).bind(s.skeleton, s.bindMatrix); kopya.position.copy(ag.position); kopya.quaternion.copy(ag.quaternion); kopya.scale.copy(ag.scale); kopya.frustumCulled = false; kopya.renderOrder = 8; ag.parent!.add(kopya);
    }

    const dortgen = (nokta: number, ix: number[]) => {
      const g = new THREE.BufferGeometry(); for (const [ad, n] of [['position', 3], ['normal', 3], ['hV', 4]] as const) g.setAttribute(ad, new THREE.BufferAttribute(new Float32Array(nokta * n), n).setUsage(THREE.DynamicDrawUsage)); g.setIndex(ix);
      const ag = new THREE.Mesh(g, m); ag.frustumCulled = false; ag.renderOrder = 7; this.grup.add(ag); return ag;
    };
    const ti: number[] = []; for (let i = 0; i < TOZ; i++) ti.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 2, i * 4 + 1, i * 4 + 3);
    const toz = dortgen(TOZ * 4, ti); this.toz = toz.geometry; toz.renderOrder = 10; toz.onBeforeRender = (_r, _s, kam) => { this.kamera.setFromMatrixPosition(kam.matrixWorld); };
    const ii: number[] = [], N = IZGARA + 1; for (let j = 0; j < IZGARA; j++) for (let i = 0; i < IZGARA; i++) { const q = j * N + i; ii.push(q, q + N, q + 1, q + 1, q + N, q + N + 1); }
    this.isik = dortgen(N * N, ii).geometry;
    const h = this.isik.getAttribute('hV'); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) h.setXYZW(j * N + i, 2, 0.6, (i / IZGARA) * 2 - 1, (j / IZGARA) * 2 - 1);
    const th = this.toz.getAttribute('hV'); for (let i = 0; i < TOZ * 4; i++) th.setXYZW(i, 1, 0, i & 1 ? 1 : -1, i & 2 ? 1 : -1);
  }

  goster(k: HayaletKare | null, dt: number, zaman: number) {
    if (!k) { this.grup.visible = this.var_ = false; return; }
    const d = this.d, atla = !this.var_ || Math.hypot(k.x - d.x, k.z - d.z) > 6;
    const uzak = Math.hypot(k.x - A.kizak.value.x, k.z - A.kizak.value.z);
    // Oyuncunun üstündeyken neredeyse yok, uzakta yumuşakça söner
    const g = (0.06 + 0.94 * yum(uzak, 1, 3.5)) * (1 - yum(uzak, 60, 80)); this.gorunurluk.value = g; this.grup.visible = g > 0.001;
    if (!atla && dt <= 0) return;
    const eski = atla ? 0 : 1 - Math.exp(-dt * 10), dx = atla ? 0 : k.x - d.x, dz = atla ? 0 : k.z - d.z;
    if (atla) { d.hiz = d.vy = d.havaSuresi = 0; d.hareketYonu = k.burun; this.ty.fill(OMUR); } else {
      d.hiz += (Math.hypot(dx, dz) / dt - d.hiz) * eski; d.vy += ((k.y - d.y) / dt - d.vy) * eski; if (d.hiz > 0.5) d.hareketYonu = Math.atan2(dx, -dz);
    }
    d.s = k.s; d.x = k.x; d.y = k.y; d.z = k.z; d.burun = k.burun; d.egim = k.egim; d.yalpa = k.yalpa; d.yatma = k.yatma; d.yanalIvme = k.yatma * 5; d.kapanma = k.kapanma;
    d.kayma = Math.min(1, Math.abs(k.kayma)); d.kaymaYonu = d.kayma > 0.05 ? Math.sign(k.kayma) : 0;
    const zemin = yukseklikTek(k.x, k.z); d.havada = k.y - zemin > 0.25; d.havaSuresi = d.havada ? d.havaSuresi + dt : 0;
    if (atla) this.ikiz.sifirla();
    this.var_ = true; this.kare.dt = atla ? 1 / 60 : dt; this.kare.bolumSaati = zaman; this.ikiz.guncelle(this.kare);
    this.tozYaz(dt); this.isikYaz(zemin);
  }

  private tozYaz(dt: number) {
    const d = this.d, P = this.tp, V = this.tv, fx = Math.sin(d.hareketYonu), fz = -Math.cos(d.hareketYonu), rx = -fz, rz = fx;
    this.birikim = Math.min(TOZ / 4, this.birikim + dt * Math.min(150, d.hiz * 9));
    for (; this.birikim >= 1; this.birikim--) {
      const i = this.sira++ % TOZ, j = i * 3, a = karma(this.sira), b = karma(this.sira + 0.37), c = karma(this.sira + 0.71), yan = (a < 0.5 ? -0.24 : 0.24) + (b - 0.5) * 0.14, geri = 0.55 + c * d.hiz * dt;
      P[j] = d.x - fx * geri + rx * yan; P[j + 1] = d.y + 0.04 + b * 0.08; P[j + 2] = d.z - fz * geri + rz * yan;
      // Taneler hayaletin hızının küçük bir bölümünü taşır: arkada çizgi kalır
      const s = d.hiz * 0.12, sac = (a * 7 % 1) - 0.5; V[j] = fx * s + rx * sac * 0.7; V[j + 1] = 0.15 + c * 0.55; V[j + 2] = fz * s + rz * sac * 0.7; this.ty[i] = 0;
    }
    const p = this.toz.getAttribute('position'), h = this.toz.getAttribute('hV'), kam = this.kamera, sur = Math.exp(-dt * 2.5);
    for (let i = 0; i < TOZ; i++) {
      const j = i * 3, y = (this.ty[i] = Math.min(OMUR, this.ty[i] + dt)), o = y / OMUR;
      V[j] *= sur; V[j + 1] = V[j + 1] * sur - dt * 0.3; V[j + 2] *= sur; P[j] += V[j] * dt; P[j + 1] += V[j + 1] * dt; P[j + 2] += V[j + 2] * dt;
      // Hareket yönünde uzayan, kameraya dönük ince çentik
      const x = P[j], yy = P[j + 1], z = P[j + 2], cx = kam.x - x, cy = kam.y - yy, cz = kam.z - z, u = y < OMUR ? 0.14 + karma(i) * 0.2 : 0, gen = y < OMUR ? 0.045 + o * 0.08 : 0;
      let ex = -fz * cy, ey = fz * cx - fx * cz, ez = fx * cy; const l = gen / (Math.hypot(ex, ey, ez) || 1); ex *= l; ey *= l; ez *= l;
      for (let v = 0; v < 4; v++) { const a = v & 1 ? u : -u, b = v & 2 ? 1 : -1; p.setXYZ(i * 4 + v, x + fx * a + ex * b, yy + ey * b, z + fz * a + ez * b); h.setY(i * 4 + v, (1 - o) * 0.95); }
    }
    p.needsUpdate = h.needsUpdate = true;
  }

  /** Kızağın altında kara oturan soluk ışık; hayalet yükseldikçe solar */
  private isikYaz(zemin: number) {
    const d = this.d, p = this.isik.getAttribute('position'), h = this.isik.getAttribute('hV'), N = IZGARA + 1, a = 0.6 * (1 - kis((d.y - zemin) / 2, 0, 1));
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const x = d.x + ((i / IZGARA) * 2 - 1) * YARI, z = d.z + ((j / IZGARA) * 2 - 1) * YARI; p.setXYZ(j * N + i, x, yukseklikTek(x, z) + 0.08, z); h.setY(j * N + i, a); }
    p.needsUpdate = h.needsUpdate = true;
  }
}
