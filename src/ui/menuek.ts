import './menuek.css';
import type { MenuEk } from '../contracts/ilerleme';
import { MADALYA_ADI } from '../oyun/madalya';
import { M } from './dil';
import { MODLAR, rekorOku, type Mod } from './kayit';
import { el, kabinCiz, sayiYaz, sureYaz, sv, type Dugme } from './ortak';

export interface MenuEkAraci {
  dugme: Dugme; gunluk(): void; atolye(): void; meydan(): void;
  /** Atölyede şu an alınabilecek bir şey var mı */
  alinir?(): boolean;
  /** Verilmeyen ekranın düğmesi görünmez */
  lig?(): void; rozet?(): void; album?(): void;
  /** Günde bir görev ücretsiz değişir */
  degistir?(i: number): void; degisebilir?(): boolean;
}
/** Menünün ilerleme bölümü: seviye, jeton, üç görev, günün inişi, atölye ve gelen meydan okuma. */
export function menuEkKur(a: MenuEkAraci) {
  const T = M.menu;
  // Seviye: XP bir kablo, kabin o kabloda ilerler
  const seviye = el('b'), jeton = el('span', 'st-rakam'), dolu = el('i'), kabin = sv('svg', { viewBox: '-8 0 16 19', 'aria-hidden': 'true' }, kabinCiz());
  const xp = el('div', 'st-me-xp', { role: 'progressbar', 'aria-label': T.xp, 'aria-valuemin': '0' }, dolu); xp.append(kabin);
  const profil = el('div', 'st-me-profil', {}, el('p', '', {}, seviye, el('span', 'st-me-jeton', {}, el('i', '', { 'aria-hidden': 'true' }), jeton)), xp);
  const gorev = el('ul', 'st-me-gorev', { 'aria-label': T.gorevler });

  const gAd = el('b'), gTanim = el('span', 'st-me-tanim'), gSeri = el('span'), gOdul = el('span', 'st-me-odul');
  const kart = a.dugme('', 'st-me-gunluk', () => a.gunluk());
  kart.append(el('span', 'st-me-ust', {}, el('span', '', {}, T.gunluk), gSeri), gAd, gTanim, gOdul);
  const kok = el('div', 'st-menuek', {}, profil, gorev, kart);

  const mYazi = el('p'), mKabul = a.dugme(T.kabul, 'st-me-kabul', () => a.meydan());
  const bant = el('div', 'st-me-bant', { role: 'status' }, mYazi, mKabul);

  const kucuk = (ad: string, f?: () => void) => (f ? a.dugme(ad, 'st-yan st-me-kucuk', f) : null);
  const atolye = a.dugme(T.atolye, 'st-yan st-me-kucuk', () => a.atolye());
  const alt = el('div', 'st-me-alt', {}, ...[atolye, kucuk(T.lig, a.lig && (() => a.lig!())), kucuk(T.rozet, a.rozet && (() => a.rozet!())), kucuk(T.album, a.album && (() => a.album!()))].filter((x) => x !== null));

  return {
    kok, alt, bant, atolyeDugme: atolye,
    /** Ok tuşuyla gezilen sıra */
    dugmeler: () => [...alt.querySelectorAll<HTMLButtonElement>('button'), kart, ...gorev.querySelectorAll<HTMLButtonElement>('button'), mKabul],
    /** true: en az bir iniş bitmiş, menünün tamamı açık */
    guncelle(v: MenuEk, mod: Mod): boolean {
      // İlk kez giren yalnız Kay'ı görür; gerisi ilk bitirişle açılır
      const acik = MODLAR.some((m) => rekorOku(m));
      kok.hidden = alt.hidden = !acik;
      const m = v.meydan; bant.hidden = !m;
      if (m) mYazi.replaceChildren(el('b', '', {}, m.ad ? `${m.ad} ${T.meydanAd}` : T.meydanAdsiz), el('span', 'st-rakam', {}, `${M.bolum[m.mod].ad}, ${sureYaz(m.sure)}`));
      if (!acik) return false;
      const s = v.seviye, oran = Math.min(1, Math.max(0, (s.xp - s.alt) / Math.max(1, s.ust - s.alt)));
      seviye.textContent = `${T.seviye} ${s.no}: ${s.ad}`; jeton.textContent = `${sayiYaz(v.jeton)} ${T.jeton}`;
      xp.style.setProperty('--oran', String(oran)); xp.setAttribute('aria-valuemax', String(s.ust - s.alt)); xp.setAttribute('aria-valuenow', String(s.xp - s.alt)); xp.title = `${sayiYaz(s.ust - s.xp)} ${T.xpKaldi}`;
      gorev.replaceChildren(...v.gorev.map((g, i) => {
        const li = el('li', '', {}, el('span', '', {}, g.metin), el('span', 'st-rakam', {}, `${sayiYaz(g.ilerleme)}/${sayiYaz(g.hedef)}`));
        li.style.setProperty('--oran', String(Math.min(1, g.ilerleme / Math.max(1, g.hedef))));
        if (a.degistir && a.degisebilir?.()) li.append(a.dugme('Değiştir', 'st-me-degis', () => a.degistir!(i), { 'aria-label': `Görevi değiştir: ${g.metin}` }));
        return li;
      }));
      const G = v.gunluk;
      gAd.textContent = G.ad; gTanim.textContent = G.tanim; gSeri.textContent = G.seri ? `${T.seri} ${G.seri} ${T.gun}` : '';
      gOdul.textContent = G.bugun ? (G.enIyi ? `${T.indin} ${T.enIyin} ${sureYaz(G.enIyi)}` : T.indin) : `+${G.odul} ${T.jeton}`;
      kart.classList.toggle('bitti', G.bugun);
      const al = !!a.alinir?.(); atolye.classList.toggle('yeni', al); atolye.setAttribute('aria-label', al ? `${T.atolye}, ${T.alinir}` : T.atolye);
      return true;
    },
    /** Haritadaki bölüm adının yanındaki madalya */
    madalya(b: HTMLElement, ad: string, v: MenuEk, mod: Mod, acik: boolean) {
      const n = v.madalya[mod];
      if (!acik) { delete b.dataset.madalya; b.removeAttribute('aria-label'); return; }
      b.dataset.madalya = String(n); b.setAttribute('aria-label', `${ad}, ${n ? `${MADALYA_ADI[n]} ${T.madalya}` : T.madalyaYok}`);
    },
  };
}
