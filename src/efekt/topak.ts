import * as THREE from 'three/webgpu';
import type { KizakDurum, Olay, Yuzey } from '../contracts/types';
import { karma, rng } from '../core/rng';
import { A } from '../render/atmosfer';
import { ortakGurultu } from '../render/dokular';
import { yukseklik } from '../track/arazi';
import { bakis, IsikMalzeme, lambaIsigi, T } from './ortak';

const { attribute, dot, float, max, mix, normalize, normalView, normalWorld, positionGeometry, positionWorld, pow, reflect, smoothstep, texture, vec3 } = T;

/** Yüzey: r, g, b, miktar, parlaklık (buz), levha payı. Taşta topak yok. */
const Y: Record<Yuzey, readonly number[]> = {
  ezilmis: [0.84, 0.87, 0.92, 1, 0, 0.14], sehirkari: [0.56, 0.58, 0.63, 0.8, 0, 0.3], incekar: [0.66, 0.63, 0.6, 0.6, 0, 0.12], derin: [0.88, 0.9, 0.94, 1.35, 0, 0.07],
  camur: [0.14, 0.09, 0.055, 0.65, 0.1, 0.12], buz: [0.7, 0.84, 0.95, 0.5, 1, 1], tas: [0, 0, 0, 0, 0, 0],
};
/** Biçim kümeleri: üç topak ve bir kabuk levhası; yüksek kalitede (oran 1) toplam 900 */
const BICIM = 4, LEVHA = 3, PAY = [250, 250, 250, 150], EN_ORAN = 1.3;
const SIGA = PAY.map((p) => Math.round(p * EN_ORAN)), BASI = SIGA.map((_, i) => SIGA.slice(0, i).reduce((a, b) => a + b, 0)), TOPLAM = BASI[3] + SIGA[3];
/** Topak başına alan: konum 0-2, hız 3-5, dönüş 6-9, açısal hız 10-12, ölçek 13-15, zemin düzlemi (y, x, z, eğim x, eğim z) 16-20, süre 21 */
const A_ = 22;

/** Köşeleri rastgele itilmiş yirmi yüzlü: kırık kar parçası. Normal yarı yüzlü, yarı yumuşak. */
function topakGeo(no: number) {
  const g = new THREE.IcosahedronGeometry(1, 1), p = g.getAttribute('position') as THREE.BufferAttribute, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const h = karma(Math.round(v.x * 91) + no * 101, Math.round(v.y * 91) + Math.round(v.z * 91) * 977, 17 + no), k = 0.62 + h * 0.62;
    v.multiplyScalar(k); if (v.y < -0.45) v.y = -0.45 + (v.y + 0.45) * 0.25; // oturduğu yüz basık
    p.setXYZ(i, v.x, v.y, v.z);
  }
  return yumusat(g, 0.45);
}
/** Kenarı kırık, ince kabuk levhası */
function levhaGeo() {
  const n = 6, r = rng(911), ust: THREE.Vector3[] = [], alt: THREE.Vector3[] = [];
  for (let i = 0; i < n; i++) { const a = (i + r() * 0.6) / n * 6.283, q = 0.65 + r() * 0.65, x = Math.cos(a) * q, z = Math.sin(a) * q; ust.push(new THREE.Vector3(x * 0.88, 0.2 + r() * 0.12, z * 0.88)); alt.push(new THREE.Vector3(x, -0.16, z)); }
  const d: number[] = [], u = (...l: THREE.Vector3[]) => l.forEach((v) => d.push(v.x, v.y, v.z)), tu = new THREE.Vector3(0, 0.3, 0), ta = new THREE.Vector3(0, -0.16, 0);
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; u(tu, ust[j], ust[i]); u(ta, alt[i], alt[j]); u(ust[i], ust[j], alt[j]); u(ust[i], alt[j], alt[i]); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(d, 3));
  return yumusat(g, 0.15);
}
function yumusat(g: THREE.BufferGeometry, k: number) {
  g.computeVertexNormals();
  const p = g.getAttribute('position') as THREE.BufferAttribute, n = g.getAttribute('normal') as THREE.BufferAttribute, v = new THREE.Vector3(), m = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).normalize(); m.fromBufferAttribute(n, i).lerp(v, k).normalize(); n.setXYZ(i, m.x, m.y, m.z); }
  return g;
}

