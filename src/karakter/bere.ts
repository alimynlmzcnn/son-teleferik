import * as THREE from 'three/webgpu';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { cameraPosition, color, float, mix, normalWorld, oneMinus, positionLocal, positionWorld, pow, reflect, sin, vec3 } from 'three/tsl';
import { A, gokRengi } from '../render/atmosfer';
import { karakterMalzemesi, malzemeAyar, type MalzemeAyar } from './malzeme';

const ADLAR = ['ponpon', 'tilki', 'kulaklik', 'kasket', 'kask', 'fener', 'tac'] as const;
// Modül yüklenirken başlar: karakter ve kızakla aynı anda iner, açılışı uzatmaz
const yukle = () => Promise.all(ADLAR.map((ad) => new GLTFLoader().loadAsync(`${import.meta.env.BASE_URL}varlik/bere-${ad}.glb`).then((g) => g.scene)));
const INEN = typeof window === 'undefined' ? null : yukle();

/** Sculta malzeme adı → oyunun karakter malzemesindeki (pürüz, tüy, ince doku katmanı, cam). Katman: 1 örgü, 2 deri, 3 yün, 4 ten, 5 damar */
const DOKU: Record<string, [number, number, number, number]> = {
  krem: [0.95, 0.75, 1, 0], krem2: [0.95, 0.7, 1, 0], kirmizi: [0.95, 0.8, 1, 0], turuncu: [0.92, 0.85, 3, 0], koyu: [0.9, 0.4, 3, 0],
  suet: [0.82, 0.35, 2, 0], yapag: [0.97, 0.9, 1, 0], dikis: [0.8, 0.2, 3, 0], tuvit: [0.94, 0.45, 3, 0], deri: [0.48, 0.08, 2, 0], koyuderi: [0.55, 0.05, 2, 0],
  pirinc: [0.3, 0, 4, 0.6], mercek: [0.08, 0, 4, 1], sari: [0.32, 0, 4, 0], demir: [0.4, 0, 4, 0.55], kablo: [0.6, 0, 4, 0], sac: [0.55, 0.3, 5, 0],
};
const SIRA = Object.keys(DOKU), SAC_RENK = '#2a1b13';

