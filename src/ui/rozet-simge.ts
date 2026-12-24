import { sv } from './ortak';
import type { Rozet } from '../contracts/ek';

/** Simgeler merkez (0,0), yarıçap 12 kutuda. d: çizgi, D: dolgu */
interface Simge { d?: string; D?: string }
export const SIMGELER: Record<string, Simge> = {
  kizak: { d: 'M-11 6H6q6 0 5-6M-7 6V2M4 6V2', D: 'M-10-2H7v4h-17zM-5-7a2.6 2.6 0 1 0 .1 0zM-7-2l3-2 6 2z' },
  yildiz: { D: 'M0-12 3.2-3.8 12-3.4 5.2 2.2 7.4 10.8 0 6-7.4 10.8-5.2 2.2-12-3.4-3.2-3.8z' },
  tane: { d: 'M0-11V11M-9.5-5.5 9.5 5.5M-9.5 5.5 9.5-5.5M-3-10 0-7 3-10M-3 10 0 7 3 10M-10.2-2-6.2-3.4-7-7.6M10.2 2 6.2 3.4 7 7.6M-10.2 2-6.2 3.4-7 7.6M10.2-2 6.2-3.4 7-7.6' },
  dag: { d: 'M-12 9H12', D: 'M-12 8-3-9 2 0 5-4 12 8zM-3-9-6-3l3-1 2 2 2-1z' },
  kabin: { d: 'M-12-9 12-11M0-10V-3M-3.5-3V8M3.5-3V8', D: 'M-8-4H8q2 0 2 2V8q0 2-2 2H-8q-2 0-2-2V-2q0-2 2-2zM-7-1v5H7v-5z' },
  jeton: { d: 'M0-11a11 11 0 1 0 .1 0zM0-7a7 7 0 1 0 .1 0z', D: 'M-1.6-4.5h3.2v9h-3.2z' },
  saat: { d: 'M0-8a9.5 9.5 0 1 0 .1 0zM0-8V-11M-3-11.5H3M7-7 9-9M0 1.5 4.5-3', D: 'M0-.2a1.8 1.8 0 1 0 .1 0z' },
  bayrak: { d: 'M-8 11V-11', D: 'M-7-10h6v5h-6zM-1-5h6v5h-6zM5-10h6v5H5zM-7 0h6v5h-6zM5 0h6v5H5zM-1-10h6v5h-6z' },
  alev: { D: 'M1-12C3-6 10-3 9 4 8 9 4 11 0 11-5 11-9 8-9 3c0-4 3-6 4-9 1 2 2 3 3 3C0-6-1-9 1-12zM0 1c-2 3-4 4-3 7 1 2 5 2 6 0 1-3-2-4-3-7z' },
  kardanadam: { d: 'M-4-2-11-6M4-2 11-6', D: 'M0-10a4 4 0 1 0 .1 0zM0-2a6.5 6.5 0 1 0 .1 0zM-5-10H5v-1.6H2V-13h-4v1.4h-3z' },
  cam: { D: 'M0-12 6-4H3l6 7H5l6 6H-11l6-6H-9l6-7H-6zM-2 9h4v3h-4z' },
  halka: { d: 'M1-11a6 11 0 1 0 .1 0zM-12 0H10M6-4 11 0 6 4M-12-4H-8M-12 4H-8' },
  kupa: { d: 'M-6-8H-10q0 7 5.5 7M6-8h4q0 7-5.5 7M0 2V8', D: 'M-6-11H6V-4q0 6-6 6t-6-6zM-6 8H6v3H-6z' },
  zarf: { d: 'M-11-7H11V8H-11zM-11-7 0 2 11-7', D: 'M0-.5a3 3 0 1 0 .1 0z' },
  hiz: { d: 'M-10-7-3 0-10 7M-2-7 5 0-2 7M6-7 12 0 6 7' },
  ay: { D: 'M3-11A11 11 0 1 0 11 6 9 9 0 0 1 3-11zM7-8 8-5.5 10.500-5 8-4 7-1.500 6-4 3.500-5 6-5.500z' },
  pusula: { d: 'M0-11a11 11 0 1 0 .1 0z', D: 'M5-6 2 2-5 6-2-2zM0-1.400a1.400 1.400 0 1 0 .1 0z' },
  takvim: { d: 'M-10-7H10V10H-10zM-10-2H10M-5-11v6M5-11v6', D: 'M-6 1h4v4h-4zM2 1h4v4H2z' },
  kus: { D: 'M-12-5Q-5-10 0-1 5-10 12-5 6-5 2 4L0 9-2 4Q-6-5-12-5z' },
  donus: { d: 'M9-3A9.500 9.500 0 1 0 9 4M10-10V-2.500H2.500', D: 'M0-2.500a2.500 2.500 0 1 0 .1 0z' },
  soru: { d: 'M-5-5q0-6 5-6t5 5q0 3-3 5T0 4', D: 'M0 7.500a2.300 2.300 0 1 0 .1 0z' },
};
/** Kimlikteki söz simgeyi belirler; hiçbiri uymazsa kimliğin özeti seçer */
const SOZ: [RegExp, string][] = [
  [/adam/, 'kardanadam'], [/jeton/, 'jeton'], [/halka/, 'halka'], [/zarf|mektup/, 'zarf'], [/kabin|kapida|teleferik/, 'kabin'],
  [/temiz/, 'yildiz'], [/yol/, 'pusula'], [/gun/, 'takvim'], [/turbo|guclu/, 'alev'], [/hava/, 'kus'], [/tur|numara/, 'donus'],
  [/hiz|yakin|kilpayi/, 'hiz'], [/ayni|fark/, 'saat'], [/sonuncu/, 'bayrak'], [/inis100/, 'kupa'], [/inis/, 'dag'], [/kayma|ilk/, 'kizak'],
];
const ozet = (s: string) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; };
export function simgeAdi(id: string): string {
  const k = id.toLocaleLowerCase('en'), l = Object.keys(SIMGELER).filter((x) => x !== 'soru');
  return SOZ.find(([r]) => r.test(k))?.[1] ?? l[ozet(k) % l.length];
}