/** Kar gibi ışık: güneşte sarılmış sıcak yayınım, gölgede gök mavisi, dipte temas koyuluğu */
function malzeme() {
  // İz şeridi derinlik yazmadan üste çizilir; topaklar ondan sonra çizilsin diye saydam kuyruğunda, derinlik yazarak
  const m = new IsikMalzeme({ transparent: true, depthWrite: true, side: THREE.FrontSide });
  const r = attribute('iRenk', 'vec4'), gd = ortakGurultu();
  const tane = texture(gd, positionWorld.xz.mul(5.3).add(positionWorld.y.mul(3.1))).b.sub(0.5);
  const dip = float(1).sub(smoothstep(-0.5, 0.45, positionGeometry.y));
  const alb = r.xyz.mul(tane.mul(0.22).add(1)).mul(mix(vec3(1), vec3(0.52, 0.66, 0.92), dip.mul(0.85)));
  m.colorNode = T.vec4(alb, 1);
  const ters = max(dot(bakis(), A.gunesYon), 0); // güneşe karşı kenarlardan ışık geçer
  m.yanit = ({ L }) => {
    const w = dot(normalView, L).add(0.4).div(1.4).max(0);
    const yansi = pow(max(dot(reflect(bakis(), normalWorld), A.gunesYon), 0), 40).mul(r.w).mul(1.6);
    return alb.mul(w.add(pow(ters, 4).mul(0.32))).div(Math.PI).add(yansi);
  };
  m.ortam = alb.mul(vec3(1.02, 1.07, 1.18));
  m.ek = alb.mul(lambaIsigi(positionWorld)).mul(0.35);
  return m;
}

/** İz kenarına savrulup kalan kar topakları ve kabuk parçaları. */
export class Topak {
  grup = new THREE.Group();
  private aglar: THREE.InstancedMesh[] = []; private renkler: THREE.InstancedBufferAttribute[] = [];
  private v = new Float32Array(TOPLAM * A_); private sek = new Uint8Array(TOPLAM); private bicim = new Uint8Array(TOPLAM);
  private etkin = new Int16Array(TOPLAM); private yer = new Int16Array(TOPLAM).fill(-1); private n = 0;
  private bas = [0, 0, 0, 0]; private sinir = PAY.slice(); private alt = [1e9, 1e9, 1e9, 1e9]; private ust = [-1, -1, -1, -1]; private rAlt = [1e9, 1e9, 1e9, 1e9]; private rUst = [-1, -1, -1, -1];
  private r = rng(1307); private birik = 0; private birikK = 0; private birikF = 0; private onceki = 0;
  private zy = 0; private zx = 0; private zz = 0; private gx = 0; private gz = 0;

  constructor() {
    const m = malzeme();
    for (let b = 0; b < BICIM; b++) {
      const g = b === LEVHA ? levhaGeo() : topakGeo(b), r = new THREE.InstancedBufferAttribute(new Float32Array(SIGA[b] * 4), 4);
      r.setUsage(THREE.DynamicDrawUsage); g.setAttribute('iRenk', r);
      const a = new THREE.InstancedMesh(g, m, SIGA[b]); a.instanceMatrix.setUsage(THREE.DynamicDrawUsage); (a.instanceMatrix.array as Float32Array).fill(0);
      a.count = this.sinir[b]; a.frustumCulled = false; a.castShadow = true; a.receiveShadow = true; a.renderOrder = 1.5;
      this.aglar.push(a); this.renkler.push(r); this.grup.add(a);
    }
  }

  sifirla() {
    for (let b = 0; b < BICIM; b++) { const a = this.aglar[b].instanceMatrix; (a.array as Float32Array).fill(0); a.clearUpdateRanges(); a.needsUpdate = true; this.bas[b] = 0; }
    this.yer.fill(-1); this.n = 0; this.birik = this.birikK = this.birikF = this.onceki = 0;
  }

  /** Kalite oranı, 0,4..1,3 */
  oranAyarla(o: number) {
    for (let b = 0; b < BICIM; b++) this.aglar[b].count = this.sinir[b] = Math.min(SIGA[b], Math.round(PAY[b] * o));
    this.sifirla();
  }

  private zemin(x: number, z: number) {
    this.zx = x; this.zz = z; this.zy = yukseklik(x, z); this.gx = (yukseklik(x + 0.3, z) - this.zy) / 0.3; this.gz = (yukseklik(x, z + 0.3) - this.zy) / 0.3;
  }

