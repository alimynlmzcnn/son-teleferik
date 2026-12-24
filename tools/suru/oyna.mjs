// Oynatma takımı: node tools/suru/oyna.mjs <cikti> --senaryo ad[,ad] [seçenekler]. Kullanım: tools/suru/oyna.md
// Oyun durumunu karar vermek için okur; eylem hep gerçek tuş, dokunma ya da taklit oyun koludur.
import { chromium } from 'playwright';
import { existsSync, mkdirSync, readFileSync } from 'node:fs';

const arg = process.argv.slice(2);
const sec = (n, v) => { const i = arg.indexOf('--' + n); if (i < 0) return v; return arg.splice(i, 2)[1]; };
const bayrak = (n) => { const i = arg.indexOf('--' + n); if (i < 0) return false; arg.splice(i, 1); return true; };
const gl = bayrak('gl'), gercekSon = bayrak('tam-kos');
const cihazAdi = sec('cihaz', 'klavye'), ekran = sec('ekran', cihazAdi === 'dokun' ? '844x390' : '1280x720'), bolum = sec('bolum', 'orman'), k = sec('k', 'orta'), kayitArg = sec('kayit', ''), senaryolar = sec('senaryo', 'ilk-kosu'), kalanM = +sec('kisa', 45), sinirSn = +sec('sinir', 58);
const cikti = arg[0] ?? 'goruntu/oyna';
const [EN, BOY] = ekran.split('x').map(Number);
const MODLAR = ['zirve', 'orman', 'koy', 'sehir', 'tam'];
const TABAN = `http://localhost:${process.env.PORT ?? 5199}/`;
const SORGU = `?k=${k}${gl ? '&gl=1' : ''}`;
const ONEK = 'son-teleferik:1:';
const bekle = (ms) => new Promise((c) => setTimeout(c, ms));
const kayit = kayitArg ? JSON.parse(existsSync(kayitArg) ? readFileSync(kayitArg, 'utf8') : kayitArg) : null;
if (!MODLAR.includes(bolum)) { console.log(JSON.stringify({ gecti: false, nedenler: ['bilinmeyen bölüm: ' + bolum] })); process.exit(2); }
mkdirSync(cikti, { recursive: true });

class Kaldi extends Error {}
const kal = (m) => { throw new Kaldi(m); };

/* ---------- sayfaya önceden konan kod ---------- */
function onKod({ kayit, ONEK, ham, kol }) {
  // Kayıt yalnız ilk açılışta yazılır: yeniden yüklemede oyunun yazdığı kalır
  if (!sessionStorage.getItem('oyna')) { sessionStorage.setItem('oyna', '1'); for (const [a, v] of Object.entries(kayit ?? {})) localStorage.setItem(ONEK + a, ham ? String(v) : JSON.stringify(v)); }
  window.__PANO = null;
  try { Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: (t) => { window.__PANO = t; return Promise.resolve(); } } }); } catch { /* yoksa meydan senaryosu bildirir */ }
  if (!kol) return;
  const p = { id: 'taklit kol', index: 0, connected: true, mapping: 'standard', timestamp: 0, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, touched: false, value: 0 })), okuma: 0, vibrationActuator: { playEffect: () => Promise.resolve('complete'), reset: () => Promise.resolve('complete') } };
  window.__KOL = p; navigator.getGamepads = () => { p.okuma++; return [p, null, null, null]; };
}

