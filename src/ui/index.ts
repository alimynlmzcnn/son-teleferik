import { albumKur } from './album';
import { fotoKur } from './foto';
import { ligKur, type LigGorunum } from './lig';
import { rozetDuyur, rozetKur } from './rozet';
import type { Ani, KariyerSatiri, Rozet } from '../contracts/ek';
import type { FotoDenetim } from '../oyun/foto';
import './stil.css';
import { M } from './dil';
import { ayarlariOku, ayarlariYaz, KALITELER, MODLAR, rekorOku, varsayilanTuslar, type Ayarlar, type Eylem, type KaliteSecimi, type Mod } from './kayit';
import { bolumAraligi, hatNokta, hatYolu, YolCizgisi } from './cizgi';
import type { GirdiYoneticisi } from './girdi';
import type { EsyaTuru, MenuEk, PuanOlay, Secim, SonucEk } from '../contracts/ilerleme';
import type { KizakDurum, Olay } from '../contracts/types';
import type { Atolye } from '../oyun/atolye';
import { atolyeEkranKur } from './atolye';
import { ESYALAR } from '../oyun/atolye';
import { hudKur, type HudVeri } from './hud';
import { ipucuKur } from './ipucu';
import { menuEkKur } from './menuek';
import { el, kabinCiz, ondalik, sayiYaz, sureYaz, sv, tusAdi, type Cocuk, type OdulSesi } from './ortak';
import { sonucKur } from './sonuc';

export type { Ayarlar, Mod } from './kayit';
export { farkYaz, sureYaz, tusAdi } from './ortak';
export type Ekran = 'yukleme' | 'menu' | 'surus' | 'duraklat' | 'sonuc' | 'ayar' | 'webgpuYok' | 'acilis' | 'son' | 'atolye' | 'lig' | 'rozet' | 'album' | 'foto';
export type Kisi = 'ece' | 'deniz' | 'kemal';
export interface ArayuzGeri {
  basla(mod: Mod): void;
  /** Duraklatmadan dön, kazadan sonra sür, ara sahneyi atla. */
  devam(): void;
  yeniden(): void; menu(): void;
  ayarDegisti(a: Ayarlar): void;
  bolumOnizle(mod: Mod): void;
  /** 'sec' | 'tikla' | 'mesaj': SesSistemi.arayuz adlarıyla aynı */
  sesTik(ad: 'sec' | 'tikla' | 'mesaj'): void;
  /** Dokunmatik duraklat düğmesi. */
  duraklat?(): void;
  gunluk(): void;
  /** Bağlantıyla gelen meydan okumayı başlatır */
  meydan(): void;
  meydanBaglantisi(): string | null;
  menuEk(): MenuEk;
  atolye: Atolye; seviye(): number;
  /** Verilirse menüde düğmesi belirir */
  lig?(): void; rozet?(): void; album?(): void;
  gorevDegistir(i: number): void; gorevDegisebilir(): boolean;
  sinavBasla(id: string): void;
  /** Son inişi yayın gibi gösterir */
  izle(): void;
  fotoAc(): void; fotoKapat(): void; fotoCek(): Promise<Blob>;
  /** Önizleme: açılınca ve kapanınca, tür değişince, eşya denenince */
  atolyeAcik(acik: boolean): void; atolyeBak(t: EsyaTuru): void; esyaDene(s: Secim): void;
  odul: OdulSesi;
}
export interface SuruVeri {
  hiz: number; // km/s
  basladi: boolean; sure: number; puan: number; carpan: number;
  fark: number; // sn, >0 oyuncu önde
  s: number;
  kabinYon: { x: number; y: number } | null; // kadraj dışı kabin; -1..1, +y yukarı
  kabinS: number;
  ek: HudVeri; d: KizakDurum;
  /** Bu karenin simülasyon olayları; ipuçları bunlarla tetiklenir */
  olaylar?: readonly Olay[];
}
export interface SonucVeri { mod: Mod; sure: number; fark: number; puan: number; rekor: boolean; kaza: number; kazandi: boolean; ek: SonucEk | null; /** Sınav sonucu gibi tek satırlık haber */ haber?: string }
export interface Arayuz {
  readonly ayarlar: Ayarlar;
  readonly mod: Mod;
  yukleme(oran: number, metin?: string): void;
  ekran(ad: Ekran): void;
  /** Her kare çağrılabilir; yalnız değişeni yazar. */
  suru(v: SuruVeri): void;
  mesaj(kim: Kisi, metin: string, ms?: number): void;
  /** Boş metin altyazıyı siler. */
  altyazi(kim: Kisi, metin: string): void;
  kaza(acik: boolean): void;
  sonuc(v: SonucVeri): void;
  ligAc(v: LigGorunum): void; rozetAc(v: { rozetler: Rozet[]; kariyer: KariyerSatiri[] }): void; albumAc(v: { anilar: Ani[]; bulunan: ReadonlySet<number> }): void;
  fotoAc(f: FotoDenetim): void; fotoKapat(): void;
  /** Tekrar izlenirken sonuç paneli gizlenir */
  izleniyor(acik: boolean): void;
  /** Kombo ve puan anları */
  olay(o: PuanOlay): void;
  /** Kısa bildirim */
  puanPatla(metin: string): void;
  /** Ortadaki tek satır (src/oyun/vurgu.ts). ms 0: yenisi gelene kadar durur; boş metin kaldırır */
  vurgu(metin: string, tur: 'hedef' | 'iyi' | 'kotu', ms: number): void;
  karartma(o: number): void;
  siyahBant(acik: boolean): void;
  /** true: sürüş göstergelerini gizle */
  gizle(hud: boolean): void;
  /** Girdiyi ekrana göre açıp kapatır, tuş ayarlarını iletir. */
  girdiBagla(g: GirdiYoneticisi): void;
  temizle(): void;
}

