import * as THREE from 'three/webgpu';
import * as TSL from 'three/tsl';
import { A, gokRengi } from '../render/atmosfer';
import { ortakGurultu } from '../render/dokular';
import { K, yapiDokulari, type YapiDokulari } from './dokular';

// TSL tipleri uzun ifadelerde yetersiz kaldığı için gevşek kullanılır
const { abs, attribute, cameraPosition, cameraWorldMatrix, clamp, cross, dot, exp, float, floor, fract, max, min, mix, normalize, normalMap, normalWorldGeometry, oneMinus, positionLocal, positionWorld, pow, reflect, select, sin, smoothstep, sqrt, step, texture, uniform, uv, varying, vec2, vec3 } = TSL as any;

/** k.gece'nin kopyası; bütün yapı ışıkları bunu okur */
export const gece = uniform(0);
/** Açık fark sonunda istasyon pencereleri tek tek söner: 0 hepsi yanık, 1 yalnız kapı yanık */
export const istasyonSonen = uniform(0);
let _d: YapiDokulari | null = null;
export const dokular = (boy = 512) => (_d ??= yapiDokulari(boy));

/** Bütün katı yapıların tek malzemesi: doku dizisi + kir + kar + ışıklı levha */
export function yapiMalzemesi(o: { kir?: boolean; icIsik?: any; cift?: boolean } = {}): THREE.MeshStandardNodeMaterial {
  const D = dokular(), m = new THREE.MeshStandardNodeMaterial(), g = ortakGurultu();
  const renk: any = attribute('aRenk', 'vec4'), ek: any = attribute('aEk', 'vec4'), k: any = varying(ek.z).add(0.5).floor(), kk = clamp(k, 0, 8).toInt();
  const t: any = texture(D.renk, uv()).depth(kk), y: any = texture(D.yuzey, uv()).depth(kk), lv: any = texture(D.levha, uv());
  const isikli = k.greaterThan(K.ISIK - 1), levha = k.greaterThan(K.LEVHA - 1);
  let c: any = t.rgb.mul(renk.rgb), pur: any = y.z, kapanma: any = y.w;
  // Uzaktan bile düz görünmesin: iri leke
  const w = positionWorld, yatay = w.x.add(w.z), n1: any = texture(g, vec2(yatay.mul(0.11), w.y.mul(0.16))), n2: any = texture(g, vec2(yatay.mul(0.9), w.y.mul(0.07)));
  c = c.mul(n1.r.mul(0.7).add(0.65));
  const n: any = normalWorldGeometry, ust = n.y, karKat = step(4.5, k).mul(step(k, 5.5));
  if (o.kir !== false) {
    // Yağmur izi, dipte ıslaklık ve çamur, saçak altı gölge
    const iz = smoothstep(0.52, 0.8, n2.g).mul(exp(ek.y.max(0).mul(-0.45))).mul(oneMinus(abs(ust))).mul(0.5);
    c = c.mul(oneMinus(iz.mul(vec3(0.75, 0.8, 0.85))));
    const h = ek.x.max(0), kirH = exp(h.mul(-1.7)).mul(n1.g.mul(0.9).add(0.35)).clamp(0, 1).mul(oneMinus(karKat));
    c = mix(c, c.mul(vec3(0.42, 0.36, 0.3)), kirH.mul(0.8)); pur = mix(pur, float(0.5), kirH.mul(0.5));
    kapanma = kapanma.mul(oneMinus(exp(ek.y.max(0).mul(-1.5)).mul(0.62).mul(oneMinus(max(ust, 0))))).mul(oneMinus(exp(h.mul(-3)).mul(0.35)));
    // Kar sıçraması
    const sg1: any = texture(g, vec2(yatay.mul(0.23), w.y.mul(0.2))), sg2: any = texture(g, vec2(yatay.mul(1.3), w.y.mul(1.1))), sic = smoothstep(0.02, 0.42, sg1.g.mul(0.62).add(sg2.b.mul(0.55)).add(y.w.mul(0.12)).sub(0.34).sub(h.mul(1.25))).mul(oneMinus(karKat));
    // Üste bakan yüzeyde birikmiş kar
    const bir = smoothstep(0.42, 0.62, ust.add(n1.b.sub(0.5).mul(0.35)).add(y.x.sub(0.5).mul(0.2))).mul(ek.w).mul(oneMinus(karKat));
    const krm = clamp(max(sic.mul(0.85), bir.mul(1.3)), 0, 1);
    c = mix(c, vec3(0.83, 0.86, 0.9), krm); pur = mix(pur, float(0.85), krm);
  }
  c = select(isikli, select(levha, lv.rgb.mul(0.85), vec3(0.6)), c);
  m.colorNode = c; m.roughnessNode = select(isikli, float(0.45), pur); m.metalnessNode = float(0); m.aoNode = kapanma;
  const nx = y.x.mul(2).sub(1), ny = y.y.mul(2).sub(1), nz = sqrt(max(float(0.05), oneMinus(nx.mul(nx)).sub(ny.mul(ny))));
  m.normalNode = normalMap(select(isikli, vec3(0.5, 0.5, 1), vec3(nx, ny, nz).mul(0.5).add(0.5)) as any, vec2(1.15, 1.15) as any);
  const yansitici = pow(max(dot(normalize(cameraPosition.sub(w)), n), 0), 3).mul(step(renk.w, -0.5));
  let e: any = select(levha, lv.rgb.mul(max(renk.w, 0).mul(gece).add(yansitici.mul(renk.w.negate()).mul(gece.mul(0.8).add(0.25)))), select(isikli, renk.rgb.mul(renk.w).mul(gece.mul(0.96).add(0.04)), c.mul(renk.rgb).mul(max(renk.w, 0)).mul(gece)));
  // Karın içinden geçen soğuk ışık
  e = e.add(A.gokUst.mul(karKat).mul(0.05));
  if (o.icIsik) e = e.add(c.mul(o.icIsik));
  m.emissiveNode = e; if (o.cift) m.side = THREE.DoubleSide;
  return m;
}

