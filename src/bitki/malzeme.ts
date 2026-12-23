import * as THREE from 'three/webgpu';
import { A } from '../render/atmosfer';
import { ortakGurultu } from '../render/dokular';
import { atlasKur } from './doku';
import { TAC_AZAMI } from './geo';
import { t as T } from './tsl';

const { attribute, cameraPosition, cameraViewMatrix, cos, cross, dot, exp, float, floor, fract, frontFacing, max, min, mix, mod, normalize, oneMinus, positionGeometry, normalGeometry, positionView, positionWorld, pow, saturate, screenCoordinate, sin, smoothstep, sqrt, step, texture, uv, varying, vec2, vec3, vec4, faceDirection, diffuseColor, normalView, positionViewDirection } = T;
void [cameraPosition, positionView, faceDirection, floor, mod, min, step];

/** Görünen kameranın konumu. Gölge geçişinde cameraPosition ışığındır; LOD kararı hep buradan okunur. */
export const uKam = T.uniform(new THREE.Vector3());
/** x: tam/sade sınırı, y: sade/kart sınırı, z: çalı-kart sınırı, w: en uzak */
export const uLod = T.uniform(new THREE.Vector4(45, 130, 42, 2000));
/** Geçiş bandının yarı genişliği (oran) */
export const BANT = 0.06;

/** 0..1 ekran deseni (birbirini tamamlayan iki LOD aynı deseni ters kullanır) */
const desen = fract(fract(dot(floor(screenCoordinate.xy), vec2(0.06711056, 0.00583715))).mul(52.9829189));
/** Uzaklıktan görünürlük: [ic, dis] aralığında 1, bantlarda taramalı */
export const solma = (d: any, ic: any, dis: any) => {
  const a = ic === null ? float(1) : smoothstep(float(ic).mul(1 - BANT), float(ic).mul(1 + BANT), d);
  const b = dis === null ? float(1) : oneMinus(smoothstep(float(dis).mul(1 - BANT), float(dis).mul(1 + BANT), d));
  return { a, b };
};
export const taramaMaskesi = (a: any, b: any) => desen.lessThan(b).and(oneMinus(desen).lessThanEqual(a.mul(1.002)));

/** Taç içindeki ışık yolu: noktadan güneşe doğru, yarıçapı R olan silindirden çıkana kadar geçilen metre */
export const tacYolu = (p: any, R: any) => {
  const L = normalize(A.gunesYon.xz), b = dot(p, L), c = dot(p, p).sub(R.mul(R));
  return max(sqrt(max(b.mul(b).sub(c), 0)).sub(b), 0);
};

export interface IsikGirdi { gecir: any; gecirRenk: any; golge: any; sar: any; pirilti: any; parlak: any }
/**
 * Yaprak ve kar için ucuz ışık modeli: sarmalı dağınık ışık + güneşe karşı geçen ışık + mumsu yansıma.
 * lightColor gölge haritasını içerir; golge ise tacın kendi içindeki çözümsel sönümüdür.
 */
class YaprakIsik extends (THREE as any).LightingModel {
  constructor(private g: IsikGirdi) { super(); }
  direct({ lightDirection, lightColor, reflectedLight }: any) {
    const g = this.g, L = lightDirection, V = positionViewDirection, isik = lightColor.mul(g.golge);
    const nl = saturate(dot(normalView, L).add(g.sar).div(float(1).add(g.sar)));
    reflectedLight.directDiffuse.addAssign(isik.mul(nl).mul(diffuseColor.rgb).mul(1 / Math.PI));
    // Bakış ışığa ne kadar karşıysa iğne o kadar saydam parlar
    const karsi = saturate(dot(V.negate(), L)), faz = pow(karsi, 4).mul(0.5).add(pow(karsi, 30).mul(1.1)).add(0.05);
    reflectedLight.directDiffuse.addAssign(isik.mul(faz).mul(g.gecir).mul(g.gecirRenk).mul(1 / Math.PI));
    const H = normalize(L.add(V)), nh = saturate(dot(normalView, H)), f = pow(oneMinus(saturate(dot(V, H))), 5).mul(0.9).add(0.04);
    reflectedLight.directSpecular.addAssign(isik.mul(saturate(dot(normalView, L).add(0.15))).mul(pow(nh, 22).mul(f).mul(g.parlak).add(g.pirilti)));
  }
  indirect(builder: any) {
    const { ambientOcclusion, irradiance, reflectedLight } = builder.context;
    reflectedLight.indirectDiffuse.addAssign(irradiance.mul(ambientOcclusion).mul(diffuseColor.rgb).mul(1 / Math.PI));
  }
}
export class YaprakMalzeme extends THREE.MeshLambertNodeMaterial {
  isik!: IsikGirdi;
  setupLightingModel() { return new YaprakIsik(this.isik) as any; }
}
/** Örnek kaydı: a = xyz + ölçek, b = cos, sin, kar, (çeşit + tohum) */
export const ornekA = attribute('oA', 'vec4'), ornekB = attribute('oB', 'vec4');
export const donY = (p: any, c: any, s: any) => vec3(p.x.mul(c).add(p.z.mul(s)), p.y, p.z.mul(c).sub(p.x.mul(s)));

