import type { Madalya } from '../contracts/ilerleme';

export type Kademe = Exclude<Madalya, 0>;
/** Yalnız bu dosyadaki sabit çizimler içindir; dışarıdan gelen metin buraya girmez. */
const ciz = (ic: string, sinif: string, kutu = '0 0 120 120') => {
  const t = document.createElement('template'); t.innerHTML = `<svg viewBox="${kutu}" class="${sinif}" aria-hidden="true">${ic}</svg>`;
  return t.content.firstElementChild as SVGSVGElement;
};
const nokta = (r: number, a: number) => `${(60 + r * Math.cos(a)).toFixed(1)} ${(60 + r * Math.sin(a)).toFixed(1)}`;
const daire = 'M60 3a57 57 0 1 1-.01 0Z';
const sekizgen = 'M' + Array.from({ length: 8 }, (_, i) => nokta(60, ((i + 0.5) * Math.PI) / 4)).join('L') + 'Z';
const gul = `M${nokta(53.5, 0)}` + Array.from({ length: 18 }, (_, i) => `A10 10 0 0 1 ${nokta(53.5, ((i + 1) * Math.PI) / 9)}`).join('') + 'Z';
/** Kenar biçimi kademeyi renksiz de ayırır: daire, sekizgen, gül, dolu mühür */
const KENAR: Record<Kademe, string> = { 1: daire, 2: sekizgen, 3: gul, 4: daire };

const yazi = (ust: string, alt: string) => `<g class="yazi"><text><textPath href="#st-so-ust" startOffset="50%">${ust}</textPath></text><text><textPath href="#st-so-alt" startOffset="50%">${alt}</textPath></text></g>`;
const ara = '<path class="dolu" d="M10.2 60a2 2 0 1 0 4 0 2 2 0 1 0-4 0ZM105.8 60a2 2 0 1 0 4 0 2 2 0 1 0-4 0Z"/>';
const SEMBOL: Record<Kademe, string> = {
  // Kızak
  1: `<path d="M33 47 46 31l7.5 8.5L65 26l22 21" stroke-width="3.6"/>
    <g transform="rotate(7 60 68)"><path d="M33 79.5h41c12.5 0 18.5-7.5 16-17.5-1.2-4.6-6.6-6-9-2.6" stroke-width="5.6"/><path d="M43 79V67M57.5 79V67M72 79V67" stroke-width="4.4"/><path d="M34 64.5h45" stroke-width="7.6"/></g>`,
  // Kabin: gümüş, kabini geçince gelir
  2: `<path d="M27 41.5 93 32" stroke-width="3.6"/><path d="M60 37v11" stroke-width="5"/>
    <path class="dolu" fill-rule="evenodd" d="M44 46h32a8 8 0 0 1 8 8v24a9 9 0 0 1-9 9H45a9 9 0 0 1-9-9V54a8 8 0 0 1 8-8ZM43 53v13.5h14.5V53ZM62.5 53v13.5H77V53ZM36 72v3.2h48V72Z"/>`,
  // Dağın üstünde güneş
  3: `<path d="M34.5 49h-5M90.5 49h-5M38.5 36l-4.3-3.3M81.5 36l4.3-3.3M48.5 27.5 46 22.8M71.5 27.5 74 22.8" stroke-width="4.2"/>
    <path class="dolu" d="M44 52a16 16 0 1 1 31.3 4.5L67.5 47 55.5 62 48 56Z"/><path class="dolu" fill-rule="evenodd" d="M25 85 46 59.5l9.5 10L67.5 52 95 85ZM67.5 58l-6.8 9.8 4.3 2.4 3-2.8 3.7 3.2 4.3-2.2Z"/>`,
  // Dede: kasket, bıyık ve kızağın arkasına kazınmış yıl
  4: `<g class="ters"><circle cx="60" cy="60" r="38.6" class="cizgi" stroke-width="2.4"/>
    <path d="M41 47.5C40.5 34.5 49.5 28 61 28c11.5 0 19.3 6 19.8 15.2l8.2 3.3c3 1.4 1.9 5-1.1 4.7L75.5 50c-9.5-1.6-21.5-1.6-31.5.1-2 .3-2.9-.7-3-2.6Z"/>
    <path d="M60 58.5c-3.6-4-11-4.2-14.8.2-2.1 2.5-4.7 3.6-8 3 3.3 6.2 14.5 7.8 22.8 1.9 8.3 5.9 19.5 4.3 22.8-1.9-3.3.6-5.9-.5-8-3-3.8-4.4-11.2-4.2-14.8-.2Z"/>
    <text x="60" y="87.5" class="yil">1974</text></g>`,
};
/** Mürekkep damga. `yer` bölümün büyük harfli adıdır; kenar yazısına girer. */
export function damgaCiz(m: Kademe, yer: string): SVGSVGElement {
  const dede = m === 4, s = ciz(`<g filter="url(#st-so-murekkep)"><path d="${KENAR[m]}" class="${dede ? 'dolu' : ''}" stroke-width="4.8"/>${dede ? '' : '<circle cx="60" cy="60" r="38.6" stroke-width="2.4"/>' + ara}
    ${SEMBOL[m]}${dede ? `<g class="ters">${yazi('DEDENİN REKORU', '')}</g>` : yazi('SON TELEFERİK', '')}</g>`, `st-so-damga m${m}`);
  s.querySelectorAll('textPath')[1].textContent = yer; return s;
}
/** Damga yeri: kesik çizgili boş çerçeve */
export const yuvaCiz = (m: Kademe) => ciz(`<path d="${KENAR[m]}" stroke-width="2.2" stroke-dasharray="6.5 5.5"/>`, 'st-so-cerceve');
/** Günün inişi: sayılı küçük posta damgası */
export function gunCiz(no: number): SVGSVGElement {
  const s = ciz('<g filter="url(#st-so-murekkep)"><path class="dolu" fill-rule="evenodd" d="M60 3a57 57 0 1 1-.01 0ZM60 12a48 48 0 1 0 .01 0Z"/><text x="60" y="73" class="gun"></text></g>', 'st-so-damga gunluk');
  s.querySelector('text')!.textContent = String(no); return s;
}

