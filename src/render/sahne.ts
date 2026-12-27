import * as THREE from 'three/webgpu';
import { CSMShadowNode } from 'three/addons/csm/CSMShadowNode.js';
import type { Kalite } from '../contracts/sahne';
import { kis } from '../core/rng';
import { AraziCizim } from './arazi-cizim';
import { yandan } from '../track/parkur';
import { A, Atmosfer, sisDugumu } from './atmosfer';
import { SonIslem } from './sonislem';
import { Ufuk } from './ufuk';

export const KALITE: Record<Kalite, { olcek: number; golge: number; golgeUzak: number; kaskad: number; arazi: number; msaa: number }> = {
  dusuk: { olcek: 0.7, golge: 1024, golgeUzak: 90, kaskad: 2, arazi: 0.6, msaa: 0 },
  orta: { olcek: 1, golge: 1536, golgeUzak: 130, kaskad: 3, arazi: 0.85, msaa: 4 },
  yuksek: { olcek: 1.25, golge: 2048, golgeUzak: 170, kaskad: 3, arazi: 1, msaa: 4 },
  sinematik: { olcek: 2, golge: 4096, golgeUzak: 240, kaskad: 4, arazi: 1.4, msaa: 4 },
};
/** Çizim çekirdeği: renderer, ışık, arazi, ufuk, lambalar, son işlem */
export class Sahne {
  r!: THREE.WebGPURenderer; sahne = new THREE.Scene(); kam = new THREE.PerspectiveCamera(62, 1, 0.12, 12000);
  atm = new Atmosfer(); arazi!: AraziCizim; ufuk!: Ufuk; son!: SonIslem; csm!: CSMShadowNode;
  lambalar: THREE.PointLight[] = []; webgpu = true;
  private pmrem!: THREE.PMREMGenerator; private gokSahne = new THREE.Scene(); private ortamS = -1e9; private ortam: THREE.RenderTarget | null = null; private kubbe2!: THREE.Mesh;
  async kur(kanvas: HTMLCanvasElement, kalite: Kalite, zorlaGL = false) {
    const K = KALITE[kalite];
    this.r = new THREE.WebGPURenderer({ canvas: kanvas, antialias: K.msaa > 0, powerPreference: 'high-performance', forceWebGL: zorlaGL } as any);
    await this.r.init(); this.webgpu = (this.r.backend as any).isWebGPUBackend === true;
    this.r.toneMapping = THREE.AgXToneMapping; this.r.shadowMap.enabled = true; this.r.shadowMap.type = THREE.PCFShadowMap;
    this.sahne.fogNode = sisDugumu() as any;
    const g = this.atm.gunes; g.shadow.mapSize.set(K.golge, K.golge); g.shadow.camera.near = 1; g.shadow.camera.far = 900; g.shadow.bias = -0.00025; g.shadow.normalBias = 0.05; g.shadow.radius = 2;
    this.csm = new CSMShadowNode(g, { cascades: K.kaskad, maxFar: K.golgeUzak, mode: 'practical', lightMargin: 320 } as any); (this.csm as any).fade = true; (g.shadow as any).shadowNode = this.csm;
    this.arazi = new AraziCizim(); this.arazi.olcek = K.arazi; this.ufuk = new Ufuk();
    this.sahne.add(g, g.target, this.atm.gok, this.atm.kubbe, this.arazi.grup, this.ufuk.grup);
    for (let i = 0; i < 5; i++) { const l = new THREE.PointLight(0xffa04a, 0, 26, 1.7); this.lambalar.push(l); this.sahne.add(l); }
    this.pmrem = new THREE.PMREMGenerator(this.r); this.kubbe2 = new THREE.Mesh(this.atm.kubbe.geometry, this.atm.kubbe.material); this.kubbe2.scale.setScalar(500); this.gokSahne.add(this.kubbe2);
    this.son = new SonIslem(this.r, this.sahne, this.kam, kalite);
    this.boyutla(kalite);
  }
  /** Otomatik kalitede kare süresi tutmazsa düşen çözünürlük çarpanı (0.7-1) */ olcekK = 1;
  boyutla(kalite: Kalite) {
    const w = innerWidth, h = innerHeight, o = Math.min(KALITE[kalite].olcek, devicePixelRatio * (kalite === 'sinematik' ? 1 : 1) < KALITE[kalite].olcek && kalite !== 'sinematik' ? Math.max(1, devicePixelRatio) : KALITE[kalite].olcek);
    this.r.setPixelRatio(o * this.olcekK); this.r.setSize(w, h, false); this.kam.aspect = w / h; this.kam.updateProjectionMatrix();
  }
  /** Lamba havuzu: en yakın beş lamba, sönerek yer değiştirir */
  lambaGuncelle(liste: { x: number; y: number; z: number; s: number }[], s: number) {
    const g = this.atm.gece; let k = 0;
    for (const l of liste) { if (l.s < s - 16 || k >= 5) continue; const p = this.lambalar[k++]; { const o = yandan(l.s, 0), dx = o.x - l.x, dz = o.z - l.z, m = Math.hypot(dx, dz) || 1; p.position.set(l.x + dx / m * 1.3, l.y - 0.45, l.z + dz / m * 1.3); } p.intensity = 52 * kis((g - 0.6) / 0.35, 0, 1) * kis((s + 92 - l.s) / 16, 0, 1) * kis((l.s - s + 16) / 5, 0, 1); }
    for (; k < 5; k++) this.lambalar[k].intensity = 0;
  }
  guncelle(s: number, x: number, y: number, z: number, zaman: number) {
    const k = this.kam; this.atm.guncelle(s, y, k.position, zaman);
    const g = this.atm.gunes; g.target.position.set(x, y, z); g.position.copy(A.gunesYon.value).multiplyScalar(300).add(g.target.position); g.target.updateMatrixWorld();
    A.kizak.value.set(x, y, z); this.arazi.guncelle(k.position.x, k.position.z); this.ufuk.guncelle(s, k.position.x, k.position.z);
    this.r.toneMappingExposure = this.atm.pozlama;
    // Gök yansıması: 90 m'de bir yenilenir
    if (Math.abs(s - this.ortamS) > 90) { this.ortamS = s; this.kubbe2.position.set(0, 0, 0); if (this.ortam) this.pmrem.fromScene(this.gokSahne, 0, 0.1, 1000, { renderTarget: this.ortam } as any); /* aynı hedef: doku kimliği değişirse three bütün malzemeleri yeniden derler */ else { this.ortam = this.pmrem.fromScene(this.gokSahne, 0, 0.1, 1000) as any; this.sahne.environment = this.ortam!.texture; this.sahne.environmentIntensity = 0.5; } }
    const P = this.son.p, v = _v.copy(A.gunesYon.value).multiplyScalar(1000).add(k.position).project(k), on = _w.copy(A.gunesYon.value).dot(k.getWorldDirection(_u));
    P.gunesEkran.value.set(v.x * 0.5 + 0.5, 0.5 - v.y * 0.5); P.huzme.value = kis((on - 0.15) / 0.5, 0, 1) * A.gunesDisk.value * (s > 1000 && s < 2150 ? 1.5 : 0.7); P.zaman.value = zaman % 10;
  }
  gokSec(id: string) { this.atm.gokSec(id); this.ortamTazele(); }
  /** Gök yansıması bir sonraki karede yeniden pişer */ ortamTazele() { this.ortamS = -1e9; }
  ciz() { this.golgeSirasi(); this.son.ciz(); }
  private golgeKare = 0; private golgeKam = new THREE.Vector3(); private golgeYon = new THREE.Vector3();
  /** İlk kaskad her karede, ötekiler sırayla iki karede bir çizilir: çizilmeyen kaskad haritasını ve matrisini birlikte korur, dünyada kaymaz.
   * Kamera sıçrarsa (kesme, yeniden başlama) hepsi tazelenir. Ölçüm için window.__HIZ = 0 kapatır */
  private golgeSirasi() {
    const k = this.kam, yon = k.getWorldDirection(_u), sicradi = this.golgeKam.distanceToSquared(k.position) > 9 || this.golgeYon.dot(yon) < 0.98, hepsi = sicradi || (window as any).__HIZ === 0;
    this.golgeKam.copy(k.position); this.golgeYon.copy(yon); this.golgeKare++;
    const l = this.csm.lights; for (let i = 1; i < l.length; i++) { const g = l[i].shadow!; g.autoUpdate = false; g.needsUpdate = hepsi || (i + this.golgeKare) % 2 === 0; }
  }
}
const _v = new THREE.Vector3(), _w = new THREE.Vector3(), _u = new THREE.Vector3();