const KAR_RENK = vec3(0.83, 0.86, 0.9);
/** Kar taneciklerinin bakışa bağlı tek tek parlaması; 16 m'den sonra söner */
export const karPirilti = (pw: any, dokuN: any) => {
  const g = texture(ortakGurultu(), pw.xz.mul(1.9).add(pw.y.mul(1.37))), h = texture(ortakGurultu(), pw.zx.mul(2.3).add(positionViewDirection.xy.mul(0.35)));
  void dokuN; return smoothstep(0.965, 0.995, g.a.mul(0.5).add(h.a.mul(0.5)).add(0.03)).mul(oneMinus(smoothstep(5, 16, positionView.z.negate()))).mul(1.6);
};

/** Rüzgâr ve (çalılarda) kızağın ittiği hava. p: döndürülmüş, köke göre metre */
const salla = (p: any, esnek: any, faz: any, cali: boolean) => {
  const z = A.zaman, w = A.ruzgar, h = p.y, f = faz.mul(6.283);
  const gov = h.mul(h).mul(0.00055).mul(w).mul(sin(z.mul(0.83).add(f)).add(0.6)), esinti = sin(z.mul(0.31).add(ornekA.x.mul(0.035)).add(ornekA.z.mul(0.027))).mul(0.5).add(0.6);
  const uc = esnek.mul(w).mul(esinti).mul(0.055);
  let o = p.add(vec3(gov.mul(0.8).add(uc.mul(sin(z.mul(2.3).add(f).add(p.x.mul(1.7)).add(h)))), uc.mul(sin(z.mul(2.9).add(f.mul(2)).add(p.z.mul(2.1)).add(h.mul(0.7)))), gov.mul(0.6).add(uc.mul(cos(z.mul(1.9).add(f).add(p.z.mul(1.6)))))));
  if (cali) {
    const fark = ornekA.xz.sub(A.kizak.xz), d = max(fark.length(), 0.05), it = oneMinus(smoothstep(0.7, 3.4, d)).mul(saturate(A.kizakHiz.div(16))).mul(smoothstep(0, 1, h.mul(1.1)));
    const yon = fark.div(d), titre = sin(z.mul(21).add(f)).mul(0.16).add(1);
    o = o.add(vec3(yon.x, -0.42, yon.y).mul(it.mul(titre).mul(0.55)));
  }
  return o;
};

