import { uniform } from 'three/tsl';
import { A } from '../render/atmosfer';
import { ortakGurultu } from '../render/dokular';
import { desenDoku, KILIM_BOY, kilimDoku, stilPisir } from './izstildoku';
import { T, U } from './ortak';
const { abs, atan, cameraViewMatrix, cos, cross, dFdx, dFdy, dot, exp, float, floor, Fn, fract, If, length, log2, Loop, max, min, mix, normalize, positionView, pow, select, sin, smoothstep, step, struct, texture, vec2, vec3, vec4 } = T;

/** Sıra izStilNo değeridir; kimlikler atölye ile ortaktır. */
export const IZ_STILLERI = ['klasik', 'kilim', 'kristal', 'altin', 'kiraz', 'koz', 'kuzey', 'yildiz'] as const;
/** Etkin stil. Uniform olduğu için stil değişince gölgelendirici yeniden derlenmez. */
export const izStilNo: any = uniform(0);
export function izStilSec(id: string) { izStilNo.value = Math.max(0, (IZ_STILLERI as readonly string[]).indexOf(id)); stilPisir(id); }
/** Hepsi düğüm. m: iz boyunca metre, u: -1..1 iz eni, yas: sn, kayma: 0..1, yer: dünya konumu (vec3) */
export interface IzGirdi { m: any; u: any; yas: any; kayma: any; yer: any }
/** renk: kar rengine karışan vec4 (a örtme oranı), isik: güneşten bağımsız parıltı (vec3) */
export interface IzCikti { renk: any; isik: any }

const Cikti = struct({ renk: 'vec4', isik: 'vec3' }, 'IzStil');
const ters = (x: any) => float(1).sub(x), can = (x: any, g: any) => { const q = x.div(g).toVar(); return exp(q.mul(q).negate()); };
/** Tam sayı hücreden dört rastgele. Hücre 1024'te sarılır, uzun koşuda duyarlılık bozulmaz. */
const kar4 = (c: any, tohum: any) => {
  const s = c.sub(floor(c.div(1024)).mul(1024)).add(tohum), a = fract(vec4(s, s).mul(vec4(0.1031, 0.103, 0.0973, 0.1099))).toVar(), b = a.add(dot(a, a.wzxy.add(33.33))).toVar();
  return fract(b.xxyz.add(b.yzzw).mul(b.zywx)).toVar();
};
const don = (q: any, a: number) => { const c = Math.cos(a), s = Math.sin(a); return vec2(q.x.mul(c).sub(q.y.mul(s)), q.x.mul(s).add(q.y.mul(c))); };
/** Kor rengi: koyu kızıl, turuncu, en sıcakta sarıya döner */
const korRengi = (t: any) => vec3(smoothstep(0.1, 0.75, t).mul(1.75), pow(t.max(0), 2.8).mul(0.62), pow(t.max(0), 5).mul(0.1));