  /** Tek parça; zemin düzlemi son `zemin` çağrısından. boy: yarıçap (m) */
  private at(x: number, h: number, z: number, vx: number, vy: number, vz: number, boy: number, c: readonly number[]) {
    const r = this.r, b = r() < c[5] ? LEVHA : (r() * 3) | 0, buz = c[4] >= 1;
    const j = this.bas[b]; this.bas[b] = (j + 1) % this.sinir[b];
    const i = BASI[b] + j, o = i * A_, v = this.v, y = this.zy + this.gx * (x - this.zx) + this.gz * (z - this.zz);
    v[o] = x; v[o + 1] = y + h; v[o + 2] = z; v[o + 3] = vx; v[o + 4] = vy; v[o + 5] = vz;
    let a = r() - 0.5, e = r() - 0.5, f = r() - 0.5, g = r() - 0.5; const l = Math.hypot(a, e, f, g) || 1;
    v[o + 6] = a / l; v[o + 7] = e / l; v[o + 8] = f / l; v[o + 9] = g / l;
    v[o + 10] = (r() - 0.5) * 22; v[o + 11] = (r() - 0.5) * 14; v[o + 12] = (r() - 0.5) * 22;
    if (b === LEVHA) { const k = boy * (buz ? 0.9 : 1.35); v[o + 13] = k * (0.75 + r() * 0.6); v[o + 14] = k * (buz ? 0.35 : 0.8); v[o + 15] = k * (buz ? 0.45 + r() * 0.3 : 0.7 + r() * 0.5); }
    else { v[o + 13] = boy * (0.95 + r() * 0.55); v[o + 14] = boy * (0.75 + r() * 0.45); v[o + 15] = boy * (0.95 + r() * 0.55); }
    v[o + 16] = this.zy; v[o + 17] = this.zx; v[o + 18] = this.zz; v[o + 19] = this.gx; v[o + 20] = this.gz; v[o + 21] = 0;
    const R = this.renkler[b].array as Float32Array, t = 0.88 + r() * 0.16; R[j * 4] = c[0] * t; R[j * 4 + 1] = c[1] * t; R[j * 4 + 2] = c[2] * t; R[j * 4 + 3] = c[4];
    this.rAlt[b] = Math.min(this.rAlt[b], j); this.rUst[b] = Math.max(this.rUst[b], j);
    this.sek[i] = 0; this.bicim[i] = b; if (this.yer[i] < 0) { this.yer[i] = this.n; this.etkin[this.n++] = i; }
    this.yaz(i);
  }

  /** Darbe patlaması: halka biçiminde savrulur, hareket yönüne sürüklenir */
  private patlama(x: number, z: number, n: number, guc: number, yon: number, hiz: number, c: readonly number[]) {
    const r = this.r, fx = Math.sin(yon) * hiz, fz = -Math.cos(yon) * hiz; this.zemin(x, z);
    for (let i = 0, m = Math.round(n * c[3]); i < m; i++) {
      const a = r() * 6.283, q = (0.35 + r()) * guc, il = 0.15 + r() * 0.45, cs = Math.cos(a), sn = Math.sin(a);
      this.at(x + cs * 0.35, 0.05 + r() * 0.1, z + sn * 0.35, cs * q + fx * il, 0.6 + r() * guc, sn * q + fz * il, 0.014 + r() * r() * 0.036, c);
    }
  }

