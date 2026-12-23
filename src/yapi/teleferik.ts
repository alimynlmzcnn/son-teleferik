import * as THREE from 'three/webgpu';
import * as TSL from 'three/tsl';
import type { Kare, Sistem } from '../contracts/sahne';
import { ara } from '../core/rng';
import { A, gokRengi } from '../render/atmosfer';
import { DIREKLER, kabloda } from '../sim/kabin';
import { izdusum } from '../track/parkur';
import { K } from './dokular';
import { haleKoy, type Yazici } from './ev';
import { DortKurucu, Kurucu, R } from './kurucu';
import { dokular, gece, haleMalzemesi, yapiMalzemesi } from './malzeme';
import { karYastik } from './nesneler';

const { attribute, cameraPosition, dot, float, max, mix, normalize, normalWorldGeometry, oneMinus, positionLocal, positionWorld, pow, reflect, vec3 } = TSL as any;
type V3 = [number, number, number];
/** İki kablo arası yanal açıklık; karşı yön soldadır */
const AYRIK = 3.6;
/** Kabin: genişlik x 2,0, boy z 2,4, yükseklik 2,3; tavan kablodan 1,9 m aşağıda */
const G = { en: 2.0, boy: 2.4, alt: -4.2, ust: -1.9, kose: 0.42 };

/** Yuvarlatılmış dikdörtgen çevresi: noktalar, normaller ve pencere aralıkları */
function cevre() {
  const p: { x: number; z: number; nx: number; nz: number; cam: number }[] = [], hx = G.en / 2, hz = G.boy / 2, k = G.kose;
  const duz = (ax: number, az: number, bx: number, bz: number, nx: number, nz: number, bol: [number, number][]) => { // bol: [t, bu noktadan sonraki pencere no]
    for (const [t, c] of bol) p.push({ x: ara(ax, bx, t), z: ara(az, bz, t), nx, nz, cam: c });
  };
  const yay = (cx: number, cz: number, a0: number) => { for (let i = 1; i < 6; i++) { const a = a0 + ((i / 6) * Math.PI) / 2; p.push({ x: cx + Math.cos(a) * k, z: cz + Math.sin(a) * k, nx: Math.cos(a), nz: Math.sin(a), cam: 0 }); } };
  const yanB: [number, number][] = [[0, 0], [0.02, 1], [0.24, 1], [0.47, 0], [0.53, 2], [0.76, 2], [0.98, 0], [1, 0]], onB = (n: number): [number, number][] => [[0, 0], [0.02, n], [0.35, n], [0.65, n], [0.98, 0], [1, 0]];
  duz(hx, -hz + k, hx, hz - k, 1, 0, yanB); yay(hx - k, hz - k, 0); duz(hx - k, hz, -hx + k, hz, 0, 1, onB(3)); yay(-hx + k, hz - k, Math.PI / 2);
  duz(-hx, hz - k, -hx, -hz + k, -1, 0, yanB.map(([t, c]) => [t, c ? c + 3 : 0])); yay(-hx + k, -hz + k, Math.PI); duz(-hx + k, -hz, hx - k, -hz, 0, -1, onB(6)); yay(hx - k, -hz + k, Math.PI * 1.5); p.push(p[0]); return p;
}
/** [y (alttan), içe kayma, renk no] düşey kesit */
const KESIT: [number, number, number][] = [[0, 0.3, 0], [0.03, 0.16, 0], [0.1, 0.06, 0], [0.22, 0.0, 0], [0.62, -0.012, 0], [0.63, -0.02, 2], [0.7, -0.02, 2], [0.71, -0.012, 0], [0.8, -0.01, 0], [0.81, -0.02, 1], [0.9, -0.02, 1], [0.91, 0, 1], [1.0, 0.004, 1], [1.8, 0.035, 1], [1.92, 0.045, 1], [1.93, 0.03, 0], [2.0, 0.035, 0], [2.01, 0.06, 1], [2.13, 0.12, 1], [2.22, 0.26, 1], [2.28, 0.5, 1], [2.3, 0.82, 1]];
const CAM_ROW = 12;
function kabuk(b: Kurucu, C: ReturnType<typeof cevre>, ic: number, renk: (r: number) => void, cam?: Kurucu) {
  const n = C.length - 1, P = (i: number, j: number): V3 => { const c = C[i], [y, g] = KESIT[j], o = g + ic, sx = Math.max(0.02, 1 - o), k = o > 0.3 ? 1 : 0; return k ? [c.x * sx, G.alt + y - ic * 0.6, c.z * Math.max(0.02, 1 - o / 1.2)] : [c.x - c.nx * o, G.alt + y + (j < 3 ? ic : j > 18 ? -ic : 0), c.z - c.nz * o]; };
  const N = (i: number, j: number): V3 => { const a = KESIT[Math.max(0, j - 1)], d = KESIT[Math.min(KESIT.length - 1, j + 1)], dy = d[0] - a[0], dg = d[1] - a[1], l = Math.hypot(dy, dg) || 1, c = C[i], s = ic ? -1 : 1; return [s * c.nx * dy / l, s * dg / l, s * c.nz * dy / l]; };
  let L = 0; const uz = C.map((c, i) => (i ? (L += Math.hypot(c.x - C[i - 1].x, c.z - C[i - 1].z)) : 0));
  for (let j = 0; j < KESIT.length - 1; j++) for (let i = 0; i < n; i++) {
    const camli = j === CAM_ROW && C[i].cam > 0, h = camli ? cam : b; if (!h) continue; if (camli) h.boya(K.BOYA, [1, 1, 1], 0); else renk(KESIT[j][2]);
    const k = camli ? 0.03 : 0, v = (a: number, d: number) => { const p = P(a, d), nn = N(a, d); return h.v(p[0] - C[a].nx * k, p[1], p[2] - C[a].nz * k, ...nn, uz[a], KESIT[d][0]); };
    const q = [v(i, j), v(i + 1, j), v(i + 1, j + 1), v(i, j + 1)]; // çevre +x'ten +z'ye: dışarıdan bakınca sağdan sola
    if (ic) { h.uc(q[0], q[1], q[2]); h.uc(q[0], q[2], q[3]); } else { h.uc(q[0], q[2], q[1]); h.uc(q[0], q[3], q[2]); }
  }
}