/** Karın üstüne işlenen stil. iz.ts malzemesinin içinden bir kez çağrılır. Desenler iz düzleminde metre ölçülüdür; dünya konumu kameraya çekildiği için kullanılmaz. */
export function izStili(i: IzGirdi): IzCikti {
  const gd = ortakGurultu(), dk = desenDoku(), kl = kilimDoku();
  const sonuc = Fn(() => {
    const C = vec3(0).toVar(), K = float(0).toVar(), I = vec3(0).toVar(); // C: K ile çarpılmış renk
    If(izStilNo.greaterThan(0.5), () => {
      const u = i.u.toVar(), a = abs(u).toVar(), kay = i.kayma.toVar(), yas = i.yas.max(0).toVar(), en = mix(float(0.435), 0.68, kay).toVar(), p = vec2(i.m, u.mul(en)).toVar();
      // İz düzleminin eksenleri görüş uzayında; gx, gy bir pikselin iz üzerindeki adımı (m)
      const dx = dFdx(positionView).toVar(), dy = dFdy(positionView).toVar(), xx = dot(dx, dx).toVar(), xy = dot(dx, dy).toVar(), yy = dot(dy, dy).toVar();
      const egim = (q: any) => { const x = dFdx(q), y = dFdy(q); return dx.mul(x.mul(yy).sub(y.mul(xy))).add(dy.mul(y.mul(xx).sub(x.mul(xy)))); };
      const N = normalize(cross(dx, dy)).toVar(), eW = normalize(egim(u).add(dx.mul(1e-12))).toVar(), e0 = cross(N, eW).toVar(), eM = e0.mul(select(dot(e0, egim(i.m)).lessThan(0), -1, 1)).toVar();
      const gx = vec2(dot(dx, eM), dot(dx, eW)).toVar(), gy = vec2(dot(dy, eM), dot(dy, eW)).toVar(), lx = length(dx).toVar(), ly = length(dy).toVar(), px = max(lx, ly).toVar(), p0 = min(min(lx, ly), length(positionView).mul(0.0025)).toVar(), po = lx.mul(ly).sqrt().toVar();
      const V = normalize(positionView).toVar(), L = cameraViewMatrix.mul(vec4(A.gunesYon, 0)).xyz.toVar(), gun = normalize(vec2(dot(L, eM), dot(L, eW)).add(1e-5)).toVar();
      const oku = (x: number, y: number, kx = 0, ky = 0) => { const s = vec2(x, y); return texture(gd, p.mul(s).add(vec2(kx, ky))).grad(gx.mul(s), gy.mul(s)); };
      const n1 = oku(0.87, 1.21).toVar(), n2 = oku(3.7, 4.3, 0.31, 0.17).toVar();
      const sinir = a.add(n1.g.sub(0.5).mul(0.6)).add(n2.g.sub(0.5).mul(0.25)).toVar(), uc = ters(smoothstep(0.9, 1, a)).toVar(), kenar = ters(smoothstep(mix(float(0.55), 0.74, kay), 1, sinir)).mul(uc).toVar();
      const kat = (c: any, al: any) => { const q = al.toVar(); C.assign(mix(C, c, q)); K.assign(K.add(ters(K).mul(q))); };

      If(izStilNo.lessThan(1.5), () => { // kilim
        const s = vec2(float(1 / KILIM_BOY), float(0.5).div(en)).toVar(), uv = vec2(p.x.div(KILIM_BOY), u.mul(0.5).add(0.5)).add(n2.gr.sub(0.5).mul(vec2(0.008, 0.017))).toVar();
        const cek = (q: any) => texture(kl, q).grad(gx.mul(s), gy.mul(s)), k = cek(uv).toVar(), top = k.r.add(k.g).add(k.b).toVar(), kab = cek(uv.add(gun.mul(s).mul(0.008))).a.sub(k.a).mul(uc).toVar();
        // Abraş: kök boyanın sıra sıra değişen tonu
        const abras = oku(0.61, 0.013, 0.4, 0.3).g.mul(0.9).add(0.55), asin = smoothstep(0.3, 0.52, n1.r.mul(0.5).add(n1.b.mul(0.5)));
        const boya = vec3(0.36, 0.014, 0.012).mul(k.r).add(vec3(0.74, 0.35, 0.035).mul(k.g)).add(vec3(0.01, 0.03, 0.14).mul(k.b)).div(top.max(0.01));
        kat(boya.mul(abras).mul(n2.b.mul(0.6).add(0.7)), top.min(1).mul(kenar.mul(0.45).add(uc.mul(0.55))).mul(mix(float(0.7), 0.88, asin)).mul(n2.a.mul(0.16).add(0.86)));
        kat(vec3(0.95, 0.96, 1), kab.max(0).mul(0.4)); kat(vec3(0.1, 0.14, 0.28), kab.negate().max(0).mul(0.34));
      }).ElseIf(izStilNo.lessThan(2.5), () => { // kristal
        const D = (q: any) => texture(dk, don(q, 0.553).div(1.75)).grad(don(gx, 0.553).div(1.75), don(gy, 0.553).div(1.75)), b = D(p).toVar(), kab = D(p.add(gun.mul(0.005))).r.sub(b.r).toVar();
        const on = ters(exp(yas.mul(-4.2))).mul(1.12).toVar(), acik = smoothstep(b.g.sub(0.05), b.g.add(0.05), on), dal = smoothstep(0.02, 0.26, b.r).mul(acik).mul(ters(smoothstep(0.78, 1, sinir))).mul(uc).toVar();
        const buz = kenar.mul(smoothstep(0, 0.3, on)).toVar(), damar = ters(smoothstep(0, 0.03, abs(n1.r.sub(0.5)))).mul(ters(smoothstep(0.004, 0.02, px)));
        kat(mix(vec3(0.06, 0.24, 0.42), vec3(0.32, 0.58, 0.76), n1.g.mul(0.7).add(n2.r.mul(0.3))), buz.mul(0.74)); kat(vec3(0.82, 0.92, 0.97), damar.mul(buz).mul(0.4));
        kat(vec3(0.9, 0.96, 1).mul(kab.mul(-1.1).add(0.92).clamp(0.45, 1.1)), dal.mul(0.86));
        const cephe = can(on.sub(b.g), 0.06).mul(ters(smoothstep(0.85, 1.05, on))).mul(b.r.mul(1.4).add(0.03));
        I.assign(vec3(0.3, 0.72, 1).mul(cephe.mul(0.3).add(dal.mul(mix(float(0.05), 0.09, A.gece)))).mul(kenar));
      }).ElseIf(izStilNo.lessThan(3.5), () => { // altın
        const yog = smoothstep(0.34, 0.62, n1.g.mul(0.5).add(oku(0.33, 2.1, 0.2, 0.7).r.mul(0.5)).add(kay.mul(0.05))).mul(kenar).toVar(), esik = ters(yog.mul(0.7));
        const toz = mix(smoothstep(esik, esik.add(0.12), n2.a), yog.mul(0.62), smoothstep(0.0015, 0.005, px));
        kat(mix(vec3(0.5, 0.21, 0.015), vec3(1, 0.62, 0.11), n2.b.mul(1.4).sub(0.2).clamp(0, 1)), toz.mul(0.7));
        // Varak pulları: her pulun kendi eğimi var, yarı vektöre denk gelen parlar. Hücre boyu piksele göre iki katlı büyür.
        const H = normalize(L.sub(V)).toVar(), Hs = vec2(dot(H, eM), dot(H, eW)).div(abs(dot(H, N)).max(0.15)).toVar(), lod = log2(max(px.mul(1.1).div(0.012), 1)).toVar(), l0 = floor(lod).toVar();
        const pul = (l: any) => {
          const q = don(p, 0.7).div(T.exp2(l).mul(0.012)).toVar(), c = floor(q).toVar(), h = kar4(c, l.mul(37.1)), k = kar4(c, l.mul(37.1).add(311.7)), f = q.sub(c).sub(0.5).sub(h.xy.sub(0.5).mul(0.4)), r = h.z.mul(0.24).add(0.2);
          const v = ters(smoothstep(r.sub(0.12), r.add(0.12), length(f.mul(vec2(1, k.w.mul(1.1).add(1)))))).mul(step(h.w, yog.mul(0.8))).toVar(), e = k.xy.sub(0.5).mul(2.4).sub(Hs).toVar();
          const goz = pow(sin(U.saat.mul(k.x.mul(2.5).add(1)).add(k.z.mul(50))).mul(0.5).add(0.5), 6).mul(step(0.9, k.w)); return vec3(v, v.mul(exp(dot(e, e).mul(-14)).add(goz.mul(0.5)).min(1)), k.z);
        };
        const w = mix(pul(l0), pul(l0.add(1)), fract(lod)).toVar();
        kat(mix(vec3(0.34, 0.13, 0.01), vec3(1, 0.7, 0.2), w.z.mul(0.75).add(w.y).clamp(0, 1)), w.x.mul(0.85));
        I.assign(vec3(1, 0.66, 0.24).mul(w.y).mul(mix(float(2.6), 1.3, A.gece)).mul(ters(smoothstep(0.02, 0.07, px).mul(0.8))).add(C.mul(vec3(1, 0.62, 0.2)).mul(0.16)));
      }).ElseIf(izStilNo.lessThan(4.5), () => { // kiraz
        const doluluk = ters(smoothstep(0.35, 1, a.add(n1.r.sub(0.5).mul(0.9)))).mul(0.64).add(0.1).mul(uc).mul(kay.mul(0.25).add(0.9)).toVar();
        const yaprak = (boy: number, uz: number, aci: number, tohum: number, cicek: boolean) => {
          const q = don(p, aci).div(boy).toVar(), c = floor(q).toVar(), h = kar4(c, tohum), k = kar4(c, tohum + 511.3), t = h.z.mul(6.2832), ct = cos(t).toVar(), st = sin(t).toVar(), dd = (v: any) => vec2(v.x.mul(ct).sub(v.y.mul(st)), v.x.mul(st).add(v.y.mul(ct)));
          const bo = k.y.mul(0.35).add(0.8).mul(uz).toVar(), f = dd(q.sub(c).sub(0.5).sub(h.xy.sub(0.5).mul(cicek ? 0.25 : 0.42)).mul(boy)).div(bo).toVar(), g = dd(don(gun, aci)).toVar(), aa = po.div(bo).mul(0.8).max(0.03).toVar();
          const sekil = (v: any) => { const x = cicek ? v : v.add(vec2(0.5, 0)), t0 = atan(x.y, x.x), t1 = cicek ? fract(t0.div(1.25664).add(0.5)).sub(0.5).mul(1.25664).toVar() : t0.toVar(), ro = length(x).toVar(); return vec3(ro.sub(pow(cos(t1.mul(cicek ? 2.35 : 2.2)).max(0.001), 0.36).mul(ters(exp(t1.mul(t1).mul(-110)).mul(0.2))).mul(cicek ? 0.5 : 1)), ro.mul(cicek ? 2 : 1), t1); };
          const s = sekil(f).toVar(), var_ = step(h.w, doluluk).toVar(), uzak = smoothstep(uz * 0.3, uz * 0.8, px).toVar(), ort = doluluk.mul(((cicek ? 0.5 : 0.42) * uz * uz) / (boy * boy));
          const golge = ters(smoothstep(aa.negate(), aa.add(0.14), sekil(f.add(g.mul(0.16))).x)).mul(var_).mul(ters(uzak)), maske = mix(ters(smoothstep(aa.negate(), aa, s.x)).mul(var_), ort, uzak);
          const ton = mix(mix(vec3(1, 0.5, 0.62), vec3(1, 0.77, 0.83), k.x), vec3(0.9, 0.26, 0.42), smoothstep(0.78, 0.95, k.z)), dip = mix(vec3(0.9, 0.24, 0.4), ton, smoothstep(0.05, 0.55, s.y));
          let r: any = dip.mul(dot(normalize(f.add(1e-4)), g).mul(length(f)).mul(0.5).add(0.94)).mul(sin(s.z.mul(26)).mul(0.035).add(1)); if (cicek) r = mix(r, vec3(0.9, 0.5, 0.1), ters(smoothstep(0.1, 0.2, s.y)));
          kat(vec3(0.1, 0.14, 0.3), golge.mul(0.27)); kat(r, maske.mul(0.86));
        };
        yaprak(0.088, 0.044, 0.4, 7, false); yaprak(0.115, 0.06, 1.3, 61, false); yaprak(0.16, 0.076, 2.2, 133, false); yaprak(0.27, 0.125, 0.85, 211, true); I.assign(C.mul(vec3(1, 0.6, 0.7)).mul(0.1));
      }).ElseIf(izStilNo.lessThan(5.5), () => { // köz
        const D = (q: any, b: number, r: number) => texture(dk, don(q, r).div(b)).grad(don(gx, r).div(b), don(gy, r).div(b)), b = D(p, 1.35, 0.553).toVar(), b2 = D(p, 0.52, 1.31).b, id = b.a, pl = b.b.add(n2.b.sub(0.5).mul(0.24)).clamp(0, 1).toVar();
        // Kenarda plakalar tek tek eksilir, sınır düz çizgi olmaz
        const var_ = ters(smoothstep(-0.03, 0.05, a.add(id.sub(0.5).mul(0.3)).add(n2.g.sub(0.5).mul(0.2)).sub(mix(float(0.62), 0.74, kay)))).mul(uc).toVar();
        const isi = exp(yas.div(id.mul(2.4).add(1.1)).negate()).toVar(), nefes = sin(U.saat.mul(1.6).add(id.mul(23)).add(n1.r.mul(9))).mul(0.09).add(0.91);
        const catlak = exp(pl.mul(-10)).add(exp(b2.mul(-14)).mul(0.32)).toVar(), sicak = isi.mul(nefes).mul(catlak.mul(0.85).add(smoothstep(0.3, 0.75, n1.b).mul(0.26)).add(id.mul(id).mul(0.22)).add(0.05)).clamp(0, 1.05).toVar();
        const kul = smoothstep(1, 6.5, yas.add(n1.g.mul(4)).add(id.mul(2)).sub(2)).mul(n2.g.mul(0.7).add(0.45)).clamp(0, 1);
        kat(vec3(0.1, 0.11, 0.17), ters(smoothstep(0.5, 1, sinir)).mul(uc).mul(0.3)); kat(mix(vec3(0.026, 0.021, 0.021), vec3(0.4, 0.385, 0.38), kul).mul(pl.mul(0.8).add(0.5)), var_.mul(0.85));
        const isinma = vec3(1, 0.24, 0.04).mul(ters(var_)).mul(isi).mul(ters(smoothstep(0.5, 1, a))).mul(n2.g.mul(0.5).add(0.1));
        I.assign(korRengi(sicak).mul(var_).mul(mix(float(0.9), 0.65, A.gece)).add(isinma.mul(0.7)));
      }).ElseIf(izStilNo.lessThan(6.5), () => { // kuzey ışığı
        const t = U.saat, isik = vec3(0).toVar(), top = float(0).toVar();
        const perde = (tohum: number, yon: number, hiz: number, kuv: number) => {
          const c = sin(p.x.mul(0.83).add(t.mul(0.4 * hiz)).add(tohum)).mul(0.24).add(sin(p.x.mul(2.07).sub(t.mul(0.29 * hiz)).add(tohum * 2.3)).mul(0.1)).mul(kay.mul(0.4).add(1)).add(yon), v = u.sub(c).toVar();
          const s = vec2(1.35, 0.07), r = texture(gd, vec2(p.x, v).mul(s).add(vec2(tohum, t.mul(0.011 * hiz)))).grad(gx.mul(s), gy.mul(s)).toVar(), isin = r.g.mul(0.65).add(r.b.mul(0.35)).toVar();
          const e = smoothstep(-0.16, 0.06, v).mul(exp(v.max(0).div(isin.mul(1.1).sub(0.18).max(0.06)).negate())).mul(smoothstep(0.24, 0.66, isin).mul(0.65).add(0.3)).mul(kuv).toVar();
          isik.addAssign(mix(vec3(0.06, 0.8, 0.42), vec3(0.36, 0.13, 0.95), smoothstep(0.08, 0.62, v)).add(vec3(0.7, 0.08, 0.4).mul(can(v.add(0.03), 0.045)).mul(0.5)).mul(e)); top.addAssign(e);
        };
        perde(1.7, -0.46, 1, 0.9); perde(4.9, 0.12, 0.7, 0.6);
        const tane = n2.b.mul(0.9).add(n2.a.mul(0.3)).add(0.42).toVar(), k = top.min(1).mul(uc).toVar();
        kat(vec3(0.03, 0.07, 0.15), kenar.mul(0.62)); kat(isik.div(top.max(0.02)).mul(0.8).add(0.06), k.mul(0.5)); I.assign(isik.mul(tane).mul(uc).mul(mix(float(0.5), 0.85, A.gece)));
      }).Else(() => { // yıldız
        const bul = smoothstep(0.34, 0.68, n1.r.mul(0.55).add(oku(0.41, 1.9, 0.6, 0.2).g.mul(0.45))).toVar(), sam = can(u.add(n1.g.sub(0.5).mul(0.7)), 0.42).mul(bul).toVar();
        kat(mix(vec3(0.012, 0.022, 0.085), vec3(0.06, 0.05, 0.18), bul), kenar.mul(bul.mul(0.08).add(0.77)));
        const yildiz = (boy: number, r0: number, oran: number, tohum: number, komsu: number, isin: number) => {
          const q = don(p, tohum * 0.37).div(boy).toVar(), c0 = floor(q).toVar(), top = vec3(0).toVar();
          Loop(komsu, ({ i: s }: any) => {
            const c = komsu > 1 ? c0.add(vec2(float(s).sub(floor(float(s).div(2)).mul(2)), floor(float(s).div(2)))).sub(step(fract(q), vec2(0.5))) : c0, h = kar4(c, tohum), dl = don(c.add(0.5).add(h.xy.sub(0.5).mul(0.55)).sub(q).mul(boy), -tohum * 0.37).toVar();
            // Yıldız ekrana dönüktür: eğik bakışta yere yapışık elips olmaz. Tam dönük değil, yoksa sırtın yan yüzünde bütün hücreyi doldurur
            const D = eM.mul(dl.x).add(eW.mul(dl.y)).toVar(), k = D.sub(V.mul(dot(D, V).mul(0.72))).toVar(), d = length(k), r = max(h.z.mul(h.z).mul(1.1).add(0.55).mul(r0), p0.mul(0.8)).toVar(), g = min(r0, r).div(r).pow(1.5);
            let e: any = exp(d.div(r).pow(2).negate()).add(exp(d.div(r).mul(-0.75)).mul(0.16)); if (isin) { const x = abs(k.x), y = abs(k.y); e = e.add(exp(x.div(r).mul(-0.42)).mul(exp(y.div(r).mul(-3.2))).add(exp(y.div(r).mul(-0.42)).mul(exp(x.div(r).mul(-3.2)))).mul(isin)); }
            const kirp = sin(U.saat.mul(h.z.mul(3.4).add(1.3)).add(h.x.mul(40))).mul(0.24).add(0.76), renk = mix(vec3(0.62, 0.76, 1), vec3(1, 0.86, 0.6), smoothstep(0.35, 0.9, h.y));
            top.addAssign(renk.mul(e).mul(g).mul(kirp).mul(step(h.w, kenar.mul(sam.mul(0.5).add(0.6)).mul(oran))));
          });
          return top;
        };
        const y = yildiz(0.03, 0.0016, 0.42, 3, 1, 0).add(yildiz(0.095, 0.0036, 0.5, 17, 1, 0).mul(1.7)).add(yildiz(0.27, 0.0085, 0.75, 29, 4, 0.36).mul(2.2));
        I.assign(y.min(vec3(2.6)).add(vec3(0.4, 0.42, 0.85).mul(sam.mul(sam)).mul(0.16).mul(kenar)).add(vec3(0.9, 0.55, 0.6).mul(pow(sam, 4)).mul(0.07).mul(kenar)));
      });
      // u kırpıldığı yerde desen enine uzar; orada stil hiç yok
      const ic = a.lessThan(0.998); C.divAssign(K.max(1e-4)); K.assign(select(ic, K.min(0.85), 0)); I.assign(select(ic, I, vec3(0)));
    });
    return Cikti(vec4(C, K), I);
  })();
  return { renk: sonuc.get('renk'), isik: sonuc.get('isik') };
}
