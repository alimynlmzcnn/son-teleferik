import { M } from './dil';
import type { SesSistemi } from '../contracts/sahne';

/** Tık sesli düğme */
export type Dugme = (metin: string, sinif: string, f: () => void, oz?: Record<string, string>) => HTMLButtonElement;
export type OdulSesi = SesSistemi['odul'];
export type Cocuk = Node | string;
export function el<K extends keyof HTMLElementTagNameMap>(tur: K, sinif = '', oz: Record<string, string> = {}, ...c: Cocuk[]): HTMLElementTagNameMap[K] {
  const e = document.createElement(tur); if (sinif) e.className = sinif;
  for (const a in oz) e.setAttribute(a, oz[a]);
  e.append(...c); return e;
}
const NS = 'http://www.w3.org/2000/svg';
export function sv(tur: string, oz: Record<string, string | number>, ...c: Node[]): SVGElement {
  const e = document.createElementNS(NS, tur); for (const a in oz) e.setAttribute(a, String(oz[a])); e.append(...c); return e;
}
/** Asılı kabin; (0,0) kablodaki makara. Adın "i" noktası, yükleme göstergesi ve fark simgesi aynı kabindir. */
export const kabinCiz = () => sv('g', { class: 'st-kabin' },
  sv('path', { d: 'M-3.4 0H3.4M0 0V7.5', class: 'aski' }),
  sv('rect', { x: -7, y: 7, width: 14, height: 11.5, rx: 2.6, class: 'govde' }),
  sv('path', { d: 'M-4.6 10h3.8v3.6h-3.8zM.8 10h3.8v3.6H.8z', class: 'cam' }));

/** 72,43 -> "1:12,4" */
export function sureYaz(t: number): string {
  const o = Math.max(0, Math.floor(t * 10 + 1e-6)), sn = Math.floor(o / 10) % 60;
  return `${Math.floor(o / 600)}:${sn < 10 ? '0' : ''}${sn},${o % 10}`;
}
export const ondalik = (v: number) => (Math.round(Math.abs(v) * 10) / 10).toFixed(1).replace('.', ',');
export function farkYaz(f: number): string {
  return Math.abs(f) < 0.05 ? M.surus.basabas : `${ondalik(f)} ${M.surus.saniye} ${f > 0 ? M.surus.onde : M.surus.geride}`;
}
export const sayiYaz = (n: number) => Math.round(n).toLocaleString('tr-TR');

let duzen: { get(k: string): string | undefined } | null = null;
(navigator as { keyboard?: { getLayoutMap?(): Promise<typeof duzen> } }).keyboard?.getLayoutMap?.().then((d) => { duzen = d; }, () => {});
export function tusAdi(kod: string): string {
  return M.tus[kod] ?? duzen?.get(kod)?.toLocaleUpperCase('tr') ?? kod.replace(/^(Key|Digit)/, '');
}
