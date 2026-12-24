import * as THREE from 'three/webgpu';
import * as TSL from 'three/tsl';
import { kar01, kis, rng } from '../../core/rng';
import { A } from '../../render/atmosfer';
import { yandan, yolda } from '../../track/parkur';
import type { Surpriz, SurprizKur } from './tur';

const { cameraPosition, dot, float, max, normalize, oneMinus, positionWorld, pow, texture, uniform, uv, vec3 } = TSL as any;

/** Zarf kesiti [yükseklik, yarıçap], ağızdan tepeye (m) */
const KESIT: [number, number][] = [[0, 1.9], [2, 3.3], [4.5, 5.6], [7.5, 7.8], [10.5, 9.1], [13.5, 9.5], [16.2, 8.9], [18.8, 7.2], [20.8, 4.8], [22, 2.5], [22.4, 0.05]];
const BOY = 22.4, DILIM = 16;

function zarfGeo() {
  const egri = new THREE.SplineCurve(KESIT.map(([y, r]) => new THREE.Vector2(r, y))), NY = 48, NA = DILIM * 8;
  const poz: number[] = [], uvler: number[] = [], ix: number[] = [], p = new THREE.Vector2();
  for (let j = 0; j <= NY; j++) {
    egri.getPoint(j / NY, p);
    for (let i = 0; i <= NA; i++) {
      // Dikişlerde içe çeken halat, dilimlerin arasında şişen kumaş
      const a = (i / NA) * Math.PI * 2, r = Math.max(0, p.x) * (0.955 + 0.065 * Math.sqrt(Math.abs(Math.sin((i / NA) * Math.PI * DILIM))));
      poz.push(Math.sin(a) * r, p.y, Math.cos(a) * r); uvler.push(i / NA, p.y / BOY);
      if (i < NA && j < NY) { const k = j * (NA + 1) + i; ix.push(k, k + 1, k + NA + 1, k + 1, k + NA + 2, k + NA + 1); }
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(poz, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uvler, 2)); g.setIndex(ix); g.computeVertexNormals();
  return g;
}

/** Dokuma ızgarasında bir hücre. Tuval 128 x 160 ilmek; desen çevrede sekiz kez döner. */
const EN = 128, YUK = 160, HUCRE = 8;
type Boya = (x: number, y: number) => string;
function doku(boya: Boya) {
  const c = document.createElement('canvas'); c.width = EN * HUCRE; c.height = YUK * HUCRE;
  const g = c.getContext('2d')!, r = rng(19);
  for (let y = 0; y < YUK; y++) for (let x = 0; x < EN; x++) { g.fillStyle = boya(x, y); g.fillRect(x * HUCRE, (YUK - 1 - y) * HUCRE, HUCRE, HUCRE); }
  // Elde boyanmış iplik: hücreden hücreye hafif ton oynar
  for (let y = 0; y < YUK; y++) for (let x = 0; x < EN; x++) { const v = r(); g.fillStyle = v < 0.5 ? `rgba(20,8,4,${v * 0.22})` : `rgba(255,236,200,${(v - 0.5) * 0.16})`; g.fillRect(x * HUCRE, y * HUCRE, HUCRE, HUCRE); }
  g.fillStyle = 'rgba(30,14,8,.55)';
  for (let i = 0; i <= DILIM; i++) g.fillRect((i / DILIM) * c.width - 3, 0, 6, c.height);
  for (const v of [0.06, 0.93]) g.fillRect(0, (1 - v) * c.height, c.width, 7);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.anisotropy = 8;
  return t;
}

const KIRMIZI = '#a3231c', CIVIT = '#1d2b5c', SAFRAN = '#e09a2b', KREM = '#eadcba', KOYU = '#3a1712', YESIL = '#1f6a5c';
/** Kilim: testere dişi kenarlar, basamaklı göbek, koçboynuzu */
const kilim: Boya = (x, y) => {
  const m = Math.abs((x % 32) - 15.5) - 0.5; // 0..15, motif ortasından uzaklık
  const disli = (taban: number, a: string, b: string) => (y - taban < Math.abs((x % 8) - 3.5) + 0.5 ? a : b);
  if (y < 12) return y < 4 ? KOYU : disli(4, KOYU, KIRMIZI);
  if (y < 26) return y < 14 || y >= 24 ? KREM : Math.abs((x % 12) - 5.5) + Math.abs(y - 18.5) < 5 ? (Math.abs((x % 12) - 5.5) + Math.abs(y - 18.5) < 2 ? SAFRAN : KIRMIZI) : CIVIT;
  if (y < 34) return y < 28 || y >= 32 ? KOYU : ((x + (y < 30 ? y : 59 - y)) % 8) < 4 ? SAFRAN : KOYU;
  if (y < 108) {
    const dy = Math.abs(y - 70.5) - 0.5, bas = Math.floor(m / 2) * 2 + Math.floor(dy / 4) * 2; // basamaklı baklava
    // Koçboynuzu: göbeğin altında ve üstünde dışa kıvrılan iki kanca
    const k = dy - 24, boynuz = (k >= 0 && k < 3 && m < 10) || (m >= 7 && m < 10 && k >= -5 && k < 3) || (m >= 3 && m < 8 && k >= -5 && k < -2) || (m < 2 && k >= 0 && k < 10);
    if (bas < 4) return KREM; if (bas < 8) return KOYU; if (bas < 12) return SAFRAN; if (bas < 16) return CIVIT; if (bas < 22) return KREM;
    if (bas < 24) return KOYU;
    if (boynuz) return KREM;
    // Göbekler arasındaki küçük göz
    const g = (15 - m) + dy / 2; if (g < 7) return g < 3 ? SAFRAN : YESIL;
    return KIRMIZI;
  }
  if (y < 116) return y < 110 || y >= 114 ? KOYU : ((x + (y < 112 ? y : 223 - y)) % 8) < 4 ? KREM : KOYU;
  if (y < 130) return y < 118 || y >= 128 ? SAFRAN : Math.abs((x % 16) - 7.5) < Math.abs(y - 122.5) + 1 ? CIVIT : KREM;
  return y < 136 ? disli(130, KOYU, KIRMIZI) : y < 142 ? KIRMIZI : disli(142, KIRMIZI, CIVIT);
};
/** İkinci balon uzaktan ayrışsın diye sade: dikey dilimler ve tek testere kuşak */
const dilimli: Boya = (x, y) => {
  const d = Math.floor(x / 8) % 4, z = Math.abs((x % 16) - 7.5);
  if (y > 60 + z && y < 82 + z) return y > 66 + z && y < 76 + z ? SAFRAN : KREM;
  if (y < 14 || y > 146) return CIVIT;
  return d === 0 ? KREM : d === 2 ? SAFRAN : YESIL;
};

function zarfMalzemesi(harita: THREE.Texture, alev: any) {
  const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.68, side: THREE.DoubleSide });
  const renk: any = texture(harita).rgb, v: any = uv().y;
  m.colorNode = renk;
  // İnce kumaş: güneş arkadayken ışık geçer; alev ağızdan yukarı doğru içini aydınlatır
  const arkadan = pow(max(dot(normalize(positionWorld.sub(cameraPosition)), A.gunesYon), 0), 3).mul(0.55).add(0.05);
  const ic = pow(oneMinus(v), 1.5).mul(2.6).add(0.3).mul(alev);
  m.emissiveNode = renk.mul((A.gunesRenk as any).mul(arkadan).add(vec3(1, 0.56, 0.2).mul(ic)));
  return m;
}

