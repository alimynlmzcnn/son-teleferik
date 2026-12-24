import './album.css';
import type { Ani, EkEkran } from '../contracts/ek';
import { el, type Dugme } from './ortak';

export interface AlbumVeri { anilar: Ani[]; bulunan: ReadonlySet<number> }

/** Dedenin defteri: solda 12 fotoğraf köşeli yer, sağda seçilen zarfın mektubu ya da ipucu. */
export function albumKur(a: { dugme: Dugme; geri(): void }): EkEkran<AlbumVeri> {
  const sayac = el('p', 'st-album-sayac'), izgara = el('div', 'st-album-izgara', { role: 'listbox', 'aria-label': 'Zarflar' });
  const yil = el('p', 'st-album-yil'), baslik = el('h3', 'st-album-baslik'), metin = el('p', 'st-album-metin');
  const mektup = el('article', 'st-album-mektup', { 'aria-live': 'polite', tabindex: '0' }, yil, baslik, metin);
  const geri = a.dugme('Geri', 'st-album-geri', () => a.geri());
  const ekran = el('section', 'st-ekran st-album', { 'aria-label': 'Anı defteri' },
    el('div', 'st-album-defter', {}, el('div', 'st-album-ust', {}, el('h2', '', {}, 'Dedemin zarfları'), sayac, geri), izgara, mektup));
  ekran.hidden = true;
  let veri: AlbumVeri = { anilar: [], bulunan: new Set() }, secili = 0, yerler: HTMLButtonElement[] = [];

  const sec = (i: number) => {
    secili = i; const z = veri.anilar[i]; if (!z) return; const var_ = veri.bulunan.has(z.id);
    yerler.forEach((b, j) => { b.setAttribute('aria-selected', String(i === j)); b.tabIndex = i === j ? 0 : -1; });
    mektup.classList.toggle('bos', !var_); mektup.scrollTop = 0;
    yil.textContent = var_ ? z.yil : `${i + 1}. zarf hâlâ karda`;
    baslik.textContent = var_ ? z.baslik : 'İpucu'; metin.textContent = var_ ? z.metin : z.ipucu;
  };
  const git = (i: number) => { sec(i); yerler[i].focus(); };
  ekran.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); a.geri(); return; }
    const i = yerler.indexOf(e.target as HTMLButtonElement); if (i < 0) return;
    // Sütun sayısı ekrana göre değişir: yerleşimden okunur
    const sutun = yerler.filter((b) => b.offsetTop === yerler[0].offsetTop).length;
    const adim = ({ ArrowLeft: -1, ArrowRight: 1, ArrowUp: -sutun, ArrowDown: sutun } as Record<string, number>)[e.key]; if (!adim) return;
    e.preventDefault(); e.stopPropagation(); const j = i + adim; if (j >= 0 && j < yerler.length) git(j);
  });

  return {
    ekran,
    ac(v) {
      veri = v; const n = v.anilar.filter((z) => v.bulunan.has(z.id)).length;
      sayac.textContent = n === v.anilar.length ? 'Defter tamam' : `${n} / ${v.anilar.length} bulundu`;
      yerler = v.anilar.map((z, i) => {
        const var_ = v.bulunan.has(z.id);
        const b = el('button', var_ ? 'st-album-yer dolu' : 'st-album-yer', { type: 'button', role: 'option', 'aria-label': var_ ? `${z.yil}, ${z.baslik}` : `${i + 1}. zarf, bulunmadı` },
          el('span', 'st-album-resim', {}, el('span', var_ ? 'st-album-zarf' : 'st-album-soru', {}, var_ ? '' : '?')),
          el('span', 'st-album-etiket', {}, var_ ? z.yil : `${i + 1}`));
        b.addEventListener('click', () => sec(i)); b.addEventListener('focus', () => sec(i));
        return b;
      });
      izgara.replaceChildren(...yerler); ekran.hidden = false; sec(Math.max(0, v.anilar.findIndex((z) => v.bulunan.has(z.id))));
    },
    kapat() { ekran.hidden = true; },
    odak: () => yerler[secili] ?? geri,
  };
}
