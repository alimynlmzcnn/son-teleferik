/** Fotoğraf modu: duraklatılmış sahnede kızağın çevresinde dolaşan kamera ve kareyi PNG yapma. */
import * as THREE from 'three/webgpu';
import type { KizakDurum, Engel } from '../contracts/types';
import type { Dunya } from '../sim/fizik';
import { kis } from '../core/rng';
import { yukseklik } from '../track/arazi';
import { M } from '../ui/dil';

export const GORUS = { alt: 28, ust: 85 }, EGIM = 30;
/** Fotoğraf ekranının kamerayı yönettiği yüz */
export interface FotoDenetim {
  /** Açılar radyan; yatay pozitif sağa döner, dikey pozitif yükselir */
  cevir(yatay: number, dikey: number): void;
  /** 1'den küçük yaklaştırır */
  yaklas(carpan: number): void;
  /** Dikey görüş açısı (derece) */
  gorus: number;
  /** Ufkun eğimi (derece) */
  egim: number;
}

const EN_YAKIN = 1.3, EN_UZAK = 9, DIKEY_ALT = -0.12, DIKEY_UST = 1.35, ADIM = 0.25;
const hedef = new THREE.Vector3(), yer = new THREE.Vector3();

/** Nokta engelin içinde mi. Ağaçların çarpışma yarıçapı yalnız gövdedir, dallar için pay büyür. */
function icinde(e: Engel, x: number, y: number, z: number): boolean {
  const m = e.tur === 'goknar' || e.tur === 'cam' ? 1 : 0.35;
  if (y < e.alt - m || y > e.ust + m) return false;
  if (e.sekil === 'daire') return Math.hypot(x - e.x, z - e.z) < e.r + m;
  if (e.sekil === 'kutu') { const c = Math.cos(e.a), s = Math.sin(e.a), dx = x - e.x, dz = z - e.z; return Math.abs(dx * c + dz * s) < e.en / 2 + m && Math.abs(dx * s - dz * c) < e.derinlik / 2 + m; }
  const ux = e.bx - e.ax, uz = e.bz - e.az, t = kis(((x - e.ax) * ux + (z - e.az) * uz) / (ux * ux + uz * uz || 1), 0, 1);
  return Math.hypot(x - e.ax - ux * t, z - e.az - uz * t) < e.r + m;
}

export class FotoKamera implements FotoDenetim {
  private kam: THREE.PerspectiveCamera | null = null;
  private eski = { p: new THREE.Vector3(), q: new THREE.Quaternion(), up: new THREE.Vector3(), fov: 62 };
  private merkez = new THREE.Vector3(); private hareketli: readonly Engel[] = [];
  private yatay = 0; private dikey = 0.25; private uzak = 4; private _gorus = 60; private _egim = 0;
  /** Yumuşatılmış değerler */ private s = { yatay: 0, dikey: 0.25, uzak: 4, gorus: 60, egim: 0 };
  constructor(private dunya: Dunya) {}
  get acik() { return !!this.kam; }
  get gorus() { return this._gorus; }
  set gorus(v: number) { this._gorus = kis(v, GORUS.alt, GORUS.ust); }
  get egim() { return this._egim; }
  set egim(v: number) { this._egim = kis(v, -EGIM, EGIM); }

  /** Takip kamerasının durduğu yerden başlar, sıçrama olmaz */
  ac(kam: THREE.PerspectiveCamera, d: KizakDurum) {
    if (this.kam) return;
    this.kam = kam; const e = this.eski; e.p.copy(kam.position); e.q.copy(kam.quaternion); e.up.copy(kam.up); e.fov = kam.fov;
    this.merkez.set(d.x, d.y + 0.7, d.z); this.hareketli = this.dunya.hareketli(d.t);
    const v = yer.copy(kam.position).sub(this.merkez), l = v.length() || 1;
    this.yatay = Math.atan2(v.x, v.z); this.dikey = kis(Math.asin(v.y / l), DIKEY_ALT, DIKEY_UST); this.uzak = kis(l, EN_YAKIN, EN_UZAK);
    this.gorus = kam.fov; this.egim = 0;
    const s = this.s; s.yatay = this.yatay; s.dikey = this.dikey; s.uzak = this.uzak; s.gorus = this.gorus; s.egim = 0;
    this.guncelle(0);
  }
  cevir(yatay: number, dikey: number) { this.yatay += yatay; this.dikey = kis(this.dikey + dikey, DIKEY_ALT, DIKEY_UST); }
  yaklas(carpan: number) { this.uzak = kis(this.uzak * carpan, EN_YAKIN, EN_UZAK); }

