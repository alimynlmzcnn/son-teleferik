import * as THREE from 'three/webgpu';
import type { Yerlesim } from '../contracts/types';
import { fbm, kar01, kis, rng, type Rng } from '../core/rng';
import { yukseklikTek } from '../track/arazi';
import { K, tabelaAdi } from './dokular';
import { carp, type DortKurucu, type Kurucu, R } from './kurucu';

type V3 = [number, number, number];
/** Bir bölgenin yazıcıları */
export interface Yazici { b: Kurucu; cam: DortKurucu; hale: DortKurucu; kumas: Kurucu; bacalar: { x: number; y: number; z: number }[] }
interface Tip {
  alt: 'tas' | 'siva' | 'kesme' | 'tahta'; ust: 'siva' | 'tahta' | 'hatil'; renk: number; altRenk: number; ahsap: number; dograma: number; panjur: number | null;
  cumba: 'yok' | 'orta' | 'tam' | 'yan' | 'cift'; cati: 'kirma' | 'besik' | 'on'; balkon?: boolean; baca: 'tas' | 'soba' | 'ikisi'; kafes?: boolean; kapi: number;
}
const TIP: Tip[] = [
  { alt: 'tas', ust: 'hatil', renk: 0xd8c39a, altRenk: 0xffffff, ahsap: 0x5a3a22, dograma: 0xe8e0cc, panjur: null, cumba: 'tam', cati: 'kirma', baca: 'ikisi', kapi: 0x4a2c18 },
  { alt: 'tas', ust: 'siva', renk: 0xc4694a, altRenk: 0xfff4e6, ahsap: 0x4a2f1d, dograma: 0xf0e8d6, panjur: 0x2f5d50, cumba: 'orta', cati: 'kirma', baca: 'tas', kapi: 0x2f5d50 },
  { alt: 'siva', ust: 'tahta', renk: 0x8a6242, altRenk: 0xcfc3a8, ahsap: 0x4c3220, dograma: 0xe6dcc6, panjur: 0x7a2f22, cumba: 'yok', cati: 'on', balkon: true, baca: 'soba', kapi: 0x7a2f22 },
  { alt: 'tas', ust: 'siva', renk: 0x8a9ca3, altRenk: 0xf2f0ec, ahsap: 0x3f2b1e, dograma: 0xf4efe2, panjur: 0xe6ddc8, cumba: 'cift', cati: 'kirma', baca: 'tas', kapi: 0x24465a },
  { alt: 'kesme', ust: 'siva', renk: 0xe0b45c, altRenk: 0xe8dcc6, ahsap: 0x5b3b22, dograma: 0x6a4326, panjur: 0x6a4326, cumba: 'orta', cati: 'besik', baca: 'ikisi', kapi: 0x5a3018 },
  { alt: 'tas', ust: 'hatil', renk: 0xe6dccb, altRenk: 0xeee6da, ahsap: 0x3b2618, dograma: 0x3b2618, panjur: null, cumba: 'yan', cati: 'on', kafes: true, baca: 'soba', kapi: 0x3b2618 },
  { alt: 'tas', ust: 'siva', renk: 0x9aa878, altRenk: 0xfaf2e6, ahsap: 0x5a3d26, dograma: 0xeee6d2, panjur: 0x4d5f38, cumba: 'tam', cati: 'besik', baca: 'tas', kapi: 0x4d5f38 },
  { alt: 'tahta', ust: 'tahta', renk: 0xa8adb0, altRenk: 0x7a5a3e, ahsap: 0x4a3626, dograma: 0xf0ead8, panjur: 0x36566e, cumba: 'yok', cati: 'kirma', balkon: true, baca: 'soba', kapi: 0x36566e },
  { alt: 'kesme', ust: 'hatil', renk: 0xd99a78, altRenk: 0xd8cbb4, ahsap: 0x46301f, dograma: 0xf2ead6, panjur: null, cumba: 'cift', cati: 'kirma', baca: 'ikisi', kapi: 0x5c2018 },
  { alt: 'siva', ust: 'siva', renk: 0xb8574c, altRenk: 0xe0d2b6, ahsap: 0x503322, dograma: 0xf0e6d0, panjur: 0xd9cba8, cumba: 'orta', cati: 'besik', baca: 'tas', kapi: 0x6a2a20 },
  { alt: 'tas', ust: 'tahta', renk: 0x6b4a31, altRenk: 0xf4ece0, ahsap: 0x3e2919, dograma: 0xe4d8c0, panjur: 0x8a6a3a, cumba: 'tam', cati: 'kirma', baca: 'ikisi', kapi: 0x3e2919 },
  { alt: 'siva', ust: 'hatil', renk: 0xc9d0c4, altRenk: 0xb9a98a, ahsap: 0x54402c, dograma: 0x54402c, panjur: 0x54402c, cumba: 'yan', cati: 'on', balkon: true, baca: 'soba', kapi: 0x33503f },
];
export const VITRIN_R = [0x2f4a3c, 0x6e241c, 0x27415c, 0x6b4a24, 0x3a2f2a, 0x5a2c4a, 0x35544f];
const _p = [0, 1, 2, 3].map(() => new THREE.Vector3()), _n = new THREE.Vector3(), _q = new THREE.Vector3();

/** Duvar düzleminde (z=0, +z dışarı) cam dörtgeni */
export function camKoy(y: Yazici, x: number, y0: number, w: number, h: number, z: number, tohum: number, tur: number) {
  const b = y.b; b.dunya(x - w / 2, y0, z, _p[0]); b.dunya(x + w / 2, y0, z, _p[1]); b.dunya(x + w / 2, y0 + h, z, _p[2]); b.dunya(x - w / 2, y0 + h, z, _p[3]);
  _n.copy(_p[1]).sub(_p[0]).cross(_q.copy(_p[3]).sub(_p[0])).normalize(); y.cam.ekle(_p, _n, [w, h, tohum, tur]);
}
/** Yerde ışık lekesi (yerel xz düzlemi). Izgara zemini izler: tek dörtgen eğri zemine girip sert kenar bırakırdı */
export function lekeKoy(y: Yazici, x0: number, z0: number, x1: number, z1: number, renk: V3, yuk = 0.022) {
  const b = y.b, n = Math.max(3, Math.min(6, Math.ceil(Math.max(x1 - x0, z1 - z0) / 1.6))), ek: [number, number, number, number] = [...renk, 0];
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    const uv = [i / n, 1 - (j + 1) / n, (i + 1) / n, 1 - (j + 1) / n, (i + 1) / n, 1 - j / n, i / n, 1 - j / n];
    for (let k = 0; k < 4; k++) { b.dunya(x0 + (x1 - x0) * uv[k * 2], 0, z1 + (z0 - z1) * uv[k * 2 + 1], _p[k]); _p[k].y = yukseklikTek(_p[k].x, _p[k].z) + yuk; } // binanın düzleştirilmiş zemini değil, gerçek arazi
    y.hale.ekle(_p, _n.set(0, 1, 0), ek, uv);
  }
}
export function haleKoy(y: Yazici, x: number, yy: number, z: number, cap: number, renk: V3) { y.b.dunya(x, yy, z, _p[0]); for (let i = 1; i < 4; i++) _p[i].copy(_p[0]); y.hale.ekle(_p, _n.set(cap, 0, 0), [...renk, 1]); }

