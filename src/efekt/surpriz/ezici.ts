import * as THREE from 'three/webgpu';
import * as TSL from 'three/tsl';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { A } from '../../render/atmosfer';
import { ara, kar01, kis, rng } from '../../core/rng';
import { yandan, yolda } from '../../track/parkur';
import { yukseklikTek } from '../../track/arazi';
import { dunyaKur } from '../../world/yerlesim';
import { DIREKLER } from '../../sim/kabin';
import type { KizakDurum } from '../../contracts/types';
import type { SurprizKur } from './tur';

const { abs, attribute, cameraPosition, cos, dot, exp, float, fract, hash, instanceIndex, max, mix, normalize, normalWorldGeometry, oneMinus, positionWorld, pow, sin, smoothstep, transformNormalToView, uniform, uv, vec2, vec3 } = TSL as any;

/** Yol ızgarası: a = gidiş yönünde metre, v = sağa metre */
const DA = 0.5, DV = 0.5, YARIV = 6.5, NV = (YARIV / DV) * 2 + 1, ONDE = 17, NAEN = (48 + 60 + ONDE) / DA + 1, HIZ = 2.3;
/** Palet döngüsü: aks arası yarısı ve teker yarıçapı */
const PY = 1.55, PR = 0.5, CEVRE = 4 * PY + 2 * Math.PI * PR, DIS = 40, PALET_X = 1.42;

interface Yer { s1: number; taraf: number; e: number; on: number; gidis: number }

/** Boş ve düz bir koridor arar. Ormanda ağaçsız tek açıklık atlama boşluğunun yanıdır. */
function yerSec(tohum: number): Yer {
  const nesneler = dunyaKur().nesneler, r = rng(tohum * 7 + 3);
  const olc = (y: Yer) => {
    const uz = y.on + y.gidis + 6, s0 = y.s1 - uz;
    let ceza = 0;
    for (const n of nesneler) {
      if (n.s < s0 - 2 || n.s > y.s1 + 2) continue;
      const u = y.taraf * (yolda(n.s).en / 2 + y.e), pay = n.tur === 'dagevi' ? 9 : n.tur === 'kaya' ? 2.4 + n.olcek : 2.8;
      if (Math.abs(n.u - u) < pay) ceza += n.tur === 'cali' ? 3 : 20;
    }
    for (let s = s0; s < y.s1; s += 3) {
      const u = y.taraf * (yolda(s).en / 2 + y.e), a = yandan(s, u - 1.6), b = yandan(s, u + 1.6), c = yandan(s + 3, u);
      const h = yukseklikTek(a.x, a.z), k = yukseklikTek(b.x, b.z), o = yandan(s, u);
      ceza += Math.abs(h - k) * 0.6 + Math.abs(yukseklikTek(c.x, c.z) - yukseklikTek(o.x, o.z)) * 0.3;
      // Yoldan görünsün: yol kotunun çok altında ya da üstünde kalmasın
      const kot = (h + k) / 2 - o.y;
      ceza += Math.max(0, kot - 3.5, -1.5 - kot) * 0.8;
      // Teleferik direğinin içinden geçmesin
      if (DIREKLER.some((d) => Math.hypot(d.x - o.x, d.z - o.z) < 5)) ceza += 40;
    }
    return ceza / uz;
  };
  const orman: Yer[] = [-1, 1].flatMap((taraf) => [7, 10].map((e) => ({ s1: 1749, taraf, e, on: 26, gidis: 16 })));
  const zirve: Yer[] = [];
  for (let s1 = 320; s1 <= 740; s1 += 30) for (const taraf of [-1, 1]) for (const e of [8, 11, 15]) zirve.push({ s1, taraf, e, on: 45, gidis: 56 });
  const sec = (l: Yer[]) => l.map((y) => ({ y, c: olc(y) })).sort((a, b) => a.c - b.c);
  if (r() < 0.3) { const o = sec(orman)[0]; if (o.c < 1.2) return o.y; }
  const z = sec(zirve);
  return z[Math.floor(r() * 8)].y;
}