/** Rozet gövdesi biçimleri, yarıçap ~21 */
const disli = () => { let d = 'M0-21.500'; for (let i = 1; i <= 14; i++) { const a = i / 14 * Math.PI * 2, o = a - Math.PI / 14, y = (v: number) => v.toFixed(2); d += `Q${y(Math.sin(o) * 23.6)} ${y(-Math.cos(o) * 23.6)} ${y(Math.sin(a) * 21.5)} ${y(-Math.cos(a) * 21.5)}`; } return d + 'z'; };
const BICIM = [
  'M0-21.500a21.500 21.500 0 1 0 .1 0z',
  'M-19-19Q0-23 19-19V1Q18 16 0 23-18 16-19 1z',
  'M0-23 20-11.500V11.500L0 23-20 11.500V-11.500z',
  disli(),
  'M-9-21.500H9L21.500-9V9L9 21.500H-9L-21.500 9V-9z',
];
const EMAYE: [string, string][] = [['#d0503a', '#85241c'], ['#27a39b', '#0f5d62'], ['#33569c', '#172650'], ['#3f7f57', '#1b4330'], ['#8a4f80', '#45234a'], ['#d8901f', '#8a4f0c']];

let sayac = 0;
/** Emaye yaka rozeti. Alınmamışsa kalaydır ve çevresinde ilerleme halkası vardır. */
export function rozetCiz(r: Rozet, halka = true): SVGElement {
  const h = ozet(r.id), sir = !r.alindi && r.gizli, s = SIMGELER[sir ? 'soru' : simgeAdi(r.id)], bicim = BICIM[sir ? 0 : (h >>> 8) % BICIM.length];
  const [ac, koyu] = r.alindi ? EMAYE[h % EMAYE.length] : ['#46526a', '#252e42'], n = `rz${++sayac}`;
  const gecis = (id: string, ...renk: string[]) => sv('linearGradient', { id: n + id, x1: 0, y1: 0, x2: .6, y2: 1 }, ...renk.map((c, i) => sv('stop', { offset: i / (renk.length - 1), 'stop-color': c })));
  const yol = (d: string, oz: Record<string, string | number>) => sv('path', { d, ...oz });
  const cizim = (renk: string, x: number, y: number) => sv('g', { transform: `translate(${x} ${y}) scale(.95)` },
    ...(s.D ? [yol(s.D, { fill: renk, 'fill-rule': 'evenodd' })] : []), ...(s.d ? [yol(s.d, { fill: 'none', stroke: renk, 'stroke-width': 1.9, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' })] : []));
  const metal = r.alindi ? '#ffefc0' : '#b4bfd2';
  const svg = sv('svg', { viewBox: '-30 -30 60 60', 'aria-hidden': 'true', class: 'st-rozet-cizim' },
    sv('defs', {}, gecis('m', ...(r.alindi ? ['#fff0b8', '#d9a23a', '#8a5a14', '#f3cd6e', '#7a4d10'] : ['#aab4c6', '#6b768c', '#424b60', '#8791a6', '#3a4256'])), gecis('e', ac, koyu)),
    yol(bicim, { fill: 'rgb(0 0 0 / .42)', transform: 'translate(1.2 2.4)' }),
    yol(bicim, { fill: `url(#${n}m)`, stroke: r.alindi ? '#5c3a0a' : '#2b3245', 'stroke-width': .8 }),
    yol(bicim, { fill: `url(#${n}e)`, stroke: r.alindi ? '#5c3a0a' : '#2b3245', 'stroke-width': .9, transform: 'scale(.82)' }),
    yol(bicim, { fill: 'none', stroke: metal, 'stroke-width': .7, opacity: .6, transform: 'scale(.71)' }),
    cizim(koyu, .7, 1.1), cizim(metal, 0, 0),
    // Sırın camsı parlaması
    ...(r.alindi ? [yol('M-15-4Q-14-15-1-16.500 10-17 14-12 2-12.500-5-9-12-5-15-4z', { fill: '#fff', opacity: .28 }), sv('circle', { cx: 10, cy: 11, r: 1.1, fill: '#fff', opacity: .55 })] : []));
  if (halka && !r.alindi) {
    const oran = Math.min(1, Math.max(0, r.ilerleme)), daire = (renk: string, oz: Record<string, string | number>) => sv('circle', { r: 27, fill: 'none', stroke: renk, 'stroke-width': 3, ...oz });
    svg.append(daire('rgb(244 247 251 / .16)', {}), ...(oran > 0 && !r.gizli ? [daire('#f2b632', { pathLength: 100, 'stroke-dasharray': `${Math.max(2, oran * 100)} 100`, 'stroke-linecap': 'round', transform: 'rotate(-90)' })] : []));
  }
  return svg;
}