/** Bir köşedeki zemin kotlarından düzlem */
export function zeminDuzlemi(x: number, z: number, donus: number, en: number, der: number) {
  const c = Math.cos(donus), s = Math.sin(donus), nk = (a: number, b: number) => yukseklikTek(x + a * c - b * s, z + a * s + b * c), e = en / 2, d = der / 2;
  const A = nk(-e, -d), B = nk(e, -d), C = nk(-e, d), D = nk(e, d), gx = (B + D - A - C) / 2 / en, gz = (C + D - A - B) / 2 / der, o = (A + B + C + D) / 4;
  return { f: (X: number, Z: number) => { const dx = X - x, dz = Z - z; return o + (dx * c + dz * s) * gx + (-dx * s + dz * c) * gz; }, onSol: A, onSag: B };
}

interface PenSec { dis: V3; ic: V3; disK: number; panjur: V3 | null; kafes?: boolean; ay: number; tohum: number; sac?: boolean }
function pencere(y: Yazici, x: number, y0: number, w: number, h: number, o: PenSec, duvar: () => void, r: Rng) {
  const b = y.b, d = 0.17;
  if (o.ay === 0) { b.boya(K.AHSAP, o.dis, 0.6); b.kutu(x - w / 2 - 0.09, y0 - 0.1, 0, x + w / 2 + 0.09, y0 + h + 0.09, 0.035, 'z-y-'); camKoy(y, x, y0, w, h, 0.045, o.tohum, 0); if (o.panjur) { b.boya(K.TAHTA, o.panjur, 0.3); for (const t of [-1, 1]) b.dort([x + t * (w * 0.75 + 0.1) - w / 4, y0, 0.05], [x + t * (w * 0.75 + 0.1) + w / 4, y0, 0.05], [x + t * (w * 0.75 + 0.1) + w / 4, y0 + h, 0.05], [x + t * (w * 0.75 + 0.1) - w / 4, y0 + h, 0.05]); } return; }
  const X0 = x - w / 2, X1 = x + w / 2, Y1 = y0 + h;
  // Pervaz içi (yan yüzler): gece içeriden aydınlanır
  duvar(); b.isik = 0.35; b.kar = 0.8;
  b.dort([X0, y0, 0], [X0, y0, -d], [X0, Y1, -d], [X0, Y1, 0]); b.dort([X1, y0, -d], [X1, y0, 0], [X1, Y1, 0], [X1, Y1, -d]); b.dort([X0, Y1, -d], [X1, Y1, -d], [X1, Y1, 0], [X0, Y1, 0]); b.dort([X0, y0, 0], [X1, y0, 0], [X1, y0, -d], [X0, y0, -d]);
  camKoy(y, x, y0, w, h, -d + 0.03, o.tohum, 0);
  b.boya(o.disK, o.dis, 0.7); const p = 0.085;
  b.kutu(X0 - p, y0 - 0.02, -0.01, X0 + 0.012, Y1 + p, 0.045, 'z-'); b.kutu(X1 - 0.012, y0 - 0.02, -0.01, X1 + p, Y1 + p, 0.045, 'z-'); b.kutu(X0 + 0.012, Y1 - 0.012, -0.01, X1 - 0.012, Y1 + p, 0.045, 'z-x-x+');
  b.kutu(X0 - p - 0.04, y0 - 0.075, -0.02, X1 + p + 0.04, y0 + 0.005, 0.13, 'z-');
  // Doğrama
  b.boya(K.AHSAP, o.ic, 0.2, 0.05); const z0 = -d + 0.03, z1 = -d + 0.075, k = 0.045;
  b.kutu(X0, y0, z0, X0 + k, Y1, z1, 'z-x-y-y+'); b.kutu(X1 - k, y0, z0, X1, Y1, z1, 'z-x+y-y+'); b.kutu(X0 + k, y0, z0, X1 - k, y0 + k + 0.015, z1, 'z-x-x+y-'); b.kutu(X0 + k, Y1 - k, z0, X1 - k, Y1, z1, 'z-x-x+y+');
  b.kutu(x - 0.028, y0 + k, z0, x + 0.028, Y1 - k, z1 + 0.012, 'z-y-y+'); b.kutu(X0 + k, y0 + h * 0.66 - 0.025, z0, X1 - k, y0 + h * 0.66 + 0.025, z1 + 0.006, 'z-x-x+');
  // Denizlikte kar yastığı
  if (r() < 0.8) { const kl = 0.035 + r() * 0.06; b.boya(K.KAR, [1, 1, 1]); b.ag(4, 3, (i, j) => { const u = i / 4, v = j / 3; return [X0 - 0.07 + (w + 0.14) * u, y0 + 0.004 + kl * Math.sin(Math.PI * kis(u, 0.02, 0.98)) ** 0.4 * Math.sin(Math.PI * (0.12 + v * 0.75)), 0.135 - v * 0.2]; }, (_i, _j, q) => [q[0], q[2]]); }
  if (o.kafes && o.ay > 1) { b.boya(K.AHSAP, o.dis, 0.3); for (let i = 1; i < 7; i++) { const q = X0 + (w * i) / 7; b.kutu(q - 0.011, y0, -0.03, q + 0.011, y0 + h * 0.62, -0.012, 'z-y-y+'); } for (let i = 1; i < 6; i++) { const q = y0 + (h * 0.62 * i) / 6; b.kutu(X0, q - 0.011, -0.032, X1, q + 0.011, -0.014, 'z-x-x+'); } b.kutu(X0, y0 + h * 0.62, -0.05, X1, y0 + h * 0.62 + 0.05, 0.0, 'x-x+'); }
  if (o.panjur) for (const t of [-1, 1]) {
    const pw = w / 2, aci = r() < 0.18 ? 0.5 : 0.06 + r() * 0.08; b.it().tasi(x + t * (w / 2 + 0.05), 0, 0.05).don(-t * aci); const a = t > 0 ? 0 : -pw, c = a + pw;
    b.boya(K.TAHTA, o.panjur, 0.35); b.dikTahta = true;
    if (o.ay > 1) { b.kutu(a, y0, 0, a + 0.06, Y1, 0.045); b.kutu(c - 0.06, y0, 0, c, Y1, 0.045); for (const q of [y0, y0 + h * 0.5 - 0.03, Y1 - 0.07]) b.kutu(a + 0.06, q, 0, c - 0.06, q + 0.07, 0.042, 'x-x+'); for (let i = 0; i < 7; i++) { const q = y0 + 0.1 + ((h - 0.2) * (i + 0.5)) / 7; b.dort([a + 0.06, q - 0.09, 0.036], [c - 0.06, q - 0.09, 0.036], [c - 0.06, q + 0.095, 0.008], [a + 0.06, q + 0.095, 0.008]); } b.dort([c, y0, 0.002], [a, y0, 0.002], [a, Y1, 0.002], [c, Y1, 0.002]); }
    else b.kutu(a, y0, 0, c, Y1, 0.04);
    b.dikTahta = false; b.cek();
  }
}
function kapi(y: Yazici, x: number, w: number, h: number, renk: V3, soveK: number, sove: V3, ay: number, tohum: number, yerY: number) {
  const b = y.b, d = 0.2, X0 = x - w / 2, X1 = x + w / 2, ust = 0.38, H = h - ust;
  b.boya(soveK, sove, 0.8, 0.15); b.dort([X0, 0, 0], [X0, 0, -d], [X0, h, -d], [X0, h, 0]); b.dort([X1, 0, -d], [X1, 0, 0], [X1, h, 0], [X1, h, -d]); b.dort([X0, h, -d], [X1, h, -d], [X1, h, 0], [X0, h, 0]);
  b.boya(soveK, sove, 0.8); b.kutu(X0 - 0.16, 0, -0.01, X0 + 0.01, h + 0.18, 0.06, 'z-'); b.kutu(X1 - 0.01, 0, -0.01, X1 + 0.16, h + 0.18, 0.06, 'z-'); b.kutu(X0 + 0.01, h - 0.01, -0.01, X1 - 0.01, h + 0.18, 0.06, 'z-');
  b.boya(K.TAHTA, renk, 0.1); b.dikTahta = true; b.it().tasi(0, 0, -d + 0.04); b.duvar(X0, 0, X1, H); b.cek(); b.dikTahta = false;
  const n = w > 1.3 ? 2 : 1; if (ay > 1) for (let i = 0; i < n; i++) { const a = X0 + (w * i) / n, c = a + w / n; b.boya(K.AHSAP, carp(renk, 0.85), 0.2); b.kutu(a, 0, -d + 0.04, a + 0.09, H, -d + 0.085, 'z-'); b.kutu(c - 0.09, 0, -d + 0.04, c, H, -d + 0.085, 'z-'); for (const q of [0, H * 0.42, H - 0.12]) b.kutu(a + 0.09, q, -d + 0.04, c - 0.09, q + 0.12, -d + 0.08, 'z-x-x+'); b.boya(K.METAL, [0.12, 0.1, 0.08], 0); b.kutu(c - 0.075, H * 0.47, -d + 0.085, c - 0.045, H * 0.55, -d + 0.13); }
  b.boya(K.AHSAP, carp(renk, 0.8), 0.2); b.kutu(X0, H, -d + 0.02, X1, H + 0.07, -d + 0.1, 'z-x-x+'); camKoy(y, x, H + 0.07, w, ust - 0.07, -d + 0.05, tohum, 2);
  // Basamaklar zemine kadar
  const adet = Math.max(1, Math.min(4, Math.ceil(-yerY / 0.17))); b.boya(K.KESME, [0.85, 0.83, 0.8], 0.75); for (let i = 0; i < adet; i++) b.kutu(X0 - 0.22 - i * 0.05, -(i + 1) * 0.17 - (i === adet - 1 ? 0.6 : 0), -0.1, X1 + 0.22 + i * 0.05, -i * 0.17 - 0.015, 0.3 + i * 0.27, 'z-y-');
}

