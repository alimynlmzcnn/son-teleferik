import * as THREE from 'three/webgpu';
import type { Kalite, Kare, Sistem } from '../contracts/sahne';
import type { Yerlesim } from '../contracts/types';
import { yukseklikTek } from '../track/arazi';
import { izdusum, yolda } from '../track/parkur';
import { traktorYeri, type DunyaVerisi } from '../world/yerlesim';
import type { Yazici } from './ev';
import { DortKurucu, Kurucu } from './kurucu';
import { camMalzemesi, dokular, gece, haleMalzemesi, kumasMalzemesi, yapiMalzemesi } from './malzeme';
import { kasaCiz, nesneKur, teker, traktorGovde } from './nesneler';
export { teleferikKur } from './teleferik';

const TURLER = new Set(['ev', 'cit', 'tasduvar', 'bariyer', 'direk', 'isaret', 'lamba', 'araba', 'cesme', 'bayrak', 'camasir', 'tezgah', 'odun', 'dagevi', 'istasyon']);
const BOLGE = 64, UZAKLIK: Record<Kalite, number> = { dusuk: 20, orta: 40, yuksek: 46, sinematik: 110 }, GORUS: Record<Kalite, number> = { dusuk: 600, orta: 900, yuksek: 900, sinematik: 2200 };
interface Bolge { kure: THREE.Sphere; yakin: THREE.Object3D[]; uzak: THREE.Object3D[]; hep: THREE.Object3D[] }
export interface YapiSistemi extends Sistem {
  /** Tam İniş'te Köy bölümü başladığındaki bölüm saati */
  tKoy0: number;
  /** Baca ağızları (duman için), dünya konumu */
  bacalar: { x: number; y: number; z: number }[];
}
const yazici = (bacalar: Yazici['bacalar'] = []): Yazici => ({ b: new Kurucu(), cam: new DortKurucu(), hale: new DortKurucu(), kumas: new Kurucu(), bacalar });
const nefes = () => new Promise<void>((r) => setTimeout(r));

