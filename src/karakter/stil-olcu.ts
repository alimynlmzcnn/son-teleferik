import * as THREE from 'three/webgpu';
import { yum } from './pozlar';

/**
 * Terzi ve boyacı ölçüsü: hazır modelin tepelerine desen koordinatı ekler.
 * Formüller modeli üreten betiklerin (tools/blender/karakter.py, kizak.py) aynısıdır; desen bu yüzden pişmiş dikişte ve tahtanın kenarında biter.
 */
const kis = THREE.MathUtils.clamp, ara = THREE.MathUtils.lerp;
type V3 = readonly [number, number, number];
/** [x, y, en, boy]: açılmış yüzeyin dokudaki yeri (piksel, yukarıdan aşağı) */
export type Alan = readonly [number, number, number, number];

// ---------------------------------------------------------------- mont
/** Gövde dokunun sol yarısı, sol ve sağ kol sağ yarısı. Dikey eksen kapitone boğum sayısıdır, 64 piksel bir boğum. */
export const MONT = { en: 2048, boy: 640, govde: [0, 0, 1024, 640] as Alan, solKol: [1024, 0, 512, 640] as Alan, sagKol: [1536, 0, 512, 640] as Alan, /** Dokunun üst kenarındaki boğum */ govdeUst: 9, kolUst: -2, bogum: 64 };
const OM: V3 = [0.176, 1.4, 0.008], K1 = 0.282, K2 = 0.25, KU = birim([0.55, -0.75, -0.36]), KW = birim([KU[0] - 0.3, KU[1] + 0.1, KU[2] - 0.62]), KO: V3 = [KU[0] + KW[0], KU[1] + KW[1], KU[2] + KW[2]];
/** Sağ kolun ölçüsü (sol kol aynadaki eşidir): omuz, dirsek, iki kemiğin yönü, dirsek açıortayı, çevre başlangıcı */
export const KOL = { omuz: OM, dirsek: [OM[0] + K1 * KU[0], OM[1] + K1 * KU[1], OM[2] + K1 * KU[2]] as V3, ust: KU, alt: KW, orta: birim(KO), cevre: birim([KU[1], -KU[0], 0]), ustBoy: K1, boy: K1 + K2 };
function birim(a: V3): V3 { const l = Math.hypot(...a); return [a[0] / l, a[1] / l, a[2] / l]; }
const nokta = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], fark = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];

const karma3 = (x: number, y: number, z: number, t: number) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 873357470) ^ Math.imul(t, 1274126177); h = Math.imul(h ^ (h >>> 13), 1274126177); h = Math.imul(h ^ (h >>> 15), 2246822519); return ((h ^ (h >>> 16)) & 0xffffff) / 0xffffff; };
const k5 = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);
/** Blender betiğindeki gürültünün aynısı (z tam sayı): dikiş dalgası ancak böyle tutar */
function gur(x: number, y: number, z: number, t: number) { const a = Math.floor(x), b = Math.floor(y), u = k5(x - a), v = k5(y - b); return (karma3(a, b, z, t) * (1 - u) * (1 - v) + karma3(a + 1, b, z, t) * u * (1 - v) + karma3(a, b + 1, z, t) * (1 - u) * v + karma3(a + 1, b + 1, z, t) * u * v) * 2 - 1; }
function hermit(xs: readonly number[], ys: readonly number[]) {
  const n = xs.length, h = xs.slice(1).map((x, i) => x - xs[i]), d = h.map((q, i) => (ys[i + 1] - ys[i]) / q), m = xs.map((_, i) => (i === 0 ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : (2 * d[i - 1] * d[i]) / (d[i - 1] + d[i])));
  return (x: number) => { let i = 0; while (i < n - 2 && x > xs[i + 1]) i++; const t = kis((x - xs[i]) / h[i], 0, 1), t2 = t * t, t3 = t2 * t; return (2 * t3 - 3 * t2 + 1) * ys[i] + (t3 - 2 * t2 + t) * h[i] * m[i] + (3 * t2 - 2 * t3) * ys[i + 1] + (t3 - t2) * h[i] * m[i + 1]; };
}
const YS = [0.84, 0.9, 1, 1.1, 1.2, 1.3, 1.37, 1.425, 1.465, 1.5, 1.6], EN = hermit(YS, [0.18, 0.19, 0.184, 0.18, 0.186, 0.19, 0.18, 0.158, 0.121, 0.09, 0.083]), DER = hermit(YS, [0.15, 0.156, 0.147, 0.143, 0.146, 0.146, 0.136, 0.116, 0.098, 0.088, 0.085]), MER = hermit(YS, [0.004, 0.004, 0.002, 0.004, 0.01, 0.014, 0.017, 0.017, 0.012, 0.004, -0.004]);
function govdeUzak(p: V3) { const x = p[0], z = p[2] - MER(p[1]), r = Math.hypot(x, z) + 1e-6, o = (Math.abs(x) / EN(p[1])) ** 2.35 + (Math.abs(z) / DER(p[1])) ** 2.35; return (r - r / Math.max(o ** (1 / 2.35), 1e-4)) * 0.93; }
const konik = (p: V3, a: V3, d: V3, L: number, ra: number, rb: number) => { const q = fark(p, a), t = kis(nokta(q, d) / L, 0, 1); return Math.hypot(q[0] - d[0] * L * t, q[1] - d[1] * L * t, q[2] - d[2] * L * t) - ra - (rb - ra) * t; };
/** p aynalanmış (x ≥ 0 sağ kol) noktadır */
function kolUzak(p: V3) { const a = konik(p, OM, KU, K1, 0.075, 0.062), b = konik(p, KOL.dirsek, KW, K2 - 0.006, 0.061, 0.047), h = kis(0.5 + (0.5 * (b - a)) / 0.025, 0, 1); return b * (1 - h) + a * h - 0.025 * h * (1 - h); }
function kolBoyu(p: V3) { const q = fark(p, KOL.dirsek), e = kis((nokta(q, KOL.orta) / 0.05) * 0.5 + 0.5, 0, 1); return nokta(fark(p, OM), KU) * (1 - e) + (nokta(q, KW) + K1) * e; }

