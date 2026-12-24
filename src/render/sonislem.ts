import * as THREE from 'three/webgpu';
import { clamp, dot, float, Fn, fract, length, Loop, max, mix, oneMinus, pass, pow, screenCoordinate, screenUV, sin, smoothstep, uniform, vec2, vec3, vec4 } from 'three/tsl';
import { bloom } from 'three/addons/tsl/display/BloomNode.js';
import type { Kalite } from '../contracts/sahne';
import { A } from './atmosfer';

/** Sahne -> hareket/turbo bulanıklığı + güneş huzmesi -> bloom -> renk ayarı + vurgu -> kenar karartma + gren. Ton eşleme renderer'da (AgX). */
export class SonIslem {
  boru: THREE.RenderPipeline;
  p = {
    bulanik: uniform(0), merkez: uniform(new THREE.Vector2(0.5, 0.45)), gunesEkran: uniform(new THREE.Vector2(0.5, 0.5)), huzme: uniform(0),
    doygun: uniform(1.18), sicak: uniform(new THREE.Color(1, 1, 1)), golge: uniform(new THREE.Color(0, 0, 0)), karart: uniform(0), kontrast: uniform(1.06), zaman: uniform(0), islak: uniform(0),
    turbo: uniform(0), vurus: uniform(0), // turbo 0..1 sürerken; vurus 1'den 0'a sönen kısa vurgu
  };
  private bl: any; private sahne: any;
  constructor(private r: THREE.WebGPURenderer, sahne: THREE.Scene, kam: THREE.PerspectiveCamera, kalite: Kalite) {
    this.boru = new THREE.RenderPipeline(r);
    this.sahne = pass(sahne, kam);
    this.kur(kalite);
  }
  kur(kalite: Kalite) {
    const P = this.p, sc = this.sahne, renk = sc.getTextureNode('output'), der = sc.getTextureNode('depth');
    const nB = kalite === 'dusuk' ? 4 : kalite === 'orta' ? 7 : kalite === 'yuksek' ? 9 : 14, nH = kalite === 'dusuk' ? 0 : kalite === 'orta' ? 10 : kalite === 'yuksek' ? 16 : 28;
    // Düşük kalitede turbo ve vurgu koda hiç girmez
    const ek = kalite !== 'dusuk';
    const gurultu = fract(sin(dot(screenCoordinate.xy, vec2(12.9898, 78.233)).add(P.zaman)).mul(43758.5453));
    const govde = Fn(() => {
      const uv = screenUV, d = uv.sub(P.merkez), r2 = dot(d.mul(vec2(1.35, 1.0)), d.mul(vec2(1.35, 1.0)));
      // Kenarda yoğun, yol ortası ve karakter net
      const kar = oneMinus(smoothstep(0.12, 0.34, length(uv.sub(vec2(0.5, 0.66)).mul(vec2(1.9, 1.15)))));
      const kenar = smoothstep(ek ? P.turbo.mul(0.05).add(0.035) : float(0.035), 0.42, r2).mul(oneMinus(kar));
      let g: any = P.bulanik.mul(kenar).mul(0.16);
      // Turboda hız da tavandadır: toplam iz kısalır, yoksa kenardaki gövdeler yamulur. Turbo hissini renk ayrışması ve doygunluk taşır
      if (ek) g = g.add(P.turbo.mul(kenar).mul(0.035)).min(float(0.18).sub(P.turbo.mul(0.08)));
      const t = vec3(0).toVar();
      // Turbo renk ayrışması bulanıklığın içinden: kırmızı dış, mavi iç örneklere ağırlık verir. Ek örnek yok, keskin ayrıntı geri sızmaz
      const ay: any = ek ? P.turbo.mul(kenar).mul(0.3) : null;
      Loop(nB, ({ i }: any) => {
        const f = float(i).add(gurultu).div(nB).sub(0.5), o: any = renk.sample(uv.sub(d.mul(g).mul(f))).rgb.min(vec3(1.7));
        if (!ek) { t.addAssign(o); return; }
        // Ağırlık titreşimsiz sıradan hesaplanır: toplamı tam 1 kalır, renkli gren olmaz
        const w = float(i).add(0.5).div(nB).sub(0.5).mul(ay).mul(2);
        t.addAssign(o.mul(vec3(float(1).sub(w) as any, float(1), w.add(1) as any)) as any);
      });
      // Güneş diski ve lambalar bulanıklıkta uzamaz: parlak kısım kendi yerinden eklenir
      t.divAssign(nB);
      t.addAssign(renk.sample(uv).rgb.min(vec3(60)).sub(1.7).max(vec3(0)));
      if (nH > 0) {
        const h = float(0).toVar(), yon = P.gunesEkran.sub(uv);
        Loop(nH, ({ i }: any) => {
          const f = float(i).add(gurultu).div(nH), q = uv.add(yon.mul(f.mul(0.92)));
          const ic = smoothstep(-0.02, 0.02, q.x).mul(oneMinus(smoothstep(0.98, 1.02, q.x))).mul(smoothstep(-0.02, 0.02, q.y));
          const l = dot(renk.sample(q).rgb, vec3(0.3, 0.5, 0.2));
          h.addAssign(smoothstep(0.99999, 1, der.sample(q).r).mul(clamp(l.mul(0.35), 0, 1.6)).mul(ic).mul(oneMinus(f.mul(0.75))));
        });
        const uz = length(yon.mul(vec2(1.7, 1)));
        t.addAssign((A.gunesUfuk as any).mul(h.div(nH)).mul(P.huzme).mul(oneMinus(smoothstep(0.05, 1.35, uz))));
      }
      return vec4(t, 1);
    })();
    this.bl?.dispose?.();
    // Güneşli kar doğrusal 2,1'e çıkar: gündüz eşik onun üstünde. Gece kar 0,7'nin altında, lamba ve kor için eşik iner
    this.bl = bloom(renk.min(vec4(14)), 0.3, 0.5, mix(float(2.0), float(1.05), A.gece) as any);
    this.bl.smoothWidth.value = 0.6;
    const son = Fn(() => {
      let c: any = govde.rgb;
      if (kalite !== 'dusuk') c = c.add(this.bl.rgb);
      const l = dot(c, vec3(0.2126, 0.7152, 0.0722));
      c = mix(vec3(l), c, ek ? P.doygun.mul(P.turbo.mul(0.12).add(1)) : P.doygun).max(vec3(0));
      c = c.mul(P.sicak).add(P.golge.mul(oneMinus(smoothstep(0, 0.35, l))));
      c = pow(c.div(0.18).max(vec3(1e-5)), vec3(P.kontrast)).mul(0.18);
      const v = length(screenUV.sub(0.5).mul(vec2(1.05, 0.95)));
      // Işık nefesi: karesi alınır ki 0,15 sn'de sönsün. Orta tonlar açılır, parlak kar patlamaz
      if (ek) { const n = P.vurus.mul(P.vurus).min(1); c = c.mul(n.mul(oneMinus(smoothstep(0.3, 1.4, l))).mul(0.24).add(1)).add(vec3(1, 0.72, 0.42).mul(n.mul(smoothstep(0.2, 0.7, v)).mul(0.05))); }
      c = c.mul(oneMinus(smoothstep(0.38, 0.95, v).mul(0.42)));
      c = c.mul(gurultu.sub(0.5).mul(0.045).add(1)).mul(oneMinus(P.karart));
      return vec4(c, 1);
    })();
    this.boru.outputNode = son; this.boru.needsUpdate = true; void max;
  }
  ciz() { this.boru.render(); void this.r; }
}