function kabinYap() {
  const C = cevre(), kr = R(0x9c1f18), krem: V3 = [0.78, 0.68, 0.5], b = new Kurucu(), cam = new Kurucu(), ic = new Kurucu();
  const renk = (r: number) => b.boya(r === 2 ? K.BOYA : K.BOYA, r === 0 ? kr : r === 1 ? krem : [0.8, 0.72, 0.5], 0);
  kabuk(b, C, 0, renk, cam); kabuk(ic, C, 0.045, (r) => ic.boya(K.BOYA, r === 0 ? [0.5, 0.36, 0.22] : [0.72, 0.64, 0.5], 0));
  // Pencere fitilleri
  const kn = [...new Set(C.map((c) => c.cam))].filter(Boolean), y0 = G.alt + 1.0, y1 = G.alt + 1.8; b.boya(K.BOYA, [0.55, 0.53, 0.5], 0);
  for (const no of kn) { const ix = C.map((c, i) => (i < C.length - 1 && c.cam === no ? i : -1)).filter((i) => i >= 0), a = ix[0], d = ix[ix.length - 1] + 1; for (const [y, g] of [[y0, 0.004], [y1, 0.035]]) for (let i = a; i < d; i++) b.kiris([C[i].x - C[i].nx * g, y, C[i].z - C[i].nz * g], [C[i + 1].x - C[i + 1].nx * g, y, C[i + 1].z - C[i + 1].nz * g], 0.045, 0.045); for (const i of [a, d]) b.kiris([C[i].x - C[i].nx * 0.004, y0 - 0.02, C[i].z - C[i].nz * 0.004], [C[i].x - C[i].nx * 0.035, y1 + 0.02, C[i].z - C[i].nz * 0.035], 0.045); }
  // Kapı (sol yan), tutamak, tampon, uç farları
  b.boya(K.BOYA, [0.05, 0.03, 0.03], 0); for (const z of [-0.41, 0.0, 0.41]) b.kutu(-1.018, G.alt + 0.14, z - 0.008, -0.98, G.alt + 0.98, z + 0.008); b.boya(K.BOYA, [0.7, 0.68, 0.64], 0); for (const z of [-0.07, 0.07]) b.kutu(-1.06, G.alt + 0.72, z - 0.012, -1.0, G.alt + 1.12, z + 0.012);
  b.boya(K.SIVA, [0.03, 0.03, 0.03], 0.3); for (const t of [-1, 1]) { b.kutu(-0.62, G.alt + 0.12, t * 1.2 - 0.04, 0.62, G.alt + 0.21, t * 1.2 + 0.04); b.boya(K.BOYA, [0.7, 0.66, 0.58], 0); b.silindir([0, G.alt + 0.42, t * 1.19], [0, G.alt + 0.42, t * 1.25], 0.1, 0.09, 14); b.boya(K.ISIK, [1, 0.72, 0.4], 0, 5); b.silindir([0, G.alt + 0.42, t * 1.24], [0, G.alt + 0.42, t * 1.256], 0.075, 0.07, 14); b.boya(K.SIVA, [0.03, 0.03, 0.03], 0.3); }
  b.boya(K.BOYA, [0.12, 0.12, 0.12], 0); b.kutu(-0.6, G.alt - 0.07, -0.85, -0.5, G.alt + 0.05, 0.85); b.kutu(0.5, G.alt - 0.07, -0.85, 0.6, G.alt + 0.05, 0.85);
  // Tavan karı, askı kaidesi, askı kolu
  karYastik(b, -0.78, 0.78, -0.98, 0.98, G.ust - 0.045, 0.13, 14, 14, 0.4, (u, v) => -0.1 * ((2 * u - 1) ** 4 + (2 * v - 1) ** 4));
  b.boya(K.BOYA, R(0x7c1a17), 0.4); b.kutu(-0.16, G.ust - 0.06, -0.62, 0.16, G.ust + 0.13, 0.62); b.silindir([0, G.ust + 0.1, -0.5], [0, G.ust + 0.42, -0.06], 0.04, 0.04, 8); b.silindir([0, G.ust + 0.1, 0.5], [0, G.ust + 0.42, 0.06], 0.04, 0.04, 8);
  const kol: V3[] = [[0, G.ust + 0.1, 0], [0.04, G.ust + 0.5, 0], [0.24, G.ust + 0.85, 0], [0.36, G.ust + 1.15, 0], [0.36, -0.28, 0], [0.3, -0.02, 0], [0.1, 0.16, 0]]; b.boya(K.BOYA, [0.5, 0.49, 0.47], 0.4); for (let i = 0; i < kol.length - 1; i++) b.kiris(kol[i], kol[i + 1], 0.13, 0.1);
  // Araba: kablonun üstünde dört makara
  b.boya(K.BOYA, R(0x7c1a17), 0.3); b.kutu(0.05, 0.05, -0.62, 0.11, 0.25, 0.62); b.kutu(-0.11, 0.05, -0.62, -0.05, 0.25, 0.62); b.kutu(-0.11, 0.24, -0.3, 0.14, 0.29, 0.3); b.boya(K.BOYA, [0.3, 0.3, 0.31], 0); for (const z of [-0.5, -0.17, 0.17, 0.5]) { b.silindir([-0.05, 0.13, z], [0.05, 0.13, z], 0.115, 0.115, 14); b.silindir([-0.14, 0.13, z], [0.14, 0.13, z], 0.028, 0.028, 8); }
  // İç: döşeme, sıralar, tutamak, tavan lambası
  const y = G.alt + 0.06; ic.boya(K.TAHTA, [0.4, 0.28, 0.18], 0); ic.kutu(-0.88, y - 0.02, -1.06, 0.88, y, 1.06); ic.boya(K.TAHTA, [0.6, 0.38, 0.2], 0); for (const t of [-1, 1]) { ic.kutu(-0.8, y + 0.42, t * 0.88 - 0.2, 0.8, y + 0.46, t * 0.88 + 0.2); ic.kutu(-0.8, y, t * 0.75 - 0.02, 0.8, y + 0.42, t * 0.75 + 0.02); } ic.boya(K.BOYA, [0.7, 0.68, 0.62], 0); ic.silindir([-0.55, y, 0], [-0.55, G.ust - 0.12, 0], 0.02, 0.02, 8, 0); for (const t of [-1, 1]) ic.silindir([t * 0.84, y + 0.98, -0.75], [t * 0.84, y + 0.98, 0.75], 0.018, 0.018, 7);
  ic.boya(K.ISIK, [1, 0.62, 0.3], 0, 7); ic.torna2(0, G.ust - 0.14, 0, 0.14, 0.05); ic.kutu(-0.12, G.ust - 0.145, -0.12, 0.12, G.ust - 0.13, 0.12);
  return { dis: b.bitir(), cam: cam.bitir(), ic: ic.bitir() };
}
function kabinCami() {
  const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide }), N: any = normalWorldGeometry, V: any = normalize(positionWorld.sub(cameraPosition)), c = dot(V, N).abs(), Ry: any = reflect(V, N);
  const F = pow(oneMinus(c), 4).mul(0.75).add(0.09); m.colorNode = mix(gokRengi(Ry, false).add(A.gunesRenk.mul(A.gunesDisk).mul(pow(max(dot(Ry, A.gunesYon), 0), 500)).mul(20)), vec3(1, 0.5, 0.2).mul(0.8), gece.mul(0.3)); m.opacityNode = F.add(gece.mul(0.08)).clamp(0, 1); return m;
}