/** Bir mont noktasının dikiş ölçüsü: gövdede ve kolda kaçıncı boğum, kol evine uzaklık (artı: kol tarafı) */
export function montNoktasi(x: number, y: number, z: number): [govde: number, kol: number, kolEvi: number] {
  const sag: V3 = [Math.abs(x), y, z], sol: V3 = [-Math.abs(x), y, z], aci = Math.atan2(x, -z), sk = kolBoyu(sag), r = fark(sag, OM), y1 = KOL.cevre, y2: V3 = [KU[1] * y1[2] - KU[2] * y1[1], KU[2] * y1[0] - KU[0] * y1[2], KU[0] * y1[1] - KU[1] * y1[0]];
  // Betikte sol kolun çevre açısı kendi ekseninden ölçülür: aynada işaret döner
  const ak = Math.atan2(nokta(r, y1) * (x < 0 ? -1 : 1), nokta(r, y2));
  return [y > 1.4955 ? (y - 1.4955) / 0.052 + 8 : (y - 0.915 + 0.006 * gur(aci * 1.8, y * 3, 0, 5)) / 0.074, (sk - 0.035 + 0.005 * gur(ak * 1.3, sk * 9, x < 0 ? 0 : 1, 6)) / 0.07, govdeUzak([x, y, z]) - Math.min(kolUzak(sag), kolUzak(sol))];
}
const oz = (g: THREE.BufferGeometry, ad: string) => g.getAttribute(ad) as THREE.BufferAttribute;
/** Mont tepelerine `_dikis` ve `_dikis2` ekler: üç ölçü 16 bit, var olan _mal arabelleğinin içinde (WebGPU en çok 8 arabellek bağlar, Deniz 7'sini kullanıyor) */
export function montOlc(g: THREE.BufferGeometry) {
  const P = oz(g, 'position'), a = oz(g, '_mal'), b = oz(g, '_mal2'), n = P.count, D = new Uint8Array(n * 16), yaz = (i: number, v: number) => { const q = Math.round(kis(v, 0, 1) * 65535); D[i] = q >> 8; D[i + 1] = q & 255; };
  for (let i = 0; i < n; i++) {
    for (let k = 0; k < 4; k++) { D[i * 16 + k] = Math.round(a.getComponent(i, k) * 255); D[i * 16 + 4 + k] = Math.round(b.getComponent(i, k) * 255); }
    if (D[i * 16 + 2] !== 0 || D[i * 16 + 5] < 200) continue;
    const [bg, bk, ev] = montNoktasi(P.getX(i), P.getY(i), P.getZ(i)); yaz(i * 16 + 8, (bg + 2) / 13); yaz(i * 16 + 10, (bk + 3) / 13); yaz(i * 16 + 12, ev / 0.4 + 0.5);
  }
  const t = new THREE.InterleavedBuffer(D, 16); for (const [k, ad] of ['_mal', '_mal2', '_dikis', '_dikis2'].entries()) g.setAttribute(ad, new THREE.InterleavedBufferAttribute(t, 4, k * 4, true));
}