/* ---------- Model ---------- */
type Renk = [number, number, number];
const KIRMIZI: Renk = [0.5, 0.035, 0.02], KOYU: Renk = [0.018, 0.02, 0.026], METAL: Renk = [0.16, 0.18, 0.21], KAR: Renk = [0.82, 0.86, 0.92];
function boya(g: THREE.BufferGeometry, c: Renk) {
  const h = g.index ? g.toNonIndexed() : g, n = h.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) a.set(c, i * 3);
  h.setAttribute('color', new THREE.BufferAttribute(a, 3)); h.deleteAttribute('uv');
  return h;
}
const kutu = (c: Renk, w: number, h: number, d: number, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) => {
  const g = new THREE.BoxGeometry(w, h, d); g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz))); g.translate(x, y, z); return boya(g, c);
};
const silindir = (c: Renk, r: number, h: number, x: number, y: number, z: number, rx = 0, rz = 0, n = 14) => {
  const g = new THREE.CylinderGeometry(r, r, h, n); g.rotateX(rx); g.rotateZ(rz); g.translate(x, y, z); return boya(g, c);
};
/** Yan görünüş çokgeninden (z, y) genişliği w olan gövde */
function profil(c: Renk, noktalar: [number, number][], w: number) {
  const sh = new THREE.Shape(noktalar.map(([z, y]) => new THREE.Vector2(z, y)));
  const g = new THREE.ExtrudeGeometry(sh, { depth: w - 0.1, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 1 });
  g.translate(0, 0, -(w - 0.1) / 2); g.rotateY(-Math.PI / 2);
  return boya(g, c);
}
function govdeGeo() {
  const l: THREE.BufferGeometry[] = [];
  // Şasi, motor burnu, arka güverte
  l.push(kutu(KOYU, 2.0, 0.34, 4.1, 0, 0.82, 0.1));
  l.push(profil(KIRMIZI, [[-2.25, 0.92], [-2.3, 1.3], [-2.0, 1.55], [-0.9, 1.72], [-0.9, 0.92]], 2.3));
  l.push(profil(KIRMIZI, [[0.95, 0.95], [0.95, 1.55], [2.15, 1.45], [2.3, 0.95]], 2.3));
  for (let i = 0; i < 4; i++) l.push(kutu(KOYU, 1.3, 0.035, 0.07, 0, 1.6 + i * 0.033, -1.82 + i * 0.2, -0.14));
  // Kabin: alt kuşak, direkler, çatı
  l.push(profil(KIRMIZI, [[-0.95, 0.95], [-1.05, 1.75], [0.95, 1.75], [0.95, 0.95]], 2.36));
  for (const x of [-1.11, 1.11]) {
    l.push(kutu(KOYU, 0.09, 1.02, 0.09, x, 2.23, -0.9, 0.24), kutu(KOYU, 0.09, 1.0, 0.09, x, 2.23, 0.88), kutu(KOYU, 0.07, 1.0, 0.07, x, 2.23, 0.05));
    l.push(kutu(METAL, 0.05, 0.5, 0.05, x * 1.14, 2.05, -1.0), kutu(KOYU, 0.08, 0.36, 0.2, x * 1.18, 2.36, -1.02));
  }
  l.push(profil(KIRMIZI, [[-0.92, 2.72], [-0.78, 2.9], [0.92, 2.92], [1.02, 2.72]], 2.42));
  l.push(profil(KAR, [[-0.66, 2.9], [-0.4, 3.0], [0.5, 3.02], [0.86, 2.91]], 2.0));
  // Çatı lamba çubuğu ve tepe lambası ayağı
  l.push(kutu(KOYU, 2.2, 0.07, 0.1, 0, 2.99, -0.74));
  for (const x of [-0.92, -0.56, 0.56, 0.92]) l.push(silindir(KOYU, 0.13, 0.14, x, 3.06, -0.76, Math.PI / 2));
  l.push(silindir(KOYU, 0.15, 0.1, 0, 3.05, 0.25));
  // Sürücü
  l.push(kutu(KOYU, 0.42, 0.52, 0.28, 0.45, 1.98, 0.1), silindir(KOYU, 0.16, 0.24, 0.45, 2.38, 0.06), kutu(KOYU, 1.9, 0.2, 0.3, 0, 1.8, -0.7));
  // Egzoz
  l.push(silindir(METAL, 0.09, 1.5, -0.98, 2.05, 1.14), silindir(KOYU, 0.12, 0.22, -0.98, 2.85, 1.14));
  // Palet çamurlukları, bantlar ve tekerler
  for (const t of [-1, 1]) {
    l.push(kutu(KOYU, 0.92, 0.07, 3.9, t * PALET_X, 1.14, 0), kutu(KOYU, 0.8, 0.5, 2.9, t * PALET_X, 0.5, 0));
    for (let i = 0; i < 4; i++) { const z = -PY + i * (2 * PY / 3); l.push(silindir(KOYU, 0.45, 0.5, t * (PALET_X + 0.14), PR, z, 0, Math.PI / 2), silindir(METAL, 0.2, 0.56, t * (PALET_X + 0.14), PR, z, 0, Math.PI / 2, 8)); }
    // Ön bıçak kolu ve arka freze kolu
    l.push(kutu(METAL, 0.12, 0.12, 1.3, t * 0.7, 0.75, -2.45, -0.14), kutu(METAL, 0.12, 0.12, 1.0, t * 0.6, 0.72, 2.45, 0.3));
  }
  // Arka freze: tambur kapağı ve tarak eteği
  l.push(silindir(KOYU, 0.26, 3.7, 0, 0.38, 2.95, 0, Math.PI / 2), kutu(KIRMIZI, 3.8, 0.1, 0.55, 0, 0.66, 2.98, 0.12));
  for (let i = -12; i <= 12; i++) l.push(kutu(KOYU, 0.11, 0.05, 0.62, i * 0.155, 0.17, 3.45, 0.33));
  // Ön bıçak: içbükey dilimler ve yan kanatlar
  const dilim: [number, number, number][] = [[0.22, -3.22, -0.5], [0.45, -3.1, -0.12], [0.69, -3.1, 0.16], [0.93, -3.2, 0.46]];
  for (const [y, z, rx] of dilim) {
    l.push(kutu(KIRMIZI, 2.7, 0.27, 0.08, 0, y, z, rx));
    for (const t of [-1, 1]) l.push(kutu(KIRMIZI, 0.72, 0.27, 0.08, t * 1.66, y, z - 0.18, rx, t * 0.5));
  }
  l.push(kutu(METAL, 2.75, 0.07, 0.12, 0, 0.09, -3.3), kutu(KAR, 2.5, 0.2, 0.3, 0, 0.14, -3.38));
  return mergeGeometries(l)!;
}
/** Palet döngüsünde l metresindeki nokta: (z, y, açı) */
function dongu(l: number, o: { z: number; y: number; a: number }) {
  let t = ((l % CEVRE) + CEVRE) % CEVRE; const D = 2 * PY, Y = Math.PI * PR;
  if (t < D) { o.z = -PY + t; o.y = PR - PR; o.a = 0; return o; }
  t -= D;
  if (t < Y) { const f = t / PR; o.z = PY + Math.sin(f) * PR; o.y = PR - Math.cos(f) * PR; o.a = -f; return o; }
  t -= Y;
  if (t < D) { o.z = PY - t; o.y = 2 * PR; o.a = Math.PI; return o; }
  const f = (t - D) / PR; o.z = -PY - Math.sin(f) * PR; o.y = PR + Math.cos(f) * PR; o.a = Math.PI - f;
  return o;
}
/** Işık huzmesi: tepeden -Z'ye açılan koni */
function koni(boy: number, r: number) {
  const g = new THREE.CylinderGeometry(0.09, r, boy, 20, 1, true); g.translate(0, -boy / 2, 0); g.rotateX(Math.PI / 2); return g;
}

