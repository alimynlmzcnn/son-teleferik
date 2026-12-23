import * as THREE from 'three/webgpu';
import { clamp, dot, float, Fn, fract, length, Loop, max, mix, oneMinus, pass, pow, screenCoordinate, screenUV, sin, smoothstep, uniform, vec2, vec3, vec4 } from 'three/tsl';
import { bloom } from 'three/addons/tsl/display/BloomNode.js';
import type { Kalite } from '../contracts/sahne';
import { A } from './atmosfer';

/** Sahne -> hareket bulanıklığı + güneş huzmesi -> bloom -> renk ayarı -> kenar karartma + gren. Ton eşleme renderer'da (AgX). */
export class SonIslem {
  boru: THREE.RenderPipeline;
  p = {
    bulanik: uniform(0), merkez: uniform(new THREE.Vector2(0.5, 0.45)), gunesEkran: uniform(new THREE.Vector2(0.5, 0.5)), huzme: uniform(0),
    doygun: uniform(1.18), sicak: uniform(new THREE.Color(1, 1, 1)), golge: uniform(new THREE.Color(0, 0, 0)), karart: uniform(0), kontrast: uniform(1.06), zaman: uniform(0), islak: uniform(0),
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
    const gurultu = fract(sin(dot(screenCoordinate.xy, vec2(12.9898, 78.233)).add(P.zaman)).mul(43758.5453));
    const govde = Fn(() => {
      const uv = screenUV, d = uv.sub(P.merkez), r2 = dot(d.mul(vec2(1.35, 1.0)), d.mul(vec2(1.35, 1.0)));
      // Kenarda yoğun, yol ortası ve karakter net
      const kar = oneMinus(smoothstep(0.12, 0.34, length(uv.sub(vec2(0.5, 0.66)).mul(vec2(1.9, 1.15)))));
      const g = P.bulanik.mul(smoothstep(0.035, 0.42, r2)).mul(oneMinus(kar)).mul(0.16);
      const t = vec3(0).toVar();
      Loop(nB, ({ i }: any) => { const f = float(i).add(gurultu).div(nB).sub(0.5); t.addAssign(renk.sample(uv.sub(d.mul(g).mul(f))).rgb.min(vec3(1.7))); });
      // Güneş diski ve lambalar bulanıklıkta uzamaz: parlak kısım kendi yerinden eklenir
      t.divAssign(nB); t.addAssign(renk.sample(uv).rgb.min(vec3(60)).sub(1.7).max(vec3(0)));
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
    this.bl = bloom(renk.min(vec4(14)), 0.22, 0.62, 1.15);
    const son = Fn(() => {
      let c: any = govde.rgb;
      if (kalite !== 'dusuk') c = c.add(this.bl.rgb);
      const l = dot(c, vec3(0.2126, 0.7152, 0.0722));
      c = mix(vec3(l), c, P.doygun).max(vec3(0));
      c = c.mul(P.sicak).add(P.golge.mul(oneMinus(smoothstep(0, 0.35, l))));
      c = pow(c.div(0.18).max(vec3(1e-5)), vec3(P.kontrast)).mul(0.18);
      const v = length(screenUV.sub(0.5).mul(vec2(1.05, 0.95)));
      c = c.mul(oneMinus(smoothstep(0.38, 0.95, v).mul(0.42)));
      c = c.mul(gurultu.sub(0.5).mul(0.045).add(1)).mul(oneMinus(P.karart));
      return vec4(c, 1);
    })();
    this.boru.outputNode = son; this.boru.needsUpdate = true; void max;
  }
  ciz() { this.boru.render(); void this.r; }
}
