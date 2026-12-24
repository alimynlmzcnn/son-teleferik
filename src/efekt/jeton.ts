import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Kare } from '../contracts/sahne';
import type { JetonSim } from '../sim/jeton';
import { kis } from '../core/rng';
import { yukseklik } from '../track/arazi';
import { T, U } from './ortak';
const { attribute, cameraPosition, dot, exp, float, fract, length, mix, mx_noise_float, normalView, positionGeometry, positionViewDirection, positionWorld, smoothstep, uv, vec3 } = T;

const R = 0.3, ENCOK = 96, UCUS = 16, UCUS_SURE = 0.25, PATLAMA = 0.35, KIVILCIM = 7, FX = UCUS * (KIVILCIM + 2), LISTE = 512;
const BAKIR = new THREE.Color(0xc87846), GUMUS = new THREE.Color(0xc9d6e4), ALTIN = new THREE.Color(0xffbe3a);
const renk = (deger: number, carpan: number) => (deger >= 25 * carpan ? ALTIN : deger >= 5 * carpan ? GUMUS : BAKIR);

/** Kalın kenarlı disk, iki yüzde kabin kabartması ve nokta dizisi. kab: 0 çukur zemin, 1 kabarık */
function jetonGeo(): THREE.BufferGeometry {
  const parca: THREE.BufferGeometry[] = [];
  const ekle = (g: THREE.BufferGeometry, kab: number) => {
    const n = g.index ? g.toNonIndexed() : g;
    n.setAttribute('kab', new THREE.BufferAttribute(new Float32Array(n.attributes.position.count).fill(kab), 1)); parca.push(n);
  };
  const V = (r: number, y: number) => new THREE.Vector2(r * R, y * R);
  const govde = (pts: THREE.Vector2[], kab: number) => { const g = new THREE.LatheGeometry(pts, 32).toNonIndexed().rotateX(Math.PI / 2); g.computeVertexNormals(); ekle(g, kab); };
  govde([V(0, -0.09), V(0.77, -0.09)], 0); govde([V(0.77, -0.09), V(0.82, -0.18), V(0.95, -0.18), V(1, -0.11), V(1, 0.11), V(0.95, 0.18), V(0.82, 0.18), V(0.77, 0.09)], 0.7); govde([V(0.77, 0.09), V(0, 0.09)], 0);
  const cokgen = (p: number[]) => { const s = new THREE.Shape(); s.moveTo(p[0] * R, p[1] * R); for (let i = 2; i < p.length; i += 2) s.lineTo(p[i] * R, p[i + 1] * R); return s; };
  const kabin = cokgen([-0.36, -0.46, 0.36, -0.46, 0.44, -0.34, 0.44, 0.1, -0.44, 0.1, -0.44, -0.34]);
  for (const x of [-0.33, 0.05]) kabin.holes.push(cokgen([x, -0.22, x, -0.01, x + 0.28, -0.01, x + 0.28, -0.22]));
  const sekiller = [kabin, cokgen([-0.5, 0.1, 0.5, 0.1, 0.34, 0.22, -0.34, 0.22]), cokgen([-0.045, 0.2, 0.045, 0.2, 0.045, 0.46, -0.045, 0.46]), cokgen([-0.62, 0.36, 0.62, 0.5, 0.62, 0.57, -0.62, 0.43])];
  for (const yuz of [0, Math.PI]) {
    ekle(new THREE.ExtrudeGeometry(sekiller, { depth: 0.022, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.006, bevelSegments: 1 }).translate(0, 0, 0.09 * R).rotateY(yuz), 1);
    for (let i = 0; i < 20; i++) { const a = (i / 20) * Math.PI * 2; ekle(new THREE.SphereGeometry(0.048 * R, 5, 3).translate(Math.cos(a) * 0.885 * R, Math.sin(a) * 0.885 * R, 0.18 * R).rotateY(yuz), 1); }
  }
  return mergeGeometries(parca);
}

const ornekli = (g: THREE.BufferGeometry, ad: string, boy: number, n: number) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(n * boy), boy); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(ad, a); return a; };