/** Direk i'nin yanal (sol) birim vektörü ve yönü */
function direkYon(i: number) { const a = DIREKLER[Math.max(0, i - 1)], b = DIREKLER[Math.min(DIREKLER.length - 1, i + 1)], h = i === 0 ? 0 : Math.atan2(b.x - a.x, -(b.z - a.z)); return h; }
function karsi(i: number) { const d = DIREKLER[i], h = direkYon(i); return { x: d.x - Math.cos(h) * AYRIK, z: d.z - Math.sin(h) * AYRIK }; }

function direkCiz(b: Kurucu, i: number) {
  const d = DIREKLER[i], h = direkYon(i), iz = izdusum(d.x, d.z), sag = iz.u > 0 && iz.uzaklik < 14, ox = sag ? 1.95 : -AYRIK / 2, top = 0.95, taban = d.zemin - 6 - d.y, H = top - taban;
  b.sifir().tasi(d.x, d.y, d.z).don(-h); b.zemin = () => d.zemin; const g = (y: number) => ara(0.3, 0.34 + H * 0.024, (top - y) / H), kr = [0.36, 0.37, 0.37] as V3;
  b.boya(K.METAL, kr, 0.35); const P = (y: number, sx: number, sz: number): V3 => [ox + sx * g(y), y, sz * g(y)];
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.kiris(P(taban, sx, sz), P(top, sx, sz), 0.13);
  const n = Math.max(4, Math.round(H / 2.1)); for (let k = 0; k < n; k++) { const y0 = taban + (H * k) / n, y1 = taban + (H * (k + 1)) / n; for (const [a, c] of [[[-1, -1], [1, -1]], [[1, -1], [1, 1]], [[1, 1], [-1, 1]], [[-1, 1], [-1, -1]]] as const) { b.kiris(P(y0, a[0], a[1]), P(y1, c[0], c[1]), 0.055); b.kiris(P(y0, c[0], c[1]), P(y1, a[0], a[1]), 0.055); b.kiris(P(y1, a[0], a[1]), P(y1, c[0], c[1]), 0.06); } }
  b.boya(K.KESME, [0.75, 0.74, 0.72], 1); const zy = d.zemin - d.y; b.kutu(ox - 1.1, zy - 7, -1.1, ox + 1.1, zy + 0.25, 1.1, 'y-');
  // Merdiven
  b.boya(K.METAL, [0.3, 0.3, 0.3], 0.2); const mz = 1; for (const t of [-0.17, 0.17]) b.kiris([ox + t, zy + 2, g(zy + 2) * mz + 0.12], [ox + t, top, g(top) + 0.12], 0.035); for (let y = zy + 2; y < top; y += 0.42) b.kutu(ox - 0.17, y, g(y) + 0.11, ox + 0.17, y + 0.025, g(y) + 0.135);
  // Travers
  const x0 = Math.min(-AYRIK - 0.55, ox - 0.3), x1 = Math.max(0.35, ox + 0.3); b.boya(K.METAL, R(0x8c231c), 0.9); for (const z of [-0.24, 0.24]) { b.kutu(x0, 0.86, z - 0.05, x1, 0.98, z + 0.05); b.kutu(x0, 0.48, z - 0.04, x1, 0.56, z + 0.04); } const m = Math.round((x1 - x0) / 0.55); for (let k = 0; k < m; k++) for (const z of [-0.24, 0.24]) b.kiris([ara(x0, x1, k / m), k % 2 ? 0.52 : 0.92, z], [ara(x0, x1, (k + 1) / m), k % 2 ? 0.92 : 0.52, z], 0.045);
  karYastik(b, x0, x1, -0.3, 0.3, 0.98, 0.14, 12, 4, 0.7);
  // Makara takımları: kablonun altında, dış yandan askılı
  for (const cx of [0, -AYRIK]) { const s = -1; b.boya(K.METAL, R(0x8c231c), 0.2); b.kutu(cx + s * 0.32 - 0.05, -0.3, -0.12, cx + s * 0.32 + 0.05, 0.5, 0.12); b.kiris([cx + s * 0.3, -0.18, 0], [cx, -0.18, 0], 0.09); b.kutu(cx - 0.1, -0.24, -1.05, cx - 0.06, -0.1, 1.05); b.kutu(cx + 0.06, -0.24, -1.05, cx + 0.1, -0.1, 1.05); b.boya(K.METAL, [0.22, 0.22, 0.23], 0.1); for (let k = 0; k < 6; k++) { const z = -0.9 + k * 0.36; b.silindir([cx - 0.055, -0.19 - 0.012 * (k - 2.5) ** 2 * 0.6, z], [cx + 0.055, -0.19 - 0.012 * (k - 2.5) ** 2 * 0.6, z], 0.155, 0.155, 12); } }
  // Direk numarası levhası
  b.boya(K.BOYA, R(0xd9a21b), 0.4); b.kutu(ox - 0.3, zy + 3.6, g(zy + 3.6) + 0.05, ox + 0.3, zy + 4.1, g(zy + 3.6) + 0.08); b.sifir();
}

