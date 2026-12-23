import * as THREE from 'three/webgpu';
import { ara, kar01, karma, kis, rng } from '../core/rng';
import { dosemeFbm } from '../render/dokular';
import { TABELALAR } from '../world/yerlesim';

/** Doku dizisi katmanları. ISIK ve LEVHA dizide değildir; gölgelendirici ayrı işler. */
export const K = { SIVA: 0, TAS: 1, AHSAP: 2, TAHTA: 3, KIREMIT: 4, KAR: 5, METAL: 6, KESME: 7, BOYA: 8, ISIK: 20, LEVHA: 30 } as const;
/** Bir döşemenin metre karşılığı */
export const DOSEME = [3, 2.4, 1.2, 1.2, 1.76, 2, 1, 1.6, 1.5];
const KATMAN = 9;

export interface YapiDokulari { renk: THREE.DataArrayTexture; yuzey: THREE.DataArrayTexture; levha: THREE.CanvasTexture }

export function yapiDokulari(B: number): YapiDokulari {
  const P = B * B, renk = new Uint8Array(P * 4 * KATMAN), yuz = new Uint8Array(P * 4 * KATMAN);
  const alan = (p: number, o: number, t: number) => { const f = new Float32Array(P); for (let y = 0; y < B; y++) for (let x = 0; x < B; x++) f[y * B + x] = dosemeFbm((x / B) * p, (y / B) * p, p, o, t); return f; };
  const iri = alan(4, 5, 101), orta = alan(16, 4, 102), ince = alan(64, 2, 103);
  // Damar: u boyunca çok uzatılmış gürültü
  const damar = new Float32Array(P);
  for (let y = 0; y < B; y++) for (let x = 0; x < B; x++) { const u = x / B, v = y / B; damar[y * B + x] = 0.6 * dosemeFbm2(u * 4, v * 64 + iri[y * B + x] * 0, 4, 64, 104) + 0.4 * dosemeFbm2(u * 8, v * 128, 8, 128, 105); }
  const H = new Float32Array(P);
  const o = [0, 0, 0, 0.8]; // r g b (doğrusal), pürüzlülük
  const yaz = (k: number, guc: number, f: (u: number, v: number, i: number) => number) => {
    for (let y = 0; y < B; y++) for (let x = 0; x < B; x++) {
      const i = y * B + x; H[i] = f(x / B, y / B, i); const j = (k * P + i) * 4;
      for (let c = 0; c < 3; c++) renk[j + c] = Math.round(255 * Math.pow(kis(o[c], 0, 1), 1 / 2.2));
      renk[j + 3] = Math.round(255 * kis(H[i], 0, 1)); yuz[j + 2] = Math.round(255 * kis(o[3], 0, 1));
    }
    const g = guc * (B / 512);
    for (let y = 0; y < B; y++) for (let x = 0; x < B; x++) {
      const i = y * B + x, xa = y * B + ((x + B - 1) % B), xb = y * B + ((x + 1) % B), ya = ((y + B - 1) % B) * B + x, yb = ((y + 1) % B) * B + x;
      const dx = (H[xa] - H[xb]) * g, dy = (H[ya] - H[yb]) * g, l = Math.hypot(dx, dy, 1), j = (k * P + i) * 4;
      yuz[j] = Math.round(((dx / l) * 0.5 + 0.5) * 255); yuz[j + 1] = Math.round(((dy / l) * 0.5 + 0.5) * 255);
      const cev = (H[xa] + H[xb] + H[ya] + H[yb]) / 4; yuz[j + 3] = Math.round(255 * kis(0.75 + (H[i] - cev) * 6 + (H[i] - 0.5) * 0.5, 0.25, 1));
    }
  };
  const m = (x: number, n: number) => ((x % n) + n) % n;
  // Sıva: mala izi, çatlak, dökülen yerlerde alttan taş/tuğla
  yaz(K.SIVA, 5, (u, v, i) => {
    const c1 = Math.abs(iri[i] - 0.5 + (orta[i] - 0.5) * 0.22), cat = 1 - kar01(0, 0.006, c1);
    const dok = kar01(0.655, 0.675, iri[m(i + 777 * B + 91, P)] + (orta[i] - 0.5) * 0.16);
    const l = 0.8 + (orta[i] - 0.5) * 0.35 + (ince[i] - 0.5) * 0.16 + (iri[m(i + 311, P)] - 0.5) * 0.5;
    const tug = 0.42 + 0.35 * (m(v * 36, 1) > 0.14 && m(u * 14 + (Math.floor(v * 36) % 2) * 0.5, 1) > 0.07 ? 1 : 0) * (0.7 + ince[i] * 0.6);
    o[0] = ara(l, tug * 0.62, dok) * (1 - cat * 0.55); o[1] = ara(l * 0.985, tug * 0.4, dok) * (1 - cat * 0.6); o[2] = ara(l * 0.95, tug * 0.3, dok) * (1 - cat * 0.62); o[3] = 0.9;
    return 0.62 + (orta[i] - 0.5) * 0.3 + (ince[i] - 0.5) * 0.12 - cat * 0.35 - dok * (0.34 - tug * 0.2);
  });
  // Taş örgü: değişken sıra yüksekliği ve taş boyu
  const orgu = (k: number, siraN: number, enAz: number, enCok: number, bozuk: number, harc: number, tohum: number, sicak: number) => {
    const r = rng(tohum), sinir = [0]; for (let i = 0; i < siraN; i++) sinir.push(sinir[i] + 0.7 + r() * 0.6);
    const T = sinir[siraN], sira = sinir.map((s) => s / T), bol: number[][] = [];
    for (let i = 0; i < siraN; i++) { const b = [0]; while (b[b.length - 1] < 1 - enAz) b.push(b[b.length - 1] + enAz + r() * (enCok - enAz)); const son = b[b.length - 1]; bol.push(b.map((x) => x / son)); }
    yaz(k, 9, (u, v, i) => {
      const uu = m(u + (orta[i] - 0.5) * bozuk, 1), vv = m(v + (orta[m(i + 5 * B, P)] - 0.5) * bozuk * 0.8, 1);
      let a = 0; while (a < siraN - 1 && sira[a + 1] <= vv) a++;
      const kay = karma(a, 3, tohum), ux = m(uu + kay, 1), b = bol[a]; let c = 0; while (c < b.length - 2 && b[c + 1] <= ux) c++;
      const d = Math.min(ux - b[c], b[c + 1] - ux, vv - sira[a], sira[a + 1] - vv), kenar = kar01(harc * 0.35, harc * 1.6 + 0.006, d);
      const t1 = karma(a, c, tohum + 1), t2 = karma(a, c, tohum + 2), t3 = karma(a, c, tohum + 3);
      const l = (0.34 + 0.42 * t1) * (0.72 + orta[i] * 0.4 + (ince[i] - 0.5) * 0.45);
      const w = 1 + (t2 - 0.4) * sicak;
      const hr = 0.52 + (ince[i] - 0.5) * 0.3;
      o[0] = ara(hr, l * w, kenar); o[1] = ara(hr * 0.93, l * (1 + (t2 - 0.4) * sicak * 0.35), kenar); o[2] = ara(hr * 0.84, l * (0.98 - (t2 - 0.4) * sicak * 0.6), kenar); o[3] = ara(0.95, 0.74 + orta[i] * 0.2, kenar);
      return ara(0.16 + ince[i] * 0.12, 0.62 + t3 * 0.22 + (orta[i] - 0.5) * 0.3 + (ince[i] - 0.5) * 0.12, Math.sqrt(kenar));
    });
  };
  orgu(K.TAS, 10, 0.11, 0.24, 0.035, 0.007, 51, 0.38);
  orgu(K.KESME, 4, 0.28, 0.42, 0.006, 0.0035, 77, 0.2);
  // Ahşap kiriş ve tahta kaplama (damar u boyunca)
  const agac = (k: number, tahta: number) => yaz(k, 5, (u, v, i) => {
    const n = tahta ? Math.floor(v * tahta) : 0, f = tahta ? v * tahta - n : 0.5, kay = Math.floor(karma(n, 1, 9) * B);
    const g = damar[(i - (i % B)) + ((i + kay) % B)], t = karma(n, 2, 9), ara1 = tahta ? kar01(0, 0.035, Math.min(f, 1 - f)) : 1;
    const ek = tahta ? kar01(0, 0.004, Math.abs(m(u + karma(n, 4, 9), 1) - 0.5)) : 1;
    const catl = kar01(0.67, 0.72, g + (iri[i] - 0.5) * 0.2);
    const l = 1.35 * (0.5 + (g - 0.5) * 1.25 + (t - 0.5) * 0.24) * (0.72 + iri[i] * 0.55) * (0.3 + 0.7 * ara1) * (0.4 + 0.6 * ek) * (1 - catl * 0.55);
    o[0] = l; o[1] = l * (0.98 + t * 0.03); o[2] = l * (0.94 + t * 0.1); o[3] = 0.68 + g * 0.3;
    return 0.6 * ara1 * ek + (g - 0.5) * 0.4 - catl * 0.25 + (t - 0.5) * 0.08;
  });
  agac(K.AHSAP, 0); agac(K.TAHTA, 6);
  // Alaturka kiremit: u enine, v eğim boyunca aşağı
  yaz(K.KIREMIT, 14, (u, v, i) => {
    const c = u * 8, r0 = v * 6, ci = Math.floor(c), fx = c - ci, ust = fx < 0.62, rv = m(r0 + (ust ? 0.5 : 0) + (karma(ci, 5, 6) - 0.5) * 0.12, 6), ri = Math.floor(rv), fv = rv - ri;
    const p = ust ? Math.sin((fx / 0.62) * Math.PI) : 0.42 - 0.42 * Math.sin(((fx - 0.62) / 0.38) * Math.PI);
    const t1 = karma(ci, ri + (ust ? 20 : 0), 7), t2 = karma(ci, ri + (ust ? 20 : 0), 8), dudak = 1 - kar01(0, 0.05, 1 - fv) * 1;
    const yosun = kar01(0.55, 0.75, iri[i] + (ince[i] - 0.5) * 0.2) * 0.5, l = (0.55 + 0.5 * t1) * (0.7 + orta[i] * 0.55) * (0.45 + 0.55 * kar01(0.05, 0.5, p)) * (1 - dudak * 0.5);
    o[0] = ara(l, 0.3 * l, yosun); o[1] = ara(l * (0.42 + t2 * 0.16), l * 0.33, yosun); o[2] = ara(l * (0.28 + t2 * 0.14), l * 0.24, yosun); o[3] = 0.82;
    return p * 0.62 + fv * 0.2 + (ince[i] - 0.5) * 0.06;
  });
  // Kar
  yaz(K.KAR, 3.2, (_u, _v, i) => { const l = 0.93 + (orta[i] - 0.5) * 0.08 + (ince[i] - 0.5) * 0.08; o[0] = l * 0.975; o[1] = l * 0.99; o[2] = l; o[3] = 0.85 - ince[i] * 0.15; return 0.5 + (iri[i] - 0.5) * 0.9 + (orta[i] - 0.5) * 0.45 + (ince[i] - 0.5) * 0.16; });
  // Eski metal: pas ve boya kabarması
  yaz(K.METAL, 3, (_u, _v, i) => {
    const p = kar01(0.62, 0.74, iri[i] + (orta[i] - 0.5) * 0.5 + (ince[i] - 0.5) * 0.2), l = 0.82 + (orta[i] - 0.5) * 0.25;
    o[0] = ara(l, 0.36, p); o[1] = ara(l, 0.17, p); o[2] = ara(l, 0.08, p); o[3] = ara(0.42 + orta[i] * 0.12, 0.92, p); return 0.5 + p * (0.1 + (ince[i] - 0.5) * 0.4) + (orta[i] - 0.5) * 0.05;
  });
  // Araç boyası: parlak, ince toz ve tuz lekesi
  yaz(K.BOYA, 1.2, (_u, _v, i) => { const t = kar01(0.45, 0.8, iri[i] + (ince[i] - 0.5) * 0.25), l = 0.9 + (orta[i] - 0.5) * 0.06; o[0] = l * ara(1, 0.8, t); o[1] = l * ara(1, 0.82, t); o[2] = l * ara(1, 0.84, t); o[3] = ara(0.2, 0.55, t); return 0.5 + (iri[i] - 0.5) * 0.08; });

  const dizi = (d: Uint8Array, srgb: boolean) => {
    const t = new THREE.DataArrayTexture(d as Uint8Array<ArrayBuffer>, B, B, KATMAN); t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType;
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8;
    if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t;
  };
  return { renk: dizi(renk, true), yuzey: dizi(yuz, false), levha: levhaDokusu() };
}
function dosemeFbm2(x: number, y: number, px: number, py: number, t: number): number {
  let s = 0, g = 0.6, n = 0;
  for (let i = 0; i < 2; i++) {
    const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy), X = (xi + 1) % px, Y = (yi + 1) % py;
    const a = karma(xi % px, yi % py, t + i), b = karma(X, yi % py, t + i), c = karma(xi % px, Y, t + i), d = karma(X, Y, t + i);
    s += g * (a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v); n += g; g *= 0.5; x *= 2; y *= 2; px *= 2; py *= 2;
  }
  return s / n;
}

