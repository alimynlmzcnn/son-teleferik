import * as THREE from 'three/webgpu';
import { abs, atan, attribute, cameraPosition, clamp, cos, cross, dFdx, dFdy, dot, float, floor, Fn, fract, max, min, mix, mod, normalize, normalWorld, normalWorldGeometry, oneMinus, positionView, positionWorld, pow, reflect, select, sign, smoothstep, texture, uniform, varying, vec2, vec3 } from 'three/tsl';
import { A, gokRengi } from '../render/atmosfer';
import { ortakGurultu } from '../render/dokular';
import { uvNormal, type Kaplama } from './malzeme';
import { Firca, KOVALAR } from './stil-boya-cizim';
import { BOYA } from './stil-olcu';

/** ic: süslenmeyen iç yüzler. soyulma 0: vernik, sır ve metal dökülmez. kilim: kırmızı, ekru, lacivert, koyu ve hardal ipin yeni boyası */
interface Tanim { ic: string; astar?: string; kilim?: readonly string[]; soyulma?: number; asinma?: number; kenar?: number; puruz: number; damar?: number; damarKabart: number; kabart: number; dokuma?: number; dovme?: number; metal?: number; cila?: number; cilaPuruz?: number; firca?: number; kir?: number }
const BOYALAR: Record<string, Tanim> = {
  nane: { ic: '#76bf9f', astar: '#e8dfc8', soyulma: 1, asinma: 0.3, kenar: 0.66, puruz: 0.5, damar: 0.32, damarKabart: 0.6, kabart: 0.5, cila: 0.18, cilaPuruz: 0.4, firca: 0.3, kir: 1 },
  nar: { ic: '#8f1322', astar: '#d9a07c', soyulma: 1, asinma: 0.27, kenar: 0.62, puruz: 0.44, damar: 0.36, damarKabart: 0.6, kabart: 0.5, cila: 0.3, cilaPuruz: 0.32, firca: 0.32, kir: 0.9, kilim: ['#3d5a3c', '#ecdcb8', '#7d1a26', '#231a14', '#d99b3a'] },
  gece: { ic: '#12203c', puruz: 0.46, damar: 0.12, damarKabart: 0.22, kabart: 0.7, cila: 1, cilaPuruz: 0.09, firca: 0.06, kir: 0.5, kilim: ['#27467a', '#dfe6f2', '#101b36', '#0b1122', '#9db3da'] },
  bakir: { ic: '#d98f62', puruz: 0.2, damarKabart: 0.12, kabart: 1, dokuma: 0.8, dovme: 1, metal: 1, kir: 1.3, kilim: ['#1f6460', '#ecdcc0', '#5a2a1c', '#241712', '#d98a52'] },
  yaris: { ic: '#e9e5d9', astar: '#b9b2a2', soyulma: 1, asinma: 0.17, kenar: 0.56, puruz: 0.4, damar: 0.12, damarKabart: 0.35, kabart: 0.4, cila: 0.75, cilaPuruz: 0.16, firca: 0.08, kir: 0.8, kilim: ['#23468f', '#f1eee4', '#b3261f', '#17181c', '#f1eee4'] },
  cini: { ic: '#eef3f2', puruz: 0.3, damar: 0.05, damarKabart: 0.16, kabart: 0.8, cila: 1, cilaPuruz: 0.07, firca: 0.05, kir: 0.45, kilim: ['#1c5fa8', '#f2f6f5', '#153c78', '#122c49', '#c8402c'] },
  altin: { ic: '#f2b850', puruz: 0.17, damarKabart: 0.08, kabart: 1.1, dokuma: 0.36, dovme: 1, metal: 1, kir: 1.2, kilim: ['#611428', '#f3e2b8', '#2a1030', '#1c0c12', '#e6b34c'] },
};
/** Modelin kilimindeki beş ip (doğrusal karekök uzayında): yeni boya en yakın ipe göre dağılır, solma ve dokuma gölgesi kalır */
const IPLER = ['#8e2f28', '#d3c3a0', '#2d3a55', '#2b211d', '#b07a2c'].map((h) => new THREE.Color(h));
const parlaklik = (c: any) => dot(c, vec3(0.2126, 0.7152, 0.0722)) as any;
/** Yükseklik alanından (m) normal: boya katının kenarı */
const cikinti = Fn(([N, h]: [any, any]) => { const p1 = dFdx(positionView), p2 = dFdy(positionView), a = cross(p2, N), b = cross(N, p1), d = dot(p1, a) as any; return normalize(d.abs().mul(N).sub(sign(d).mul(a.mul(dFdx(h)).add(b.mul(dFdy(h)))))); }) as any;
/** Cilalı yüzeyin gördüğü çevre. Işık sondası yalnız göğü bilir; metali metal yapan, alttaki parlak kar ile ufuktaki koyu sırtın karşıtlığıdır. */
const cevre = (r: any, b: any) => {
  const gun = dot(normalize(r.xz), normalize((A.gunesYon as any).xz)).mul(0.5).add(0.5), sirt = texture(ortakGurultu(), vec2(atan(r.x, r.z).mul(0.32), 0.37)).r.mul(0.3).sub(0.04) as any;
  const kar = vec3(A.sisMavi as any).mul(1.15).add(vec3(A.gunesRenk as any).mul(A.gunesDisk as any).mul(gun.mul(0.95).add(0.3))), gok = (gokRengi(normalize(vec3(r.x, max(r.y, 0.02), r.z)), false) as any).mul(1.35);
  const ust = smoothstep(b.mul(-0.5).sub(0.05), b.mul(0.5).add(0.05), r.y), dag = smoothstep(b.mul(-0.4).sub(0.06), 0.01, r.y).mul(oneMinus(smoothstep(sirt, sirt.add(b.mul(0.5)).add(0.06), r.y)));
  // Mavi saatte ufukta sırt yerine yanan pencereler ve sokak lambaları durur
  const pencere = vec3(1, 0.5, 0.17).mul(A.gece as any).mul(smoothstep(0.42, 0.62, texture(ortakGurultu(), vec2(atan(r.x, r.z).mul(1.3), r.y.mul(1.5))).g)).mul(0.95);
  return mix(mix(kar, gok, ust), vec3(A.sisMavi as any).mul(0.22).add(pencere), dag.mul(0.85)) as any;
};

