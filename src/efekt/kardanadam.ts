import * as THREE from 'three/webgpu';
import type { Kare } from '../contracts/sahne';
import { rng, type Rng } from '../core/rng';
import { yukseklik } from '../track/arazi';
import type { KardanAdam, KardanAdamSim } from '../sim/kardanadam';
import { pufHavuzu } from './havuz';
import { U } from './ortak';

/** Ağ sırası: gövde karı, küre (topak, çakıl, bere, ponpon), silindir (dal, kova, atkı, siperlik), koni (havuç) */
const GOVDE = 0, KURE = 1, SILINDIR = 2, KONI = 3;
const KAP = [36, 640, 144, 12];
const KAR = 0xe9eff7, TAS = 0x171a20, DAL = 0x4a3426, HAVUC = 0xe8731c;
const ATKI = [0xc0392b, 0xd99a1e, 0x1f7a78, 0x6b4a9c, 0x2f7d46];
const BERE = [0x2756a8, 0xb5302e, 0x2e6b4f, 0xc9577a];
const KOVA = [0x6f7f90, 0xb8452f, 0x3d6fa3];
const UZAK_ONDE = 240, UZAK_GERIDE = 25, DURMA = 3.2;

interface Parca { ag: number; renk: THREE.Color; yerel: THREE.Matrix4 }
/** Birlikte uçan katı küme. Sağlamken kök çerçevesinde durur, dağılınca kendi hızıyla savrulur. */
interface Cisim {
  parcalar: Parca[]; p0: THREE.Vector3; q0: THREE.Quaternion; p: THREE.Vector3; q: THREE.Quaternion; v: THREE.Vector3; w: THREE.Vector3;
  /** saglam: yalnız devrilmeden önce; kirik: yalnız sonra */
  tur: 'saglam' | 'kirik' | 'hep'; r: number; uzun: boolean; yuvarla: boolean; atki: boolean; yerde: boolean;
}
interface Adam { k: KardanAdam; kok: THREE.Matrix4; cisimler: Cisim[]; t: number }

const _renk = new THREE.Color(), _m = new THREE.Matrix4(), _b = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _a = new THREE.Vector3(), _h = new THREE.Vector3(), _bir = new THREE.Vector3(1, 1, 1), _yuk = new THREE.Vector3(0, 1, 0);

/** Elle sıkıştırılmış kar gibi yamru yumru birim küre */
function yamru(detay: number, siddet: number): THREE.BufferGeometry {
  const g = new THREE.IcosahedronGeometry(1, detay), p = g.getAttribute('position'), n = g.getAttribute('normal');
  for (let i = 0; i < p.count; i++) {
    _a.fromBufferAttribute(p, i);
    const { x, y, z } = _a, f = 1 + siddet * (Math.sin(x * 5.1 + y * 2.3) * Math.sin(y * 4.7 - z * 3.1) + 0.6 * Math.sin(z * 9.3 + x * 4.1) * Math.sin(y * 8.2 + 1.3));
    p.setXYZ(i, x * f, y * f, z * f); n.setXYZ(i, x, y, z);
  }
  // Köşeler paylaşılmıyor: normal, yamrunun eğimini komşu örneklerden alır ki yüzey pürüzlü ama yumuşak okunsun
  const ham = g.clone(); ham.computeVertexNormals();
  const hn = ham.getAttribute('normal');
  for (let i = 0; i < p.count; i++) { _a.fromBufferAttribute(n, i).multiplyScalar(1.3).add(_h.fromBufferAttribute(hn, i)).normalize(); n.setXYZ(i, _a.x, _a.y, _a.z); }
  ham.dispose();
  return g;
}

