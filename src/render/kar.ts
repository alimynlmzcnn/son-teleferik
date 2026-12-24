import * as THREE from 'three/webgpu';
import { abs, attribute, cameraPosition, clamp, dFdx, dFdy, dot, float, floor, fract, max, mix, normalize, normalWorldGeometry, oneMinus, positionWorld, pow, smoothstep, texture, transformNormalToView, uniform, vec2, vec3 } from 'three/tsl';
import { A } from './atmosfer';
import { dosemeFbm, dosemeGurultu, normalDoku, ortakGurultu } from './dokular';
import { dokuntuDokusu, eskiIzDokusu, IZ_BOY, IZ_EN, kabukDokusu } from './kardoku';
import { karma } from '../core/rng';
import { RAMPALAR } from '../track/rampa';

/** Voronoi tabanlı arnavut kaldırımı yüksekliği (döşenebilir) */
function tasYuk(u: number, v: number) {
  const n = 9, x = u * n, y = v * n, xi = Math.floor(x), yi = Math.floor(y); let a = 9, b = 9;
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
    const cx = xi + i, cy = yi + j, m = (q: number) => ((q % n) + n) % n;
    const px = cx + 0.5 + (karma(m(cx), m(cy), 3) - 0.5) * 0.55, py = cy + 0.5 + (karma(m(cx), m(cy), 4) - 0.5) * 0.55, d = Math.hypot(x - px, y - py);
    if (d < a) { b = a; a = d; } else if (d < b) b = d;
  }
  const k = Math.min(1, Math.max(0, (b - a) / 0.3)); return k * k * (3 - 2 * k) * 0.8 + dosemeFbm(u * 24, v * 24, 24, 3, 8) * 0.2;
}
export function karDokulari() {
  // Rüzgâr dalgası: x boyunca uzamış, dik yamaçlı sırtlar
  const ruzgar = normalDoku(512, (u, v) => {
    const w = dosemeFbm(u * 3, v * 3, 3, 3, 21) * 0.9, k = v * 9 + w * 2.2 + dosemeGurultu(u * 5, v * 5, 5, 4) * 0.7;
    const t = k - Math.floor(k), sirt = t < 0.72 ? t / 0.72 : (1 - t) / 0.28;
    return sirt * sirt * (0.25 + 0.75 * dosemeFbm(u * 4, v * 7, 1 << 20, 2, 23) * 0 + 0.75 * dosemeGurultu(u * 4, v * 6, 2 * 1e6, 7) * 0 + 0.5 * dosemeFbm(u * 4, v * 4, 4, 2, 26)) + 0.25 * dosemeFbm(u * 14, v * 14, 14, 3, 24);
  }, 7);
  const topak = normalDoku(512, (u, v) => { const a = dosemeFbm(u * 8, v * 8, 8, 5, 31); return Math.pow(a, 1.4) * 0.8 + 0.2 * Math.abs(dosemeFbm(u * 20, v * 20, 20, 3, 33) - 0.5); }, 9);
  const tane = normalDoku(512, (u, v) => dosemeFbm(u * 60, v * 60, 60, 3, 41) * 0.7 + 0.3 * karma(Math.round(u * 512) % 512, Math.round(v * 512) % 512, 5), 2.4);
  const tas = normalDoku(512, tasYuk, 5);
  return { ruzgar, topak, tane, tas, kabuk: kabukDokusu(), eski: eskiIzDokusu(), dokuntu: dokuntuDokusu() };
}
/** Kristal parıltısı: dünya hücresine sabit rastgele yüzler. Nokta ekranda bir pikselden küçülmez (titremez), büyüyen nokta aynı oranda sönükleşir. */
export const parilti = (p: any, uz: any) => {
  const V = normalize(cameraPosition.sub(positionWorld)), H = normalize(V.add(A.gunesYon));
  const kat = (olc: number, kay: number) => {
    const q = p.xz.mul(olc), h = floor(q), f = fract(q).sub(0.5);
    const r = texture(ortakGurultu(), h.add(0.5).div(256).add(kay)); // hücre başına sabit
    const n = normalize(vec3(r.a.sub(0.5).mul(1.7), 0.55, fract(r.a.mul(57.31).add(r.b.mul(9.7))).sub(0.5).mul(1.7)));
    const yer = vec2(fract(r.a.mul(13.7)), fract(r.a.mul(29.3))).sub(0.5).mul(0.5); // ızgara sezilmesin
    const rp = max(float(0.11), uz.mul(olc * 0.0014)).min(0.24);
    return smoothstep(0.965, 0.995, dot(n, H)).mul(oneMinus(smoothstep(rp.mul(0.5), rp, f.sub(yer).length())));
  };
  return kat(46, 0.13).mul(oneMinus(smoothstep(3, 11, uz))).add(kat(19, 0.57).mul(smoothstep(2, 6, uz)).mul(oneMinus(smoothstep(10, 30, uz))).mul(0.7));
};

