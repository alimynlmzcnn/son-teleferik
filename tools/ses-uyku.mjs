// Duraklatmada ses bağlamı uyuyor mu, işlemci ne kadar düşüyor: node tools/ses-uyku.mjs (sira.sh olcum ile)
import { chromium } from 'playwright';
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio', '--autoplay-policy=no-user-gesture-required'] }), p = await b.newPage();
p.on('pageerror', (e) => console.log('HATA', e.message));
await p.goto(`http://localhost:${process.env.PORT || 5199}/atolye/ses.html`); await p.waitForFunction(() => window.HAZIR === true, null, { timeout: 60000 });
await p.evaluate(async () => { const A = window.AudioContext; window.AudioContext = class extends A { constructor(o) { super(o); window.CTX = this; } }; window.S = window.sesKur(); await window.S.baslat(); });
const cdp = await b.newBrowserCDPSession(), cpu = async () => (await cdp.send('SystemInfo.getProcessInfo')).processInfo.reduce((a, x) => a + x.cpuTime, 0);
const bekle = (ms) => p.waitForTimeout(ms), durum = () => p.evaluate(() => window.CTX.state);
const olc = async () => { await bekle(1000); const a = await cpu(), t = Date.now(); await bekle(8000); return { durum: await durum(), cekirdekYuzde: Math.round(((await cpu()) - a) / ((Date.now() - t) / 1000) * 1000) / 10 }; };
const is = (s) => p.evaluate((x) => { window.S.sustur(x); }, s);
const r = { calarken: [], duraklatmada: [] };
for (let i = 0; i < 3; i++) { await is(false); r.calarken.push(await olc()); await is(true); r.duraklatmada.push(await olc()); }
await is(false); await bekle(200); r.uyanis = await durum();
await p.evaluate(() => window.S.ayar({ genel: 0, muzik: 1, efekt: 1 })); await bekle(800); r.anaSesSifir = await durum();
await p.evaluate(() => window.S.ayar({ genel: 1, muzik: 1, efekt: 1 })); await bekle(200); r.anaSesAcik = await durum();
await is(true); await bekle(100); await is(false); await bekle(800); r.hizliDuraklat = await durum();
console.log(JSON.stringify(r)); await b.close();