  guncelle(dt: number) {
    const k = this.kam; if (!k) return;
    const s = this.s, a = dt > 0 ? 1 - Math.exp(-dt * 12) : 1;
    s.yatay += (this.yatay - s.yatay) * a; s.dikey += (this.dikey - s.dikey) * a; s.uzak += (this.uzak - s.uzak) * a; s.gorus += (this.gorus - s.gorus) * a; s.egim += (this.egim - s.egim) * a;
    // Engel araya girerse kamera yaklaşır; yaklaşacak yer de yoksa üstünden bakar. O da yoksa son iyi yerde kalır.
    for (let dikey = s.dikey; dikey <= DIKEY_UST + 0.001; dikey += 0.12) {
      const u = this.acikUzaklik(s.yatay, dikey, s.uzak);
      if (u >= EN_YAKIN - 0.001) { this.nokta(s.yatay, dikey, u, k.position); break; }
    }
    k.up.set(0, 1, 0); k.lookAt(this.merkez); k.rotateZ((s.egim * Math.PI) / 180);
    if (Math.abs(k.fov - s.gorus) > 0.01) { k.fov = s.gorus; k.updateProjectionMatrix(); }
  }
  kapat() {
    const k = this.kam; if (!k) return;
    const e = this.eski; k.position.copy(e.p); k.quaternion.copy(e.q); k.up.copy(e.up); k.fov = e.fov; k.updateProjectionMatrix(); this.kam = null;
  }
  private nokta(yatay: number, dikey: number, u: number, v: THREE.Vector3) {
    const c = Math.cos(dikey) * u;
    v.set(this.merkez.x + Math.sin(yatay) * c, this.merkez.y + Math.sin(dikey) * u, this.merkez.z + Math.cos(yatay) * c);
    v.y = Math.max(v.y, yukseklik(v.x, v.z) + 0.35);
    return v;
  }
  /** Merkezden dışarı yürür; ilk engelden önceki uzaklık */
  private acikUzaklik(yatay: number, dikey: number, istenen: number) {
    let son = 0;
    for (let u = 0.5; ; u += ADIM) {
      const r = Math.min(u, istenen), p = this.nokta(yatay, dikey, r, hedef);
      for (const e of this.dunya.engeller(p.x, p.z)) if (icinde(e, p.x, p.y, p.z)) return son;
      for (const e of this.hareketli) if (icinde(e, p.x, p.y, p.z)) return son;
      son = r; if (r >= istenen) return son;
    }
  }
}

/**
 * Kareyi çizdirir, oyunun adını köşeye küçük basar, PNG verir.
 * Çizim ile kopya arasında bekleme olamaz: WebGPU ve WebGL tuvali bir sonraki görevde boşalır.
 */
export async function fotoCek(kanvas: HTMLCanvasElement, ciz: () => void): Promise<Blob> {
  await document.fonts.load('700 32px "National Park"').catch(() => []);
  ciz();
  const c = document.createElement('canvas'); c.width = kanvas.width; c.height = kanvas.height;
  const g = c.getContext('2d')!; g.drawImage(kanvas, 0, 0);
  const boy = Math.max(14, Math.round(Math.min(c.width, c.height) * 0.032));
  g.font = `700 ${boy}px "National Park", sans-serif`; g.textAlign = 'right'; g.textBaseline = 'alphabetic';
  g.shadowColor = 'rgba(13,22,44,.85)'; g.shadowBlur = boy * 0.4; g.shadowOffsetY = boy * 0.06; g.fillStyle = 'rgba(244,247,251,.92)';
  g.fillText(M.ad, c.width - boy, c.height - boy * 0.9);
  return new Promise((tamam, hata) => c.toBlob((b) => (b ? tamam(b) : hata(new Error('PNG üretilemedi'))), 'image/png'));
}
