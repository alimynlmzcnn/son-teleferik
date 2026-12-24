import './sonuc.css';
import type { EsyaTuru, Gorev, SeviyeDurum } from '../contracts/ilerleme';
import { Atolye, ESYALAR } from '../oyun/atolye';
import { GorevDefteri } from '../oyun/gorev';
import { ESIK, MADALYA_ADI } from '../oyun/madalya';
import type { SonucVeri } from './index';
import { M } from './dil';
import { paylasimKarti } from './kart';
import { ayarlariOku, MODLAR, type Mod, type Tuslar } from './kayit';
import { el, sayiYaz, sureYaz, tusAdi, type Dugme, type OdulSesi } from './ortak';
import { akisKur } from './sonuc-akis';
import { baskiCiz, damgaCiz, gunCiz, ikonCiz, jetonCiz, tanimlar, yuvaCiz, type Kademe } from './sonuc-damga';
import { baslikBul, farkBul, gorevSatirlari, hedefBul, kazancBul, madalyaJetonu, ogutBul, okunur, seviyeOran, type GorevSatiri } from './sonuc-soz';

export interface SonucAraci {
  dugme: Dugme; odul: OdulSesi;
  basla(m: Mod): void; yeniden(): void; menu(): void; atolye(): void;
  /** Bu koşuyla arkadaşa meydan okuma adresi; yoksa null */
  meydanBaglantisi(): string | null;
}
const EN_COK = 2380, DEGIS = 120, UCUS = 280; // ms: bütün sıra, damganın inişi, jetonun yolu
const ERKEN = 350; // bitişte sürmeye devam eden parmak düğmeye basmış sayılmaz
const KADEMELER: readonly Kademe[] = [1, 2, 3, 4], TUR: Record<EsyaTuru, string> = { boya: 'Kızak', mont: 'Mont', bere: 'Bere', iz: 'İz', gok: 'Gök' };
const sayac = (n: number, h: number) => `${sayiYaz(n)}/${sayiYaz(h)}`;
const buyuk = (s: string) => s.toLocaleUpperCase('tr');
const olcek = (e: HTMLElement, k: number) => { e.style.transform = `scaleX(${k.toFixed(4)})`; };
/** Kayıttaki seviye ve görevler: önceki koşudaki hâlleri çubukların başlangıcıdır */
function defterOku(): { seviye: SeviyeDurum; gorev: Gorev[] } | null { try { const d = new GorevDefteri(); return { seviye: d.seviye(), gorev: d.aktif() }; } catch { return null; } }

/**
 * Sonuç ekranı: Deniz'in binmediği son biletin üstü. Süre, dört damga yeri ve tek hedef; koçanında görev, seviye, jeton.
 * Durağan hâl son hâldir: canlandırma `oynar` sınıfıyla gelir, sınıf kalkınca (bitince ya da atlanınca) her şey yerindedir.
 */
