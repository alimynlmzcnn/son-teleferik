import * as THREE from 'three/webgpu';
import { abs, cameraPosition, clamp, dot, exp, float, Fn, fog, fwidth, If, log, max, mix, normalize, oneMinus, positionWorld, pow, select, smoothstep, texture, uniform, vec2, vec3 } from 'three/tsl';
import { ara, kar01, kis } from '../core/rng';
import { gunesAcisi } from '../track/parkur';
import { ortakGurultu } from './dokular';
import { atolyeKubbesi, ayCiz, bosAnahtar, gokAni, GOKLER, HAVA, type Gok } from './gok';

/**
 * Tek ışık kaynağı gerçeği. Bütün malzemeler buradaki uniform'ları okur.
 * Renkler doğrusal (linear) uzaydadır.
 */
export const A = {
  gunesYon: uniform(new THREE.Vector3(0, 0.2, -1)),
  gunesRenk: uniform(new THREE.Color(1, 0.7, 0.4)), // şiddet dahil değil
  gokUst: uniform(new THREE.Color()), ufuk: uniform(new THREE.Color()), gunesUfuk: uniform(new THREE.Color()),
  sisMavi: uniform(new THREE.Color()), // orta uzaklıktaki soğuk hava rengi
  bulutRenk: uniform(new THREE.Color()),
  sisYogun: uniform(0.001), sisTaban: uniform(0), sisYukseklik: uniform(60),
  gece: uniform(0), gunesDisk: uniform(1), zaman: uniform(0), ruzgar: uniform(1),
  kizak: uniform(new THREE.Vector3()), // oyuncunun dünya konumu
  kizakHiz: uniform(0),
  yagis: uniform(1), // kar yağışının çarpanı; hava.ts okur
  // Atölye gökleri (gok.ts). stil 0 iken gölgelendiriciler klasik dala girer, aşağıdakiler etkisizdir.
  stil: uniform(0), orta: uniform(new THREE.Vector4()), hale: uniform(new THREE.Color()), sus: uniform(new THREE.Vector3()), // sus: buz halkası, güneş sütunu, disk
  ay: uniform(0), yildiz: uniform(0), kutup: uniform(new THREE.Vector2()), // ay: yarıçapın sinüsü; kutup: perde ve samanyolu gücü
  bulutGolge: uniform(new THREE.Color()), bulutAyar: uniform(new THREE.Vector4()), // eşik, geçiş, örtü, sıklık
  katman: uniform(new THREE.Vector4(0, 0, 1, 0)), esinti: uniform(0), // katman: yoğunluk, üst kot, yumuşaklık, uzakta açık kalan pay
  deniz: uniform(new THREE.Vector4(0, 1, 0, 0)), // bulut denizi: kot farkı, dalga payı, yakında açılma, şehir ışığı
};
type R3 = [number, number, number];
interface Anahtar { a: number; ust: R3; ufuk: R3; gufuk: R3; mavi: R3; gunes: R3; siddet: number; gok: R3; gokS: number; yer: R3; sis: number; bulut: R3; poz: number; gece: number }
/** Güneş yüksekliğine göre elle ayarlanmış renk anahtarları (büyükten küçüğe) */
const AN: Anahtar[] = [
  { a: 10, ust: [0.04, 0.13, 0.42], ufuk: [0.32, 0.46, 0.68], gufuk: [1.55, 0.74, 0.27], mavi: [0.2, 0.33, 0.58], gunes: [1, 0.62, 0.31], siddet: 7.4, gok: [0.36, 0.57, 1], gokS: 1.0, yer: [0.5, 0.5, 0.58], sis: 0.00033, bulut: [1.25, 0.85, 0.6], poz: 0.92, gece: 0 },
  { a: 6, ust: [0.04, 0.115, 0.36], ufuk: [0.36, 0.4, 0.56], gufuk: [1.6, 0.7, 0.26], mavi: [0.24, 0.34, 0.54], gunes: [1, 0.56, 0.25], siddet: 7.2, gok: [0.36, 0.54, 1], gokS: 0.9, yer: [0.42, 0.42, 0.52], sis: 0.00125, bulut: [1.3, 0.72, 0.42], poz: 1.0, gece: 0.05 },
  { a: 2.6, ust: [0.05, 0.105, 0.31], ufuk: [0.42, 0.33, 0.46], gufuk: [1.7, 0.52, 0.17], mavi: [0.22, 0.24, 0.43], gunes: [1, 0.41, 0.15], siddet: 5.2, gok: [0.44, 0.5, 0.98], gokS: 0.95, yer: [0.36, 0.33, 0.45], sis: 0.00095, bulut: [1.4, 0.52, 0.3], poz: 1.1, gece: 0.35 },
  { a: 0, ust: [0.035, 0.07, 0.23], ufuk: [0.3, 0.2, 0.36], gufuk: [1.25, 0.33, 0.16], mavi: [0.15, 0.16, 0.33], gunes: [1, 0.3, 0.13], siddet: 2.2, gok: [0.42, 0.46, 0.95], gokS: 0.75, yer: [0.26, 0.23, 0.36], sis: 0.00085, bulut: [1.05, 0.33, 0.27], poz: 1.25, gece: 0.7 },
  { a: -2.5, ust: [0.012, 0.036, 0.145], ufuk: [0.06, 0.085, 0.24], gufuk: [0.42, 0.15, 0.13], mavi: [0.07, 0.09, 0.22], gunes: [0.5, 0.52, 0.95], siddet: 0.42, gok: [0.34, 0.45, 1], gokS: 0.4, yer: [0.11, 0.12, 0.23], sis: 0.0008, bulut: [0.36, 0.16, 0.22], poz: 1.2, gece: 0.95 },
  { a: -5, ust: [0.009, 0.025, 0.1], ufuk: [0.052, 0.075, 0.2], gufuk: [0.25, 0.12, 0.15], mavi: [0.04, 0.06, 0.16], gunes: [0.4, 0.5, 1], siddet: 0.3, gok: [0.3, 0.43, 1], gokS: 0.32, yer: [0.08, 0.09, 0.18], sis: 0.0008, bulut: [0.12, 0.09, 0.17], poz: 1.3, gece: 1 },
];
const e = (o: THREE.Color, a: R3, b: R3, t: number, k = 1) => o.setRGB(ara(a[0], b[0], t) * k, ara(a[1], b[1], t) * k, ara(a[2], b[2], t) * k);