export const kur: SurprizKur = () => {
  const grup = new THREE.Group(); grup.name = 'surpriz-ezici';
  const arac = new THREE.Group(); grup.add(arac);
  const uMak = uniform(45), uBas = uniform(0), uSon = uniform(120), uZaman = uniform(0);
  const guc = float(0.55).add(A.gece.mul(0.65));
  const toplamali = (o: object = {}) => new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, side: THREE.DoubleSide, ...o });
  const sis = () => exp(positionWorld.sub(cameraPosition).length().mul(A.sisYogun).mul(-0.8));

  // --- Araç ---
  const gm = new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.48, metalness: 0.12 });
  const govde = new THREE.Mesh(govdeGeo(), gm); govde.castShadow = govde.receiveShadow = true; arac.add(govde);
  const paletG = mergeGeometries([kutu([0.035, 0.038, 0.045], 0.84, 0.07, 0.17, 0, 0, 0), kutu(METAL, 0.84, 0.07, 0.045, 0, -0.06, 0)])!;
  const palet = new THREE.InstancedMesh(paletG, gm, DIS * 2); palet.castShadow = true; palet.frustumCulled = false; arac.add(palet);
  // Kabin camı: içeriden sıcak, dışarıdan gök yansımalı
  const cm = new THREE.MeshStandardNodeMaterial({ color: 0x10161f, roughness: 0.08, metalness: 0.5, transparent: true, depthWrite: false, side: THREE.DoubleSide });
  cm.opacityNode = float(0.5); cm.emissiveNode = vec3(1, 0.58, 0.24).mul(oneMinus(uv().y).mul(0.3).add(0.05)).mul(A.gece.mul(0.9).add(0.25));
  const cam = (w: number, h: number, x: number, y: number, z: number, ry: number, rx = 0) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), cm); m.rotation.order = 'YXZ'; m.position.set(x, y, z); m.rotation.set(rx, ry, 0); arac.add(m); };
  cam(2.14, 1.03, 0, 2.23, -0.9, Math.PI, -0.24); cam(2.14, 0.97, 0, 2.23, 0.89, 0); cam(1.8, 0.97, 1.11, 2.23, -0.0, Math.PI / 2); cam(1.8, 0.97, -1.11, 2.23, -0.0, -Math.PI / 2);
  // Farlar ve stop lambaları
  const farM = new THREE.MeshBasicNodeMaterial({ fog: false }); farM.colorNode = vec3(1, 0.93, 0.74).mul(guc.mul(7));
  const stopM = new THREE.MeshBasicNodeMaterial({ fog: false }); stopM.colorNode = vec3(1, 0.04, 0.02).mul(3);
  const disk = (m: THREE.Material, r: number, x: number, y: number, z: number, arkaya = false) => { const d = new THREE.Mesh(new THREE.CircleGeometry(r, 14), m); d.position.set(x, y, z); if (!arkaya) d.rotation.y = Math.PI; arac.add(d); };
  for (const x of [-0.92, -0.56, 0.56, 0.92]) disk(farM, 0.105, x, 3.06, -0.84);
  for (const x of [-0.78, 0.78]) { disk(farM, 0.13, x, 1.22, -2.36); disk(stopM, 0.08, x, 1.2, 2.34, true); }
  // Far hâleleri
  const haleKur = (renk: any, boy: number, x: number, y: number, z: number, carpan: any) => {
    const m = new THREE.SpriteNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
    const r = uv().sub(0.5).length().mul(2), f = pow(oneMinus(r.clamp(0, 1)), 2.4);
    m.colorNode = renk.mul(f).mul(carpan).mul(sis()); m.opacityNode = float(1); m.scaleNode = vec2(boy, boy);
    const s = new THREE.Sprite(m); s.position.set(x, y, z); s.renderOrder = 7; arac.add(s); return s;
  };
  for (const x of [-0.74, 0.74]) haleKur(vec3(1, 0.86, 0.6), 1.7, x, 3.06, -0.98, guc.mul(0.75));
  // Huzmeler: kenardan bakınca yumuşak, ucuna doğru söner; içinde kar tozu dalgalanır
  const hm = toplamali();
  {
    const N = normalWorldGeometry, V = normalize(cameraPosition.sub(positionWorld)), t = uv().y;
    const kenar = pow(abs(dot(N, V)), 1.7), toz = sin(positionWorld.x.mul(3.1).add(uZaman.mul(2.3))).mul(sin(positionWorld.y.mul(4.3).sub(uZaman.mul(1.7)))).mul(sin(positionWorld.z.mul(2.7))).mul(0.3).add(0.9);
    hm.colorNode = vec3(1, 0.87, 0.62).mul(pow(t, 2.3)).mul(kenar).mul(toz).mul(guc.mul(0.32)).mul(sis());
  }
  for (const x of [-0.75, 0.75]) { const m = new THREE.Mesh(koni(13, 2.1), hm); m.position.set(x, 3.06, -0.86); m.rotation.set(-0.2, x > 0 ? -0.09 : 0.09, 0); m.renderOrder = 6; arac.add(m); }
  // Tepe lambası: turuncu kubbe, iki karşılıklı dönen huzme
  const kubbeM = new THREE.MeshBasicNodeMaterial({ fog: false }); kubbeM.colorNode = vec3(1, 0.36, 0.02).mul(3.2);
  const kubbe = new THREE.Mesh(new THREE.SphereGeometry(0.14, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), kubbeM); kubbe.scale.y = 1.35; kubbe.position.set(0, 3.1, 0.25); arac.add(kubbe);
  const donen = new THREE.Group(); donen.position.set(0, 3.19, 0.25); arac.add(donen);
  const dm = toplamali(); dm.colorNode = vec3(1, 0.34, 0.02).mul(pow(uv().y, 1.8)).mul(pow(abs(dot(normalWorldGeometry, normalize(cameraPosition.sub(positionWorld)))), 1.4)).mul(guc.mul(1.8)).mul(sis());
  for (const a of [0, Math.PI]) { const m = new THREE.Mesh(koni(6.5, 0.8), dm); m.rotation.set(-0.06, a, 0, 'YXZ'); m.renderOrder = 6; donen.add(m); }
  const uCak = uniform(0);
  haleKur(vec3(1, 0.4, 0.04), 3.6, 0, 3.2, 0.25, uCak.mul(2.6).add(0.7));

  // --- Kar tozu: bıçağın önünden ve frezeden kalkan, farda parlayan taneler ---
  const tozKur = (n: number, arka: boolean) => {
    const m = new THREE.SpriteNodeMaterial({ transparent: true, depthWrite: false, fog: false });
    const h = (k: number) => hash(instanceIndex.add(k + (arka ? 977 : 0)));
    const t = fract(uZaman.mul(h(1).mul(0.3).add(0.5)).add(h(2)));
    const x = h(3).sub(0.5).mul(arka ? 3.6 : 4.2), y = sin(t.mul(2.6)).mul(h(4).mul(arka ? 0.8 : 1.3).add(0.25)).add(0.12);
    const z = arka ? float(3.4).add(t.mul(h(5).mul(2.5).add(0.8))) : float(-3.45).sub(t.mul(h(5).mul(1.6).add(0.2))).add(t.mul(t).mul(0.9));
    m.positionNode = vec3(x.add(h(6).sub(0.5).mul(t).mul(1.2)), y, z);
    const iri = h(7).greaterThan(0.82);
    m.scaleNode = vec2(iri.select(t.mul(1.2).add(0.45), h(8).mul(0.06).add(0.035)));
    const r = uv().sub(0.5).length().mul(2), yum = pow(oneMinus(r.clamp(0, 1)), 1.4);
    const isik = arka ? mix(vec3(0.42, 0.5, 0.68), vec3(1, 0.22, 0.12), 0.16) : vec3(1, 0.88, 0.64).mul(guc.mul(1.5));
    m.colorNode = isik.add(A.gunesRenk.mul(oneMinus(A.gece).mul(0.25)));
    m.opacityNode = yum.mul(oneMinus(t)).mul(smoothstep(0, 0.12, t)).mul(iri.select(float(0.2), float(0.95))).mul(sis());
    const i = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), m, n); i.frustumCulled = false; i.renderOrder = 8; arac.add(i);
  };
  tozKur(420, false); tozKur(220, true);

  // --- Arazi şeridi: taranmış iz ve far lekesi aynı ızgarayı paylaşır ---
  const NT = NAEN * NV, konum = new Float32Array(NT * 3), nor = new Float32Array(NT * 3), av = new Float32Array(NT * 2), sag = new Float32Array(NT * 3), yuk = new Float32Array(NT);
  const sg = new THREE.BufferGeometry();
  sg.setAttribute('position', new THREE.BufferAttribute(konum, 3)); sg.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  sg.setAttribute('aAV', new THREE.BufferAttribute(av, 2)); sg.setAttribute('aSag', new THREE.BufferAttribute(sag, 3));
  const dizin: number[] = [];
  for (let i = 0; i < NAEN - 1; i++) for (let j = 0; j < NV - 1; j++) { const o = i * NV + j; dizin.push(o, o + 1, o + NV, o + 1, o + NV + 1, o + NV); }
  sg.setIndex(dizin);
  const P: any = attribute('aAV', 'vec2'), a = P.x, v = P.y, sagN: any = attribute('aSag', 'vec3');
  const im = new THREE.MeshStandardNodeMaterial({ transparent: true, depthWrite: false, roughness: 0.86, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8 });
  {
    const uz = positionWorld.sub(cameraPosition).length(), yakin = oneMinus(smoothstep(22, 75, uz));
    const faz = v.mul((Math.PI * 2) / 0.34), dis = sin(faz);
    // Frezenin yan sınırında küçük kar dudağı
    const kenar = smoothstep(1.5, 1.85, abs(v)).mul(oneMinus(smoothstep(2.0, 2.3, abs(v))));
    im.normalNode = transformNormalToView(normalize(normalWorldGeometry.add(sagN.mul(cos(faz).mul(-0.75).mul(yakin))).add(sagN.mul(v.sign().mul(kenar).mul(0.5)))));
    im.colorNode = mix(vec3(0.76, 0.82, 0.92), vec3(0.9, 0.93, 0.97), dis.mul(0.5).add(0.5).mul(yakin).add(oneMinus(yakin).mul(0.5))).mul(oneMinus(smoothstep(1.2, 1.5, abs(v)).mul(oneMinus(kenar)).mul(0.1))).add(kenar.mul(0.08));
    im.emissiveNode = vec3(1, 0.05, 0.02).mul(exp(a.sub(uMak.sub(3.6)).pow(2).add(v.mul(v).mul(0.6)).mul(-0.35))).mul(A.gece.mul(0.22).add(0.05));
    im.opacityNode = oneMinus(smoothstep(1.95, 2.35, abs(v))).mul(oneMinus(smoothstep(uMak.sub(3.6), uMak.sub(3.2), a))).mul(smoothstep(uBas, uBas.add(9), a));
  }
  const iz = new THREE.Mesh(sg, im); iz.receiveShadow = true; iz.frustumCulled = false; iz.renderOrder = 1; grup.add(iz);
  const lm = toplamali({ polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -12 });
  {
    const d = a.sub(uMak.add(2.3)), yari = d.mul(0.33).add(1.5), yan = exp(pow(v.div(yari), 4).mul(-1.6));
    const boyu = smoothstep(0, 2.2, d).mul(oneMinus(smoothstep(5, 14.5, d))), cevre = exp(a.sub(uMak).pow(2).mul(0.05).add(v.mul(v).mul(0.09)).mul(-1)).mul(0.22);
    const stop = vec3(1, 0.06, 0.03).mul(exp(a.sub(uMak.sub(4.2)).pow(2).mul(0.3).add(v.mul(v).mul(0.3)).mul(-1))).mul(0.16);
    lm.colorNode = vec3(1, 0.84, 0.56).mul(yan.mul(boyu).mul(0.62).add(cevre)).add(stop).mul(guc).mul(smoothstep(0, 1.2, oneMinus(abs(v).div(YARIV)).mul(YARIV))).mul(sis());
  }
  const leke = new THREE.Mesh(sg, lm); leke.frustumCulled = false; leke.renderOrder = 2; grup.add(leke);

  // --- Durum ---
  let yer: Yer = { s1: 500, taraf: 1, e: 11, on: 45, gidis: 56 }, na = 2, yol = 0, sure = 0, basS = 0;
  const hAt = (aa: number, vv: number) => {
    const x = kis(aa / DA, 0, na - 1.001), y = kis((vv + YARIV) / DV, 0, NV - 1.001), i = Math.floor(x), j = Math.floor(y), o = i * NV + j;
    return ara(ara(yuk[o], yuk[o + 1], y - j), ara(yuk[o + NV], yuk[o + NV + 1], y - j), x - i);
  };
  /** a metresindeki yol noktası: (x, z) ve sağ vektör */
  const merkez = (aa: number, o: { x: number; z: number; cx: number; cz: number }) => {
    const at = (q: number) => { const s = yer.s1 - q; return yandan(s, yer.taraf * (yolda(s).en / 2 + yer.e)); };
    const p = at(aa), b = at(aa - 0.6), c = at(aa + 0.6), dx = c.x - b.x, dz = c.z - b.z, l = Math.hypot(dx, dz) || 1;
    o.x = p.x; o.z = p.z; o.cx = -dz / l; o.cz = dx / l;
    return o;
  };
  const orta = new Float32Array(NAEN * 4 + 4);
  const kurYol = () => {
    na = Math.min(NAEN, Math.ceil((yer.on + yer.gidis + ONDE) / DA) + 1);
    const m = { x: 0, z: 0, cx: 1, cz: 0 };
    for (let i = 0; i < NAEN; i++) {
      merkez(Math.min(i, na - 1) * DA, m); orta.set([m.x, m.z, m.cx, m.cz], i * 4);
      for (let j = 0; j < NV; j++) {
        const o = i * NV + j, v0 = -YARIV + j * DV, x = m.x + m.cx * v0, z = m.z + m.cz * v0, h = yukseklikTek(x, z);
        yuk[o] = h; konum.set([x, h + 0.07, z], o * 3); av.set([Math.min(i, na - 1) * DA, v0], o * 2); sag.set([m.cx, 0, m.cz], o * 3);
      }
    }
    for (let i = 0; i < NAEN; i++) for (let j = 0; j < NV; j++) {
      const o = i * NV + j, il = Math.max(0, i - 1) * NV + j, ig = Math.min(na - 1, i + 1) * NV + j, jl = i * NV + Math.max(0, j - 1), jg = i * NV + Math.min(NV - 1, j + 1);
      const ax = konum[ig * 3] - konum[il * 3], ay = konum[ig * 3 + 1] - konum[il * 3 + 1], az = konum[ig * 3 + 2] - konum[il * 3 + 2];
      const bx = konum[jg * 3] - konum[jl * 3], by = konum[jg * 3 + 1] - konum[jl * 3 + 1], bz = konum[jg * 3 + 2] - konum[jl * 3 + 2];
      let nx = by * az - bz * ay, ny = bz * ax - bx * az, nz = bx * ay - by * ax; const l = (Math.hypot(nx, ny, nz) || 1) * (ny < 0 ? -1 : 1);
      nx /= l; ny /= l; nz /= l; nor[o * 3] = nx; nor[o * 3 + 1] = ny; nor[o * 3 + 2] = nz;
    }
    for (const ad of ['position', 'normal', 'aAV', 'aSag']) sg.attributes[ad].needsUpdate = true;
    sg.setDrawRange(0, (na - 1) * (NV - 1) * 6);
    uBas.value = 0; uSon.value = (na - 1) * DA;
  };
  const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _bir = new THREE.Vector3(1, 1, 1), _e = new THREE.Euler();
  const _x = new THREE.Vector3(), _y = new THREE.Vector3(), _z = new THREE.Vector3(), nokta = { z: 0, y: 0, a: 0 };
  const yerlestir = (titre: number) => {
    const am = yer.on + yol; uMak.value = am;
    const f = kis(am / DA, 0, na - 1.001), i = Math.floor(f), t = f - i, o = i * 4;
    const x = ara(orta[o], orta[o + 4], t), z = ara(orta[o + 1], orta[o + 5], t), cx = ara(orta[o + 2], orta[o + 6], t), cz = ara(orta[o + 3], orta[o + 7], t);
    const on = hAt(am + 1.8, 0), ar = hAt(am - 1.8, 0), so = hAt(am, -PALET_X), sa = hAt(am, PALET_X), h = (on + ar + so + sa) / 4;
    // İleri = (cz, -cx); gövdenin önü -Z
    _x.set(cx * 2 * PALET_X, sa - so, cz * 2 * PALET_X).normalize(); _z.set(-cz * 3.6, ar - on, cx * 3.6).normalize();
    _y.crossVectors(_z, _x).normalize(); _z.crossVectors(_x, _y);
    arac.quaternion.setFromRotationMatrix(_m.makeBasis(_x, _y, _z));
    arac.position.set(x, h + 0.04 + Math.sin(titre * 23) * 0.008, z);
    for (let n = 0; n < DIS * 2; n++) {
      dongu((n % DIS) * (CEVRE / DIS) - yol, nokta);
      palet.setMatrixAt(n, _m.compose(_p.set(n < DIS ? -PALET_X : PALET_X, nokta.y + 0.03, nokta.z), _q.setFromEuler(_e.set(nokta.a, 0, 0)), _bir));
    }
    palet.instanceMatrix.needsUpdate = true;
  };
  const surpriz = {
    ad: 'ezici', grup, s: [200, 2000] as [number, number], vakit: 'hep' as const,
    baslat(tohum: number) { yer = yerSec(tohum); kurYol(); basS = yer.s1 - yer.on; yol = 0; sure = 0; surpriz.s = [basS - 220, yer.s1]; grup.visible = true; yerlestir(0); },
    guncelle(d: KizakDurum, dt: number, zaman: number) {
      sure += dt; uZaman.value = sure;
      // Oyuncu yaklaşınca yürür; böylece her koşuda aynı yerde karşılaşılır
      if (d.s > basS - 190) yol = Math.min(yer.gidis, yol + HIZ * dt);
      donen.rotation.y = zaman * 5.2;
      _x.set(0, 0, -1).applyQuaternion(arac.getWorldQuaternion(_q));
      const yon = Math.atan2(_x.x, -_x.z) - donen.rotation.y, kam = Math.atan2(d.x - arac.position.x, -(d.z - arac.position.z));
      uCak.value = Math.pow(Math.abs(Math.cos(yon - kam)), 12);
      yerlestir(sure);
    },
    sifirla() { yol = 0; sure = 0; grup.visible = false; },
  };
  surpriz.baslat(0); grup.visible = false;
  return surpriz;
};