/** Karlı çatı: yükseklik alanı H(x,z). z0 ön saçak (-), z1 arka */
function cati(y: Yazici, tur: Tip['cati'], ex: number, z0: number, z1: number, egim: number, kar: number, ay: number, r: Rng, ahsap: V3, delik: { x: number; z: number }[], tohum: number, incek: boolean) {
  const b = y.b, zc = (z0 + z1) / 2, ez = (z1 - z0) / 2;
  const H = (x: number, z: number) => { const a = (ex - Math.abs(x)) * egim, c = (ez - Math.abs(z - zc)) * egim; if (tur === 'besik') return c; if (tur === 'on') return a; const k = 0.22, h = kis(0.5 + (0.5 * (c - a)) / k, 0, 1); return c + (a - c) * h - k * h * (1 - h); };
  const kir: V3 = R(0xb5654a), kl = 0.13; b.boya(K.KIREMIT, kir, 0.35); const T = tur === 'besik' ? ez * egim : tur === 'on' ? ex * egim : Math.min(ex, ez) * egim;
  const eg = Math.hypot(1, egim), sr = Math.min(ex, ez);
  // Kiremit yüzeyleri
  const yz = (A: V3, B: V3, C: V3, D: V3, ua: number, ub: number, uc: number, ud: number, L: number) => b.dort(A, B, C, D, [ua, L, ub, L, uc, 0, ud, 0]);
  const rx = tur === 'besik' ? ex : tur === 'on' ? 0 : Math.max(0, ex - sr), rz = tur === 'on' ? ez : tur === 'besik' ? 0 : Math.max(0, ez - sr);
  if (tur !== 'on') { const L = ez * eg; yz([ex, 0, z0], [-ex, 0, z0], [-rx, T, zc - rz], [rx, T, zc - rz], 0, 2 * ex, ex + rx, ex - rx, L); yz([-ex, 0, z1], [ex, 0, z1], [rx, T, zc + rz], [-rx, T, zc + rz], 0, 2 * ex, ex + rx, ex - rx, L); }
  if (tur !== 'besik') { const L = ex * eg; yz([ex, 0, z1], [ex, 0, z0], [rx, T, zc - rz], [rx, T, zc + rz], 0, 2 * ez, ez + rz, ez - rz, L); yz([-ex, 0, z0], [-ex, 0, z1], [-rx, T, zc + rz], [-rx, T, zc - rz], 0, 2 * ez, ez + rz, ez - rz, L); }
  // Alın tahtası ve saçak altı kaplaması
  b.boya(K.AHSAP, ahsap, 0.2);
  if (tur !== 'on') { b.kutu(-ex, -kl, z0, ex, 0, z0 + 0.04, 'y+'); b.kutu(-ex, -kl, z1 - 0.04, ex, 0, z1, 'y+'); } if (tur !== 'besik') { b.kutu(-ex, -kl, z0, -ex + 0.04, 0, z1, 'y+'); b.kutu(ex - 0.04, -kl, z0, ex, 0, z1, 'y+'); }
  const kalkan = (dik: boolean, t: number) => { for (const u of [-1, 1]) { const a: V3 = dik ? [t * (ex - 0.03), 0, zc + u * ez] : [u * ex, 0, zc + t * (ez - 0.03)], c: V3 = dik ? [t * (ex - 0.03), T, zc] : [0, T, zc + t * (ez - 0.03)]; b.kiris([a[0], a[1] - 0.08, a[2]], [c[0], c[1] - 0.05, c[2]], 0.05, 0.2); } };
  if (tur === 'besik') { kalkan(true, -1); kalkan(true, 1); } if (tur === 'on') { kalkan(false, -1); kalkan(false, 1); }
  b.boya(K.TAHTA, carp(ahsap, 0.8), 0); if (tur === 'kirma') b.dort([-ex, -kl + 0.02, z0], [ex, -kl + 0.02, z0], [ex, -kl + 0.02, z1], [-ex, -kl + 0.02, z1]); else if (tur === 'besik') for (const u of [-1, 1]) { const zz = u < 0 ? z0 : z1; const q: V3[] = [[-ex, -kl, zz], [ex, -kl, zz], [ex, T - kl, zc], [-ex, T - kl, zc]]; if (u > 0) q.reverse(); b.dort(q[0], q[1], q[2], q[3]); } else for (const u of [-1, 1]) { const q: V3[] = [[u * ex, -kl, z1], [u * ex, -kl, z0], [0, T - kl, z0], [0, T - kl, z1]]; if (u > 0) q.reverse(); b.dort(q[0], q[1], q[2], q[3]); }
  if (ay > 1) { // Mertek uçları ve ön saçakta kiremit ağızları
    b.boya(K.AHSAP, carp(ahsap, 0.9), 0); if (tur !== 'on') for (let x = -ex + 0.3; x < ex; x += 0.62) b.kiris([x, -kl - 0.03, z0 + 0.07], [x, -kl - 0.03 + (tur === 'besik' ? 1.1 * egim : 0), z0 + 1.17], 0.08, 0.1); else for (const t of [-1, 1]) for (let z = z0 + 0.3; z < z1; z += 0.8) b.kiris([t * (ex - 0.06), -kl - 0.03, z], [t * (ex - 1.1), -kl - 0.03 + 1.04 * egim, z], 0.08, 0.1);
    b.boya(K.KIREMIT, carp(kir, 0.9), 0); if (tur !== 'on') for (let x = -ex + 0.07; x < ex; x += 0.22) { const q = r() * 0.03; b.silindir([x, -0.035, z0 - 0.045 - q], [x, -0.035 + 0.3 * egim, z0 + 0.25], 0.075, 0.065, 6, 1); }
  }
  // Kar örtüsü
  const ad = ay > 1 ? 0.5 : ay ? 0.85 : 1.7, eksen = (a: number, c: number) => { const n = Math.max(2, Math.round((c - a - 0.6) / ad)), o = [a - 0.11, a - 0.085, a + 0.03, a + 0.24]; if (ay < 1) o.splice(1, 1); for (let i = 1; i < n; i++) o.push(a + 0.3 + ((c - a - 0.6) * i) / n); o.push(c - 0.24, c - 0.03); if (ay > 0) o.push(c + 0.085); o.push(c + 0.11); return o; };
  const xs = eksen(-ex, ex), zs = eksen(z0, z1), kal = 0.2 + 0.3 * kar, dW = b.dunya(0, 0, 0).clone(), nx = xs.length - 1, nz = zs.length - 1;
  b.boya(K.KAR, [1, 1, 1]);
  b.ag(nx, nz, (i, jj) => { const j = nz - jj; let x = xs[i], z = zs[j]; const gu = fbm((x + dW.x) * 0.55, (z + dW.z) * 0.55, 3, 60 + tohum), gi = fbm((x + dW.x) * 1.9, (z + dW.z) * 1.9, 2, 90);
    const dd = Math.min(x + ex + 0.11, ex + 0.11 - x, z - z0 + 0.11, z1 + 0.11 - z), pr = Math.sqrt(1 - (1 - kis(dd / 0.22, 0, 1)) ** 2);
    let t = kal * (0.82 + gu * 0.7 + gi * 0.16) * pr; if (kar < 0.8) t -= kar01(0.1, 0.42, fbm((x + dW.x) * 0.4, (z + dW.z) * 0.4, 3, 7 + tohum)) * 0.5; for (const q of delik) t -= kar01(1.0, 0.45, Math.hypot(x - q.x, z - q.z)) * 0.6;
    if (i === 0 || i === nx || j === 0 || j === nz) t = -0.01 - 0.04 * (gi + 0.5); else if (dd < 0.05) t = Math.max(t, 0.05);
    const kay = 0.05 * (gi + 0.3); if (j < 3) z -= kay; if (j > nz - 3) z += kay; if (i < 3) x -= kay; if (i > nx - 3) x += kay;
    return [x, Math.max(H(kis(x, -ex, ex), kis(z, z0, z1)), 0) + Math.max(t, -0.14), z]; }, (_i, _j, p) => [p[0], p[2]]);
  // Buz sarkıtları
  if (ay > 1 && incek) { b.boya(K.BOYA, [0.62, 0.76, 0.86], 0, 0.02); const sark = (x: number, z: number) => { const L = 0.08 + r() ** 2.2 * 0.6; b.silindir([x, -0.06, z], [x + (r() - 0.5) * 0.02, -0.06 - L, z], 0.012 + L * 0.035, 0.002, 5, 0); }; const oy = Math.floor(ex * 6); for (let i = 0; i < oy; i++) { const x = -ex + 2 * ex * r(); if (fbm(x * 0.9, tohum, 2, 3) < -0.02) continue; if (tur !== 'on') sark(x, z0 - 0.02); else { const t = r() < 0.5 ? -1 : 1; sark(t * (ex + 0.02), z0 + (z1 - z0) * r()); } } }
  return { H, T };
}
function baca(y: Yazici, x: number, z: number, taban: number, tepe: number, r: Rng) {
  const b = y.b, w = 0.3 + r() * 0.08; b.boya(K.TAS, [1.05, 0.92, 0.84], 0.9); b.kutu(x - w, taban, z - w * 0.8, x + w, tepe, z + w * 0.8, 'y-'); b.boya(K.KESME, [0.8, 0.78, 0.74], 1); b.kutu(x - w - 0.07, tepe, z - w * 0.8 - 0.07, x + w + 0.07, tepe + 0.09, z + w * 0.8 + 0.07);
  b.boya(K.SIVA, [0.03, 0.026, 0.024], 0); b.kutu(x - w * 0.62, tepe + 0.09, z - w * 0.45, x + w * 0.62, tepe + 0.13, z + w * 0.45); b.boya(K.KIREMIT, R(0xa85a42), 0.8); for (const t of [-1, 1]) b.kiris([x + t * (w + 0.05), tepe + 0.14, z], [x, tepe + 0.46, z], w * 1.7, 0.035);
  b.boya(K.KAR, [1, 1, 1]); b.ag(6, 4, (i, j) => { const u = i / 6 * 2 - 1, v = 1 - j / 4 * 2; return [x + u * (w + 0.08), tepe + 0.17 + 0.32 * (1 - Math.abs(u)) + 0.09 * Math.sqrt(1 - u * u * 0.96) * Math.sqrt(Math.max(0, 1 - v * v)), z + v * w * 0.88]; }, (_i, _j, p) => [p[0], p[2]]);
  const q = b.dunya(x, tepe + 0.35, z); y.bacalar.push({ x: q.x, y: q.y, z: q.z });
}