function kablolar(): THREE.BufferGeometry {
  const f: number[] = [], nr: number[] = [], ix: number[] = [], SEG = 22, KN = 5;
  const boru = (P: THREE.Vector3[]) => { const i0 = f.length / 3, t = new THREE.Vector3(), s = new THREE.Vector3(), u = new THREE.Vector3(); P.forEach((p, i) => { t.copy(P[Math.min(P.length - 1, i + 1)]).sub(P[Math.max(0, i - 1)]).normalize(); s.set(t.z, 0, -t.x).normalize(); u.crossVectors(t, s); for (let k = 0; k < KN; k++) { const a = (k / KN) * Math.PI * 2, c = Math.cos(a), q = Math.sin(a); f.push(p.x, p.y, p.z); nr.push(s.x * c + u.x * q, s.y * c + u.y * q, s.z * c + u.z * q); } if (i) for (let k = 0; k < KN; k++) { const A0 = i0 + (i - 1) * KN + k, B0 = i0 + (i - 1) * KN + ((k + 1) % KN); ix.push(A0, B0, B0 + KN, A0, B0 + KN, A0 + KN); } }); };
  const a: THREE.Vector3[] = [], c: THREE.Vector3[] = [], son = DIREKLER.length - 1, k0 = karsi(0), k1 = karsi(son), hs = direkYon(son);
  const d0 = DIREKLER[0], ds = DIREKLER[son]; a.push(new THREE.Vector3(d0.x, d0.y, 3.4 - 6)); c.push(new THREE.Vector3(k0.x, d0.y, 3.4 - 6));
  for (let i = 0; i < son; i++) { const p = DIREKLER[i], q = DIREKLER[i + 1], u = karsi(i), w = karsi(i + 1); for (let k = 0; k < SEG + (i === son - 1 ? 1 : 0); k++) { const t = k / SEG, o = kabloda(ara(p.s, q.s, Math.min(t, 0.99999))); a.push(new THREE.Vector3(o.x, o.y, o.z)); c.push(new THREE.Vector3(ara(u.x, w.x, t), o.y, ara(u.z, w.z, t))); } }
  const uz = new THREE.Vector3(Math.sin(hs), 0, -Math.cos(hs)).multiplyScalar(6); a.push(new THREE.Vector3(ds.x, ds.y, ds.z).add(uz)); c.push(new THREE.Vector3(k1.x, ds.y, k1.z).add(uz));
  boru(a); boru(c); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(f, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nr, 3)); g.setIndex(ix); g.computeBoundingSphere(); return g;
}

