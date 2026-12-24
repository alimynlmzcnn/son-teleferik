import './lig.css';
import type { EkEkran, LigDurum, Rakip, Sinav } from '../contracts/ek';
import type { YarisModu } from '../contracts/ilerleme';
import type { BolumId } from '../contracts/types';
import { el, sv, sureYaz, ondalik, type Dugme } from './ortak';

export interface LigAraci { dugme: Dugme; geri(): void; sinavBasla(id: string): void }
/** enIyi: oyuncunun o bölümdeki süresi; verilmezse fark yerine rakibin süresi yazılır */
export interface LigGorunum { lig: (LigDurum & { enIyi?: number | null })[]; sinavlar: Sinav[] }

const BOLUM: Record<YarisModu, string> = { zirve: 'Zirve', orman: 'Orman', koy: 'Köy Yolu', sehir: 'Şehir', tam: 'Tam İniş' };

/** Yönelme eki: "Fırıncı Nuri'ye", "Muhtar'a", "Ece'nin kuzenine" */
export function yonelme(ad: string): string {
  const soz = ad.slice(ad.lastIndexOf(' ') + 1), k = soz.toLocaleLowerCase('tr'), unlu = k.match(/[aeıioöuü]/g)?.pop() ?? 'e';
  const ek = /[eiöü]/.test(unlu) || /(kemal|celal)$/.test(k) ? 'e' : 'a', acik = /[aeıioöuü]$/.test(k);
  const ozel = soz[0] !== k[0];
  return ozel ? `${ad}'${acik ? 'y' : ''}${ek}` : `${ad}${acik ? 'n' : ''}${ek}`;
}

/** Tek sözlük unvan adın önüne gelir ("Postacı Sevim"); "Komşu teyze" gibileri gelmez */
const tamAd = (r: Rakip) => (r.unvan.includes(' ') ? r.ad : `${r.unvan} ${r.ad}`);

/** Elle çekilmiş tebeşir çizgisi: aynı tohum hep aynı eğriyi verir */
function cizik(sinif: string, tohum: number, kutu = false): SVGElement {
  const t = (i: number) => (((Math.sin((tohum + 1) * 12.9898 + i * 78.233) * 43758.5453) % 1) * 0.5);
  // Kutu çizgisi kenara yakın kalır; uzun kartlarda yazının üstünden geçmesin
  const d = kutu
    ? `M${1.5 + t(0)} ${1 + t(1)}Q50 ${0.6 + t(2)} ${98.6 + t(3)} ${0.9 + t(4)}Q${99.4 + t(5)} 10 ${98.8 + t(6)} ${19 + t(7)}Q50 ${19.6 + t(8)} ${1 + t(9)} ${19.1 + t(10)}Q${0.6 + t(11)} 10 ${1.3 + t(12)} ${0.6 + t(13)}`
    : `M1 ${10 + t(0) * 4}Q28 ${8 + t(1) * 7} 52 ${10 + t(2) * 4}T99 ${9 + t(3) * 6}`;
  return sv('svg', { class: sinif, viewBox: '0 0 100 20', preserveAspectRatio: 'none', 'aria-hidden': 'true' }, sv('path', { d }));
}

