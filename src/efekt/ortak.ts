import * as THREE from 'three/webgpu';
import * as TSL from 'three/tsl';
import { A } from '../render/atmosfer';
import { dokuYap, dosemeFbm } from '../render/dokular';
import { ara, kar01, kis, rng } from '../core/rng';
import type { Kalite } from '../contracts/sahne';

/** TSL düğüm tipleri derin zincirlerde derleyiciyi boğuyor; burada bilerek gevşek. */
export const T = TSL as any;
const { cameraPosition, dot, exp, float, max, normalize, normalView, positionWorld, pow, uniform, vec3 } = T;

/** Efekt sisteminin paylaşılan uniform'ları */
export const U = {
  saat: uniform(0), // duraklatmada durur
  sag: uniform(new THREE.Vector3(1, 0, 0)), yuk: uniform(new THREE.Vector3(0, 1, 0)), geri: uniform(new THREE.Vector3(0, 0, 1)),
  kamHiz: uniform(new THREE.Vector3()),
  ruzgar: uniform(new THREE.Vector3(1, 0, 0.3)), // m/s
  lamba: uniform(new THREE.Vector4(0, -999, 0, 0)), // en yakın sokak lambası, w: güç
};
export const oran = (k: Kalite) => (k === 'dusuk' ? 0.4 : k === 'orta' ? 0.7 : k === 'yuksek' ? 1 : 1.3);

interface IsikGirdi { L: any; renk: any }
/**
 * Hacimli/tüylü malzemeler için ışık modeli. `yanit` gölgesi alınmış güneş rengiyle çarpılır, `ortam` gök ışığıyla.
 * Güneş gölgesi sahnenin kendi gölge haritasından gelir; böylece kar tozu ağaç gölgesinde söner, ışık huzmesinde parlar.
 */
class Model extends (THREE.LightingModel as any) {
  constructor(private yanit: (g: IsikGirdi) => any, private ortam: any, private ek: any, private nokta: any) { super(); }
  direct({ lightDirection, lightColor, lightNode, reflectedLight }: any) {
    if (!lightNode?.light?.isDirectionalLight) { // sokak lambası gibi noktasal ışıklar: sarılmış yayınım
      reflectedLight.directDiffuse.addAssign(lightColor.mul(this.nokta).mul(dot(normalView, lightDirection).mul(0.6).add(0.4).max(0)).div(Math.PI)); return;
    }
    reflectedLight.directDiffuse.addAssign(lightColor.mul(this.yanit({ L: lightDirection, renk: lightColor })));
  }
  indirect(b: any) { b.context.reflectedLight.indirectDiffuse.addAssign(b.context.irradiance.mul(this.ortam)
      .mul(1 / Math.PI));
    if (this.ek) b.context.reflectedLight.indirectDiffuse.addAssign(this.ek);
  }
}
export class IsikMalzeme extends THREE.MeshBasicNodeMaterial {
  yanit: (g: IsikGirdi) => any = () => vec3(0);
  ortam: any = vec3(0.8);
  /** Gölgeden bağımsız ek ışık (sokak lambası) */
  ek: any = null;
  constructor(p?: any) { super(p?.transparent ? { side: THREE.DoubleSide, forceSinglePass: true, ...p } : p); this.lights = true; }
  setupLightingModel(): any { return new Model(this.yanit, this.ortam, this.ek, this.ortam); }
}
export const bakis = () => normalize(positionWorld.sub(cameraPosition));
/** İleri saçılma: güneşe doğru bakınca büyüyen iki loblu faz */
export const ileri = (keskin = 26) => { const m = max(dot(bakis(), A.gunesYon), 0); return pow(m, 4).mul(0.34).add(pow(m, keskin).mul(0.45)); };
/** Sokak lambasının sıcak katkısı (yalnız gece) */
export const lambaIsigi = (p: any) => { const d = p.sub(U.lamba.xyz); return vec3(1, 0.56, 0.22).mul(U.lamba.w.mul(A.gece).div(dot(d, d).mul(0.35).add(1))); };
/** Gök yansımasının (scene.environment, şiddeti 0,5) üst yarı küre ortalaması. Temel malzeme bunu almaz; eklenmeyince gölgedeki kar tozu zemindeki kardan koyu kalır. */
const gokPayi = () => A.gokUst.mul(0.9).add(A.ufuk.mul(0.11)).add(A.gunesUfuk.mul(0.012)).mul(0.5);
/**
 * Havadaki kar: güneşe karşı ışıldar, gölgede açık mavidir, altındaki kardan koyu olmaz.
 * ince: 1 saydam .. 0 yoğun, ust: 0 dip .. 1 tepe ya da parlak lif, isil: güneşe karşı parlama çarpanı. Geometride normal yoksa three yukarı bakan yüz sayar; gök ışığı tam gelir.
 */
export function havaKari(m: IsikMalzeme, renk: any, ince: any, ust: any = float(1), isil: any = float(1)) {
  const golge = ince.mul(0.24).add(ust.mul(0.8)).add(1.08);
  m.yanit = () => renk.mul(ileri(22).mul(ince.mul(0.75).add(0.25)).mul(isil).mul(2.4).add(ust.mul(0.1).add(0.075)));
  m.ortam = renk.mul(golge); m.ek = renk.mul(golge).mul(gokPayi()).add(renk.mul(lambaIsigi(positionWorld)).mul(0.8));
}

