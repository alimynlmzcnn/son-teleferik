import './foto.css';
import type { EkEkran } from '../contracts/ek';
import { EGIM, GORUS, type FotoDenetim } from '../oyun/foto';
import { el, type Dugme } from './ortak';

export interface FotoAraci {
  dugme: Dugme;
  /** Duraklat ekranına döner; kamerayı kapatmak çağıranın işi */
  geri(): void;
  /** O anki karenin PNG'si (oyun/foto.ts fotoCek) */
  cek(): Promise<Blob>;
}

const dosyaAdi = () => { const t = new Date(), i = (n: number) => String(n).padStart(2, '0'); return `son-teleferik-${t.getFullYear()}${i(t.getMonth() + 1)}${i(t.getDate())}-${i(t.getHours())}${i(t.getMinutes())}${i(t.getSeconds())}.png`; };

/**
 * Yakalama evresinde ve modül yüklenirken bağlanır: arayüzün tuş dinleyicisinden önce gelir,
 * açıkken R, Escape ve oklar duraklat ekranına gitmez.
 */
let tusIsle: ((e: KeyboardEvent) => void) | null = null;
if (typeof addEventListener === 'function') addEventListener('keydown', (e) => tusIsle?.(e), true);

/** Sade alt çubuk, ızgara, çekim perdesi ve küçük önizleme. */
export function fotoKur(a: FotoAraci): EkEkran<FotoDenetim> {
  let k: FotoDenetim | null = null, url = '', dosya: File | null = null, mesgul = false;
  const izgara = el('div', 'st-foto-izgara', { 'aria-hidden': 'true' }), perde = el('div', 'st-foto-perde', { 'aria-hidden': 'true' }); izgara.hidden = true;
  const ipucu = el('p', 'st-foto-ipucu');
  const durum = el('p', 'st-foto-durum', { role: 'status' });

  const resim = el('img', '', { alt: 'Çektiğin fotoğraf' });
  const indir = () => { const l = el('a', '', { href: url, download: dosya!.name }); l.click(); };
  const paylas = a.dugme('Paylaş', 'st-yan', () => { if (dosya) navigator.share({ files: [dosya], title: 'Son Teleferik' }).catch((e: Error) => { if (e.name !== 'AbortError') durum.textContent = 'Paylaşılamadı. İndir düğmesini kullan.'; }); });
  const onizleme = el('div', 'st-foto-onizleme', {}, resim, el('div', '', {}, a.dugme('İndir', 'st-yan', indir), paylas)); onizleme.hidden = true;

  const surgu = (ad: string, alt: number, ust: number, f: (v: number) => void) => {
    const g = el('input', '', { type: 'range', min: String(alt), max: String(ust), step: '1' });
    g.addEventListener('input', () => f(+g.value));
    return { g, kok: el('label', 'st-foto-surgu', {}, el('span', '', {}, ad), g) };
  };
  const gorus = surgu('Görüş açısı', GORUS.alt, GORUS.ust, (v) => { if (k) k.gorus = v; });
  const egim = surgu('Eğim', -EGIM, EGIM, (v) => { if (k) k.egim = v; });
  const bIzgara = a.dugme('Izgara', 'st-foto-ac', () => { izgara.hidden = !izgara.hidden; bIzgara.setAttribute('aria-pressed', String(!izgara.hidden)); }, { 'aria-pressed': 'false' });

  async function cek() {
    if (mesgul) return; mesgul = true; durum.textContent = '';
    try {
      const b = await a.cek();
      if (!k) return;
      dosya = new File([b], dosyaAdi(), { type: 'image/png' });
      if (url) URL.revokeObjectURL(url);
      url = URL.createObjectURL(dosya); resim.src = url; onizleme.hidden = false;
      paylas.hidden = !navigator.canShare?.({ files: [dosya] });
      perde.classList.remove('yanik'); void perde.offsetWidth; perde.classList.add('yanik');
      indir(); durum.textContent = 'Fotoğraf indirildi.';
    } catch { durum.textContent = 'Fotoğraf çekilemedi. Bir daha dene.'; } finally { mesgul = false; }
  }
  const bCek = a.dugme('Çek', 'st-ana', () => { void cek(); });
  const cubuk = el('div', 'st-foto-cubuk', {}, a.dugme('Geri', 'st-yan', () => a.geri()), bIzgara, gorus.kok, egim.kok, bCek);

  const alan = el('div', 'st-foto-alan');
  const ekran = el('section', 'st-ekran st-foto', { 'aria-label': 'Fotoğraf modu' }, alan, izgara, ipucu, durum, onizleme, cubuk, perde);
  ekran.hidden = true;

  // Sürükle: çevir. İki parmak: yaklaş.
  const parmak = new Map<number, { x: number; y: number }>();
  const aralik = () => { const [p, q] = [...parmak.values()]; return Math.hypot(p.x - q.x, p.y - q.y); };
  alan.addEventListener('pointerdown', (e) => { alan.setPointerCapture(e.pointerId); parmak.set(e.pointerId, { x: e.clientX, y: e.clientY }); ipucu.classList.add('gitti'); e.preventDefault(); });
  alan.addEventListener('pointermove', (e) => {
    const p = parmak.get(e.pointerId); if (!p || !k) return;
    const dx = e.clientX - p.x, dy = e.clientY - p.y, once = parmak.size === 2 ? aralik() : 0;
    p.x = e.clientX; p.y = e.clientY;
    if (parmak.size === 1) k.cevir(-dx * 0.006, dy * 0.005);
    else if (parmak.size === 2) { const simdi = aralik(); if (once > 0 && simdi > 0) k.yaklas(once / simdi); }
  });
  const birak = (e: PointerEvent) => parmak.delete(e.pointerId);
  alan.addEventListener('pointerup', birak); alan.addEventListener('pointercancel', birak);
  ekran.addEventListener('wheel', (e) => { e.preventDefault(); k?.yaklas(Math.exp(e.deltaY * (e.ctrlKey ? 0.01 : 0.0012))); }, { passive: false });

  // Tab, Enter ve boşluğun tarayıcıdaki davranışı korunur
  const tus = (e: KeyboardEvent) => {
    if (!k || e.ctrlKey || e.metaKey || e.altKey) return;
    e.stopImmediatePropagation();
    if (e.key === 'Escape') { e.preventDefault(); a.geri(); return; }
    if (e.key === 'Tab') {
      const l = [...ekran.querySelectorAll<HTMLElement>('button,input')].filter((x) => x.offsetParent), i = l.indexOf(document.activeElement as HTMLElement);
      e.preventDefault(); l[(i + (e.shiftKey ? -1 : 1) + l.length) % l.length]?.focus(); return;
    }
    const surguda = document.activeElement instanceof HTMLInputElement && ekran.contains(document.activeElement);
    if (surguda && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) return;
    if (e.key === 'ArrowLeft') k.cevir(-0.1, 0); else if (e.key === 'ArrowRight') k.cevir(0.1, 0);
    else if (e.key === 'ArrowUp') k.cevir(0, 0.07); else if (e.key === 'ArrowDown') k.cevir(0, -0.07);
    else if (e.key === '+' || e.key === '=') k.yaklas(0.9); else if (e.key === '-') k.yaklas(1.1);
    else return;
    e.preventDefault(); ipucu.classList.add('gitti');
  };

  return {
    ekran,
    ac(v) {
      k = v; tusIsle = tus; mesgul = false; parmak.clear(); ekran.hidden = false; onizleme.hidden = true; durum.textContent = ''; ipucu.classList.remove('gitti');
      ipucu.textContent = matchMedia('(pointer: coarse)').matches ? 'Sürükle: çevir. İki parmak: yaklaş.' : 'Sürükle ya da ok tuşları: çevir. Tekerlek: yaklaş.';
      gorus.g.value = String(Math.round(v.gorus)); egim.g.value = String(Math.round(v.egim)); bCek.focus({ preventScroll: true });
    },
    kapat() { k = null; tusIsle = null; ekran.hidden = true; if (url) URL.revokeObjectURL(url); url = ''; dosya = null; resim.removeAttribute('src'); },
    odak: () => bCek,
  };
}