const r4 = (t: any, a: number) => fract(sin(t.mul(127.1 + a * 31.7).add(a * 17.3)).mul(4375.85));

/** Cam: gerçek iç hacim (ışın-kutu kesişimi), perde, sıcak ışık, gök yansıması, buğu. aP = en, boy, tohum, tür (0 ev, 1 vitrin, 2 kapı, 3 istasyon) */
export function camMalzemesi(): THREE.MeshBasicNodeMaterial {
  const m = new THREE.MeshBasicNodeMaterial(), P: any = attribute('aP', 'vec4'), g = ortakGurultu();
  const en = P.x, boy = P.y, toh = P.z, tur = varying(P.w), vit = step(0.5, tur).mul(step(tur, 1.5)), ist = step(2.5, tur), kapi = step(1.5, tur).mul(step(tur, 2.5));
  const N: any = normalWorldGeometry, T: any = normalize(cross(vec3(0, 1, 0), N)), V: any = normalize(positionWorld.sub(cameraPosition));
  const ic = max(dot(V, N).negate(), 0.02), d: any = vec2(dot(V, T), V.y).div(ic);
  const U = uv(), px = U.x.sub(0.5).mul(en), denizlik = mix(float(0.92), float(0.5), max(vit, ist)), py = U.y.mul(boy).add(denizlik);
  const h1 = r4(toh, 1), h2 = r4(toh, 2), h3 = r4(toh, 3), h4 = r4(toh, 4), h5 = r4(toh, 5);
  // Oda
  const oy = max(en.mul(0.5).add(mix(float(1.1), float(0.5), vit)), 1.5), ox = h1.sub(0.5).mul(1.2).mul(oneMinus(vit)), tav = mix(float(2.55), float(3.1), max(vit, ist)), D = h2.mul(1.4).add(2.4).add(ist.mul(3));
  const sx = d.x.sign(), tx = sx.mul(oy).add(ox).sub(px).div(select(abs(d.x).lessThan(1e-4), float(1e-4), d.x)), ty = select(d.y.greaterThan(0), tav, float(0)).sub(py).div(select(abs(d.y).lessThan(1e-4), float(1e-4), d.y));
  const tt = min(min(tx, ty), D), hx = px.add(d.x.mul(tt)), hy = py.add(d.y.mul(tt)), arka = step(D.sub(0.001), tt), yanDuvar = oneMinus(arka).mul(step(tx, ty)), yatayD = oneMinus(arka).mul(oneMinus(yanDuvar)), zemin = yatayD.mul(step(d.y, 0));
  // Duvar rengi, süpürgelik, desen
  const duvarR: any = mix(mix(vec3(0.62, 0.5, 0.33), vec3(0.42, 0.5, 0.42), step(0.45, h3)), vec3(0.6, 0.36, 0.28), step(0.78, h3));
  const yatK = select(arka.greaterThan(0.5), hx, tt), nd: any = texture(g, vec2(yatK.mul(0.3).add(toh), hy.mul(0.3)));
  let ren: any = duvarR.mul(nd.r.mul(0.5).add(0.7)).mul(step(0.12, hy).mul(0.5).add(0.5));
  ren = mix(ren, vec3(0.75, 0.72, 0.66), yatayD); ren = mix(ren, vec3(0.24, 0.12, 0.06).mul(step(0.06, fract(hx.mul(5))).mul(0.4).add(0.6)), zemin);
  // Eşya: dolap, çerçeve, kapı
  const kut = (x: any, y: any, a: any, b: any, c: any, e: any) => step(a, x).mul(step(x, b)).mul(step(c, y)).mul(step(y, e)), evi = oneMinus(vit).mul(oneMinus(ist));
  const dx = hx.sub(h4.sub(0.5).mul(1.6)); ren = mix(ren, vec3(0.13, 0.06, 0.03).mul(step(0.04, abs(fract(hx.mul(1.6)).sub(0.5))).mul(0.6).add(0.4)), kut(dx, hy, float(-0.65), float(0.65), float(0), h5.mul(0.9).add(1.0)).mul(arka).mul(evi));
  const cr = hx.sub(h5.sub(0.5).mul(1.8).add(0.5)); ren = mix(ren, mix(vec3(0.5, 0.35, 0.12), vec3(0.16, 0.26, 0.3), kut(cr, hy, float(-0.22), float(0.22), float(1.63), float(1.97))), kut(cr, hy, float(-0.27), float(0.27), float(1.58), float(2.02)).mul(arka).mul(evi));
  // Vitrin rafları ve mallar
  const raf = (x: any, y: any, s: any) => { const ry = y.mul(2.3), rx = x.mul(texture(g, vec2(ry.floor().mul(0.37), s.mul(0.013))).a.mul(5).add(4)), hc: any = texture(g, floor(vec2(rx, ry.floor().mul(7).add(s.mul(50)))).add(0.5).div(256)), dolu = step(fract(ry), hc.a.mul(0.45).add(0.4)).mul(step(0.1, fract(rx))).mul(step(0.22, r4(hc.a, 5))); const r2 = r4(hc.a, 7), mal: any = mix(mix(vec3(0.6, 0.16, 0.06), vec3(0.62, 0.42, 0.12), step(0.35, r2)), mix(vec3(0.16, 0.3, 0.2), vec3(0.6, 0.55, 0.42), step(0.8, r2)), step(0.6, r2)); const yuv = sin(fract(rx).mul(3.1416)).mul(0.75).add(0.25), etk = step(abs(fract(ry).sub(0.32)), 0.09).mul(step(0.5, r4(hc.a, 3))); return mix(vec3(0.09, 0.05, 0.03).mul(step(fract(ry), 0.08).mul(2.5).add(0.6)), mix(mal.mul(hc.a.mul(0.6).add(0.35)), vec3(0.62, 0.56, 0.42), etk).mul(yuv), dolu.mul(step(0.08, fract(ry)))); };
  const rafli = step(0.35, h3).mul(arka).add(step(h3, 0.7).mul(yanDuvar)).clamp(0, 1), rafAra = step(0.05, abs(fract(yatK.mul(0.72).add(h4)).sub(0.5)));
  ren = mix(ren, vec3(0.26, 0.13, 0.06).mul(step(0.05, fract(yatK.mul(4))).mul(0.4).add(0.6)), vit.mul(oneMinus(yatayD)).mul(step(hy, 1.1)));
  ren = mix(ren, mix(vec3(0.07, 0.04, 0.02), raf(yatK, hy, toh), rafAra), vit.mul(oneMinus(yatayD)).mul(step(hy, 2.35)).mul(step(mix(float(0), float(1.1), step(h5, 0.5)), hy)).mul(rafli));
  // Işık kaynağı: asılı lamba
  const lp = vec3(ox, mix(float(1.95), float(2.75), max(vit, ist)), D.mul(0.45)), fark = vec3(hx, hy, tt).sub(lp), uz2 = dot(fark, fark), aydin = float(1.5).div(uz2.add(0.55)).add(0.16);
  const isin = normalize(vec3(d.x, d.y, 1)), kay = vec3(px, py, 0), tl = max(dot(lp.sub(kay), isin), 0), yakin = kay.add(isin.mul(tl)).sub(lp), par = exp(dot(yakin, yakin).mul(-130)).mul(6).add(exp(dot(yakin, yakin).mul(-9)).mul(0.3)).mul(step(tl, tt.mul(isin.z.reciprocal()).add(0.2)));
  // Tek tek yanma
  const esik = h1.mul(0.5).add(0.22).mul(oneMinus(max(vit, ist))), yanar = max(step(h2, 0.76), max(vit, ist)).mul(oneMinus(kapi.mul(0.4))), yan = smoothstep(esik, esik.add(0.07), gece).mul(yanar).mul(oneMinus(smoothstep(h1.mul(0.9), h1.mul(0.9).add(0.04), istasyonSonen).mul(ist).mul(oneMinus(step(3.3, en).mul(step(3, boy))))));
  const tv = step(0.9, h4).mul(evi), sicak: any = mix(mix(mix(vec3(1, 0.33, 0.07), vec3(1, 0.46, 0.15), h5), vec3(1, 0.62, 0.3), step(0.72, h3)), vec3(0.3, 0.5, 1).mul(sin(A.zaman.mul(3).add(toh)).mul(sin(A.zaman.mul(7.3))).mul(0.25).add(0.7)), tv);
  const guc = mix(h4.mul(0.9).add(0.75), float(1.7), max(vit, ist)).mul(yan), gunduz = A.ufuk.mul(0.16);
  let icR: any = ren.mul(sicak.mul(aydin).mul(guc).mul(1.25).add(gunduz.mul(exp(tt.mul(-0.55)))));
  icR = icR.add(sicak.mul(par).mul(guc).mul(1.4));
  // Vitrin önü sergisi
  const sh = px.add(d.x.mul(0.4)), sy = py.sub(0.55).add(d.y.mul(0.4)), shh: any = texture(g, vec2(floor(sh.mul(3)).add(toh.mul(31).floor()), 3.5).div(256)), sx1 = fract(sh.mul(3)).sub(0.5).mul(2).div(shh.a.mul(0.35).add(0.5)), boyS = shh.a.mul(0.2).add(0.1).mul(mix(float(1), sqrt(oneMinus(sx1.mul(sx1)).max(0)), step(0.4, r4(shh.a, 6)))), ser = vit.mul(max(step(sy, boyS).mul(step(abs(sx1), 1)), step(sy, 0.035)));
  icR = mix(icR, mix(vec3(0.5, 0.14, 0.06), vec3(0.42, 0.32, 0.16), r4(shh.a, 2)).mul(sqrt(oneMinus(sx1.mul(sx1)).max(0.04))).mul(sin(sy.mul(70)).mul(0.12).add(0.85)).mul(sicak.mul(guc).mul(0.9).add(gunduz)), ser);
  // Perde: iki kanat + bazen yarım tül
  const cx = px.add(d.x.mul(0.11)).div(en).add(0.5), cy = U.y.add(d.y.mul(0.11).div(boy)), kv = sin(cx.mul(en).mul(46).add(sin(cx.mul(13).add(toh)).mul(2))).mul(0.5).add(0.5), acik = h3.mul(0.2).add(0.14).add(kv.mul(0.02)).add(oneMinus(cy).mul(0.05).mul(h4));
  const kanat = max(smoothstep(0, 0.012, acik.sub(cx)), smoothstep(0, 0.012, cx.sub(oneMinus(acik)))).mul(evi), tul = step(cy, 0.52).mul(step(0.5, h5)).mul(evi).mul(0.8), kapaliP = step(0.84, h3).mul(evi);
  const pR: any = mix(mix(vec3(0.7, 0.62, 0.48), vec3(0.5, 0.12, 0.08), step(0.6, h2)), vec3(0.26, 0.36, 0.28), step(0.8, h4));
  const pI = (r: any, k: number) => r.mul(kv.mul(0.55).add(0.5)).mul(sicak.mul(guc).mul(k).add(A.ufuk.mul(0.2)));
  icR = mix(icR, pI(vec3(0.8, 0.76, 0.68), 0.85), max(tul, kapaliP.mul(0.92))); icR = mix(icR, pI(pR, 0.8), kanat);
  // Doğrama çizgileri (uzaktan da okunur)
  const cz = (x: any, o: number, b: number) => oneMinus(smoothstep(b, b * 1.5, abs(x.sub(o)))), dog = max(max(cz(px, 0, 0.03), cz(U.y.mul(boy), 0, 0.045)), max(cz(U.y.sub(0.66).mul(boy), 0, 0.028), max(cz(abs(px).sub(en.mul(0.5)), 0, 0.045), cz(U.y.sub(1).mul(boy), 0, 0.045)))).mul(evi);
  icR = mix(icR, vec3(0.1, 0.075, 0.05).mul(A.ufuk.mul(0.9).add(sicak.mul(guc).mul(0.08))), dog);
  // Cam: dalgalı gök yansıması, kenar buğusu
  const dal: any = texture(g, positionWorld.xz.mul(0.35).add(positionWorld.y.mul(0.4))).xyz.sub(0.5), Ry: any = normalize(reflect(V, normalize(N.add(dal.mul(0.05)))));
  const kos = max(dot(V, N).negate(), 0), F = pow(oneMinus(kos), 5).mul(0.85).add(0.05), acikGok = smoothstep(-0.02, 0.2, Ry.y).mul(0.75).add(0.12);
  const yans = gokRengi(Ry, false).mul(acikGok).add(A.gunesRenk.mul(pow(max(dot(Ry, A.gunesYon), 0), 900)).mul(A.gunesDisk).mul(14));
  const kd = min(min(U.x, oneMinus(U.x)).mul(en), min(U.y, oneMinus(U.y)).mul(boy)), bugu = smoothstep(0.2, 0, kd.add(texture(g, U.mul(vec2(en, boy)).mul(1.7).add(toh)).g.sub(0.5).mul(0.36))).mul(0.4);
  icR = mix(icR, A.ufuk.mul(0.35).add(sicak.mul(guc).mul(0.5)), bugu.mul(oneMinus(dog)));
  m.colorNode = mix(icR, yans, F.mul(oneMinus(dog)).clamp(0, 0.75));
  return m;
}