/** Levha atlası. Her bölge uv dikdörtgeni [u0, v0, u1, v1] (v yukarı). */
export const LEVHA: Record<string, [number, number, number, number]> = {};
const LG = 2048, LY = 1024;
const bolge = (ad: string, x: number, y: number, w: number, h: number) => { LEVHA[ad] = [(x + 1) / LG, 1 - (y + h - 1) / LY, (x + w - 1) / LG, 1 - (y + 1) / LY]; };
for (let i = 0; i < 10; i++) bolge('t' + i, (i % 2) * 720, Math.floor(i / 2) * 120, 720, 120);
bolge('teleferik', 0, 600, 1024, 168); bolge('saat', 1040, 600, 256, 256); bolge('sag', 1440, 0, 256, 256); bolge('sol', 1696, 0, 256, 256);
bolge('dagevi', 0, 780, 512, 110); bolge('zirve', 520, 780, 512, 110); bolge('fiyat', 1440, 260, 128, 96); bolge('fiyat2', 1570, 260, 128, 96); bolge('plaka', 1700, 260, 256, 64);
bolge('acik', 1440, 370, 256, 100); bolge('gise', 1700, 370, 300, 100); bolge('tarife', 1440, 480, 340, 460); bolge('bos', 1800, 500, 100, 100);
/** Metne göre tabela bölgesi */
export const tabelaAdi = (i: number) => 't' + (((i % TABELALAR.length) + TABELALAR.length) % TABELALAR.length);