export const karAyar = { parilti: uniform(1) };
export function karMalzemesi(): THREE.MeshPhysicalNodeMaterial {
  const D = karDokulari(), g = ortakGurultu();
  const m = new THREE.MeshPhysicalNodeMaterial();
  const p = positionWorld, uz = p.sub(cameraPosition).length(), N = normalWorldGeometry;
  const y1 = attribute('yuzey1', 'vec4') as any, y2 = attribute('yuzey2', 'vec4') as any;
  const u = y2.z, s = y2.w;
  const ince = texture(g, p.xz.div(7.3)), iri = texture(g, p.xz.div(53)), ince2 = texture(g, p.xz.div(1.9));
  // Yüzey ağırlıkları gürültüyle kemirilir: düz geçiş çizgisi olmaz
  const kemir = ince.g.sub(0.5).mul(1.1).add(ince2.r.sub(0.5).mul(0.5));
  const ez = smoothstep(0.22, 0.85, y1.x.add(kemir.mul(0.4))), buz = smoothstep(0.4, 0.62, y1.y.add(kemir.mul(0.5)));
  const cam = smoothstep(0.42, 0.95, y1.z.add(kemir.mul(1.2))), inceK = smoothstep(0.4, 0.8, y2.x.add(kemir.mul(0.9))), sehir = y2.y;
  const tas = clamp(y1.w, 0, 1).mul(smoothstep(0.42, 0.56, texture(g, p.xz.div(6.3)).r.mul(0.62).add(ince2.g.mul(0.4)).add(oneMinus(abs(abs(u).sub(0.9)).clamp(0, 1)).mul(0.1))));
  const f1 = oneMinus(smoothstep(60, 260, uz)), f2 = oneMinus(smoothstep(18, 90, uz)), f3 = oneMinus(smoothstep(4, 24, uz));
  // --- Normal ---
  const nr = texture(D.ruzgar, p.xz.mul(vec2(1 / 13, 1 / 9)).add(iri.rg.mul(0.35)).add(ince.rg.mul(0.14))), nt = texture(D.topak, p.xz.div(3.1)), nt2 = texture(D.topak, p.xz.div(17).add(0.3)), nn = texture(D.tane, p.xz.div(0.62)), ns = texture(D.tas, p.xz.div(1.7).add(ince.rg.mul(0.09)));
  const ruzgarY = smoothstep(0.4, 0.64, texture(g, p.xz.div(23).add(0.41)).g); // sırtlar yama yama: aynı dalga yan yana yinelenmesin
  const dc = (t: any) => t.xy.mul(2).sub(1);
  const toz = oneMinus(ez), kaba = toz.mul(0.85).add(0.3);
  let d: any = dc(nr).mul(kaba.mul(0.62)).mul(ruzgarY.mul(0.9).add(0.1)).mul(f1).add(dc(nt2).mul(kaba.mul(0.5))).add(dc(nt).mul(kaba.mul(0.5)).mul(f2)).add(dc(nn).mul(0.42).mul(f3));
  // Ezilmiş pistte boyuna tarak izleri ve kızak çizikleri
  const tarak = fract(u.mul(4.2)).sub(0.5);
  const tarakG = smoothstep(0, 0.2, ez.sub(0.6)).mul(oneMinus(sehir)).mul(f3).mul(texture(g, vec2(u.div(3), s.div(37))).r.mul(1.4).sub(0.35).clamp(0, 1)).mul(oneMinus(cam)).mul(oneMinus(buz));
  d = d.add(vec2(tarak.mul(0.42).mul(tarakG), 0));
  d = mix(d, dc(nt2).mul(0.05).add(dc(nn).mul(0.02)), buz);
  // Şehirde çiğnenmiş kar: ayak izi çukurları, lastik dişi, donmuş topaklar
  const cig = texture(D.topak, p.xz.div(1.15).add(0.17)), sEz = sehir.mul(ez);
  const dis = fract(s.mul(5.5).add(abs(u).mul(2.2))).sub(0.5), hatY = oneMinus(smoothstep(0.2, 0.42, abs(abs(u).sub(0.85))));
  d = d.add(dc(cig).mul(0.75).mul(sEz).mul(f2)).add(vec2(0, dis.mul(0.55)).mul(hatY).mul(sEz).mul(f3));
  const taskar = tas.mul(max(f2, 0.25)); d = mix(d, dc(ns).mul(0.85), taskar);
  d = mix(d, dc(nt).mul(0.9).add(dc(nn).mul(0.35)), cam);
  // --- Parkur eksenleri: u'nun ekran türevinden sağ yön; ileri ona dik ---
  const px = dFdx(p.xz), py = dFdy(p.xz), ux = dFdx(u), uy = dFdy(u);
  const det = px.x.mul(py.y).sub(px.y.mul(py.x));
  const gu = vec2(py.y.mul(ux).sub(px.y.mul(uy)), px.x.mul(uy).sub(py.x.mul(ux))).mul(det.sign());
  const sag: any = gu.div(gu.length().max(1e-12)), ileriY: any = vec2(sag.y, sag.x.negate());
  const zirve = oneMinus(smoothstep(1050, 1150, s)), orman = smoothstep(1050, 1150, s).mul(oneMinus(smoothstep(2060, 2140, s))), koy = smoothstep(2060, 2140, s).mul(oneMinus(sehir));
  const yumus = oneMinus(max(max(cam, tas), buz)); // yalnız karın olduğu yer
  // Rüzgâr kabuğu: kenarda yaygın, pistte yama yama
  const kb = texture(D.kabuk, p.xz.mul(vec2(0.23, 0.27)).add(iri.rg.mul(0.6)));
  const yama = smoothstep(0.5, 0.64, iri.b.mul(0.55).add(ince.r.mul(0.45)));
  const kabukK = zirve.add(orman.mul(0.45)).add(koy.mul(0.25)).mul(mix(float(1), yama.mul(0.8), ez)).mul(yumus).mul(oneMinus(smoothstep(14, 55, uz)));
  d = d.add(dc(kb).mul(kabukK).mul(1.35));
  // Eski kızak ve ayak izleri; köy ve şehirde ikinci kat ile çiğnenmiş
  const uvI = vec2(u.add(iri.g.sub(0.5).mul(1.6)).div(IZ_EN).add(0.5), s.div(IZ_BOY));
  const i1 = texture(D.eski, uvI), i2 = texture(D.eski, uvI.mul(vec2(-1, 1)).add(vec2(0.37, 0.43)));
  const izM = smoothstep(0.35, 0.8, ez).mul(yumus).mul(oneMinus(smoothstep(20, 60, uz)));
  const iz1 = izM.mul(smoothstep(0.3, 0.46, texture(g, vec2(u.div(29), s.div(83))).g).mul(0.45).add(0.55)), iz2 = izM.mul(koy.mul(0.9).add(sehir.mul(0.7)));
  const izE = dc(i1).mul(iz1).add(dc(i2).mul(vec2(-1, 1)).mul(iz2));
  // Kenarda rüzgârın tuttuğu dalgalar: yol boyunca uzanan, bir yamacı dik sırtlar
  const faz = abs(u).mul(2.1).add(iri.r.mul(7)).add(ince.g.mul(2.2)), t = fract(faz);
  const egim = smoothstep(0.7, 0.8, t).mul(oneMinus(smoothstep(0.95, 1, t))).mul(-1.5).add(0.5);
  const dalgaK = oneMinus(ez).mul(yumus).mul(oneMinus(sehir)).mul(oneMinus(smoothstep(11, 24, abs(u)))).mul(oneMinus(smoothstep(16, 45, uz))).mul(smoothstep(0.3, 0.6, ince.b.add(zirve.mul(0.25))));
  const su = izE.x.add(egim.mul(u.sign()).mul(dalgaK).mul(-0.42));
  d = d.add(sag.mul(su)).add(ileriY.mul(izE.y));
  // Döküntü: ormanda iğne, şehirde kum ve sulu kar
  const dk = texture(D.dokuntu, p.xz.div(3).add(ince.rg.mul(0.05))), dkY = oneMinus(smoothstep(12, 40, uz)).mul(yumus);
  const igne = dk.r.mul(orman.add(koy.mul(0.12))).mul(smoothstep(0.46, 0.66, iri.g.add(ince.r.sub(0.5).mul(0.5)))).mul(dkY);
  const kum = dk.g.mul(sehir.add(koy.mul(0.35))).mul(ez).mul(dkY);
  const sulu = smoothstep(0.2, 0.8, dk.b.mul(ince.g.add(0.35))).mul(sehir).mul(ez).mul(oneMinus(tas));
  d = mix(d, d.mul(0.15), sulu);
  const n = normalize(vec3(N.x.add(d.x), N.y, N.z.add(d.y)));
  m.normalNode = transformNormalToView(n);
  // --- Renk ---
  let boyaM: any = float(0);
  const cukur = nt.b.mul(0.5).add(mix(float(0.45), nr.b, ruzgarY).mul(0.5)); // 0 çukur, 1 tepe
  let c: any = mix(vec3(0.66, 0.75, 0.9), vec3(0.88, 0.9, 0.93), smoothstep(0.1, 0.7, cukur));
  c = mix(c, vec3(0.74, 0.79, 0.86).mul(ince.r.mul(0.12).add(0.93)), ez.mul(0.75)); // sıkışmış kar daha koyu ve mavimsi
  const toprak = mix(vec3(0.085, 0.052, 0.032), vec3(0.15, 0.1, 0.065), ince2.g);
  // Çamur gölgeyle karışmasın: sıcak kahve gövde, kesekli yüzey, çevresinde bej sulu kar ve sıçrantı
  const camG = cam.mul(smoothstep(0.2, 0.44, ince2.r.add(0.14)));
  const hale = smoothstep(0.04, 0.45, y1.z.add(kemir.mul(1.2))).mul(smoothstep(0.02, 0.3, y1.z)).mul(oneMinus(camG));
  const sicrama = smoothstep(0.55, 0.62, nt.b.add(ince2.b.sub(0.5).mul(0.5)));
  c = mix(c, vec3(0.46, 0.27, 0.11), hale.mul(sicrama.mul(0.55).add(0.4)));
  c = mix(c, mix(vec3(0.13, 0.048, 0.008), vec3(0.36, 0.17, 0.035), smoothstep(0.25, 0.75, nt.b.mul(0.6).add(ince2.g.mul(0.4)))), camG);
  const cakil = mix(toprak.mul(1.2), vec3(0.2, 0.18, 0.165), ince2.b);
  c = mix(c, cakil, inceK.mul(smoothstep(0.46, 0.62, ince2.r.mul(0.6).add(ince.b.mul(0.45)))).mul(0.85));
  c = mix(c, vec3(0.42, 0.43, 0.46), sehir.mul(ez).mul(smoothstep(0.35, 0.75, ince.g)).mul(0.62)); // kirli şehir karı
  c = mix(c, vec3(0.2, 0.19, 0.19), sehir.mul(ez).mul(smoothstep(0.5, 0.72, ince2.r.mul(0.55).add(cig.b.oneMinus().mul(0.5)))).mul(0.55)); // kum ve sulu kar lekeleri
  // Tekerlek/kızak hattı şehirde ıslak asfalta açılır
  const hat = oneMinus(smoothstep(0.25, 0.62, abs(abs(u).sub(0.85)))).mul(sehir).mul(smoothstep(0.36, 0.5, texture(g, vec2(u.div(9), s.div(31))).r));
  c = mix(c, vec3(0.032, 0.034, 0.04), hat.mul(0.85).mul(oneMinus(tas)));
  const tasR = mix(vec3(0.075, 0.075, 0.085), vec3(0.2, 0.185, 0.17), ince2.b.mul(0.5).add(ns.b.mul(0.5)));
  const derz: any = oneMinus(smoothstep(0.12, 0.34, ns.b)).mul(smoothstep(0.35, 0.6, ince.b.mul(0.5).add(ince2.r.mul(0.5)))).add(oneMinus(smoothstep(0.1, 0.4, ns.b)).mul(0.22)); // derzlerde kar
  c = mix(c, mix(tasR.mul(oneMinus(oneMinus(smoothstep(0.1, 0.4, ns.b)).mul(0.5))), vec3(0.6, 0.64, 0.72), derz.mul(0.8)), tas);
  const buzR = mix(vec3(0.11, 0.24, 0.32), vec3(0.42, 0.56, 0.66), smoothstep(0.35, 0.75, texture(g, p.xz.div(vec2(9, 5))).r)).add(oneMinus(smoothstep(0, 0.02, abs(texture(g, p.xz.div(6.1)).g.sub(0.5)))).mul(0.28));
  c = mix(c, buzR, buz);
  // İz çukuru mavimsi ve koyu, kenara atılan kar açık; kabuk sırtı sıcak, etek gölgesi soğuk
  const cukurI = i1.b.mul(iz1).max(i2.b.mul(iz2)), kenarI = i1.a.mul(iz1).max(i2.a.mul(iz2));
  c = c.mul(mix(vec3(1), vec3(0.66, 0.74, 0.88), cukurI.mul(0.85))).add(vec3(0.07, 0.065, 0.055).mul(kenarI));
  const kbKenar = kb.a.mul(oneMinus(kb.a)).mul(4);
  c = c.mul(mix(vec3(1), vec3(1.05, 1.02, 0.98), kb.a.mul(kabukK))).mul(mix(vec3(1), vec3(0.66, 0.76, 0.95), kbKenar.mul(kabukK)));
  c = c.mul(mix(vec3(1), vec3(0.7, 0.79, 0.95), smoothstep(0.62, 0.95, t).mul(dalgaK)));
  // İnce tane
  c = c.mul(mix(float(1), nn.b.mul(0.22).add(0.89), oneMinus(smoothstep(3, 14, uz)).mul(yumus)));
  c = mix(c, mix(vec3(0.035, 0.04, 0.012), vec3(0.2, 0.09, 0.025), ince2.b.sub(0.3).mul(2.5).clamp(0, 1)), igne.mul(0.75));
  c = mix(c, vec3(0.1, 0.085, 0.07), kum.mul(0.85));
  c = mix(c, vec3(0.2, 0.22, 0.26), sulu.mul(0.6));
  // Rampa dudağı: pist boyasıyla keskin çizgiler (dudakta kalın, gerisinde ince) ve ileriyi gösteren iki ok. Soluk yıkama uzaktan pembe leke oluyordu.
  let boya: any = float(0);
  const serit = (a: any, bas: number, son: number) => smoothstep(bas - 0.04, bas + 0.04, a).mul(oneMinus(smoothstep(son - 0.04, son + 0.04, a)));
  for (const rp of RAMPALAR) {
    const m2 = s.sub(rp.s), yanal = abs(u.sub(rp.u)), ok = m2.add(yanal.mul(0.8));
    const cizgi = max(serit(m2, -0.5, 0), serit(m2, -1, -0.8)).mul(serit(yanal, -1, rp.en / 2 - 0.1));
    const oklar = max(serit(ok, -2.15, -1.8), serit(ok, -3.25, -2.9)).mul(serit(yanal, -1, Math.min(0.95, rp.en * 0.36)));
    boya = max(boya, max(cizgi, oklar));
  }
  boyaM = boya;
  c = mix(c, vec3(0.85, 0.2, 0.0).mul(nn.b.mul(0.3).add(0.85)), boya.mul(0.96));
  m.colorNode = c;
  // --- Pürüzlülük ---
  let r: any = mix(float(0.86), float(0.62), ez); r = mix(r, 0.13, buz); r = mix(r, ince2.r.mul(0.35).add(0.58), cam); r = mix(r, 0.36, tas.mul(oneMinus(derz))); r = mix(r, 0.16, hat.mul(oneMinus(tas)));
  r = mix(r, 0.52, kb.a.mul(kabukK).mul(0.8)); r = mix(r, 0.18, sulu.mul(0.85));
  m.roughnessNode = r; m.metalness = 0; m.specularIntensityNode = mix(float(0.35), 1, max(max(buz, tas), max(hat, sulu)));
  // --- Yüzey altı: eğik ışıkta gölge kenarına sızan mavi; güneşe bakınca hafif geçirgenlik ---
  const V = normalize(cameraPosition.sub(p)), L = A.gunesYon, saf = oneMinus(max(max(cam, tas), max(buz, hat)));
  const sar: any = clamp(dot(n, L).add(0.35).div(1.35), 0, 1).sub(clamp(dot(n, L), 0, 1)).max(0);
  const ileri: any = pow(max(dot(V.negate(), L), 0), 5);
  const sss = (vec3(0.2, 0.42, 0.85) as any).mul((A.gokUst as any).add(A.ufuk.mul(0.35))).mul(oneMinus(cukur)).mul(0.42).add((A.gunesRenk as any).mul(vec3(0.6, 0.75, 1)).mul(sar.mul(0.1).add(ileri.mul(sar).mul(0.4))).mul(oneMinus(A.gece)));
  const par = parilti(p, uz).mul(karAyar.parilti).mul(oneMinus(A.gece.mul(0.8)));
  m.emissiveNode = sss.mul(saf).mul(oneMinus(boyaM.mul(0.85))).add(A.gunesRenk.mul(par.mul(4)).mul(saf).mul(toz.mul(0.7).add(0.3)).mul(clamp(dot(N, L).mul(8), 0, 1)));
  return m;
}
