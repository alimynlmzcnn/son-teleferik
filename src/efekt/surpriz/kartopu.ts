import * as THREE from 'three/webgpu';
import * as TSL from 'three/tsl';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { KizakDurum } from '../../contracts/types';
import { kis, rng } from '../../core/rng';
import { yukseklik } from '../../track/arazi';
import { yandan, yolda } from '../../track/parkur';
import { dunyaKur } from '../../world/yerlesim';
import type { Surpriz, SurprizKur } from './tur';

const { attribute, dot, normalView, positionViewDirection, pow } = TSL as any;
const COCUK = 4, TOP = 12, KIRINTI = 160, PUF = 220, G = 9.8, BOY = 1.3;
// ev.ts'teki çatı biçimleri ve cumba çıkmaları: damdaki çocuk kiremide bassın diye
const CATI = 'kkokbobkkbko', CUMBA = 'yvnvvvvnvvvv';
const MONT = [0xc8352b, 0x1f7f86, 0xe3a21c, 0x7b4aa6], BERE = [0x24568f, 0xd9542f, 0x2f6b3c, 0xc62f4a];
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _o = new THREE.Vector3(), _sifir = new THREE.Matrix4().makeScale(0, 0, 0);

interface Cocuk { grup: THREE.Group; kol: THREE.Mesh[]; s: number; yan: number; x: number; y: number; z: number; dam: boolean; atis: number; t: number; selam: boolean; egilme: number }
interface Top { acik: boolean; t: number; sure: number; iz: number; bas: THREE.Vector3; hiz: THREE.Vector3 }
interface Tane { omur: number; t: number; boy: number; p: THREE.Vector3; v: THREE.Vector3 }

function boyali(g: THREE.BufferGeometry, renk: number, x: number, y: number, z: number, ex = 1, ey = 1, ez = 1, rz = 0) {
  g.scale(ex, ey, ez); g.rotateZ(rz); g.translate(x, y, z);
  const c = new THREE.Color(renk), n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return g;
}
const kure = (r: number) => new THREE.SphereGeometry(r, 14, 10);
const kapsul = (r: number, h: number) => new THREE.CapsuleGeometry(r, h, 4, 10);

/** Ön yüz -Z; ayaklar y=0'da */
function govde(mont: number, bere: number) {
  const p = [
    boyali(kapsul(0.085, 0.24), 0x2b3348, -0.1, 0.24, 0), boyali(kapsul(0.085, 0.24), 0x2b3348, 0.1, 0.24, 0),
    boyali(kure(0.1), 0x4a2c1c, -0.1, 0.06, -0.04, 1, 0.65, 1.35), boyali(kure(0.1), 0x4a2c1c, 0.1, 0.06, -0.04, 1, 0.65, 1.35),
    boyali(new THREE.CylinderGeometry(0.17, 0.26, 0.48, 14), mont, 0, 0.62, 0), boyali(kure(0.175), mont, 0, 0.85, 0, 1, 0.75, 1),
    boyali(new THREE.TorusGeometry(0.135, 0.055, 8, 16).rotateX(Math.PI / 2), bere, 0, 0.93, 0),
    boyali(kapsul(0.045, 0.2), bere, 0.11, 0.78, -0.19, 1, 1, 0.6, 0.15),
    boyali(kure(0.19), 0xe2a582, 0, 1.12, 0),
    boyali(kure(0.026), 0x221a18, -0.07, 1.14, -0.176), boyali(kure(0.026), 0x221a18, 0.07, 1.14, -0.176),
    boyali(kure(0.035), 0xc9605a, 0, 1.085, -0.188),
    boyali(new THREE.SphereGeometry(0.205, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), bere, 0, 1.17, 0.01, 1, 1.05, 1),
    boyali(new THREE.TorusGeometry(0.195, 0.035, 8, 18).rotateX(Math.PI / 2), 0xf1ead8, 0, 1.18, 0.01),
    boyali(kure(0.075), 0xf1ead8, 0, 1.4, 0.01),
  ];
  return mergeGeometries(p)!;
}
/** Omuzda dönen kol: aşağı sarkar, ucunda eldiven */
const kolAg = (mont: number, bere: number) => mergeGeometries([boyali(kapsul(0.062, 0.28), mont, 0, -0.18, 0), boyali(kure(0.085), bere, 0, -0.4, 0)])!;

