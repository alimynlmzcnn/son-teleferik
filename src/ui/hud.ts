import './hud.css';
import { TOPLAM } from '../track/parkur';
import type { KomboDurum, PuanOlay } from '../contracts/ilerleme';
import { M } from './dil';
import { el, ondalik, sayiYaz, sv } from './ortak';

export interface HudVeri {
  sarj: number; turbo: number; turboGuc: number; kombo: KomboDurum; jeton: number;
  hayalet: number | null; // sn, >0 oyuncu hayaletin önünde; null: hayalet yok
}

const SOZ = { halka: 'halka', koptu: 'zincir koptu' };
const UC = [0, 11.5, 23, 34.5]; // yayın kademe uçları: en alttan iki yana derece
const YARIK = 0.8; // komşu kademelerin arasındaki boşluğun yarısı (derece)
const PATLA = [1.2, 1.3, 1.5, 1.8], OMUR = [900, 1100, 1350, 1750]; // yazının ilk büyüklüğü ve ömrü (ms), seviyeye göre
const YAY = 'cubic-bezier(.2,.8,.3,1)';

/** Yalnız transform ile açılan dilim: kutu merkezde döner ve taşanı keser, içindeki çizim ters dönüp yerinde kalır. */
function dilimKur(cizim: Element, ...uc: HTMLElement[]) {
  const ters = el('div', 'st-ters', {}, cizim), don = el('div', 'st-don', {}, el('div', 'st-kes', {}, ters), ...uc); let son = NaN;
  return { kok: don, ac(aci: number) { const a = Math.round(aci * 2) / 2; if (a === son) return; son = a; don.style.transform = `rotate(${a}deg)`; ters.style.transform = `rotate(${-a}deg)`; } };
}
/** Ortada ince, uçlarda kalın yay parçası; merkez (0,0), açı aşağıdan sağa derece */
function bant(R: number, u: number, a0: number, a1: number): string {
  const ust: string[] = [], alt: string[] = [], n = Math.max(2, Math.round(Math.abs(a1 - a0) / 1.5));
  for (let i = 0; i <= n; i++) {
    const a = a0 + ((a1 - a0) * i) / n, k = (u * (0.5 + (0.6 * Math.abs(a)) / UC[3])) / 2, t = (a * Math.PI) / 180, x = Math.sin(t), y = Math.cos(t);
    ust.push(`${(x * (R - k)).toFixed(1)} ${(y * (R - k)).toFixed(1)}`); alt.unshift(`${(x * (R + k)).toFixed(1)} ${(y * (R + k)).toFixed(1)}`);
  }
  return `M${[...ust, ...alt].join('L')}Z`;
}
/** Bir kademenin iki yandaki parçası */
const kademeYolu = (R: number, u: number, k: number) => (k === 1 ? bant(R, u, YARIK - UC[1], UC[1] - YARIK) : bant(R, u, UC[k - 1] + YARIK, UC[k] - YARIK) + bant(R, u, YARIK - UC[k], -UC[k - 1] - YARIK));
/** Teleferik jetonu */
const jetonCiz = () => sv('svg', { viewBox: '0 0 24 24', class: 'st-jt-ikon' }, sv('circle', { cx: 12, cy: 12, r: 10.8 }), sv('circle', { cx: 12, cy: 12, r: 8.6, class: 'ic' }), sv('path', { d: 'M9.6 5.6h4.8M12 5.6v3.2M8.8 8.8h6.4q1.4 0 1.4 1.4v4.6q0 1.4-1.4 1.4H8.8q-1.4 0-1.4-1.4v-4.6q0-1.4 1.4-1.4z' }));

