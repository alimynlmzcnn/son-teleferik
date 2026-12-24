import * as THREE from 'three/webgpu';
import { T } from '../ortak';
import { rng } from '../../core/rng';
import { yolda } from '../../track/parkur';
import type { KizakDurum } from '../../contracts/types';
import type { SurprizKur } from './tur';

const { attribute, cameraPosition, cameraProjectionMatrixInverse, cameraWorldMatrix, cross, dFdx, dFdy, dot, exp, float, getViewPosition, length, max, mix, normalize, positionGeometry, screenUV, smoothstep, uniform, varying, vec2, vec3, vec4, viewportDepthTexture } = T;

const BAS = 2700, SON = 3800;
const YUVA = 4, KIVILCIM = 84, MERMI = 40;
const YUKSELIS = 1.15, OMUR = 2.1, SURTUNME = 2.3;
/** Her yuvada kıvılcımlar + roket + parlama; sona kayan yıldızın iki parçası */
const YB = KIVILCIM + 2, ADET = YUVA * YB + 2;
// Doğrusal renk; AgX çok parlakta beyaza kaçtığı için doygun tutulur
const RENK = [[1, 0.27, 0.01], [1, 0.025, 0.09], [0.02, 0.72, 0.36], [1, 0.6, 0.2], [0.3, 0.12, 1]];

