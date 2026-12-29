import * as THREE from 'three/webgpu';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import type { DenizSistemi, HayaletSistemi, YanKarakter } from '../contracts/sahne';
import { bereKur } from './bere';
import { Bakis } from './canli';
import { Deniz } from './deniz';
import { HayaletGorsel } from './hayalet';
import { Iskelet, YayKemik } from './iskelet';
import { karakterMalzemesi, malzemeAyar, type MalzemeAyar } from './malzeme';
import { ayaktaPoz, can, oturPoz } from './pozlar';
import { rapierHazir } from './ragdoll';
import { karakterStilKur } from './stil';
import { Yuruyus } from './yuruyus';

const TABAN = import.meta.env.BASE_URL;
async function yukle(ad: string, ayar: MalzemeAyar) {
  const g = await new GLTFLoader().loadAsync(`${TABAN}varlik/${ad}.glb`), kok = g.scene.children[0] as THREE.Object3D;
  kok.traverse((o: any) => { if (o.isMesh) { const m = o.material; o.material = karakterMalzemesi(m.map, m.normalMap, ayar); m.dispose(); o.castShadow = o.receiveShadow = true; o.frustumCulled = false; } });
  kok.removeFromParent(); return kok;
}
type YanPoz = Parameters<YanKarakter['poz']>[0];
class Yan implements YanKarakter {
  grup = new THREE.Group(); private temel: 'ayakta' | 'otur' = 'ayakta'; private son: YanPoz | null = null; private sonT = 0; private sac: YayKemik[] = []; private iv = new THREE.Vector3(); private hv = new THREE.Vector3(); private telefon: THREE.Mesh; private yol = new Yuruyus(); private ana: THREE.Object3D | null = null; private bakis = new Bakis(); private hedef: THREE.Vector3 | null = null; private konusuyor = false; private hv0 = new THREE.Vector3();
  /** oturma yüksekliği (m) */ oturma = 0.44;
  constructor(public s: Iskelet, model: THREE.Object3D, private yas: number, ad: string) {
    this.grup.name = ad; this.grup.add(model); this.sac = [new YayKemik(s, 'sac1', [0, -0.1, 0.03], 160, 6, 0.03, 0.3), new YayKemik(s, 'sac2', [0, -0.12, 0.005], 120, 5, 0.04, 0.4)];
    this.telefon = new THREE.Mesh(new THREE.BoxGeometry(0.071, 0.146, 0.008), new THREE.MeshStandardNodeMaterial({ color: 0x15171b, roughness: 0.25, emissive: 0x9fc4ff, emissiveIntensity: 0 })); this.telefon.castShadow = true; this.telefon.visible = false; this.grup.add(this.telefon); this.poz('ayakta', 0);
  }
  canli(h: THREE.Vector3 | null, konusuyor: boolean) { this.hedef = h ? this.hv0.copy(h) : null; this.konusuyor = konusuyor; }
  basYeri(o: THREE.Vector3) { this.grup.updateWorldMatrix(true, false); return o.copy(this.s.p('bas')).applyMatrix4(this.grup.matrixWorld); }
  poz(ad: YanPoz, t: number) {
    const s = this.s, yeni = ad !== this.son; if (yeni) { s.gecis(this.son === null ? 0 : 0.4); this.son = ad; if (ad === 'ayakta' || ad === 'otur' || ad === 'yuru') this.temel = ad === 'otur' ? 'otur' : 'ayakta'; if (ad === 'uyu') this.temel = 'otur'; }
    const dt = Math.min(0.1, Math.max(0, t - this.sonT)); this.sonT = t;
    { const g = this.grup; if (g.parent !== this.ana) { this.ana = g.parent; this.yol.sifirla(); this.bakis.sifirla(); } this.yol.olc(g.position.x, g.position.z, g.rotation.y, dt, s.S); this.bakis.guncelle(this.hedef, this.konusuyor, g, s.p('bas'), dt); }
    if (this.temel === 'otur') oturPoz(s, { t, tur: ad === 'yuru' || ad === 'ayakta' ? 'otur' : ad, y: this.oturma, canli: this.bakis }); else ayaktaPoz(s, { t, tur: ad === 'otur' || ad === 'uyu' ? 'ayakta' : ad, yas: this.yas, yol: this.yol, canli: this.bakis });
    for (const b of ['ponpon', 'canta', 'cantaAlt', 'etekOnL', 'etekOnR', 'etekYanL', 'etekYanR', 'etekArkaL', 'etekArkaR']) { s.d(b).copy(s.D[s.ana[s.i[b]]]); s.yer(b); }
    // Göz kapağı: açıkken yukarı döner, ara sıra kırpar
    const kp = (t * 0.27 + this.yas * 0.4) % 1, ac = ad === 'uyu' ? 0 : ad === 'telefon' ? 0.72 : 1.12 * (1 - Math.max(0, 1 - Math.abs(kp - 0.5) / 0.022)); s.d('kapak').copy(s.d('bas')).multiply(TQ.setFromAxisAngle(TX, ac)); s.yer('kapak');
    this.iv.set(can(t, 1.1) * 0.5, 0, Math.sin(this.yol.faz * Math.PI * 4) * Math.min(1, this.yol.hiz) * 3); for (const y of this.sac) y.guncelle(dt, this.iv, this.hv); s.uygula(dt);
    const tl = this.telefon; tl.visible = ad === 'telefon'; if (tl.visible) { const el = s.d('elR'); tl.quaternion.copy(el).multiply(TQ.setFromRotationMatrix(TM.makeBasis(this.e('b_R'), this.e('wR'), TV.crossVectors(this.e('b_R'), this.e('wR')).clone()))); tl.position.copy(s.p('elR')).add(TV.copy(this.e('wR')).multiplyScalar(0.105 * s.S).addScaledVector(this.e('nR'), 0.034 * s.S).applyQuaternion(el)); }
  }
  private ek: Record<string, THREE.Vector3> = {}; private e(ad: string) { return (this.ek[ad] ??= new THREE.Vector3().fromArray(this.ekler[ad])); } ekler: any = {};
}
const TQ = new THREE.Quaternion(), TM = new THREE.Matrix4(), TV = new THREE.Vector3(), TX = new THREE.Vector3(1, 0, 0);

export async function karakterYukle(): Promise<{ deniz: DenizSistemi; ece: YanKarakter; kemal: YanKarakter; hayalet: HayaletSistemi }> {
  const a = malzemeAyar(), b = malzemeAyar(); b.kar.value = 0.12; b.yansi.value = 0.9;
  const [d, k, e, m] = await Promise.all([yukle('karakter-deniz', a), yukle('kizak', a), yukle('karakter-ece', b), yukle('karakter-kemal', b), rapierHazir()]);
  const bere = await bereKur(d), hayalet = new HayaletGorsel(d, k); // Deniz modeli sahiplenmeden önce kopyalanır
  const deniz = new Deniz(new Iskelet(d, d.userData), d, k, a), ece = new Yan(new Iskelet(e, e.userData), e, 0, 'ece'), kemal = new Yan(new Iskelet(m, m.userData), m, 1, 'kemal'); ece.ekler = e.userData; kemal.ekler = m.userData;
  const stil = karakterStilKur({ deniz: d, kizak: k, ayar: a }); deniz.stil = (s) => { stil(s); bere(s.bere); };
  return { deniz, ece, kemal, hayalet };
}