/** Sürüş göstergelerinin yeni bölümü: turbo yayı, kombo zinciri, jeton, hayalet farkı, puan yazıları. */
export function hudKur() {
  const azHareket = matchMedia('(prefers-reduced-motion: reduce)');
  /** Az harekette yalnız solma kalır. CSS yerine WAAPI: duraklatıp dönünce eski canlandırma baştan oynamaz. */
  const oynat = (e: Element, kareler: Keyframe[], duration: number, easing = 'linear') => e.animate(azHareket.matches ? kareler.map(({ transform, ...k }) => k) : kareler, { duration, easing });
  const yol = (sinif = '') => sv('path', sinif ? { class: sinif } : {}), svg = (...c: Node[]) => sv('svg', {}, ...c);

  // Turbo yayı ortadan iki yana büyür: kademe renkten önce genişlikten okunur
  const tTaban = yol('taban'), tYuva = yol('yuva'), tAkan = [0, 1].map(() => [1, 2, 3].map(() => yol('st-tb-akan'))), tDolu = [1, 2, 3].map((k) => yol(`dolu k${k}`)), tNabiz = yol(), tCakan = yol();
  const dilim = tAkan.map((p) => dilimKur(svg(...p), el('i', 'st-tb-uc'))), cakma = el('div', 'st-tb-cakma', {}, svg(tCakan));
  const gergi = el('div', 'st-tb-ic', {}, svg(tTaban, tYuva), el('div', 'st-tb-yan', {}, dilim[0].kok), el('div', 'st-tb-yan sol', {}, dilim[1].kok), svg(...tDolu), el('div', 'st-tb-nabiz', {}, svg(tNabiz)), cakma), yay = el('div', 'st-tb', {}, gergi);

  // Zincir: süre çemberi, içinde çarpan; yanında bekleyen puan ve halka sayısı
  const yarim = () => dilimKur(sv('svg', { viewBox: '0 -50 50 100' }, sv('path', { d: 'M0 -42A42 42 0 0 1 0 42', class: 'st-zn-sure' })));
  const cember = [yarim(), yarim()], zCarpan = el('b', 'st-zn-carpan st-rakam'), zPuan = el('b', 'st-zn-puan st-rakam'), zAdet = el('span', 'st-zn-adet st-rakam');
  const zHalka = el('div', 'st-zn-halka', {}, sv('svg', { viewBox: '-50 -50 100 100', class: 'st-zn-zemin' }, sv('circle', { r: 49 }), sv('circle', { r: 42, class: 'iz' })), el('div', 'st-zn-yari', {}, cember[0].kok), el('div', 'st-zn-yari sol', {}, cember[1].kok), zCarpan);
  const zincir = el('div', 'st-zn', {}, zHalka, el('div', 'st-zn-yazi', {}, zPuan, zAdet)), ucan = el('b', 'st-ucan st-rakam');

  // Puan yazıları: iki yer dönüşümlü kullanılır, ekranda hiç üçüncü yazı olmaz
  const sozKur = () => { const ad = el('span'), sayi = el('b', 'st-rakam'); return { p: el('p', 'st-soz', {}, ad, sayi), ad, sayi, a: null as Animation | null, sv: 0, bas: -1e9, olcek: 1 }; };
  const soz = [sozKur(), sozKur()], sozler = el('div', 'st-sozler', {}, soz[1].p, soz[0].p); let ana = 0;

  const jSayi = el('span', 'st-rakam'), jSimge = jetonCiz(), jeton = el('p', 'st-jt', {}, jSimge, jSayi), sSayi = el('b', 'st-rakam'), sSimge = jetonCiz(), seri = el('p', 'st-seri', {}, sSimge, sSayi);
  const hSayi = el('span', 'st-rakam'), hSoz = el('span', 'st-fark-soz'), hayalet = el('p', 'st-hy', {}, sv('svg', { viewBox: '0 0 27 21', class: 'st-hy-simge' }, sv('path', { d: 'M2.5 18.6H19q4.6 0 5.4-5.4M4.5 13.6h15M7 13.6v5M16 13.6v5', class: 'kizak' }), sv('path', { d: 'M6.2 11.6C6.2 7.4 8.2 6 11 6c3.2 0 4 2.4 5.6 5.6zM11.6 5.2a2.4 2.4 0 1 0-.1 0z' })), hSayi, hSoz);
  jeton.hidden = hayalet.hidden = true;
  const kok = el('div', 'st-hudek', { 'aria-hidden': 'true' }, yay, zincir, sozler, seri, jeton, hayalet, ucan);

  // Son yazılanlar
  let hal = 'yok', kademe = 0, sarjO = 0, turboO = 0, tepe = 1, gerilim = 0, vU = 16, olculu = 0;
  let zAcik = false, vHalka = 0, vCarpan = 0, vPuan = -1, vDar = false, vJeton = -1, seriN = 0, vFark = NaN;
  let zAnim: Animation | null = null, sAnim: Animation | null = null, uAnim: Animation | null = null;

  function olc() {
    const H = kok.clientHeight; if (!H) return;
    const u = parseFloat(getComputedStyle(kok).fontSize), R = H * 0.28, im = R * 1000 + u; if (im === olculu) return; olculu = im; vU = u;
    kok.style.setProperty('--vh', `${H / 100}px`);
    const hepsi = [1, 2, 3].map((k) => kademeYolu(R, u, k)); tDolu.forEach((p, i) => p.setAttribute('d', hepsi[i])); tTaban.setAttribute('d', bant(R, u, -UC[3], UC[3])); tYuva.setAttribute('d', hepsi.join('')); tNabiz.setAttribute('d', hepsi.join(''));
    for (const p of tAkan) p.forEach((y, i) => y.setAttribute('d', bant(R, u, i && UC[i] + YARIK, UC[i + 1] - YARIK)));
  }
  new ResizeObserver(olc).observe(kok);

  function turboYaz(v: HudVeri) {
    // Çizilen durum iki adımın arasıdır: bırakış karesinde şarj sıfıra inerken ara değerden geçer
    const h = v.sarj > 0.04 && v.sarj >= sarjO - 0.01 ? 'sarj' : v.turbo > 0 ? 'turbo' : 'yok', k = h === 'sarj' ? Math.min(3, Math.floor(v.sarj + 1e-4)) : h === 'turbo' ? v.turboGuc : 0;
    if (v.turbo > turboO) tepe = v.turbo;
    const firladi = h === 'turbo' && (hal !== 'turbo' || v.turbo > turboO + 0.05), doldu = h === 'sarj' && k > (hal === 'sarj' ? kademe : 0);
    sarjO = v.sarj; turboO = v.turbo;
    if (h !== hal) yay.dataset.hal = hal = h;
    if (h === 'yok') return;
    if (k !== kademe) yay.dataset.k = String(kademe = k);
    const aci = h === 'sarj' ? UC[k] + (UC[Math.min(3, k + 1)] - UC[k]) * (v.sarj - k) : (UC[k] * v.turbo) / tepe;
    dilim[0].ac(-aci); dilim[1].ac(-aci);
    // Doldukça aşağı gerilir, bırakınca kızağa doğru fırlar
    const g = h === 'sarj' ? Math.round((aci / UC[3]) * vU * 0.55 * 2) / 2 : 0; if (g !== gerilim) { gerilim = g; gergi.style.transform = g ? `translateY(${g}px)` : ''; }
    if (doldu) { tCakan.setAttribute('d', tDolu[k - 1].getAttribute('d') ?? ''); oynat(cakma, [{ opacity: 1 }, { opacity: 0 }], 300, 'ease-out'); oynat(gergi, [{ transform: `translateY(${g}px) scale(${1.06 + 0.04 * k})` }, { transform: `translateY(${g}px) scale(.985)`, offset: 0.6 }, { transform: `translateY(${g}px)` }], 260, 'ease-out'); }
    if (firladi) {
      tCakan.setAttribute('d', tDolu.slice(0, k).map((p) => p.getAttribute('d')).join('')); oynat(cakma, [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: `scale(${1.1 + 0.05 * k})` }], 340, 'cubic-bezier(.1,.7,.3,1)');
      oynat(gergi, [{ transform: `translateY(${(vU * 0.18 * k).toFixed(1)}px)` }, { transform: `translateY(${(-vU * (0.4 + 0.35 * k)).toFixed(1)}px)`, offset: 0.3, easing: 'ease-out' }, { transform: 'none' }], 300, 'ease-in');
    }
  }

  function zincirYaz(k: KomboDurum) {
    if (!k.halka) { if (zAcik) zincirKapat(); return; }
    if (!zAcik) { zAcik = true; zAnim?.cancel(); zincir.classList.remove('koptu'); zincir.classList.add('acik'); vHalka = vCarpan = 0; vPuan = -1; zAnim = oynat(zincir, [{ opacity: 0, transform: 'scale(.7)' }, { opacity: 1, transform: 'none' }], 140, 'ease-out'); }
    if (k.halka !== vHalka) { if (vHalka) oynat(zHalka, [{ transform: 'scale(1.22)' }, { transform: 'none' }], 260, YAY); vHalka = k.halka; zAdet.textContent = `${k.halka} ${SOZ.halka}`; }
    if (k.carpan !== vCarpan) { if (vCarpan && k.carpan > vCarpan) oynat(zCarpan, [{ transform: 'scale(1.7)' }, { transform: 'scale(.94)', offset: 0.55 }, { transform: 'none' }], 340, 'ease-out'); vCarpan = k.carpan; zCarpan.textContent = `×${k.carpan}`; zincir.style.setProperty('--c', String(Math.min(8, k.carpan) - 1)); zincir.dataset.c = k.carpan > 4 ? '3' : k.carpan > 1 ? '2' : '1'; }
    if (k.puan !== vPuan) { vPuan = k.puan; zPuan.textContent = sayiYaz(k.puan); }
    const gecen = (1 - Math.min(1, Math.max(0, k.kalan))) * 360; cember[0].ac(Math.min(180, gecen)); cember[1].ac(Math.max(0, gecen - 180));
    const dar = k.kalan < 0.3; if (dar !== vDar) { vDar = dar; zincir.classList.toggle('dar', dar); }
  }
  function zincirKapat() { zAcik = false; zincir.classList.remove('acik'); zAnim?.cancel(); }
  /** Puan zincirden toplam puana uçar, varınca toplam zıplar */
  function kasala(o: PuanOlay, koptu: boolean) {
    if (!zAcik) return;
    const b = zPuan.getBoundingClientRect(), k = kok.getBoundingClientRect(), hedef = kok.parentElement?.querySelector<HTMLElement>('.st-puan') ?? null, h = hedef?.getBoundingClientRect();
    zincirKapat(); if (koptu) { zAdet.textContent = SOZ.koptu; zincir.classList.add('koptu'); }
    const gorunur = { visibility: 'visible' };
    zAnim = koptu ? oynat(zincir, [{ ...gorunur, opacity: 1, transform: 'rotate(4deg)' }, { ...gorunur, opacity: 1, transform: 'translateY(6%) rotate(6deg)', offset: 0.6 }, { ...gorunur, opacity: 0, transform: 'translateY(70%) rotate(12deg)' }], 1000, 'ease-in') : oynat(zincir, [{ ...gorunur, opacity: 1, transform: 'none' }, { ...gorunur, opacity: 0, transform: 'scale(.8)' }], 200, 'ease-in');
    if (!o.puan || !h?.width) return;
    ucan.textContent = `+${sayiYaz(o.puan)}`; uAnim?.cancel();
    const x0 = b.left - k.left, y0 = b.top - k.top, x1 = h.left - k.left + (h.width - ucan.offsetWidth) / 2, y1 = h.top - k.top + (h.height - ucan.offsetHeight) / 2, yer = (x: number, y: number, s: number) => `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) scale(${s})`;
    uAnim = ucan.animate(azHareket.matches ? [{ opacity: 1, transform: yer(x0, y0, 1) }, { opacity: 0, transform: yer(x0, y0, 1) }] : [{ opacity: 1, transform: yer(x0, y0, 1), easing: 'ease-out' }, { opacity: 1, transform: yer(x0, y0 - b.height * 0.7, 1.25), offset: 0.3, easing: 'cubic-bezier(.6,0,.9,.6)' }, { opacity: 0.85, transform: yer(x1, y1, 0.8) }], 620);
    uAnim.onfinish = () => { if (hedef) oynat(hedef, [{ transform: 'scale(1.25)', opacity: 0.6 }, { transform: 'none', opacity: 1 }], 300, YAY); };
  }

  function sozYaz(o: PuanOlay) {
    const e = soz[ana], n = soz[ana ^ 1], simdi = performance.now(), v = Math.min(3, Math.max(0, Math.round(o.seviye))), az = azHareket.matches, dik = kok.clientWidth < kok.clientHeight;
    const yasiyor = e.a?.playState === 'running', kucuk = yasiyor && e.sv > v && simdi - e.bas < 700; // güçlü yazı okunmadan zayıfı yerini almaz, üstüne küçük gelir
    if (kucuk && dik) return; // dikeyde üstte yer yok; puanı zincirde zaten görünür
    const m = /^(.*\S)\s\+(\d+)$/.exec(o.metin); n.a?.cancel(); n.ad.textContent = m ? m[1] : o.metin; n.sayi.textContent = m ? `+${sayiYaz(+m[2])}` : ''; n.p.dataset.sv = String(v); n.sv = v; n.bas = simdi;
    const k = (n.olcek = Math.min(1, sozler.clientWidth / (n.p.offsetWidth || 1))), ms = OMUR[v], T = (y: number, s: number) => `translateY(${y.toFixed(1)}px) scale(${s.toFixed(3)})`;
    const ust = (x: typeof e) => -x.p.offsetHeight * x.olcek - (x.sv === 3 ? vU * 0.6 : 0); // eğik biletin üst köşesi de boş kalsın
    if (kucuk) {
      const y = ust(e), s = k * 0.85;
      n.a = n.p.animate([{ opacity: 0, transform: T(y, az ? s : s * 0.6) }, { opacity: 1, transform: T(y, s), offset: 0.14 }, { opacity: 1, transform: T(y, s), offset: 0.75 }, { opacity: 0, transform: T(y, s) }], 850); return;
    }
    if (yasiyor) { const y = dik ? 0 : ust(n), s = e.olcek, z = dik ? s : s * 0.7; e.a!.cancel(); e.a = e.p.animate([{ opacity: dik ? 0.5 : 1, transform: az ? T(y, z) : T(0, s) }, { opacity: dik ? 0 : 0.85, transform: T(y, z), offset: 0.25 }, { opacity: 0, transform: T(y, z) }], 520); }
    const p = az ? 1 : PATLA[v];
    n.a = n.p.animate([{ opacity: 0, transform: T(0, k * p) }, { opacity: 1, transform: T(0, k * (az ? 1 : 0.96)), offset: 110 / ms }, { opacity: 1, transform: T(0, k), offset: 190 / ms }, { opacity: 1, transform: T(0, k), offset: 1 - 200 / ms }, { opacity: 0, transform: T(0, k) }], ms); ana ^= 1;
  }

  function jetonYaz(j: number) {
    if (j === vJeton) return;
    const artis = vJeton < 0 ? 0 : j - vJeton; vJeton = j; jSayi.textContent = sayiYaz(j); jeton.hidden = !j;
    if (artis <= 0) return;
    const b = 1.2 + Math.min(0.35, artis * 0.03), cevir = [{ transform: 'scaleX(.1)' }, { transform: 'none' }];
    oynat(jeton, [{ transform: `translateY(-14%) scale(${b})` }, { transform: 'none' }], 240, YAY); oynat(jSimge, cevir, 200, 'ease-out');
    seriN += artis; sSayi.textContent = `+${seriN}`; sAnim?.cancel();
    sAnim = oynat(seri, [{ opacity: 1, transform: `scale(${b})` }, { opacity: 1, transform: 'none', offset: 0.13 }, { opacity: 1, transform: 'none', offset: 0.8 }, { opacity: 0, transform: 'none' }], 1500); sAnim.onfinish = () => { seriN = 0; }; oynat(sSimge, cevir, 200, 'ease-out');
  }

  function hayaletYaz(h: number | null) {
    if (h === null) { if (!hayalet.hidden) { hayalet.hidden = true; vFark = NaN; } return; }
    if (Math.abs(h - vFark) < 0.07) return; // ondalık sınırında titremesin
    const f = Math.round(h * 10) / 10, once = vFark; vFark = f; hayalet.hidden = false;
    hSayi.textContent = f ? `${f > 0 ? '+' : '−'}${ondalik(f)} ${M.surus.saniye}` : ''; hSoz.textContent = f ? (f > 0 ? M.surus.onde : M.surus.geride) : M.surus.basabas; hayalet.classList.toggle('onde', f > 0);
    if (once * f < 0 || (f && !once)) oynat(hayalet, [{ transform: 'scale(1.3)' }, { transform: 'none' }], 320, YAY);
  }

  // Son 300 m'de yarış başa başken kabin farkı büyür, her yarım saniyelik değişimde bir atar
  let yakin = false, atis = 0, atim: Animation | null = null;
  function sonDuzluk(fark: number, s: number) {
    const y = s > TOPLAM - 300 && Math.abs(fark) <= (yakin ? 5.5 : 5); // 5 sn sınırında titremesin
    if (y !== yakin) { yakin = y; atis = fark; kok.classList.toggle('son', y); return; }
    if (!y || Math.abs(fark - atis) < 0.5) return;
    atis = fark; const hedef = kok.parentElement?.querySelector('.st-fark');
    if (hedef && !azHareket.matches) { atim?.cancel(); atim = hedef.animate([{ transform: 'translateX(-50%) scale(1.55)' }, { transform: 'translateX(-50%) scale(1.35)' }], { duration: 220, easing: 'ease-out' }); }
  }

  return {
    kok,
    guncelle(v: HudVeri, fark: number, s: number) { if (!olculu) olc(); sonDuzluk(fark, s); turboYaz(v); zincirYaz(v.kombo); jetonYaz(v.jeton); hayaletYaz(v.hayalet); },
    olay(o: PuanOlay) { if (o.tur === 'komboBitti' || o.tur === 'komboDustu') kasala(o, o.tur === 'komboDustu'); else if (o.metin) sozYaz(o); },
    sifirla() {
      for (const a of kok.getAnimations({ subtree: true })) a.cancel();
      atim?.cancel(); yakin = false; kok.classList.remove('son'); zincirKapat(); yay.dataset.hal = hal = 'yok'; yay.dataset.k = '0'; kademe = sarjO = turboO = gerilim = seriN = 0; gergi.style.transform = ''; tepe = 1; vJeton = -1; vFark = NaN; jeton.hidden = hayalet.hidden = true;
    },
  };
}