// ---------------------------------------------------------------- kızak
/** Boyacının açılımı. sag, sol: kızak altları dıştan görünüş; arka: arka tahta arkadan; oturak: üstten, burun sağda. Aralık boşluğu mip taşmasını keser. */
export const BOYA = {
  en: 2048, boy: 512, sag: [8, 7, 2032, 90] as Alan, sol: [8, 111, 2032, 90] as Alan, arka: [8, 216, 832, 144] as Alan, oturak: [860, 216, 728, 289] as Alan, dikme: [1608, 216, 42, 136] as Alan, kiris: [8, 380, 410, 41] as Alan, cubuk: [8, 440, 424, 26] as Alan,
};
/** Tahtanın ölçüsü (m): genişliği tam, uçtan uca açılmış kızak altı şeridi */
export const ALT_EN = 0.076;
const EGRI: [number, number][] = [], EL: number[] = [0];
for (let i = 0; i < 30; i++) EGRI.push([ara(0.555, -0.36, i / 29), i ? 0 : 0.006]);
for (let i = 1; i < 40; i++) { const t = i / 39, f = (t * 158 * Math.PI) / 180, r = 0.15 * (1 - 0.06 * t); EGRI.push([-0.36 - r * Math.sin(f) * 1.35, 0.15 - 0.15 * Math.cos(f) * (1 - 0.1 * t)]); }
for (let i = 1; i < EGRI.length; i++) EL.push(EL[i - 1] + Math.hypot(EGRI[i][0] - EGRI[i - 1][0], EGRI[i][1] - EGRI[i - 1][1]));
const ALT_BOY = EL[EL.length - 1];
/** Şeridin o noktadaki genişliği: kuyrukta ve burunda incelir */
const altEn = (s: number) => 0.082 * (1 - 0.52 * yum(0.62, 0.95, s / ALT_BOY)) * (1 - 0.35 * yum(0.05, 0, s / ALT_BOY)) - 0.006;
const UZUN = [0]; { const N = 400; for (let i = 1; i <= N; i++) UZUN.push(UZUN[i - 1] + (ALT_EN / altEn(((i - 0.5) / N) * ALT_BOY)) * (ALT_BOY / N)); }
/** Yol uzunluğu -> desen uzunluğu: desen inceldiği yerde boyuna da küçülür, çiçek ezilmez */
export const desenBoyu = (s: number) => { const q = kis(s / ALT_BOY, 0, 1) * 400, i = Math.min(399, Math.floor(q)); return ara(UZUN[i], UZUN[i + 1], q - i); };
export const DESEN_BOY = UZUN[400];
/** Kızak altı kesiti (z, y) -> [yol uzunluğu, dıştan içe uzaklık] */
export function altNoktasi(z: number, y: number): [number, number] {
  let en = 9, s = 0, yan = 1;
  for (let i = 0; i < EGRI.length - 1; i++) { const [az, ay] = EGRI[i], dz = EGRI[i + 1][0] - az, dy = EGRI[i + 1][1] - ay, l2 = dz * dz + dy * dy, t = kis(((z - az) * dz + (y - ay) * dy) / l2, 0, 1), rz = z - az - t * dz, ry = y - ay - t * dy, u = Math.hypot(rz, ry); if (u < en) { en = u; s = EL[i] + t * Math.sqrt(l2); yan = dz * ry - dy * rz > 0 ? -1 : 1; } }
  return [s, en * yan];
}
/** Her tepenin bağlı olduğu kopuk parça: kızak ayrı tahtalardan oluşur, uv kesikleri aynı konumda buluşur */
function parcaNo(g: THREE.BufferGeometry): Int32Array {
  const P = oz(g, 'position'), n = P.count, yer = new Map<number, number>(), e = new Int32Array(n), q = (v: number) => Math.round(v * 1e5) + 65536, kok = (i: number) => { while (e[i] !== i) i = e[i] = e[e[i]]; return i; };
  for (let i = 0; i < n; i++) { const a = (q(P.getX(i)) * 131072 + q(P.getY(i))) * 131072 + q(P.getZ(i)), o = yer.get(a); if (o === undefined) yer.set(a, i); e[i] = o ?? i; }
  const I = g.index!; for (let i = 0; i < I.count; i += 3) { const a = kok(I.getX(i)); for (let k = 1; k < 3; k++) { const b = kok(I.getX(i + k)); if (b !== a) e[b] = a; } }
  for (let i = 0; i < n; i++) e[i] = kok(i); return e;
}
/** Ahşap tepelere `_boyaA` (doku yeri, damar boyunca ve enine yer) ve `_boyaB` (dışa doğru yer, parça sabitleri, yarım en, fazladan aşınma) ekler. Sabitler tek sayıda: WebGPU parça aşamasına en çok 16 değişken geçirir. */
export function kizakOlc(g: THREE.BufferGeometry) {
  const P = oz(g, 'position'), a = oz(g, '_mal'), n = P.count, no = parcaNo(g), D = new Float32Array(n * 8), kutu = new Map<number, THREE.Box3>(), v = new THREE.Vector3(), m = new THREE.Vector3(), b = new THREE.Vector3();
  for (let i = 0; i < n; i++) { let k = kutu.get(no[i]); if (!k) kutu.set(no[i], (k = new THREE.Box3())); k.expandByPoint(v.fromBufferAttribute(P, i)); }
  const koy = (i: number, al: Alan, ux: number, uy: number, l: V3, h: V3, tohum: number, duz: number, as: number) => D.set([(al[0] + kis(ux, 0, 1) * al[2]) / BOYA.en, (al[1] + kis(uy, 0, 1) * al[3]) / BOYA.boy, l[0], l[1], l[2], (Math.round(tohum * 7) * 2 + duz) * 64 + Math.round(h[2] * 2000) + h[0], h[1], as], i * 8);
  for (let i = 0; i < n; i++) {
    if (Math.round(a.getZ(i) * 255) !== 5) continue;
    v.fromBufferAttribute(P, i); const k = kutu.get(no[i])!; k.getCenter(m); k.getSize(b); const s = m.x < 0 ? -1 : 1, { x, y, z } = v, tohum = ((Math.abs(m.x * 71.3 + m.y * 37.7 + m.z * 53.1) * 7.13) % 1);
    if (b.z > 1) { // kızak altı
      const [t, u] = altNoktasi(z, y), en = altEn(t), d = (u - 0.006) / en, ux = desenBoyu(t) / DESEN_BOY; koy(i, s > 0 ? BOYA.sag : BOYA.sol, s > 0 ? ux : 1 - ux, 1 - d, [t - ALT_BOY / 2, (d - 0.5) * en, s * x - 0.19], [ALT_BOY / 2, en / 2, 0.0125], tohum, 1, yum(0.03, 0.008, u) * 0.5 + yum(0.06, 0, t) * 0.4);
    } else if (Math.round(a.getX(i) * 255) === 204) koy(i, BOYA.arka, x / 0.416 + 0.5, 0.5 - (y - 0.2375) / 0.072, [x, y - 0.2375, z - 0.541], [0.208, 0.036, 0.0095], tohum, 1, -0.36);
    else if (b.z > 0.8) koy(i, BOYA.oturak, 0.5 - (z - 0.065) / 0.91, 0.5 + x / 0.361, [z - m.z, x - m.x, y - m.y], [0.455, 0.0335, 0.0085], tohum, 1, yum(-0.2, -0.36, z) * 0.25);
    else if (Math.abs(m.z + 0.478) < 0.03) koy(i, BOYA.cubuk, x / 0.424 + 0.5, 0.5 - (y - 0.258) / 0.026, [x, y - 0.258, 0], [0.212, 0.03, 0.03], tohum, 0, yum(0.045, 0.02, Math.abs(Math.abs(x) - 0.122)) * 0.35);
    else if (b.y > 0.1) koy(i, BOYA.dikme, 0.5 - (s * (z - m.z)) / 0.042, 0.5 - (y - 0.142) / 0.136, [y - 0.142, z - m.z, s * x - 0.19], [0.068, 0.021, 0.0145], tohum, 0, -0.22);
    else koy(i, BOYA.kiris, x / 0.41 + 0.5, 0.5 + (z - m.z) / 0.041, [x, z - m.z, y - 0.215], [0.205, 0.0205, 0.0125], tohum, 0, 0);
  }
  const t = new THREE.InterleavedBuffer(D, 8); for (const [k, ad] of ['_boyaA', '_boyaB'].entries()) g.setAttribute(ad, new THREE.InterleavedBufferAttribute(t, 4, k * 4));
}