export function ligKur(a: LigAraci): EkEkran<LigGorunum> {
  let v: LigGorunum = { lig: [], sinavlar: [] }, sayfa: 'lig' | 'sinav' = 'lig', mod: BolumId = 'zirve';
  const sekme = (ad: string, sinif: string, sec: () => void) => a.dugme(ad, sinif, () => { sec(); ciz(); }, { role: 'tab' });
  const sLig = sekme('Kasaba Ligi', 'st-lig-sayfa', () => { sayfa = 'lig'; }), sSinav = sekme('Usta Sınavları', 'st-lig-sayfa', () => { sayfa = 'sinav'; });
  const bolumler = el('div', 'st-lig-bolumler', { role: 'tablist', 'aria-label': 'Bölüm' });
  const bSekme = new Map((['zirve', 'orman', 'koy', 'sehir'] as const).map((b) => [b, sekme(BOLUM[b], 'st-lig-bolum', () => { mod = b; })]));
  bolumler.append(...bSekme.values());
  const govde = el('div', 'st-lig-govde');
  const geri = a.dugme('Geri', 'st-lig-geri', () => a.geri());
  const ekran = el('section', 'st-ekran st-panel st-lig', { 'aria-label': 'Lig ve sınavlar' },
    el('div', 'st-lig-tahta', {},
      el('header', 'st-lig-ust', {}, el('div', 'st-lig-sayfalar', { role: 'tablist' }, sLig, sSinav), geri),
      bolumler, govde),
    el('div', 'st-lig-raf', { 'aria-hidden': 'true' }, el('i'), el('i'), el('b')));

  function satir(sira: number, ad: string, unvan: string, sure: string, sinif: string, tohum: number): HTMLElement {
    const kim = el('span', 'st-lig-kim', {}, el('span', 'st-lig-ad', {}, ad), ...(unvan ? [el('small', '', {}, unvan)] : []));
    const li = el('li', `st-lig-satir ${sinif}`, {},
      el('span', 'st-lig-no', {}, `${sira}.`),
      kim,
      el('span', 'st-lig-nokta'), el('span', 'st-lig-sure', {}, sure));
    if (sinif.includes('gecildi')) kim.firstElementChild!.append(cizik('st-lig-ustciz', tohum));
    if (sinif.includes('sen')) li.append(cizik('st-lig-cerceve', tohum, true));
    return li;
  }

  function ligCiz(d: LigDurum & { enIyi?: number | null }) {
    const hizli = [...d.rakipler].reverse(), sen = Math.min(Math.max(d.sira, 1), hizli.length + 1) - 1;
    const kosmadi = d.enIyi === null || (d.enIyi === undefined && d.sira > d.rakipler.length);
    const liste = el('ol', 'st-lig-liste');
    const hepsi: (Rakip | null)[] = [...hizli.slice(0, sen), null, ...hizli.slice(sen)];
    hepsi.forEach((r, i) => liste.append(r
      ? satir(i + 1, r.ad, r.unvan, sureYaz(r.sure), `${r.gecildi ? 'gecildi' : ''}${r === d.siradaki || r.ad === d.siradaki?.ad ? ' hedef' : ''}`, i)
      : satir(i + 1, 'Sen', '', d.enIyi != null ? sureYaz(d.enIyi) : kosmadi ? 'koşmadın' : '', 'sen', i)));

    const n = d.siradaki, yan = el('aside', 'st-lig-yan');
    if (!n) yan.append(el('p', 'st-lig-buyuk', {}, 'Tahtanın başındasın'), el('p', '', {}, 'Kasabada senden hızlısı yok. Kendi hayaletin kaldı.'));
    else if (d.enIyi != null) {
      // Aşağı yuvarlanmış süreler yüzünden "0,0 sn" görünmesin
      const fark = Math.max(0.1, Math.ceil((d.enIyi - n.sure) * 10 - 1e-6) / 10);
      yan.append(el('p', 'st-lig-ust-soz', {}, 'Sıradaki'), el('p', 'st-lig-buyuk', {}, yonelme(tamAd(n))), el('p', 'st-lig-fark', {}, `${ondalik(fark)} sn`), cizik('st-lig-alt', 7));
    } else yan.append(el('p', 'st-lig-ust-soz', {}, kosmadi ? 'İlk hedefin' : 'Sıradaki'), el('p', 'st-lig-buyuk', {}, tamAd(n)), el('p', 'st-lig-fark', {}, sureYaz(n.sure)), cizik('st-lig-alt', 7));
    // En son geçilen: geçilenlerin en hızlısı
    const son = hizli.find((r) => r.gecildi);
    if (son) yan.append(el('figure', 'st-lig-soz', {}, el('blockquote', '', {}, `“${son.soz}”`), el('figcaption', '', {}, `${tamAd(son)}, geçtiğin son kişi`)));
    govde.append(liste, yan);
  }

  function sinavCiz() {
    const gecen = v.sinavlar.filter((s) => s.gecildi).length;
    const liste = el('ul', 'st-lig-sinavlar');
    v.sinavlar.forEach((s, i) => {
      const ic = [
        el('span', 'st-lig-s-ad', {}, s.ad),
        el('span', 'st-lig-s-yer', {}, BOLUM[s.mod]),
        el('span', 'st-lig-s-tanim', {}, s.acik ? s.tanim : 'Sırası ve seviyesi gelince açılır.'),
        el('span', 'st-lig-s-hedef', {}, s.acik ? s.hedef : ''),
        el('span', 'st-lig-s-durum', {}, s.gecildi ? 'Geçildi' : s.acik ? `${s.odul} jeton` : 'Kilitli'),
      ];
      const sinif = `st-lig-sinav${s.gecildi ? ' gecildi' : ''}${s.acik ? '' : ' kilitli'}`;
      let kutu: HTMLElement;
      if (s.acik) { kutu = a.dugme('', sinif, () => a.sinavBasla(s.id), { 'data-id': s.id }); kutu.replaceChildren(...ic); } else kutu = el('div', sinif, {}, ...ic);
      kutu.append(cizik('st-lig-cerceve', i + 3, true));
      liste.append(el('li', '', {}, kutu));
    });
    govde.append(el('p', 'st-lig-sayac', {}, v.sinavlar.length ? `${v.sinavlar.length} sınavın ${gecen} tanesi tamam` : 'Tahtada henüz sınav yok.'), liste);
  }

  function ciz() {
    sLig.setAttribute('aria-selected', String(sayfa === 'lig')); sSinav.setAttribute('aria-selected', String(sayfa === 'sinav'));
    for (const [b, x] of bSekme) x.setAttribute('aria-selected', String(b === mod));
    bolumler.hidden = sayfa !== 'lig';
    govde.replaceChildren(); govde.dataset.sayfa = sayfa; govde.scrollTop = 0;
    if (sayfa === 'sinav') return sinavCiz();
    const d = v.lig.find((x) => x.mod === mod);
    if (d) ligCiz(d); else govde.append(el('p', 'st-lig-sayac', {}, 'Bu bölümün tahtası henüz boş.'));
  }

  // Arayüzün genel tuş gezintisi bağlıysa olayı önce o işler (defaultPrevented); tek başınayken burası çalışır
  ekran.addEventListener('keydown', (e) => {
    if (e.defaultPrevented) return;
    if (e.key === 'Escape') { e.preventDefault(); a.geri(); return; }
    const yon = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
    if (!yon) return;
    const l = [...ekran.querySelectorAll<HTMLElement>('button')].filter((x) => x.offsetParent), i = l.indexOf(document.activeElement as HTMLElement);
    l[(i + yon + l.length) % l.length]?.focus(); e.preventDefault();
  });

  return {
    ekran,
    ac(yeni) { v = yeni; ciz(); },
    kapat() {},
    odak: () => (sayfa === 'lig' ? bSekme.get(mod)! : sSinav),
  };
}