/** Örtü eşiği: MSAA varken ince iğneler kısmi örtüyle, yokken keskin kesmeyle çizilir */
export const ortu = { esik: 0.12 };
export interface BitkiAyar { ic: any; dis: any; cali?: boolean; golge?: boolean; /** 45 m ötesi: ince ayrıntı örneklemeleri atlanır */ sade?: boolean }
/** Gövde + iğne + kar: bütün yakın bitkilerin ortak malzemesi */
export function bitkiMalzemesi(a: BitkiAyar): THREE.Material {
  const at = atlasKur(), aV = attribute('aV', 'vec4'), aK = attribute('aK', 'float'), parca = varying(aV.x.mul(3), 'vParca');
  const olcek = ornekA.w, tohum = fract(ornekB.w), kar = ornekB.z, uzak = ornekA.xz.sub(uKam.xz).length();
  const s = solma(uzak, a.ic, a.dis), gor = a.golge ? float(1) : step(0.001, min(s.a, s.b));
  let yer = positionGeometry.add(vec3(0, aK.mul(kar), 0)).mul(olcek);
  yer = donY(yer, ornekB.x, ornekB.y);
  const p = salla(yer, aV.y, tohum, !!a.cali).mul(gor).add(ornekA.xyz);
  const uvA = uv(), renk = a.sade ? texture(at.renk, uvA).bias(-0.3) : texture(at.renk, uvA).bias(-0.6), alfa = renk.a;
  const igneMi = smoothstep(0.5, 0.6, parca).mul(oneMinus(smoothstep(1.4, 1.5, parca))), karMi = step(1.5, parca), maskeKar = karMi.mul(oneMinus(step(2.5, parca)));

  if (a.golge) {
    const m = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide }); (m as any).positionNode = p;
    (m as any).maskShadowNode = alfa.greaterThan(0.4).or(parca.lessThan(0.5)); return m;
  }
  const m = new YaprakMalzeme({ side: THREE.DoubleSide }); const M = m as any;
  M.positionNode = p;
  const bilgi = a.sade ? vec4(0.5, 0.5, 0.6, 0.9) : texture(at.bilgi, uvA), karD = texture(at.kar, uvA), vKar = varying(kar, 'vKar'), vT = varying(tohum, 'vTohum'), ao0 = varying(aV.z, 'vAo');
  // Kar kenarı: yükseklik eşiği kar miktarıyla iner
  const kh = karD.b, esik = mix(0.78, 0.36, vKar), karAlfa = saturate(kh.sub(esik).div(max(T.fwidth(kh), 0.012)).add(0.5));
  const igneAlfa = saturate(alfa.mul(1.35).sub(0.06)) /* piksel altı iğneler MSAA örtüsüyle yarı saydam kalır */;
  const alf = mix(mix(float(1), igneAlfa, igneMi), karAlfa, maskeKar);
  // MSAA varsa kenarlar örtü maskesiyle yumuşar; hedefin alfası değişmez
  M.alphaToCoverage = true; M.blending = THREE.CustomBlending; M.blendSrc = THREE.OneFactor; M.blendDst = THREE.ZeroFactor; M.blendSrcAlpha = THREE.ZeroFactor; M.blendDstAlpha = THREE.OneFactor;
  M.opacityNode = alf;
  // Kar kütlesi alttan çizilmez: orada iğne kartı var
  M.maskNode = alf.greaterThan(ortu.esik).and(frontFacing.or(maskeKar.lessThan(0.5))).and(taramaMaskesi(varying(s.a, 'vSa'), varying(s.b, 'vSb')));

  M.maskShadowNode = alfa.greaterThan(0.4).or(parca.lessThan(0.5)).or(parca.greaterThan(2.5));

  // --- Normal (dünya uzayı) ---
  const nY = normalize(varying(donY(normalGeometry, ornekB.x, ornekB.y), 'vNd')), disa = normalize(varying(yer.xz, 'vDis').add(vec2(1e-4, 0)));
  const kabukMu = oneMinus(step(0.5, parca)), Tv = normalize(mix(vec3(disa.x, 0.1, disa.y), vec3(0, 1, 0), kabukMu)), Tu = normalize(cross(Tv, nY));
  const nd = bilgi.xy.mul(2).sub(1);
  const alt = mix(float(1), T.select(frontFacing, float(0), float(1)), step(0.5, parca)).mul(step(0.5, parca)); // 1: kart alttan görünüyor
  const nIgne = normalize(nY.add(Tu.mul(nd.x).add(Tv.mul(nd.y)).mul(mix(float(0.75), float(1.5), kabukMu))));
  const kd = karD.xy.mul(2).sub(1), ince = a.sade ? vec3(0) : texture(ortakGurultu(), positionWorld.xz.mul(1.3).add(positionWorld.y.mul(0.7))).xyz.sub(0.5);
  const nKar = normalize(nY.add(Tu.mul(kd.x).add(Tv.mul(kd.y)).mul(1.15)).add(ince.mul(0.22)));
  let n = normalize(mix(nIgne, nKar, karMi)); n = normalize(vec3(n.x, n.y.mul(mix(1, -0.55, alt)), n.z));
  M.normalNode = normalize(cameraViewMatrix.mul(vec4(n, 0)).xyz);

  // --- Renk ---
  const ton = fract(vT.mul(37.7)).mul(0.6).add(0.2), igneRenk = renk.rgb.mul(mix(vec3(0.78, 0.86, 0.95), vec3(1.18, 1.08, 0.86), ton)).mul(1.2);
  // Gövdenin rüzgâr alan yüzüne yapışan kar
  const gKar = smoothstep(0.5, 0.62, dot(nIgne, normalize(vec3(0.75, 0.35, -0.55))).mul(0.55).add(bilgi.b.mul(0.35)).add(a.sade ? float(0) : texture(ortakGurultu(), positionWorld.xy.add(positionWorld.zy).mul(0.21)).g.sub(0.5)).sub(oneMinus(vKar).mul(0.35))).mul(kabukMu);
  // İğne uçlarında kırağı
  const kiragi = smoothstep(0.35, 0.75, n.y.mul(0.5).add(kh.mul(0.6))).mul(vKar).mul(0.06).mul(igneMi).mul(oneMinus(alt));
  const karK = saturate(karMi.mul(oneMinus(alt.mul(0.75))).add(gKar).add(kiragi));
  M.colorNode = vec4(mix(igneRenk, KAR_RENK.mul(mix(0.9, 1, kh)), karK), 1);
  const ao = ao0.mul(oneMinus(alt.mul(0.45)));
  M.aoNode = mix(ao, sqrt(ao), karK);

  const tac = aV.w.mul(TAC_AZAMI).mul(olcek), yol = varying(tacYolu(yer.xz, max(tac, yer.xz.length().mul(1.02))), 'vYol');
  const sonum = exp(yol.mul(-0.75)).mul(ao0.mul(ao0).mul(0.85).add(0.15));
  M.isik = {
    golge: mix(sonum, float(1), kabukMu.mul(0.6)), sar: mix(float(0.22), float(0.45), karK),
    gecir: mix(igneMi.mul(bilgi.a).mul(1.0), float(0.42).mul(oneMinus(kh.mul(0.55))), karK).mul(oneMinus(kabukMu)),
    gecirRenk: mix(renk.rgb.mul(vec3(8.8, 4.7, 0.95)).mul(a.cali ? 0.4 : 1), vec3(0.72, 0.66, 0.62), karK),
    parlak: mix(float(1.5), float(0.25), max(karK, kabukMu)), pirilti: a.sade ? float(0) : karPirilti(positionWorld, null).mul(karK),
  } satisfies IsikGirdi;
  return m;
}
export { A, desen };