function parca(ag: number, renk: number, x: number, y: number, z: number, sx: number, sy = sx, sz = sx, rx = 0, ry = 0, rz = 0): Parca {
  return { ag, renk: new THREE.Color(renk), yerel: new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz)) };
}
function cisim(x: number, y: number, z: number, r: number, parcalar: Parca[], o: Partial<Cisim> = {}): Cisim {
  const q0 = o.q0 ?? new THREE.Quaternion();
  return { parcalar, p0: new THREE.Vector3(x, y, z), q0, p: new THREE.Vector3(), q: new THREE.Quaternion(), v: new THREE.Vector3(), w: new THREE.Vector3(), tur: 'hep', r, uzun: false, yuvarla: false, atki: false, yerde: false, ...o };
}
/** y ekseni (0,1,0) yerine verilen yöne bakan dönüş: dal, havuç */
const yonel = (x: number, y: number, z: number) => new THREE.Quaternion().setFromUnitVectors(_yuk, new THREE.Vector3(x, y, z).normalize());

/** Yerel +z yüz, +y yukarı. Her numara başka bir kılık. */
function kilik(no: number, r: Rng): Cisim[] {
  const c: Cisim[] = [];
  const G = [{ y: 0.36, r: 0.45 }, { y: 0.92, r: 0.32 }, { y: 1.34, r: 0.235 }];
  G.forEach((g, i) => c.push(cisim(0, g.y, 0, g.r, [parca(GOVDE, KAR, 0, 0, 0, g.r, g.r * (i ? 0.95 : 0.88), g.r, 0, r() * 6, 0)], { tur: 'saglam' })));
  // Gövdelerin topakları: kendi küresinin içinden doğar
  G.forEach((g, i) => {
    for (let j = 0, n = [9, 7, 5][i]; j < n; j++) {
      const b = g.r * (0.26 + r() * 0.32), a = r() * 6.283, h = r() * 2 - 1, y = Math.sqrt(1 - h * h) * g.r * 0.65;
      const yumru = (x: number, z: number, k: number) => parca(KURE, KAR, x * b, (r() - 0.5) * b * 0.5, z * b, b * k, b * k * (0.6 + r() * 0.3), b * k * (0.8 + r() * 0.3), r() * 6, r() * 6, r() * 6);
      c.push(cisim(Math.cos(a) * y, g.y + h * g.r * 0.65, Math.sin(a) * y, b * 0.55, [yumru(0, 0, 0.9), yumru(0.6, 0.15, 0.62), yumru(-0.25, -0.55, 0.55)], { tur: 'kirik' }));
    }
  });
  const tas = (x: number, y: number, z: number, b: number) => c.push(cisim(x, y, z, b, [parca(KURE, TAS, 0, 0, 0, b, b * 0.9, b * 0.8, r(), r(), r())]));
  tas(-0.08, 1.395, 0.213, 0.034); tas(0.08, 1.395, 0.213, 0.034);
  for (let i = -2; i <= 2; i++) tas(i * 0.042, 1.262 + i * i * 0.008, 0.222 - Math.abs(i) * 0.012, 0.017);
  for (let i = 0; i < 3; i++) tas(0, 1.03 - i * 0.13, 0.318 - (i === 0 ? 0.015 : 0), 0.033);
  const hb = 0.24 + r() * 0.08;
  c.push(cisim(0, 1.33, 0.22 + hb / 2, 0.05, [parca(KONI, HAVUC, 0, 0, 0, 0.048, hb, 0.048)], { q0: yonel(r() * 0.3 - 0.15, -0.08, 1), uzun: true }));
  // Dal kollar: biri indik, biri kalkık olabilir
  for (const yan of [-1, 1]) {
    const e = -0.1 + r() * 0.75, L = 0.55 + r() * 0.12, dx = yan * Math.cos(e), dy = Math.sin(e);
    c.push(cisim(dx * (0.27 + L / 2), 0.98 + dy * (0.27 + L / 2), 0, 0.05, [
      parca(SILINDIR, DAL, 0, 0, 0, 0.028, L, 0.028), parca(SILINDIR, DAL, 0.05, L * 0.36, 0, 0.018, 0.2, 0.018, 0, 0, -0.75), parca(SILINDIR, DAL, -0.045, L * 0.24, 0.02, 0.016, 0.16, 0.016, 0.3, 0, 0.8),
    ], { q0: yonel(dx, dy, r() * 0.3 - 0.1), uzun: true }));
  }
  const ar = ATKI[no % ATKI.length], uc = no % 2 ? 1 : -1;
  c.push(cisim(0, 1.16, 0, 0.12, [
    parca(SILINDIR, ar, 0, 0, 0, 0.232, 0.095, 0.232, 0.08, 0, uc * 0.06),
    parca(SILINDIR, ar, uc * 0.11, -0.17, 0.262, 0.062, 0.3, 0.022, -0.3, 0, uc * 0.16),
    parca(SILINDIR, 0xf1e6d0, uc * 0.127, -0.27, 0.292, 0.064, 0.035, 0.025, -0.3, 0, uc * 0.16),
    parca(KURE, ar, uc * 0.1, -0.02, 0.215, 0.07, 0.06, 0.05),
  ], { atki: true }));
  const sapka = no % 4, egik = (r() - 0.5) * 0.3;
  const sq = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.12, 0, egik));
  if (sapka === 0) { // Ters çevrilmiş kova
    const k = KOVA[(no >> 2) % KOVA.length];
    c.push(cisim(egik * -0.2, 1.64, -0.02, 0.2, [parca(SILINDIR, k, 0, 0, 0, 0.19, 0.3, 0.19), parca(SILINDIR, 0x39424d, 0, -0.14, 0, 0.205, 0.028, 0.205), parca(SILINDIR, 0x39424d, 0, 0.06, 0, 0.182, 0.018, 0.182)], { q0: sq, yuvarla: true }));
  } else if (sapka === 1) { // Ponponlu bere
    const k = BERE[(no >> 2) % BERE.length];
    c.push(cisim(egik * -0.15, 1.51, -0.02, 0.14, [parca(KURE, k, 0, 0.02, 0, 0.215, 0.17, 0.215), parca(SILINDIR, 0xf1e6d0, 0, -0.01, 0, 0.228, 0.065, 0.228), parca(KURE, 0xf1e6d0, 0, 0.22, 0, 0.072)], { q0: sq }));
  } else if (sapka === 2) { // Kasket
    const k = [0x5c5247, 0x39506b, 0x7a3b2e][(no >> 2) % 3];
    c.push(cisim(0, 1.54, 0, 0.1, [parca(KURE, k, 0, 0, -0.01, 0.23, 0.1, 0.24), parca(SILINDIR, k, 0, -0.03, 0.2, 0.15, 0.022, 0.13, 0.14, 0, 0), parca(KURE, k, 0, 0.095, -0.01, 0.028)], { q0: sq }));
  } else { // Başı açık: tepesinde üç çalı
    c.push(cisim(0, 1.62, 0, 0.05, [parca(SILINDIR, DAL, 0, 0, 0, 0.012, 0.17, 0.012), parca(SILINDIR, DAL, -0.06, -0.01, 0, 0.011, 0.15, 0.011, 0, 0, 0.6), parca(SILINDIR, DAL, 0.055, -0.02, 0.01, 0.01, 0.13, 0.01, 0.2, 0, -0.7)], { uzun: true }));
  }
  return c;
}

