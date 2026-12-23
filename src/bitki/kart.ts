import * as THREE from 'three/webgpu';
import { A } from '../render/atmosfer';
import { atlasKur } from './doku';
import { desen, donY, ornekA, ornekB, solma, tacYolu, taramaMaskesi, uKam, uLod, YaprakMalzeme, type IsikGirdi } from './malzeme';
import { t as T } from './tsl';

const { attribute, cameraViewMatrix, exp, float, floor, fract, frontFacing, max, min, mix, normalGeometry, normalize, oneMinus, positionGeometry, pow, saturate, smoothstep, sqrt, step, texture, uv, varying, vec2, vec3, vec4 } = T;
export const ACI = 8;
const KW = 128, KH = 256;
/** Karo dünya yüksekliği; genişlik yarısıdır */
export const KART_BOY = 14, KART_CALI = 3.6;

/** Çeşitleri çalışma anında 8 açıdan pişirir. Satır = çeşit, sütun = açı. */
export function kartPisir(renderer: THREE.WebGPURenderer, geo: THREE.BufferGeometry[], agacSayisi: number) {
  const W = KW * ACI, H = KH * geo.length, at = atlasKur();
  const rt = (n: string) => { const r = new THREE.RenderTarget(W, H, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, depthBuffer: true, samples: 0 }); r.texture.name = n; r.texture.anisotropy = 2; return r; };
  const rtRenk = rt('bitkiKartRenk'), rtBilgi = rt('bitkiKartBilgi');
  const aV = attribute('aV', 'vec4'), parca = varying(aV.x.mul(3)), r = texture(at.renk, uv()), b = texture(at.kar, uv()), ao = varying(aV.z), n0 = normalize(varying(normalGeometry));
  const karMi = step(1.5, parca), igneMi = step(0.5, parca).mul(oneMinus(karMi)), alt = T.select(frontFacing, float(0), float(1)).mul(step(0.5, parca));
  const maske = parca.lessThan(0.5).or(igneMi.greaterThan(0.5).and(r.a.greaterThan(0.4))).or(parca.greaterThan(2.5)).or(karMi.greaterThan(0.5).and(b.b.greaterThan(0.47).and(frontFacing)));
  const kur = (c: any) => { const m = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide, fog: false }); (m as any).positionNode = positionGeometry.add(vec3(0, attribute('aK', 'float').mul(0.75), 0)); (m as any).maskNode = maske; (m as any).colorNode = c; return m; };
  // Albedo 8 bitte koyu kalmasın diye karekökle saklanır
  const mr = kur(vec4(sqrt(mix(r.rgb.mul(0.95), vec3(0.8, 0.83, 0.87), karMi.mul(oneMinus(alt.mul(0.75))))), 1));
  const mb = kur(vec4(n0.x.mul(0.5).add(0.5), n0.z.mul(0.5).add(0.5), karMi, ao.mul(oneMinus(alt.mul(0.4))).mul(0.97).add(0.03)));
  const sahne = new THREE.Scene(), kam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 60), ag = geo.map((g) => { const m = new THREE.Mesh(g, mr); m.frustumCulled = false; m.visible = false; sahne.add(m); return m; });
  const eskiHedef = renderer.getRenderTarget(), eskiRenk = renderer.getClearColor(new THREE.Color() as any).clone(), eskiAlfa = renderer.getClearAlpha(), eskiOto = renderer.autoClear;
  renderer.autoClear = false;
  for (const [hedef, mal, temiz] of [[rtRenk, mr, 0x33402c], [rtBilgi, mb, 0x808000]] as const) {
    hedef.viewport.set(0, 0, W, H); hedef.scissorTest = false; renderer.setRenderTarget(hedef); renderer.setClearColor(new THREE.Color().setHex(temiz, THREE.LinearSRGBColorSpace), 0); renderer.clear();
    hedef.scissorTest = true;
    ag.forEach((m, i) => {
      const boy = i < agacSayisi ? KART_BOY : KART_CALI; m.material = mal; m.visible = true;
      kam.top = boy * 0.985; kam.bottom = -boy * 0.015; kam.left = -boy / 4; kam.right = boy / 4; kam.updateProjectionMatrix();
      for (let a = 0; a < ACI; a++) {
        const f = (a / ACI) * Math.PI * 2; kam.position.set(Math.sin(f) * 25, 0, Math.cos(f) * 25); kam.rotation.set(0, f, 0); kam.updateMatrixWorld();
        hedef.viewport.set(a * KW, i * KH, KW, KH); hedef.scissor.set(a * KW, i * KH, KW, KH); renderer.render(sahne, kam);
      }
      m.visible = false;
    });
    hedef.scissorTest = false; hedef.viewport.set(0, 0, W, H);
  }
  renderer.setRenderTarget(eskiHedef); renderer.setClearColor(eskiRenk, eskiAlfa); renderer.autoClear = eskiOto; mr.dispose(); mb.dispose();
  return { renk: rtRenk.texture, bilgi: rtBilgi.texture, satir: geo.length, bayt: W * H * 4 * 2 * 1.34 };
}