export async function yapiKur(dunya: DunyaVerisi, kalite: Kalite): Promise<YapiSistemi> {
  dokular(kalite === 'dusuk' ? 256 : 512); await nefes();
  const grup = new THREE.Group(); grup.name = 'yapi'; const kati = yapiMalzemesi(), cam = camMalzemesi(), hale = haleMalzemesi(), kumas = kumasMalzemesi(), bacalar: YapiSistemi['bacalar'] = [], bolgeler: Bolge[] = [];
  const kova = new Map<string, Yerlesim[]>(); for (const n of dunya.nesneler) { if (!TURLER.has(n.tur)) continue; const k = n.tur === 'istasyon' || n.tur === 'dagevi' ? 'o' + n.s : n.s < 2100 ? 'z' + Math.floor(n.s / 220) : 'k' + Math.floor(n.s / BOLGE); let l = kova.get(k); if (!l) kova.set(k, (l = [])); l.push(n); }
  const ekle = (g: THREE.BufferGeometry, m: THREE.Material, golge: boolean, sira = 0) => { const a = new THREE.Mesh(g, m); a.castShadow = golge; a.receiveShadow = golge; a.renderOrder = sira; a.matrixAutoUpdate = false; grup.add(a); return a; };
  for (const [, l] of kova) {
    const Y = yazici(bacalar), U = yazici(); for (const n of l) { let on = true; if (n.tur === 'ev') { const i = izdusum(n.x, n.z); on = i.uzaklik - yolda(i.s).en / 2 - n.derinlik! / 2 < (n.s < 3000 ? 14 : 9); } nesneKur(Y, n, on ? 2 : n.s < 3000 ? 1 : 0, on); nesneKur(U, n, 0, on); }
    const o: Bolge = { kure: new THREE.Sphere(), yakin: [], uzak: [], hep: [] }, a = ekle(Y.b.bitir(), kati, true); o.yakin.push(a); o.kure.copy(a.geometry.boundingSphere!); o.uzak.push(ekle(U.b.bitir(), kati, true));
    if (!Y.cam.bos) { o.yakin.push(ekle(Y.cam.bitir(), cam, false)); o.uzak.push(ekle(U.cam.bitir(), cam, false)); } if (!Y.hale.bos) o.hep.push(ekle(Y.hale.bitir(), hale, false, 6));
    if (Y.kumas.ucgen) { const m = ekle(Y.kumas.bitir(), kumas, true); m.geometry.boundingSphere!.radius += 0.6; o.hep.push(m); } bolgeler.push(o); await nefes();
  }
  // Devrilen boş kasalar
  const kasalar = dunya.nesneler.filter((n) => n.tur === 'kasa'), kb = new Kurucu(); kasaCiz(kb); const kg = kb.bitir(), km = new THREE.InstancedMesh(kg, kati, kasalar.length); km.castShadow = km.receiveShadow = true; km.frustumCulled = false; grup.add(km);
  const kd = kasalar.map((n) => ({ n, p: new THREE.Vector3(), v: new THREE.Vector3(), e: new THREE.Euler(), w: new THREE.Vector3(), durum: 0 })), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _b = new THREE.Vector3(1, 1, 1);
  const kasaYaz = (i: number) => { const c = kd[i]; km.setMatrixAt(i, _m.compose(c.p, _q.setFromEuler(c.e), _b)); km.instanceMatrix.needsUpdate = true; }, kasaSifir = () => kd.forEach((c, i) => { c.p.set(c.n.x, c.n.y, c.n.z); c.e.set(0, -c.n.donus, 0); c.durum = 0; kasaYaz(i); }); kasaSifir();
  // Traktör
  const tr = new THREE.Group(), tb = new Kurucu(); traktorGovde(tb); const govde = new THREE.Mesh(tb.bitir(), kati); govde.castShadow = govde.receiveShadow = true; tr.add(govde); const tekerler: { m: THREE.Mesh; r: number }[] = [];
  for (const [r, w, z, x] of [[0.68, 0.34, 0.85, 0.63], [0.38, 0.2, -1.12, 0.6]]) { const t = new Kurucu(); for (const s of [-1, 1]) { t.it().tasi(s * x, 0, 0); teker(t, r, w, r > 0.5 ? 16 : 12); t.cek(); } const m = new THREE.Mesh(t.bitir(), kati); m.position.set(0, r, z); m.castShadow = true; tr.add(m); tekerler.push({ m, r }); }
  { const y = yazici(); const { haleKoy } = await import('./ev'); for (const t of [-1, 1]) haleKoy(y, t * 0.33, 1.02, -1.68, 0.7, [0.9, 0.55, 0.24]); const P = [[-1.9, -9], [1.9, -9], [0.5, -1.9], [-0.5, -1.9]].map(([x, z]) => new THREE.Vector3(x, 0.12, z)); y.hale.ekle([P[3], P[2], P[1], P[0]], new THREE.Vector3(0, 1, 0), [0.8, 0.5, 0.22, 3]); const m = new THREE.Mesh(y.hale.bitir(), hale); m.renderOrder = 6; m.frustumCulled = false; tr.add(m); } grup.add(tr);
  let esik = UZAKLIK[kalite], gorus = GORUS[kalite], sonSaat = 0, sonS = -1;
  const sis: YapiSistemi = {
    grup, tKoy0: 0, bacalar, kaliteAyarla(k) { esik = UZAKLIK[k]; gorus = GORUS[k]; },
    guncelle(k: Kare) {
      gece.value = k.gece; const kp = k.kamera.position;
      for (const b of bolgeler) { const d = kp.distanceTo(b.kure.center) - b.kure.radius, y = d < esik, g = d < gorus; for (const m of b.yakin) m.visible = y; for (const m of b.uzak) m.visible = !y && g; for (const m of b.hep) m.visible = g; }
      const t = traktorYeri(k.bolumSaati - sis.tKoy0); tr.visible = Math.hypot(kp.x - t.x, kp.z - t.z) < 420;
      if (tr.visible) { const c = Math.cos(t.yon), s = Math.sin(t.yon), h = (a: number, b: number) => yukseklikTek(t.x + c * a + s * b, t.z + s * a - c * b), on = h(0, 1.1), ar = h(0, -0.9), l = h(-0.6, 0), r = h(0.6, 0); tr.position.set(t.x, (on * 0.9 + ar * 1.1) / 2, t.z); tr.rotation.set(Math.atan2(on - ar, 2), -t.yon, Math.atan2(r - l, 1.2) * 0.7, 'YXZ'); if (sonS >= 0) for (const w of tekerler) w.m.rotation.x -= (t.s - sonS) / w.r; sonS = t.s; }
      if (k.bolumSaati < sonSaat - 0.05) kasaSifir(); sonSaat = k.bolumSaati;
      if (k.d.s > 3400 && k.d.s < 3580 && !k.duraklatildi) for (let i = 0; i < kd.length; i++) { const c = kd[i];
        if (c.durum === 0) { const dx = c.p.x - k.d.x, dz = c.p.z - k.d.z; if (dx * dx + dz * dz < 1.1 && Math.abs(k.d.y - c.p.y) < 1) { const f = k.d.hiz * 0.45, q = Math.hypot(dx, dz) || 1; c.v.set(Math.sin(k.d.hareketYonu) * f + (dx / q) * 2.4, 2 + f * 0.22, -Math.cos(k.d.hareketYonu) * f + (dz / q) * 2.4); c.w.set(f * 0.9, 3 * (dx > 0 ? 1 : -1), f * 0.5); c.durum = 1; } }
        else if (c.durum === 1) { c.v.y -= 9.8 * k.dt; c.p.addScaledVector(c.v, k.dt); c.e.x += c.w.x * k.dt; c.e.y += c.w.y * k.dt; c.e.z += c.w.z * k.dt; const y = yukseklikTek(c.p.x, c.p.z) + 0.08; if (c.p.y < y) { c.p.y = y; if (c.v.y < -1) { c.v.y *= -0.32; c.v.x *= 0.55; c.v.z *= 0.55; c.w.multiplyScalar(0.5); } else { c.e.x = Math.round(c.e.x / (Math.PI / 2)) * (Math.PI / 2); c.e.z = Math.round(c.e.z / (Math.PI / 2)) * (Math.PI / 2); c.durum = 2; } } kasaYaz(i); } }
    },
  };
  return sis;
}