export function sonucKur(a: SonucAraci) {
  let sonraki: Mod | null = null, once = defterOku(), sira = 0, kosu = 0, acildi = 0, erken = false, kart: File | null = null, kartSoz = '', bilgiT = 0;
  let tuslar: Tuslar = ayarlariOku().tuslar; const basili = new Set<string>(), yutulan = new Set<string>();

  // Bilet
  const yer = el('b'), olgu = el('span'), baski = baskiCiz(), baslik = el('h2', 'st-so-baslik'), tam = el('span'), kesir = el('span', 'kesir'), farkV = el('mark'), farkS = el('span');
  const sure = el('p', 'st-so-sure st-rakam', {}, tam, kesir), fark = el('p', 'st-so-fark st-so-gel', {}, farkV, farkS), damgalar = el('ul', 'st-so-damgalar');
  const hedefS = el('p', 'st-so-hedef'), ogut = el('p', 'st-so-ogut'), hedef = el('div', 'st-so-gel', {}, hedefS, ogut);
  const gorevler = el('ul', 'st-so-gorevler'), svNo = el('b'), tabela = el('span', 'st-so-tabela', {}, svNo), svAd = el('b'), svNot = el('span'), svCubuk = el('i'), seviye = el('div', 'st-so-seviye', {}, tabela, el('div', '', {}, el('p', '', {}, svAd, svNot), el('div', 'st-so-cubuk sari', {}, svCubuk)));
  const arti = el('b', 'st-rakam'), cSayi = el('b', 'st-rakam'), para = jetonCiz(), cuzdan = el('span', 'st-so-cuzdan', {}, ikonCiz('cuzdan'), cSayi), esyaRenk = el('i'), esyaAd = el('span'), esyaS = el('span'), esya = el('p', 'st-so-esya', {}, esyaRenk, esyaAd, esyaS);
  const kazanc = el('span', 'st-so-kazanc', {}, para, arti), jeton = el('div', 'st-so-jeton', {}, kazanc, cuzdan), kocan = el('div', 'st-so-kagit st-so-kocan', {}, gorevler, seviye, jeton, esya);
  const bilet = el('div', 'st-so-bilet', { 'aria-hidden': 'true' }, el('div', 'st-so-kagit st-so-ana-yuz', {}, el('p', 'st-so-serit', {}, yer, olgu), baski.svg, el('div', 'st-so-ozet', {}, baslik, sure, fark), damgalar, hedef), kocan);

  // Düğmeler
  const kisayol = el('kbd', '', { 'aria-hidden': 'true' }), yeniden = a.dugme('Bir daha', 'st-ana st-so-birdaha', () => a.yeniden()); yeniden.append(kisayol);
  const yan = (ikon: Parameters<typeof ikonCiz>[0], metin: string, f: () => void) => { const s = el('span', '', {}, metin), b = a.dugme('', 'st-yan st-so-yan', f); b.append(ikonCiz(ikon), s); return { b, s }; };
  const siradaki = yan('ileri', '', () => sonraki && a.basla(sonraki)), meydan = yan('meydan', 'Meydan oku', () => void meydanOku()), kartD = yan('kart', 'Kartı paylaş', () => void kartPaylas()), atolye = yan('atolye', 'Atölye', () => a.atolye()), menu = yan('harita', M.sonuc.menu, () => a.menu());
  const isaret = el('i', 'st-so-isaret'); atolye.b.append(isaret);
  const durum = el('p', 'st-so-okunur', { role: 'status' }), bilgi = el('p', 'st-so-bilgi', { role: 'status' });
  const ekran = el('section', 'st-ekran st-sonuc st-so', { 'aria-label': 'Sonuç' }, tanimlar(), durum, bilet);
  const alt = el('div', 'st-so-alt', {}, bilgi, el('div', 'st-so-dugmeler', {}, yeniden, siradaki.b, meydan.b, atolye.b, menu.b, kartD.b)); ekran.append(alt);
  // Haber şeridi düğme bloğunun hemen üstüne oturur (sonuc.css --alt)
  new ResizeObserver(() => { if (alt.offsetHeight) ekran.style.setProperty('--alt', `${ekran.clientHeight - alt.offsetTop}px`); }).observe(alt);
  const akis = akisKur(() => !ekran.hidden && ekran.isConnected);
  /** Bilet düğmelerin üstünde kalan boşluğa sığar: görev bittikçe uzar, o zaman biraz küçülür. Gözcü ilk boyamadan önce çalışır. */
  function sigdir() {
    const W = ekran.clientWidth, H = ekran.clientHeight; if (!W) return;
    ekran.dataset.duzen = W <= H ? 'dikey' : H <= 480 || ekran.parentElement?.classList.contains('buyuk') ? 'yatay' : 'genis';
    const bos = alt.offsetTop - bilet.offsetTop - parseFloat(getComputedStyle(ekran).fontSize) * 0.9; let k = 1;
    // Damgalar bilet enine bağlı olduğundan boy --k ile tam orantılı değildir: birkaç adımda oturur
    for (let i = 0; i < 4; i++) { bilet.style.setProperty('--k', k.toFixed(3)); const o = bos / bilet.offsetHeight; if (o >= 1) break; k *= o; }
  }
  new ResizeObserver(sigdir).observe(ekran);

  // Paylaşma
  function bildir(metin: string) { bilgi.textContent = metin; clearTimeout(bilgiT); if (metin) bilgiT = window.setTimeout(() => { bilgi.textContent = ''; }, 6000); }
  async function kopyala(b: string): Promise<boolean> {
    try { await navigator.clipboard.writeText(b); return true; } catch { /* izin yok ya da güvenli bağlam değil: eski yol */ }
    const t = el('textarea', 'st-so-kopya', { readonly: '', 'aria-hidden': 'true' }); t.value = b; ekran.append(t); t.select();
    let oldu = false; try { oldu = document.execCommand('copy'); } catch { /* aşağıda elle kopyalama sunulur */ } t.remove(); meydan.b.focus({ preventScroll: true }); return oldu;
  }
  async function meydanOku() {
    const b = a.meydanBaglantisi(), k = kosu; if (!b) return;
    const oldu = await kopyala(b); if (k !== kosu) return;
    if (oldu) { bildir('Bağlantı kopyalandı. Açan, senin hayaletinle yarışır.'); meydan.s.textContent = 'Kopyalandı'; setTimeout(() => { meydan.s.textContent = 'Meydan oku'; }, 2400); }
    if (navigator.share) { try { await navigator.share({ title: M.ad, text: `${kartSoz} Beni geçebilir misin?`, url: b }); return; } catch (h) { if ((h as Error)?.name === 'AbortError') return; } }
    if (!oldu && k === kosu) { const g = el('input', 'st-so-elle', { readonly: '', 'aria-label': 'Meydan okuma bağlantısı' }); g.value = b; clearTimeout(bilgiT); bilgi.replaceChildren('Bağlantıyı buradan kopyala: ', g); g.focus(); g.select(); }
  }
  async function kartPaylas() {
    const f = kart; if (!f) return;
    if (navigator.canShare?.({ files: [f] })) { try { await navigator.share({ files: [f], title: M.ad, text: kartSoz }); return; } catch (h) { if ((h as Error)?.name === 'AbortError') return; } }
    const u = URL.createObjectURL(f); el('a', '', { href: u, download: f.name }).click(); setTimeout(() => URL.revokeObjectURL(u), 5000); bildir('Kart indirildi.');
  }
  /** Sıra bittikten sonra, boş anda: hızlı "bir daha" diyeni bekletmez */
  function kartHazirla(v: SonucVeri) {
    const k = kosu, yap = async () => {
      if (k !== kosu || ekran.hidden) return; const b = await paylasimKarti(v).catch(() => null); if (!b || k !== kosu) return;
      kart = new File([b], `son-teleferik-${v.mod}-${sureYaz(v.sure).replace(/\D/g, '-')}.png`, { type: b.type || 'image/png' }); kartD.b.hidden = false;
    };
    if ('requestIdleCallback' in window) requestIdleCallback(() => void yap(), { timeout: 1500 }); else setTimeout(() => void yap(), 300);
  }

  // Her tuş atlatır. Odaktaki düğmenin Enter'ı ilk kareden çalışır, R'yi arayüz çatısı dinler; Boşluk oyunun kayma tuşu olduğundan önce atlatır.
  addEventListener('keydown', (e) => {
    if (ekran.hidden || !ekran.isConnected || e.ctrlKey || e.metaKey || e.altKey || e.target instanceof HTMLInputElement) return;
    const yut = () => { e.preventDefault(); e.stopImmediatePropagation(); };
    if (e.repeat && !basili.has(e.code)) { yut(); yutulan.add(e.code); return; } // bitişi geçerken basılı kalmış tuş
    basili.add(e.code);
    if (tuslar.yeniden.includes(e.code)) return;
    if (tuslar.bolumSec.includes(e.code)) { yut(); if (!e.repeat) a.menu(); return; }
    if (akis.suruyor) { if (e.key === 'Enter') return; if (e.key !== 'Tab') { yut(); yutulan.add(e.code); } akis.atla(); return; }
    if (e.key === 'Escape') { yut(); a.menu(); }
  }, true);
  // Tarayıcı düğmeye Boşluk bırakılınca basar: burada basılmamış ya da yutulmuş tuşun bırakılışı da yutulur
  addEventListener('keyup', (e) => { if (ekran.hidden) return; const y = yutulan.delete(e.code); if (!basili.delete(e.code) || y) e.preventDefault(); }, true);
  addEventListener('pointerdown', (e) => { erken = performance.now() - acildi < ERKEN; if (!ekran.hidden && akis.suruyor && !erken && !(e.target as Element | null)?.closest?.('button')) akis.atla(); }, true);
  ekran.addEventListener('click', (e) => {
    const parmak = e.detail > 0 && erken, kol = !e.isTrusted && akis.suruyor; // oyun kolunun A'sı da kayma tuşudur
    if (parmak || kol) { e.preventDefault(); e.stopPropagation(); if (kol) akis.atla(); }
  }, true);

  function sureCiz(t: number) { const s = sureYaz(t), n = s.length - 2; if (tam.textContent !== s.slice(0, n)) tam.textContent = s.slice(0, n); if (kesir.textContent !== s.slice(n)) kesir.textContent = s.slice(n); }
  function yuvaKur(cerceve: Node, damga: Node | null, ad: string, alt: string, hal: string, don: number) {
    const daire = el('div', 'st-so-daire', {}, cerceve); if (damga) daire.append(damga);
    daire.style.setProperty('--don', `${don}deg`); return { daire, li: el('li', '', { 'data-hal': hal }, daire, el('b', '', {}, ad), el('span', 'st-rakam', {}, alt)) };
  }
  function gorevKur(g: GorevSatiri) {
    const s = g.simdi, cubuk = el('i'), say = el('span', 'say st-rakam', {}, sayac(s.ilerleme, s.hedef)), li = el('li');
    if (g.biten) li.append(el('p', 'biten', {}, ikonCiz('tamam'), el('span', '', {}, g.biten.metin), el('em', '', {}, `+${g.biten.jeton} jeton`)));
    li.append(el('p', 'ad', {}, el('span', '', {}, s.metin), say), el('div', 'st-so-cubuk', {}, cubuk)); olcek(cubuk, s.ilerleme / s.hedef); return { li, cubuk, say };
  }

  function goster(v: SonucVeri) {
    akis.dur(); kosu++; sira++; const k = kosu, e = v.ek, az = matchMedia('(prefers-reduced-motion: reduce)').matches, bolum = M.bolum[v.mod].ad, m = e?.madalya ?? null, g = e?.gunluk ?? null;
    acildi = performance.now(); basili.clear(); yutulan.clear(); tuslar = ayarlariOku().tuslar; bildir(''); kart = null; kartD.b.hidden = true; durum.textContent = ''; bilet.querySelectorAll('.ucan').forEach((x) => x.remove());
    const h = hedefBul(v), o = ogutBul(v, h, sira), f = farkBul(v), bas = baslikBul(v), kz = e ? kazancBul(e) : 0;
    ekran.className = `st-ekran st-sonuc st-so${az ? '' : ' oynar'}`; ekran.dataset.sonuc = v.kazandi ? 'kazandi' : 'kaybetti'; ekran.dataset.mod = v.mod; baski.kabin(v.fark);
    yer.textContent = g ? `Günün inişi, ${bolum}` : bolum; olgu.replaceChildren(`${sayiYaz(v.puan)} puan`, el('i', 'fazla', {}, `${e && e.enKombo > 1 ? `, zincir ${e.enKombo}` : ''}, ${v.kaza ? `${v.kaza} kaza` : 'kaza yok'}`));
    kartSoz = `${bolum}: ${sureYaz(v.sure)}.`; baslik.textContent = bas; sureCiz(v.sure); farkV.textContent = f.vurgu; farkV.hidden = !f.vurgu; farkS.textContent = f.soz; fark.hidden = !f.vurgu && !f.soz;
    hedefS.textContent = h.soz; ogut.textContent = o; hedef.hidden = !h.soz;
    kisayol.textContent = tusAdi(tuslar.yeniden[0]);

    // Damgalar
    const i0 = MODLAR.indexOf(v.mod), don = (i: number) => (((i0 * 7 + i * 11) % 5) - 2) * 4 + (i % 2 ? 3 : -3), yeniler: HTMLElement[] = [];
    if (m) damgalar.replaceChildren(...KADEMELER.map((n) => {
      const var_ = n <= m.simdi, yeni = var_ && n > m.once, hal = yeni ? 'yeni' : var_ ? 'var' : n === h.no ? 'hedef' : 'bos', gizli = n === 4 && m.simdi < 3;
      const y = yuvaKur(yuvaCiz(n), var_ ? damgaCiz(n, buyuk(bolum)) : null, n === 4 ? '1974' : MADALYA_ADI[n], yeni && n === m.simdi ? `+${madalyaJetonu(e!)} jeton` : gizli ? '' : sureYaz(ESIK[v.mod][n - 1]), hal, don(n));
      if (hal === 'hedef') y.daire.append(el('b', 'st-rakam', {}, h.kalan ? `${Math.floor(h.kalan / 10)},${h.kalan % 10}` : '0,1'), el('span', '', {}, 'sn')); if (yeni) { y.daire.append(el('i', 'tokmak')); yeniler.push(y.daire); y.li.classList.toggle('odul', n === m.simdi); } return y.li;
    }));
    else if (g) damgalar.replaceChildren(...[1, 2, 3, 4, 5, 6, 7].map((n) => { // yedinci günden sonra ödül büyümez, sıra dolu kalır
      const gun = Math.min(g.seri, 7), var_ = n <= gun, yeni = n === gun && g.odul > 0, y = yuvaKur(yuvaCiz(1), var_ ? gunCiz(n === gun ? g.seri : n) : null, '', '', yeni ? 'yeni' : var_ ? 'var' : 'bos', don(n)); if (!var_) y.daire.append(el('b', '', {}, String(n))); if (yeni) { y.daire.append(el('i', 'tokmak')); yeniler.push(y.daire); } return y.li;
    }));
    damgalar.className = `st-so-damgalar${g ? ' gunler' : ''}`; damgalar.hidden = !m && !g;

    // Koçan
    const eski = once, simdi = e ? defterOku() : null; if (simdi) once = simdi; kocan.hidden = !e;
    const satir = e ? gorevSatirlari(e, eski?.gorev ?? []) : [], gorev = satir.map(gorevKur); gorevler.replaceChildren(...gorev.map((x) => x.li));
    const S = simdi && e && simdi.seviye.no === e.gorev.seviyeSonra ? simdi.seviye : null, atladi = !!e && e.gorev.seviyeSonra > e.gorev.seviyeOnce, P = S && eski && eski.seviye.xp <= S.xp ? eski.seviye : S; seviye.hidden = !S; seviye.classList.toggle('atladi', atladi);
    const acilan = e && atladi ? ESYALAR.filter((x) => x.seviye > e.gorev.seviyeOnce && x.seviye <= e.gorev.seviyeSonra).length : 0;
    const svYaz = (s: SeviyeDurum, yeni: boolean) => { svNo.textContent = String(s.no); svAd.textContent = s.ad; svNot.textContent = yeni ? (acilan ? `${acilan} yeni eşya açıldı` : 'yeni seviye') : `seviye ${s.no}`; };
    if (S) { svYaz(S, atladi); olcek(svCubuk, seviyeOran(S)); }
    arti.textContent = `+${kz} jeton`; cSayi.textContent = sayiYaz(e?.cuzdan ?? 0);
    const alinir = e ? esyaYaz(e.cuzdan - kz, e.gorev.seviyeOnce, S?.no ?? e.gorev.seviyeSonra) : 0; isaret.hidden = !alinir;
    if (alinir) atolye.b.setAttribute('aria-label', `Atölye, alabileceğin ${alinir} eşya var`); else atolye.b.removeAttribute('aria-label');

    // Düğmeler: günün inişinde ve meydan okumada sıradaki bölüm yolu bozar
    sonraki = v.kazandi && v.mod !== 'tam' && !g && !e?.meydan ? MODLAR[i0 + 1] : null; siradaki.b.hidden = !sonraki; if (sonraki) siradaki.s.textContent = `${M.sonuc.siradaki}: ${M.bolum[sonraki].ad}`;
    meydan.s.textContent = 'Meydan oku'; meydan.b.hidden = !e || !a.meydanBaglantisi();

    const metin = okunur(yer.textContent, v, { baslik: bas, fark: f, madalya: m && m.simdi > m.once ? (m.simdi === 4 ? 'Dedenin rekorunu geçtin' : `${MADALYA_ADI[m.simdi]} madalya kazandın`) : g ? `${g.seri} gün üst üste` : '', hedef: h.soz, ogut: o, gorev: satir, seviye: S ? `Seviye ${S.no}, ${S.ad}${atladi ? `. Yeni seviye${acilan ? `, atölyede ${acilan} yeni eşya` : ''}` : ''}` : '', jeton: e ? `${kz} jeton kazandın, cüzdanda ${sayiYaz(e.cuzdan)}` : '' });
    setTimeout(() => { if (k === kosu && !ekran.hidden) durum.textContent = metin; }, 160); // canlı bölge ancak görünür olduktan sonra değişirse okunur

    const enIyiDamga = m?.simdi ?? 1, sonSes = () => { if (yeniler.length) a.odul('madalya', enIyiDamga); else if (atladi) a.odul('seviye', e!.gorev.seviyeSonra); };
    if (az) { sonSes(); kartHazirla(v); return; }
    sirala(v, { yeniler, damga: enIyiDamga, satir, gorev, S, P, atladi, svYaz, kazanc: kz, sonSes });
  }

  /** Atölyenin en yakın hedefi: yeni alınabilen eşya ya da en az jeton eksiği olan. Alınabilir eşya sayısını döndürür. */
  function esyaYaz(cuzdanOnce: number, svOnce: number, sv: number): number {
    const A = new Atolye(), al = ESYALAR.filter((x) => A.durum(x, sv) === 'alinir'), yeni = al.filter((x) => x.fiyat > cuzdanOnce || x.seviye > svOnce).at(-1), yok = ESYALAR.filter((x) => A.durum(x, sv) === 'jetonYok').sort((x, y) => x.fiyat - y.fiyat)[0], x = yeni ?? (al.length ? undefined : yok);
    esya.hidden = !x; esya.classList.toggle('alinir', !!yeni); if (x) { esyaRenk.style.background = `linear-gradient(135deg, ${x.renk[0]} 50%, ${x.renk[1] ?? x.renk[0]} 50%)`; esyaAd.textContent = `${TUR[x.tur]}: ${x.ad}`; esyaS.textContent = yeni ? 'artık alabilirsin' : `${x.fiyat - A.jeton} jeton daha`; }
    return al.length;
  }

  interface Sira { yeniler: HTMLElement[]; damga: number; satir: GorevSatiri[]; gorev: ReturnType<typeof gorevKur>[]; S: SeviyeDurum | null; P: SeviyeDurum | null; atladi: boolean; svYaz(s: SeviyeDurum, yeni: boolean): void; kazanc: number; sonSes(): void }
  /** Süre, fark, damga, hedef, görev, seviye, jeton. Sesler değdiği ana oturur. */
  function sirala(v: SonucVeri, x: Sira) {
    let t = 620, calindi = false; const gel = (n: Element) => n.classList.add('geldi'), son = v.ek?.cuzdan ?? 0;
    ekran.querySelectorAll('.geldi, .vuruyor, .vuruldu, .oldu').forEach((n) => n.classList.remove('geldi', 'vuruyor', 'vuruldu', 'oldu'));
    sureCiz(0); akis.iz(70, 470, (q) => sureCiz(v.sure * (1 - (1 - q) ** 3))); akis.an(500, () => gel(fark));
    x.yeniler.forEach((d, i) => {
      akis.an(t + i * 120, () => d.classList.add('vuruyor'));
      akis.an(t + i * 120, (atla) => { d.classList.add('vuruldu'); if (i < x.yeniler.length - 1 || atla) return; calindi = true; a.odul('madalya', x.damga); bilet.animate([{ transform: 'none' }, { transform: 'translateY(.35em) rotate(-.45deg)' }, { transform: 'translateY(-.1em) rotate(.12deg)' }, { transform: 'none' }], { duration: 190, easing: 'ease-out' }); }, DEGIS);
    });
    if (x.yeniler.length) t += (x.yeniler.length - 1) * 120 + DEGIS + 230;
    akis.an(t, () => gel(hedef)); t += 170;
    x.satir.forEach((g, i) => {
      const { li, cubuk, say } = x.gorev[i], b = g.biten, s = g.simdi, hedefSayi = (b ?? s).hedef; olcek(cubuk, g.once / hedefSayi); say.textContent = sayac(g.once, hedefSayi); if (b) li.classList.add('bitecek');
      akis.an(t + i * 80, () => { olcek(cubuk, b ? 1 : s.ilerleme / s.hedef); say.textContent = b ? sayac(b.hedef, b.hedef) : sayac(s.ilerleme, s.hedef); });
      if (b) akis.an(t + i * 80 + 60, (atla) => { li.classList.add('oldu'); olcek(cubuk, s.ilerleme / s.hedef); say.textContent = sayac(s.ilerleme, s.hedef); if (!atla) a.odul('gorev', i); }, 240);
    });
    if (x.satir.length) t += 330 + (x.satir.some((g) => g.biten) ? 110 : 0);
    if (x.S && x.P) {
      const S = x.S, P = x.P; if (x.atladi) x.svYaz(P, false); olcek(svCubuk, P === S ? 0 : seviyeOran(P));
      akis.an(t, () => olcek(svCubuk, x.atladi ? 1 : seviyeOran(S))); t += 220;
      if (x.atladi) { akis.an(t, (atla) => { x.svYaz(S, true); gel(seviye); svCubuk.style.transition = 'none'; olcek(svCubuk, 0); void svCubuk.offsetWidth; svCubuk.style.transition = ''; olcek(svCubuk, seviyeOran(S)); if (!atla) { calindi = true; a.odul('seviye', S.no); } }, 40); t += 260; }
    }
    const n = Math.min(9, Math.ceil(x.kazanc / 5));
    if (n) {
      cSayi.textContent = sayiYaz(son - x.kazanc); let yol = 0;
      for (let i = 0; i < n; i++) {
        let p: SVGSVGElement | null = null;
        akis.an(t + i * 42, (atla) => { if (atla) return; yol ||= cuzdan.getBoundingClientRect().left - para.getBoundingClientRect().left; p = jetonCiz('ucan'); p.style.setProperty('--x', `${yol}px`); p.style.animationDuration = `${UCUS}ms`; jeton.append(p); });
        akis.an(t + i * 42, (atla) => { p?.remove(); cSayi.textContent = sayiYaz(son - Math.round((x.kazanc * (n - 1 - i)) / n)); if (atla) return; a.odul('jetonSay', i); cuzdan.animate([{ transform: 'none' }, { transform: 'scale(1.16)' }, { transform: 'none' }], 110); }, UCUS);
      }
    }
    akis.basla(EN_COK, () => { ekran.classList.remove('oynar'); if (!calindi) x.sonSes(); yeniden.classList.add('geldi'); kartHazirla(v); });
  }
  return { ekran, odak: () => yeniden, goster };
}