function levhaDokusu(): THREE.CanvasTexture {
  const c = document.createElement('canvas'); c.width = LG; c.height = LY; const g = c.getContext('2d')!, r = rng(5);
  const kutu = (ad: string) => { const [u0, v0, u1, v1] = LEVHA[ad]; return [u0 * LG, (1 - v1) * LY, (u1 - u0) * LG, (v1 - v0) * LY] as const; };
  const yaz = (m: string, x: number, y: number, boy: number, en: number, font: string) => { g.font = `${font.replace('$', boy + 'px')}`; const w = g.measureText(m).width; if (w > en) g.font = font.replace('$', Math.floor((boy * en) / w) + 'px'); g.fillText(m, x, y); };
  g.textAlign = 'center'; g.textBaseline = 'middle';
  const stil: [string, string, string, string][] = [
    ['#7a1f1a', '#f3dfae', '#d9a94a', 'italic 700 $ Georgia, serif'], ['#1f3d2c', '#efe2bd', '#b8903f', '700 $ Georgia, serif'], ['#e9dcc0', '#5a2434', '#5a2434', 'italic 600 $ Georgia, serif'], ['#1d3557', '#f2e8cf', '#d8b04c', '700 $ "Trebuchet MS", sans-serif'],
    ['#efeee6', '#9b1c1c', '#9b1c1c', '700 $ "Trebuchet MS", sans-serif'], ['#c98a1b', '#2b1c0c', '#2b1c0c', '700 $ Verdana, sans-serif'], ['#22262b', '#e8dcc2', '#b03a2e', '700 $ Georgia, serif'], ['#4a2345', '#f0d9b8', '#c99b52', 'italic 700 $ Georgia, serif'],
    ['#5b3218', '#f6e3b4', '#d9a441', '700 $ Georgia, serif'], ['#8fae9b', '#2d2a22', '#fff3d2', '700 $ "Trebuchet MS", sans-serif'],
  ];
  TABELALAR.forEach((m, i) => {
    const [x, y, w, h] = kutu('t' + i), [z, f, k, fo] = stil[i];
    g.fillStyle = z; g.fillRect(x, y, w, h); g.strokeStyle = k; g.lineWidth = 5; g.strokeRect(x + 11, y + 11, w - 22, h - 22); g.lineWidth = 1.5; g.strokeRect(x + 19, y + 19, w - 38, h - 38);
    g.fillStyle = f; g.shadowColor = 'rgba(0,0,0,.35)'; g.shadowOffsetX = 2; g.shadowOffsetY = 3; yaz(m, x + w / 2, y + h / 2 + 3, 66, w - 90, fo); g.shadowColor = 'transparent';
  });
  { const [x, y, w, h] = kutu('teleferik'); g.fillStyle = '#7c1a17'; g.fillRect(x, y, w, h); g.fillStyle = '#f5e6c0'; g.fillRect(x, y + 9, w, 6); g.fillRect(x, y + h - 15, w, 6); g.letterSpacing = '26px'; yaz('TELEFERİK', x + w / 2 + 13, y + h / 2 + 5, 122, w - 60, '700 $ "Trebuchet MS", sans-serif'); g.letterSpacing = '0px'; }
  { const [x, y, w, h] = kutu('dagevi'); g.fillStyle = '#4a2f1b'; g.fillRect(x, y, w, h); g.fillStyle = '#f0dcae'; yaz('Dağ Evi · Sıcak Çay', x + w / 2, y + h / 2 + 2, 56, w - 40, 'italic 700 $ Georgia, serif'); }
  { const [x, y, w, h] = kutu('zirve'); g.fillStyle = '#7c1a17'; g.fillRect(x, y, w, h); g.fillStyle = '#f5e6c0'; yaz('ZİRVE İSTASYONU', x + w / 2, y + h / 2 + 2, 56, w - 40, '700 $ "Trebuchet MS", sans-serif'); }
  { // Saat 17.40: son teleferik
    const [x, y, w] = kutu('saat'), m = w / 2, X = x + m, Y = y + m; g.fillStyle = '#2b2622'; g.fillRect(x, y, w, w); g.beginPath(); g.arc(X, Y, m - 6, 0, 7); g.fillStyle = '#f7eed8'; g.fill(); g.strokeStyle = '#2a2420'; g.lineWidth = 7; g.stroke();
    for (let i = 0; i < 60; i++) { const a = (i * Math.PI) / 30, k = i % 5 ? 0.93 : 0.84; g.lineWidth = i % 5 ? 2 : 6; g.beginPath(); g.moveTo(X + Math.sin(a) * (m - 14) * k, Y - Math.cos(a) * (m - 14) * k); g.lineTo(X + Math.sin(a) * (m - 14), Y - Math.cos(a) * (m - 14)); g.stroke(); }
    const kol = (a: number, L: number, k: number) => { g.lineWidth = k; g.lineCap = 'round'; g.beginPath(); g.moveTo(X, Y); g.lineTo(X + Math.sin(a) * L, Y - Math.cos(a) * L); g.stroke(); }; kol(((5 + 40 / 60) / 12) * Math.PI * 2, 58, 11); kol((40 / 60) * Math.PI * 2, 88, 7);
  }
  for (const [ad, s] of [['sag', 1], ['sol', -1]] as const) {
    const [x, y, w] = kutu(ad); g.fillStyle = '#b3130f'; g.fillRect(x, y, w, w); g.save(); g.translate(x + w / 2, y + w / 2); g.scale(s, 1); g.strokeStyle = '#fbf4e2'; g.lineWidth = 34; g.lineJoin = 'miter'; g.lineCap = 'butt';
    for (const k of [-66, 8]) { g.beginPath(); g.moveTo(k - 14, -80); g.lineTo(k + 58, 0); g.lineTo(k - 14, 80); g.stroke(); } g.restore();
  }
  const kart = (ad: string, z: string, f: string, m: string, boy: number) => { const [x, y, w, h] = kutu(ad); g.fillStyle = z; g.fillRect(x, y, w, h); g.fillStyle = f; yaz(m, x + w / 2, y + h / 2 + 2, boy, w - 16, '700 $ "Trebuchet MS", sans-serif'); };
  kart('fiyat', '#f4ecd6', '#a3201a', 'KARPUZ', 34); kart('fiyat2', '#f4ecd6', '#b3560c', 'PORTAKAL', 30); kart('plaka', '#eef0ee', '#17181a', '16 DNZ 74', 44); kart('acik', '#7c1a17', '#f7ecd0', 'AÇIK', 60); kart('gise', '#24303a', '#f5e6c0', 'GİŞE', 62); kart('bos', '#f4ecd6', '#f4ecd6', '', 10);
  { const [x, y, w, h] = kutu('tarife'); g.fillStyle = '#efe4c8'; g.fillRect(x, y, w, h); g.fillStyle = '#7c1a17'; g.fillRect(x, y, w, 70); g.fillStyle = '#f7ecd0'; yaz('TARİFE', x + w / 2, y + 38, 44, w, '700 $ "Trebuchet MS", sans-serif'); g.fillStyle = '#2b2622'; g.textAlign = 'left'; ['İlk sefer   08.30', 'Öğle        12.15', 'İkindi      15.30', 'SON SEFER 17.40'].forEach((s, i) => { g.fillStyle = i === 3 ? '#a3201a' : '#2b2622'; g.font = '700 32px "Trebuchet MS", sans-serif'; g.fillText(s, x + 24, y + 130 + i * 78); }); g.textAlign = 'center'; }
  // Yıpranma
  for (let i = 0; i < 2600; i++) { g.fillStyle = `rgba(${r() < 0.5 ? '40,30,22' : '210,200,180'},${0.05 + r() * 0.16})`; const b = 1 + r() * r() * 9; g.fillRect(r() * LG, r() * LY, b, 1 + r() * b * 2); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