export const dokuAc = (en: number, boy: number, uzay: string) => { const t = new THREE.DataTexture(new Uint8Array(en * boy * 4), en, boy, THREE.RGBAFormat); t.colorSpace = uzay; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t; };
export const tuvalAc = (en: number, boy: number) => { const c = document.createElement('canvas'); c.width = en; c.height = boy; return c.getContext('2d', { willReadFrequently: true })!; };

export function boyaKur(): { kaplama: Kaplama; sec(id: string): void } {
  const sayi = () => uniform(0) as any, renk = () => uniform(new THREE.Color()) as any;
  const U = { etkin: sayi(), soyulma: sayi(), asinma: sayi(), kenar: sayi(), puruz: sayi(), damar: sayi(), damarKabart: sayi(), kabart: sayi(), dokuma: sayi(), dovme: sayi(), metal: sayi(), cila: sayi(), cilaPuruz: sayi(), firca: sayi(), kir: sayi(), kilim: sayi() }, ic = renk(), astar = renk(), ip = IPLER.map(renk);
  const resim = dokuAc(BOYA.en, BOYA.boy, THREE.SRGBColorSpace), kabartma = dokuAc(BOYA.en, BOYA.boy, THREE.NoColorSpace);
  const kaplama: Kaplama = (y) => {
    const a = varying(attribute('_boyaA', 'vec4') as any) as any, b = varying(attribute('_boyaB', 'vec4') as any) as any, ks = floor(b.y) as any, ks2 = floor(ks.div(64)) as any, boyYari = fract(b.y) as any, kalin = mod(ks, 64).div(2000) as any, duz = mod(ks2, 2) as any, tohum = floor(ks2.div(2)).div(7) as any, bir = float(1), kare = (v: any, n: number) => select(v.sub(n).abs().lessThan(0.5), 1, 0) as any;
    const E = kare(y.kat, 5).mul(U.etkin).toVar(), boyuna = a.z, enine = a.w, g = (k: number, e: number, o: number) => texture(ortakGurultu(), vec2(boyuna.mul(k).add(tohum.mul(o)), enine.mul(e).add(b.x.mul(e * 0.6)).add(tohum.mul(o * 1.7)))) as any;
    const iri = g(1.15, 4.6, 3.1).r, lif = g(3.2, 30, 5.3).g, pul = g(13, 17, 7.7).b, V = positionWorld.sub(cameraPosition).normalize() as any;
    // Tahtanın kenarına uzaklık: üç yarım ölçüden ortancası
    const k1 = boyYari.sub(abs(boyuna)), k2 = b.z.sub(abs(enine)), k3 = kalin.sub(abs(b.x)), kos = max(min(k1, k2), min(max(k1, k2), k3)) as any;
    const w = iri.mul(0.95).add(lif.mul(0.75)).add(pul.mul(0.4)).add(oneMinus(smoothstep(0.001, 0.0095, kos)).add(b.w).mul(U.kenar)).add(U.asinma).sub(1.55), soy = smoothstep(0, 0.04, w).mul(U.soyulma).toVar() as any, kabuk = smoothstep(-0.055, -0.008, w).mul(U.soyulma).mul(oneMinus(soy));
    const at = texture(resim, a.xy) as any, kb = texture(kabartma, a.xy) as any, dis = (select(duz.greaterThan(0.5), smoothstep(-0.35, 0.05, b.x.div(kalin)), 1) as any).toVar(), sedef = kb.b.mul(dis).toVar(), pas = kb.a.mul(dis).toVar();
    // Sedef: bakış açısı ve kabuğun katmanıyla pembe, yeşil, mavi arasında döner
    const nv = abs(dot(normalWorldGeometry, V)), inci = vec3(0.7, 0.76, 0.84).add(cos(vec3(0, 2.1, 4.2).add(nv.mul(1.7).add(lif.mul(1.5)).add(iri).mul(6.283))).mul(vec3(0.2, 0.13, 0.17)));
    const damar = clamp(parlaklik(y.taban).div(0.13), 0.3, 1.6), kova = mix(mix(ic, at.rgb, dis), inci, sedef).mul(mix(bir, damar, U.damar)).mul(lif.sub(0.5).mul(U.firca).add(1)) as any, kir = clamp(oneMinus(y.mal2.x).mul(U.kir), 0, 1);
    const oksit = smoothstep(0.52, 0.8, iri).mul(U.metal).mul(0.55), boyali = mix(kova.mul(mix(vec3(1), vec3(0.5, 0.41, 0.33), kir)).mul(mix(vec3(1), vec3(0.62, 0.5, 0.5), oksit)), astar, kabuk.mul(0.8));
    const M = U.metal.mul(E).mul(oneMinus(pas)).toVar(), pr = U.puruz.add(pul.sub(0.5).mul(0.26)).add(oksit.mul(0.25)).add(pas.mul(0.45));
    // Kilimin yeni ipi
    const kE = kare(y.kat, 3).mul(select(y.mal.y.greaterThan(0.45), 1, 0)).mul(U.kilim).toVar() as any, kok = pow(y.taban, vec3(0.5)); let t: any = float(1e-4), eski: any = vec3(0), yeni: any = vec3(0);
    IPLER.forEach((q, i) => { const f = kok.sub(vec3(Math.sqrt(q.r), Math.sqrt(q.g), Math.sqrt(q.b))), n = dot(f, f).mul(-55).exp(); t = t.add(n); eski = eski.add(vec3(q.r, q.g, q.b).mul(n)); yeni = yeni.add(ip[i].mul(n)); });
    const kilim = yeni.div(t).mul(clamp(parlaklik(y.taban).div(max(parlaklik(eski.div(t)), 0.01)), 0.45, 1.7));
    return {
      taban: mix(mix(y.taban, mix(boyali, y.taban, soy), E), kilim, kE),
      dokuma: select(E.mul(U.dovme).greaterThan(0.01), 6, y.kat), dokumaRenk: mix(bir, mix(0.3, bir, soy), E), dokumaKabart: mix(0.75, mix(U.dokuma, 0.75, soy), E), kabart: mix(bir, mix(U.damarKabart, bir, soy), E),
      puruz: mix(y.mal.x, mix(mix(pr, 0.2, sedef), y.mal.x, soy), E), metal: M, cila: U.cila.mul(E).mul(oneMinus(soy)), cilaPuruz: clamp(U.cilaPuruz.add(pul.sub(0.5).mul(0.12)), 0.03, 1), tuy: oneMinus(E.mul(0.9)), yansi: oneMinus(M.mul(0.7)), ortam: oneMinus(M),
      isik: Fn(() => { const N = normalize(normalWorld), r = reflect(V, N), f = pow(oneMinus(clamp(dot(N, V.negate()), 0, 1)), 5); return (cevre(r, pr) as any).mul(mix(boyali, vec3(1), f.mul(0.6))).mul(M).mul(y.mal2.x.mul(0.75).add(0.25)).add(inci.mul(inci).mul(sedef.mul(E)).mul((A.gece as any).mul(0.5).add(0.03))); })(),
      egim: (n) => cikinti(uvNormal(n, a.xy.mul(vec2(BOYA.en, BOYA.boy)), vec3(kb.xy.mul(2).sub(1).mul(U.kabart).mul(E).mul(dis).mul(oneMinus(soy)), 1)), soy.mul(E).mul(-0.0008)),
    };
  };
  let T: CanvasRenderingContext2D[] | null = null;
  const sec = (id: string) => {
    const t = BOYALAR[id], q = (t ?? {}) as unknown as Record<string, number>; for (const [k, u] of Object.entries(U)) u.value = q[k] ?? 0; U.etkin.value = t ? 1 : 0; U.kilim.value = t?.kilim ? 1 : 0; if (!t) return;
    ic.value.set(t.ic); astar.value.set(t.astar ?? t.ic); t.kilim?.forEach((h, i) => ip[i].value.set(h));
    T ??= [0, 1, 2].map(() => tuvalAc(BOYA.en, BOYA.boy)); const [r, k, z] = T, W = BOYA.en, H = BOYA.boy; for (const [c, s] of [[r, t.ic], [k, '#808080'], [z, '#000']] as const) { c.fillStyle = s; c.fillRect(0, 0, W, H); }
    KOVALAR[id](new Firca(r, k, z)); const R = r.getImageData(0, 0, W, H).data, Y = k.getImageData(0, 0, W, H).data, Z = z.getImageData(0, 0, W, H).data, o = resim.image.data as Uint8Array, n = kabartma.image.data as Uint8Array; o.set(R);
    for (let y = 1, s = W * 4; y < H - 1; y++) for (let i = y * s + 4, son = i + s - 8; i < son; i += 4) { n[i] = 127.5 - ((Y[i + 4] - Y[i - 4]) * 2 + Y[i + 4 - s] - Y[i - 4 - s] + Y[i + 4 + s] - Y[i - 4 + s]) * 0.22; n[i + 1] = 127.5 - ((Y[i + s] - Y[i - s]) * 2 + Y[i + s - 4] - Y[i - s - 4] + Y[i + s + 4] - Y[i - s + 4]) * 0.22; n[i + 2] = Z[i]; n[i + 3] = Z[i + 1]; }
    resim.needsUpdate = kabartma.needsUpdate = true;
  };
  return { kaplama, sec };
}