export const kur: SurprizKur = () => {
  const grup = new THREE.Group(); grup.name = 'surpriz-kartopu'; grup.visible = false;
  const mal = new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.85 });
  const karMal = new THREE.MeshStandardNodeMaterial({ color: 0xf4f8ff, roughness: 0.8, emissive: 0x1a2430 });
  const nesneler = dunyaKur().nesneler;

  const cocuklar: Cocuk[] = [];
  for (let i = 0; i < COCUK; i++) {
    const g = new THREE.Group(); g.scale.setScalar(BOY);
    const ag = new THREE.Mesh(govde(MONT[i], BERE[i]), mal); ag.castShadow = ag.receiveShadow = true; g.add(ag);
    const kg = kolAg(MONT[i], BERE[i]);
    const kol = [-1, 1].map((t) => { const k = new THREE.Mesh(kg, mal); k.position.set(t * 0.23, 0.85, 0); k.castShadow = true; k.rotation.order = 'ZXY'; g.add(k); return k; });
    grup.add(g);
    cocuklar.push({ grup: g, kol, s: 0, yan: 1, x: 0, y: 0, z: 0, dam: false, atis: 0, t: 9, selam: false, egilme: 0 });
  }

  const ornek = (geo: THREE.BufferGeometry, m: THREE.Material, n: number) => {
    const a = new THREE.InstancedMesh(geo, m, n); a.frustumCulled = false; a.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    for (let i = 0; i < n; i++) a.setMatrixAt(i, _sifir);
    grup.add(a); return a;
  };
  const topAg = ornek(new THREE.IcosahedronGeometry(0.27, 2), karMal, TOP); topAg.castShadow = true;
  const kirAg = ornek(new THREE.IcosahedronGeometry(1, 0), karMal, KIRINTI);
  const alfa = new THREE.InstancedBufferAttribute(new Float32Array(PUF), 1); alfa.setUsage(THREE.DynamicDrawUsage);
  const pufGeo = new THREE.IcosahedronGeometry(1, 3); pufGeo.setAttribute('aAlfa', alfa);
  const pufMal = new THREE.MeshStandardNodeMaterial({ color: 0xf0f6ff, roughness: 1, emissive: 0x25303e, transparent: true, depthWrite: false });
  pufMal.opacityNode = attribute('aAlfa', 'float').mul(pow(dot(normalView, positionViewDirection).max(0), 2));
  const pufAg = ornek(pufGeo, pufMal, PUF);

  const tane = (): Tane => ({ omur: 0, t: 0, boy: 0, p: new THREE.Vector3(), v: new THREE.Vector3() });
  const toplar: Top[] = Array.from({ length: TOP }, () => ({ acik: false, t: 0, sure: 1, iz: 0, bas: new THREE.Vector3(), hiz: new THREE.Vector3() }));
  const kirintilar = Array.from({ length: KIRINTI }, tane), puflar = Array.from({ length: PUF }, tane);
  let topNo = 0, kirNo = 0, pufNo = 0, r = rng(1);

  function puf(x: number, y: number, z: number, boy: number, omur: number, yayil: number) {
    const q = puflar[pufNo++ % PUF];
    q.t = 0; q.omur = omur; q.boy = boy; q.p.set(x, y, z); q.v.set((r() - 0.5) * yayil, r() * yayil * 0.5, (r() - 0.5) * yayil);
  }
  function patla(p: THREE.Vector3) {
    for (let i = 0; i < 26; i++) {
      const q = kirintilar[kirNo++ % KIRINTI];
      q.t = 0; q.omur = 0.5 + r() * 0.5; q.boy = 0.05 + r() * r() * 0.16; q.p.copy(p); q.v.set((r() - 0.5) * 7, 1 + r() * 5, (r() - 0.5) * 7);
    }
    for (let i = 0; i < 6; i++) puf(p.x, p.y + 0.15, p.z, 0.75 + r() * 0.5, 0.7 + r() * 0.5, 2.6);
  }
  /** Çocuğun elinden karşı duvara; `gec` yolun hangi metresinde kesileceği */
  function at(c: Cocuk, gec: number, sure: number) {
    const b = toplar[topNo++ % TOP], sx = gec + (r() - 0.5) * 3, u = -c.yan * (yolda(sx).en / 2 + 0.8), q = yandan(sx, u);
    b.acik = true; b.t = 0; b.iz = 0; b.sure = sure;
    b.bas.set(c.x, c.y + 1.25 * BOY, c.z);
    b.hiz.set((q.x - c.x) / sure, (yukseklik(q.x, q.z) + 0.55 - b.bas.y) / sure + 0.5 * G * sure, (q.z - c.z) / sure);
    c.t = 0;
  }

  function koy(c: Cocuk, s: number, yan: number, x: number, y: number, z: number, dam: boolean) {
    c.s = s; c.yan = yan; c.x = x; c.y = y; c.z = z; c.dam = dam;
    c.grup.position.set(x, y, z);
    // Yola ve gelen oyuncuya doğru bakar
    const q = yandan(s - 14, 0);
    c.grup.rotation.y = Math.atan2(x - q.x, z - q.z);
  }

  function yerlestir() {
    const damlar = nesneler.filter((n) => n.tur === 'ev' && n.s > 2200 && n.s < 2900 && Math.abs(n.u) - n.derinlik! / 2 - yolda(n.s).en / 2 < 9);
    const duvarlar = nesneler.filter((n) => (n.tur === 'cit' || n.tur === 'tasduvar') && n.s > 2160 && n.s < 2945);
    const ilk = damlar.filter((a) => a.s < 2860 && damlar.some((b) => b.s > a.s + 26 && b.s < a.s + 75));
    const a = ilk[Math.floor(r() * ilk.length)];
    const sonra = damlar.filter((b) => b.s > a.s + 26 && b.s < a.s + 75), b = sonra[Math.floor(r() * sonra.length)];
    [a, b].forEach((ev, i) => {
      const h = ev.donus, fx = Math.sin(h), fz = -Math.cos(h), hx = ev.en! / 2, hz = ev.derinlik! / 2, no = ev.cesit % 12, tip = CATI[no];
      const onZ = hz + Math.max(0.62, (CUMBA[no] === 'v' ? 0.78 : 0) + 0.34), egim = tip === 'k' ? 0.46 : 0.58;
      const geri = 0.55, ileriye = onZ - geri;
      const kose = (t: number) => yukseklik(ev.x + fx * hz + Math.cos(h) * t * hx, ev.z + fz * hz + Math.sin(h) * t * hx);
      const taban = ev.y + kis(Math.max(kose(-1), kose(1)) - ev.y - 0.12, 0, 0.75) + 0.05;
      const cati = tip === 'o' ? (hx + 0.55) * egim : Math.min(geri, hx) * egim;
      koy(cocuklar[i * 2], ev.s, Math.sign(ev.u), ev.x + fx * ileriye, taban + 5.52 + cati + 0.28, ev.z + fz * ileriye, true);
    });
    [a, b].forEach((ev, i) => {
      const yan = -Math.sign(ev.u), hedef = ev.s + (i ? 16 : 12);
      let w = duvarlar[0], en = 1e9;
      for (const d of duvarlar) { const f = Math.abs(d.s - hedef) + (Math.sign(d.u) === yan ? 0 : 14); if (f < en) { en = f; w = d; } }
      const t = Math.sign(w.u), p = yandan(w.s, t * (Math.abs(w.u) + 0.65));
      koy(cocuklar[i * 2 + 1], w.s, t, p.x, yukseklik(p.x, p.z) + 0.4, p.z, false);
    });
  }

  function temizle() {
    for (const c of cocuklar) { c.atis = 0; c.t = 9; c.selam = false; c.egilme = c.dam ? 0 : 0.25; }
    for (let i = 0; i < TOP; i++) { toplar[i].acik = false; topAg.setMatrixAt(i, _sifir); }
    for (let i = 0; i < KIRINTI; i++) { kirintilar[i].omur = 0; kirAg.setMatrixAt(i, _sifir); }
    for (let i = 0; i < PUF; i++) { puflar[i].omur = 0; pufAg.setMatrixAt(i, _sifir); }
    topAg.instanceMatrix.needsUpdate = kirAg.instanceMatrix.needsUpdate = pufAg.instanceMatrix.needsUpdate = true;
    topNo = kirNo = pufNo = 0;
  }

  function cocukGuncelle(c: Cocuk, no: number, d: KizakDurum, dt: number, zaman: number) {
    const uzak = c.s - d.s;
    c.grup.visible = uzak > -30 && uzak < 220;
    if (!c.grup.visible) return;
    const v = Math.max(8, d.hiz), sure = c.dam ? 0.85 : 0.8, gec = c.s - 5;
    // İki ısınma atışı uzaktan görünür; sonuncusu kızağın önünden (çift sıra) ya da arkasından (tek) geçecek zamanda
    const payi = no % 2 ? -3 : 17, orta = 0.55 * sure;
    if (c.atis === 0 && uzak < 85) { c.atis = 1; at(c, c.s - 10, sure); }
    else if (c.atis === 1 && uzak < 58 && no !== 3) { c.atis = 2; at(c, c.s - 3, sure); }
    else if (c.atis === (no === 3 ? 1 : 2) && gec - d.s < v * orta + payi) { c.atis = 3; if (no !== 3) at(c, gec, sure); }
    c.t += dt;
    c.selam = no === 3 && uzak < 45 && uzak > -12 && c.t > 0.7;
    const atiyor = c.t < 0.75, sevinc = no !== 3 && c.atis === 3 && c.t > 0.75 && c.t < 2.6;
    // Duvar arkasındaki çömelir, atarken fırlar
    const hedef = c.dam || atiyor || sevinc || c.selam ? 0 : 0.22 - 0.1 * Math.max(0, Math.sin(zaman * 2.2 + no * 2));
    c.egilme += (hedef - c.egilme) * Math.min(1, dt * 12);
    const zipla = sevinc ? Math.abs(Math.sin(zaman * 9 + no)) * 0.22 : 0;
    c.grup.position.y = c.y - c.egilme * BOY + zipla + Math.sin(zaman * 3 + no) * 0.012;
    const [sol, sag] = c.kol;
    if (atiyor) {
      // Kol tepeden öne savrulur
      const k = Math.min(1, c.t / 0.22);
      sag.rotation.set(3.6 - 2.4 * k * k, 0, 0.15); sol.rotation.set(1.3 - 0.9 * k, 0, -0.5);
    } else if (sevinc) { sag.rotation.set(0.1, 0, 2.6); sol.rotation.set(0.1, 0, -2.6); }
    else if (c.selam) { sag.rotation.set(0, 0, 2.6 + Math.sin(zaman * 11) * 0.45); sol.rotation.set(0, 0, -0.25); }
    else {
      // Kartopu yoğurur
      const y = Math.sin(zaman * 8 + no) * 0.12;
      sag.rotation.set(1.0 + y, 0, -0.35); sol.rotation.set(1.0 - y, 0, 0.35);
    }
  }

  const surpriz: Surpriz = {
    ad: 'kartopu', grup, s: [2150, 2950], vakit: 'gunduz',
    baslat(tohum: number) { r = rng(tohum >>> 0); yerlestir(); temizle(); grup.visible = true; },
    guncelle(d, dt, zaman) {
      for (let i = 0; i < COCUK; i++) cocukGuncelle(cocuklar[i], i, d, dt, zaman);
      for (let i = 0; i < TOP; i++) {
        const b = toplar[i];
        if (!b.acik) continue;
        b.t += dt;
        const t = Math.min(b.t, b.sure);
        _p.copy(b.bas).addScaledVector(b.hiz, t); _p.y -= 0.5 * G * t * t;
        if (b.t >= b.sure) { b.acik = false; topAg.setMatrixAt(i, _sifir); patla(_p); continue; }
        topAg.setMatrixAt(i, _m.compose(_p, _q.identity(), _o.setScalar(1)));
        // Uçuş izi: yay uzaktan da okunsun
        for (b.iz += dt; b.iz > 0.018; b.iz -= 0.018) puf(_p.x, _p.y, _p.z, 0.27, 0.34, 0.1);
      }
      topAg.instanceMatrix.needsUpdate = true;
      for (let i = 0; i < KIRINTI; i++) {
        const q = kirintilar[i];
        if (!q.omur) continue;
        q.t += dt;
        if (q.t >= q.omur) { q.omur = 0; kirAg.setMatrixAt(i, _sifir); continue; }
        q.v.y -= G * dt; q.p.addScaledVector(q.v, dt);
        kirAg.setMatrixAt(i, _m.compose(q.p, _q.identity(), _o.setScalar(q.boy * (1 - (q.t / q.omur) ** 3))));
      }
      kirAg.instanceMatrix.needsUpdate = true;
      for (let i = 0; i < PUF; i++) {
        const q = puflar[i];
        if (!q.omur) continue;
        q.t += dt;
        const k = q.t / q.omur;
        if (k >= 1) { q.omur = 0; pufAg.setMatrixAt(i, _sifir); continue; }
        q.p.addScaledVector(q.v, dt * (1 - k));
        pufAg.setMatrixAt(i, _m.compose(q.p, _q.identity(), _o.setScalar(q.boy * (0.5 + 1.1 * Math.sqrt(k)))));
        alfa.array[i] = 0.9 * (1 - k);
      }
      pufAg.instanceMatrix.needsUpdate = alfa.needsUpdate = true;
    },
    sifirla() { temizle(); grup.visible = false; },
  };
  // Isınma karesinde çocuklar yerinde olsun
  yerlestir(); temizle();
  return surpriz;
};
