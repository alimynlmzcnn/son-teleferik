import * as THREE from 'three/webgpu';
import {
  attribute, cameraPosition, clamp, cross, dFdx, dFdy, dot, float, Fn, If, inverseSqrt, max, mix, normalize, normalMap, normalView, normalWorldGeometry,
  oneMinus, positionGeometry, positionLocal, normalLocal, positionView, positionViewDirection, positionWorld, pow, reflect, sin, smoothstep, texture, uniform, uv, varying, vec2, vec3, vec4,
} from 'three/tsl';
import { A, gokRengi } from '../render/atmosfer';
import { dosemeFbm, dosemeGurultu, ortakGurultu } from '../render/dokular';

/** Karakter malzemelerinin kare başına değişen girdileri */
export interface MalzemeAyar { kar: ReturnType<typeof uniform<'float', number>>; hiz: ReturnType<typeof uniform<'float', number>>; faz: ReturnType<typeof uniform<'float', number>>; yansi: ReturnType<typeof uniform<'float', number>> }
export const malzemeAyar = (): MalzemeAyar => ({ kar: uniform(0), hiz: uniform(0), faz: uniform(0), yansi: uniform(1) });

const B = 256, KAT = 6;
/** Katmanlı ince doku: 0 naylon, 1 örgü, 2 deri, 3 bez/yün, 4 ten, 5 ahşap. RG normal, B yükseklik */
let _dizi: THREE.DataArrayTexture | null = null;
function inceDokular(): THREE.DataArrayTexture {
  if (_dizi) return _dizi;
  const tau = Math.PI * 2, f: ((u: number, v: number) => number)[] = [
    (u, v) => { const a = Math.sin(u * 32 * tau), b = Math.sin(v * 32 * tau), r = Math.max(Math.pow(Math.abs(Math.cos(u * 4 * Math.PI)), 60), Math.pow(Math.abs(Math.cos(v * 4 * Math.PI)), 60)); return 0.5 + 0.16 * (a * a - b * b) * Math.sign(a * b) + 0.3 * r + 0.25 * (dosemeFbm(u * 6, v * 6, 6, 3, 5) - 0.5); },
    (u, v) => { const n = 6, x = (u * n) % 1, y = v * n * 1.0, k = Math.abs(x - 0.5) * 2, yy = (((y + k * 0.55) % 1) + 1) % 1, l = Math.pow(Math.sin(yy * Math.PI), 0.6) * Math.pow(Math.max(0, Math.sin(k * Math.PI)), 0.7); return 0.15 + 0.7 * l + 0.14 * Math.sin((u * n * 5 + v * n * 3) * tau) * l + 0.12 * (dosemeGurultu(u * 64, v * 64, 64, 8) - 0.5); },
    (u, v) => { const c = Math.abs(dosemeFbm(u * 14, v * 14, 14, 3, 11) - 0.5) * 2, d = Math.abs(dosemeGurultu(u * 34, v * 34, 34, 12) - 0.5) * 2; return 0.25 + 0.55 * Math.pow(Math.min(c * 2.2, 1), 0.6) + 0.2 * Math.pow(d, 0.6); },
    (u, v) => { const n = 24, x = u * n, y = v * n, i = Math.floor(x) + Math.floor(y), a = Math.abs(Math.sin(x * Math.PI)), b = Math.abs(Math.sin(y * Math.PI)); return 0.15 + 0.65 * (i % 2 ? a * (0.55 + 0.45 * b) : b * (0.55 + 0.45 * a)) + 0.25 * (dosemeGurultu(u * 48, v * 12, 48, 13) * 0.5 + dosemeFbm(u * 8, v * 8, 8, 3, 14) - 0.75); },
    (u, v) => 0.5 + 0.3 * (dosemeFbm(u * 40, v * 40, 40, 2, 15) - 0.5) + 0.2 * (dosemeFbm(u * 9, v * 9, 9, 3, 16) - 0.5),
    (u, v) => 0.5 + 0.35 * (dosemeFbm(u * 48, v * 3, 48, 3, 17) - 0.5) - 0.25 * Math.pow(Math.max(0, 1 - Math.abs(dosemeGurultu(u * 40, v * 2, 40, 18) - 0.5) * 9), 2),
  ], G = [3.2, 3.6, 2.6, 3.4, 1.2, 2.4];
  const d = new Uint8Array(B * B * 4 * KAT);
  for (let k = 0; k < KAT; k++) {
    const H = new Float32Array(B * B); for (let y = 0; y < B; y++) for (let x = 0; x < B; x++) H[y * B + x] = f[k](x / B, y / B);
    for (let y = 0; y < B; y++) for (let x = 0; x < B; x++) {
      const dx = (H[y * B + ((x + B - 1) % B)] - H[y * B + ((x + 1) % B)]) * G[k], dy = (H[((y + B - 1) % B) * B + x] - H[((y + 1) % B) * B + x]) * G[k], l = Math.hypot(dx, dy, 1), i = (k * B * B + y * B + x) * 4;
      d[i] = (dx / l) * 127 + 128; d[i + 1] = (dy / l) * 127 + 128; d[i + 2] = Math.max(0, Math.min(255, H[y * B + x] * 255)); d[i + 3] = 255;
    }
  }
  const t = new THREE.DataArrayTexture(d, B, B, KAT); t.format = THREE.RGBAFormat; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true;
  return (_dizi = t);
}
/** Teğet verisi olmadan, UV türevlerinden normal pertürbasyonu */
export const uvNormal = Fn(([N, uvN, n]: [any, any, any]) => {
  const p1 = dFdx(positionView), p2 = dFdy(positionView), u1 = dFdx(uvN) as any, u2 = dFdy(uvN) as any, a = cross(p2, N), b = cross(N, p1);
  const T = a.mul(u1.x).add(b.mul(u2.x)), Bt = a.mul(u1.y).add(b.mul(u2.y)), k = inverseSqrt(max(max(dot(T, T), dot(Bt, Bt)), 1e-12));
  return normalize(T.mul(k.mul(n.x)).add(Bt.mul(k.mul(n.y))).add(N.mul(n.z)));
}) as any;
const G = ortakGurultu;

