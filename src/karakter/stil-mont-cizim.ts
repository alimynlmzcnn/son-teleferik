import { karma } from '../core/rng';
import { MONT, type Alan } from './stil-olcu';
import { daire, kutu, yol } from './stil-boya-cizim';

/**
 * Terzinin kumaşı. Gövde: 1024 piksel çepeçevre (dikiş sağ kolun altında, ön orta 256, sol yan 512, sırt orta 768), 64 piksel bir kapitone boğum, üstte yaka.
 * Kol: 512 piksel çepeçevre (dikiş koltuk altında, 256 dış yüz), yukarıdan aşağı omuzdan bileğe. iz: kırmızı yansıtıcı şerit, yeşil kendinden parlak boya.
 */
type C = CanvasRenderingContext2D;
export interface Kumas { r: C; iz: C }
const alan = (K: Kumas, a: Alan, f: (w: number, h: number) => void) => { for (const c of [K.r, K.iz]) { c.save(); c.beginPath(); c.rect(...a); c.clip(); c.translate(a[0], a[1]); } f(a[2], a[3]); K.r.restore(); K.iz.restore(); };
const boya = (K: Kumas, p: Path2D, renk: string | CanvasGradient, yansit = 0, parlak = 0) => { K.r.fillStyle = renk; K.r.fill(p, 'evenodd'); K.iz.fillStyle = `rgb(${yansit * 255},${parlak * 255},0)`; K.iz.fill(p, 'evenodd'); };
/** Gövdede alttan b. boğum, kolda omuzdan b. boğum: üst kenarın pikseli */
const G = (b: number) => (MONT.govdeUst - 1 - b) * MONT.bogum, L = (b: number) => (b - MONT.kolUst) * MONT.bogum;
const kollar = (K: Kumas, f: (w: number, h: number, sag: boolean) => void) => { alan(K, MONT.solKol, (w, h) => f(w, h, false)); alan(K, MONT.sagKol, (w, h) => f(w, h, true)); };

// Kilim: her düğüm bir hücre. Gövde 256x160, kol 96x160 düğüm; 16 sıra bir boğum
const IP = ['#8c2020', '#e0ab48', '#1d3757', '#eadfc6', '#2b1613', '#b9502c'].map((h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16))), [KZ, HR, LC, EK, SY, KR] = [0, 1, 2, 3, 4, 5];
const ELI = ['X..........', 'XX.........', 'XXX........', 'XX...XXX...', 'X...XX.XX..', 'X..XX...X..', 'XXXX.XX.X..', 'X.....XXX..', 'X..........', 'XX.........', 'XXX........', 'XXXXX......', 'XXXXXXX....', 'XXXXXXXXX..'], KOC = ['X...XXXX...', 'X..XX..XX..', 'X.XX.XX.XX.', 'X.X.XXX..X.', 'X.X......X.', 'X.XX....XX.', 'X..XXXXXX..', 'XX..XXX....', 'XXX........', '.XXX.......', '..XX.......', '.XXX.......', 'XXX........', 'XX.........'];
const bit = (m: string[], x: number, y: number) => m[y]?.[Math.abs(x)] === 'X', mod = (a: number, n: number) => ((a % n) + n) % n, orta = (x: number, p: number) => mod(x + p / 2, p) - p / 2;
const suyolu = (x: number, y: number, z: number, a: number, b: number) => { const t = Math.abs(orta(x, 16)), d = y - 3 - Math.floor(t * 0.99); return y < 1 || y > 14 ? b : d >= 0 && d < 3 ? a : d === 4 || d === -2 ? b : z; };
const cubuk = (y: number) => [SY, HR, HR, KZ, KZ, EK, LC, LC, LC, EK, KR, KR, HR, HR, SY, SY][y];
/** Çengelli göbek. x: göbek ortasından, y: 48 sıranın ortasından */
const gobek = (x: number, y: number, en: number) => { const a = Math.abs(x) * (24 / en), b = Math.abs(y), s = Math.floor((a + b) / 2.5); if (s < 1) return HR; if (s < 9) return [SY, EK, EK, KZ, LC, LC, HR, SY, EK][s] ?? EK; if (s < 11) return mod(Math.floor(b - a), 6) < 3 ? EK : LC; const k = Math.min(Math.abs(Math.abs(x) - en), 99) + Math.abs(24 - b); return k < 6 ? (k < 2 ? HR : k < 4 ? KZ : EK) : LC; };
const govdeKilim = (x: number, y: number): number => {
  const b = 9 - Math.floor(y / 16) - 1, i = y % 16; // b: alttan boğum
  if (b >= 8) return suyolu(x, i, LC, EK, HR); if (b === 7) { const d = Math.abs(orta(x, 16)) + Math.abs(i - 7.5); return d < 2 ? HR : d < 4.5 ? SY : d < 6 ? EK : KZ; }
  if (b === 6) return i < 1 || i > 14 ? HR : bit(KOC, orta(x, 32), i - 1) ? EK : LC; if (b >= 3) return gobek(orta(x, 64), y - 48 - 23.5, 32); if (b === 2) return cubuk(i);
  if (b === 1) { const q = mod(Math.floor((x + 16) / 32), 2); return i < 1 || i > 14 ? SY : bit(ELI, orta(x, 32), i - 1) ? (q ? HR : EK) : Math.abs(orta(x + 16, 32)) + Math.abs(i - 7.5) < 4 ? LC : KZ; } return suyolu(x, i, LC, HR, EK);
};
const kolKilim = (x: number, y: number): number => { const b = Math.floor(y / 16) - 2, i = y % 16; if (b < -1) return KZ; if (b === -1) { const d = Math.abs(orta(x, 16)) + Math.abs(i - 7.5); return d < 2 ? HR : d < 4.5 ? SY : d < 6 ? EK : KZ; } if (b === 0) return suyolu(x, i, LC, EK, HR); if (b < 4) return gobek(orta(x, 48), y - 48 - 23.5, 24); if (b === 4) return cubuk(i); if (b === 5) return suyolu(x, i, LC, HR, EK); return KZ; };
function doku(K: Kumas, a: Alan, n: number, f: (x: number, y: number) => number, t: number) {
  const k = document.createElement('canvas'), m = 160; k.width = n; k.height = m; const c = k.getContext('2d')!, D = c.createImageData(n, m);
  // Abraş: kök boyanın kazandan kazana değişen tonu sıra sıra okunur
  for (let y = 0; y < m; y++) { const s = 0.9 + 0.2 * karma(Math.floor(y / 5), t, 5) * karma(y, t, 6) + 0.06 * karma(y, t, 7); for (let x = 0; x < n; x++) { const q = IP[f(x, y)], g = s * (0.94 + 0.12 * karma(x, y, t)), i = (y * n + x) * 4; for (let j = 0; j < 3; j++) D.data[i + j] = Math.min(255, q[j] * g); D.data[i + 3] = 255; } }
  c.putImageData(D, 0, 0); K.r.imageSmoothingEnabled = false; K.r.drawImage(k, a[0], a[1], a[2], a[3]); K.iz.fillStyle = '#000'; K.iz.fillRect(...a);
}