/** Işık lekesi / hâle / koni: toplamalı. aP.w: 0 yer lekesi, 1 lamba hâlesi (kameraya döner), 2 koni, 3 ışık hüzmesi; aP.xyz renk */
export function haleMalzemesi(): THREE.MeshBasicNodeMaterial {
  const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4 });
  const P: any = attribute('aP', 'vec4'), U = uv(), tur = varying(P.w), q = U.sub(0.5).mul(2), r = q.length(), uz = positionWorld.sub(cameraPosition).length();
  // Hâle kameraya döner: dört köşe merkezdedir, normal.x yarıçaptır
  const nn: any = attribute('normal', 'vec3'), sag = cameraWorldMatrix.element(0).xyz, yuk = cameraWorldMatrix.element(1).xyz, hl = step(0.5, P.w).mul(step(P.w, 1.5));
  m.positionNode = positionLocal.add(sag.mul(q.x).add(yuk.mul(q.y)).mul(nn.x).mul(hl));
  const leke = pow(oneMinus(clamp(r, 0, 1)), 1.6), hale = pow(oneMinus(clamp(r, 0, 1)), 3).mul(0.6).add(exp(r.mul(r).mul(-60)).mul(0.7));
  const N = normalWorldGeometry, V = normalize(cameraPosition.sub(positionWorld)), koni = pow(abs(dot(N, V)), 2.2).mul(pow(U.y, 1.5)).mul(0.5);
  const huz = oneMinus(abs(q.x)).mul(pow(oneMinus(U.y), 2));
  const f = select(tur.lessThan(0.5), leke, select(tur.lessThan(1.5), hale, select(tur.lessThan(2.5), koni, huz)));
  m.colorNode = P.xyz.mul(f).mul(smoothstep(0.3, 0.8, gece)).mul(exp(uz.mul(A.sisYogun).mul(-1)));
  return m;
}

