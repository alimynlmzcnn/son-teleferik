import './atolye.css';
import { ESYA_TURLERI, type Esya, type EsyaTuru, type Secim } from '../contracts/ilerleme';
import { ESYALAR, type Atolye } from '../oyun/atolye';
import { el, sayiYaz, sv, type Dugme, type OdulSesi } from './ortak';

export interface AtolyeAraci {
  dugme: Dugme; odul: OdulSesi; atolye: Atolye; seviye(): number;
  /** Seçimi arkadaki 3B kızakta gösterir; kaydetmez */
  dene(s: Secim): void;
  /** Önizleme kamerasını eşya türüne çevirir */
  bak(t: EsyaTuru): void;
  geri(): void;
  /** Etiketler arasında gezinirken kısa tık */
  tik?(): void;
}
const TUR: Record<EsyaTuru, string> = { boya: 'Kızak', mont: 'Mont', bere: 'Bere', iz: 'İz', gok: 'Gök' };
type Durum = ReturnType<Atolye['durum']> | 'takili';
interface Kart { x: Esya; b: HTMLButtonElement; yuz: HTMLElement; durum: HTMLElement }

// Etiket resimleri: 120x52 kutu, renkler eşyanın kendi örneklerinden. Yalnız sabit metin içerir.
type Renk = readonly string[];
const yol = (d: string, dolgu: string, ek = '') => `<path d="${d}" fill="${dolgu}" ${ek}/>`;
const cizgi = (d: string, renk: string, w: number, ek = '') => `<path d="${d}" fill="none" stroke="${renk}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${ek}/>`;
const kutu = (x: number, y: number, w: number, h: number, dolgu: string, ek = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${dolgu}" ${ek}/>`;
const nokta = (x: number, y: number, r: number, dolgu: string, ek = '') => `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r}" fill="${dolgu}" ${ek}/>`;
const dizi = (n: number, f: (i: number) => string) => Array.from({ length: n }, (_, i) => f(i)).join('');
const gecis = (id: string, dik: boolean, ...d: [number, string, number?][]) => `<linearGradient id="${id}" x1="0" y1="0" x2="${dik ? 0 : 1}" y2="${dik ? 1 : 0}">${d.map(([o, r, s = 1]) => `<stop offset="${o}" stop-color="${r}" stop-opacity="${s}"/>`).join('')}</linearGradient>`;
/** Dört köşeli parıltı */
const parilti = (x: number, y: number, r: number, renk: string) => { const k = r * 0.2; return yol(`M${x} ${y - r}L${x + k} ${y - k}L${x + r} ${y}L${x + k} ${y + k}L${x} ${y + r}L${x - k} ${y + k}L${x - r} ${y}L${x - k} ${y - k}Z`, renk); };
/** Tekrarlanabilir dağılım, 0..1 */
const sac = (i: number) => { const v = Math.sin(i * 12.9898 + 4.1) * 43758.5453; return v - Math.floor(v); };
const KOYU = '#1a2340', KENAR = `stroke="${KOYU}" stroke-opacity=".4" stroke-width=".9" stroke-linejoin="round"`;

/** Oturak eğik düzlemde 58x13 birim çizilir, desen oraya boyanır */
const kizakCiz = (id: string, [a, b, c = b]: Renk) => {
  const desen: Record<string, string> = {
    yadigar: cizgi('M3 2.2H21M27 2.6H43M8 6.7H30M36 6.4H44M2 11H16M24 10.7H42', '#000', 0.7, 'stroke-opacity=".34"') + kutu(48, 0, 4.5, 13, b),
    nane: kutu(0, 4.4, 58, 4.2, b), nar: kutu(0, 0, 58, 1.7, b) + kutu(0, 11.3, 58, 1.7, b),
    gece: yol('M12 2.6A4.2 4.2 0 1 0 16 9.4A5 5 0 0 1 12 2.6Z', b) + dizi(8, (i) => nokta(23 + i * 4.4, 2.4 + sac(i) * 8.4, 0.6 + (i % 3) * 0.25, b)),
    bakir: dizi(24, (i) => nokta(2.6 + (i % 12) * 4.8, i < 12 ? 3.5 : 9.5, 1.55, i % 5 ? b : '#8a4a24', 'opacity=".8"')),
    yaris: kutu(0, 4.3, 58, 4.4, b) + nokta(29, 6.5, 6.5, a) + `<text x="29" y="10" text-anchor="middle" font-size="10" font-weight="700" fill="${c}">74</text>`,
    cini: dizi(6, (i) => { const x = 5 + i * 9.6; return yol(`M${x} .9L${x + 4.2} 6.5L${x} 12.1L${x - 4.2} 6.5Z`, b) + nokta(x, 6.5, 1.9, a) + nokta(x, 6.5, 1, c) + nokta(x + 4.8, 0, 1.5, c) + nokta(x + 4.8, 13, 1.5, c); }),
    altin: yol('M10 0H22L16 13H4ZM27 0H30L24 13H21Z', '#fff', 'opacity=".62"'),
  };
  return `<ellipse cx="57" cy="45.5" rx="46" ry="2.6" fill="${KOYU}" opacity=".2"/>` + cizgi('M26 31.5H94Q109 31.5 111 18.5Q111.4 14.5 107 15', b, 2.6, 'opacity=".75"')
    + `<g transform="matrix(1 0 -.923 1 34 15)">${kutu(0, 0, 58, 13, a)}${desen[id] ?? ''}${cizgi('M0 4.3H58M0 8.7H58', '#000', 0.7, 'stroke-opacity=".38"')}</g>` + kutu(22, 28, 58, 3.4, a) + kutu(22, 28, 58, 3.4, '#000', 'opacity=".32"')
    + cizgi('M31 32L29 42.5M71 32L73 42.5M13 43.5H81Q96 43.5 98.4 31Q99 26.6 94.4 27.2', KOYU, 4.8, 'opacity=".5"') + cizgi('M31 32L29 42.5M71 32L73 42.5', b, 2.8) + cizgi('M13 43.5H81Q96 43.5 98.4 31Q99 26.6 94.4 27.2', b, 3.4) + cizgi('M14 42.6H81Q94.6 42.6 97 31', '#fff', 0.7, 'opacity=".45"') + (id === 'altin' ? parilti(88, 13, 7, '#fff') : '');
};
const MONT = 'M49 9L40 12.5Q35 14.6 33 21L27 38L35 41.4L42 28V48H78V28L85 41.4L93 38L87 21Q85 14.6 80 12.5L71 9Q60 15 49 9Z';
const montCiz = (id: string, [a, b = a, c = b]: Renk) => {
  const n = `at-m-${id}`, desen: Record<string, string> = {
    cizgili: kutu(26, 19, 68, 4.4, b) + kutu(26, 23.4, 68, 4.4, c) + kutu(26, 27.8, 68, 4.4, b),
    fosfor: cizgi('M42 31.5H78M42 40H78', b, 3.2) + cizgi('M29.6 31L37.4 34.6M90.4 31L82.6 34.6', b, 3.2),
    kilim: kutu(26, 19, 68, 14, c) + dizi(9, (i) => { const x = 28 + i * 8; return yol(`M${x} 20L${x + 4} 26L${x} 32L${x - 4} 26Z`, b) + yol(`M${x} 23.4L${x + 1.8} 26L${x} 28.6L${x - 1.8} 26Z`, a); }),
  };
  return `<defs><clipPath id="${n}"><path d="${MONT}"/></clipPath>${gecis(n + 'g', true, [0.1, a], [0.55, b], [1, c])}</defs>` + yol(MONT, id === 'aksam' ? `url(#${n}g)` : a)
    + `<g clip-path="url(#${n})">${desen[id] ?? ''}${cizgi('M42 21.5Q60 23.5 78 21.5M42 30Q60 32 78 30M42 38.6Q60 40.6 78 38.6', '#000', 0.9, 'stroke-opacity=".2"')}${kutu(70, 0, 30, 52, '#000', 'opacity=".13"')}</g>`
    + cizgi('M60 13V48', '#000', 1.3, 'stroke-opacity=".5"') + yol('M49 9Q60 17 71 9L68.6 4Q60 8.4 51.4 4Z', a, KENAR) + yol('M49 9Q60 17 71 9L68.6 4Q60 8.4 51.4 4Z', '#000', 'opacity=".25"') + yol(MONT, 'none', KENAR);
};
const KUBBE = 'M41 35Q39.6 11 60 10Q80.4 11 79 35Z';
const orgu = (renk: string) => yol('M42 31H78Q82.5 31 82.5 36.4Q82.5 42 78 42H42Q37.5 42 37.5 36.4Q37.5 31 42 31Z', renk, KENAR) + cizgi(dizi(8, (i) => `M${43.5 + i * 4.7} 33V40`), '#000', 1, 'stroke-opacity=".2"');
const bereCiz = (id: string, [a, b = a]: Renk) => (({
  bordo: () => yol(KUBBE, a, KENAR) + cizgi('M50 12.4Q46 22 46.6 31M60 10.4V31M70 12.4Q74 22 73.4 31', '#000', 1.1, 'stroke-opacity=".28"') + orgu('#96384a'),
  ponpon: () => yol(KUBBE, a, KENAR) + cizgi('M42.4 26L48.2 20.5L54 26L59.8 20.5L65.6 26L71.4 20.5L77.4 26', b, 2.6) + orgu(b) + nokta(60, 9.5, 7.6, b) + `<circle cx="60" cy="9.5" r="7.8" fill="none" stroke="${b}" stroke-width="3" stroke-dasharray="1.5 1.4"/>` + nokta(57.6, 7, 2.2, '#fff', 'opacity=".25"'),
  tilki: () => dizi(2, (i) => `<g transform="${i ? 'matrix(-1 0 0 1 120 0)' : ''}">${yol('M42 24L38.4 3.6L57 13Z', a, KENAR)}${yol('M43.6 17.6L41.6 8.2L50.6 12.8Z', b)}</g>`) + yol(KUBBE, a, KENAR) + yol('M60 17Q50 21 49 31H71Q70 21 60 17Z', b) + nokta(60, 30.4, 2, KOYU) + orgu(a),
  kulaklik: () => yol(KUBBE, a, KENAR) + dizi(2, (i) => `<g transform="${i ? 'matrix(-1 0 0 1 120 0)' : ''}">${yol('M41 24Q33.6 27 35 39.6Q36 47.6 43 47.6Q49.4 46 48 27Z', a, KENAR)}${yol('M42.4 29Q38.6 31 39.4 39Q40 43.6 43 43.4Q46 42 45 30Z', b)}</g>`) + yol('M45 17H75Q79 17 79 23.4Q79 30.6 74 30.6H46Q41 30.6 41 23.4Q41 17 45 17Z', b, KENAR) + cizgi('M47 21L49 26M54 20L55.6 25.4M61 21L62.6 26M68 20L69.6 25.4M74 21L75 25', '#000', 1, 'stroke-opacity=".22"'),
  kasket: () => yol('M35 34Q31.6 19 54 14.6Q81 10.4 87 28.6Q88 34 82 34.4Z', a, KENAR) + cizgi('M58 14.2Q47 22 46 33M58 14.2Q72 20 75 33.6', '#000', 1, 'stroke-opacity=".32"') + cizgi(dizi(9, (i) => `M${40 + i * 5} 29l2-3l2 3`), '#fff', 0.7, 'stroke-opacity=".24"') + yol('M28.6 37.4Q41 30.4 70 34Q62 42.6 42 42.6Q28 42.6 28.6 37.4Z', '#343a31', KENAR) + nokta(58, 14, 1.8, '#343a31'),
  kask: () => yol('M41 34Q39.4 8.6 60 8Q80.6 8.6 79 34V43.6Q73.6 48.4 69.6 43L68.6 33H51.4L50.4 43Q46.4 48.4 41 43.6Z', a, KENAR) + cizgi('M60 8.4V16', '#000', 1.1, 'stroke-opacity=".4"') + cizgi('M41 23H79', '#2b1a10', 4.6, 'stroke-linecap="butt"') + dizi(2, (i) => nokta(51.6 + i * 16.8, 23, 7.2, '#d8b05a') + nokta(51.6 + i * 16.8, 23, 5.2, b) + cizgi(`M${48.6 + i * 16.8} 23.4L${52.6 + i * 16.8} 19.6`, '#fff', 1.4)) + cizgi('M58.4 23H61.6', '#d8b05a', 1.8),
  fener: () => nokta(60, 23, 21, b, 'opacity=".55"') + nokta(60, 23, 14, b, 'opacity=".8"') + yol('M40.6 35Q40 12.6 60 12Q80 12.6 79.4 35Z', a, KENAR) + cizgi('M52.4 13.4Q49 22 49.4 34M67.6 13.4Q71 22 70.6 34', '#000', 1.1, 'stroke-opacity=".26"') + yol('M35 34.6H85Q86.4 40.4 79 40.4H41Q33.6 40.4 35 34.6Z', a, KENAR) + yol('M35 34.6H85Q86.4 40.4 79 40.4H41Q33.6 40.4 35 34.6Z', '#000', 'opacity=".16"') + nokta(60, 23.6, 7.6, '#3a4152') + nokta(60, 23.6, 5.6, '#fffbe6'),
  tac: () => `<defs>${gecis('at-b-tac', true, [0, '#f4fbff'], [1, b])}</defs>` + yol('M39 43L35.6 17L47 28.6L52.6 8L60 25L67.4 8L73 28.6L84.4 17L81 43Z', 'url(#at-b-tac)', KENAR) + cizgi('M47 28.6L50.6 43M60 25V43M73 28.6L69.4 43M52.6 8L56 34M67.4 8L64 34', '#fff', 1, 'opacity=".9"') + kutu(38.6, 39, 42.8, 4.6, a, KENAR) + dizi(3, (i) => yol(`M${49 + i * 11} 38.8l2.4 2.5l-2.4 2.5l-2.4-2.5Z`, '#fff')) + parilti(84.6, 14, 5.4, '#fff'),
}) as Record<string, () => string>)[id]?.() ?? yol(KUBBE, a, KENAR) + orgu(b);

/** İzin geçtiği eğri ve üstünde, yana y birim kaymış nokta */
const EGRI = 'M-8 47C38 47 46 8 128 6';
const uz = (t: number, y: number): [number, number, number] => {
  const q = 1 - t, dx = 138 * q * q + 48 * q * t + 246 * t * t, dy = -234 * q * t - 6 * t * t, l = Math.hypot(dx, dy);
  return [-8 * q ** 3 + 114 * q * q * t + 138 * q * t * t + 128 * t ** 3 - (dy / l) * y, 47 * q ** 3 + 141 * q * q * t + 24 * q * t * t + 6 * t ** 3 + (dx / l) * y, (Math.atan2(dy, dx) * 180) / Math.PI];
};
const serp = (n: number, en: number, f: (x: number, y: number, aci: number, i: number) => string) => dizi(n, (i) => { const [x, y, d] = uz(0.06 + ((i + 0.5) / n) * 0.88, (sac(i) - 0.5) * 2 * en); return f(+x.toFixed(1), +y.toFixed(1), d, i); });
const don = (x: number, y: number, aci: number, s: string) => `<g transform="translate(${x} ${y}) rotate(${aci.toFixed(0)})">${s}</g>`;
const izCiz = (id: string, [a, b = a, c = b]: Renk) => {
  const gece = id === 'koz' || id === 'kuzey' || id === 'yildiz', kar = gece ? ['#41568a', '#2c3d69', '#22315a'] : ['#f4f8fd', '#dbe6f2', '#b7c8dd'], ip = (r: string, w: number, ek = '') => `<path d="${EGRI}" fill="none" stroke="${r}" stroke-width="${w}" ${ek}/>`;
  const desen: Record<string, () => string> = {
    klasik: () => ip('#e6eef7', 13) + ip('#8fa6c2', 11.4) + ip('#dbe6f2', 7.6),
    kilim: () => ip(b, 16, 'stroke-dasharray="1.4 3.6"') + ip(a, 13.4) + ip(c, 9.4) + ip(b, 8.4, 'stroke-dasharray="5 5"') + ip(a, 3.6, 'stroke-dasharray="5 5" stroke-dashoffset="5"') + ip(c, 2.8, 'stroke-dasharray="2.4 7.6" stroke-dashoffset="-1.3"'),
    kristal: () => ip(b, 14, 'opacity=".55"') + ip(a, 10) + serp(15, 7.4, (x, y, d, i) => don(x, y, d + sac(i + 9) * 180, yol('M-5.4 0L-1.4-2L5.6 0L-1.4 2Z', i % 3 ? '#fff' : b, `stroke="${b}" stroke-width=".7"`))),
    altin: () => ip(a, 13, 'opacity=".45"') + serp(46, 8, (x, y, _d, i) => nokta(x, y, 0.7 + sac(i + 3) * 1.2, i % 3 ? '#e2a42c' : b)) + dizi(3, (i) => { const [x, y] = uz(0.3 + i * 0.22, i % 2 ? 4 : -4); return parilti(+x.toFixed(1), +y.toFixed(1), 5, '#fff'); }),
    kiraz: () => ip(a, 12, 'opacity=".5"') + serp(24, 8, (x, y, d, i) => don(x, y, d + sac(i + 5) * 360, yol('M0-3.6C2.8-3.2 2.8 1 0 3.4C-2.8 1-2.8-3.2 0-3.6Z', i % 3 ? '#f590b0' : b))),
    koz: () => ip(a, 15, 'opacity=".5"') + ip(b, 11.6) + ip(a, 3.2, 'stroke-dasharray="7 3 2 5"') + ip('#ffd27a', 1.2, 'stroke-dasharray="7 3 2 5"') + serp(18, 9, (x, y, _d, i) => nokta(x, y, 0.6 + sac(i) * 0.8, i % 2 ? a : '#ffd27a')),
    kuzey: () => ip(b, 19, 'opacity=".5"') + ip(b, 13, 'opacity=".8"') + ip(a, 8, 'opacity=".75"') + ip('#d9ffee', 2.6, 'opacity=".9"') + serp(12, 9, (x, y, _d, i) => nokta(x, y, 0.8, i % 2 ? a : '#fff')),
    yildiz: () => ip(b, 15, 'opacity=".4"') + ip(b, 8, 'opacity=".55"') + serp(15, 7.6, (x, y, _d, i) => parilti(x, y, 1.8 + sac(i + 2) * 3, i % 3 ? a : '#fff')),
  };
  return kutu(0, 0, 120, 52, kar[0]) + yol('M0 0H120V3Q58 0 36 24T0 40Z', kar[1]) + ip(kar[2], 19.5) + (desen[id]?.() ?? ip(a, 12));
};
const gokCiz = (id: string, [a, b = a]: Renk) => {
  const n = `at-g-${id}`, G: Record<string, [string, string, string, string]> = { klasik: [b, a, '#5b5a7d', '#e9d3cf'], sabah: [b, a, '#8a86a8', '#fbe4e6'], sis: [b, a, '#8d9caf', '#d5dde5'], dolunay: [b, '#3d5687', '#1a2848', '#aebfe0'], tipi: [b, '#b4bfca', '#7d8b9b', a], kutup: ['#0b1230', '#1d3b5c', '#131d3d', '#7fb3b8'] };
  const [ust, alt, dag, kar] = G[id] ?? [b, a, KOYU, '#fff'];
  const ara: Record<string, () => string> = {
    klasik: () => nokta(86, 28, 13, '#fff1c9', 'opacity=".35"') + nokta(86, 28, 5.4, '#fff6dc') + cizgi('M12 13H40M30 18H58', '#ffd9ae', 1.6, 'opacity=".7"'),
    sabah: () => nokta(28, 30, 11, '#fff', 'opacity=".4"') + cizgi('M52 12H84M66 16H108M14 19H34', '#fff', 2.6, 'opacity=".62"'),
    sis: () => nokta(76, 17, 6, '#fff', 'opacity=".7"'),
    dolunay: () => dizi(16, (i) => nokta(sac(i) * 120, sac(i + 31) * 26, 0.45 + sac(i + 7) * 0.5, '#fff')) + nokta(82, 16, 14, a, 'opacity=".2"') + nokta(82, 16, 8.4, '#f3f7ff') + nokta(79.6, 14, 1.8, a) + nokta(84.6, 18.6, 1.3, a),
    kutup: () => `<defs>${gecis(n + 'k', true, [0, b, 0], [0.4, b, 0.85], [0.75, a, 0.95], [1, a, 0])}</defs>` + yol('M6 34Q16 16 34 20T66 12T104 16L108-4Q80-6 62-3T24 1T-2 10Z', `url(#${n}k)`) + yol('M58 36Q74 24 90 27T126 20V2Q104 8 90 9T60 18Z', `url(#${n}k)`, 'opacity=".75"') + dizi(12, (i) => nokta(sac(i + 3) * 120, sac(i + 40) * 24, 0.5, '#fff')),
  };
  return `<defs>${gecis(n, true, [0, ust], [0.78, alt])}</defs>${kutu(0, 0, 120, 52, `url(#${n})`)}${ara[id]?.() ?? ''}`
    + yol('M0 39L13 31L22 35L41 19L53 31L64 25L80 37L99 26L120 37V52H0Z', dag) + yol('M41 19L34 25.4L39.6 27.4L42.6 24.6L47 28.6L50 28ZM64 25L58 29L64 30L68 28.4ZM99 26L91 30.6L98 32L106 29.8Z', kar)
    + (id === 'sis' ? cizgi('M-4 34H60M40 39H126M-4 44H90', '#e9eff4', 6, 'opacity=".72"') : '') + yol('M0 52V45Q24 38 48 45T92 43T120 44V52Z', kar)
    + (id === 'tipi' ? cizgi(dizi(22, (i) => { const x = sac(i) * 124, y = sac(i + 17) * 48; return `M${x.toFixed(1)} ${y.toFixed(1)}l-8 3.4`; }), '#fff', 1.3, 'opacity=".85"') : '');
};
const CIZ: Record<EsyaTuru, (id: string, r: Renk) => string> = { boya: kizakCiz, mont: montCiz, bere: bereCiz, iz: izCiz, gok: gokCiz };
function resim(x: Esya) {
  const giysi = x.tur === 'mont' || x.tur === 'bere', s = sv('svg', { viewBox: giysi ? '24 0 72 52' : '0 0 120 52', preserveAspectRatio: `xMidYMid ${giysi || x.tur === 'boya' ? 'meet' : 'slice'}`, class: 'at-resim', 'aria-hidden': 'true' });
  const c = CIZ[x.tur](x.id, x.renk); s.innerHTML = giysi ? `<g transform="translate(8.4 9) scale(.86)">${c}</g>` : c; return s; // giysiler çivinin altında asılı durur
}
const jetonCiz = () => sv('svg', { viewBox: '-10 -10 20 20', class: 'at-jeton', 'aria-hidden': 'true' }, sv('circle', { r: 9, class: 'para' }), sv('path', { d: 'M-4.4-4.6H4.4M0-4.6V-1.6M-4-1.6H4V4.6H-4Z', class: 'kabin' }));
const simge = (d: string) => sv('svg', { viewBox: '-7 -7 14 14', class: 'at-simge', 'aria-hidden': 'true' }, sv('path', { d }));
const TIK = 'M-5 .4L-1.6 4L5-4', KILIT = 'M-4.4-.6H4.4V5.4H-4.4ZM-2.8-.6V-3A2.8 2.8 0 0 1 2.8-3V-.6';

/** Atölye: delikli panoda çiviye asılı etiketler, arkada canlı önizleme. Üstüne gelinen etiket kızakta denenir, basılınca alınır ya da takılır. */
export function atolyeEkranKur(a: AtolyeAraci) {
  const A = a.atolye, az = matchMedia('(prefers-reduced-motion: reduce)');
  let tur: EsyaTuru = 'boya', secili: Kart | null = null, sessiz = false, fareyle = false, basmadan: Kart | null = null, sayac = 0;
  const hepsi = new Map<EsyaTuru, Kart[]>(), panolar = new Map<EsyaTuru, HTMLElement>(), sekmeler = new Map<EsyaTuru, HTMLButtonElement>();
  const rakam = el('span', 'st-rakam'), cuzdan = el('p', 'at-cuzdan', {}, jetonCiz(), rakam, el('span', 'at-birim', {}, 'jeton'));
  const tusSol = el('span', 'at-tus', { 'aria-hidden': 'true' }, 'Q'), tusSag = el('span', 'at-tus', { 'aria-hidden': 'true' }, 'E');
  const liste = el('div', 'at-sekmeler', { role: 'tablist', 'aria-label': 'Eşya türü' }), aski = el('div', 'at-aski'), geri = a.dugme('Tamam', 'st-ana at-geri', () => a.geri()), dolap = el('p', 'at-dolap st-rakam');
  const levhaAd = el('h3', 'at-l-ad'), levhaTanim = el('p', 'at-l-tanim'), levha = el('div', 'at-levha', { 'aria-hidden': 'true' }, levhaAd, levhaTanim), duyuru = el('p', 'at-gizli', { role: 'status' }), ucus = el('div', 'at-ucus', { 'aria-hidden': 'true' });
  const ekran = el('section', 'st-ekran st-atolye', { 'aria-label': 'Atölye' }, el('div', 'at-pano', {}, el('h2', 'st-baslik at-baslik', {}, 'Atölye'), cuzdan, el('div', 'at-sekme-kap', {}, tusSol, liste, tusSag), aski, geri, dolap), levha, ucus, duyuru);

  const durumu = (x: Esya): Durum => (A.secim[x.tur] === x.id ? 'takili' : A.durum(x, a.seviye()));
  const kartlar = () => hepsi.get(tur)!;
  const takili = () => kartlar().find((k) => k.x.id === A.secim[tur]) ?? kartlar()[0];

  /** İlk açılışta kurulur; oyunun açılışını yavaşlatmaz */
  function kur() {
    for (const t of ESYA_TURLERI) {
      const s = a.dugme(TUR[t], 'at-sekme', () => sekme(t), { role: 'tab', id: `at-s-${t}`, 'aria-controls': `at-p-${t}` });
      const l = ESYALAR.filter((x) => x.tur === t).map((x) => {
        const durum = el('span', 'at-durum st-rakam'), yuz = el('span', 'at-yuz', {}, resim(x), el('span', x.ad.length > 16 ? 'at-ad uzun' : 'at-ad', {}, x.ad), durum), b = el('button', 'at-kart', { type: 'button' }, yuz), k: Kart = { x, b, yuz, durum };
        b.style.setProperty('--renk', x.renk[0]);
        b.addEventListener('focus', () => { sec(k); if (!fareyle) b.scrollIntoView({ block: 'nearest', inline: 'nearest' }); });
        b.addEventListener('pointerdown', () => { basmadan = secili; });
        // Dokunuşta ilk basış yalnız dener: parmağın altındaki fiyatı görmeden jeton gitmesin
        b.addEventListener('click', (e) => { if (e.detail && basmadan !== k) { b.focus(); sec(k); } else bas(k); });
        return k;
      });
      const p = el('div', 'at-panel', { role: 'tabpanel', id: `at-p-${t}`, 'aria-labelledby': `at-s-${t}` }, ...l.map((k) => k.b));
      hepsi.set(t, l); panolar.set(t, p); sekmeler.set(t, s); liste.append(s); aski.append(p);
    }
  }
  function yaz(k: Kart) {
    const { x, b } = k, d = durumu(x), s = k === secili, fiyat = () => [jetonCiz(), sayiYaz(x.fiyat)], eksik = `${sayiYaz(Math.max(0, x.fiyat - A.jeton))} jeton daha`;
    b.dataset.durum = d; b.classList.toggle('secili', s); b.setAttribute('aria-pressed', String(d === 'takili')); b.style.setProperty('--dolu', `${Math.min(100, (100 * A.jeton) / Math.max(1, x.fiyat))}%`);
    b.setAttribute('aria-label', `${x.ad}, ${{ takili: 'takılı', sahip: 'senin', alinir: `${x.fiyat} jeton`, jetonYok: `${x.fiyat} jeton, ${eksik} gerek`, seviyeYok: `seviye ${x.seviye} gerek` }[d]}. ${x.tanim}`);
    k.durum.replaceChildren(...(d === 'takili' ? [simge(TIK), 'Takılı'] : d === 'sahip' ? [s ? 'Tak' : 'Senin'] : d === 'alinir' ? (s ? ['Al', ...fiyat()] : fiyat()) : d === 'jetonYok' ? (s ? [eksik] : fiyat()) : [simge(KILIT), `Seviye ${x.seviye}`, ...(s ? fiyat() : [])]));
  }
  function hepsiniYaz() {
    let benim = 0; for (const l of hepsi.values()) for (const k of l) { yaz(k); if (A.sahip(k.x.tur, k.x.id)) benim++; }
    for (const [t, s] of sekmeler) { const var_ = hepsi.get(t)!.some((k) => durumu(k.x) === 'alinir'); s.classList.toggle('alinir', var_); if (var_) s.setAttribute('aria-label', `${TUR[t]}, alabileceğin eşya var`); else s.removeAttribute('aria-label'); }
    dolap.textContent = `Dolapta ${benim} / ${ESYALAR.length}`;
  }
  const cuzdanYaz = (n: number) => { rakam.textContent = sayiYaz(n); };
  function sec(k: Kart) {
    if (secili === k) return;
    const eski = secili; secili = k; if (eski) yaz(eski); yaz(k);
    levhaAd.textContent = k.x.ad; levhaTanim.textContent = k.x.tanim; a.dene({ ...A.secim, [tur]: k.x.id });
    if (sessiz) return;
    a.tik?.(); if (!az.matches) { levha.animate([{ opacity: 0, transform: 'translateY(.35em)' }, { opacity: 1, transform: 'none' }], { duration: 170, easing: 'ease-out' }); sallan(k, 2.6); }
  }
  /** Etiket çivisinde sallanır */
  const sallan = (k: Kart, g: number) => { if (!az.matches) k.yuz.animate([0, g, -g * 0.7, g * 0.35, 0].map((d) => ({ transform: `rotate(${d}deg)` })), { duration: 420, easing: 'ease-out' }); };
  function sekme(t: EsyaTuru) {
    tur = t; for (const [u, s] of sekmeler) { s.setAttribute('aria-selected', String(u === t)); s.tabIndex = u === t ? 0 : -1; panolar.get(u)!.hidden = u !== t; }
    a.bak(t); sessiz = true; sec(takili()); sessiz = false; secili!.b.scrollIntoView({ block: 'nearest', inline: 'center' });
  }
  function sekmeKay(n: number) {
    const sekmede = liste.contains(document.activeElement); sekmeler.get(ESYA_TURLERI[(ESYA_TURLERI.indexOf(tur) + n + ESYA_TURLERI.length) % ESYA_TURLERI.length])!.click();
    (sekmede ? sekmeler.get(tur)! : secili!.b).focus();
  }
  function bas(k: Kart) {
    const d = durumu(k.x), once = A.jeton;
    if (d === 'takili') { sallan(k, 2.6); return; }
    if (d === 'sahip') { A.sec(k.x.tur, k.x.id); a.odul('tak'); a.dene(A.secim); hepsiniYaz(); sallan(k, 5); duyuru.textContent = `${k.x.ad} takıldı.`; return; }
    if (!A.al(k.x, a.seviye())) {
      a.odul('olmaz'); duyuru.textContent = d === 'seviyeYok' ? `Seviye ${k.x.seviye} gerek.` : `${sayiYaz(k.x.fiyat - A.jeton)} jeton daha gerek.`;
      if (!az.matches) k.yuz.animate([0, -1, 1, -0.7, 0.4, 0].map((x) => ({ transform: `translateX(${x * 0.45}em)` })), { duration: 300 }); return;
    }
    a.odul('satinal'); a.dene(A.secim); duyuru.textContent = `${k.x.ad} senin ve takılı. ${sayiYaz(A.jeton)} jeton kaldı.`;
    if (az.matches) { cuzdanYaz(A.jeton); hepsiniYaz(); } else odeme(k, once, A.jeton);
  }
  /** Jetonlar cüzdandan etikete düşer, etiket çivisinde döner ve arkası takılı çıkar */
  function odeme(k: Kart, once: number, sonra: number) {
    const o = ekran.getBoundingClientRect(), c = cuzdan.firstElementChild!.getBoundingClientRect(), h = k.b.getBoundingClientRect(), x0 = c.left - o.left, y0 = c.top - o.top, x1 = h.left - o.left + h.width / 2 - c.width / 2, y1 = h.top - o.top + h.height * 0.45, n = Math.min(7, 3 + Math.floor((once - sonra) / 160));
    for (let i = 0; i < n; i++) {
      const p = el('span', 'at-dusen', {}, jetonCiz()), yan = (sac(i + 1) - 0.5) * h.width * 0.5; p.style.width = p.style.height = `${c.width}px`; ucus.append(p);
      p.animate([{ transform: `translate(${x0}px,${y0}px) rotate(0)`, opacity: 1 }, { transform: `translate(${x0 + (x1 + yan - x0) * 0.35}px,${Math.min(y0, y1) - c.width * (0.6 + sac(i))}px) rotate(${160 + i * 40}deg)`, offset: 0.34, easing: 'cubic-bezier(.45,0,.9,.55)' }, { transform: `translate(${x1 + yan}px,${y1}px) rotate(${420 + i * 60}deg)`, opacity: 1, offset: 0.94 }, { transform: `translate(${x1 + yan}px,${y1}px) scale(.3)`, opacity: 0 }], { duration: 460, delay: i * 48, fill: 'both', easing: 'ease-out' }).onfinish = () => p.remove();
    }
    const bas0 = performance.now(), say = (t: number) => { const q = Math.min(1, (t - bas0) / (380 + n * 48)); cuzdanYaz(once + (sonra - once) * q); if (q < 1) sayac = requestAnimationFrame(say); }; cancelAnimationFrame(sayac); sayac = requestAnimationFrame(say);
    const P = 'perspective(24em) ';
    k.yuz.animate([{ transform: P + 'rotateY(0)' }, { transform: P + 'rotateY(90deg)' }], { duration: 170, delay: 300, easing: 'ease-in' }).onfinish = () => {
      hepsiniYaz(); k.yuz.animate([{ transform: P + 'rotateY(-90deg)' }, { transform: P + 'rotateY(22deg)', offset: 0.55 }, { transform: P + 'rotateY(-9deg)', offset: 0.8 }, { transform: 'none' }], { duration: 520, easing: 'ease-out' });
    };
  }

  /** Oktan sonraki etiket: yerleşim iki sütun da olsa şerit de olsa göze en yakın olan */
  function komsu(h: Element, sx: number, sy: number): Kart | null {
    const r = h.getBoundingClientRect(); let en: Kart | null = null, m = 1e9;
    for (const k of kartlar()) {
      const q = k.b.getBoundingClientRect(), dx = q.left + q.width / 2 - r.left - r.width / 2, dy = q.top + q.height / 2 - r.top - r.height / 2, ileri = dx * sx + dy * sy, yan = Math.abs(dx * sy) + Math.abs(dy * sx);
      if (ileri > 8 && ileri > yan * 0.6 && ileri + yan * 3 < m) { m = ileri + yan * 3; en = k; }
    }
    return en;
  }
  // Pencerede ve yakalama evresinde: arayüz çatısının sıralı ok gezintisinden önce davranır
  addEventListener('keydown', (e) => {
    if (ekran.hidden || !ekran.isConnected || !secili || e.ctrlKey || e.metaKey || e.altKey) return;
    const h = document.activeElement, harf = e.key.toLowerCase(), dur = () => { e.preventDefault(); e.stopImmediatePropagation(); };
    if (e.key === 'Enter' && e.repeat) { dur(); return; }
    if (harf === 'q' || harf === 'e') { dur(); ipucu(!e.isTrusted); sekmeKay(harf === 'q' ? -1 : 1); return; }
    if (e.key === 'Tab') {
      const l = [sekmeler.get(tur)!, ...kartlar().map((k) => k.b), geri], i = l.indexOf(h as HTMLButtonElement); dur(); l[i < 0 ? 0 : (i + (e.shiftKey ? -1 : 1) + l.length) % l.length].focus(); return;
    }
    const sx = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0, sy = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0;
    if (!sx && !sy) return;
    dur();
    if (liste.contains(h)) { if (sx) sekmeKay(sx); else if (sy > 0) secili.b.focus(); return; }
    if (h === geri || !aski.contains(h)) { (h === geri && (sx > 0 || sy > 0) ? sekmeler.get(tur)! : secili.b).focus(); return; }
    const k = komsu(h!, sx, sy); if (k) k.b.focus(); else if (sy) (sy < 0 ? sekmeler.get(tur)! : geri).focus();
  }, true);
  // Klavyeyle gezerken duran imlecin altına kayan etiket seçimi çalmasın: yalnız gerçek fare hareketi seçer
  aski.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch' || !(e.movementX || e.movementY)) return;
    const k = kartlar().find((q) => q.b.contains(e.target as Node)); if (k && k !== secili) { fareyle = true; k.b.focus({ preventScroll: true }); fareyle = false; }
  });
  /** Omuz tuşları girdi yöneticisinden yapay q/e olarak gelir; ipucu son kullanılan araca uyar */
  const ipucu = (kol: boolean) => { tusSol.textContent = kol ? 'LB' : 'Q'; tusSag.textContent = kol ? 'RB' : 'E'; };
  return {
    ekran,
    ac() { if (!hepsi.size) kur(); secili = null; hepsiniYaz(); cuzdanYaz(A.jeton); duyuru.textContent = ''; sekme(tur); ipucu([...(navigator.getGamepads?.() ?? [])].some((p) => p?.connected && p.mapping === 'standard')); },
    kapat() { cancelAnimationFrame(sayac); ucus.replaceChildren(); a.dene(A.secim); },
    odak: (): HTMLElement => secili?.b ?? geri,
  };
}
