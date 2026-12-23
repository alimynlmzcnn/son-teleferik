import * as THREE from 'three/webgpu';
import { ara, kar01, karma, kis, rng } from '../core/rng';
import { dosemeFbm, dosemeGurultu, normalDoku, ortakGurultu } from '../render/dokular';
import { donY, karPirilti, ornekA, ornekB, solma, taramaMaskesi, uKam } from './malzeme';
import { t as T } from './tsl';

const { attribute, cameraViewMatrix, float, floor, fract, max, min, mix, normalize, oneMinus, positionWorld, pow, saturate, smoothstep, step, texture, varying, vec2, vec3, vec4 } = T;
export const KAYA_CESIT = 8;

const g3 = (x: number, y: number, z: number, t: number) => {
  const zi = Math.floor(z), fz = z - zi, w = fz * fz * (3 - 2 * fz), xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  const d = (k: number) => { const q = t + k * 131, a = karma(xi, yi, q), b = karma(xi + 1, yi, q), c = karma(xi, yi + 1, q), e = karma(xi + 1, yi + 1, q); return a + (b - a) * u + (c - a) * v + (a - b - c + e) * u * v; };
  return ara(d(zi), d(zi + 1), w) * 2 - 1;
};
type V3 = [number, number, number];
/** Kaya biçimi: büyük kırık düzlemleri + katman basamakları + keskin sırtlı çatlak + aşınma */
function bicim(c: number) {
  const r = rng(4000 + c * 97), duz: [number, number, number, number][] = [], n = 11 + Math.floor(r() * 7);
  for (let i = 0; i < n; i++) { const y = r() * 1.7 - 0.75, a = i * 2.399 + r() * 0.8, q = Math.sqrt(Math.max(0, 1 - Math.min(1, y * y))), l = Math.hypot(q, y); duz.push([(Math.cos(a) * q) / l, y / l, (Math.sin(a) * q) / l, 0.58 + 0.34 * r()]); }
  const ol: V3 = [0.95 + 0.35 * r(), 0.62 + 0.42 * r(), 0.8 + 0.35 * r()], ka = r() * 3, ke: V3 = [Math.sin(ka) * 0.35, 0.93, Math.cos(ka) * 0.35], kf = 3.2 + 2 * r(), t = c * 53;
  return (x: number, y: number, z: number): [number, number, number, number] => {
    let R = 1.12; const eg = 0.05 * g3(x * 2.3 + 9, y * 2.3, z * 2.3, t + 7);
    for (const [a, b, d, o] of duz) { const k = x * a + y * b + z * d; if (k > 0.05) { const q = (o + eg) / k, h = kis(0.5 + (R - q) / 0.035, 0, 1); R = ara(R, q, h) - 0.00875 * h * (1 - h); } }
    let px = x * R, py = y * R, pz = z * R;
    // Katman basamakları: sert kenarlı raflar
    const kt = (px * ke[0] + py * ke[1] + pz * ke[2]) * kf + 0.5 * g3(px * 1.7, py * 1.7, pz * 1.7, t + 1), kb = kt - Math.floor(kt);
    let e = -0.075 * (1 - kar01(0, 0.12, kb)) * kar01(-0.3, 0.4, g3(px * 1.3, py * 1.3, pz * 1.3, t + 2));
    const s1 = 1 - Math.abs(g3(px * 2.1, py * 2.1, pz * 2.1, t + 3)), s2 = 1 - Math.abs(g3(px * 5.2, py * 5.2, pz * 5.2, t + 4));
    const cat = Math.pow(s1, 16) * 0.1 + Math.pow(s2, 12) * 0.03; e -= cat;
    e += 0.022 * g3(px * 3.1, py * 3.1, pz * 3.1, t + 5) + 0.012 * g3(px * 8, py * 8, pz * 8, t + 6) + 0.007 * g3(px * 19, py * 19, pz * 19, t + 8);
    R += e; px = x * R * ol[0]; py = y * R * ol[1]; pz = z * R * ol[2];
    return [px, py + 0.32, pz, kis(cat * 8 + (e < -0.04 ? 0.3 : 0), 0, 1)];
  };
}
let _b: ReturnType<typeof bicim>[] | null = null;
const bicimler = () => (_b ??= Array.from({ length: KAYA_CESIT }, (_, c) => bicim(c)));
/** Bir çeşidin gölge/çarpışma dışı ölçüleri için: verilen yöndeki yüzey noktası */
function geometri(ayr: number) {
  const ico = new THREE.IcosahedronGeometry(1, ayr), P = ico.getAttribute('position'), harita = new Map<string, number>(), yon: V3[] = [], idx: number[] = [];
  for (let i = 0; i < P.count; i++) { const v: V3 = [P.getX(i), P.getY(i), P.getZ(i)], k = v.map((q) => Math.round(q * 1e4)).join(); let j = harita.get(k); if (j === undefined) { j = yon.length; yon.push(v); harita.set(k, j); } idx.push(j); }
  ico.dispose();
  const N = yon.length, EN = 256, SAT = Math.ceil(N / EN), p = new Float32Array(EN * SAT * KAYA_CESIT * 4), nn = new Float32Array(p.length), eps = 0.6 / (ayr + 1);
  bicimler().forEach((f, c) => yon.forEach((v, i) => {
    const o = (c * SAT * EN + i) * 4, [x, y, z, q] = f(...v);
    const a: V3 = Math.abs(v[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0], tx = a[1] * v[2] - a[2] * v[1], ty = a[2] * v[0] - a[0] * v[2], tz = a[0] * v[1] - a[1] * v[0], l = Math.hypot(tx, ty, tz), t: V3 = [tx / l, ty / l, tz / l], b: V3 = [v[1] * t[2] - v[2] * t[1], v[2] * t[0] - v[0] * t[2], v[0] * t[1] - v[1] * t[0]];
    const g = (w: V3) => { const m = [v[0] + w[0] * eps, v[1] + w[1] * eps, v[2] + w[2] * eps], h = Math.hypot(...m); return f(m[0] / h, m[1] / h, m[2] / h); }, A = g(t), B = g(b);
    const ux = A[0] - x, uy = A[1] - y, uz = A[2] - z, wx = B[0] - x, wy = B[1] - y, wz = B[2] - z; let nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx; const m = Math.hypot(nx, ny, nz) * (nx * v[0] + ny * v[1] + nz * v[2] < 0 ? -1 : 1); nx /= m; ny /= m; nz /= m;
    // w: geniş ölçekli yukarı bakış; kar bütün rafta toplanır, küçük pürüzü izlemez
    const gg = (w: V3) => { const m = [v[0] + w[0] * 0.16, v[1] + w[1] * 0.16, v[2] + w[2] * 0.16], h = Math.hypot(...m); return f(m[0] / h, m[1] / h, m[2] / h); }, A2 = gg(t), B2 = gg(b), A3 = gg([-t[0], -t[1], -t[2]]), B3 = gg([-b[0], -b[1], -b[2]]);
    const gx = A2[0] - A3[0], gy = A2[1] - A3[1], gz = A2[2] - A3[2], hx = B2[0] - B3[0], hy = B2[1] - B3[1], hz = B2[2] - B3[2], my = gz * hx - gx * hz, ml = Math.hypot(gy * hz - gz * hy, my, gx * hy - gy * hx) || 1, genis = (my / ml) * ((gy * hz - gz * hy) * v[0] + my * v[1] + (gx * hy - gy * hx) * v[2] < 0 ? -1 : 1);
    p.set([x, y, z, genis], o); nn.set([nx, ny, nz, kis(0.45 + 0.55 * kar01(-0.1, 0.55, y) - q * 0.35, 0, 1)], o);
  }));
  const dk = (d: Float32Array) => { const x = new THREE.DataTexture(d, EN, SAT * KAYA_CESIT, THREE.RGBAFormat, THREE.FloatType); x.minFilter = x.magFilter = THREE.NearestFilter; x.generateMipmaps = false; x.needsUpdate = true; return x; };
  const g = new THREE.BufferGeometry(); g.setIndex(idx); const no = new Float32Array(N * 3); for (let i = 0; i < N; i++) no[i * 3] = i; // x = köşe sırası
  g.setAttribute('position', new THREE.BufferAttribute(no, 3));
  return { g, konum: dk(p), normal: dk(nn), EN, SAT, bayt: p.byteLength * 2, ucgen: idx.length / 3 };
}
export type KayaGeo = ReturnType<typeof geometri>;
export const kayaGeometrileri = () => [geometri(28), geometri(15), geometri(3)] as const;

let _t: THREE.DataTexture | null = null;
/** RG normal, B yükseklik, A renk değişimi */
const kayaDoku = () => (_t ??= normalDoku(512, (u, v) => {
  const s = 1 - Math.abs(dosemeFbm(u * 5, v * 5, 5, 4, 51) * 2 - 1), k = 1 - Math.abs(dosemeGurultu(u * 11 + 0.0, v * 11, 11, 57) * 2 - 1);
  return kis(0.75 - 0.5 * Math.pow(s, 7) - 0.22 * Math.pow(k, 10) + 0.34 * (dosemeFbm(u * 16, v * 16, 16, 5, 52) - 0.5) + 0.2 * (dosemeFbm(u * 3, v * 3, 3, 2, 53) - 0.5), 0, 1);
}, 9, (u, v) => dosemeFbm(u * 4, v * 4, 4, 5, 54)));

export function kayaMalzemesi(k: KayaGeo, ic: any, dis: any, golge = false): THREE.Material {
  const sira = attribute('position', 'vec3').x, cesit = floor(ornekB.w), en = T.int(k.EN), si = T.int(sira.add(0.5)), xy = T.ivec2(si.mod(en), si.div(en).add(T.int(cesit).mul(k.SAT)));
  const P = T.textureLoad(k.konum, xy), N = T.textureLoad(k.normal, xy), olcek = ornekA.w, kar = ornekB.z;
  const uzak = ornekA.xz.sub(uKam.xz).length(), s = solma(uzak, ic, dis), gor = golge ? float(1) : step(0.001, min(s.a, s.b));
  // Kar üstte gerçekten yığılır: yukarı bakan yüzey kar miktarı kadar kabarır
  const ust = smoothstep(0.6, 0.85, P.w).mul(kar), kab = ust.mul(0.1).mul(mix(1, 0.6, saturate(olcek.div(4)))), yerel = P.xyz.mul(olcek).add(vec3(0, kab.mul(olcek.sqrt()), 0));
  const poz = donY(yerel, ornekB.x, ornekB.y).mul(gor).add(ornekA.xyz);
  if (golge) { const m = new THREE.MeshBasicNodeMaterial(); (m as any).positionNode = poz; return m; }
  const m = new THREE.MeshStandardNodeMaterial(), M = m as any; M.positionNode = poz;
  const vP = varying(P.xyz.mul(olcek).add(cesit.mul(3.7)), 'rP'), n0 = normalize(varying(N.xyz, 'rN')), cs = varying(ornekB.xy, 'rC'), vK = varying(kar, 'rK'), genis = varying(P.w, 'rY'), ao = varying(N.w, 'rA');
  const w0 = pow(n0.abs(), vec3(6)), w = w0.div(w0.x.add(w0.y).add(w0.z)), tx = kayaDoku();
  const ornek = (f: number) => { const a = texture(tx, vP.zy.mul(f)), b = texture(tx, vP.xz.mul(f)), c = texture(tx, vP.xy.mul(f)); return { d: a.mul(w.x).add(b.mul(w.y)).add(c.mul(w.z)), n: vec3(0, a.y.mul(2).sub(1), a.x.mul(2).sub(1)).mul(w.x).add(vec3(b.x.mul(2).sub(1), 0, b.y.mul(2).sub(1)).mul(w.y)).add(vec3(c.x.mul(2).sub(1), c.y.mul(2).sub(1), 0).mul(w.z)) }; };
  const b1 = ornek(0.42), b2 = ornek(1.9), nTas = normalize(n0.add(b1.n.mul(0.62)).add(b2.n.mul(0.42)));
  const g1 = texture(ortakGurultu(), positionWorld.xz.mul(0.23)), h = b1.d.z.mul(0.65).add(b2.d.z.mul(0.35));
  // Kar: yukarı bakan yüzey + yarık ve dokunun çukurları; eşik kar ile iner
  const cukur = saturate(oneMinus(h).mul(1.25).sub(0.42));
  const yuz = genis.mul(0.68).add(nTas.y.mul(0.32)).add(g1.g.sub(0.5).mul(0.3)).add(cukur.mul(0.2)), esik = mix(1.0, 0.5, vK);
  const karK = smoothstep(esik, esik.add(0.09), yuz).mul(smoothstep(-0.05, 0.25, n0.y)).max(smoothstep(0.35, 0.6, cukur).mul(smoothstep(0.05, 0.4, genis)).mul(vK).mul(0.9));
  const toz = smoothstep(0.1, 0.8, nTas.y).mul(b2.d.z).mul(0.16).mul(vK);
  // Dipte rüzgârın yığdığı kar
  const dip = oneMinus(smoothstep(0.1, 0.17, varying(P.y, 'rH').sub(g1.g.sub(0.5).mul(0.7)).add(h.mul(0.12)).sub(0.1))).mul(smoothstep(0.1, 0.5, vK));
  const nK = normalize(n0.add(vec3(g1.b.sub(0.5), 0.55, g1.r.sub(0.5)).mul(0.5))), n = normalize(mix(mix(nTas, nK, karK), vec3(n0.x.mul(0.5), float(0.9), n0.z.mul(0.5)), dip));
  M.normalNode = normalize(cameraViewMatrix.mul(vec4(donY(n, cs.x, cs.y), 0)).xyz);
  const v = b1.d.w, tas = mix(vec3(0.075, 0.072, 0.075), vec3(0.2, 0.185, 0.168), smoothstep(0.3, 0.72, v.mul(0.6).add(h.mul(0.5)))).mul(mix(0.45, 1.12, smoothstep(0.25, 0.8, h)));
  const pas = mix(tas, tas.mul(vec3(1.35, 0.98, 0.68)), smoothstep(0.56, 0.7, g1.r).mul(0.7)), liken = smoothstep(0.62, 0.7, b2.d.w.mul(0.5).add(b1.d.w.mul(0.5))).mul(smoothstep(-0.1, 0.5, n0.y));
  const kaya = mix(pas, vec3(0.17, 0.18, 0.125), liken.mul(0.55));
  M.colorNode = mix(kaya, vec3(0.83, 0.86, 0.9), saturate(karK.add(toz).add(dip)));
  M.roughnessNode = mix(mix(0.72, 0.92, h), 0.86, karK); M.metalnessNode = float(0); M.aoNode = mix(ao.mul(mix(0.55, 1, smoothstep(0.2, 0.6, h))), ao.mul(0.4).add(0.6), karK);
  const kirp = karPirilti(positionWorld, null).mul(karK); M.emissiveNode = T.vec3(0).add(kirp.mul(0.12));
  M.maskNode = taramaMaskesi(varying(s.a, 'rSa'), varying(s.b, 'rSb'));
  return m;
}
void [fract, vec2, max];