/* ---------- cihazlar ---------- */
const TUS = { sag: 'ArrowRight', sol: 'ArrowLeft', kapan: 'ArrowUp', fren: 'ArrowDown', kay: 'Space' };
function klavye(o) {
  const tut = new Set(), p = () => o.p;
  const bas = async (t, a) => { if (tut.has(t) === a) return; a ? tut.add(t) : tut.delete(t); await (a ? p().keyboard.down(t) : p().keyboard.up(t)); };
  return {
    async sur(g) { await bas(TUS.sag, g.yon > 0.15); await bas(TUS.sol, g.yon < -0.15); await bas(TUS.kapan, !!g.kapan); await bas(TUS.fren, !!g.fren); await bas(TUS.kay, !!g.kay); },
    async birak() { for (const t of [...tut]) await bas(t, false); },
    async eylem(e) { await p().keyboard.press({ kay: 'Space', yeniden: 'KeyR', duraklat: 'Escape', bolumSec: 'KeyN' }[e]); },
    /** Odağı Tab ile gezdirip Enter'a basar */
    async dugme(rx) { for (let i = 0; i < 90; i++) { if (await odakta(o.p, rx)) { await p().keyboard.press('Enter'); return; } await p().keyboard.press('Tab'); } kal(`klavye ile "${rx}" düğmesine odak gelmiyor`); },
    async bolum(m) { for (let i = 0; i < 8; i++) { const s = await o.p.evaluate(() => [...document.querySelectorAll('.st-m-bolum')].findIndex((b) => b.getAttribute('aria-checked') === 'true')), h = MODLAR.indexOf(m); if (s === h) return; await p().keyboard.press(s < h ? 'ArrowDown' : 'ArrowUp'); await bekle(120); } kal('klavye ile bölüm seçilemedi: ' + m); },
  };
}
function kol(o) {
  const ayarla = (b, x) => o.p.evaluate(([b, x]) => { const k = window.__KOL; for (const [i, v] of Object.entries(b)) k.buttons[i] = { pressed: v, touched: v, value: v ? 1 : 0 }; if (x !== null) k.axes[0] = x; k.timestamp = performance.now(); }, [b, x]);
  // Basış, oyun iki kez okuyana kadar tutulur; yavaş karede kaybolmaz
  const okunsun = async () => { const n = await o.p.evaluate(() => window.__KOL.okuma); await o.p.waitForFunction((n) => window.__KOL.okuma >= n + 2, n, { timeout: 4000 }).catch(() => kal('oyun kolu okunmuyor')); };
  const tikla = async (i) => { await ayarla({ [i]: true }, null); await okunsun(); await ayarla({ [i]: false }, null); await okunsun(); };
  return {
    async sur(g) { await ayarla({ 0: !!g.kay, 7: !!g.kapan, 6: !!g.fren }, g.yon); },
    async birak() { await ayarla({ 0: false, 7: false, 6: false }, 0); await okunsun(); },
    async eylem(e) { await tikla({ kay: 0, yeniden: 2, duraklat: 9, bolumSec: 8 }[e]); },
    async dugme(rx) { for (let i = 0; i < 50; i++) { if (await odakta(o.p, rx)) { await tikla(0); return; } await tikla(13); } kal(`oyun kolu ile "${rx}" düğmesine odak gelmiyor`); },
    async bolum(m) { for (let i = 0; i < 8; i++) { const s = await o.p.evaluate(() => [...document.querySelectorAll('.st-m-bolum')].findIndex((b) => b.getAttribute('aria-checked') === 'true')), h = MODLAR.indexOf(m); if (s === h) return; await tikla(s < h ? 13 : 12); } kal('oyun kolu ile bölüm seçilemedi: ' + m); },
  };
}
function dokun(o) {
  const parmak = new Map(); // id -> {x, y}
  const gonder = (type) => o.cdp.send('Input.dispatchTouchEvent', { type, touchPoints: [...parmak].map(([id, q]) => ({ id, x: q.x, y: q.y })) });
  const indir = async (id, q) => { parmak.set(id, q); await gonder('touchStart'); };
  const kaldir = async (id) => { if (!parmak.delete(id)) return; await gonder(parmak.size ? 'touchMove' : 'touchEnd'); };
  const yer = (s) => o.p.evaluate((s) => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); if (!r.width || getComputedStyle(e).visibility === 'hidden') return null; const x = r.x + r.width / 2, y = r.y + r.height / 2, u = document.elementFromPoint(x, y); return { x, y, w: r.width, kapali: !(u && (u === e || e.contains(u))) }; }, s);
  const dokunus = async (x, y) => { await indir(9, { x, y }); await bekle(60); await kaldir(9); await bekle(80); };
  const D = {
    async sur(g) {
      for (const [id, ad, s] of [[2, 'kapan', '.st-d-kapan'], [3, 'kay', '.st-d-kay']]) {
        if (!!g[ad] === parmak.has(id)) continue;
        if (!g[ad]) { await kaldir(id); continue; }
        const q = await yer(s); if (!q) kal(`dokunmatik "${ad}" düğmesi görünmüyor`); await indir(id, q);
      }
      if (Math.abs(g.yon) < 0.05) { await kaldir(1); return; }
      if (!parmak.has(1)) { const q = await yer('.st-yon-alani'); if (!q) kal('dokunmatik yön alanı görünmüyor'); o.yonX = q.x; await indir(1, { x: q.x, y: q.y }); }
      parmak.get(1).x = o.yonX + g.yon * 62; await gonder('touchMove');
    },
    async birak() { if (!parmak.size) return; parmak.clear(); await gonder('touchEnd'); },
    async eylem(e) {
      await D.birak(); const d = await durum(o.p);
      if (e === 'kay') { const q = await yer(d === 'surus' ? '.st-d-kay' : d === 'kaza' ? '.st-kaza .st-ipucu' : '.st-sahne .st-gec'); if (!q) kal(`dokunmatikte "kay/devam/geç" düğmesi yok (${d})`); await dokunus(q.x, q.y); return; }
      if (e === 'duraklat') { if (d === 'duraklat') return D.dugme('Devam et'); const q = await yer('.st-dur'); if (!q) kal('dokunmatik duraklat düğmesi yok'); await dokunus(q.x, q.y); return; }
      if (e === 'yeniden') { if (d === 'kaza') { const q = await yer('.st-kaza .st-ipucu + .st-ipucu'); if (!q) kal('kazada dokunmatik "baştan" yok'); await dokunus(q.x, q.y); return; } if (d === 'sonuc') return D.dugme('Bir daha'); if (d === 'surus') await D.eylem('duraklat'); return D.dugme('Baştan başla'); }
      kal('dokunmatik eylem yok: ' + e);
    },
    async dugme(rx) {
      const q = await o.p.evaluate((rx) => { const e = [...document.querySelectorAll('.st-ekran:not([hidden]) button')].find((b) => !b.hidden && b.offsetParent && new RegExp(rx).test(b.textContent)); if (!e) return null; e.scrollIntoView({ block: 'nearest' }); const r = e.getBoundingClientRect(), x = r.x + r.width / 2, y = r.y + r.height / 2, u = document.elementFromPoint(x, y); return { x, y, kapali: !(u && (u === e || e.contains(u))), dis: x < 0 || y < 0 || x > innerWidth || y > innerHeight }; }, rx);
      if (!q) kal(`"${rx}" düğmesi ekranda yok`); if (q.dis || q.kapali) kal(`"${rx}" düğmesine dokunulamıyor (${q.dis ? 'ekran dışında' : 'üstü kapalı'})`);
      await dokunus(q.x, q.y);
    },
    async bolum(m) { await D.dugme(`^${{ zirve: 'Zirve', orman: 'Orman', koy: 'Köy Yolu', sehir: 'Şehir', tam: 'Tam İniş' }[m]}$`); },
  };
  return D;
}
const odakta = (p, rx) => p.evaluate((rx) => { const e = document.activeElement; return !!e && e.tagName === 'BUTTON' && !!e.offsetParent && new RegExp(rx).test(e.textContent); }, rx);
const durum = (p) => p.evaluate(() => OYUN.durum);

