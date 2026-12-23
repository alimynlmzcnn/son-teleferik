import * as THREE from 'three/webgpu';
import type { Yerlesim } from '../contracts/types';
import { karma, kis } from '../core/rng';
import { izdusum } from '../track/parkur';
import { pufMalzeme, pufUV, T, U } from './ortak';
const { attribute, float, length, mix, positionGeometry, smoothstep, uniformArray, uv, varying, vec3, vec4, cameraPosition, exp, fract } = T;

const EV = 14, TANE = 24, OMUR = 11;
/** Bacanın dünya konumu. Mimari ekibi bacayı başka yere koyarsa yalnız burası değişir. */
export function bacaYeri(e: Yerlesim, o: THREE.Vector3): THREE.Vector3 {
  const lx = (e.en ?? 9) * 0.24, lz = (e.derinlik ?? 8) * 0.12, c = Math.cos(e.donus), s = Math.sin(e.donus);
  return o.set(e.x + c * lx - s * lz, e.y + (e.olcek > 1.5 ? 9.3 : 7.6), e.z + s * lx + c * lz);
}
/** En yakın 14 evin baca dumanı. Tek çizim; bütün hareket vertex aşamasında. */
export class Duman {
  mesh: THREE.Mesh; private geo = new THREE.InstancedBufferGeometry();
  private yer = Array.from({ length: EV }, () => new THREE.Vector4(0, -999, 0, 0)); private ev = new Int32Array(EV).fill(-1); private istek = new Int32Array(EV).fill(-1);
  private evler: { s: number; p: THREE.Vector3; k: number }[] = []; private say = 0; private once: Float64Array;
  constructor(nesneler: readonly Yerlesim[]) {
    for (const n of nesneler) if (n.tur === 'ev' && karma(Math.round(n.x), Math.round(n.z), 3) < 0.72) this.evler.push({ s: n.s, p: bacaYeri(n, new THREE.Vector3()), k: 0.6 + 0.4 * karma(Math.round(n.z), Math.round(n.x), 8) });
    this.once = new Float64Array(EV);
    const g = this.geo; g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0]), 3));
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]), 2)); g.setIndex([0, 1, 2, 0, 2, 3]);
    const v = new Float32Array(EV * TANE * 4); // yaşlıdan gence sıralı: arkadaki büyük pufun üstüne taze duman gelir
    for (let e = 0; e < EV; e++) for (let i = 0; i < TANE; i++) { const o = (e * TANE + i) * 4; v[o] = e; v[o + 1] = 1 - i / TANE; v[o + 2] = karma(e, i, 4); v[o + 3] = karma(i, e, 5); }
    g.setAttribute('dA', new THREE.InstancedBufferAttribute(v, 4)); g.instanceCount = EV * TANE;
    const a = attribute('dA', 'vec4'), ev = uniformArray(this.yer, 'vec4').element(a.x.toInt()), n = fract(U.saat.div(OMUR).add(a.y).add(a.x.mul(0.37))), yas = n.pow(1.45).mul(OMUR);
    const don = float(1).sub(exp(yas.mul(-0.55))), sal = T.sin(U.saat.mul(0.35).add(a.x.mul(5))).mul(0.25).add(0.85);
    // Bacadan hızla çıkar, soğuyunca yavaşlar ve rüzgârla yatar
    const merkez = ev.xyz.add(vec3(0, don.mul(3.4).add(yas.mul(0.16)), 0)).add(U.ruzgar.mul(vec3(1, 0, 1)).mul(sal).mul(yas.sub(don.div(0.55)).max(0).mul(0.85)))
      .add(vec3(T.sin(yas.mul(1.1).add(a.x.mul(9)).sub(U.saat.mul(0.5))), T.sin(yas.mul(1.4).add(a.z.mul(9))).mul(0.5), T.cos(yas.mul(0.9).add(a.x.mul(4)))).mul(yas.mul(0.075))).add(vec3(a.z.sub(0.5), a.w.sub(0.5), 0).mul(yas.mul(0.11)));
    const boy = yas.pow(0.85).mul(0.62).add(0.85).mul(a.z.mul(0.4).add(0.8)).mul(T.step(0.004, ev.w));
    const konum = merkez.add(U.sag.mul(positionGeometry.x.mul(boy))).add(U.yuk.mul(positionGeometry.y.mul(boy)));
    const aci = a.w.mul(6.283).add(yas.mul(a.z.sub(0.5)).mul(0.5)), vA = varying(aci), vU = varying(pufUV(uv(), aci, T.floor(a.z.mul(3.999))));
    const vv = varying(vec4(n, ev.w.mul(smoothstep(0, 0.03, n)).mul(float(1).sub(smoothstep(0.25, 1, n))).mul(mix(float(1), float(0.62), n.pow(0.5))).mul(smoothstep(2, 7, length(merkez.sub(cameraPosition)))), 0, 0));
    const renk = mix(vec3(0.42, 0.43, 0.47), vec3(0.66, 0.68, 0.74), smoothstep(0, 0.3, vv.x));
    const m = pufMalzeme({ konum, uv: vU, aci: vA, renk, yirt: vv.x.mul(0.45), guc: vv.y, parilti: 0.95, yogunluk: 1.3, ortam: 0.9 });
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 4;
  }
  /** Mimari sisteminin gerçek baca ağızları gelince tahminlerin yerini alır */
  bacalarAyarla(l: readonly { x: number; y: number; z: number }[]) {
    this.evler.length = 0; this.ev.fill(-1); this.istek.fill(-1); this.say = 0; for (const y of this.yer) y.w = 0;
    for (const b of l) if (karma(Math.round(b.x), Math.round(b.z), 3) < 0.72) this.evler.push({ s: izdusum(b.x, b.z).s, p: new THREE.Vector3(b.x, b.y, b.z), k: 0.6 + 0.4 * karma(Math.round(b.z), Math.round(b.x), 8) });
  }
  guncelle(s: number, dt: number, hemen: boolean) {
    this.mesh.visible = s > 1950; if (!this.mesh.visible) return;
    if (hemen || (this.say -= dt) < 0) { // en yakın 14 ev: eklemeli sıralama, ayırma yok
      this.say = 0.4; let n = 0;
      for (let i = 0; i < this.evler.length; i++) {
        const ds = this.evler[i].s - s; if (ds < -22 || ds > 300) continue;
        const u = Math.abs(ds); if (n === EV && u >= this.once[n - 1]) continue;
        let j = Math.min(n, EV - 1); while (j > 0 && this.once[j - 1] > u) { this.once[j] = this.once[j - 1]; this.istek[j] = this.istek[j - 1]; j--; }
        this.once[j] = u; this.istek[j] = i; if (n < EV) n++;
      }
      for (let j = n; j < EV; j++) this.istek[j] = -1;
    }
    for (let j = 0; j < EV; j++) {
      const e = this.ev[j], y = this.yer[j]; let kal = false; for (let q = 0; q < EV; q++) if (e >= 0 && this.istek[q] === e) kal = true;
      const h = kal ? this.evler[e].k : 0; y.w += kis(h - y.w, -dt * 0.9, dt * 0.6); if (hemen) y.w = h;
      if (!kal && y.w < 0.004) { // boş yuva: henüz gösterilmeyen ilk isteği al
        this.ev[j] = -1;
        for (let q = 0; q < EV; q++) { const i = this.istek[q]; if (i < 0) continue; let var_ = false; for (let r = 0; r < EV; r++) if (this.ev[r] === i) var_ = true; if (!var_) { this.ev[j] = i; const p = this.evler[i].p; y.set(p.x, p.y, p.z, hemen ? this.evler[i].k : 0.005); break; } }
      }
    }
  }
}