/** Kardan adamlar ve çarpınca saçılan gövde, kova, havuç, atkı parçaları. */
export class KardanAdamGorsel {
  grup = new THREE.Group(); private sim: KardanAdamSim | null = null; private adamlar: Adam[] = [];
  private aglar: THREE.InstancedMesh[]; private n = [0, 0, 0, 0]; private eski = [-1, -1, -1, -1]; private puf = pufHavuzu(140); private r = rng(91);
  constructor() {
    const kar = new THREE.MeshStandardNodeMaterial({ roughness: 0.82, emissive: 0x0b1626 });
    const mat = new THREE.MeshStandardNodeMaterial({ roughness: 0.75 });
    const geo = [yamru(7, 0.035), yamru(2, 0.11), new THREE.CylinderGeometry(0.82, 1, 1, 14), new THREE.ConeGeometry(1, 1, 10)];
    this.aglar = geo.map((g, i) => {
      const a = new THREE.InstancedMesh(g, i === GOVDE ? kar : mat, KAP[i]);
      a.frustumCulled = false; a.castShadow = a.receiveShadow = true;
      for (let j = 0; j < KAP[i]; j++) { a.setMatrixAt(j, _m.makeScale(0, 0, 0)); a.setColorAt(j, _renk.set(KAR)); }
      this.grup.add(a); return a;
    });
    this.grup.add(this.puf.mesh);
  }
  bagla(sim: KardanAdamSim) { this.sim = sim; this.adamlar = []; }
  /** Dünya hazır olmadan liste sorulmasın diye ilk karede kurulur */
  private kur(s: KardanAdamSim) {
    this.adamlar = s.liste.map((k) => {
      const r = rng(330 + k.no * 7), o = 0.92 + r() * 0.16;
      const kok = new THREE.Matrix4().compose(new THREE.Vector3(k.x, k.y - 0.04, k.z), new THREE.Quaternion().setFromEuler(new THREE.Euler((r() - 0.5) * 0.08, Math.PI - k.yon + (r() - 0.5) * 0.7, (r() - 0.5) * 0.1)), new THREE.Vector3(o, o, o));
      return { k, kok, cisimler: kilik(k.no, r), t: -1 };
    });
  }
  private patla(a: Adam, hiz: number, yon: number) {
    const r = this.r, ix = Math.sin(yon), iz = -Math.cos(yon), v = Math.max(5, hiz);
    a.t = 0;
    for (const c of a.cisimler) {
      c.p.copy(c.p0).applyMatrix4(a.kok); a.kok.decompose(_a, _q, _h); c.q.copy(_q).multiply(c.q0); c.yerde = false;
      // Kızağın yolundan yana ve yukarı savrulur ki arkasından gelen kamera parçaları görsün
      const ileri = v * (0.45 + r() * 0.7), yan = (r() - 0.5) * 7, kalk = 1.2 + r() * 3.2 + c.p0.y * 1.6;
      c.v.set(ix * ileri - iz * yan, kalk, iz * ileri + ix * yan); c.w.set(r() - 0.5, r() - 0.5, r() - 0.5).multiplyScalar(18);
      if (c.yuvarla) c.v.set(ix * v * 0.95 - iz * (r() < 0.5 ? -2.6 : 2.6), 4.5, iz * v * 0.95 + ix * (r() - 0.5) * 2);
      if (c.atki) { c.v.set(c.v.x * 0.8, 1.6, c.v.z * 0.8); c.w.set(1.5, 3, 1); }
      if (c.p0.z > 0.25 && c.uzun) c.v.y += 3.5; // havuç havalanır
    }
    // Kar bulutu
    const t = U.saat.value, k = a.k;
    // Bulutun zemin düzlemi inişi izlesin. Yukarı eğim alınmaz: ileride rampa varsa puflar göğe itiliyordu
    const egim = Math.max(-0.4, Math.min(0, (yukseklik(k.x + ix * 6, k.z + iz * 6) - k.y) / 6));
    for (let i = 0; i < 56; i++) {
      // Yarısı vuruş yerinde kalın bir patlama, yarısı parçalarla birlikte ileri giden serpinti
      const ucan = i % 2, h = r(), x = k.x + (r() - 0.5) * 0.9, z = k.z + (r() - 0.5) * 0.9, ileri = v * (ucan ? 0.6 + r() * 0.5 : 0.15 + r() * 0.3), yan = (r() - 0.5) * (ucan ? 5 : 8);
      this.puf.dogur(t, x, k.y + 0.3 + h * 1.2, z, ix * ileri - iz * yan, 0.5 + r() * 2.5, iz * ileri + ix * yan, 0.8 + r() * 0.8, 0.5 + r() * 0.4, 1.4 + r() * 1.3, 0.8 + r() * 0.2, r(), k.y + egim * ((x - k.x) * ix + (z - k.z) * iz), egim * ix, egim * iz, ucan ? 1.2 : 2.8, 0.84, 0.89, 0.98, 1.6);
    }
  }
  private adim(c: Cisim, dt: number) {
    if (!c.yerde) c.v.y -= 11 * dt;
    c.p.addScaledVector(c.v, dt);
    const taban = yukseklik(c.p.x, c.p.z) + c.r * (c.yuvarla ? 0.85 : 0.6), degdi = c.p.y <= taban;
    if (degdi || c.yerde) {
      if (c.v.y < -3) { c.v.y *= -0.3; c.v.x *= 0.75; c.v.z *= 0.75; c.w.multiplyScalar(0.5); c.p.y = taban; return; }
      c.p.y = taban; c.v.y = 0; c.yerde = true;
      const yatay = Math.hypot(c.v.x, c.v.z), kalan = Math.max(0, yatay - (c.yuvarla ? 3.2 : 9) * dt), f = yatay > 1e-4 ? kalan / yatay : 0;
      c.v.x *= f; c.v.z *= f;
      if (c.yuvarla && yatay > 0.05) { // Kova yan yatar ve ekseni hızına dik döner
        _h.set(-c.v.z, 0, c.v.x).normalize(); _a.copy(_yuk).applyQuaternion(c.q); if (_a.dot(_h) < 0) _h.negate();
        c.q.premultiply(_q.setFromUnitVectors(_a, _h));
        c.q.premultiply(_q.setFromAxisAngle(_h, (kalan / c.r) * dt * (_h.x * c.v.z - _h.z * c.v.x > 0 ? 1 : -1)));
        return;
      }
      c.w.multiplyScalar(Math.max(0, 1 - 9 * dt));
      if (c.uzun) { _a.copy(_yuk).applyQuaternion(c.q); _h.set(_a.x, 0, _a.z); if (_h.lengthSq() > 1e-4) c.q.premultiply(_q.setFromUnitVectors(_a, _a.lerp(_h.normalize(), Math.min(1, dt * 12)).normalize())); }
    }
    const w = c.w.length();
    if (w > 0.05) c.q.premultiply(_q.setFromAxisAngle(_a.copy(c.w).divideScalar(w), w * dt));
  }
  private yaz(c: Cisim, taban: THREE.Matrix4) {
    for (const p of c.parcalar) {
      const i = this.n[p.ag]; if (i >= KAP[p.ag]) continue;
      const a = this.aglar[p.ag]; a.setMatrixAt(i, _m.multiplyMatrices(taban, p.yerel)); a.setColorAt(i, p.renk); this.n[p.ag] = i + 1;
    }
  }
  guncelle(k: Kare, dt: number) {
    const s = this.sim; if (!s) return;
    if (!this.adamlar.length) this.kur(s);
    this.n.fill(0);
    for (const a of this.adamlar) {
      const fark = a.k.s - k.d.s;
      if (!s.devrik[a.k.no]) a.t = -1;
      if (fark < -UZAK_GERIDE) continue; if (fark > UZAK_ONDE) break;
      if (s.devrik[a.k.no] && a.t < 0) this.patla(a, k.d.hiz, k.d.hareketYonu);
      const devrik = a.t >= 0;
      if (devrik && a.t < DURMA && dt > 0) { a.t += dt; const h = Math.min(dt, 0.05) / 2; for (const c of a.cisimler) if (c.tur !== 'saglam') { this.adim(c, h); this.adim(c, h); } }
      for (const c of a.cisimler) {
        if (devrik ? c.tur === 'saglam' : c.tur === 'kirik') continue;
        if (devrik) _b.compose(c.p, c.q, _bir).scale(_h.setFromMatrixScale(a.kok));
        else _b.multiplyMatrices(a.kok, _m.compose(c.p0, c.q0, _bir));
        this.yaz(c, _b);
      }
    }
    for (let i = 0; i < 4; i++) {
      const a = this.aglar[i], bos = !this.n[i] && !this.eski[i];
      this.eski[i] = this.n[i]; if (bos) continue; // boşken tampon yeniden yüklenmez
      if (!this.n[i]) a.setMatrixAt(0, _m.makeScale(0, 0, 0));
      a.count = Math.max(1, this.n[i]); a.instanceMatrix.needsUpdate = true; a.instanceColor!.needsUpdate = true;
    }
    this.puf.yukle();
  }
  sifirla() { for (const a of this.adamlar) a.t = -1; this.puf.temizle(); }
}