interface Balon { g: THREE.Group; alev: any; dil: THREE.Object3D; hale: THREE.Sprite; bas: THREE.Vector3; yol: THREE.Vector3; periyot: number; faz: number }

export const kur: SurprizKur = () => {
  const grup = new THREE.Group(); grup.name = 'surpriz-balon'; grup.visible = false;
  const zarf = zarfGeo();
  const hasir = new THREE.MeshStandardNodeMaterial({ color: 0x6b4222, roughness: 0.95 }), koyu = new THREE.MeshStandardNodeMaterial({ color: 0x1c120d, roughness: 0.8 });
  const sepet = new THREE.CylinderGeometry(1.7, 1.45, 1.9, 4, 1).rotateY(Math.PI / 4), kenar = new THREE.TorusGeometry(1.7, 0.16, 6, 4).rotateX(Math.PI / 2).rotateY(Math.PI / 4);
  const ip = new THREE.CylinderGeometry(0.06, 0.06, 1, 4), govde = new THREE.CapsuleGeometry(0.28, 0.55, 3, 8), kafa = new THREE.SphereGeometry(0.22, 10, 8);
  const dilGeo = new THREE.SphereGeometry(1, 12, 10).translate(0, 0.85, 0), yukari = new THREE.Vector3(0, 1, 0);
  const ag = (g: THREE.BufferGeometry, m: THREE.Material, ana: THREE.Object3D, x = 0, y = 0, z = 0) => { const a = new THREE.Mesh(g, m); a.position.set(x, y, z); ana.add(a); return a; };

  const balonYap = (boya: Boya, olcek: number): Balon => {
    const g = new THREE.Group(), alev = uniform(0); g.scale.setScalar(olcek); grup.add(g);
    ag(zarf, zarfMalzemesi(doku(boya), alev), g);
    ag(sepet, hasir, g, 0, -5.2); ag(kenar, koyu, g, 0, -4.25); ag(kenar, koyu, g, 0, -6.1).scale.setScalar(0.87);
    for (const [x, z] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const a = new THREE.Vector3(x * 1.15, -4.25, z * 1.15), b = new THREE.Vector3(x * 1.34, 0.05, z * 1.34), o = ag(ip, koyu, g);
      o.position.copy(a).lerp(b, 0.5); o.scale.y = a.distanceTo(b); o.quaternion.setFromUnitVectors(yukari, b.sub(a).normalize());
    }
    for (const x of [-0.55, 0.6]) { ag(govde, koyu, g, x, -4.1, x * 0.4); ag(kafa, hasir, g, x, -3.4, x * 0.4); }
    ag(sepet, koyu, g, 0, -1.9).scale.set(0.3, 0.25, 0.3); // ocak
    // Alev: eklemeli iki damla ve çevresine yayılan yumuşak hale
    const dil = new THREE.Group(); dil.position.y = -1.7; g.add(dil);
    for (const [r, h, renk, guc] of [[0.85, 2.3, [1, 0.3, 0.04], 2.6], [0.45, 1.35, [1, 0.72, 0.32], 5]] as [number, number, [number, number, number], number][]) {
      const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
      m.colorNode = vec3(...renk).mul(guc); m.opacityNode = alev.mul(oneMinus((uv().y as any)).mul(0.6).add(0.4));
      ag(dilGeo, m, dil).scale.set(r, h, r);
    }
    const hm = new THREE.SpriteNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
    hm.colorNode = vec3(1, 0.45, 0.12); hm.opacityNode = pow(max(float(1).sub((uv() as any).sub(0.5).length().mul(2)), 0), 2.2).mul(alev).mul(0.55);
    const hale = new THREE.Sprite(hm as any); hale.position.y = 0.6; g.add(hale);
    return { g, alev, dil, hale, bas: new THREE.Vector3(), yol: new THREE.Vector3(), periyot: 8, faz: 0 };
  };
  const balonlar = [balonYap(kilim, 1.3), balonYap(dilimli, 1.1)];

  /** Koşu saatine bağlı; aynı tohum ve aynı an aynı kareyi verir */
  const yerlestir = (t: number, zaman: number) => {
    for (const b of balonlar) {
      b.g.position.copy(b.bas).addScaledVector(b.yol, t);
      // Ocak yanınca yükselir, sönünce ağır ağır alçalır
      const f = (t + b.faz) % b.periyot, yanis = kar01(0, 0.25, f) * (1 - kar01(2, 2.7, f)), titre = 0.86 + 0.09 * Math.sin(zaman * 23 + b.faz) + 0.05 * Math.sin(zaman * 41);
      b.g.position.y += 1.4 * Math.sin(((f - 1.5) / b.periyot) * Math.PI * 2);
      b.g.rotation.y = b.faz + t * 0.018; b.g.rotation.z = 0.02 * Math.sin(t * 0.37 + b.faz);
      b.alev.value = kis(yanis * titre, 0, 1);
      b.dil.scale.set(1, 0.6 + 0.5 * titre * yanis, 1); b.dil.visible = b.hale.visible = yanis > 0.01; b.hale.scale.setScalar(7 + 7 * titre);
    }
  };

  const s: Surpriz = {
    ad: 'balon', grup, s: [100, 1050], vakit: 'gunduz',
    baslat(tohum) {
      const r = rng(tohum);
      // Sol vadi: kablo (13 m) ve pistten en az 70 m açıkta, pist kotunun üstünde
      balonlar.forEach((b, i) => {
        const yer = (i ? 990 : 510) + r() * 30, u = -(74 + r() * 12), p = yandan(yer, u);
        b.bas.set(p.x, p.y + (i ? 58 : 50) + r() * 6, p.z);
        const ileri = yolda(yer).yon, hiz = 1.1 + r() * 0.6;
        b.yol.set(Math.sin(ileri) * hiz, -0.12, -Math.cos(ileri) * hiz);
        b.periyot = 7.5 + r() * 2.5; b.faz = i ? r() * b.periyot : b.periyot - 4 - r();
      });
      grup.visible = true; yerlestir(0, 0);
    },
    guncelle(d, _dt, zaman) {
      grup.visible = d.s < 1150;
      if (grup.visible) yerlestir(d.t, zaman);
    },
    sifirla() { grup.visible = false; },
  };
  return s;
};