  guncelle(d: KizakDurum, dt: number, olaylar: readonly Olay[]) {
    const r = this.r, c = Y[d.yuzey], v = d.hiz, hy = d.hareketYonu, o = this.sinir[0] / PAY[0];
    for (let i = 0; i < olaylar.length; i++) {
      const e = olaylar[i];
      if (d.yuzey === 'tas') break;
      if (e.tur === 'inis') this.patlama(e.x, e.z, o * (30 + Math.min(70, e.deger * 14)), 1.6 + Math.min(2.4, e.deger * 0.4), hy, v, c);
      else if (e.tur === 'kaza') this.patlama(e.x, e.z, o * 120, 3.4, hy, v * 0.6, c);
      else if (e.tur === 'surtunme') this.patlama(e.x, e.z, o * 14, 1.4, hy, v, c);
    }
    const yavaslama = dt > 0 ? (this.onceki - v) / dt : 0; this.onceki = v;
    if (dt > 0 && d.basladi && !d.havada && !d.kaza && c[3] > 0 && v > 2) {
      const fx = Math.sin(hy), fz = -Math.cos(hy), bx = Math.sin(d.burun), bz = -Math.cos(d.burun), rx = -bz, rz = bx, f = d.burun - hy;
      const kay = Math.min(1, Math.abs(Math.sin(f)) * 2) * (d.kayma > 0.05 ? 1 : 0.4), yol = v * dt * o * c[3];
      this.zemin(d.x, d.z);
      // Düz giderken demirlerin yanından tek tük döküntü, izin hemen dışına
      this.birik += yol * (5 + d.zorlanma * 5);
      for (; this.birik >= 1; this.birik--) {
        const t = r() < 0.5 ? -1 : 1, g = r() * v * dt, w = 0.27 + r() * r() * 0.16, il = 0.1 + r() * 0.2, dis = 0.25 + r() * r() * 1.3;
        this.at(d.x + rx * w * t - bx * 0.4 - fx * g, 0.04, d.z + rz * w * t - bz * 0.4 - fz * g, fx * v * il + rx * t * dis, 0.3 + r() * 0.9, fz * v * il + rz * t * dis, 0.012 + Math.pow(r(), 2.2) * 0.033, c);
      }
      // Kaymada dış yana yelpaze: izin kenarında biriken sırt
      if (kay > 0.12 && v > 4) {
        const dis = -Math.sign(f) || 1, ox = rx * dis, oz = rz * dis;
        this.birikK += yol * 12 * kay;
        for (; this.birikK >= 1; this.birikK--) {
          const al = r() * 1.2 - 0.6, g = r() * v * dt, yan = 0.5 + r() * r() * 3.6 * kay, il = 0.08 + r() * 0.24;
          this.at(d.x + bx * al + ox * 0.4 - fx * g, 0.05, d.z + bz * al + oz * 0.4 - fz * g, ox * yan + fx * v * il, 0.4 + r() * 1.7, oz * yan + fz * v * il, 0.014 + Math.pow(r(), 1.7) * 0.034, c);
        }
      }
      // Fren: kayma olmadan sert yavaşlama, iki yana püskürür
      if (yavaslama > 2.5 && kay < 0.5) {
        this.birikF += dt * o * c[3] * Math.min(90, yavaslama * 18);
        for (; this.birikF >= 1; this.birikF--) {
          const t = r() < 0.5 ? -1 : 1, il = 0.2 + r() * 0.5, yan = 0.6 + r() * 1.8;
          this.at(d.x + rx * 0.32 * t + bx * (r() * 0.6 - 0.3), 0.05, d.z + rz * 0.32 * t + bz * (r() * 0.6 - 0.3), fx * v * il + rx * t * yan, 0.5 + r() * 1.4, fz * v * il + rz * t * yan, 0.013 + Math.pow(r(), 1.8) * 0.032, c);
        }
      }
    }
    if (dt > 0) this.yurut(dt);
    this.yukle();
  }