/* ---------- oyun yardımcıları ---------- */
function oturum(b, s) {
  const o = { b, p: null, ctx: null, cdp: null, s, konsol: new Map(), uyari: new Map(), sureler: {}, goruntu: [], kestirme: [], notlar: [], n: 0, yuklemeMs: 0 };
  const yaz = (m, l) => m.set(l, (m.get(l) ?? 0) + 1);
  o.ac = async ({ adres = TABAN + SORGU, kayit: ky = kayit, ham = false, yeni = true } = {}) => {
    if (yeni) {
      await o.ctx?.close();
      o.ctx = await b.newContext({ viewport: { width: EN, height: BOY }, hasTouch: cihazAdi === 'dokun', isMobile: cihazAdi === 'dokun' });
      await o.ctx.addInitScript(onKod, { kayit: ky, ONEK, ham, kol: cihazAdi === 'kol' });
      o.p = await o.ctx.newPage(); o.cdp = await o.ctx.newCDPSession(o.p);
      o.p.on('console', (m) => { if (m.type() === 'error') yaz(o.konsol, m.text().slice(0, 200)); else if (m.type() === 'warning') yaz(o.uyari, m.text().slice(0, 160)); });
      o.p.on('pageerror', (e) => yaz(o.konsol, 'HATA ' + e.message.slice(0, 200)));
    }
    const t = Date.now(); await (adres ? o.p.goto(adres) : o.p.reload());
    await o.p.waitForFunction(() => window.HAZIR === true && window.OYUN?.durum === 'menu', null, { timeout: 40000 }).catch(() => kal('oyun 40 sn içinde menüye gelmedi'));
    o.yuklemeMs += Date.now() - t; o.sureler[o.sureler.yukleme === undefined ? 'yukleme' : 'yenidenYukleme'] = Date.now() - t;
    await o.p.evaluate(async () => {
      const [P, K, J, R] = await Promise.all(['/src/track/parkur.ts', '/src/sim/kosu.ts', '/src/sim/jeton.ts', '/src/track/rampa.ts'].map((u) => import(u)));
      window.__O = { P, K, J, R };
    });
  };
  o.cek = async (ad) => { const y = `${cikti}/${o.s}-${cihazAdi}-${String(++o.n).padStart(2, '0')}-${ad}.png`; await o.p.screenshot({ path: y }); o.goruntu.push(y); };
  o.C = { klavye, dokun, kol }[cihazAdi](o);
  /** Koşul sağlanana kadar bekler; geçen ms'yi döndürür */
  o.kosul = async (f, a, ms, neden) => { const t = Date.now(); await o.p.waitForFunction(f, a, { timeout: ms, polling: 'raf' }).catch(() => kal(neden)); return Date.now() - t; };
  o.durumBekle = (d, ms = 5000) => o.kosul((d) => d.includes(OYUN.durum), [].concat(d), ms, `durum "${[].concat(d).join('/')}" olmadı`);
  /** Menüden (ya da verilen eylemle) sürüşe: açılışı atlar, ilk hareketi verir */
  o.basla = async (m = bolum, ac) => {
    if (ac) await ac(); else { await o.C.bolum(m); await o.C.dugme('^Kay$'); }
    await o.durumBekle(['surus', 'acilis']); if (await durum(o.p) === 'acilis') { await bekle(400); await o.C.eylem('kay'); await o.durumBekle('surus'); }
    await bekle(250);
  };
  o.kalkis = async () => { const t = Date.now(); await o.C.sur({ yon: 0, kay: cihazAdi === 'dokun', kapan: cihazAdi !== 'dokun' }); await o.kosul(() => OYUN.sim.d.basladi && OYUN.sim.d.hiz > 0.5, null, 5000, 'girdi verildi ama kızak kalkmadı'); o.sureler.kalkis ??= Date.now() - t; await o.C.birak(); };
  /** Yolu izleyen sürücü. kip: duz | jeton | turbo | numara | kaza. bit(durum) true dönünce ya da süre dolunca durur. */
  o.sur = async (sn, { kip = 'duz', bit, kazaDevam = true } = {}) => {
    const son = Date.now() + sn * 1000; let v;
    while (Date.now() < son) {
      v = await o.p.evaluate((kip) => {
        const d = OYUN.sim.d, { P, J } = window.__O, L = 6 + d.hiz * 0.7; let u = 0;
        if (kip === 'jeton') { const j = J.jetonlar().find((j) => j.s > d.s + 2 && !OYUN.jeton.alinan[j.no]); if (j && j.s - d.s < 40) u = j.u; }
        const h = P.yandan(Math.min(d.s + L, P.TOPLAM + 60), u); let a = Math.atan2(h.x - d.x, -(h.z - d.z)) - d.hareketYonu; a = Math.atan2(Math.sin(a), Math.cos(a));
        let yon = Math.abs(a) > 0.05 ? Math.max(-1, Math.min(1, a * 6)) : 0, kay = false; const fren = d.hiz > 19 && Math.abs(a) > 0.3;
        if (kip === 'kaza') yon = d.hiz > 10 ? 1 : 0; // yavaşlayınca toparlanır, hızla engele girer
        if (kip === 'turbo') { const w = (window.__W ??= { t: 0 }); if (d.kaymaYonu) { kay = d.sarj < 1 && d.t - w.t < 1.6 && Math.abs(d.u) < P.yolda(d.s).en / 2 - 0.9; if (kay) yon = d.kaymaYonu * (a * d.kaymaYonu > 0 ? 1 : 0.35); } else if (d.turbo <= 0 && d.hiz > 7 && Math.abs(yon) > 0.3 && d.t - w.t > 2) { kay = true; w.t = d.t; yon = Math.sign(yon); } }
        if (kip === 'numara' && d.havada) { const w = (window.__W ??= { y: 1 }); kay = Math.abs(d.donus) < Math.PI * 1.85; yon = kay ? w.y ?? 1 : 0; }
        return { durum: OYUN.durum, s: d.s, t: d.t, hiz: d.hiz, sarj: d.sarj, turbo: d.turbo, turboGuc: d.turboGuc, havada: d.havada, havaSuresi: d.havaSuresi, donus: d.donus, jeton: OYUN.jeton.toplam, yon, kay, fren, kapan: (kip === 'duz' && d.hiz < 9) || kip === 'kaza' };
      }, kip);
      if (bit && (await bit(v))) break;
      if (v.durum === 'surus') await o.C.sur(v);
      else if (v.durum === 'kaza' && kazaDevam) { await o.C.birak(); await bekle(450); await o.C.eylem('kay'); await o.durumBekle('surus'); o.notlar.push(`yolda kaza s=${Math.round(v.s)}`); }
      else if (v.durum === 'son') { await o.C.birak(); await bekle(300); await o.C.eylem('kay'); await bekle(300); }
      else break;
      await bekle(30);
    }
    await o.C.birak(); return v;
  };
  /** Kestirme: kızağı parkurun s noktasına taşır (sim yeniden kurulur, o ana kadarki puan ve jeton kalır) */
  o.tasi = async (s, hiz = 13, ad = '') => {
    const r = await o.p.evaluate(([s, hiz]) => { const O = OYUN, K = window.__O.K, a = K.baslangic(O.mod), b = K.bitisS(O.mod), h = Math.max(a, Math.min(b - 8, s)), t = Math.max(1, (O.kabin.sure * (h - a)) / (b - a) * 0.9); O.hazirla(O.mod, h, hiz, t); O.puan.konum(h); O.tk.sifirla(); window.__W = undefined; return Math.round(h); }, [s, hiz]);
    o.kestirme.push(`${ad || 'taşıma'} s=${r}`);
  };
  /** Bitişe gider, sonuç ekranını bekler; bitiş süresini döndürür */
  o.bitir = async (kalan = kalanM) => {
    if (!gercekSon) { const b = await o.p.evaluate(() => window.__O.K.bitisS(OYUN.mod)); await o.tasi(b - kalan, 13, `bitişe ${kalan} m kala`); }
    const t = Date.now(); await o.sur(gercekSon ? 240 : 30, { bit: (v) => v.durum === 'sonuc' });
    if (await durum(o.p) !== 'sonuc') kal('sonuç ekranı gelmedi'); o.sureler.bitiseKadar = Date.now() - t; await bekle(500);
  };
  o.kayitlar = () => o.p.evaluate((ON) => Object.fromEntries(Object.keys(localStorage).filter((a) => a.startsWith(ON)).map((a) => [a.slice(ON.length), localStorage.getItem(a)])), ONEK);
  o.metin = () => o.p.evaluate(() => [...document.querySelectorAll('.st-ekran:not([hidden])')].map((e) => e.innerText).join(' ').replace(/\s+/g, ' '));
  return o;
}