function jetonMalzeme() {
  const m = new THREE.MeshStandardNodeMaterial() as any, tint = attribute('tint', 'vec3'), kab = attribute('kab', 'float'), g = positionGeometry;
  const leke = mx_noise_float(g.mul(17)).mul(0.5).add(0.5), ince = mx_noise_float(g.mul(61));
  // Aşınma: çukurlar kararır, kabarıklar sürtüne sürtüne parlamış
  const ton = mix(mix(float(0.22), float(0.5), leke), mix(float(0.95), float(1.25), leke), kab).add(ince.mul(0.07));
  m.colorNode = tint.mul(ton); m.metalnessNode = float(0.85); m.roughnessNode = mix(float(0.55), float(0.26), kab).add(leke.mul(0.12));
  // Tek parıltı: çapraz bir bant ara sıra yüzün üstünden geçer
  const t = fract(U.saat.mul(0.45).add(attribute('faz', 'float'))).mul(2.6).sub(0.8), bant = exp(g.x.add(g.y).sub(t).pow(2).mul(-260));
  const kenar = float(1).sub(dot(normalView, positionViewDirection).abs()).pow(3);
  const uzak = smoothstep(30, 140, length(positionWorld.sub(cameraPosition)));
  // Alt ışık: gölgede ve akşamda da seçilsin
  m.emissiveNode = tint.mul(ton.mul(0.16).add(kenar.mul(0.22))).mul(uzak.mul(1.4).add(1)).add(mix(tint, vec3(1), 0.6).mul(bant.mul(kab.mul(0.9).add(0.5)).mul(1.5)));
  return m;
}

/** Sissiz kart malzemesi. Halka ve kıvılcım toplamalı (sis açık olsa boş pikseller de aydınlanırdı); leke normal karışır, çünkü toplamalı ışık parlak karda beyaza gidip kayboluyor. */
function isikMalzeme(renkDugum: any, alfa: any, karisim: THREE.Blending = THREE.AdditiveBlending) {
  const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: karisim, side: THREE.DoubleSide, fog: false, forceSinglePass: true }) as any;
  m.colorNode = renkDugum; m.opacityNode = alfa; return m;
}

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _p = new THREE.Vector3(), _o = new THREE.Vector3(), _n = new THREE.Vector3(), _kam = new THREE.Vector3();
const _y = new THREE.Vector3(0, 1, 0), _z = new THREE.Vector3(0, 0, 1), _sifir = new THREE.Matrix4().makeScale(0, 0, 0);

/** Kameranın dibindeki jeton dev görünüp yolu ve kızağı örter: 4,5 m'den yaklaştıkça küçülür, 1,5 m'de yok olur */
const yakinlik = (x: number, y: number, z: number) => { const t = kis((Math.hypot(x - _kam.x, y - _kam.y, z - _kam.z) - 1.5) / 3, 0, 1); return t * t * (3 - 2 * t); };

/** Eski teleferik jetonları: döner, parlar, alınınca kızağa uçar ve halka ile kıvılcım bırakır. */
export class JetonGorsel {
  grup = new THREE.Group(); private sim: JetonSim | null = null;
  private ag: THREE.InstancedMesh; private leke: THREE.InstancedMesh; private fx: THREE.InstancedMesh;
  private tint: THREE.InstancedBufferAttribute; private faz: THREE.InstancedBufferAttribute; private lTint: THREE.InstancedBufferAttribute; private fTint: THREE.InstancedBufferAttribute; private fTur: THREE.InstancedBufferAttribute;
  /** Uçuşlar: yaş (<0 boş), başlangıç x y z; renk ve tohum ayrı */
  private yas = new Float32Array(UCUS).fill(-1); private bas = new Float32Array(UCUS * 3); private uRenk: THREE.Color[] = Array.from({ length: UCUS }, () => BAKIR); private uNo = new Int32Array(UCUS); private sira = 0;
  /** Jeton altındaki kar: yükseklik ve eğim bir kez okunur */
  private zemin = new Float32Array(LISTE * 3).fill(NaN);

  /** Önceki karede yazılan jeton, leke ve kart sayısı: boş ağın tamponu yeniden yüklenmez */
  private onceki = [0, 0, 0];