const sirtlar = (w: number, y: number, h: number, t: number) => { const p = new Path2D(); p.moveTo(-4, 700); for (let x = -4; x <= w + 8; x += 6) { const a = (x / w) * Math.PI * 2, d = Math.sin(a * 3 + t) * 0.5 + Math.sin(a * 7 + t * 2.3) * 0.3 + (Math.abs(mod((x / w) * 10 + t, 2) - 1) - 0.5) * 0.9 + (karma(mod(Math.round(x / 6), Math.floor(w / 6)), t, 3) - 0.5) * 0.22; p.lineTo(x, y - d * h); } p.lineTo(w + 8, 700); p.closePath(); return p; };
const gecis = (c: C, y0: number, y1: number, d: readonly (readonly [number, string])[]) => { const g = c.createLinearGradient(0, y0, 0, y1); for (const [t, r] of d) g.addColorStop(t, r); return g; };
const AKSAM = [[0, '#251f52'], [0.2, '#3f2f74'], [0.38, '#7a3a7c'], [0.54, '#c0476a'], [0.7, '#ee6f4e'], [0.84, '#ffa04e'], [1, '#ffcf7a']] as const;

export const KUMASLAR: Record<string, (K: Kumas) => void> = {
  cizgili(K) {
    const Z = '#eadcbd', B = ['#7a2a24', '#d0602a', '#e3a13a'];
    alan(K, MONT.govde, (w, h) => { boya(K, kutu(0, 0, w, h), Z); boya(K, kutu(0, 0, w, G(7)), B[0]); B.forEach((r, i) => boya(K, kutu(0, G(6 - i), w, 64), r)); boya(K, kutu(0, G(0), w, h), B[0]); });
    kollar(K, (w, h, sag) => {
      boya(K, kutu(0, 0, w, h), Z); B.forEach((r, i) => boya(K, kutu(0, L(1 + i), w, 64), r)); if (sag) return;
      // Kayak kulübü arması: yalnız sol kolda
      const x = 262, y = L(0) + 30; boya(K, daire(x, y, 29), '#f3ead2'); boya(K, daire(x, y, 26), '#1f3c63'); boya(K, daire(x + 8, y - 8, 7), B[2]); boya(K, yol(`M${x - 24} ${y + 9}L${x - 8} ${y - 13}L${x + 1} ${y - 1}L${x + 8} ${y - 9}L${x + 24} ${y + 9}A26 26 0 0 1 ${x - 24} ${y + 9}Z`), '#f3ead2'); boya(K, yol(`M${x - 20} ${y + 15}H${x + 20}V${y + 19}H${x - 20}Z`), B[1]);
    });
  },
  fosfor(K) {
    const Z = '#242b36', F = '#cdf53a', S = '#c4c9ce', serit = (w: number, y: number, t = 64) => { boya(K, kutu(0, y, w, t), F, 0, 1); boya(K, kutu(0, y + t * 0.24, w, t * 0.52), S, 1); for (let x = -40; x < w; x += 16) for (const e of [-1, 1]) { K.r.strokeStyle = 'rgba(96,104,114,.5)'; K.r.lineWidth = 1.2; K.r.beginPath(); K.r.moveTo(x + (e < 0 ? 33 : 0), y + t * 0.24); K.r.lineTo(x + (e < 0 ? 0 : 33), y + t * 0.76); K.r.stroke(); } };
    alan(K, MONT.govde, (w, h) => { boya(K, kutu(0, 0, w, h), Z); boya(K, kutu(0, 0, w, G(8) + 26), F, 0, 1); serit(w, G(6)); serit(w, G(1)); });
    kollar(K, (w, h) => { boya(K, kutu(0, 0, w, h), Z); serit(w, L(1)); serit(w, L(4)); });
  },
  kilim(K) { doku(K, MONT.govde, 256, govdeKilim, 1); doku(K, MONT.solKol, 96, (x, y) => kolKilim(x, y), 2); doku(K, MONT.sagKol, 96, (x, y) => kolKilim(x, y), 3); },
  aksam(K) {
    alan(K, MONT.govde, (w, h) => {
      boya(K, kutu(0, 0, w, h), gecis(K.r, G(8), G(0) + 20, AKSAM)); for (let i = 0; i < 46; i++) boya(K, daire(karma(i, 1) * w, 20 + karma(i, 2) ** 1.5 * 190, 0.9 + karma(i, 3) * 1.3), '#e9e4ff', 0, 0.6);
      // İnce bulut şeritleri ufka doğru sıklaşır
      for (let i = 0; i < 26; i++) { const y = 215 + (i / 26) ** 0.8 * 255, x = karma(i, 7) * w, e = 60 + karma(i, 8) * 150; for (const o of [-w, 0, w]) { K.r.globalAlpha = 0.34; const p = new Path2D(); p.ellipse(x + o, y, e, 2.4 + karma(i, 9) * 4, 0, 0, 7); boya(K, p, i % 3 ? '#ffc79a' : '#8f3f78'); } } K.r.globalAlpha = 1;
      // Güneş sırtta, çantanın altında batar: oyuncu hep arkadan bakar
      const X = 768, Y = G(1) + 28, g = K.r.createRadialGradient(X, Y, 30, X, Y, 150); g.addColorStop(0, 'rgba(255,226,150,.85)'); g.addColorStop(1, 'rgba(255,190,110,0)'); K.r.fillStyle = g; K.r.fillRect(X - 150, Y - 150, 300, 300); boya(K, daire(X, Y, 39), '#fff0c0', 0, 1);
      boya(K, sirtlar(w, G(1) + 52, 24, 1), '#a0416c'); boya(K, sirtlar(w, G(0) + 16, 20, 2), '#5d2f66'); boya(K, sirtlar(w, G(0) + 48, 16, 4), '#2f2253');
    });
    kollar(K, (w, h) => {
      // Kol evinde gövdenin rengiyle buluşsun: koltuk altı aşağıda, omuz yukarıda başlar
      for (let x = 0; x < w; x += 8) boya(K, kutu(x, 0, 9, h), gecis(K.r, L(-1.6) - 46 * Math.cos(((x - 256) / w) * 2 * Math.PI) * -1, L(6.6), [[0, '#3f2f74'], [0.2, '#5a3479'], [0.4, '#a04072'], [0.58, '#dd5a58'], [0.78, '#ffa04e'], [1, '#ffcf7a']]));
      for (let i = 0; i < 14; i++) { const y = L(1.4) + (i / 14) * 260, x = karma(i, 17) * w; for (const o of [-w, 0, w]) { K.r.globalAlpha = 0.3; const p = new Path2D(); p.ellipse(x + o, y, 40 + karma(i, 18) * 80, 2.2 + karma(i, 19) * 3, 0, 0, 7); boya(K, p, i % 3 ? '#ffc79a' : '#8f3f78'); } } K.r.globalAlpha = 1;
      boya(K, sirtlar(w, L(5) + 40, 20, 5), '#5d2f66'); boya(K, sirtlar(w, L(6) + 6, 16, 7), '#2f2253');
    });
  },
};
