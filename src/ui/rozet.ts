import './rozet.css';
import type { EkEkran, KariyerSatiri, Rozet } from '../contracts/ek';
import { rozetCiz } from './rozet-simge';
import { el, type Dugme } from './ortak';

const GIZLI_AD = 'Gizli rozet', GIZLI_TANIM = 'Ne olduğu kazanınca belli olur.';
const adi = (r: Rozet) => !r.alindi && r.gizli ? GIZLI_AD : r.ad;
const yuzde = (r: Rozet) => Math.min(99, Math.floor(Math.max(0, r.ilerleme) * 100));
const durumu = (r: Rozet) => r.alindi ? 'Yakanda' : r.gizli ? 'Saklı' : yuzde(r) ? `%${yuzde(r)} tamam` : 'Sırada';

/** Rozet panosu ve kariyer karnesi. */
export function rozetKur(a: { dugme: Dugme; geri(): void }): EkEkran<{ rozetler: Rozet[]; kariyer: KariyerSatiri[] }> {
  const sayi = el('p', 'st-rozet-sayi'), pano = el('div', 'st-rozet-pano', { role: 'group', 'aria-label': 'Rozetler' }), ayrinti = el('div', 'st-rozet-ayrinti', { 'aria-live': 'polite' });
  const karne = el('dl', 'st-rozet-karne'), not = el('p', 'st-rozet-not'), muhur = el('div', 'st-rozet-muhur'), sayfa = el('div', 'st-rozet-sayfa', {}, el('article', 'st-rozet-defter', {}, el('header', '', {}, el('div', '', {}, el('h3', '', {}, 'Kızakçı karnesi'), not), muhur), karne)), vitrin = el('div', 'st-rozet-vitrin', {}, pano, ayrinti);
  const geri = a.dugme('Tamam', 'st-ana st-rozet-geri', () => a.geri());
  const sekme = (ad: string, kariyer: boolean) => a.dugme(ad, 'st-rozet-sekme', () => goster(kariyer), { role: 'tab' });
  const sRozet = sekme('Rozetler', false), sKariyer = sekme('Kariyer', true);
  const ekran = el('section', 'st-ekran st-panel st-rozet', { 'aria-label': 'Rozetler ve kariyer' },
    el('header', 'st-rozet-bas', {}, el('div', 'st-rozet-sekmeler', { role: 'tablist' }, sRozet, sKariyer), sayi, geri), vitrin, sayfa);
  let secili: HTMLElement | null = null;

  function goster(kariyer: boolean) {
    vitrin.hidden = kariyer; sayfa.hidden = !kariyer;
    sRozet.setAttribute('aria-selected', String(!kariyer)); sKariyer.setAttribute('aria-selected', String(kariyer));
  }
  function sec(r: Rozet, b: HTMLElement) {
    if (secili === b) return;
    secili?.removeAttribute('aria-current'); secili = b; b.setAttribute('aria-current', 'true');
    const gizli = !r.alindi && r.gizli, cubuk = el('i', 'st-rozet-cubuk', {}, el('i'));
    (cubuk.firstChild as HTMLElement).style.width = `${yuzde(r)}%`;
    ayrinti.replaceChildren(rozetCiz(r, false), el('div', '', {}, el('h3', '', {}, adi(r)), el('p', '', {}, gizli ? GIZLI_TANIM : r.tanim),
      el('p', r.alindi ? 'st-rozet-durum alindi' : 'st-rozet-durum', {}, durumu(r)), ...(r.alindi || gizli ? [] : [cubuk])));
  }

  // Ana arayüz ok ve Escape'i yakaladıysa defaultPrevented olur; burada yalnız kalanlar işlenir
  ekran.addEventListener('keydown', (e) => {
    if (e.defaultPrevented) return;
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); a.geri(); return; }
    const l = [...ekran.querySelectorAll<HTMLElement>('button')].filter((x) => x.offsetParent), h = document.activeElement as HTMLElement, i = l.indexOf(h);
    if (e.key === 'Tab') { if (e.shiftKey ? i <= 0 : i === l.length - 1) { e.preventDefault(); l[e.shiftKey ? l.length - 1 : 0].focus(); } return; }
    const yatay = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0, dikey = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0;
    if (!yatay && !dikey) return;
    e.preventDefault();
    // Karne yalnız okunur; dikey oklar onu kaydırır
    if (dikey && !sayfa.hidden) { sayfa.scrollBy(0, dikey * 80); return; }
    let j = i + yatay + dikey;
    if (dikey && h.parentElement === pano) {
      const c = [...pano.children] as HTMLElement[], k = c.indexOf(h), sutun = c.filter((x) => x.offsetTop === c[0].offsetTop).length, n = k + dikey * sutun;
      j = n < 0 ? l.indexOf(sRozet) : l.indexOf(c[Math.min(n, c.length - 1)]);
    }
    l[Math.min(l.length - 1, Math.max(0, j))]?.focus();
  });

  return {
    ekran,
    ac({ rozetler, kariyer }) {
      secili = null; ayrinti.replaceChildren();
      sayi.textContent = `${rozetler.filter((r) => r.alindi).length} / ${rozetler.length} rozet`;
      const dugmeler = rozetler.map((r) => {
        const b = a.dugme('', r.alindi ? 'st-rozet-hucre alindi' : 'st-rozet-hucre', () => sec(r, b), { 'aria-label': `${adi(r)}, ${durumu(r)}` });
        b.append(rozetCiz(r), el('span', '', {}, adi(r)));
        b.addEventListener('focus', () => sec(r, b)); b.addEventListener('pointerenter', () => sec(r, b));
        return b;
      });
      pano.replaceChildren(...dugmeler);
      karne.replaceChildren(...kariyer.map((k) => el('div', '', {}, el('dt', '', {}, k.ad), el('dd', '', {}, k.deger))));
      const alinan = rozetler.filter((r) => r.alindi);
      not.textContent = alinan.length ? `Yakanda ${alinan.length} rozet var.` : 'İlk rozet ilk inişte.';
      muhur.replaceChildren(rozetCiz({ id: 'teleferik', ad: '', tanim: '', ilerleme: 1, alindi: true, gizli: false }));
      goster(false); pano.scrollTop = 0; sayfa.scrollTop = 0;
      const ilk = Math.max(0, rozetler.findIndex((r) => r.alindi));
      if (dugmeler[ilk]) sec(rozetler[ilk], dugmeler[ilk]);
    },
    kapat() {},
    odak: () => secili ?? geri,
  };
}

/** Sonuç ekranında sağdan kayıp gelen "yeni rozet" kutusu. */
export function rozetDuyur(r: Rozet): HTMLElement {
  return el('div', 'st-rozet-duyur', { role: 'status' }, rozetCiz({ ...r, alindi: true }),
    el('div', '', {}, el('small', '', {}, 'Yeni rozet'), el('b', '', {}, r.ad), el('span', '', {}, r.tanim)));
}