/**
 * Tek çizim çağrısıyla bütün karakter: tepe öznitelikleri (_mal: pürüz, tüy, ince doku katmanı, cam; _mal2: AO, kar, titreme) malzemeyi seçer.
 */
export function karakterMalzemesi(renk: THREE.Texture, normal: THREE.Texture, a: MalzemeAyar, sinif: { sss?: boolean } = {}): THREE.MeshPhysicalNodeMaterial {
  void sinif;
  for (const t of [renk, normal]) { t.anisotropy = 8; }
  renk.colorSpace = THREE.SRGBColorSpace; normal.colorSpace = THREE.NoColorSpace;
  const m = new THREE.MeshPhysicalNodeMaterial(); m.metalness = 0; m.side = THREE.DoubleSide; m.shadowSide = THREE.DoubleSide;
  const m1 = varying(attribute('_mal', 'vec4') as any) as any, m2 = varying(attribute('_mal2', 'vec4') as any) as any, uv1 = uv(1);
  const kat = m1.z.mul(255).round(), cam = m1.w, olc = mix(float(22), float(12), smoothstep(1.5, 2.5, kat)).toVar();
  const ince = (texture(inceDokular(), uv1.mul(olc) as any) as any).depth(kat.toInt()), ic = ince.xyz;
  const pg = varying(positionGeometry) as any, gur = texture(G(), pg.xz.mul(3.1).add(pg.y.mul(1.7))), gur2 = texture(G(), pg.xy.mul(9).add(pg.z.mul(5)));
  // Kar birikimi: yukarı bakan yüzeyler, gürültüyle kırık kenar
  const yukari = normalWorldGeometry.y;
  const esik = mix(float(1.25), float(0.28), a.kar), karM = (smoothstep(esik as any, esik.add(0.2), yukari.add(gur.r.sub(0.5).mul(0.85)).add(gur2.b.sub(0.5).mul(0.45))) as any).mul(m2.y).mul(smoothstep(0.0, 0.08, a.kar)).toVar();
  const taban = texture(renk, uv()).rgb;
  const alb = (mix as any)(taban.mul(mix(float(0.86), float(1.1), ic.z)).mul(oneMinus(cam.mul(0.75))), vec3(0.74, 0.77, 0.82).mul(mix(0.85, 1.08, gur2.b)), karM).toVar();
  m.colorNode = alb;
  const nT = normalMap(texture(normal, uv())) as any, nd = ic.xy.mul(2).sub(1).mul(oneMinus(cam)).mul(oneMinus(karM));
  const nD = uvNormal(nT, uv1.mul(olc), vec3(nd.mul(0.75), 1)), nk = texture(G(), pg.xz.mul(24).add(pg.y.mul(13))).rg.sub(0.5);
  m.normalNode = normalize(mix(nD as any, normalize(normalView.add(vec3(nk.mul(0.5), 0))), karM.mul(0.75)));
  m.roughnessNode = clamp(mix(m1.x.add(ic.z.sub(0.5).mul(0.16)), 0.88, karM), 0.05, 1);
  m.aoNode = mix(m2.x, 1, 0.12);
  // Tüy/örgü kenar ışığı: karşı ışıkta kumaşın kenarını yakar
  m.sheenNode = vec3(1, 0.93, 0.84).mul(m1.y).mul(mix(0.55, 1, ic.z)).mul(oneMinus(karM)); m.sheenRoughnessNode = mix(float(0.62), float(0.38), m1.y);
  // Gözlük camı göğü yansıtır; göz ve ten için etkisiz
  const V = positionWorld.sub(cameraPosition).normalize();
  m.emissiveNode = Fn(() => {
    // Güneş vuran karın sıcak yansıması: gölgedeki sırtı siyah bırakmaz
    const nw = normalWorldGeometry.normalize();
    const o = alb.mul(A.gunesRenk).mul(a.yansi.mul(mix(float(0.46), float(0.10), A.gece as any))).mul(m2.x).mul(float(0.72).sub(nw.y.mul(0.28))).toVar() as any;
    // Alçak ve öndeki güneşin kumaş tüylerinde yaktığı kenar
    const nv = normalize(m.normalNode as any).dot(positionViewDirection as any).abs(), kenar = pow(oneMinus(nv), 2.6).mul(smoothstep(-0.45, 0.45, dot(nw, A.gunesYon as any))).mul(pow(max(dot(V, A.gunesYon as any), 0), 2)).mul(A.gunesDisk as any).mul(oneMinus(cam));
    o.addAssign((mix as any)(alb, vec3(0.55), float(0.18)).mul(A.gunesRenk as any).mul(kenar).mul(m1.y.mul(7).add(3.2)).mul(m2.x));
    If(cam.greaterThan(0.5), () => { const Nw = normalWorldGeometry.normalize(), r = reflect(V, Nw).toVar(), f = pow(oneMinus(max(dot(Nw, V.negate()), 0)), 4).mul(0.7).add(0.3); const yer = (mix as any)(vec3(A.sisMavi as any).mul(0.55), gokRengi(normalize(vec3(r.x, max(r.y, 0.01), r.z)), false), smoothstep(-0.06, 0.05, r.y.add(gur.r.sub(0.5).mul(0.12)))); o.addAssign(yer.mul(f).mul(vec3(1.0, 0.72, 0.5))); });
    return o;
  })();
  // Rüzgârda titreyen mont
  const w = attribute('_mal2', 'vec4') as any, p = positionGeometry, t = a.faz;
  const d = sin(p.y.mul(46).add(p.x.mul(21)).sub(t.mul(1.0))).mul(0.6).add(sin(p.y.mul(-27).add(p.z.mul(39)).sub(t.mul(1.37))).mul(0.55)).add(sin(p.x.mul(83).add(p.y.mul(61)).add(t.mul(2.1))).mul(0.3));
  m.positionNode = positionLocal.add(normalLocal.mul(d.mul(w.z).mul(a.hiz).mul(0.0036)));
  void vec2; void vec4; void clamp;
  return m;
}