interface Parca { g: THREE.BufferGeometry; ad: string; renk: THREE.Color }
/** Parçaları karakter malzemesinin öznitelikleriyle tek ağa birleştirir: şapka başına tek çizim */
function birlestir(parcalar: Parca[]): THREE.BufferGeometry {
  const P: number[] = [], N: number[] = [], T: number[] = [], U: number[] = [], U1: number[] = [], M: number[] = [], M2: number[] = [], I: number[] = [];
  for (const { g, ad } of parcalar) {
    if (!g.attributes.normal) g.computeVertexNormals();
    const p = g.attributes.position, n = g.attributes.normal, bas = P.length / 3, m = DOKU[ad] ?? DOKU.krem, u = (Math.max(0, SIRA.indexOf(ad)) + 0.5) / SIRA.length;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), yatay = Math.hypot(n.getX(i), n.getZ(i));
      P.push(x, y, z); N.push(n.getX(i), n.getY(i), n.getZ(i)); if (yatay > 1e-4) T.push(n.getZ(i) / yatay, 0, -n.getX(i) / yatay, 1); else T.push(1, 0, 0, 1);
      // Doku dikişi önde kalsın: oyuncu şapkayı en çok arkadan görür
      U.push(u, 0.5); U1.push(Math.atan2(x, z - 0.011) * 0.11, y); M.push(m[0], m[1], m[2] / 255, m[3]);
      M2.push(THREE.MathUtils.clamp(0.72 + (y - 0.05) * 3, 0.72, 1), 1, 0, 0);
    }
    const ix = g.index!; for (let i = 0; i < ix.count; i++) I.push(bas + ix.getX(i));
  }
  const g = new THREE.BufferGeometry(), f = (ad: string, d: number[], k: number) => g.setAttribute(ad, new THREE.Float32BufferAttribute(d, k));
  f('position', P, 3); f('normal', N, 3); f('tangent', T, 4); f('uv', U, 2); f('uv1', U1, 2); f('_mal', M, 4); f('_mal2', M2, 4); g.setIndex(I); return g;
}
function renkDokusu(renkler: Map<string, THREE.Color>): THREE.DataTexture {
  const d = new Uint8Array(SIRA.length * 4), c = new THREE.Color();
  SIRA.forEach((ad, i) => { c.copy(renkler.get(ad) ?? c.set(SAC_RENK)).convertLinearToSRGB(); d.set([c.r * 255, c.g * 255, c.b * 255, 255], i * 4); });
  const t = new THREE.DataTexture(d, SIRA.length, 1); t.needsUpdate = true; return t;
}
/** Başka şapka takılınca modelin beresinin yerine görünen saç: berenin altında kafa kesilmiş durumda */
function sacGeometrisi(): THREE.BufferGeometry {
  const AZ = 64, SR = 14, P: number[] = [], I: number[] = [];
  for (let r = 0; r <= SR; r++) for (let j = 0; j <= AZ; j++) {
    const a = (j / AZ) * Math.PI * 2, on = Math.cos(a), dip = Math.max(-0.03, 0.042 + 0.07 * on + 0.012 * Math.max(0, on) ** 4) + 0.004 * Math.sin(a * 23) * Math.sin(a * 7);
    const e0 = Math.asin(THREE.MathUtils.clamp((dip - 0.108) / 0.108, -0.99, 0.99)), e = e0 + (Math.PI / 2 - e0) * (r / SR), k = 1 + 0.018 * Math.sin(a * 41 + r * 1.3) * Math.sin(a * 13 - r * 0.7);
    P.push(0.093 * k * Math.cos(e) * Math.sin(a), 0.108 * k * Math.sin(e), -0.112 * k * Math.cos(e) * Math.cos(a));
  }
  for (let r = 0; r < SR; r++) for (let j = 0; j < AZ; j++) { const i = r * (AZ + 1) + j; I.push(i, i + 1, i + AZ + 1, i + 1, i + AZ + 2, i + AZ + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); g.translate(0, 0.108, 0.011); return g;
}
function buzMalzemesi(): THREE.MeshPhysicalNodeMaterial {
  const m = new THREE.MeshPhysicalNodeMaterial({ color: 0x7fc4f0, roughness: 0.06, metalness: 0.15, clearcoat: 1, flatShading: true });
  const V = positionWorld.sub(cameraPosition).normalize(), f = pow(oneMinus(normalWorld.dot(V.negate()).abs()), 2);
  const pirilti = pow(sin(positionLocal.x.mul(310)).mul(sin(positionLocal.y.mul(270))).mul(sin(positionLocal.z.mul(290))).abs(), 6);
  m.emissiveNode = gokRengi(reflect(V, normalWorld).normalize(), false).mul(f.mul(0.8).add(0.12)).add(color(0x2f8fd8).mul(mix(float(0.22), float(0.7), A.gece as any))).add(vec3(1.4, 1.7, 2).mul(pirilti)) as any;
  return m;
}
function fenerMalzemesi(): THREE.MeshStandardNodeMaterial {
  const m = new THREE.MeshStandardNodeMaterial({ color: 0xfff2c8, roughness: 0.15 });
  m.emissiveNode = color(0xffd489).mul(mix(float(0.55), float(9), A.gece as any)) as any; return m;
}
/** Modelin beresini üçgen sırasının sonuna toplar; gizlemek yalnız çizim aralığını kısaltmaktır */
function bereAyir(deniz: THREE.Object3D, bas: THREE.Object3D): (gizle: boolean) => void {
  let ag: THREE.SkinnedMesh | null = null; deniz.traverse((o) => { if ((o as THREE.SkinnedMesh).isSkinnedMesh) ag = o as THREE.SkinnedMesh; });
  if (!ag) return () => {};
  const mesh = ag as THREE.SkinnedMesh, g = mesh.geometry, mal = g.attributes._mal, si = g.attributes.skinIndex, sw = g.attributes.skinWeight, v = new THREE.Vector3(), merkez = new THREE.Vector3();
  deniz.updateMatrixWorld(true); mesh.skeleton.update(); bas.getWorldPosition(merkez);
  const bere = new Uint8Array(g.attributes.position.count), bastaMi = mesh.skeleton.bones.map((b) => b.name === 'bas' || b.name === 'ponpon');
  const pi = mesh.skeleton.bones.findIndex((b) => b.name === 'ponpon');
  for (let i = 0; i < bere.length; i++) {
    // Ponponun iplikleri örgü katmanında değil: kemik ağırlığıyla yakalanır
    let p = 0; for (let k = 0; k < 4; k++) if (si.getComponent(i, k) === pi) p += sw.getComponent(i, k);
    if (p > 0.5) { bere[i] = 1; continue; }
    if (Math.round(mal.getZ(i) * 255) !== 1) continue;
    let w = 0; for (let k = 0; k < 4; k++) if (bastaMi[si.getComponent(i, k)]) w += sw.getComponent(i, k);
    if (w < 0.6) continue;
    mesh.getVertexPosition(i, v).applyMatrix4(mesh.matrixWorld).sub(merkez); if (v.y > -0.03) bere[i] = 1;
  }
  const ix = g.index!, kalan: number[] = [], son: number[] = [];
  for (let i = 0; i < ix.count; i += 3) { const a = ix.getX(i), b = ix.getX(i + 1), c = ix.getX(i + 2); (bere[a] && bere[b] && bere[c] ? son : kalan).push(a, b, c); }
  g.setIndex(kalan.concat(son));
  return (gizle) => g.setDrawRange(0, gizle ? kalan.length : Infinity);
}

/** Şapkaları yükler, baş kemiğine takar; dönen işlev seçileni gösterir. 'bordo' modelin kendi beresidir. */
export async function bereKur(deniz: THREE.Object3D, ayar: MalzemeAyar = malzemeAyar()): Promise<(id: string) => void> {
  const bas = deniz.getObjectByName('bas'), pon = deniz.getObjectByName('ponpon');
  if (!bas || !pon) return () => {};
  const sahneler = await (INEN ?? yukle()), renkler = new Map<string, THREE.Color>();
  const hazir = sahneler.map((s) => {
    const p: Parca[] = []; s.updateMatrixWorld(true);
    s.traverse((o) => { const m = o as THREE.Mesh; if (!m.isMesh) return; const mt = m.material as THREE.MeshStandardMaterial; renkler.set(mt.name, mt.color.clone());
      // Sculta eş parçaları (sol kulak gibi) tek ağın döndürülmüş kopyası olarak yazar: düğüm dönüşü köşelere işlenir
      const g = m.geometry.clone().applyMatrix4(m.matrixWorld); p.push({ g, ad: mt.name, renk: mt.color }); let u: THREE.Object3D | null = m; while (u && !u.name.startsWith('pon_')) u = u.parent; if (u) g.userData.pon = true; mt.dispose(); });
    return p;
  });
  const duz = new THREE.DataTexture(new Uint8Array([128, 128, 255, 255]), 1, 1); duz.needsUpdate = true;
  if (!ayar.kar.value) ayar.kar.value = 0.06;
  const kumas = karakterMalzemesi(renkDokusu(renkler), duz, ayar), buz = buzMalzemesi(), isik = fenerMalzemesi();
  const ag = (ad: string, g: THREE.BufferGeometry, m: THREE.Material, ana: THREE.Object3D) => { const o = new THREE.Mesh(g, m); o.name = ad; o.castShadow = o.receiveShadow = true; o.frustumCulled = false; ana.add(o); return o; };
  const takim = new Map<string, { o: THREE.Mesh; ozel: boolean }[]>();
  hazir.forEach((parcalar, i) => {
    const ad = ADLAR[i], liste: { o: THREE.Mesh; ozel: boolean }[] = [];
    const govde = parcalar.filter((p) => !p.g.userData.pon && p.ad !== 'buz' && p.ad !== 'isik'), ponpon = parcalar.filter((p) => p.g.userData.pon);
    if (govde.length) liste.push({ o: ag(`sapka-${ad}`, birlestir(govde), kumas, bas), ozel: false });
    // Ponpon kendi yaylı kemiğinde sallanır
    if (ponpon.length) { const o = ag(`sapka-${ad}-top`, birlestir(ponpon), kumas, pon); o.position.copy(pon.position).negate(); liste.push({ o, ozel: false }); }
    for (const p of parcalar) { if (p.ad !== 'buz' && p.ad !== 'isik') continue; p.g.computeVertexNormals(); liste.push({ o: ag(`sapka-${ad}-${p.ad}`, p.g, p.ad === 'buz' ? buz : isik, bas), ozel: true }); }
    takim.set(ad, liste);
  });
  const sacG = sacGeometrisi(); sacG.translate(0, -0.108, -0.011);
  const sac = ag('sapka-sac', birlestir([{ g: sacG, ad: 'sac', renk: new THREE.Color(SAC_RENK) }]), kumas, bas); sac.position.set(0, 0.108, 0.011);
  const bereGizle = bereAyir(deniz, bas);
  const goster = (id: string) => {
    const var_ = takim.has(id);
    for (const [ad, liste] of takim) for (const { o, ozel } of liste) {
      // Buz ve fener camı ayrı malzeme: ilk karede derlensinler diye gizlenmez, görünmeyecek kadar küçülür
      if (ozel) o.scale.setScalar(ad === id ? 1 : 1e-4); else o.visible = ad === id;
    }
    // Saç her zaman çizilir (malzeme ilk karede ısınır); bordo beredeyken onun içinde kalır
    sac.scale.setScalar(var_ ? 1 : 0.86); bereGizle(var_);
  };
  goster('bordo');
  return goster;
}