export async function teleferikKur(): Promise<Sistem & { kabin: THREE.Object3D; eceYeri: THREE.Object3D }> {
  dokular(); const grup = new THREE.Group(), kabin = new THREE.Group(), salla = new THREE.Group(), eceYeri = new THREE.Object3D(); grup.name = 'teleferik'; kabin.name = 'kabin'; kabin.add(salla); grup.add(kabin);
  const kat = yapiMalzemesi(), g = kabinYap(); const p: any = positionLocal, lam = p.sub(vec3(0, G.ust - 0.3, 0)), dus = float(1.3).div(dot(lam, lam).add(0.5));
  const icM = yapiMalzemesi({ kir: false, cift: true, icIsik: vec3(1, 0.4, 0.13).mul(dus).mul(gece.mul(1.5).add(0.03)).add(A.ufuk.mul(0.05)) });
  const disM = yapiMalzemesi(), m1 = new THREE.Mesh(g.dis, disM), m2 = new THREE.Mesh(g.ic, icM), m3 = new THREE.Mesh(g.cam, kabinCami()); m1.castShadow = m1.receiveShadow = true; m3.renderOrder = 5; salla.add(m1, m2, m3);
  const hy: Yazici = { b: new Kurucu(), cam: new DortKurucu(), hale: new DortKurucu(), kumas: new Kurucu(), bacalar: [] }; haleKoy(hy, 0, G.alt + 1.45, 0, 2.6, [0.4, 0.19, 0.06]); for (const t of [-1, 1]) haleKoy(hy, 0, G.alt + 0.42, t * 1.3, 0.45, [0.6, 0.36, 0.16]);
  const m4 = new THREE.Mesh(hy.hale.bitir(), haleMalzemesi()); m4.frustumCulled = false; m4.renderOrder = 6; salla.add(m4);
  eceYeri.position.set(0.5, G.alt + 0.06, 0.1); eceYeri.rotation.y = -Math.PI / 2; salla.add(eceYeri);
  // Direkler dörderli gruplar halinde
  for (let i = 1; i < DIREKLER.length - 1; i += 4) { const b = new Kurucu(); for (let j = i; j < Math.min(i + 4, DIREKLER.length - 1); j++) direkCiz(b, j); const m = new THREE.Mesh(b.bitir(), kat); m.castShadow = m.receiveShadow = true; m.matrixAutoUpdate = false; grup.add(m); }
  const km = new THREE.MeshStandardNodeMaterial({ roughness: 0.45 }), n: any = attribute('normal', 'vec3'), uzk = positionLocal.sub(cameraPosition).length(); km.colorNode = vec3(0.045, 0.047, 0.05); km.positionNode = positionLocal.add(n.mul(max(float(0.024), uzk.mul(0.00055)))); km.transparent = false;
  const kb = new THREE.Mesh(kablolar(), km); kb.frustumCulled = false; kb.matrixAutoUpdate = false; grup.add(kb);
  return { grup, kabin, eceYeri, guncelle(k: Kare) { gece.value = k.gece; kabin.position.set(k.kabin.x, k.kabin.y, k.kabin.z); kabin.rotation.y = -k.kabin.yon; salla.rotation.z = k.kabin.salinim; salla.rotation.x = k.kabin.direkGecis * 0.035 * Math.sin(k.zaman * 5); } };
}