export function kartMalzemesi(k: { renk: THREE.Texture; bilgi: THREE.Texture; satir: number }, agac: number): THREE.Material {
  const m = new YaprakMalzeme({ side: THREE.DoubleSide }), M = m as any;
  const cesit = floor(ornekB.w), caliMi = step(agac - 0.5, cesit), boy = mix(float(KART_BOY), float(KART_CALI), caliMi).mul(ornekA.w);
  const fark = uKam.xz.sub(ornekA.xz), uzak = fark.length(), yon = fark.div(max(uzak, 0.01));
  const ic = mix(uLod.y, uLod.z, caliMi), s = solma(uzak, ic, mix(uLod.w, uLod.y, caliMi)), gor = step(0.001, min(s.a, s.b));
  const x = positionGeometry.x, y = positionGeometry.y; // x: -0.5..0.5, y: 0..1
  M.positionNode = vec3(yon.y, 0, yon.x.negate()).mul(x.mul(boy).mul(0.5)).add(vec3(0, y.sub(0.015).mul(boy), 0)).mul(gor).add(ornekA.xyz);
  // Nesne uzayında bakış açısı → iki komşu kare
  const c = ornekB.x, sn = ornekB.y, yx = yon.x.mul(c).sub(yon.y.mul(sn)), yz = yon.x.mul(sn).add(yon.y.mul(c));
  const f = fract(T.atan(yx, yz).div(Math.PI * 2).add(1)).mul(ACI), f0 = floor(f), pay = varying(smoothstep(0.25, 0.75, f.sub(f0)), 'kPay'), satir = varying(cesit, 'kSat'), a0 = varying(f0, 'kA0');
  const yerel = varying(vec2(x.add(0.5), y), 'kUv'), des2 = fract(desen.mul(7.31).add(0.37)), kare = T.mod(floor(a0.add(0.5)).add(step(des2, pay)), ACI);
  const uvK = vec2(kare.add(yerel.x.clamp(0.012, 0.988)).div(ACI), floor(satir.add(0.5)).add(oneMinus(yerel.y).clamp(0.006, 0.994)).div(k.satir));
  // Kare sınırında türev sıçrar; mip düzeyi sürekli yerel koordinattan hesaplanır
  const px = yerel.mul(vec2(KW, KH)), mip = max(T.log2(max(T.dFdx(px).length(), T.dFdy(px).length())).sub(0.35), 0);
  const r = texture(k.renk, uvK).level(mip), b = texture(k.bilgi, uvK).level(mip), alf = saturate(r.a.mul(mip.mul(0.22).add(1)).sub(0.42).mul(3).add(0.5));
  M.alphaToCoverage = true; M.blending = THREE.CustomBlending; M.blendSrc = THREE.OneFactor; M.blendDst = THREE.ZeroFactor; M.blendSrcAlpha = THREE.ZeroFactor; M.blendDstAlpha = THREE.OneFactor;
  M.opacityNode = alf; M.maskNode = alf.greaterThan(0.3).and(taramaMaskesi(varying(s.a, 'kSa'), varying(s.b, 'kSb')));
  const vCS = varying(vec2(c, sn), 'kCS'), vKar = varying(ornekB.z, 'kKar'), vT = varying(fract(ornekB.w), 'kT'), nx = b.x.mul(2).sub(1), nz = b.y.mul(2).sub(1), ny = sqrt(max(oneMinus(nx.mul(nx).add(nz.mul(nz))), 0.04));
  const n = normalize(donY(vec3(nx, ny, nz), vCS.x, vCS.y)); M.normalNode = normalize(cameraViewMatrix.mul(vec4(n, 0)).xyz);
  const ton = fract(vT.mul(37.7)).mul(0.6).add(0.2), igne = vec3(0.042, 0.058, 0.034).mul(mix(vec3(0.78, 0.86, 0.95), vec3(1.18, 1.08, 0.86), ton));
  // Kar azsa maskenin yalnız en kalın yerleri kalır; kırağı uzakta tacı ağartır
  const karK = saturate(b.z.mul(1.1).sub(oneMinus(vKar).mul(0.85)).mul(1.5)).add(vKar.mul(0.07)).clamp(0, 1), alb = r.rgb.mul(r.rgb).div(max(r.a, 0.35).min(1));
  M.colorNode = vec4(mix(mix(igne, min(alb, vec3(0.12)), 0.65), max(alb, vec3(0.6, 0.63, 0.68)), karK), 1); M.aoNode = mix(b.a, sqrt(b.a), karK);
  // Yüzey noktası ≈ normal × taç yarıçapı; yakın modelle aynı sönüm formülü
  const R = varying(mix(float(2.1), float(0.8), caliMi).mul(ornekA.w), 'kR'), yol = tacYolu(n.xz.mul(R).mul(oneMinus(yerel.y).mul(0.75).add(0.25)), R);
  M.isik = {
    golge: exp(yol.mul(-0.75)).mul(b.a.mul(b.a).mul(0.85).add(0.15)), sar: mix(float(0.25), float(0.45), karK), gecir: mix(float(0.85), float(0.35), karK), gecirRenk: mix(vec3(0.4, 0.28, 0.045), vec3(0.72, 0.66, 0.62), karK),
    parlak: float(0.4), pirilti: float(0),
  } satisfies IsikGirdi;
  return m;
}
void [A, pow];