/** ay: 2 yakın, 1 orta, 0 uzak/arka */
export function evKur(y: Yazici, n: Yerlesim, ay: number, onSira: boolean) {
  const b = y.b, T = TIP[n.cesit % 12], r = rng(Math.round(n.s * 131 + n.u * 977) >>> 0), en = n.en!, der = n.derinlik!, sehir = n.s >= 3000, kat = n.olcek >= 2 ? 3 : 2;
  const zd = zeminDuzlemi(n.x, n.z, n.donus, en, der), y0 = n.y + kis(Math.max(zd.onSol, zd.onSag) - n.y - 0.12, 0, 0.75) + 0.05;
  const vitrin = sehir && onSira, dukkan = vitrin ? Math.abs(Math.round(n.s / 9.5) * 2 + (n.u > 0 ? 1 : 0)) : 0, tohum = r() * 60;
  b.sifir().tasi(n.x, y0, n.z).don(-n.donus); b.zemin = zd.f; b.uKay = r(); b.vKay = r();
  const k0 = vitrin ? 3.25 : 2.75, k1 = 2.62, top = k0 + k1 * (kat - 1), aks = R(T.ahsap), ton = 0.88 + r() * 0.2, ustR = carp(R(T.renk), ton * (T.ust === 'tahta' ? 1.7 : 1.12)), hx = en / 2, hz = der / 2;
  b.sacak = y0 + top; const altK = { tas: K.TAS, siva: K.SIVA, kesme: K.KESME, tahta: K.TAHTA }[T.alt], ustK = T.ust === 'tahta' ? K.TAHTA : K.SIVA, altR = carp(R(T.altRenk), T.alt === 'tas' ? 0.86 : ton);
  const altB = () => b.boya(altK, altR, 0.7), ustB = () => b.boya(ustK, ustR, 0.5), hatB = () => b.boya(K.AHSAP, aks, 0.8);
  const cephe = (a: number, u: number, f: () => void) => { b.it().don(a).tasi(0, 0, u); f(); b.cek(); };
  const CEPHE: [number, number, number][] = [[Math.PI, hz, en], [Math.PI / 2, hx, der], [0, hz, en], [-Math.PI / 2, hx, der]];
  const PS = (k: number): PenSec => ({ dis: R(T.dograma), ic: R(T.dograma), disK: K.AHSAP, panjur: T.panjur === null ? null : R(T.panjur), kafes: T.kafes, ay: k, tohum: tohum + r() * 50 });
  // Temel
  b.boya(K.TAS, [0.9, 0.88, 0.86], 0.6); const tb = -(n.boy ?? 1) - (y0 - n.y) - 0.6; b.kutu(-hx - 0.07, tb, -hz - 0.07, hx + 0.07, 0.03, hz + 0.07, 'y-');
  // Zemin kat
  const kapiX = zd.onSol > zd.onSag ? 1 : -1; // önden bakınca sol/sağ: cephe çerçevesinde x ters
  CEPHE.forEach(([a, u, W], c) => cephe(a, u, () => {
    const delik: number[][] = [], isler: (() => void)[] = [], d = ay === 0 ? 0 : c === 0 ? ay : Math.min(ay, 1);
    const yer = (x: number) => { const q = b.dunya(x, 0, 0.2); return zd.f(q.x, q.z) - y0; };
    if (c === 0 && vitrin) dukkanCephe(y, W, k0, dukkan, d, delik, isler, tohum, yer, r);
    else {
      const ad = Math.max(1, Math.floor((W - 0.7) / (c === 0 ? 1.95 : c === 2 ? 3.4 : 2.5))), ar = W / ad;
      const ki = c === 0 ? (kapiX > 0 ? 0 : ad - 1) : -1;
      for (let i = 0; i < ad; i++) { const x = -W / 2 + ar * (i + 0.5);
        if (i === ki) { const gen = T.alt === 'kesme' ? 1.5 : 1.08; delik.push([x - gen / 2, 0, x + gen / 2, 2.3]); const yy = yer(x); isler.push(() => { kapi(y, x, gen, 2.3, R(T.kapi), T.alt === 'tahta' ? K.AHSAP : K.KESME, T.alt === 'tahta' ? aks : [0.82, 0.78, 0.72], d, tohum + 9, yy); if (d) kapiUstu(y, x, gen, 2.56, aks, r); }); }
        else if (yer(x) < 0.62 && (c === 0 || r() < 0.75)) { const w = 0.86, h = 1.12, yy = 0.98; if (d) delik.push([x - w / 2, yy, x + w / 2, yy + h]); const s = PS(d); if (T.alt === 'tas') { s.disK = K.KESME; s.dis = [0.8, 0.76, 0.7]; } isler.push(() => pencere(y, x, yy, w, h, s, altB, r)); }
      }
    }
    altB(); b.dikTahta = T.alt === 'tahta'; b.duvar(-W / 2, 0, W / 2, k0, delik); b.dikTahta = false; isler.forEach((f) => f());
    if (T.alt === 'tas' && ay && !(c === 0 && vitrin)) { hatB(); for (const [q, z] of [[0.82, 0.035], [2.24, 0.035]]) { let xx = -W / 2; for (const dl of [...delik].sort((p, s) => p[0] - s[0])) if (dl[1] < q + 0.12 && dl[3] > q) { b.kutu(xx, q, -0.02, dl[0] - 0.09, q + 0.12, z, 'z-'); xx = dl[2] + 0.09; } b.kutu(xx, q, -0.02, W / 2, q + 0.12, z, 'z-'); } }
    if (T.alt !== 'tahta' && ay) { b.boya(K.KESME, [0.86, 0.82, 0.76], 0.6); for (let i = 0; i < 8; i++) { const h = k0 / 8, L = i % 2 ? 0.44 : 0.26; b.kutu(W / 2 - L, i * h + 0.01, -0.02, W / 2 + 0.03, (i + 1) * h - 0.01, 0.03, 'z-y-y+'); b.kutu(-W / 2 - 0.03, i * h + 0.01, -0.02, -W / 2 + (0.7 - L), (i + 1) * h - 0.01, 0.03, 'z-y-y+'); } }
  }));
  // Kat kirişi
  hatB(); b.kutu(-hx - 0.09, k0 - 0.02, -hz - 0.09, hx + 0.09, k0 + 0.17, hz + 0.09, 'y-');
  // Cumba parçaları: [x0, x1] ön cephe çerçevesinde
  const cd = T.cumba === 'yok' ? 0 : vitrin ? 0.62 : 0.78, cp: [number, number][] = T.cumba === 'tam' ? [[-hx, hx]] : T.cumba === 'orta' ? [[-Math.min(1.9, hx * 0.5), Math.min(1.9, hx * 0.5)]] : T.cumba === 'yan' ? [[-hx, -hx + en * 0.48]] : T.cumba === 'cift' ? [[-hx + 0.3, -hx + 0.3 + en * 0.3], [hx - 0.3 - en * 0.3, hx - 0.3]] : [];
  const cerceve = (W: number, y0k: number, h: number, delik: number[][]) => { // hatıllı üst kat: dikme, yastık, çapraz
    if (!ay) return; hatB(); const z = 0.032, dk = [-W / 2 + 0.07, W / 2 - 0.07]; for (const d of delik) dk.push(d[0] - 0.14, d[2] + 0.14); dk.sort((p, q) => p - q);
    for (const x of dk) b.kutu(x - 0.065, y0k, -0.02, x + 0.065, y0k + h, z, 'z-y-y+'); b.kutu(-W / 2, y0k + h - 0.14, -0.02, W / 2, y0k + h, z + 0.012, 'z-');
    if (T.ust === 'hatil') { for (let i = 0; i < dk.length - 1; i++) { const a = dk[i] + 0.06, c = dk[i + 1] - 0.06, L = c - a; if (L < 0.3) continue; const pn = delik.some((d) => d[0] > a - 0.2 && d[2] < c + 0.2); b.kutu(a, y0k + 0.62, -0.02, c, y0k + 0.73, z, 'z-x-x+'); if (!pn && L > 0.5) { const t = i % 2 ? 1 : -1; b.kiris([t > 0 ? a : c, y0k + 0.75, 0.005], [t > 0 ? c : a, y0k + h - 0.16, 0.005], 0.11, 0.05); } } }
  };
  const pw = 0.92, ph = 1.42, ustCephe = (W: number, yk: number, c: number, x0 = -W / 2, x1 = W / 2, atla: [number, number][] = []) => {
    const G = x1 - x0, ad = Math.max(1, Math.floor((G - 0.3) / (c === 0 ? (T.panjur !== null ? 1.95 : 1.55) : c === 2 ? 3.4 : 2.3))), ar = G / ad, delik: number[][] = [], isler: (() => void)[] = [], d = ay === 0 ? 0 : c === 0 ? ay : Math.min(ay, 1);
    for (let i = 0; i < ad; i++) { const x = x0 + ar * (i + 0.5); if (atla.some((q) => x > q[0] - 0.5 && x < q[1] + 0.5) || (c && r() < 0.18)) continue; if (yk > 0 && G < 1.2) continue; const q = [x - pw / 2, yk + 0.78, x + pw / 2, yk + 0.78 + ph]; if (d) delik.push(q); const s = PS(d); if (c && ar < 2) s.panjur = null; isler.push(() => pencere(y, x, q[1], pw, ph, s, ustB, r)); }
    const dl = delik; ustB(); b.duvar(x0, yk, x1, yk + k1, dl); isler.forEach((f) => f());
    b.it().tasi((x0 + x1) / 2, 0, 0); cerceve(G, yk, k1, dl.map((q) => [q[0] - (x0 + x1) / 2, q[1], q[2] - (x0 + x1) / 2, q[3]])); b.cek();
  };
  for (let k = 1; k < kat; k++) {
    const yk = k0 + 0.15 + (k - 1) * k1 - (k > 1 ? 0.15 : 0);
    CEPHE.forEach(([a, u, W], c) => cephe(a, u, () => { if (c === 0 && T.cumba === 'tam') return; ustCephe(W, yk, c, undefined, undefined, c === 0 ? cp : []); if (k > 1) { hatB(); b.kutu(-W / 2, yk - 0.09, -0.02, W / 2, yk + 0.09, 0.06, 'z-'); } }));
    cephe(Math.PI, hz, () => { for (const [x0, x1] of cp) {
      const W = x1 - x0; b.it().tasi((x0 + x1) / 2, 0, cd); ustCephe(W, yk, 0); b.cek();
      for (const t of [-1, 1]) { b.it().tasi(t < 0 ? x0 : x1, 0, cd / 2).don((t * Math.PI) / 2); const s = PS(ay ? 1 : 0); s.panjur = null; const q = [-0.2, yk + 0.8, 0.2, yk + 0.8 + ph]; ustB(); b.duvar(-cd / 2, yk, cd / 2, yk + k1, ay ? [q] : []); if (ay) { pencere(y, 0, q[1], 0.4, ph, s, ustB, r); hatB(); b.kutu(cd / 2 - 0.12, yk, -0.02, cd / 2 + 0.02, yk + k1, 0.03, 'z-y-y+'); } b.cek(); }
      if (k === 1) { // Taban, kiriş uçları ve payandalar
        b.boya(K.TAHTA, carp(aks, 1.1), 0); b.dort([x0, yk - 0.02, 0], [x1, yk - 0.02, 0], [x1, yk - 0.02, cd], [x0, yk - 0.02, cd]); hatB(); b.kutu(x0 - 0.03, yk - 0.16, cd - 0.12, x1 + 0.03, yk + 0.06, cd + 0.05);
        const pn = Math.max(2, Math.round(W / 1.7) + 1); if (ay) for (let i = 0; i < pn; i++) { const x = x0 + 0.12 + ((W - 0.24) * i) / (pn - 1); b.kutu(x - 0.07, yk - 0.17, 0, x + 0.07, yk - 0.02, cd - 0.1); const v = vitrin ? 0.32 : 0.85; if (vitrin) continue; b.kiris([x, yk - 0.17 - v, 0.02], [x, yk - 0.14, cd - 0.16], 0.11, 0.13); }
        if (ay && !vitrin) { hatB(); b.kutu(x0, yk - 0.17 - 0.98, -0.01, x1, yk - 0.17 - 0.84, 0.06, 'z-'); }
      } else { hatB(); b.kutu(x0 - 0.02, yk - 0.09, cd - 0.05, x1 + 0.02, yk + 0.09, cd + 0.06); }
    } });
    if (T.balkon && k === 1 && ay && T.cumba !== 'tam') cephe(Math.PI, hz, () => balkon(y, T.cumba === 'yan' ? hx * 0.5 : 0, Math.min(3.4, en * (T.cumba === 'yan' ? 0.4 : 0.45)), vitrin ? 0.6 : 0.85, yk + 0.02, aks, ay, r));
  }
  // Çatı
  const ucKat = k0 + 0.15 + (kat - 1) * k1 - (kat > 2 ? 0.15 : 0), ex = hx + 0.55, zO = -hz - Math.max(0.62, cd + 0.34), zA = hz + 0.5, egim = T.cati === 'kirma' ? 0.46 : 0.58, zc = (zO + zA) / 2, ez = (zA - zO) / 2;
  const bx = (r() < 0.5 ? -1 : 1) * hx * 0.42, bz = hz * 0.3, tasB = T.baca !== 'soba', soba = T.baca !== 'tas';
  b.it().tasi(0, ucKat, 0); b.sacak = y0 + ucKat + 3;
  const C = cati(y, T.cati, ex, zO, zA, egim, n.kar * (0.85 + r() * 0.25), ay, r, aks, tasB ? [{ x: bx, z: bz }] : [], n.cesit + dukkan, onSira);
  if (tasB) baca(y, bx, bz, C.H(bx, bz) - 0.5, Math.max(C.H(bx, bz) + 0.75, C.T + 0.25), r); b.cek(); b.sacak = y0 + ucKat;
  // Kalkan duvarları
  if (T.cati !== 'kirma') for (const t of [-1, 1]) {
    const on = T.cati === 'on', W = on ? en : der, u = on ? hz + (t < 0 && T.cumba === 'tam' ? cd : 0) : hx; cephe(on ? (t < 0 ? Math.PI : 0) : (t * Math.PI) / 2, u, () => {
      const kay = on ? 0 : -t * zc, yar = on ? ex : ez, ek = !on && T.cumba === 'tam' ? cd : 0, sol = -W / 2 - (t < 0 ? ek : 0), sag = W / 2 + (t > 0 ? ek : 0), h = (x: number) => ucKat - 0.12 + Math.max(0, yar - Math.abs(x - kay)) * egim; const p: [number, number][] = [[sol, h(sol)], [kay, h(kay)], [sag, h(sag)]];
      b.boya(ustK, ustR, 0.4); b.dikTahta = true; for (let i = 0; i < 2; i++) b.dort([p[i][0], ucKat - 0.02, 0], [p[i + 1][0], ucKat - 0.02, 0], [p[i + 1][0], p[i + 1][1], 0], [p[i][0], p[i][1], 0]); b.dikTahta = false;
      hatB(); if (ay) b.kutu(sol, ucKat - 0.1, -0.02, sag, ucKat + 0.05, 0.045, 'z-'); if (C.T > 1.7) { const s = PS(Math.min(ay, 1)); s.panjur = null; pencere(y, kay, ucKat + 0.45, 0.6, 0.72, { ...s, ay: 0 }, ustB, r); }
    });
  }
  // Eğimli saçakta duvar üstü ile çatı arasındaki boşluk
  if (T.cati !== 'kirma') { b.boya(ustK, ustR, 0.4); const alt = ucKat - 0.03, serit = (W: number, pay: number) => b.duvar(-W / 2, alt, W / 2, ucKat - 0.1 + pay * egim);
    if (T.cati === 'on') for (const t of [-1, 1]) cephe((t * Math.PI) / 2, hx, () => serit(der, ex - hx)); else { cephe(0, hz, () => serit(en, zA - hz)); cephe(Math.PI, hz, () => { serit(en, -hz - zO);
      for (const [x0, x1] of cp) { const a = ucKat - 0.1 + (-hz - cd - zO) * egim, c = ucKat - 0.1 + (-hz - zO) * egim; b.dort([x0, alt, cd], [x1, alt, cd], [x1, a, cd], [x0, a, cd]); b.dort([x1, alt, cd], [x1, alt, 0], [x1, c, 0], [x1, a, cd]); b.dort([x0, alt, 0], [x0, alt, cd], [x0, a, cd], [x0, c, 0]); } }); } }
  // Soba borusu: yan duvardan çıkar, saçağı aşar
  if (soba) { const t = bx > 0 ? -1 : 1, zz = -hz * 0.35, X = t * (hx + 0.62 + 0.1), yy = k0 + 1.95, u = ucKat + 1.15; b.boya(K.METAL, [0.42, 0.42, 0.43], 0.4); const sg = ay > 1 ? 10 : 6; b.silindir([t * (hx - 0.05), yy, zz], [X, yy, zz], 0.075, 0.075, sg); b.silindir([X, yy - 0.1, zz], [X, u, zz], 0.075, 0.075, sg); if (ay) { b.silindir([X, u + 0.06, zz], [X, u + 0.2, zz], 0.17, 0.015, sg); b.silindir([X, u - 0.02, zz], [X, u + 0.07, zz], 0.02, 0.02, 4); b.kiris([t * hx, ucKat - 0.35, zz], [X, ucKat - 0.35, zz], 0.025); b.boya(K.KAR, [1, 1, 1]); b.silindir([X, u + 0.09, zz], [X, u + 0.23, zz], 0.16, 0.01, sg, 0); } const q = b.dunya(X, u + 0.1, zz); y.bacalar.push({ x: q.x, y: q.y, z: q.z }); }
  // Oluk borusu ve cephe dibinde odun
  if (ay > 1) {
    b.boya(K.METAL, [0.4, 0.41, 0.4], 0.3); const t = -Math.sign(bx) || 1; b.silindir([t * (hx - 0.1), -0.3, -hz - 0.1 - (T.cumba === 'tam' ? 0 : 0)], [t * (hx - 0.1), T.cumba === 'tam' ? k0 - 0.05 : ucKat - 0.1, -hz - 0.1], 0.05, 0.05, 7, 0);
    if (!sehir && r() < 0.6) { b.it().tasi(-t * (hx + 0.32), 0, hz * 0.25).don(Math.PI / 2); odunYigini(b, 2.2, 0.55, 1.15, r, 0.6); b.cek(); }
  }
  // Pencerelerden kara düşen sıcak ışık
  if (vitrin) lekeKoy(y, -hx + 0.2, -hz - 4.6, hx - 0.2, -hz + 0.6, [0.42, 0.22, 0.085]); else if (onSira && r() < 0.7) lekeKoy(y, -hx * 0.8, -hz - 3.2, hx * 0.8, -hz + 0.9, [0.16, 0.075, 0.025]);
  b.sifir(); b.uKay = b.vKay = 0; b.sacak = 1e3;
}
function kapiUstu(y: Yazici, x: number, w: number, h: number, renk: V3, r: Rng) {
  const b = y.b, e = w / 2 + 0.35; b.boya(K.AHSAP, renk, 0.5); for (const t of [-1, 1]) b.kiris([x + t * (e - 0.12), h - 0.35, 0.02], [x + t * (e - 0.12), h + 0.12, 0.55], 0.07); b.boya(K.KIREMIT, R(0xa85a42), 0.3); b.dort([x - e, h + 0.12, 0.72], [x + e, h + 0.12, 0.72], [x + e, h + 0.44, 0], [x - e, h + 0.44, 0], [0, 0.8, 2 * e, 0.8, 2 * e, 0, 0, 0]); b.boya(K.AHSAP, renk, 0); b.dort([x - e, h + 0.4, 0], [x + e, h + 0.4, 0], [x + e, h + 0.08, 0.72], [x - e, h + 0.08, 0.72]);
  b.boya(K.KAR, [1, 1, 1]); const kl = 0.12 + r() * 0.1; b.ag(8, 5, (i, j) => { const u = i / 8, v = j / 5; return [x - e - 0.03 + (2 * e + 0.06) * u, h + 0.1 + 0.34 * v + kl * Math.sqrt(Math.sin(Math.PI * kis(u, 0.01, 0.99))) * Math.min(1, Math.sqrt(v * 4)), 0.77 - 0.77 * v]; }, (_i, _j, p) => [p[0], p[2]]);
}
function balkon(y: Yazici, x: number, w: number, d: number, h: number, renk: V3, ay: number, r: Rng) {
  const b = y.b; b.boya(K.TAHTA, renk, 0.9); b.kutu(x - w / 2, h - 0.1, 0, x + w / 2, h, d); b.boya(K.AHSAP, renk, 0.7); b.kutu(x - w / 2, h + 0.88, d - 0.09, x + w / 2, h + 0.96, d); for (const t of [-1, 1]) { b.kutu(x + t * (w / 2 - 0.04) - 0.04, h, d - 0.09, x + t * (w / 2 - 0.04) + 0.04, h + 0.9, d - 0.01); b.kutu(x + t * (w / 2 - 0.03) - 0.03, h + 0.88, 0, x + t * (w / 2 - 0.03) + 0.03, h + 0.96, d - 0.09); b.kiris([x + t * (w / 2 - 0.15), h - 0.75, 0.02], [x + t * (w / 2 - 0.15), h - 0.1, d - 0.12], 0.09); if (ay) for (let i = 1; i < 5; i++) b.kutu(x + t * (w / 2 - 0.03) - 0.015, h, (d * i) / 5 - 0.02, x + t * (w / 2 - 0.03) + 0.015, h + 0.88, (d * i) / 5 + 0.02, 'y-y+'); }
  const nn = Math.round(w / (ay > 1 ? 0.14 : 0.24)); for (let i = 1; i < nn; i++) { const q = x - w / 2 + (w * i) / nn; b.kutu(q - 0.02, h, d - 0.065, q + 0.02, h + 0.88, d - 0.035, 'y-y+'); }
  b.boya(K.KAR, [1, 1, 1]); b.ag(10, 3, (i, j) => { const u = i / 10, v = j / 3; return [x - w / 2 + w * u, h + 0.955 + (0.05 + 0.03 * Math.sin(u * 17 + r())) * Math.sin(Math.PI * v) * Math.sqrt(Math.sin(Math.PI * kis(u, 0.02, 0.98))), d + 0.01 - v * 0.11]; }, (_i, _j, p) => [p[0], p[2]]);
}
export function odunYigini(b: Kurucu, en: number, der: number, yuk: number, r: Rng, kar: number) {
  const R0 = 0.085; for (let s = 0, yy = R0; yy < yuk; s++, yy += R0 * 1.72) for (let x = -en / 2 + R0 + (s % 2) * R0; x < en / 2 - R0 * 0.5; x += R0 * 2.02) { const q = R0 * (0.78 + r() * 0.3), k = 0.1 * (r() - 0.5), l = r(); b.boya(K.AHSAP, l < 0.5 ? [0.3, 0.19, 0.11] : [0.2, 0.13, 0.085], 0.3); b.silindir([x, yy, -der / 2 + k], [x, yy, der / 2 + k], q, q, 6, 0); b.boya(K.AHSAP, [0.62 + l * 0.2, 0.42 + l * 0.12, 0.24], 0); for (const t of [-1, 1]) { const i0 = b.v(x, yy, t * der / 2 + k, 0, 0, t, x * 3, yy * 3); for (let i = 0; i <= 6; i++) { const a = (i / 6) * Math.PI * 2; b.v(x + Math.cos(a) * q, yy + Math.sin(a) * q, t * der / 2 + k, 0, 0, t, x * 3 + Math.cos(a) * 0.08, yy * 3 + Math.sin(a) * 0.08); } for (let i = 0; i < 6; i++) if (t > 0) b.uc(i0, i0 + 1 + i, i0 + 2 + i); else b.uc(i0, i0 + 2 + i, i0 + 1 + i); } }
  b.boya(K.AHSAP, [0.2, 0.14, 0.09], 0.5); for (const t of [-1, 1]) b.kutu(t * (en / 2 + 0.03) - 0.04, -0.2, -0.05, t * (en / 2 + 0.03) + 0.04, yuk + 0.1, 0.05);
  b.boya(K.KAR, [1, 1, 1]); b.ag(12, 6, (i, j) => { const u = i / 12, v = j / 6, x = -en / 2 - 0.05 + (en + 0.1) * u; return [x, yuk - 0.03 + (0.1 + 0.16 * kar + 0.04 * Math.sin(x * 5)) * Math.sqrt(Math.sin(Math.PI * kis(u, 0.015, 0.985))) * Math.sqrt(Math.sin(Math.PI * kis(v, 0.03, 0.97))), der / 2 + 0.06 - v * (der + 0.12)]; }, (_i, _j, p) => [p[0], p[2]]);
}
function dukkanCephe(y: Yazici, W: number, k0: number, no: number, ay: number, delik: number[][], isler: (() => void)[], tohum: number, yer: (x: number) => number, r: Rng) {
  const b = y.b, boya = R(VITRIN_R[no % VITRIN_R.length]), sac = no % 3 !== 1, G = Math.min(W - 0.9, 7.2), kw = 1.0, kx = (no % 2 ? 1 : -1) * (G / 2 - kw / 2 - 0.12), vx0 = no % 2 ? -G / 2 + 0.12 : -G / 2 + kw + 0.26, vx1 = no % 2 ? G / 2 - kw - 0.26 : G / 2 - 0.12, ad = Math.max(1, Math.round((vx1 - vx0) / 1.7)), pw = (vx1 - vx0) / ad, Y0 = 0.52, Y1 = 2.42;
  if (ay) delik.push([-G / 2, 0, G / 2, 2.5]);
  const yy = yer(kx), z = ay ? -0.1 : 0.05;
  isler.push(() => {
    b.boya(K.TAHTA, boya, 0.4, 0.05); b.kutu(-G / 2, 2.42, z, G / 2, 2.5, 0.09, 'z-'); b.kutu(vx0, 0, z - 0.02, vx1, Y0, 0.0 + (ay ? 0 : 0.07), 'z-'); b.boya(K.AHSAP, carp(boya, 1.15), 0.7, 0.08); b.kutu(vx0 - 0.02, Y0 - 0.02, z, vx1 + 0.02, Y0 + 0.05, 0.08, 'z-');
    for (let i = 0; i <= ad; i++) { const x = vx0 + pw * i; b.kutu(x - 0.05, 0, z, x + 0.05, Y1, 0.05, 'z-y-y+'); } for (const x of [-G / 2 + 0.03, G / 2 - 0.03]) b.kutu(x - 0.1, 0, z - 0.05, x + 0.1, Y1, 0.09, 'z-y-y+');
    if (ay > 1) for (let i = 0; i < ad; i++) { b.kutu(vx0 + pw * i + 0.05, 1.98, z, vx0 + pw * (i + 1) - 0.05, 2.03, 0.0, 'z-x-x+'); b.kutu(vx0 + pw * i + 0.16, 0.1, -0.005, vx0 + pw * (i + 1) - 0.16, 0.4, 0.02, 'z-'); }
    for (let i = 0; i < ad; i++) camKoy(y, vx0 + pw * (i + 0.5), Y0 + 0.05, pw - 0.1, Y1 - Y0 - 0.05, z + 0.02, tohum + i * 0.0001, 1);
    // Camlı kapı
    b.boya(K.AHSAP, carp(boya, 1.1), 0.3, 0.05); const a = kx - kw / 2, c = kx + kw / 2, zk = ay ? -0.22 : 0.04; b.kutu(a, 0, zk, a + 0.11, 2.12, zk + 0.06, 'z-'); b.kutu(c - 0.11, 0, zk, c, 2.12, zk + 0.06, 'z-'); b.kutu(a + 0.11, 0, zk, c - 0.11, 0.62, zk + 0.05, 'z-'); b.kutu(a, 2.12, zk, c, 2.22, zk + 0.09, 'z-'); camKoy(y, kx, 0.62, kw - 0.22, 1.5, zk + 0.02, tohum, 1); camKoy(y, kx, 2.22, kw, 0.2, zk + 0.02, tohum, 1); b.levha('acik', kx, 1.62, 0.34, 0.13, zk + 0.035, 0.7);
    if (ay) { b.boya(K.KESME, [0.7, 0.68, 0.64], 0.2, 0.1); b.dort([a, 0, -0.22], [a, 0, 0], [a, 2.42, 0], [a, 2.42, -0.22]); b.dort([c, 0, 0], [c, 0, -0.22], [c, 2.42, -0.22], [c, 2.42, 0]); b.dort([a, 0, 0.02], [c, 0, 0.02], [c, 0, -0.22], [a, 0, -0.22]); }
    const adet = Math.max(1, Math.min(4, Math.ceil(-yy / 0.17))); b.boya(K.KESME, [0.8, 0.78, 0.75], 0.5); for (let i = 0; i < adet; i++) b.kutu(a - 0.1, -(i + 1) * 0.17 - (i === adet - 1 ? 0.6 : 0), -0.05, c + 0.1, -i * 0.17 - 0.012, 0.3 + i * 0.26, 'z-y-');
    // Tabela
    const tw = Math.min(G, 4.3), th = tw / 6; b.boya(K.AHSAP, carp(boya, 0.7), 1); b.kutu(-tw / 2 - 0.07, 2.52, 0, tw / 2 + 0.07, 2.52 + th + 0.1, 0.11, 'z-'); b.levha(tabelaAdi(no), 0, 2.57 + th / 2, tw, th, 0.115, 1.15);
    if (ay) for (let i = 0; i < 3; i++) { const x = (i - 1) * tw * 0.33; b.boya(K.METAL, [0.08, 0.08, 0.085], 0.6); const Y = 2.52 + th + 0.1; b.silindir([x, Y, 0.05], [x, Y + 0.12, 0.3], 0.012, 0.012, 5, 0); b.silindir([x, Y + 0.12, 0.3], [x, Y + 0.02, 0.36], 0.02, 0.075, 8, 0); b.boya(K.ISIK, [1, 0.62, 0.28], 0, 6); b.silindir([x, Y + 0.05, 0.342], [x, Y + 0.02, 0.36], 0.03, 0.03, 6, 2); }
    if (sac) { // Tente
      const k = y.kumas, rk = [R(0x8a2420), R(0x2f5a48), R(0x9a6a22), R(0x30506e)][no % 4], bej: V3 = [0.72, 0.64, 0.5], N = Math.round(G / 0.36); k.sifir().carpM(b.matris()); k.zemin = b.zemin; const y1 = 2.5, d = 1.05;
      for (let i = 0; i < N; i++) { const x0 = -G / 2 + (G * i) / N, x1 = -G / 2 + (G * (i + 1)) / N, c2 = i % 2 ? bej : rk; k.boya(K.BOYA, c2, 0.02, 0.18); k.dort([x0, y1 - 0.42, d], [x1, y1 - 0.42, d], [x1, y1, 0.08], [x0, y1, 0.08]); k.boya(K.BOYA, c2, 0.12, 0.18); k.dort([x0, y1 - 0.62, d + 0.01], [x1, y1 - 0.62, d + 0.01], [x1, y1 - 0.42, d], [x0, y1 - 0.42, d]); }
      b.boya(K.KAR, [1, 1, 1]); b.ag(12, 5, (i, j) => { const u = i / 12, v = j / 5; return [-G / 2 + 0.02 + (G - 0.04) * u, y1 - 0.42 + 0.42 * v - 0.02 + (0.09 + 0.05 * Math.sin(u * 9 + no)) * Math.sqrt(Math.sin(Math.PI * kis(u, 0.01, 0.99))) * Math.sqrt(Math.sin(Math.PI * kis(v * 0.9 + 0.04, 0, 1))), d - 0.02 - (d - 0.1) * v]; }, (_i, _j, p) => [p[0], p[2]]);
      b.boya(K.METAL, [0.15, 0.15, 0.16], 0.4); for (const t of [-1, 1]) b.kiris([t * (G / 2 - 0.02), y1 - 0.75, 0.03], [t * (G / 2 - 0.02), y1 - 0.43, d], 0.025);
    }
  }); void k0; void r;
}