export function gunesYonu(s: number, o = new THREE.Vector3()) {
  const y = (Math.max(gunesAcisi(s), 1.1) * Math.PI) / 180;
  // Azimut: zirvede sol önde bulutların üstünde, ormanda yandan, köyde tam önde
  let az = -24; az = ara(az, -38, kar01(1000, 1250, s)); az = ara(az, -12, kar01(2000, 2250, s)); az = ara(az, -20, kar01(2950, 3100, s));
  az = (az * Math.PI) / 180;
  return o.set(Math.sin(az) * Math.cos(y), Math.sin(y), -Math.cos(az) * Math.cos(y));
}
export class Atmosfer {
  gunes = new THREE.DirectionalLight(0xffffff, 5);
  gok = new THREE.HemisphereLight(0xffffff, 0xffffff, 1);
  kubbe: THREE.Mesh;
  pozlama = 1; gece = 0; private g: Gok | null = null; private o = bosAnahtar();
  constructor() {
    this.gunes.castShadow = true;
    const m = new THREE.MeshBasicNodeMaterial({ side: THREE.BackSide, depthWrite: false, fog: false });
    m.colorNode = kubbeRengi();
    this.kubbe = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), m);
    this.kubbe.scale.setScalar(9000); this.kubbe.frustumCulled = false; this.kubbe.renderOrder = -100;
  }
  /** Atölyedeki gök seçimi: klasik, sabah, sis, dolunay, tipi, kutup. Uniform değiştirir, derleme yapmaz. */
  gokSec(id: string) {
    const g = this.g = GOKLER[id] ?? null, d = g?.deniz; A.stil.value = g ? 1 : 0; if (g?.ay) ayCiz();
    A.yagis.value = 1; A.ruzgar.value = g ? g.ruzgar : 1; A.esinti.value = g ? g.esinti : 0; A.ay.value = Math.sin(((g?.ay ?? 0) * Math.PI) / 180); A.kutup.value.set(g?.kutup ?? 0, g?.samanyolu ?? 0);
    if (d) A.deniz.value.fromArray(d); else A.deniz.value.set(0, 1, 0, 0); HAVA.pul = HAVA.ruzgar = HAVA.savrul = HAVA.perde = HAVA.akis = 0;
  }
  /** Seçili göğün renk ayarına eki; her karede bölümün kendi ayarından sonra çağrılır */
  renkEk(P: { doygun: { value: number }; kontrast: { value: number }; sicak: { value: THREE.Color }; golge: { value: THREE.Color } }) {
    if (!this.g) return; const o = this.o; P.doygun.value = o.doygun; P.kontrast.value = o.kontrast; P.sicak.value.setRGB(...o.sicak); P.golge.value.setRGB(...o.golge);
  }
  /** Atölye göğü: bütün değerler gok.ts anahtarlarından, tek geçişte */
  private atolye(g: Gok, s: number, y: number, zaman: number) {
    const o = this.o; gokAni(g, s, zaman, o); const a = (o.az * Math.PI) / 180, e = (o.el * Math.PI) / 180;
    A.gokUst.value.setRGB(...o.ust); A.ufuk.value.setRGB(...o.ufuk); A.gunesUfuk.value.setRGB(...o.gufuk); A.sisMavi.value.setRGB(...o.mavi); A.gunesRenk.value.setRGB(...o.gunes); A.bulutRenk.value.setRGB(...o.bulut); A.bulutGolge.value.setRGB(...o.bulutG); A.hale.value.setRGB(...o.hale);
    A.orta.value.fromArray(o.orta); A.sus.value.set(o.buz, o.sutun, o.disk); A.bulutAyar.value.fromArray(o.bulutA); A.katman.value.fromArray(o.katman); if (g.bagli) A.katman.value.y += y;
    A.sisYogun.value = o.sis; A.sisTaban.value = y; A.gece.value = this.gece = o.gece; A.gunesDisk.value = o.isin; A.yildiz.value = o.yildiz; A.zaman.value = zaman; A.gunesYon.value.set(Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e));
    this.gunes.color.copy(A.gunesRenk.value); this.gunes.intensity = o.siddet; this.gok.color.setRGB(...o.gok); this.gok.groundColor.setRGB(...o.yer); this.gok.intensity = o.gokS; this.pozlama = o.poz;
    A.yagis.value = o.hava[0]; HAVA.pul = o.hava[1]; HAVA.ruzgar = o.hava[2]; HAVA.savrul = o.hava[3]; HAVA.perde = o.perde[0]; HAVA.akis = o.perde[1];
  }
  /** Oyuncunun parkur konumuna göre bütün ışığı ayarlar */
  guncelle(s: number, y: number, kam: THREE.Vector3, zaman: number) {
    if (this.g) { this.atolye(this.g, s, y, zaman); this.kubbe.position.copy(kam); return; }
    const a = gunesAcisi(s); let i = 0; while (i < AN.length - 2 && AN[i + 1].a > a) i++;
    const p = AN[i], q = AN[i + 1], t = kis((p.a - a) / (p.a - q.a), 0, 1);
    e(A.gokUst.value, p.ust, q.ust, t); e(A.ufuk.value, p.ufuk, q.ufuk, t); e(A.gunesUfuk.value, p.gufuk, q.gufuk, t);
    e(A.sisMavi.value, p.mavi, q.mavi, t); e(A.gunesRenk.value, p.gunes, q.gunes, t); e(A.bulutRenk.value, p.bulut, q.bulut, t);
    A.sisYogun.value = ara(p.sis, q.sis, t); A.sisTaban.value = y; A.gece.value = this.gece = ara(p.gece, q.gece, t);
    A.gunesDisk.value = kar01(-1.2, 0.2, a); A.zaman.value = zaman;
    gunesYonu(s, A.gunesYon.value);
    this.gunes.color.copy(A.gunesRenk.value); this.gunes.intensity = ara(p.siddet, q.siddet, t);
    e(this.gok.color, p.gok, q.gok, t); e(this.gok.groundColor, p.yer, q.yer, t); this.gok.intensity = ara(p.gokS, q.gokS, t);
    this.pozlama = ara(p.poz, q.poz, t);
    this.kubbe.position.copy(kam);
  }
}
/** Yöne göre gök rengi. disk=true: güneş diski, bulut ve yıldız da eklenir. Sis bunun sade halini kullanır. */
export const gokRengi = (yon: any, disk: boolean) => {
  const y = max(yon.y, 0), mu = max(dot(yon, A.gunesYon), 0);
  const yat = normalize(vec3(yon.x, 0.0001, yon.z)), gyat = normalize(vec3(A.gunesYon.x, 0, A.gunesYon.z));
  const muh = dot(yat, gyat).mul(0.5).add(0.5);
  let c: any = mix(A.ufuk, A.gokUst, oneMinus(exp(y.mul(-4.2))));
  const bant = exp(y.mul(-7.5)).mul(pow(muh, 5));
  c = mix(c, A.gunesUfuk, bant.mul(0.85));
  c = c.add(A.gunesUfuk.mul(pow(mu, 14).mul(0.32)));
  if (!disk) return c;
  c = c.add(A.gunesUfuk.mul(pow(mu, 180).mul(0.9)).mul(A.gunesDisk));
  // Yüksek ince bulutlar
  const p = yon.xz.div(yon.y.add(0.09)).mul(0.055).add(vec2(A.zaman.mul(0.0004), 0));
  const g = ortakGurultu();
  const n = texture(g, p.mul(vec2(1, 2.6))).r.mul(0.62).add(texture(g, p.mul(vec2(3.1, 6.4)).add(0.37)).g.mul(0.38));
  const b = smoothstep(0.5, 0.72, n).mul(smoothstep(0.02, 0.2, yon.y)).mul(oneMinus(smoothstep(0.55, 0.95, yon.y)));
  c = mix(c, mix(A.ufuk, A.bulutRenk, clamp(muh.mul(muh).add(0.15), 0, 1)), b.mul(0.62));
  // Yıldızlar
  const yg = texture(g, yon.xz.div(yon.y.add(0.4)).mul(2.3)).a;
  c = c.add(vec3(0.8, 0.88, 1).mul(smoothstep(0.9965, 1, yg)).mul(smoothstep(0.75, 1, A.gece)).mul(smoothstep(0.12, 0.5, yon.y)).mul(0.5));
  const dsk = smoothstep(0.99988, 0.99994, mu);
  c = c.add(A.gunesRenk.mul(dsk.mul(38)).mul(A.gunesDisk).mul(oneMinus(b.mul(0.6))));
  return c;
};
/** Kubbe: klasik dal eski hesabın aynısı; öteki dal sisle aynı sade gökten başlar */
const kubbeRengi = () => Fn(() => {
  const yon: any = normalize(positionWorld.sub(cameraPosition)).toVar(), px = fwidth(yon).length().mul(0.6).toVar(), c: any = vec3(0).toVar();
  If(A.stil.lessThan(0.5), () => { c.assign(gokRengi(yon, true)); }).Else(() => { c.assign(gokRengi(yon, false)); atolyeKubbesi(A, yon, px, c); });
  return c;
})();
/** scene.fogNode için: uzaklık + yükseklik sisi, önce maviye sonra ufuk rengine döner */
export const sisDugumu = () => {
  const v = positionWorld.sub(cameraPosition), d = v.length(), yon = v.div(d);
  const ort = positionWorld.y.add(cameraPosition.y).mul(0.5).sub(A.sisTaban);
  const yuk = exp(clamp(ort.div(A.sisYukseklik), -1.2, 5).negate()).clamp(0.12, 2.2);
  const f: any = Fn(() => {
    const f: any = float(0).toVar();
    If(A.stil.lessThan(0.5), () => {
      const ham = oneMinus(exp(d.mul(A.sisYogun).mul(yuk).negate())); f.assign(ham.mul(oneMinus(smoothstep(900, 6000, d).mul(0.2))));
    }).Else(() => {
      // Üst kotu belli katman: yoğunluk kot boyunca 1'den 0'a yumuşak iner, ışın boyunca ortalaması kapalı biçimde alınır
      const K = A.katman, a = clamp(cameraPosition.y.sub(K.y).div(K.z), -40, 40).toVar(), b = clamp(positionWorld.y.sub(K.y).div(K.z), -40, 40).toVar(), L = (q: any) => log(exp(q).add(1)), fark = b.sub(a);
      const pay = select(abs(fark).lessThan(0.02), exp(a).add(1).reciprocal(), oneMinus((L(b) as any).sub(L(a)).div(fark)));
      const es = texture(ortakGurultu(), positionWorld.xz.div(170).sub(vec2(A.zaman.mul(0.055), A.zaman.mul(0.02)))).level(float(1)).r;
      const kal = d.mul(A.sisYogun.mul(yuk).mul(mix(float(1), es.mul(1.5).add(0.25), A.esinti)).add(K.x.mul(pay as any)));
      f.assign(oneMinus(exp(kal.negate())).mul(oneMinus(smoothstep(900, 6000, d).mul(K.w))));
    });
    return f;
  })();
  const uf = gokRengi(normalize(vec3(yon.x, max(yon.y, 0.012), yon.z)), false);
  const renk = mix(A.sisMavi, uf, smoothstep(0.12, 0.85, f));
  return fog(renk, f);
};