/** Biletin solgun baskısı: dağ, hat ve kabin. Kabin gerçek farka göre durur: öndeysen hâlâ yukarıda, gerideysen istasyonda. */
export function baskiCiz(): { svg: SVGSVGElement; kabin(fark: number): void } {
  const svg = ciz(`<path d="M2 74 26 40l10 12 20-34 14 22 9-12 39 46" stroke-width="2.2"/><path d="M50 28l6 7 5-6 6 8" stroke-width="1.6"/><path d="M118 4 16 66" stroke-width="1.6"/><path d="M8 74v-9h18v9M6 65h22l-4-5H10Z" stroke-width="2"/><g class="kabin"><path d="M0 0v5" stroke-width="1.8"/><rect class="dolu" x="-6" y="5" width="12" height="10" rx="2.4"/></g>`, 'st-so-baski', '0 0 120 78'), k = svg.querySelector('.kabin')!;
  return { svg, kabin(f) { const t = Math.min(0.94, Math.max(0.1, f > 0 ? 0.28 + f * 0.055 : 0.1)); k.setAttribute('transform', `translate(${(16 + 102 * t).toFixed(1)} ${(66 - 62 * t).toFixed(1)})`); } };
}

/** Bir kez eklenir: mürekkep dokusu ve kenar yazısının yolları */
export const tanimlar = () => ciz(`<defs>
  <filter id="st-so-murekkep" x="-6%" y="-6%" width="112%" height="112%"><feTurbulence type="fractalNoise" baseFrequency=".09" numOctaves="2" seed="7" result="b"/><feDisplacementMap in="SourceGraphic" in2="b" scale="1.7" xChannelSelector="R" yChannelSelector="G" result="k"/>
    <feTurbulence type="fractalNoise" baseFrequency=".5" numOctaves="3" seed="3" result="n"/><feColorMatrix in="n" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 -9 6.9" result="m"/><feComposite in="k" in2="m" operator="in"/></filter>
  <path id="st-so-ust" d="M17.6 60a42.4 42.4 0 0 1 84.8 0"/><path id="st-so-alt" d="M8.7 60a51.3 51.3 0 0 0 102.6 0"/></defs>`, 'st-so-tanim', '0 0 1 1');

const IKON = {
  ileri: 'M4 12h15M12.5 5.5 19 12l-6.5 6.5',
  meydan: 'M5.5 21V4.5c4.7-2.8 8.3 2.8 13 0V14c-4.7 2.8-8.3-2.8-13 0',
  kart: 'M12 15V3.5M7.5 8 12 3.5 16.5 8M5 12.5V20h14v-7.5',
  atolye: 'M3.5 20.5c3.6.2 6-1.2 6-4 0-1.7-1.3-2.9-2.9-2.9S3.9 14.8 3.9 16.5c0 1.7.2 2.9-.4 4ZM9.3 14.2 18.9 3.9c1.2-1.2 2.9.4 1.8 1.7l-9.3 10.3',
  harita: 'M2.5 19.5 9.5 6l4.2 8 2.3-3.8 5.5 9.3Z',
  tamam: 'M4.5 12.8l5 5L19.5 7',
  cuzdan: 'M4 7.5h15.5V20H4ZM4 7.5 16 4v3.5M15 13.8h4.5',
};
/** Çizgi ikon. Koyu kenarı da kendindedir: sahnenin üstünde yazı gibi okunur. */
export const ikonCiz = (ad: keyof typeof IKON, sinif = '') => ciz(`<path class="kenar" d="${IKON[ad]}"/><path d="${IKON[ad]}"/>`, `st-so-ikon ${sinif}`, '0 0 24 24');
/** 1974 teleferik jetonu: kalın kenar, nokta dizisi, ortada kabin */
export const jetonCiz = (sinif = '') => ciz('<circle cx="12" cy="12" r="11.2" class="kenar"/><circle cx="12" cy="12" r="10" class="yuz"/><circle cx="12" cy="12" r="8.2" class="dizi"/><path class="kabin" d="M7.8 7.8h8.4M12 7.8v2.4M9.4 10.2h5.2a1.4 1.4 0 0 1 1.4 1.4v3.2a1.7 1.7 0 0 1-1.7 1.7H9.7A1.7 1.7 0 0 1 8 14.8v-3.2a1.4 1.4 0 0 1 1.4-1.4ZM8.2 13.2h7.6"/><path class="isik" d="M4.3 10.4a8 8 0 0 1 5-5.9"/>', `st-so-para ${sinif}`, '0 0 24 24');