let _puf: THREE.DataTexture | null = null;
/** 2×2 kabarcık atlası. RG: normal.xy, B: kalınlık, A: ince yırtılma gürültüsü. Kürelerin yumuşak birleşiminden pişer. */
export function pufDoku(): THREE.DataTexture {
  if (_puf) return _puf;
  const B = 128, H = [0, 1, 2, 3].map((h) => {
    const r = rng(77 + h * 13), top: number[][] = [];
    for (let i = 0; i < 26; i++) { const a = r() * 6.283, q = Math.pow(r(), 0.7) * 0.3; top.push([0.5 + Math.cos(a) * q, 0.5 + Math.sin(a) * q * 0.9, ara(0.17, 0.055, q / 0.3) * (0.75 + r() * 0.6)]); }
    const f = new Float32Array(B * B);
    for (let y = 0; y < B; y++) for (let x = 0; x < B; x++) {
      const nx = dosemeFbm(x / B * 7, y / B * 7, 7, 3, 60 + h) - 0.5, ny = dosemeFbm(x / B * 7, y / B * 7, 7, 3, 90 + h) - 0.5;
      const px = x / B + nx * 0.1, py = y / B + ny * 0.1; let t = 0;
      for (const [cx, cy, cr] of top) { const d = ((px - cx) ** 2 + (py - cy) ** 2) / (cr * cr); if (d < 4) t += cr * Math.exp(-d * 1.5); }
      const ic = dosemeFbm(x / B * 12, y / B * 12, 12, 4, 30 + h), kk = Math.hypot(x / B - 0.5, y / B - 0.5);
      f[y * B + x] = Math.max(0, t * (0.62 + 0.76 * ic)) * (1 - kar01(0.3, 0.47, kk));
    }
    let m = 0; for (const v of f) m = Math.max(m, v); return f.map((v) => v / m);
  });
  _puf = dokuYap(B * 2, (u, v, o) => {
    const X = Math.round(u * B * 2), Y = Math.round(v * B * 2), h = H[(Y >= B ? 2 : 0) + (X >= B ? 1 : 0)], x = X % B, y = Y % B;
    const at = (a: number, b: number) => h[kis(b, 0, B - 1) * B + kis(a, 0, B - 1)];
    const k = 9, dx = (at(x - 2, y) - at(x + 2, y)) * k * 0.5, dy = (at(x, y - 2) - at(x, y + 2)) * k * 0.5, l = Math.hypot(dx, dy, 1);
    o[0] = dx / l * 0.5 + 0.5; o[1] = dy / l * 0.5 + 0.5; o[2] = at(x, y); o[3] = dosemeFbm(x / B * 10, y / B * 10, 10, 4, 5);
  });
  return _puf;
}
/** Kabarcık kartının köşesinden (uv) dönüş ve çeşide göre atlas uv'si */
export const pufUV = (uv: any, aci: any, cesit: any) => {
  const c = T.cos(aci), s = T.sin(aci), p = uv.sub(0.5), q = T.vec2(p.x.mul(c).sub(p.y.mul(s)), p.x.mul(s).add(p.y.mul(c))).add(0.5).clamp(0.01, 0.99);
  return q.mul(0.5).add(T.vec2(T.mod(cesit, 2).mul(0.5), T.floor(cesit.div(2)).mul(0.5)));
};
/** Kabarcık malzemesinin ortak parçası. renk: albedo, yirt: 0..1 yaş, guc: en yüksek alfa */
export function pufMalzeme(o: { konum: any; uv: any; aci: any; renk: any; yirt: any; guc: any; yogunluk?: number; parilti?: number; ortam?: number }): IsikMalzeme {
  const m = new IsikMalzeme({ transparent: true, depthWrite: false });
  const d = T.texture(pufDoku(), o.uv), c = T.cos(o.aci), s = T.sin(o.aci), n0 = d.xy.mul(2).sub(1);
  const n = T.vec2(n0.x.mul(c).add(n0.y.mul(s)), n0.y.mul(c).sub(n0.x.mul(s)));
  const N = normalize(vec3(n, float(1).sub(dot(n, n)).max(0.05).sqrt()));
  const e = o.yirt.mul(0.5).mul(d.a.add(0.3)).add(d.a.sub(0.5).mul(0.22)).max(0);
  const alfa = float(1).sub(exp(d.b.sub(e).max(0).mul(-2.6))).mul(o.guc);
  m.positionNode = o.konum; m.normalNode = N; m.colorNode = T.vec4(o.renk, alfa);
  const gecir = exp(d.b.mul(-(o.yogunluk ?? 2.3)));
  m.yanit = ({ L }) => {
    const w = dot(normalView, L).mul(0.5).add(0.5);
    return o.renk.mul(w.mul(w).mul(0.36).add(0.07).add(ileri().mul(gecir).mul(2.4 * (o.parilti ?? 1))));
  };
  m.ortam = o.renk.mul(vec3(1.02, 1.08, 1.2)).mul(o.ortam ?? 1);
  m.ek = o.renk.mul(lambaIsigi(positionWorld)).mul(gecir.mul(0.5).add(0.4));
  return m;
}