/* ---------- senaryolar ---------- */
// Atölye ve Günün inişi ilk bitişten sonra görünür
const INDI = { rekor: { zirve: { sure: 90, puan: 100, kaza: 0, kazandi: true } } };
const S = {
  async 'ilk-kosu'(o) {
    await o.ac({ kayit: null }); await o.cek('menu'); await o.basla(); await o.cek('baslamadan'); await o.kalkis();
    await o.sur(6); await o.cek('surus'); await o.bitir(); await o.cek('sonuc');
    if (!(await o.kayitlar()).rekor) kal('ilk bitişten sonra rekor kaydı yok');
  },
  async tekrar(o) {
    await o.ac(); await o.basla(); const sureler = [];
    const sifirda = () => o.kosul(() => OYUN.durum === 'surus' && !OYUN.sim.d.basladi && OYUN.sim.d.t === 0, null, 4000, 'R/yeniden sonrası koşu sıfırlanmadı');
    for (let i = 1; i <= 3; i++) {
      await o.kalkis(); if (i < 3) await o.sur(3); else { await o.bitir(); await o.cek('sonuc'); }
      const once = await durum(o.p), t = Date.now(); await o.C.eylem('yeniden'); await sifirda().catch(() => kal(`"yeniden" girdisi ${once} ekranında koşuyu baştan başlatmadı (${i}. koşu)`)); sureler.push(Date.now() - t); await bekle(250);
    }
    o.sureler.yenidenBaslat = sureler; await o.cek('ucuncu-sonrasi');
  },
  async turbo(o) {
    await o.ac(); await o.basla(); await o.kalkis(); const a = await o.p.evaluate(() => window.__O.K.baslangic(OYUN.mod)); await o.tasi(a + 140, 14, 'virajlı kesim');
    let dolu = 0, acik = null, cekildi = false;
    await o.sur(30, { kip: 'turbo', bit: async (v) => { if (v.sarj >= 1 && !dolu) { dolu = 1; await o.cek('sarj'); } if (v.turbo > 0 && !acik) acik = v; if (acik && !cekildi) { cekildi = true; await o.cek('turbo'); } return !!acik; } });
    if (!dolu && !acik) kal('30 sn kaymada turbo şarjı 1 olmadı'); if (!acik) kal('şarj doldu ama turbo ateşlenmedi');
    o.olcum = { turboGuc: acik.turboGuc, turboSn: +acik.turbo.toFixed(2) };
  },
  async numara(o) {
    await o.ac(); await o.basla(); await o.kalkis();
    const r = await o.p.evaluate(() => { const K = window.__O.K, a = K.baslangic(OYUN.mod), b = K.bitisS(OYUN.mod); return window.__O.R.RAMPALAR.filter((r) => r.s > a + 60 && r.s < b).slice(0, 4).map((r) => r.s); });
    const yerler = r.length ? r.map((s) => s - 35) : [null]; if (!r.length) o.notlar.push('bu bölümde rampa yok; arazide hava aranıyor');
    let enHava = 0, oldu = false, cekildi = false;
    for (const s of yerler) {
      if (s !== null) await o.tasi(s, 17, 'rampa öncesi');
      await o.sur(s !== null ? 6 : 12, { kip: 'numara', bit: async (v) => { if (v.havada) enHava = Math.max(enHava, v.havaSuresi); if (v.havada && Math.abs(v.donus) > 2 && !cekildi) { cekildi = true; await o.cek('havada'); } oldu ||= v.turbo > 0 && v.turboGuc > 0; return oldu; } });
      if (oldu) break;
    }
    o.olcum = { rampa: r.length, enHavaSn: +enHava.toFixed(2) }; await o.cek('inis');
    if (!oldu) kal(`numara tamamlanamadı (rampa ${r.length}, en uzun hava ${enHava.toFixed(2)} sn)`);
  },
  async jeton(o) {
    await o.ac(); await o.basla(); await o.kalkis();
    const s = await o.p.evaluate(() => { const a = window.__O.K.baslangic(OYUN.mod); return window.__O.J.jetonlar().find((j) => j.s > a + 90)?.s; });
    if (!s) kal('jeton listesi boş'); await o.tasi(s - 30, 12, 'jeton dizisi öncesi'); let cekildi = false;
    const v = await o.sur(20, { kip: 'jeton', bit: async (v) => { if (v.jeton >= 2 && !cekildi) { cekildi = true; await o.cek('toplarken'); } return v.jeton >= 8; } });
    o.olcum = { jeton: v.jeton }; if (v.jeton < 3) kal(`20 sn'de yalnız ${v.jeton} jeton toplandı`);
  },
  async 'kaza-don'(o) {
    await o.ac(); await o.basla(); await o.kalkis(); await o.sur(4);
    await o.sur(20, { kip: 'kaza', kazaDevam: false, bit: (v) => v.durum === 'kaza' });
    if (await durum(o.p) !== 'kaza') kal('yoldan çıkınca kaza olmadı'); await bekle(800); await o.cek('kaza'); const t0 = await o.p.evaluate(() => OYUN.sim.d.t);
    const t = Date.now(); await o.C.eylem('kay'); await o.durumBekle('surus'); o.sureler.kazadanDonus = Date.now() - t; o.sureler.donusHazirlik = +(await o.p.evaluate(() => window.DONUS_MS ?? -1)).toFixed(1);
    await bekle(400); await o.cek('donus'); if (await o.p.evaluate((t0) => OYUN.kn > window.__O.K.baslangic(OYUN.mod) && OYUN.sim.d.t < t0 - 0.5, t0)) o.notlar.push('kontrol noktasından dönüşte yarış saati geri gitti');
    await o.sur(3);
  },
  async duraklat(o) {
    await o.ac(); await o.basla(); await o.kalkis(); await o.sur(3);
    await o.C.eylem('duraklat'); await o.durumBekle('duraklat'); const a = await o.p.evaluate(() => [OYUN.sim.d.t, OYUN.sim.d.s]); await bekle(1200); await o.cek('duraklat');
    const b = await o.p.evaluate(() => [OYUN.sim.d.t, OYUN.sim.d.s]); if (a[0] !== b[0] || a[1] !== b[1]) kal('duraklatmada simülasyon ilerliyor');
    await o.C.eylem('duraklat'); await o.durumBekle('surus'); await o.kosul((t) => OYUN.sim.d.t > t + 0.5, b[0], 4000, 'devam sonrası saat ilerlemiyor');
    await o.C.eylem('duraklat'); await o.durumBekle('duraklat'); await o.C.dugme('^Baştan başla$'); await o.kosul(() => OYUN.durum === 'surus' && OYUN.sim.d.t === 0, null, 4000, '"Baştan başla" koşuyu sıfırlamadı');
    await o.C.eylem('duraklat'); await o.durumBekle('duraklat'); await o.C.dugme('^Bölüm seç$'); await o.durumBekle('menu'); await o.cek('menu');
  },
  async 'atolye-al'(o) {
    const ky = kayit ?? { atolye: { jeton: 2000 }, ...INDI }; if (!kayit) o.kestirme.push('kayda 2000 jeton yazıldı');
    await o.ac({ kayit: ky }); await o.C.dugme('^Atölye$'); await o.kosul(() => !document.querySelector('.st-atolye').hidden, null, 4000, 'atölye açılmadı'); await bekle(500); await o.cek('atolye');
    const once = await o.p.evaluate(() => OYUN.atolye.jeton); await o.C.dugme('^Nane'); await bekle(500);
    const r = await o.p.evaluate(() => ({ jeton: OYUN.atolye.jeton, boya: OYUN.atolye.secim.boya })); await o.cek('alindi');
    if (r.boya !== 'nane') kal(`Nane alınamadı (jeton ${once}, seçili boya ${r.boya})`); if (!(r.jeton < once)) kal('eşya takıldı ama jeton düşmedi');
    await o.C.dugme('^Tamam$'); await o.durumBekle('menu'); await o.ac({ yeni: false, adres: null });
    const y = await o.p.evaluate(() => ({ jeton: OYUN.atolye.jeton, boya: OYUN.atolye.secim.boya })); if (y.boya !== r.boya || y.jeton !== r.jeton) kal('yeniden yükleyince alışveriş kayboldu');
    o.olcum = { jetonOnce: once, jetonSonra: r.jeton }; await o.basla(); await o.cek('surus');
  },
  async gunluk(o) {
    await o.ac({ kayit: INDI }); await o.cek('menu'); await o.basla(null, () => o.C.dugme('Günün inişi'));
    const g = await o.p.evaluate(() => OYUN.gunluk && { gun: OYUN.gunluk.gun, mod: OYUN.mod, tanim: OYUN.gunluk.tanim }); if (!g) kal('günün inişi düğmesi günlük koşu başlatmadı');
    await o.cek('gunluk-surus'); await o.kalkis(); await o.sur(3);
    await o.C.eylem('yeniden'); await o.kosul(() => OYUN.durum === 'surus' && OYUN.sim.d.t === 0, null, 4000, 'yeniden sıfırlamadı'); if (!(await o.p.evaluate(() => !!OYUN.gunluk))) kal('R günlük koşuyu olağan koşuya çevirdi');
    await o.kalkis(); await o.bitir(); await o.cek('sonuc'); const ky = JSON.parse((await o.kayitlar()).gunluk ?? 'null'); if (!ky || ky.gun !== g.gun) kal('günlük kayıt yazılmadı'); o.olcum = { ...g, seri: ky.seri };
  },
  async meydan(o) {
    await o.ac(); await o.basla(); await o.kalkis(); await o.sur(5); await o.bitir(); await o.C.dugme('^Meydan oku$');
    await o.kosul(() => !!window.__PANO, null, 3000, 'Meydan oku panoya bağlantı yazmadı'); const bag = await o.p.evaluate(() => window.__PANO); await o.cek('sonuc');
    const u = new URL(bag); o.olcum = { uzunluk: bag.length }; if (!u.hash.startsWith('#m=')) kal('bağlantıda #m= yok');
    await o.ac({ adres: TABAN + SORGU + u.hash, kayit: null }); await o.cek('alan-menu');
    if (!(await o.p.evaluate(() => !!OYUN.gelenMeydan))) kal('yeni sayfa bağlantıdaki meydan okumayı okumadı');
    await o.basla(null, () => o.C.dugme('Kabul et')); if (!(await o.p.evaluate(() => !!OYUN.yarisMeydan && !!OYUN.hayalet))) kal('meydan koşusunda hayalet yok');
    await o.kalkis(); await o.sur(3); await o.cek('hayaletli'); await o.bitir(); await o.cek('alan-sonuc');
  },
  async 'sonuc-tuslari'(o) {
    await o.ac(); await o.basla(); await o.kalkis(); await o.bitir(20); await o.cek('sonuc'); const tamam = [], kalan = [];
    const geriSonuc = async () => { if (await durum(o.p) === 'menu') await o.basla(); else if (await durum(o.p) !== 'surus') await o.durumBekle('surus'); await o.kalkis(); await o.bitir(20); };
    const dene = async (ad, is, son) => { try { await is(); tamam.push(ad); if (!son) await geriSonuc(); } catch (e) { if (!(e instanceof Kaldi)) throw e; kalan.push(`${ad}: ${e.message}`); if (await durum(o.p) !== 'sonuc') { await o.p.evaluate(() => OYUN.menu()); o.kestirme.push('hata sonrası menüye koddan dönüldü'); await geriSonuc(); } } };
    await dene('Bir daha', async () => { await o.C.dugme('^Bir daha'); await o.durumBekle('surus'); });
    await dene('yeniden tuşu', async () => { await o.C.eylem('yeniden'); await o.durumBekle('surus', 2500).catch(() => kal('sonuç ekranında yeniden tuşu çalışmıyor')); });
    if (await o.p.evaluate(() => !!document.querySelector('.st-sonuc button:not([hidden])') && /Sıradaki/.test(document.querySelector('.st-sonuc').innerText))) await dene('Sıradaki', async () => { const m = await o.p.evaluate(() => OYUN.mod); await o.C.dugme('^Sıradaki'); await o.durumBekle(['surus', 'acilis']); if (await o.p.evaluate(() => OYUN.mod) === m) kal('aynı bölüm açıldı'); await o.p.evaluate(() => OYUN.menu()); o.kestirme.push('sıradaki bölümden menüye koddan dönüldü'); });
    else o.notlar.push('Sıradaki düğmesi yok');
    await dene('Menü', async () => { await o.C.dugme('^Bölüm seç$'); await o.durumBekle('menu'); });
    await dene('Atölye', async () => { await o.C.dugme('^Atölye$'); await o.kosul(() => !document.querySelector('.st-atolye').hidden, null, 3000, 'atölye açılmadı'); await o.cek('atolye'); await o.C.dugme('^Tamam$'); await o.durumBekle('menu'); }, true);
    o.olcum = { calisan: tamam }; if (kalan.length) kal(kalan.join(' | '));
  },
  async 'yeniden-yukle'(o) {
    await o.ac(); await o.basla(); await o.kalkis(); await o.sur(4); await o.bitir();
    const once = await o.kayitlar(); await o.ac({ yeni: false, adres: null }); await o.cek('yeniden-menu'); const sonra = await o.kayitlar();
    for (const a of ['rekor', 'atolye', 'gorev', 'hayalet:' + bolum]) { if (!once[a]) kal(`bitişten sonra "${a}" kaydı yok`); if (once[a] !== sonra[a]) kal(`"${a}" yeniden yüklemede değişti`); }
    await o.C.bolum(bolum); await bekle(400); const m = await o.metin(); await o.cek('menu-rekor'); if (!/En iyi süren/.test(m)) kal('menüde rekor görünmüyor');
    const c = await o.p.evaluate(() => ({ jeton: OYUN.atolye.jeton, xp: OYUN.defter.seviye().xp })); o.olcum = c; if (c.xp !== JSON.parse(once.gorev).xp) kal('görev XP yüklenmedi');
    await o.basla(); if (!(await o.p.evaluate(() => !!OYUN.hayalet))) kal('yeniden yüklemeden sonra hayalet yok');
  },
  async 'bozuk-kayit'(o) {
    const bozuk = kayit ?? { ayar: '{"kalite":"yok","ses":5,"tuslar":{"kay":[1,2]},"bulaniklik":1e999}', rekor: '{"orman":{"sure":"abc"},"zirve":null,"koy":{"sure":90,"puan":100,"kaza":0,"kazandi":true}}', atolye: '{"jeton":-5,"sahip":"x","secim":{"boya":"olmayan","mont":7}}', gorev: '{kirik', gunluk: '[1,2,3]', ['hayalet:' + bolum]: '"bm90IGpzb24="', ['hayalet:orman']: '"%%%"' };
    await o.ac({ kayit: bozuk, ham: true, adres: TABAN + SORGU + '#m=%7B%22mod%22%3A%22yok%22%2C%22hayalet%22%3A123' }); await o.cek('menu');
    const m = await o.metin(); if (/undefined|NaN|\[object/.test(m)) kal('menüde bozuk değer: ' + m.match(/.{0,30}(undefined|NaN|\[object).{0,30}/)[0]);
    await o.C.dugme('^Atölye$'); await bekle(300); await o.C.dugme('^Tamam$'); await o.durumBekle('menu'); await o.p.keyboard.press('Escape');
    await o.basla(); await o.kalkis(); await o.sur(3); await o.bitir(); await o.cek('sonuc'); const s = await o.metin(); if (/undefined|NaN|\[object/.test(s)) kal('sonuçta bozuk değer');
    if (o.konsol.size) kal('bozuk kayıtla konsol hatası');
  },
};

const liste = senaryolar === 'hepsi' ? Object.keys(S) : senaryolar.split(',');
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-unsafe-webgpu', '--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio', '--autoplay-policy=no-user-gesture-required'] });
let kod = 0;
for (const ad of liste) {
  const o = oturum(b, ad), t = Date.now(), nedenler = []; let sayac;
  try {
    if (!S[ad]) kal(`bilinmeyen senaryo; olanlar: ${Object.keys(S).join(', ')}`);
    // Yükleme süresi sınıra sayılmaz: yüklü makinede yanlış "kaldı" vermesin
    await Promise.race([S[ad](o), new Promise((_, r) => { sayac = setInterval(() => { if (Date.now() - t - o.yuklemeMs > sinirSn * 1000) r(new Kaldi(`${sinirSn} sn sınırı aşıldı (yükleme hariç)`)); }, 500); })]);
  } catch (e) {
    nedenler.push(e instanceof Kaldi ? e.message : 'araç/sayfa hatası: ' + String(e.message ?? e).split('\n')[0].slice(0, 200));
    try { await o.cek('kaldi'); } catch { /* sayfa gitmiş olabilir */ }
    try { o.notlar.push(await o.p.evaluate(() => `son durum ${OYUN.durum}, ${OYUN.mod} s=${Math.round(OYUN.sim.d.s)}`)); } catch { /* oyun yok */ }
  }
  clearInterval(sayac);
  if ([...o.konsol.keys()].some((l) => l.startsWith('HATA'))) nedenler.push('sayfada yakalanmamış hata');
  try { o.sureler.kareMs = await o.p.evaluate(() => { const l = [...OYUN.olcum].sort((a, b) => a - b); return +l[l.length >> 1].toFixed(1); }); } catch { /* oyun yok */ }
  await o.ctx?.close();
  if (nedenler.length) kod = 1;
  console.log(JSON.stringify({ senaryo: ad, cihaz: cihazAdi, ekran, bolum, k, gl, gecti: !nedenler.length, nedenler, sureSn: +((Date.now() - t) / 1000).toFixed(1), sureler: o.sureler, olcum: o.olcum, kestirme: o.kestirme, notlar: o.notlar.slice(0, 6), konsol: [...o.konsol].slice(0, 6).map(([l, n]) => (n > 1 ? `[${n}x] ${l}` : l)), uyarilar: [...o.uyari.keys()].slice(0, 3), goruntuler: o.goruntu }));
}
await b.close(); process.exit(kod);
