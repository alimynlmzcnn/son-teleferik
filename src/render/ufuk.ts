import * as THREE from 'three/webgpu';
import { attribute, cameraPosition, clamp, dot, exp, float, instanceIndex, max, mix, normalize, normalWorld, normalWorldGeometry, oneMinus, positionGeometry, positionLocal, positionWorld, pow, smoothstep, texture, uniform, uv, vec2, vec3, hash, transformNormalToView } from 'three/tsl';
import { fbm, gurultu, kar01, rng } from '../core/rng';
import { ORNEK, TOPLAM } from '../track/parkur';
import { A, gokRengi } from './atmosfer';
import { ortakGurultu } from './dokular';

/** Sırtlı gürültü: keskin tepe çizgileri */
const sirt = (x: number, y: number, t: number) => { let v = 0, g = 0.55, f = 1, p = 1; for (let i = 0; i < 6; i++) { const q = gurultu(x * f, y * f, t + i * 7), n = 1 - Math.sqrt(q * q + 0.012); v += n * n * g * p; p = Math.min(1, n * 1.4); f *= 2.07; g *= 0.5; } return v; };

export class Ufuk {
  grup = new THREE.Group();
  private bulut: THREE.Mesh; private isik: THREE.InstancedMesh; private halka = new THREE.Group(); private bulutOpak = uniform(1);
  constructor() {
    const g = ortakGurultu();
    const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.95 });
    const n2 = texture(g, positionWorld.xz.div(900)), n3 = texture(g, positionWorld.xz.div(230));
    const kaya = oneMinus(smoothstep(0.62, 0.8, normalWorldGeometry.y.add(n3.r.sub(0.5).mul(0.35)))).mul(0.85);
    m.colorNode = mix(vec3(0.78, 0.82, 0.9), vec3(0.085, 0.09, 0.115), max(kaya, oneMinus(smoothstep(0.3, 0.55, attribute('kot', 'float') as any)).mul(smoothstep(0.35, 0.6, n2.r)).mul(0.8)));
    m.normalNode = transformNormalToView(normalize(normalWorldGeometry.add(vec3(n3.r.sub(0.5), 0, n3.g.sub(0.5)).mul(0.9))));
    // Beş derinlik katmanı; önde (kuzeyde, ova yönünde) alçalır
    const KAT = [[2300, 330, 520], [3100, 380, 700], [4100, 420, 860], [5300, 480, 1050], [6900, 520, 1250]];
    KAT.forEach(([r, gen, yuk], q) => {
      const A1 = 420, B1 = 14, poz: number[] = [], kot: number[] = [], ix: number[] = [];
      for (let b = 0; b <= B1; b++) for (let a = 0; a <= A1; a++) {
        const t = (a / A1) * Math.PI * 2, v = b / B1, rr = r + (v - 0.5) * gen * 3.4, x = Math.sin(t) * rr, z = -Math.cos(t) * rr;
        const on = kar01(0.35, 0.95, Math.cos(t + 0.12)); // 1: ova yönü
        const zarf = Math.pow(Math.sin(v * Math.PI), 1.15), s = sirt(x / 1150 + q * 9, z / 1150, 50 + q), h = zarf * (s * yuk) * (1 - on * (q < 3 ? 0.86 : 0.5));
        poz.push(x, h - 130 - q * 10, z); kot.push(Math.min(1, h / yuk));
        if (a < A1 && b < B1) { const k = b * (A1 + 1) + a; ix.push(k, k + 1, k + A1 + 1, k + 1, k + A1 + 2, k + A1 + 1); }
      }
      const ge = new THREE.BufferGeometry(); ge.setAttribute('position', new THREE.Float32BufferAttribute(poz, 3)); ge.setAttribute('kot', new THREE.Float32BufferAttribute(kot, 1)); ge.setIndex(ix); ge.computeVertexNormals();
      const a = new THREE.Mesh(ge, m); a.frustumCulled = false; this.halka.add(a);
    });
    // Ova tabanı
    const ov = new THREE.MeshStandardNodeMaterial({ roughness: 1 }); const on = texture(g, positionWorld.xz.div(1400)), oi = texture(g, positionWorld.xz.div(210));
    ov.colorNode = mix(vec3(0.5, 0.54, 0.62), vec3(0.07, 0.075, 0.09), smoothstep(0.42, 0.62, on.g.mul(0.6).add(oi.r.mul(0.4))));
    const ova = new THREE.Mesh(new THREE.RingGeometry(0, 8200, 96, 6).rotateX(-Math.PI / 2), ov); ova.position.y = -128; this.halka.add(ova);
    this.grup.add(this.halka);
    // Bulut denizi: yer değiştiren yüzey; tepeleri güneşi, çukurları göğü yansıtır
    const bm = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: true, fog: false });
    const kabart = (p: any) => { const k = p.add(vec2(A.zaman.mul(2.2), A.zaman.mul(0.7))); return texture(g, k.div(2600)).r.mul(150).add(texture(g, k.div(760)).g.mul(62)).add(texture(g, k.div(210)).r.mul(16)); };
    const pw = positionLocal.xz.add(uniform(new THREE.Vector2()).onObjectUpdate(({ object }: any, self: any) => self.value.set(object.position.x, object.position.z)));
    const h0 = kabart(pw).mul(A.deniz.y); bm.positionNode = positionLocal.add(vec3(0, h0, 0));
    const q = positionWorld.xz, e = 9, hx = kabart(q.add(vec2(e, 0))).sub(kabart(q.sub(vec2(e, 0)))).mul(A.deniz.y), hz = kabart(q.add(vec2(0, e))).sub(kabart(q.sub(vec2(0, e)))).mul(A.deniz.y);
    const nb = normalize(vec3(hx.negate(), 2 * e, hz.negate())), li = clamp(dot(nb, A.gunesYon).mul(1.5).add(0.28), 0, 1), V = normalize(positionWorld.sub(cameraPosition)), il = pow(max(dot(V, A.gunesYon), 0), 6);
    const kt = smoothstep(70, 175, kabart(q));
    const bsis = smoothstep(500, 4300, positionLocal.xz.length()).mul(0.86);
    // Gece göklerinde şehir bulutun altından vurur: varılacak yer zirveden görünür
    const sx = ORNEK.x[TOPLAM], sz = ORNEK.z[TOPLAM], sd = q.sub(vec2(sx, sz)).length(), sIsik = vec3(1, 0.47, 0.16).mul(exp(sd.div(-520)).mul(smoothstep(0.35, 0.7, texture(g, q.div(640)).g).mul(0.8).add(0.35)).mul(oneMinus(kt.mul(0.75))).mul(A.deniz.w));
    bm.colorNode = mix(mix(A.sisMavi.mul(0.85).add(A.gokUst.mul(0.35)), A.bulutRenk.mul(0.82), li.mul(kt.mul(0.75).add(0.25))).add(A.gunesUfuk.mul(il.mul(0.4).mul(kt.mul(0.7).add(0.3)))), gokRengi(normalize(vec3(V.x, 0.015, V.z)), false), bsis).add(sIsik);
    bm.opacityNode = this.bulutOpak.mul(oneMinus(smoothstep(2600, 4600, positionLocal.xz.length()))).mul(mix(float(1), smoothstep(25, 190, positionWorld.sub(cameraPosition).length()), A.deniz.z));
    this.bulut = new THREE.Mesh(new THREE.PlaneGeometry(9600, 9600, 300, 300).rotateX(-Math.PI / 2), bm); this.bulut.position.y = 235; this.bulut.frustumCulled = false; this.bulut.renderOrder = -5; this.grup.add(this.bulut);
    // Ovaya yayılan şehir ışıkları
    const r = rng(88), say = 5200, sp = new THREE.SpriteNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
    const im = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), sp as any, say), yer = new Float32Array(say * 4), x0 = sx, z0 = sz, M = new THREE.Matrix4();
    for (let i = 0; i < say; i++) {
      const aci = (r() - 0.5) * 2.1, d = 420 + Math.pow(r(), 0.75) * 5200; let x = x0 + Math.sin(aci) * d, z = z0 - Math.cos(aci) * d;
      if (fbm(x / 700, z / 700, 2, 12) < -0.12 && r() < 0.85) { i--; continue; }
      if (r() < 0.55) { x = Math.round(x / 90) * 90 + (r() - 0.5) * 9; } // caddeler
      yer[i * 4] = x; yer[i * 4 + 1] = -116 + r() * 14; yer[i * 4 + 2] = z; yer[i * 4 + 3] = r(); im.setMatrixAt(i, M);
    }
    im.geometry.setAttribute('yer', new THREE.InstancedBufferAttribute(yer, 4));
    const yr = attribute('yer', 'vec4') as any, uzk = yr.xyz.sub(cameraPosition).length();
    sp.positionNode = yr.xyz; sp.scaleNode = max(uzk.mul(0.0024), 0.9).mul(yr.w.mul(0.7).add(0.6)) as any;
    const mer = uv().sub(0.5).length(), renk = mix(vec3(1, 0.55, 0.2), vec3(0.85, 0.92, 1), smoothstep(0.78, 0.82, yr.w));
    const kirp = hash(instanceIndex).mul(30).add(A.zaman.mul(2.3)).sin().mul(0.18).add(0.85);
    sp.colorNode = renk.mul(kirp).mul(exp(uzk.mul(-0.00022))).mul(2.4).mul(exp(uzk.mul(A.katman.x.add(A.sisYogun)).mul(A.stil).negate())); sp.opacityNode = oneMinus(smoothstep(0.05, 0.5, mer)).pow(2).mul(smoothstep(0.55, 0.95, A.gece));
    im.frustumCulled = false; this.isik = im; this.grup.add(im);
    void float; void oneMinus; void normalWorld; void positionGeometry;
  }
  guncelle(s: number, x: number, z: number) {
    // Oyuncuyla birlikte kısmen kayar: dağlar yavaş, inandırıcı paralaks verir
    this.halka.position.set(x * 0.86, 0, z * 0.86);
    this.bulut.position.x = x; this.bulut.position.z = z;
    const D = A.deniz.value; this.bulut.position.y = 235 + D.x; // sis göğünde deniz yükselir, oyuncu içine dalarken açılır
    const o = D.y === 0 ? 0 : D.z > 0 ? 1 - kar01(850, 1000, s) : 1 - kar01(820, 1090, s); this.bulutOpak.value = o; this.bulut.visible = o > 0.01; this.isik.visible = s > 1900;
  }
}