export function arayuzKur(kok: HTMLElement, g: ArayuzGeri): Arayuz {
  let ayar = ayarlariOku(), mod: Mod = 'zirve', simdi: Ekran = 'yukleme', ayarDonus: Ekran = 'menu', girdi: GirdiYoneticisi | null = null;
  let tusBekleyen: { eylem: Eylem; dugme: HTMLButtonElement } | null = null;
  const son = new AbortController(), sinyal = { signal: son.signal };
  const dugme = (metin: string, sinif: string, f: () => void, oz: Record<string, string> = {}) => {
    const b = el('button', sinif, { type: 'button', ...oz }, metin);
    b.addEventListener('click', () => { g.sesTik('tikla'); f(); }); return b;
  };
  /** Boşluk tuşu oyunun olduğundan bu düğmeler odak almaz; dokunma ve fare içindir. */
  const odaksiz = (b: HTMLButtonElement) => { b.tabIndex = -1; b.addEventListener('pointerdown', (e) => e.preventDefault()); return b; };
  const st = el('div', 'st', { lang: 'tr' });

  // Yükleme
  const yCubuk = sv('svg', { class: 'st-y-kablo', viewBox: '0 0 1000 120', 'aria-hidden': 'true' });
  const yKabin = kabinCiz();
  yCubuk.append(sv('path', { d: 'M0 20Q500 100 1000 20', class: 'kablo' }), yKabin);
  const yMetin = el('p', 'st-y-metin', { role: 'status' }, M.yukleme.hazirlik);
  const yKap = el('div', 'st-y-kap', { role: 'progressbar', 'aria-label': M.yukleme.etiket, 'aria-valuemin': '0', 'aria-valuemax': '100' }, yCubuk);
  const eYukleme = el('section', 'st-ekran st-yukleme', { 'aria-label': M.yukleme.etiket }, yKap, el('div', 'st-y-alt', {}, el('p', 'st-ad', {}, M.ad), yMetin));

  // Menü
  const noktasizI = el('span', '', {}, 'ı');
  const ad = el('h1', 'st-ad', { 'aria-label': M.ad }, el('span', '', { 'aria-hidden': 'true' }, 'Son Telefer', noktasizI, 'k'));
  const mSvg = sv('svg', { class: 'st-m-cizim', 'aria-hidden': 'true' });
  const mHat = el('div', 'st-m-hat', { role: 'radiogroup', 'aria-label': M.menu.bolumler });
  const mAd = el('h2', 'st-m-ad'), mTanim = el('p', 'st-m-tanim'), mRekor = el('p', 'st-m-rekor');
  const kayDugme = dugme(M.menu.kay, 'st-ana', () => g.basla(mod));
  const secenek = new Map<Mod, HTMLButtonElement>();
  for (const m of MODLAR) {
    const b = el('button', 'st-m-bolum', { type: 'button', role: 'radio' }, M.bolum[m].ad);
    b.addEventListener('click', () => sec(m)); b.addEventListener('dblclick', () => g.basla(m));
    secenek.set(m, b); mHat.append(b);
  }
  const menuEk = menuEkKur({ dugme, degistir: (i) => { g.gorevDegistir(i); menuEk.guncelle(g.menuEk(), mod); }, degisebilir: () => g.gorevDegisebilir(), gunluk: () => g.gunluk(), meydan: () => g.meydan(), atolye: () => atolyeAc(),
    alinir: () => { const s = g.seviye(); return ESYALAR.some((x) => g.atolye.durum(x, s) === 'alinir'); },
    lig: g.lig && (() => g.lig!()), rozet: g.rozet && (() => g.rozet!()), album: g.album && (() => g.album!()) });
  const ayarDugme = dugme(M.menu.ayarlar, 'st-yan', () => ayarAc());
  const eMenu = el('section', 'st-ekran st-menu', { 'aria-label': M.ad }, ad, mSvg, mHat,
    el('div', 'st-m-bilgi', {}, menuEk.kok, el('div', '', { 'aria-live': 'polite' }, mAd, mTanim, mRekor),
      el('div', 'st-dugmeler', {}, kayDugme, ayarDugme), menuEk.alt), menuEk.bant);

  function sec(m: Mod, bildir = true) {
    if (bildir && m === mod) return;
    mod = m;
    for (const [k, b] of secenek) { b.setAttribute('aria-checked', String(k === m)); b.tabIndex = k === m ? 0 : -1; }
    mAd.textContent = M.bolum[m].ad; mTanim.textContent = M.bolum[m].tanim;
    const r = rekorOku(m); mRekor.textContent = r ? `${M.menu.rekor} ${sureYaz(r.sure)}` : M.menu.rekorYok;
    const v = g.menuEk(), acik = menuEk.guncelle(v, m);
    for (const [k, b] of secenek) menuEk.madalya(b, M.bolum[k].ad, v, k, acik);
    eMenu.classList.toggle('tam', acik); menuCiz();
    if (bildir) { g.sesTik('sec'); g.bolumOnizle(m); }
  }
  /** Kablo adın üstünden geçer, "i"de kabini taşır ve parkurun zirvesine bağlanır. Ölçü değişince yeniden çizilir. */
  function menuCiz() {
    if (eMenu.hidden) return;
    const W = st.clientWidth, H = st.clientHeight, h = mHat.getBoundingClientRect(), k = st.getBoundingClientRect(), i = noktasizI.getBoundingClientRect();
    if (!W || !h.width) return;
    const hx = h.left - k.left, hy = h.top - k.top, fs = parseFloat(getComputedStyle(ad).fontSize), u = parseFloat(getComputedStyle(st).fontSize);
    mSvg.setAttribute('viewBox', `0 0 ${W} ${H}`); mSvg.replaceChildren();
    const yol = (d: string, sinif: string, w = 0) => { const p = sv('path', { d, class: sinif }); if (w) p.style.strokeWidth = `${w}px`; mSvg.append(p); };
    const aralik = bolumAraligi(mod), T = `translate(${hx} ${hy})`, kalin = [2.4, 3.2, 4.2, 5.4];
    const hat: SVGElement = sv('g', { transform: T }); mSvg.append(hat);
    const ekle = (d: string, sinif: string, w: number) => { const p = sv('path', { d, class: sinif }); p.style.strokeWidth = `${w}px`; hat.append(p); };
    for (const hale of [true, false]) MODLAR.slice(0, 4).forEach((m, n) => {
      const [a, b] = bolumAraligi(m), secili = a >= aralik[0] && b <= aralik[1], w = kalin[n] * (u / 16) * (secili ? 1.9 : 1);
      ekle(hatYolu(a, b, h.width, h.height), hale ? 'hale' : secili ? 'hat secili' : 'hat', hale ? w + u * 0.45 : w);
    });
    for (const [m, b] of secenek) {
      const [a, z] = bolumAraligi(m), n = hatNokta(m === 'tam' ? z : a + (z - a) * (m === 'sehir' ? 0.36 : 0.5)), x = n.x * h.width, y = n.y * h.height;
      // Etiket, kendi yüksekliğinde hattın en solundaki noktanın soluna yaslanır.
      let sol = x; for (let s = Math.max(0, a); s <= z; s += 10) { const q = hatNokta(s); if (Math.abs(q.y * h.height - y) < u * 1.5) sol = Math.min(sol, q.x * h.width); }
      b.style.right = `${h.width - sol + u * 1.5}px`; b.style.top = `${y}px`;
      if (m === mod) ekle(`M${sol - u * 1.2} ${y}H${x}`, 'bag', u * 0.12);
    }
    const bas = hatNokta(aralik[0]), sonN = hatNokta(aralik[1]);
    for (const [q, sinif] of [[sonN, 'varis'], [bas, 'cikis']] as const) hat.append(sv('circle', { cx: q.x * h.width, cy: q.y * h.height, r: u * 0.5, class: sinif }));
    // Kablo: en alçak noktası kabinin asıldığı yer
    const xc = i.left - k.left + i.width / 2, yc = i.top - k.top + (i.height - fs) / 2 + fs * -0.045;
    const zx = hx + hatNokta(0).x * h.width, zy = hy;
    const olcek = fs / 60, uc = zx > xc + 40 && zy < yc ? { x: zx, y: zy } : { x: W + 20, y: yc - fs * 0.12 };
    const kablo = `M-20 ${yc - fs * 0.14}Q${xc / 2} ${yc} ${xc} ${yc}Q${(xc + uc.x) / 2} ${yc} ${uc.x} ${uc.y}`;
    yol(kablo, 'hale', u * 0.42); yol(kablo, 'kablo', Math.max(1.5, u * 0.13));
    mSvg.append(sv('g', { transform: `translate(${xc} ${yc}) scale(${olcek})` }, kabinCiz()));
  }

  // Sürüş
  const hSure = el('p', 'st-h-sure st-rakam'), hHiz = el('span', 'st-rakam'), hPuan = el('span', 'st-rakam'), hCarpan = el('span', 'st-carpan st-rakam');
  const hFarkSayi = el('span', 'st-rakam'), hFarkSoz = el('span', 'st-fark-soz');
  const simge = (sinif: string) => sv('svg', { viewBox: '-9 -2 18 22', class: sinif, 'aria-hidden': 'true' }, kabinCiz());
  const hFark = el('p', 'st-fark', {}, simge('st-f-simge'), hFarkSayi, hFarkSoz);
  const yol = new YolCizgisi();
  const okUc = el('span', 'st-ok-uc'), hOk = el('div', 'st-ok', { 'aria-hidden': 'true' }, simge('st-f-simge'), okUc); hOk.hidden = true;
  const hPatla = el('p', 'st-patla', { 'aria-hidden': 'true' });
  const hAn = el('p', 'st-an', { role: 'status' });
  const hPuanKap = el('div', 'st-puan', {}, hPatla, hPuan, hCarpan);
  const hBalon = el('p', 'st-balon'), hMesaj = el('div', 'st-mesaj', { 'aria-live': 'polite' }, hBalon); hBalon.hidden = true;
  const kDevam = odaksiz(dugme('', 'st-ipucu', () => g.devam())), kYeniden = odaksiz(dugme('', 'st-ipucu', () => g.yeniden()));
  const hKaza = el('div', 'st-kaza', { role: 'status' }, kDevam, kYeniden); hKaza.hidden = true;
  // İlk hareketten önce: kızak itilmeden kalkmaz, oyuncu bunu ekrandan öğrenir
  const hBasla = el('div', 'st-kaza st-basla', { role: 'status' }); hBasla.hidden = true;
  const hDur = odaksiz(dugme('', 'st-dur', () => g.duraklat?.(), { 'aria-label': M.surus.duraklat }));
  const hudEk = hudKur(), ipucuK = ipucuKur();
  const hud = el('div', 'st-hud', {}, hSure, hFark, yol.c, el('p', 'st-hiz', {}, hHiz, el('span', 'st-birim', {}, M.surus.hizBirim)), hPuanKap, hOk, hudEk.kok, hAn);
  const eSurus = el('section', 'st-ekran st-surus', { 'aria-label': M.ad }, hud, hMesaj, hKaza, hBasla, ipucuK.kok, hDur);

  // Duraklat
  const eDur = el('section', 'st-ekran st-panel', { role: 'dialog', 'aria-modal': 'true', 'aria-label': M.duraklat.baslik }, el('div', 'st-p-ic', {},
    el('h2', 'st-baslik', {}, M.duraklat.baslik),
    el('div', 'st-liste', {}, dugme(M.duraklat.devam, 'st-ana', () => g.devam()), dugme(M.duraklat.yeniden, 'st-yan', () => g.yeniden()), dugme('Fotoğraf', 'st-yan', () => g.fotoAc()),
      dugme(M.duraklat.menu, 'st-yan', () => g.menu()), dugme(M.duraklat.ayarlar, 'st-yan', () => ayarAc()))));

  // Sonuç
  const sonucE = sonucKur({ dugme, odul: (ad, v) => g.odul(ad, v), basla: (m) => { sec(m, false); g.basla(m); }, yeniden: () => g.yeniden(), menu: () => g.menu(), atolye: () => { g.menu(); atolyeAc(); }, meydanBaglantisi: () => g.meydanBaglantisi() });
  const eSonuc = sonucE.ekran;

  // Atölye
  const atolyeE = atolyeEkranKur({ tik: () => g.sesTik('sec'), dugme, odul: (ad, v) => g.odul(ad, v), atolye: g.atolye, seviye: () => g.seviye(), dene: (s) => g.esyaDene(s), bak: (t) => g.atolyeBak(t), geri: () => atolyeKapat() });
  const geriMenu = () => goster('menu'), ligE = ligKur({ dugme, geri: geriMenu, sinavBasla: (id) => g.sinavBasla(id) }), rozetE = rozetKur({ dugme, geri: geriMenu }), albumE = albumKur({ dugme, geri: geriMenu }), fotoE = fotoKur({ dugme, geri: () => g.fotoKapat(), cek: () => g.fotoCek() });
  // Geçilen kasabalılar, yeni rozetler ve sınav sonucu: sonuç panelinin karşısında
  const haberler = el('div', 'st-haberler', { role: 'status' }), izleD = dugme('İnişini izle', 'st-yan st-izle', () => g.izle()); sonucE.ekran.append(haberler, izleD);
  function atolyeAc() { g.atolyeAcik(true); atolyeE.ac(); goster('atolye'); }
  function atolyeKapat() { atolyeE.kapat(); g.atolyeAcik(false); goster('menu'); menuEk.atolyeDugme.focus({ preventScroll: true }); }

  // Ayarlar
  const degisti = () => { ayarlariYaz(ayar); ayarUygula(); g.ayarDegisti(ayar); };
  const aTus = el('div', 'st-a-tuslar'), aGovde = el('div', 'st-a-govde');
  const eAyar = el('section', 'st-ekran st-panel st-ayar', { role: 'dialog', 'aria-modal': 'true', 'aria-label': M.ayar.baslik },
    el('div', 'st-a-ust', {}, el('h2', 'st-baslik', {}, M.ayar.baslik), dugme(M.ayar.geri, 'st-ana', () => ayarKapat())), aGovde);
  function ayarFormu() {
    const satir = (metin: string, g2: HTMLElement) => el('label', 'st-a-satir', {}, el('span', '', {}, metin), g2);
    const anahtar = (metin: string, al: () => boolean, ver: (b: boolean) => void) => {
      const i = el('input', 'st-anahtar', { type: 'checkbox', role: 'switch' }); i.checked = al();
      i.addEventListener('change', () => { ver(i.checked); g.sesTik('sec'); degisti(); }); return satir(metin, i);
    };
    const surgu = (metin: string, al: () => number, ver: (n: number) => void) => {
      const i = el('input', 'st-surgu', { type: 'range', min: '0', max: '100', step: '5' }); i.value = String(Math.round(al() * 100));
      const yaz = () => { i.style.setProperty('--dolu', `${i.value}%`); i.setAttribute('aria-valuetext', `${M.ayar.yuzde} ${i.value}`); }; yaz();
      i.addEventListener('input', () => { ver(+i.value / 100); yaz(); degisti(); }); return satir(metin, i);
    };
    const kalite = el('select', 'st-secim'); for (const k of KALITELER) kalite.append(el('option', '', { value: k }, M.ayar.kaliteler[k]));
    kalite.value = ayar.kalite; kalite.addEventListener('change', () => { ayar.kalite = kalite.value as KaliteSecimi; g.sesTik('sec'); degisti(); });
    const grup = (b: string, ...c: Cocuk[]) => el('div', 'st-a-grup', { role: 'group', 'aria-label': b }, el('h3', '', {}, b), ...c);
    aGovde.replaceChildren(
      el('div', 'st-a-sutun', {},
        grup(M.ayar.goruntu, satir(M.ayar.kalite, kalite), anahtar(M.ayar.kare60, () => ayar.kare60, (b) => { ayar.kare60 = b; }), surgu(M.ayar.bulaniklik, () => ayar.bulaniklik, (n) => { ayar.bulaniklik = n; })),
        grup(M.ayar.ses, ...(['genel', 'muzik', 'efekt'] as const).map((k) => surgu(M.ayar[k], () => ayar.ses[k], (n) => { ayar.ses[k] = n; })))),
      el('div', 'st-a-sutun', {}, grup(M.ayar.konfor,
        ...(['kameraYatma', 'sarsinti', 'buyukYazi', 'yuksekKontrast', 'renkKoru'] as const).map((k) => anahtar(M.ayar[k], () => ayar[k], (b) => { ayar[k] = b; })))),
      el('div', 'st-a-sutun', {}, grup(M.ayar.tuslar, aTus, dugme(M.ayar.tusSifirla, 'st-yan', () => { ayar.tuslar = varsayilanTuslar(); tuslariYaz(); degisti(); }))));
    tuslariYaz();
  }
  function tuslariYaz() {
    tusBekleyen = null;
    aTus.replaceChildren(...(Object.keys(ayar.tuslar) as Eylem[]).map((e) => {
      const adlar = ayar.tuslar[e].map(tusAdi).join(' / ');
      const b = el('button', 'st-tus', { type: 'button', 'aria-label': `${M.eylem[e]}: ${adlar}`, 'data-eylem': e }, adlar);
      b.addEventListener('click', () => { if (tusBekleyen) tuslariYaz(); const y = aTus.querySelector<HTMLButtonElement>(`[data-eylem=${e}]`)!; y.textContent = M.ayar.tusBekle; y.classList.add('bekliyor'); y.focus(); tusBekleyen = { eylem: e, dugme: y }; });
      return el('div', 'st-a-satir', {}, el('span', '', { 'aria-hidden': 'true' }, M.eylem[e]), b);
    }));
  }
  function tusVer(kod: string) {
    const { eylem } = tusBekleyen!, eski = ayar.tuslar[eylem];
    for (const e of Object.keys(ayar.tuslar) as Eylem[]) if (e !== eylem && ayar.tuslar[e].includes(kod)) {
      const kalan = ayar.tuslar[e].filter((k) => k !== kod); ayar.tuslar[e] = kalan.length ? kalan : eski; // tuşsuz eylem kalmaz
    }
    ayar.tuslar[eylem] = [kod]; tuslariYaz(); aTus.querySelector<HTMLElement>(`[data-eylem=${eylem}]`)?.focus(); g.sesTik('sec'); degisti();
  }
  function ayarAc() { ayarDonus = simdi === 'ayar' ? ayarDonus : simdi; ayarFormu(); goster('ayar'); }
  function ayarKapat() { goster(ayarDonus); }

  // WebGPU yok, ara sahne
  const eYok = el('section', 'st-ekran st-yukleme st-yok', { role: 'alert' }, el('div', 'st-y-alt', {}, el('p', 'st-ad', {}, M.ad), el('h2', 'st-baslik', {}, M.webgpuYok.baslik), el('p', 'st-metin', {}, M.webgpuYok.metin),
    dugme(M.webgpuYok.dugme, 'st-ana', () => location.reload())));
  const aGec = odaksiz(dugme('', 'st-ipucu st-gec', () => g.devam()));
  const eSahne = el('section', 'st-ekran st-sahne', { 'aria-label': M.ad }, aGec);
  const bantlar = el('div', 'st-bant', { 'aria-hidden': 'true' }), alt = el('p', 'st-altyazi', { 'aria-live': 'polite' }), kara = el('div', 'st-kara', { 'aria-hidden': 'true' });
  st.append(kara, bantlar, eYukleme, eMenu, eSurus, eSahne, alt, eSonuc, eDur, eAyar, atolyeE.ekran, ligE.ekran, rozetE.ekran, albumE.ekran, fotoE.ekran, eYok);
  kok.append(st);

  const EKRANLAR: Record<Ekran, HTMLElement> = { yukleme: eYukleme, menu: eMenu, surus: eSurus, duraklat: eDur, sonuc: eSonuc, ayar: eAyar, webgpuYok: eYok, acilis: eSahne, son: eSahne, atolye: atolyeE.ekran, lig: ligE.ekran, rozet: rozetE.ekran, album: albumE.ekran, foto: fotoE.ekran };
  const OYUNDA: readonly Ekran[] = ['surus', 'acilis', 'son'];
  function goster(e: Ekran) {
    const onceki = simdi; simdi = e; st.dataset.ekran = e;
    const a = EKRANLAR[e]; for (const x of new Set(Object.values(EKRANLAR))) x.hidden = x !== a;
    if (girdi) girdi.etkin = OYUNDA.includes(e);
    if (e === 'menu') sec(mod, false);
    if (e === 'surus') { yol.olc(); if (onceki !== 'duraklat') { hudEk.sifirla(); ipucuK.sifirla(); } }
    if (e !== 'surus') hBalon.hidden = true;
    if (e !== 'acilis' && e !== 'son') alt.replaceChildren();
    const ilk = e === 'menu' ? kayDugme : e === 'sonuc' ? sonucE.odak() : e === 'atolye' ? atolyeE.odak() : e === 'lig' ? ligE.odak() : e === 'rozet' ? rozetE.odak() : e === 'album' ? albumE.odak() : e === 'foto' ? fotoE.odak() : e === 'ayar' ? aGovde.querySelector<HTMLElement>('select') : a.querySelector<HTMLElement>('.st-ana');
    if (ilk && !OYUNDA.includes(e)) ilk.focus({ preventScroll: true }); else (document.activeElement as HTMLElement | null)?.blur?.();
  }
  function ayarUygula() {
    st.classList.toggle('buyuk', ayar.buyukYazi); st.classList.toggle('kontrast', ayar.yuksekKontrast);
    const ipucu = (b: HTMLElement, e: Eylem, soz: string) => { const t = tusAdi(ayar.tuslar[e][0]); b.replaceChildren(el('b', '', {}, t), el('i', '', {}, ': '), soz); };
    ipucu(kDevam, 'kay', M.surus.devam); ipucu(kYeniden, 'yeniden', M.surus.bastan); ipucu(aGec, 'kay', M.surus.gec);
    const tek = (soz: string, ...e: Eylem[]) => el('p', 'st-ipucu', {}, el('b', '', {}, e.map((x) => tusAdi(ayar.tuslar[x][0])).join(' ')), el('i', '', {}, ': '), soz);
    hBasla.replaceChildren(tek(M.surus.basla, 'kay'), tek(M.surus.yonIpucu, 'sol', 'sag'), tek(M.surus.kapanIpucu, 'kapan'), el('p', 'st-ipucu st-dokun', {}, M.surus.dokunIpucu));
    girdi?.tuslariAyarla(ayar.tuslar);
    menuCiz(); yol.olc();
  }

  /** Yakalama evresinde: tuş atama ve menü gezintisi oyunun tuş dinleyicisinden önce gelir. */
  addEventListener('keydown', (e) => {
    if (tusBekleyen) { e.preventDefault(); e.stopImmediatePropagation(); if (e.key === 'Tab') tuslariYaz(); else if (e.code) tusVer(e.code); return; }
    if (OYUNDA.includes(simdi) || e.ctrlKey || e.metaKey || e.altKey) return;
    // Bu ekranlarda oyunun tuş dinleyicisi kapalıdır; tek tuşla baştan başlamak yine de çalışmalı
    if ((simdi === 'sonuc' || simdi === 'duraklat') && !e.repeat && ayar.tuslar.yeniden.includes(e.code)) { e.preventDefault(); e.stopImmediatePropagation(); g.yeniden(); return; }
    if (simdi === 'duraklat' && !e.repeat && ayar.tuslar.bolumSec.includes(e.code)) { e.preventDefault(); e.stopImmediatePropagation(); g.menu(); return; }
    if (e.key === 'Escape') {
      if (simdi === 'ayar') ayarKapat(); else if (simdi === 'duraklat') g.devam(); else if (simdi === 'atolye') atolyeKapat(); else if (simdi === 'lig' || simdi === 'rozet' || simdi === 'album') geriMenu(); else if (simdi === 'foto') g.fotoKapat(); else if (simdi === 'sonuc') g.menu(); else if (simdi === 'menu') kayDugme.focus(); else return;
      e.preventDefault(); e.stopImmediatePropagation(); return;
    }
    const yon = e.key === 'ArrowDown' || e.key === 'ArrowRight' ? 1 : e.key === 'ArrowUp' || e.key === 'ArrowLeft' ? -1 : 0;
    if (!yon) return;
    const h = document.activeElement;
    if (simdi === 'menu') {
      // Kay'da ya da haritada yukarı/aşağı bölüm seçer; sağ/sol bütün düğmeleri dolaşır
      const radyo = h?.getAttribute('role') === 'radio', dikey = e.key === 'ArrowUp' || e.key === 'ArrowDown';
      if (radyo && e.key === 'ArrowLeft') kayDugme.focus();
      // Listenin ucunda yukarı/aşağı düğmelere geçer: koldan da her düğmeye ulaşılır
      else if ((radyo || (dikey && (!h || h === document.body || h === kayDugme))) && MODLAR[MODLAR.indexOf(mod) + yon]) {
        const n = MODLAR[MODLAR.indexOf(mod) + yon]; sec(n);
        if (radyo) secenek.get(n)!.focus();
      } else {
        const l = [kayDugme, ayarDugme, ...menuEk.dugmeler()].filter((x) => x.offsetParent), i = l.indexOf(h as HTMLButtonElement);
        (radyo ? kayDugme : l[(Math.max(0, i) + yon + l.length) % l.length]).focus();
      }
      e.preventDefault(); return;
    }
    if (h instanceof HTMLSelectElement && e.isTrusted) return;
    if (h instanceof HTMLInputElement && h.type === 'range' && /Left|Right/.test(e.key)) {
      if (!e.isTrusted) { yon > 0 ? h.stepUp() : h.stepDown(); h.dispatchEvent(new Event('input')); } return;
    }
    const l = [...EKRANLAR[simdi].querySelectorAll<HTMLElement>('button,select,input')].filter((x) => !(x as HTMLButtonElement).disabled && x.offsetParent), i = l.indexOf(h as HTMLElement);
    if (l.length) { l[(i + yon + l.length) % l.length].focus(); e.preventDefault(); }
  }, { capture: true, signal: son.signal });
  // Kutudaki seçim açıkken tek tek değişen odak, iletişim kutusunun dışına kaçmasın.
  st.addEventListener('keydown', (e) => {
    if (e.key !== 'Tab' || (simdi !== 'ayar' && simdi !== 'duraklat')) return;
    const l = [...EKRANLAR[simdi].querySelectorAll<HTMLElement>('button,select,input')], a = l[0], z = l[l.length - 1];
    if (e.shiftKey && document.activeElement === a) { z.focus(); e.preventDefault(); } else if (!e.shiftKey && document.activeElement === z) { a.focus(); e.preventDefault(); }
  }, sinyal);
  const dokunmatik = matchMedia('(pointer: coarse)');
  const dokunSinif = () => st.classList.toggle('dokunmatik', dokunmatik.matches);
  dokunmatik.addEventListener('change', dokunSinif, sinyal); dokunSinif();
  addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch') { st.classList.add('dokunmatik'); yol.olc(); } }, sinyal);
  const gozcu = new ResizeObserver(() => { menuCiz(); yol.olc(); }); gozcu.observe(st);
  document.fonts?.ready.then(() => menuCiz());

  // Sürüş göstergeleri: son yazılan değerler
  let anim: Animation | null = null;
  let vSure = -1, vHiz = -1, vPuan = -1, vCarpan = -1, vFark = NaN, vOkX = NaN, vOkY = NaN, vOk = false, mesajT = 0, karaO = -1, yukO = -1;
  let patla: Animation | null = null;

  const A: Arayuz = {
    get ayarlar() { return ayar; }, get mod() { return mod; },
    yukleme(o, metin) {
      const y = Math.round(Math.min(1, Math.max(0, o)) * 1000) / 1000;
      if (y !== yukO) { yukO = y; const b = Math.max(2.6, 2300 / (st.clientWidth || 1000)); const x = 30 + y * 940, t = x / 1000; yKabin.setAttribute('transform', `translate(${x} ${20 + 160 * t * (1 - t)}) scale(${b})`); yKap.setAttribute('aria-valuenow', String(Math.round(y * 100))); }
      if (metin !== undefined && yMetin.textContent !== metin) yMetin.textContent = metin;
    },
    ekran: goster,
    suru(v) {
      const t = Math.floor(v.sure * 10 + 1e-6); if (t !== vSure) { vSure = t; hSure.textContent = sureYaz(v.sure); }
      const bek = !v.basladi; if (hBasla.hidden === bek) hBasla.hidden = !bek;
      const h = Math.round(v.hiz); if (h !== vHiz) { vHiz = h; hHiz.textContent = String(h); }
      const p = Math.round(v.puan); if (p !== vPuan) { vPuan = p; hPuan.textContent = sayiYaz(p); }
      const c = Math.round(v.carpan * 10); if (c !== vCarpan) { vCarpan = c; hCarpan.textContent = `×${String(c / 10).replace('.', ',')}`; hCarpan.classList.toggle('bir', c <= 10); }
      const f = Math.round(v.fark * 10);
      if (f !== vFark) {
        vFark = f; const bas = f === 0;
        hFarkSayi.textContent = bas ? '' : `${ondalik(f / 10)} ${M.surus.saniye}`; hFarkSoz.textContent = bas ? M.surus.basabas : f > 0 ? M.surus.onde : M.surus.geride;
        hFark.classList.toggle('onde', f > 0);
      }
      const k = v.kabinYon;
      if (!!k !== vOk) { vOk = !!k; hOk.hidden = !vOk; }
      if (k) {
        const x = Math.round(k.x * 200) / 200, y = Math.round(k.y * 200) / 200;
        if (x !== vOkX || y !== vOkY) {
          vOkX = x; vOkY = y; hOk.style.setProperty('--x', String(x)); hOk.style.setProperty('--y', String(-y));
          okUc.style.transform = `rotate(${Math.atan2(-y, x)}rad)`;
        }
      }
      yol.ciz(v.s, v.hiz / 3.6, v.kabinS, ayar.renkKoru); hudEk.guncelle(v.ek, v.fark, v.s); ipucuK.guncelle(v.d);
      if (v.olaylar) for (const o of v.olaylar) ipucuK.olay(o);
    },
    mesaj(kim, metin, ms = 2500) {
      clearTimeout(mesajT); hBalon.className = `st-balon ${kim}`; hBalon.replaceChildren(el('b', '', {}, M.kisi[kim]), metin); hBalon.hidden = false; g.sesTik('mesaj');
      mesajT = window.setTimeout(() => { hBalon.hidden = true; }, ms);
    },
    altyazi(kim, metin) { alt.className = `st-altyazi ${kim}`; if (metin) alt.replaceChildren(el('b', '', {}, M.kisi[kim]), ' ', metin); else alt.replaceChildren(); },
    kaza(acik) { hKaza.hidden = !acik; st.classList.toggle('kazada', acik); },
    sonuc(v) {
      mod = v.mod; sonucE.goster(v); izleD.hidden = !v.ek;
      haberler.replaceChildren(...(v.haber ? [el('p', 'st-haber', {}, v.haber)] : []), ...(v.ek?.lig ?? []).slice(-2).map((r) => el('p', 'st-haber', {}, el('b', '', {}, `${r.unvan.includes(' ') ? r.ad : `${r.unvan} ${r.ad}`} geçildi`), ` "${r.soz}"`)), ...(v.ek?.rozet ?? []).slice(0, 3).map(rozetDuyur));
      goster('sonuc');
    },
    ligAc(v) { ligE.ac(v); goster('lig'); }, rozetAc(v) { rozetE.ac(v); goster('rozet'); }, albumAc(v) { albumE.ac(v); goster('album'); },
    fotoAc(f) { goster('foto'); fotoE.ac(f); }, fotoKapat() { fotoE.kapat(); goster('duraklat'); },
    izleniyor(a) { sonucE.ekran.classList.toggle('st-izleniyor', a); },
    olay(o) { hudEk.olay(o); },
    vurgu(metin, tur, ms) {
      const az = matchMedia('(prefers-reduced-motion: reduce)').matches, gir = az ? 'none' : 'scale(.82)'; anim?.cancel(); anim = null;
      if (!metin) { if (!hAn.textContent) return; anim = hAn.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 260 }); anim.onfinish = () => { hAn.textContent = ''; }; return; }
      hAn.textContent = metin; hAn.className = `st-an ${tur}`;
      if (!ms) { anim = hAn.animate([{ opacity: 0, transform: gir }, { opacity: 1, transform: 'none' }], { duration: 260, easing: 'cubic-bezier(.2,.8,.3,1)' }); return; }
      anim = hAn.animate([{ opacity: 0, transform: gir }, { opacity: 1, transform: az ? 'none' : 'scale(1.06)', offset: 0.09 }, { opacity: 1, transform: 'none', offset: 0.18 }, { opacity: 1, offset: 0.85 }, { opacity: 0 }], { duration: ms }); anim.onfinish = () => { hAn.textContent = ''; };
    },
    puanPatla(metin) {
      hPatla.textContent = metin; patla?.cancel();
      const az = matchMedia('(prefers-reduced-motion: reduce)').matches;
      patla = hPatla.animate([{ opacity: 0, transform: az ? 'none' : 'translateY(60%)' }, { opacity: 1, transform: 'none', offset: 0.14 }, { opacity: 1, offset: 0.7 }, { opacity: 0 }], { duration: 1300, easing: 'cubic-bezier(.2,.8,.3,1)' });
    },
    karartma(o) { const k = Math.round(Math.min(1, Math.max(0, o)) * 250) / 250; if (k !== karaO) { karaO = k; kara.style.opacity = String(k); kara.style.visibility = k ? 'visible' : 'hidden'; } },
    siyahBant(acik) { st.classList.toggle('bantli', acik); },
    gizle(h) { st.classList.toggle('hudsuz', h); },
    girdiBagla(x) { girdi = x; st.append(x.katman); x.tuslariAyarla(ayar.tuslar); x.etkin = OYUNDA.includes(simdi); },
    temizle() { son.abort(); gozcu.disconnect(); clearTimeout(mesajT); st.remove(); },
  };
  ayarUygula(); A.yukleme(0); goster('yukleme');
  return A;
}
