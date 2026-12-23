import { ORNEK, TOPLAM, BOLUMLER } from '../track/parkur';

/** Menüdeki parkur çizgisi: [0..1] kutuda noktalar. Sürüklenme (uzun dalga) küçültülür, virajlar büyütülür ki çizgi uzaktan okunsun. */
export interface HatNokta { s: number; x: number; y: number }
export const HAT: HatNokta[] = (() => {
  const o: HatNokta[] = [], P = 220; let a = 1e9, b = -1e9;
  for (let s = 0; s <= TOPLAM; s += 10) {
    let t = 0, n = 0;
    for (let k = -P; k <= P; k += 10) { const i = Math.min(TOPLAM, Math.max(0, s + k)); t += ORNEK.x[i]; n++; }
    const x = (t / n) * 0.55 + (ORNEK.x[s] - t / n) * 2.3;
    a = Math.min(a, x); b = Math.max(b, x);
    // Üstte sıkışık, altta açık: çizgi izleyene doğru iner.
    o.push({ s, x, y: Math.pow(ORNEK.z[s] / ORNEK.z[TOPLAM], 1.18) });
  }
  for (const p of o) p.x = (p.x - a) / (b - a);
  return o;
})();
export const hatNokta = (s: number) => HAT[Math.min(HAT.length - 1, Math.max(0, Math.round(s / 10)))];
export function hatYolu(s0: number, s1: number, en: number, boy: number): string {
  let d = '';
  for (const p of HAT) if (p.s >= s0 && p.s <= s1) d += `${d ? 'L' : 'M'}${(p.x * en).toFixed(1)} ${(p.y * boy).toFixed(1)}`;
  return d;
}
export const bolumAraligi = (mod: string): [number, number] => { const b = BOLUMLER.find((q) => q.id === mod); return b ? [b.s0, b.s1] : [0, TOPLAM]; };

const ILERI = 180, ADIM = 3, NOKTA = ILERI / ADIM + 1;
/** Yanal ivme sınırları (m/s²): üstü kayma ister / kayarak bile dönülmez (tasarım 5.5). */
export const SERT = 6, COKSERT = 8.5;
const px = new Float32Array(NOKTA), py = new Float32Array(NOKTA), sinif = new Uint8Array(NOKTA);

/** Sağ üstteki 180 m çizgisi. Renk o anki hıza göre: turuncu = kaymadan dönülmez, kırmızı = önce yavaşla. */
export class YolCizgisi {
  readonly c = document.createElement('canvas');
  private k: CanvasRenderingContext2D; private en = 0; private boy = 0; private s = -1e9; private v = 14; private kabin = -1; private rk = false;
  constructor() { this.c.className = 'st-yol'; this.c.setAttribute('aria-hidden', 'true'); this.k = this.c.getContext('2d')!; }
  olc() {
    const r = this.c.getBoundingClientRect(), d = Math.min(3, devicePixelRatio || 1);
    if (!r.width) return;
    this.en = r.width; this.boy = r.height; this.c.width = Math.round(r.width * d); this.c.height = Math.round(r.height * d);
    this.k.setTransform(d, 0, 0, d, 0, 0); this.s = -1e9;
  }
  ciz(s: number, hiz: number, kabinS: number, renkKoru: boolean) {
    if (!this.en) { this.olc(); if (!this.en) return; }
    if (Math.abs(s - this.s) < 0.7 && Math.abs(kabinS - this.kabin) < 1 && renkKoru === this.rk) return;
    this.v += (Math.max(12, hiz) - this.v) * 0.12; this.s = s; this.kabin = kabinS; this.rk = renkKoru;
    const k = this.k, W = this.en, H = this.boy, b = H / 150, ol = (H - 20 * b) / ILERI, son = ORNEK.x.length - 1;
    const i0 = Math.min(son, Math.max(0, s)) | 0, h = ORNEK.yon[Math.min(son, i0 + 12)], ch = Math.cos(h), sh = Math.sin(h), x0 = ORNEK.x[i0], z0 = ORNEK.z[i0];
    let n = 0;
    for (let j = 0; j < NOKTA; j++) {
      const i = i0 + j * ADIM; if (i > son) break;
      const dx = ORNEK.x[i] - x0, dz = ORNEK.z[i] - z0;
      px[j] = W / 2 + (dx * ch + dz * sh) * ol; py[j] = H - 11 * b - (dx * sh - dz * ch) * ol;
      const g = this.v * this.v * Math.abs(ORNEK.egrilik[i]); sinif[j] = g > COKSERT ? 2 : g > SERT ? 1 : 0; n++;
    }
    k.clearRect(0, 0, W, H); k.lineJoin = 'round'; k.lineCap = 'round'; k.setLineDash([]);
    const yol = (a: number, z: number) => { k.beginPath(); k.moveTo(px[a], py[a]); for (let j = a + 1; j <= z; j++) k.lineTo(px[j], py[j]); };
    yol(0, n - 1); k.strokeStyle = 'rgba(13,22,44,.72)'; k.lineWidth = 10 * b; k.stroke();
    for (let g = 0; g < 3; g++) {
      k.strokeStyle = g === 0 ? '#F4F7FB' : g === 1 ? '#FF9B2F' : '#FF3B30'; k.lineCap = g ? 'butt' : 'round';
      k.lineWidth = (renkKoru ? [3, 7, 10][g] : [3.6, 5.4, 6.6][g]) * b;
      for (let a = 0; a < n - 1; ) {
        if (sinif[a] !== g) { a++; continue; }
        let z = a; while (z < n - 1 && sinif[z] === g) z++;
        yol(a, z); k.stroke();
        if (renkKoru && g === 2) { k.strokeStyle = '#0D162C'; k.setLineDash([2.6 * b, 3.4 * b]); k.stroke(); k.setLineDash([]); k.strokeStyle = '#FF3B30'; }
        a = z;
      }
    }
    const dk = kabinS - s;
    if (dk > 6 && dk < ILERI && n > 1) {
      const j = Math.min(n - 1, Math.round(dk / ADIM)), q = 5 * b;
      k.fillStyle = '#0D162C'; k.fillRect(px[j] - q - 2 * b, py[j] - q - 2 * b, 2 * q + 4 * b, 2 * q + 4 * b);
      k.fillStyle = '#3FD0C6'; k.fillRect(px[j] - q, py[j] - q, 2 * q, 2 * q);
    }
    const y = H - 11 * b; k.beginPath(); k.moveTo(px[0], y - 9 * b); k.lineTo(px[0] + 6.5 * b, y + 7 * b); k.lineTo(px[0] - 6.5 * b, y + 7 * b); k.closePath();
    k.lineJoin = 'round'; k.lineWidth = 4 * b; k.strokeStyle = '#0D162C'; k.stroke(); k.fillStyle = '#F2B632'; k.fill();
  }
}
