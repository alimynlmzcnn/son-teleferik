// Ses maliyeti ölçümü: node tools/ses-hiz.mjs (sira.sh olcum ile). Üretim süresi, bellek, ses iş parçacığı yükü, kare başı CPU.
import { chromium } from 'playwright';
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio'] }), p = await b.newPage();
p.on('pageerror', (e) => console.log('HATA', e.message));
await p.goto(`http://localhost:${process.env.PORT || 5199}/atolye/ses.html`); await p.waitForFunction(() => window.HAZIR === true, null, { timeout: 60000 });
const r = await p.evaluate(async () => {
  const { hamUret, bankaKur } = await import('/src/audio/index.ts'), { Motor } = await import('/src/audio/motor.ts'), { TARIF, SR } = await import('/src/audio/sentez.ts');
  const { ilkDurum } = await import('/src/sim/fizik.ts');
  const c = {}, yuv = (x) => Math.round(x * 100) / 100;
  let t = performance.now(); const ham = await hamUret(); c.isciMs = yuv(performance.now() - t);
  t = performance.now(); for (const ad in TARIF) TARIF[ad](); c.tekIplikUretimMs = yuv(performance.now() - t);
  let bayt = 0; for (const k of ham.values()) for (const x of k) bayt += x.byteLength; c.bankaMB = yuv(bayt / 1048576);
  // Ödül sesleri ilk çalışta ana iş parçacığında üretiliyor
  { const x = new OfflineAudioContext(2, SR, SR), m = new Motor(x, bankaKur(x, ham)), { odulCal, olayCal, puanCal } = await import('/src/audio/oduller.ts'); c.ilkCalMs = {};
    const olc = (ad, f) => { const t = performance.now(); f(); c.ilkCalMs[ad] = yuv(performance.now() - t); };
    olc('jeton', () => olayCal(m, { tur: 'jeton', deger: 1 }, 0)); olc('turbo', () => olayCal(m, { tur: 'turbo', deger: 1 }, 0)); olc('kilpayi', () => puanCal(m, { tur: 'kilpayi', seviye: 1 }));
    for (const v of [1, 4]) olc('madalya' + v, () => odulCal(m, 'madalya', v)); for (const a of ['gorev', 'seviye', 'satinal']) olc(a, () => odulCal(m, a)); }
  // Ses çizgesi: 30 sn'yi çevrimdışı işle; süre / 30 sn = ses iş parçacığı yükü
  const SN = 30;
  const kos = async (tur) => {
    const x = new OfflineAudioContext(2, SN * SR, SR), kaynak = [], asil = x.createBufferSource.bind(x), osc = [], asilO = x.createOscillator.bind(x);
    x.createBufferSource = () => { const s = asil(); kaynak.push(s); return s; }; x.createOscillator = () => { const s = asilO(); osc.push(s); return s; };
    if (tur === 'yankisiz') { const k = x.createConvolver.bind(x); x.createConvolver = () => { const n = k(); Object.defineProperty(n, 'buffer', { set() {} }); return n; }; }
    const m = new Motor(x, bankaKur(x, ham)), dongu = kaynak.filter((s) => s.loop); m.ac(); m.ayar({ genel: 1, muzik: 1, efekt: 1 });
    const d = { ...ilkDurum(1180, 13, 10), basladi: true, havada: false }, el = new Float32Array(16); el[0] = el[5] = el[10] = 1;
    const kare = { dt: 1 / 60, zaman: 0, bolumSaati: 10, kamera: { matrixWorld: { elements: el } }, d, kabin: { x: 30, y: 10, z: 0, s: 1200, direkGecis: 0 }, gece: 0, olaylar: [], duraklatildi: false };
    m.guncelle(kare, 1); m.muzik.yogunluk = 0.7; m.muzik.dengele(0); m.muzik.planla(SN);
    const sessiz = Object.keys(m.D).filter((ad) => m.D[ad].g.son === 0 || Number.isNaN(m.D[ad].g.son));
    if (tur === 'sessizDonguYok') Object.keys(m.D).forEach((ad, i) => { if (sessiz.includes(ad)) { dongu[i].stop(0); } });
    const t = performance.now(); await x.startRendering(); return { ms: performance.now() - t, dongu: dongu.length, sessiz: sessiz.length, osc: osc.length };
  };
  const tur = ['tam', 'sessizDonguYok', 'yankisiz'], ol = {}; for (let i = 0; i < 6; i++) for (const a of tur) { const s = await kos(a); (ol[a] ??= []).push(s.ms); if (a === 'tam') c.dugum = { dongu: s.dongu, sessizDongu: s.sessiz, osilator: s.osc }; }
  for (const a of tur) { const l = ol[a].sort((x, y) => x - y); c[a + 'YukYuzde'] = yuv(((l[2] + l[3]) / 2 / (SN * 1000)) * 100); }
  // Kare başı ana iş parçacığı: guncelle
  { const x = new AudioContext({ sampleRate: SR }); await x.resume(); const m = new Motor(x, bankaKur(x, ham)); const d = { ...ilkDurum(1180, 13, 10), basladi: true }, el = new Float32Array(16); el[0] = el[5] = el[10] = 1;
    const kare = { dt: 1 / 60, zaman: 0, bolumSaati: 10, kamera: { matrixWorld: { elements: el } }, d, kabin: { x: 30, y: 10, z: 0, s: 1200, direkGecis: 0 }, gece: 0, olaylar: [], duraklatildi: false };
    m.hazirla(); let t = performance.now(); for (let i = 0; i < 3000; i++) { d.s = 1180 + i * 0.2; d.hiz = 12 + Math.sin(i / 30) * 4; m.guncelle(kare, 1); } c.guncelleMsKare = Math.round((performance.now() - t) / 3) / 1000; c.durum = x.state; await x.close(); }
  return c;
});
console.log(JSON.stringify(r)); await b.close();
