import * as THREE from 'three/webgpu';
import { abs, atan, attribute, cameraPosition, clamp, cross, dFdx, dFdy, dot, float, fract, mix, normalize, normalWorldGeometry, oneMinus, positionWorld, pow, select, smoothstep, texture, uniform, varying, vec2, vec3 } from 'three/tsl';
import { A } from '../render/atmosfer';
import type { Kaplama } from './malzeme';
import { dokuAc, tuvalAc } from './stil-boya';
import { KUMASLAR } from './stil-mont-cizim';
import { KOL, MONT } from './stil-olcu';

/** renk: düz kumaş; desenliler KUMASLAR'dan çizilir. lastik: bilek ve etek örgüsü. dokuma: ince doku katmanı (0 naylon, 3 yün) */
const MONTLAR: Record<string, { renk?: string; lastik: string; puruz: number; dokuma?: number; tuy?: number; janjan?: number }> = {
  kizil: { renk: '#a51c18', lastik: '#3b1412', puruz: 0.5 }, cam: { renk: '#1d5a40', lastik: '#15291f', puruz: 0.86, dokuma: 3, tuy: 1.3 }, buz: { renk: '#84c4e0', lastik: '#2a4866', puruz: 0.44, tuy: 1.2, janjan: 0.3 },
  cizgili: { lastik: '#4a1b17', puruz: 0.6 }, fosfor: { lastik: '#1a2028', puruz: 0.54, tuy: 0.7 }, kilim: { lastik: '#2b1613', puruz: 0.93, dokuma: 3, tuy: 1.5 }, aksam: { lastik: '#2f2253', puruz: 0.4, tuy: 1.2, janjan: 1 },
};
export function montKur(): { kaplama: Kaplama; sec(id: string): void } {
  const sayi = () => uniform(0) as any, U = { etkin: sayi(), desen: sayi(), puruz: sayi(), dokuma: sayi(), tuy: sayi(), janjan: sayi() }, renk = uniform(new THREE.Color()) as any, lastikR = uniform(new THREE.Color()) as any, resim = dokuAc(MONT.en, MONT.boy, THREE.SRGBColorSpace);
  const kaplama: Kaplama = (y) => {
    const d1 = attribute('_dikis', 'vec4') as any, d2 = attribute('_dikis2', 'vec4') as any, ac = vec2((255 * 256) / 65535, 255 / 65535), olcu = varying(vec3(dot(d1.xy, ac).mul(13).sub(2), dot(d1.zw, ac).mul(13).sub(3), dot(d2.xy, ac).sub(0.5).mul(0.4))) as any, govde = olcu.x, kolB = olcu.y, ev = olcu.z;
    const E = (select(y.kat.lessThan(0.5).and(y.mal2.y.greaterThan(0.9)), 1, 0) as any).mul(U.etkin).toVar(), kol = ev.greaterThan(0), v = (a: readonly number[]) => vec3(a[0], a[1], a[2]) as any, p = y.pg, sag = p.x.greaterThan(0);
    // Kolun çevre açısı bükülen eksene göre ölçülür; dikiş koltuk altına, gövdeninki sağ kolun altına düşer
    const q = vec3(abs(p.x), p.y, p.z), a = q.sub(v(KOL.omuz)) as any, b = q.sub(v(KOL.dirsek)) as any, e = clamp(dot(b, v(KOL.orta)).mul(10).add(0.5), 0, 1) as any, ek = normalize(mix(v(KOL.ust), v(KOL.alt), e) as any) as any, sk = mix(dot(a, v(KOL.ust)), dot(b, v(KOL.alt)).add(KOL.ustBoy), e) as any;
    const m = mix(a.sub(v(KOL.ust).mul(dot(a, v(KOL.ust)))), b.sub(v(KOL.alt).mul(dot(b, v(KOL.alt)))), e) as any, f1 = normalize(v(KOL.cevre).sub(ek.mul(dot(v(KOL.cevre), ek)))) as any, f2 = cross(ek, f1) as any, tur = 1 / (2 * Math.PI);
    const u0 = fract(atan(dot(m, f1), dot(m, f2)).mul(tur).add(0.75)) as any, uK = select(sag, u0, u0.oneMinus()) as any, uG = fract(float(0.25).sub(atan(p.x, p.z.negate()).mul(tur))) as any, boyut = vec2(MONT.en, MONT.boy);
    const yer = select(kol, vec2((select(sag, MONT.sagKol[0], MONT.solKol[0]) as any).add(clamp(uK.mul(512), 1, 511)), kolB.sub(MONT.kolUst).mul(MONT.bogum)), vec2(clamp(uG.mul(1024), 1, 1023), float(MONT.govdeUst).sub(govde).mul(MONT.bogum))) as any;
    // Türev elle: çevre kapanırken ve kol evinde sıçrayan koordinat en küçük mip'i seçmesin
    const tam = (d: any) => d.sub(d.round()), egim = (D: any) => (select(kol, vec2(tam(D(uK)).mul(512), D(kolB).mul(MONT.bogum)), vec2(tam(D(uG)).mul(1024), D(govde).mul(-MONT.bogum))) as any).div(boyut);
    const s = (texture(resim, yer.div(boyut)) as any).grad(egim(dFdx), egim(dFdy)), iz = s.a.mul(2), yansit = clamp(oneMinus(iz), 0, 1).mul(U.desen).toVar() as any, parlak = clamp(oneMinus(abs(iz.sub(1))), 0, 1).mul(U.desen).toVar() as any;
    // Pişmiş hardal kumaştan yalnız ışığı al: dikiş gölgesi, kapitone, kir ve solma yeni kumaşa geçer
    const L = (c: any) => dot(c, vec3(0.2126, 0.7152, 0.0722)) as any, ham = y.taban, lastik = select(kol, smoothstep(KOL.boy - 0.055, KOL.boy - 0.035, sk), oneMinus(smoothstep(0.905, 0.925, p.y))) as any, isik = clamp(L(ham).div(pow(mix(float(0.615), 0.3, lastik), 2.2)), 0, 2).toVar() as any;
    const nv = abs(dot(normalWorldGeometry, positionWorld.sub(cameraPosition).normalize())) as any, kumas = mix(renk, s.rgb, U.desen), don = pow(oneMinus(nv), 1.6).mul(U.janjan), yeni = mix(mix(kumas, kumas.mul(vec3(1.3, 0.74, 1.35)).add(vec3(0.05, 0.01, 0.07)), don), lastikR, lastik.mul(0.92)).mul(isik) as any;
    const solma = clamp(ham.b.div(max0(ham.r)).sub(0.03).mul(2.2), 0, 0.5).mul(oneMinus(lastik)).mul(oneMinus(parlak)), fermuar = select(kol.not().and(p.z.lessThan(-0.02)).and(p.y.lessThan(1.57)), pow(abs(p.x).div(0.0085), 4).negate().exp(), 0) as any;
    return {
      taban: mix(ham, mix(mix(yeni, vec3(L(yeni)).mul(1.1), solma), mix(ham, vec3(L(ham)), 0.55), fermuar), E),
      dokuma: select(E.greaterThan(0.5), U.dokuma, y.kat), puruz: mix(y.mal.x, mix(U.puruz, 0.34, yansit), E), tuy: mix(float(1), U.tuy.mul(oneMinus(yansit.mul(0.7))), E),
      // Yansıtıcı şerit ışığı geldiği yöne geri verir: mavi saatte kendiliğinden parlar; neon boya gökten aldığını sarıya çevirir
      isik: s.rgb.mul(parlak.mul(mix(float(0.24), 0.2, A.gece as any))).add(vec3(0.82, 0.9, 1).mul(yansit).mul((A.gece as any).mul(0.55).add(0.03)).mul(pow(nv, 0.7)).mul(y.gur.g.mul(0.8).add(0.6))).mul(isik).mul(E),
    };
  };
  let T: CanvasRenderingContext2D[] | null = null;
  const sec = (id: string) => {
    const t = MONTLAR[id]; U.etkin.value = t ? 1 : 0; if (!t) return; U.desen.value = t.renk ? 0 : 1; U.puruz.value = t.puruz; U.dokuma.value = t.dokuma ?? 0; U.tuy.value = t.tuy ?? 1; U.janjan.value = t.janjan ?? 0; lastikR.value.set(t.lastik); renk.value.set(t.renk ?? '#fff'); if (t.renk) return;
    T ??= [0, 1].map(() => tuvalAc(MONT.en, MONT.boy)); const [r, z] = T; for (const c of T) { c.fillStyle = '#000'; c.fillRect(0, 0, MONT.en, MONT.boy); } KUMASLAR[id]({ r, iz: z });
    const R = r.getImageData(0, 0, MONT.en, MONT.boy).data, Z = z.getImageData(0, 0, MONT.en, MONT.boy).data, o = resim.image.data as Uint8Array; o.set(R); for (let i = 0; i < o.length; i += 4) o[i + 3] = 255 - Math.max(Z[i], Z[i + 1] >> 1); resim.needsUpdate = true;
  };
  return { kaplama, sec };
}
const max0 = (v: any) => v.max(0.01);