  constructor() {
    const g = jetonGeo(), lg = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), fg = new THREE.PlaneGeometry(1, 1);
    this.tint = ornekli(g, 'tint', 3, ENCOK); this.faz = ornekli(g, 'faz', 1, ENCOK); this.lTint = ornekli(lg, 'tint', 4, ENCOK); this.fTint = ornekli(fg, 'tint', 3, FX); this.fTur = ornekli(fg, 'tur', 2, FX);
    this.ag = new THREE.InstancedMesh(g, jetonMalzeme(), ENCOK);
    const d = length(uv().sub(0.5)).mul(2), lt = attribute('tint', 'vec4');
    this.leke = new THREE.InstancedMesh(lg, isikMalzeme(lt.xyz, float(1).sub(d).max(0).pow(1.3).mul(lt.w), THREE.NormalBlending), ENCOK);
    const tur = attribute('tur', 'vec2'), halka = exp(d.sub(0.8).pow(2).mul(-110)), nokta = float(1).sub(d).max(0).pow(1.5), pat = exp(d.mul(d).mul(-4.5)).mul(float(1).sub(d).max(0));
    const sekil = tur.x.lessThan(0.5).select(halka, tur.x.lessThan(1.5).select(nokta, pat));
    this.fx = new THREE.InstancedMesh(fg, isikMalzeme(attribute('tint', 'vec3').mul(3.2), sekil.mul(tur.y)), FX);
    // Kartlar boşken de çizilir (sıfır ölçek): gölgelendiriciler ilk karede derlenir
    for (const a of [this.ag, this.leke, this.fx]) { a.frustumCulled = false; for (let i = 0; i < a.instanceMatrix.count; i++) a.setMatrixAt(i, _sifir); a.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.grup.add(a); }
    this.leke.renderOrder = 2; this.fx.renderOrder = 8;
  }
  bagla(sim: JetonSim) { this.sim = sim; }

  private koy(n: number, x: number, y: number, z: number, aci: number, olcek: number, r: THREE.Color, faz: number) {
    _q.setFromAxisAngle(_y, aci); this.ag.setMatrixAt(n, _m.compose(_p.set(x, y, z), _q, _o.setScalar(olcek)));
    this.tint.setXYZ(n, r.r, r.g, r.b); this.faz.setX(n, faz);
  }
  private kart(n: number, x: number, y: number, z: number, bak: THREE.Quaternion, aci: number, en: number, boy: number, r: THREE.Color, tur: number, guc: number) {
    _q.copy(bak).multiply(_q2.setFromAxisAngle(_z, aci)); this.fx.setMatrixAt(n, _m.compose(_p.set(x, y, z), _q, _o.set(en, boy, 1)));
    this.fTint.setXYZ(n, r.r, r.g, r.b); this.fTur.setXY(n, tur, guc);
  }

  guncelle(k: Kare, dt: number) {
    const s = this.sim; if (!s) return; const d = k.d;
    for (const o of k.olaylar) {
      if (o.tur !== 'jeton') continue; const i = this.sira++ % UCUS;
      this.yas[i] = 0; this.bas[i * 3] = o.x; this.bas[i * 3 + 1] = o.y; this.bas[i * 3 + 2] = o.z; this.uRenk[i] = renk(o.deger, s.carpan); this.uNo[i] = o.no ?? 0;
    }
    let n = 0, l = 0;
    k.kamera.getWorldPosition(_kam);
    // Liste s'ye göre sıralı: penceredeki ilk jeton ikili aramayla bulunur
    const L = s.liste; let a = 0, b = L.length;
    while (a < b) { const m = (a + b) >> 1; if (L[m].s < d.s - 12) a = m + 1; else b = m; }
    for (; a < L.length; a++) {
      const j = L[a]; if (j.s > d.s + 170 || n >= ENCOK - UCUS) break; if (s.alinan[j.no]) continue;
      const yakin = yakinlik(j.x, j.y, j.z); if (yakin <= 0) continue;
      const r = renk(j.deger, 1), uzak = kis((j.s - d.s - 25) / 130, 0, 1), olcek = (j.deger === 25 ? 1.35 : j.deger === 5 ? 1.18 : 1.08) * (1 + uzak * 0.7) * yakin;
      this.koy(n++, j.x, j.y + Math.sin(k.zaman * 2.1 + j.no * 0.7) * 0.035, j.z, k.zaman * 1.9 + j.no * 0.42, olcek, r, (j.no * 0.137) % 1);
      const z = this.zemin, b = (j.no % LISTE) * 3;
      if (Number.isNaN(z[b])) { z[b] = yukseklik(j.x, j.z); z[b + 1] = (yukseklik(j.x - 0.4, j.z) - yukseklik(j.x + 0.4, j.z)) / 0.8; z[b + 2] = (yukseklik(j.x, j.z - 0.4) - yukseklik(j.x, j.z + 0.4)) / 0.8; }
      const yuk = kis(1 - (j.y - z[b] - 0.62) / 1.8, 0, 1);
      _q.setFromUnitVectors(_y, _n.set(z[b + 1], 1, z[b + 2]).normalize()); this.leke.setMatrixAt(l, _m.compose(_p.set(j.x, z[b] + 0.045, j.z), _q, _o.setScalar(1.8 * olcek))); this.lTint.setXYZW(l++, r.r, r.g * 0.8, r.b * 0.5, 0.5 * yakin * yuk * (1 - uzak * 0.5));
    }
    let f = 0;
    const bak = k.kamera.quaternion, hx = d.x, hy = d.y + 0.55, hz = d.z;
    for (let i = 0; i < UCUS; i++) {
      let t = this.yas[i]; if (t < 0) continue; const r = this.uRenk[i];
      if (t < UCUS_SURE) {
        const q = t / UCUS_SURE, e = q * q, b = i * 3, x = this.bas[b] + (hx - this.bas[b]) * e, y = this.bas[b + 1] + (hy - this.bas[b + 1]) * e + Math.sin(q * Math.PI) * 0.45, z = this.bas[b + 2] + (hz - this.bas[b + 2]) * e;
        this.koy(n++, x, y, z, k.zaman * 14, (1.15 - 0.65 * e) * yakinlik(x, y, z), r, 0.3);
      } else {
        const q = (t - UCUS_SURE) / PATLAMA, son = 1 - q, ac = 1 - son * son, no = this.uNo[i];
        this.kart(f++, hx, hy, hz, bak, 0, 0.5 + 1.7 * ac, 0.5 + 1.7 * ac, r, 0, son);
        this.kart(f++, hx, hy - 0.4, hz, bak, 0, 0.7 + 0.8 * ac, 0.45 + 0.35 * ac, r, 2, son * son * 0.8);
        for (let m = 0; m < KIVILCIM; m++) {
          const a = (m / KIVILCIM) * Math.PI * 2 + no * 2.399, uz = (0.35 + 0.75 * ac) * (1 + 0.35 * Math.sin(no * 7 + m * 3)), x = Math.cos(a) * uz, y = Math.sin(a) * uz;
          _n.set(x, y, 0).applyQuaternion(bak);
          this.kart(f++, hx + _n.x, hy + _n.y - q * q * 0.35, hz + _n.z, bak, a, 0.5 * son + 0.08, 0.11 * son + 0.03, r, 1, Math.min(1, son * 1.6));
        }
      }
      t += dt; this.yas[i] = t > UCUS_SURE + PATLAMA ? -1 : t;
    }
    // Sayı en az 1: boş ağ çizimden düşerse gölgelendiricisi oyun ortasında derlenir
    this.ag.count = Math.max(1, n); this.leke.count = Math.max(1, l); this.fx.count = Math.max(1, f);
    const o = this.onceki;
    if (n || o[0]) { if (!n) this.ag.setMatrixAt(0, _sifir); this.ag.instanceMatrix.needsUpdate = this.tint.needsUpdate = this.faz.needsUpdate = true; }
    if (l || o[1]) { if (!l) this.leke.setMatrixAt(0, _sifir); this.leke.instanceMatrix.needsUpdate = this.lTint.needsUpdate = true; }
    if (f || o[2]) { if (!f) this.fx.setMatrixAt(0, _sifir); this.fx.instanceMatrix.needsUpdate = this.fTint.needsUpdate = this.fTur.needsUpdate = true; }
    o[0] = n; o[1] = l; o[2] = f;
  }
  sifirla() { this.yas.fill(-1); }
}
