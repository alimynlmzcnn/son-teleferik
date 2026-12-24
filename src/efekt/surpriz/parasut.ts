import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { KizakDurum } from '../../contracts/types';
import { A } from '../../render/atmosfer';
import { ara, kar01, kis, rng } from '../../core/rng';
import { yukseklikTek } from '../../track/arazi';
import { yolda } from '../../track/parkur';
import { ileri, T } from '../ortak';
import type { SurprizKur } from './tur';
const { abs, attribute, float, floor, fract, length, max, mix, mod, normalLocal, positionLocal, sin, smoothstep, uniform, uv, vec2, vec3 } = T;

const GOZ = 18, YARI = 5, KIRIS = 2.7, YAY = 0.95, ASKI = 5.2; // hücre, yarım açıklık (yay boyu), en geniş kiriş, yayın yarı açısı, ip boyu
const R = YARI / YAY;
const kirisBoyu = (v: number) => KIRIS * Math.sqrt(1 - 0.82 * v * v);
/** Kanat üzerinde nokta: v açıklık (-1..1), c kiriş (0 ön..1 arka), ust yüzey */
function kanatNokta(v: number, c: number, ust: boolean, o: THREE.Vector3) {
  const a = v * YAY, k = kirisBoyu(v), sisme = Math.pow(Math.abs(Math.sin((v + 1) * 0.5 * GOZ * Math.PI)), 0.6);
  const profil = Math.sqrt(c) * (1 - c) * 2.2, kalin = ust ? profil * k * 0.17 * (0.8 + 0.28 * sisme) + 0.015 : profil * k * 0.025 - sisme * 0.025 * (1 - c);
  const r = R + kalin;
  return o.set(Math.sin(a) * r, Math.cos(a) * r - R + ASKI, (c - 0.4) * k + v * v * 0.35);
}
function kanatGeo() {
  const nv = GOZ * 4, nc = 14, P: number[] = [], U: number[] = [], Y: number[] = [], I: number[] = [], p = new THREE.Vector3();
  for (const ust of [true, false]) {
    const b = P.length / 3;
    for (let i = 0; i <= nv; i++) for (let j = 0; j <= nc; j++) { const v = (i / nv) * 2 - 1, c = Math.pow(j / nc, 1.35); kanatNokta(v, c, ust, p); P.push(p.x, p.y, p.z); U.push(v * 0.5 + 0.5, c); Y.push(ust ? 1 : 0); }
    for (let i = 0; i < nv; i++) for (let j = 0; j < nc; j++) { const a = b + i * (nc + 1) + j, d = a + nc + 1; if (ust) I.push(a, a + 1, d, d, a + 1, d + 1); else I.push(a, d, a + 1, d, d + 1, a + 1); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('kUst', new THREE.Float32BufferAttribute(Y, 1)); g.setIndex(I); g.computeVertexNormals();
  return g;
}
/** İpler: alt yüzeyden iki askı kayışına; ara düğümde birleşir ki demet okunsun */
function ipGeo() {
  const P: number[] = [], p = new THREE.Vector3(), d = new THREE.Vector3(), ek = (a: THREE.Vector3, x: number, y: number, z: number) => P.push(a.x, a.y, a.z, x, y, z);
  for (const t of [-1, 1]) for (const c of [0.12, 0.62]) for (let g = 0; g < 3; g++) {
    const orta = t * (0.17 + g * 0.3), z = (c - 0.4) * KIRIS * 0.55; d.set(Math.sin(orta * YAY) * R * 0.62, ASKI * 0.52, z);
    for (const s of [-0.11, 0.11]) { kanatNokta(orta + s, c, false, p); ek(p, d.x, d.y, d.z); }
    ek(d, t * 0.24, 0.55, z * 0.2);
  }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); return geo;
}
/** Koltuk kozası, gövde, kollar, bacaklar, kask; tek ağ, köşe rengi */
function pilotGeo(mont: number) {
  const l: THREE.BufferGeometry[] = [], Y = new THREE.Vector3(0, 1, 0), v = new THREE.Vector3(), q = new THREE.Quaternion();
  const boya = (g: THREE.BufferGeometry, h: number) => { const c = new THREE.Color(h), n = g.attributes.position.count, d = new Float32Array(n * 3); for (let i = 0; i < n; i++) c.toArray(d, i * 3); g.setAttribute('color', new THREE.BufferAttribute(d, 3)); l.push(g); };
  const uzuv = (ax: number, ay: number, az: number, bx: number, by: number, bz: number, r: number, h: number) => {
    v.set(bx - ax, by - ay, bz - az); const boy = v.length(), g = new THREE.CapsuleGeometry(r, boy, 3, 8);
    g.applyQuaternion(q.setFromUnitVectors(Y, v.normalize())); g.translate((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2); boya(g, h);
  };
  uzuv(0, -0.05, 0.25, 0, -0.1, -0.35, 0.27, 0x232b40); uzuv(0, 0.05, 0.12, 0, 0.6, 0.22, 0.2, mont);
  for (const t of [-1, 1]) {
    uzuv(t * 0.22, 0.52, 0.18, t * 0.3, 0.38, -0.06, 0.07, mont); uzuv(t * 0.3, 0.38, -0.06, t * 0.25, 0.68, -0.08, 0.06, mont);
    uzuv(t * 0.13, -0.08, -0.3, t * 0.14, -0.22, -0.85, 0.09, 0x1f2a44); uzuv(t * 0.14, -0.22, -0.85, t * 0.14, -0.3, -1.08, 0.08, 0x3a2416);
  }
  const bas = new THREE.SphereGeometry(0.17, 12, 9); bas.translate(0, 0.93, 0.19); boya(bas, 0xd8d2c4);
  return mergeGeometries(l)!;
}

interface Kanat { g: THREE.Group; golge: THREE.Mesh; koyu: { value: number }; x: number; z: number; yon: number; yat: number; faz: number }
const GX = 24, GZ = 10, GOLGE_EN = 11.2, GOLGE_BOY = 5.2;
const yol = { x: 0, y: 0, z: 0, yon: 0, egrilik: 0, en: 0 };

/** Orman ve köy üstünde iki yamaç paraşütü: biri önden alçak geçip döner, öteki uzakta süzülür. */
export const kur: SurprizKur = () => {
  const grup = new THREE.Group(); grup.name = 'parasut';
  // Yönetmen `grup`u açıp kapatır; olay başlamadan önceki saklılık bu iç gruptadır
  const ic = new THREE.Group(); grup.add(ic);
  const zaman = uniform(0), kg = kanatGeo(), ig = ipGeo();
  const ipM = new THREE.LineBasicNodeMaterial(); ipM.colorNode = vec3(0.035, 0.035, 0.045);
  const pm = new THREE.MeshStandardNodeMaterial({ roughness: 0.8, vertexColors: true });

  const kumas = (ana: number, ikinci: number, serit: number, faz: number) => {
    const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.62, side: THREE.DoubleSide });
    const q = uv(), v = abs(q.x.sub(0.5)).mul(2), c = q.y, goz = q.x.mul(GOZ);
    const r = (h: number) => { const k = new THREE.Color(h); return vec3(k.r, k.g, k.b); };
    // Kanat ucuna doğru geriye akan bant: desen uzaktan da okunsun
    const bant = smoothstep(-0.02, 0.02, c.sub(v.mul(v).mul(0.5).add(0.3))).mul(smoothstep(0.02, -0.02, c.sub(v.mul(v).mul(0.45).add(0.56))));
    const uc = smoothstep(0.66, 0.67, v);
    let renk = mix(mix(r(ana), r(serit), uc), r(ikinci), bant);
    const dikis = smoothstep(0.035, 0.0, abs(fract(goz.add(0.5)).sub(0.5)));
    renk = renk.mul(float(1).sub(dikis.mul(0.35))).mul(mod(floor(goz), 2).mul(0.08).add(0.94));
    // Alt yüzün ön kenarındaki hava ağızları
    const agiz = smoothstep(0.075, 0.055, c).mul(float(1).sub(attribute('kUst', 'float'))).mul(float(1).sub(dikis)).mul(float(1).sub(uc));
    renk = mix(renk, vec3(0.025, 0.018, 0.02), agiz);
    m.colorNode = renk;
    // İnce kumaş güneşi geçirir: alttan ve ters ışıkta ölü görünmesin
    m.emissiveNode = renk.mul(A.gunesRenk.mul(ileri(8).mul(0.7).add(0.07)).add(A.ufuk.mul(0.12))).mul(float(1).sub(agiz));
    const dalga = sin(zaman.mul(8.5).add(q.x.mul(31)).add(c.mul(7)).add(faz)).mul(0.6).add(sin(zaman.mul(3.1).sub(q.x.mul(13)).add(faz)).mul(0.4));
    m.positionNode = positionLocal.add(normalLocal.mul(dalga.mul(c.mul(c).mul(0.09).add(v.mul(v).mul(0.05)))));
    return m;
  };

  /** Güneş çok alçak olduğundan gerçek gölge parkura düşmez; kara yatan yumuşak bir gölge serilir */
  const golgeYap = () => {
    const geo = new THREE.PlaneGeometry(1, 1, GX, GZ); (geo.attributes.position as THREE.BufferAttribute).setUsage(THREE.DynamicDrawUsage);
    const koyu = uniform(0), m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
    const p = uv().sub(0.5).mul(vec2(GOLGE_EN, GOLGE_BOY)), x = p.x.div(YARI * 0.92), k = max(float(1).sub(x.mul(x).mul(0.82)), 0.05).sqrt().mul(KIRIS * 0.55);
    const kanat = smoothstep(0.55, -0.35, abs(p.y.add(0.35).sub(x.mul(x).mul(0.7))).sub(k)).mul(smoothstep(1.18, 0.82, abs(x)));
    const pilot = smoothstep(0.85, 0.15, length(p.sub(vec2(0, -1.0)).mul(vec2(1.4, 0.8))));
    m.colorNode = mix(vec3(0.015, 0.035, 0.09), A.sisMavi.mul(0.18), 0.4);
    m.opacityNode = max(kanat, pilot).mul(koyu);
    const ag = new THREE.Mesh(geo, m); ag.frustumCulled = false; ag.renderOrder = 1; return { ag, koyu };
  };

  const kanatlar: Kanat[] = [[0xb8341a, 0xf0e2c0, 0x3a1430, 0, 0xd9a21b], [0x178f8a, 0xf2c14a, 0x17284a, 2.4, 0x7a1f2e]].map(([a, b, c, faz, mont]) => {
    const g = new THREE.Group(); g.rotation.order = 'YXZ';
    for (const ag of [new THREE.Mesh(kg, kumas(a, b, c, faz)), new THREE.LineSegments(ig, ipM), new THREE.Mesh(pilotGeo(mont), pm)]) { ag.frustumCulled = false; if (ag.material === pm) { ag.scale.setScalar(1.25); ag.position.y = -0.14; } g.add(ag); }
    const { ag, koyu } = golgeYap(); ic.add(g, ag);
    return { g, golge: ag, koyu, x: 0, z: 0, yon: 0, yat: 0, faz };
  });

  let tetik = 1500, nokta = 1500, bas = -1, taraf = 1, tau = -1, on = 0, kac = 0;

  /** Parkur koordinatından yerleştir; yön ve yatış gidişten çıkar */
  const koy = (k: Kanat, s: number, u: number, h: number, dt: number, ilk: boolean, golgeGucu: number) => {
    yolda(s, yol); const x = yol.x + Math.cos(yol.yon) * u, z = yol.z + Math.sin(yol.yon) * u, y = yol.y + h;
    if (ilk) { k.yon = yol.yon; k.yat = 0; }
    else if (dt > 0) {
      const dx = x - k.x, dz = z - k.z;
      if (dx * dx + dz * dz > 1e-6) { let f = Math.atan2(dx, -dz) - k.yon; f = Math.atan2(Math.sin(f), Math.cos(f)); const a = 1 - Math.exp(-dt * 4); k.yon += f * a; k.yat += (kis(-f * 1.5, -0.55, 0.55) - k.yat) * (1 - Math.exp(-dt * 2.5)); }
    }
    k.x = x; k.z = z;
    k.g.position.set(x, y + Math.sin(tau * 1.3 + k.faz) * 0.25, z);
    k.g.rotation.set(Math.sin(tau * 0.9 + k.faz) * 0.04, -k.yon, k.yat + Math.sin(tau * 1.7 + k.faz) * 0.03);
    const yuk = y - yukseklikTek(x, z);
    k.koyu.value = golgeGucu * kis(1.25 - yuk / 30, 0, 1);
    const P = k.golge.geometry.attributes.position as THREE.BufferAttribute, c = Math.cos(k.yon), sn = Math.sin(k.yon), en = Math.cos(k.yat);
    for (let j = 0, i = 0; j <= GZ; j++) for (let n = 0; n <= GX; n++, i++) {
      const lx = (n / GX - 0.5) * GOLGE_EN * en, lf = (0.5 - j / GZ) * GOLGE_BOY, wx = x + c * lx + sn * lf, wz = z + sn * lx - c * lf;
      P.setXYZ(i, wx, yukseklikTek(wx, wz) + 0.07, wz);
    }
    P.needsUpdate = true;
  };

  const sifirla = () => { tau = -1; bas = -1; kac = 0; on = 0; ic.visible = false; };
  return {
    ad: 'parasut', grup, s: [1100, 2900], vakit: 'gunduz',
    baslat(tohum: number) { const r = rng(tohum ^ 0x5a7a); tetik = ara(1250, 2450, r()); taraf = r() < 0.5 ? -1 : 1; sifirla(); },
    guncelle(d: KizakDurum, dt: number) {
      const ilk = tau < 0;
      if (ilk) {
        // Tek bölüm koşusu tetik noktasının ilerisinden başlayabilir: o zaman başlangıçtan az sonra gelir
        if (bas < 0) bas = d.s;
        nokta = Math.max(tetik, bas + 60); if (d.s < nokta || d.s > Math.min(nokta + 120, 2750)) return;
        tau = 0; on = d.s + 52; ic.visible = true;
      } else tau += dt;
      zaman.value = tau;
      // Kızaktan yavaş uçar, oyuncu yetişir; çok yaklaşınca yana açılıp yükselir ki görüşü kapatmasın
      on += dt * kis(d.hiz * 0.62, 5, 11);
      const ara0 = on - d.s; if (ara0 < 19) kac = Math.min(1, kac + dt * 0.7);
      if (tau > 22 || d.s > 2900 || ara0 < -70) { ic.visible = false; return; }
      const k = kar01(0, 1, kac), u = ara(taraf * 10 * Math.cos(tau * 0.66), -taraf * 26, k);
      // Parkur ortasında alçak, kenardaki ağaç ve damların üstünde yüksek
      koy(kanatlar[0], on, u, ara(5.6 + Math.min(1, (u * u) / 100) * 4.5, 18, k), dt, ilk, 0.78);
      const a = tau * 0.32 + 1.1;
      koy(kanatlar[1], nokta + 125 + tau * 6 + Math.sin(a) * 18, -taraf * (6 + Math.cos(a) * 18), 21 - tau * 0.3, dt, ilk, 0.6);
    },
    sifirla,
  };
};