export const kur: SurprizKur = () => {
  const grup = new THREE.Group(); grup.name = 'senlik';

  const a = new Float32Array(ADET * 4), b = new Float32Array(ADET * 4), c = new Float32Array(ADET * 3);
  const geo = new THREE.InstancedBufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0]), 3)); geo.setIndex([0, 1, 2, 0, 2, 3]);
  const oz = ([['iA', a, 4], ['iB', b, 4], ['iC', c, 3]] as const).map(([ad, veri, n]) => { const t = new THREE.InstancedBufferAttribute(veri, n); t.setUsage(THREE.DynamicDrawUsage); geo.setAttribute(ad, t); return t; });
  geo.instanceCount = ADET;

  // Kapsül: kuyruktan başa uzanan, kameraya dönük çizgi; uzakta en az iki piksel kalır
  const im = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, forceSinglePass: true, fog: false });
  const iA = attribute('iA', 'vec4'), iB = attribute('iB', 'vec4'), kose = positionGeometry;
  const fark = iA.xyz.sub(iB.xyz), boy = length(fark), eksen = mix(vec3(0, 1, 0), fark.div(max(boy, 1e-4)), smoothstep(0.001, 0.05, boy));
  const orta = mix(iB.xyz, iA.xyz, kose.x), uzak = length(orta.sub(cameraPosition));
  const en = max(iA.w, uzak.mul(0.0031)), yan = normalize(cross(eksen, orta.sub(cameraPosition)));
  im.positionNode = orta.add(eksen.mul(kose.x.mul(2).sub(1)).mul(en)).add(yan.mul(kose.y.mul(en)));
  const vUV = varying(vec2(kose.x.mul(boy.add(en.mul(2))).sub(en).div(en), kose.y)), vBoy = varying(boy.div(en)), vGuc = varying(iB.w), vRenk = varying(attribute('iC', 'vec3'));
  const x = vUV.x, disari = max(x.negate(), x.sub(vBoy)).max(0), r2 = disari.mul(disari).add(vUV.y.mul(vUV.y));
  const kuyruk = mix(float(1), x.div(max(vBoy, 1e-3)).clamp(0, 1).pow(1.4).mul(0.95).add(0.05), smoothstep(0.1, 2, vBoy));
  im.colorNode = vRenk.mul(vGuc).mul(exp(r2.mul(-4.5)).sub(0.011).max(0)).mul(kuyruk);
  im.opacityNode = float(1);
  const iz = new THREE.Mesh(geo, im); iz.frustumCulled = false; iz.renderOrder = 3;

  // Işık: derinlikten dünya konumu; altındaki rengi çarparak aydınlatır, böylece kar ve dam albedosuna uyar. Sahneye gerçek ışık eklemek malzemeleri yeniden derletirdi
  const isik = Array.from({ length: YUVA + 1 }, () => ({ yer: uniform(new THREE.Vector4()), renk: uniform(new THREE.Vector3()) }));
  const lm = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, depthTest: false, fog: false });
  lm.blending = THREE.CustomBlending; lm.blendSrc = THREE.DstColorFactor; lm.blendDst = THREE.OneFactor; lm.blendSrcAlpha = THREE.ZeroFactor; lm.blendDstAlpha = THREE.OneFactor;
  lm.vertexNode = vec4(positionGeometry.xy, 0, 1);
  const P = cameraWorldMatrix.mul(vec4(getViewPosition(screenUV, viewportDepthTexture().x, cameraProjectionMatrixInverse), 1)).xyz;
  const goz = cameraPosition.sub(P), gm = length(goz), N0 = normalize(cross(dFdx(P), dFdy(P))), N = N0.mul(dot(N0, goz).sign());
  const yukari = smoothstep(0.35, 0.95, N.y);
  let top: any = vec3(0);
  for (const l of isik) {
    const d = l.yer.xyz.sub(P), m = length(d), yuz = max(dot(N, d.div(m)), 0);
    top = top.add(l.renk.mul(l.yer.w.mul(yukari.mul(0.75).add(yuz.mul(0.6)).add(0.08)).div(m.mul(m).div(160 * 160).add(1))));
  }
  lm.colorNode = top.mul(exp(gm.mul(-0.006))).mul(float(1).sub(smoothstep(500, 900, gm)));
  lm.opacityNode = float(1);
  const yikama = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), lm); yikama.frustumCulled = false; yikama.renderOrder = 2;
  grup.add(yikama, iz);

  // Kıvılcım yönleri küreye eşit dağılır; hız sapması küreyi dolu gösterir
  const yon = new Float32Array(KIVILCIM * 4), ry = rng(5813);
  for (let i = 0; i < KIVILCIM; i++) {
    const y = 1 - 2 * (i + 0.5) / KIVILCIM, q = Math.sqrt(1 - y * y), f = i * 2.39996;
    yon.set([Math.cos(f) * q, y, Math.sin(f) * q, i % 4 ? 0.9 + ry() * 0.1 : 0.45 + ry() * 0.2], i * 4);
  }

  const plan = Array.from({ length: MERMI }, () => ({ an: 0, aci: 0, yukselik: 0, mesafe: 0, yaricap: 0, renk: 0, ic: 0 }));
  const yuvalar = Array.from({ length: YUVA }, () => ({ m: -1, x: 0, y: 0, z: 0, x0: 0, y0: 0, z0: 0 }));
  const yildiz = { an: 0, yan: 1, egim: 0, acildi: false, x: 0, y: 0, z: 0, dx: 0, dy: 0, dz: 0 };
  let sure = 0, sira = 0;

  const yaz = (i: number, x: number, y: number, z: number, tx: number, ty: number, tz: number, gen: number, guc: number, r: number, g: number, bl: number) => {
    const j = i * 4; a[j] = x; a[j + 1] = y; a[j + 2] = z; a[j + 3] = gen; b[j] = tx; b[j + 1] = ty; b[j + 2] = tz; b[j + 3] = guc;
    c[i * 3] = r; c[i * 3 + 1] = g; c[i * 3 + 2] = bl;
  };
  const sondur = (i: number, n: number) => { for (let k = i; k < i + n; k++) yaz(k, 0, -1e4, 0, 0, -1e4, 0, 0, 0, 0, 0, 0); };
  /** Uzak meydan: yolun göründüğü yönde, oyuncunun önünde */
  const bak = (d: KizakDurum) => { const p = yolda(d.s + 55), dx = p.x - d.x, dz = p.z - d.z; return dx * dx + dz * dz > 400 ? Math.atan2(dx, -dz) : d.hareketYonu; };

  const sifirla = () => {
    sure = 0; sira = 0; yildiz.acildi = false; for (const y of yuvalar) y.m = -1; for (const l of isik) l.yer.value.w = 0;
    sondur(0, ADET); for (const t of oz) t.needsUpdate = true; yikama.visible = false;
  };
  const baslat = (tohum: number) => {
    const r = rng(tohum * 31 + 58); let an = 0.6, renk = RENK.length - 1; // ilk atış sıcak başlasın: sıra 0 ya da 1
    for (let i = 0; i < MERMI; i++) {
      const p = plan[i], cift = i % 3 === 2; // her üçüncü atış bir öncekinin hemen ardından
      an += cift ? 0.4 : i ? 1.7 + r() * 1.5 : 0;
      renk = (renk + 1 + Math.floor(r() * (i ? RENK.length - 1 : 2))) % RENK.length;
      p.an = an; p.renk = renk; p.ic = (renk + 3) % RENK.length;
      p.aci = (r() - 0.5) * 0.34 + (cift ? 0.09 : 0); p.yukselik = 0.15 + r() * 0.1; p.mesafe = 185 + r() * 60; p.yaricap = 21 + r() * 10;
    }
    yildiz.an = 3 + r() * 4; yildiz.yan = r() < 0.5 ? -1 : 1; yildiz.egim = 0.24 + r() * 0.05;
    sifirla();
  };

  const mermi = (k: number) => {
    const y = yuvalar[k], bas = k * YB, l = isik[k];
    const p = y.m < 0 ? null : plan[y.m], t = p ? sure - p.an : 0;
    if (!p || t > YUKSELIS + OMUR) { if (y.m >= 0) { y.m = -1; sondur(bas, YB); l.yer.value.w = 0; } return; }
    const rk = RENK[p.renk], ik = RENK[p.ic], roket = bas + KIVILCIM, parla = roket + 1;
    if (t < YUKSELIS) {
      const u = t / YUKSELIS, u2 = Math.max(0, u - 0.2), e = 1 - (1 - u) * (1 - u), e2 = 1 - (1 - u2) * (1 - u2), kivrim = Math.sin(t * 17) * 0.5;
      yaz(roket, y.x0 + (y.x - y.x0) * e + kivrim, y.y0 + (y.y - y.y0) * e, y.z0 + (y.z - y.z0) * e, y.x0 + (y.x - y.x0) * e2, y.y0 + (y.y - y.y0) * e2, y.z0 + (y.z - y.z0) * e2, 0.35, 2.2 * (1 - u * 0.5), 1, 0.6, 0.25);
      sondur(bas, KIVILCIM); sondur(parla, 1); l.yer.value.w = 0; return;
    }
    const s = t - YUKSELIS, omur = s / OMUR;
    sondur(roket, 1);
    const pf = Math.exp(-s * 9);
    yaz(parla, y.x, y.y, y.z, y.x, y.y, y.z, p.yaricap * 0.9, 0.55 * pf + 0.09 * (1 - omur), rk[0], rk[1], rk[2]);
    const s2 = Math.max(0, s - 0.48), e1 = (1 - Math.exp(-SURTUNME * s)) / SURTUNME, e2 = (1 - Math.exp(-SURTUNME * s2)) / SURTUNME;
    const g1 = 6 * (s - e1) / SURTUNME, g2 = 6 * (s2 - e2) / SURTUNME;
    const sol = Math.pow(1 - omur, 0.6), beyaz = 0.7 * Math.exp(-s * 12);
    for (let i = 0; i < KIVILCIM; i++) {
      const j = i * 4, ic = i % 4 === 0, renk = ic ? ik : rk, v = yon[j + 3] * p.yaricap * SURTUNME;
      const vx = yon[j] * v, vy = yon[j + 1] * v, vz = yon[j + 2] * v;
      // Sönerken çıtırtı
      const kirp = omur > 0.55 ? (Math.sin(s * 34 + i * 2.7 + y.m) > 0 ? 1.8 : 0.5) : 1;
      yaz(bas + i, y.x + vx * e1, y.y + vy * e1 - g1, y.z + vz * e1, y.x + vx * e2, y.y + vy * e2 - g2, y.z + vz * e2, 0.55, 2.5 * sol * kirp,
        renk[0] + (1 - renk[0]) * beyaz, renk[1] + (1 - renk[1]) * beyaz, renk[2] + (1 - renk[2]) * beyaz);
    }
    l.yer.value.set(y.x, y.y, y.z, 3.2 * Math.min(1, s * 14) * sol * sol * sol);
    l.renk.value.set(rk[0], rk[1], rk[2]);
  };

  const kayan = (d: KizakDurum) => {
    const bas = YUVA * YB, t = sure - yildiz.an, SURE = 1.5, l = isik[YUVA];
    if (t < 0 || t > SURE + 0.5) { if (t > 0) { sondur(bas, 2); l.yer.value.w = 0; } return; }
    if (!yildiz.acildi) {
      yildiz.acildi = true;
      const h = bak(d), D = 900, a0 = h - yildiz.yan * 0.2, a1 = h + yildiz.yan * 0.14;
      yildiz.x = Math.sin(a0) * D; yildiz.z = -Math.cos(a0) * D; yildiz.y = D * (yildiz.egim + 0.07);
      yildiz.dx = Math.sin(a1) * D - yildiz.x; yildiz.dz = -Math.cos(a1) * D - yildiz.z; yildiz.dy = D * (yildiz.egim - 0.07) - yildiz.y;
    }
    // Gök cismi: oyuncuyla birlikte taşınır, yaklaşmaz
    const u = Math.min(1, t / SURE), u2 = Math.max(0, Math.min(1, (t - 0.45) / SURE));
    const x = d.x + yildiz.x + yildiz.dx * u, y = d.y + yildiz.y + yildiz.dy * u, z = d.z + yildiz.z + yildiz.dz * u;
    const guc = Math.min(1, t * 6) * Math.min(1, Math.max(0, (SURE + 0.5 - t) / 0.6));
    yaz(bas, x, y, z, d.x + yildiz.x + yildiz.dx * u2, d.y + yildiz.y + yildiz.dy * u2, d.z + yildiz.z + yildiz.dz * u2, 1.5, 3 * guc, 0.7, 0.82, 1);
    yaz(bas + 1, x, y, z, x, y, z, 6, 1.4 * guc * (t < SURE ? 1 : 0.3), 0.75, 0.85, 1);
    l.yer.value.set(x, y, z, 7 * guc); l.renk.value.set(0.35, 0.5, 1);
  };

  sondur(0, ADET);
  return {
    ad: 'senlik', grup, s: [BAS, SON], vakit: 'gece',
    baslat, sifirla,
    guncelle(d, dt) {
      const icinde = d.s >= BAS && d.s <= SON;
      if (!sure && !icinde) { yikama.visible = false; return; }
      sure += dt;
      while (sira < MERMI && plan[sira].an <= sure) {
        const p = plan[sira], y = yuvalar[sira % YUVA];
        if (icinde) {
          // Viraja girerken atış kadrajın dışında kalmasın diye yol yönü ile gidiş yönünün ortası
          const yol = bak(d), h = yol + Math.atan2(Math.sin(d.hareketYonu - yol), Math.cos(d.hareketYonu - yol)) * 0.5 + p.aci;
          y.m = sira; y.x = d.x + Math.sin(h) * p.mesafe; y.z = d.z - Math.cos(h) * p.mesafe; y.y = d.y + p.mesafe * p.yukselik;
          y.x0 = y.x - Math.sin(p.aci * 40) * 7; y.z0 = y.z; y.y0 = d.y - 22;
        }
        sira++;
      }
      for (let k = 0; k < YUVA; k++) mermi(k);
      kayan(d);
      let yanik = false; for (const l of isik) if (l.yer.value.w > 0.001) yanik = true;
      yikama.visible = yanik;
      for (const t of oz) t.needsUpdate = true;
    },
  };
};
