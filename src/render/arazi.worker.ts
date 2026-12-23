import { yukseklikHam } from '../track/arazi';
import { izdusum, yolda, yuzeyAt, OZEL } from '../track/parkur';
import { kar01 } from '../core/rng';
/** Karo: KARO m kare, adim m aralık. Döner: yükseklik (n x n), normal, yüzey ağırlıkları. */
export interface Istek { no: number; i: number; j: number; adim: number; boy: number }
self.onmessage = (ev: MessageEvent<Istek>) => {
  const { no, i, j, adim, boy: KARO } = ev.data, n = KARO / adim + 1, m = n + 2;
  const x0 = i * KARO, z0 = j * KARO, H = new Float32Array(m * m);
  for (let b = 0; b < m; b++) for (let a = 0; a < m; a++) H[b * m + a] = yukseklikHam(x0 + (a - 1) * adim, z0 + (b - 1) * adim);
  const v = n * n + 4 * n, poz = new Float32Array(v * 3), nor = new Float32Array(v * 3), y1 = new Float32Array(v * 4), y2 = new Float32Array(v * 4), yuk = new Float32Array(n * n);
  let enAz = 1e9, enCok = -1e9;
  for (let b = 0; b < n; b++) for (let a = 0; a < n; a++) {
    const k = b * n + a, o = (b + 1) * m + a + 1, h = H[o], x = x0 + a * adim, z = z0 + b * adim;
    yuk[k] = h; enAz = Math.min(enAz, h); enCok = Math.max(enCok, h);
    poz[k * 3] = x - x0; poz[k * 3 + 1] = h; poz[k * 3 + 2] = z - z0;
    const nx = (H[o - 1] - H[o + 1]) / (2 * adim), nz = (H[o - m] - H[o + m]) / (2 * adim), l = Math.hypot(nx, 1, nz);
    nor[k * 3] = nx / l; nor[k * 3 + 1] = 1 / l; nor[k * 3 + 2] = nz / l;
    const iz = izdusum(x, z), s = iz.s, u = iz.u, yari = yolda(s).en / 2, e = Math.abs(u) - yari;
    // y1: ezilmiş, buz, çamur, taş ; y2: ince/kirli, şehir, u, s
    const ez = (1 - kar01(-0.9, 0.35, e)) * kar01(-14, -3, s) * (1 - kar01(3882, 3905, s)), t = yuzeyAt(s, Math.max(-yari, Math.min(yari, u)));
    y1[k * 4] = ez;
    y1[k * 4 + 1] = kar01(OZEL.dere[0] - 1.5, OZEL.dere[0] + 1, s) * (1 - kar01(OZEL.dere[1] - 1, OZEL.dere[1] + 1.5, s)) * (1 - kar01(7, 16, e));
    y1[k * 4 + 2] = t === 'camur' ? ez : 0; y1[k * 4 + 3] = t === 'tas' ? 1 - kar01(-0.4, 1.4, e) : 0;
    y2[k * 4] = t === 'incekar' ? ez : 0; y2[k * 4 + 1] = kar01(2990, 3030, s) * (1 - kar01(2, 60, e) * 0.6); y2[k * 4 + 2] = u; y2[k * 4 + 3] = s;
  }
  // Etek: komşu karoların ayrıntı farkındaki çatlakları kapatır
  let q = n * n; const kop = (k: number) => { for (let c = 0; c < 3; c++) { poz[q * 3 + c] = poz[k * 3 + c]; nor[q * 3 + c] = nor[k * 3 + c]; } poz[q * 3 + 1] -= 0.25 + adim * 1.1; for (let c = 0; c < 4; c++) { y1[q * 4 + c] = y1[k * 4 + c]; y2[q * 4 + c] = y2[k * 4 + c]; } q++; };
  for (let a = 0; a < n; a++) kop(a); for (let a = 0; a < n; a++) kop((n - 1) * n + a); for (let a = 0; a < n; a++) kop(a * n); for (let a = 0; a < n; a++) kop(a * n + n - 1);
  (self as any).postMessage({ no, i, j, adim, boy: KARO, poz, nor, y1, y2, yuk, enAz, enCok }, [poz.buffer, nor.buffer, y1.buffer, y2.buffer, yuk.buffer]);
};