/** Rüzgârda oynayan kumaş; arkadan gelen ışığı geçirir. aEk.w = serbestlik (0 sabit kenar) */
export function kumasMalzemesi(): THREE.MeshStandardNodeMaterial {
  const m = new THREE.MeshStandardNodeMaterial({ side: THREE.DoubleSide, roughness: 0.92 }), renk: any = attribute('aRenk', 'vec4'), ek: any = attribute('aEk', 'vec4'), g = ortakGurultu();
  const z = A.zaman, f = positionLocal.x.mul(0.9).add(positionLocal.z.mul(1.3)), w = A.ruzgar.mul(0.55).add(0.45);
  const s1 = sin(z.mul(2.1).add(f)), s2 = sin(z.mul(4.7).add(f.mul(2.7)).add(positionLocal.y.mul(3))), n: any = attribute('normal', 'vec3');
  m.positionNode = positionLocal.add(n.mul(s1.mul(0.2).add(s2.mul(0.07)).add(0.09).mul(ek.w).mul(w))).add(vec3(0, abs(s1).mul(ek.w).mul(0.05), 0));
  const dk: any = texture(g, uv().mul(0.6)), dok = sin(uv().x.mul(700)).mul(sin(uv().y.mul(700))).mul(0.05).add(0.95);
  const c = renk.rgb.mul(dk.r.mul(0.5).add(0.72)).mul(dok); m.colorNode = c;
  const N: any = normalWorldGeometry, V = normalize(positionWorld.sub(cameraPosition)), ark = max(dot(V, A.gunesYon), 0);
  m.emissiveNode = c.mul(A.gunesRenk).mul(A.gunesDisk).mul(abs(dot(N, A.gunesYon)).mul(0.9).add(0.15)).mul(ark.mul(1.5).add(0.25)).add(c.mul(vec3(1, 0.55, 0.22)).mul(max(renk.w, 0)).mul(gece));
  return m;
}