  /** Uçuş, sekme, yokuş aşağı yuvarlanma; duran listeden çıkar ve bir daha işlenmez */
  private yurut(dt: number) {
    const v = this.v, h = Math.min(dt, 0.05);
    for (let k = this.n - 1; k >= 0; k--) {
      const i = this.etkin[k], o = i * A_, levha = this.bicim[i] === LEVHA;
      v[o + 21] += h;
      let vx = v[o + 3], vy = v[o + 4] - 9.81 * h, vz = v[o + 5];
      const x = (v[o] += vx * h), z = (v[o + 2] += vz * h); let y = v[o + 1] + vy * h, dur = false;
      const boy = v[o + 14] * (levha ? 0.2 : 0.4), taban = v[o + 16] + v[o + 19] * (x - v[o + 17]) + v[o + 20] * (z - v[o + 18]) + boy;
      if (y <= taban) {
        if (this.sek[i] === 0) { // ilk değişte gerçek zemin
          this.zemin(x, z); v[o + 16] = this.zy; v[o + 17] = x; v[o + 18] = z; v[o + 19] = this.gx; v[o + 20] = this.gz; y = this.zy + boy;
        } else y = taban;
        const gx = v[o + 19], gz = v[o + 20];
        if (vy < -0.9 && this.sek[i] < 3) { vy *= -0.28; vx *= 0.55; vz *= 0.55; this.sek[i]++; v[o + 10] *= 0.6; v[o + 11] *= 0.6; v[o + 12] *= 0.6; }
        else { // yerde: eğim hızlandırır, sürtünme yavaşlatır; levha kayar, topak yuvarlanır
          if (this.sek[i] === 0) this.sek[i] = 1;
          const sur = Math.max(0, 1 - h * (levha ? 12 : 8));
          vx = (vx - 9.81 * gx * h) * sur; vz = (vz - 9.81 * gz * h) * sur; vy = vx * gx + vz * gz;
          const k2 = levha ? 0 : 0.8 / Math.max(0.012, v[o + 14]);
          v[o + 10] = vz * k2; v[o + 11] *= sur; v[o + 12] = -vx * k2;
          dur = vx * vx + vz * vz < 0.2 || v[o + 21] > 1.4;
        }
      }
      v[o + 1] = y; v[o + 3] = vx; v[o + 4] = vy; v[o + 5] = vz;
      if (dur) this.oturt(i);
      else this.don(o, h);
      this.yaz(i);
      if (dur) { const son = this.etkin[--this.n]; this.etkin[k] = son; this.yer[son] = k; this.yer[i] = -1; }
    }
  }
  private don(o: number, h: number) {
    const v = this.v, ax = v[o + 10] * h * 0.5, ay = v[o + 11] * h * 0.5, az = v[o + 12] * h * 0.5, x = v[o + 6], y = v[o + 7], z = v[o + 8], w = v[o + 9];
    const X = x + ax * w + ay * z - az * y, Y_ = y + ay * w + az * x - ax * z, Z = z + az * w + ax * y - ay * x, W = w - ax * x - ay * y - az * z, l = 1 / Math.hypot(X, Y_, Z, W);
    v[o + 6] = X * l; v[o + 7] = Y_ * l; v[o + 8] = Z * l; v[o + 9] = W * l;
  }
  /** Durunca basık yüzü zemine yatırılır ve biraz gömülür */
  private oturt(i: number) {
    const v = this.v, o = i * A_, x = v[o], z = v[o + 2]; this.zemin(x, z);
    const yaw = (v[o + 7] + v[o + 9] * 0.5) * 6.283, s = Math.sin(yaw / 2), c = Math.cos(yaw / 2);
    // eğim (yukarı -> zemin normali) ∘ rastgele sapma açısı
    let ax = this.gz * 0.5 + (this.r() - 0.5) * 0.14, az = -this.gx * 0.5 + (this.r() - 0.5) * 0.14, aw = 1; const l = 1 / Math.hypot(ax, az, aw); ax *= l; az *= l; aw *= l;
    v[o + 6] = ax * c - az * s; v[o + 7] = aw * s; v[o + 8] = az * c + ax * s; v[o + 9] = aw * c;
    v[o + 1] = this.zy + v[o + 14] * (this.bicim[i] === LEVHA ? 0.1 : 0.22);
  }
  private yaz(i: number) {
    const b = this.bicim[i], j = i - BASI[b], o = i * A_, v = this.v, m = this.aglar[b].instanceMatrix.array as Float32Array, k = j * 16;
    const x = v[o + 6], y = v[o + 7], z = v[o + 8], w = v[o + 9], sx = v[o + 13], sy = v[o + 14], sz = v[o + 15], x2 = x + x, y2 = y + y, z2 = z + z;
    m[k] = (1 - y * y2 - z * z2) * sx; m[k + 1] = (x * y2 + w * z2) * sx; m[k + 2] = (x * z2 - w * y2) * sx; m[k + 3] = 0;
    m[k + 4] = (x * y2 - w * z2) * sy; m[k + 5] = (1 - x * x2 - z * z2) * sy; m[k + 6] = (y * z2 + w * x2) * sy; m[k + 7] = 0;
    m[k + 8] = (x * z2 + w * y2) * sz; m[k + 9] = (y * z2 - w * x2) * sz; m[k + 10] = (1 - x * x2 - y * y2) * sz; m[k + 11] = 0;
    m[k + 12] = v[o]; m[k + 13] = v[o + 1]; m[k + 14] = v[o + 2]; m[k + 15] = 1;
    if (j < this.alt[b]) this.alt[b] = j; if (j > this.ust[b]) this.ust[b] = j;
  }
  private yukle() {
    for (let b = 0; b < BICIM; b++) {
      if (this.ust[b] >= 0) { const a = this.aglar[b].instanceMatrix; a.addUpdateRange(this.alt[b] * 16, (this.ust[b] - this.alt[b] + 1) * 16); a.needsUpdate = true; this.alt[b] = 1e9; this.ust[b] = -1; }
      if (this.rUst[b] >= 0) { const a = this.renkler[b]; a.addUpdateRange(this.rAlt[b] * 4, (this.rUst[b] - this.rAlt[b] + 1) * 4); a.needsUpdate = true; this.rAlt[b] = 1e9; this.rUst[b] = -1; }
    }
  }
}
