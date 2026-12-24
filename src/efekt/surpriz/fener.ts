import * as THREE from 'three/webgpu';
import * as TSL from 'three/tsl';
import { ara, rng } from '../../core/rng';
import { yandan } from '../../track/parkur';
import { yukseklikTek } from '../../track/arazi';
import { A } from '../../render/atmosfer';
import type { Surpriz, SurprizKur } from './tur';

const T = TSL as any;
const { abs, attribute, cameraPosition, cameraViewMatrix, cameraProjectionMatrix, cos, dot, exp, faceDirection, float, fract, length, mix, normalWorld, normalize, positionLocal, positionWorld, sin, smoothstep, uniform, uv, varying, vec2, vec3, vec4 } = T;

const SAYI = 60;

export const kur: SurprizKur = (): Surpriz => {
  const saat = uniform(0);
  // yer: fırlatma noktası, tohum: (evre, tırmanma hızı, boy, titreme)
  const yer = new THREE.InstancedBufferAttribute(new Float32Array(SAYI * 3), 3), tohum = new THREE.InstancedBufferAttribute(new Float32Array(SAYI * 4), 4);

  // Bütün hareket vertex aşamasında: kare başına işlemci yalnız saati yazar.
  const q = attribute('fTohum', 'vec4'), omur = mix(float(46), float(66), q.x.mul(7.13).fract());
  const yas = fract(saat.div(omur).add(q.x)).mul(omur), t = yas.div(omur);
  const faz = q.x.mul(41.7);
  const merkez = attribute('fYer', 'vec3').add(vec3(
    yas.mul(0.42).add(sin(yas.mul(0.23).add(faz)).mul(1.6)),
    yas.mul(q.y).add(sin(yas.mul(0.9).add(faz)).mul(0.18)),
    yas.mul(0.15).add(cos(yas.mul(0.17).add(faz.mul(1.3))).mul(1.6)),
  ));
  const boy = q.z.mul(smoothstep(0, 0.05, t)).mul(float(1).sub(smoothstep(0.9, 1, t)));
  const titreme = float(1).add(sin(saat.mul(7.3).add(faz)).mul(0.07)).add(sin(saat.mul(12.9).add(faz.mul(2.1))).mul(0.05)).add(sin(saat.mul(2.1).add(q.w.mul(6.283))).mul(0.08));
  // Işık sisi deler: sahne sisi yerine hafif sönümle uzaktaki fener solar ama maviye gömülmez.
  const sonum = () => exp(length(positionWorld.sub(cameraPosition)).mul(-0.0017));
  const gucK = mix(float(0.75), float(1), A.gece);

  // Kâğıt gövde: altı dar ağızlı, omzu geniş, tepesi basık
  const profil = [[0.27, -0.6], [0.33, -0.45], [0.43, -0.16], [0.5, 0.18], [0.47, 0.4], [0.34, 0.54], [0.16, 0.6], [0.001, 0.62]].map(([r, y]) => new THREE.Vector2(r, y));
  const lathe = new THREE.LatheGeometry(profil, 12);
  const ornekle = (kaynak: THREE.BufferGeometry) => {
    const g = new THREE.InstancedBufferGeometry(); g.index = kaynak.index;
    for (const n of ['position', 'normal', 'uv']) g.setAttribute(n, kaynak.getAttribute(n));
    g.setAttribute('fYer', yer); g.setAttribute('fTohum', tohum); g.instanceCount = SAYI;
    return g;
  };

  const kagit = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide, fog: false });
  const aci = q.w.mul(6.283).add(yas.mul(q.w.sub(0.5)).mul(0.35));
  const l = positionLocal, donmus = vec3(l.x.mul(cos(aci)).sub(l.z.mul(sin(aci))), l.y, l.x.mul(sin(aci)).add(l.z.mul(cos(aci))));
  kagit.positionNode = merkez.add(donmus.mul(boy));
  const vT = varying(titreme), vH = varying(positionLocal.y.add(0.6).div(1.22)), vTon = varying(q.w);
  const bak = normalize(cameraPosition.sub(positionWorld));
  const yuz = abs(dot(normalize(normalWorld), bak));
  // Alev altta: ışık aşağıda sarı-sıcak, tepeye doğru koyu kızıl
  const govde = mix(vec3(1.85, 0.66, 0.11), mix(vec3(0.6, 0.085, 0.022), vec3(0.75, 0.18, 0.035), vTon), smoothstep(0.02, 0.85, vH));
  const dilim = fract(uv().x.mul(6)), cita = smoothstep(0, 0.09, dilim).mul(smoothstep(1, 0.91, dilim)).mul(0.28).add(0.72);
  const lif = sin(uv().x.mul(151).add(vH.mul(23))).mul(sin(vH.mul(61).sub(uv().x.mul(47)))).mul(0.07).add(1);
  const cember = smoothstep(0.025, 0.07, vH).mul(0.75).add(0.25);
  const dis = govde.mul(cita).mul(lif).mul(cember).mul(yuz.mul(0.45).add(0.6));
  const ic = vec3(2.1, 1.05, 0.32).mul(float(1).sub(vH.mul(0.6)));
  kagit.colorNode = mix(ic, dis, faceDirection.mul(0.5).add(0.5)).mul(vT).mul(gucK).mul(sonum().mul(0.75).add(0.25));

  // Hale: kameraya dönük yumuşak sıcak parıltı; uzakta feneri nokta olarak görünür tutar.
  const hale = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
  const gm = cameraViewMatrix.mul(vec4(merkez.sub(vec3(0, boy.mul(0.18), 0)), 1));
  const uzak = length(gm.xyz), haleBoy = boy.mul(3.8).max(uzak.mul(0.009).mul(smoothstep(0, 0.05, t)).mul(float(1).sub(smoothstep(0.9, 1, t))));
  // Gövdenin önüne alınır (ölçek uzaklıkla düzeltilir), yoksa kâğıt parıltının ortasını keser.
  const k = float(1).sub(boy.mul(0.8).div(uzak.max(2)));
  hale.vertexNode = cameraProjectionMatrix.mul(vec4(gm.xyz.mul(k).add(vec3(positionLocal.xy.mul(haleBoy).mul(k), 0)), 1));
  const hT = varying(titreme), hS = varying(exp(uzak.mul(-0.0017)));
  const r = length(uv().sub(vec2(0.5))).mul(2), kenar = float(1).sub(r).clamp(0, 1);
  hale.colorNode = vec3(1, 0.36, 0.06).mul(kenar.pow(2.4).mul(0.5)).mul(hT).mul(gucK).mul(hS);
  hale.opacityNode = float(1);

  const grup = new THREE.Group(); grup.name = 'fener'; grup.visible = false;
  for (const [g, m] of [[ornekle(lathe), kagit], [ornekle(new THREE.PlaneGeometry(1, 1)), hale]] as const) {
    const a = new THREE.Mesh(g, m); a.frustumCulled = false; grup.add(a);
  }

  let son: number | null = null;
  const baslat = (n: number) => {
    saat.value = 0;
    if (n === son) return;
    son = n;
    const r = rng(n * 31 + 5);
    // Öbek öbek salınır: köyden istasyona doğru altı öbek; yola yakın durur ki sürücünün baktığı gökte kalsın.
    for (let i = 0; i < SAYI; i++) {
      const o = i % 6, os = 2320 + o * 175 + ara(-30, 30, r()), yon = o % 2 ? 1 : -1;
      const p = yandan(os + ara(-45, 45, r()), yon * ara(3, 20, r()) + ara(-10, 10, r()));
      yer.setXYZ(i, p.x, yukseklikTek(p.x, p.z) + 7, p.z);
      // Evre öbek içinde eşit aralıklı: her öbekte alçaktan yükseğe fener bulunur, gök boş kalmaz.
      tohum.setXYZW(i, (Math.floor(i / 6) + r() * 0.8) / 10, ara(0.3, 0.85, r()), ara(1.6, 2.6, r()), r());
    }
    yer.needsUpdate = tohum.needsUpdate = true;
  };
  baslat(1);

  return {
    ad: 'fener', grup, s: [2100, 2950], vakit: 'hep', baslat,
    guncelle(d, dt) { saat.value += dt; grup.visible = d.s > 1850 && d.s < 3200; },
    sifirla() { saat.value = 0; grup.visible = false; },
  };
};
