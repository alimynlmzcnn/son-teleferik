// Gerçek tuşlarla oynar: node tools/klavye.mjs <klasor> <bolum 0-3> <sn>. Oyun durumunu yalnız yolu görmek için okur, girdiyi klavyeden verir.
import { chromium } from 'playwright'; import { mkdirSync } from 'node:fs';
const [kl, no = 0, sn = 60] = process.argv.slice(2); mkdirSync(kl, { recursive: true });
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-unsafe-webgpu', '--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio'] });
const p = await b.newPage({ viewport: { width: 1600, height: 900 } }), log = new Set(); p.on('console', (m) => { if (['error', 'warning'].includes(m.type())) log.add(m.text().slice(0, 300)); }); p.on('pageerror', (e) => log.add('HATA ' + e.message));
await p.goto(`http://localhost:${process.env.PORT ?? 5199}/`); await p.waitForFunction(() => window.HAZIR === true, null, { timeout: 60000 });
for (let i = 0; i < +no; i++) { await p.keyboard.press('ArrowDown'); await p.waitForTimeout(250); } await p.waitForTimeout(600); await p.screenshot({ path: `${kl}/k${no}-menu.png` });
await p.keyboard.press('Enter'); await p.waitForTimeout(900); if (await p.evaluate(() => OYUN.durum === 'acilis')) { await p.keyboard.press('Space'); await p.waitForTimeout(300); }
console.log('mod', await p.evaluate(() => [OYUN.mod, OYUN.durum]));
await p.evaluate(async () => { const { yolda } = await import('/src/track/parkur.ts').catch(() => ({})); window.YOLDA = yolda; });
await p.screenshot({ path: `${kl}/k${no}-ipucu.png` }); await p.keyboard.press('Space');
const tut = {}; const bas = async (t, a) => { if (!!tut[t] === a) return; tut[t] = a; await (a ? p.keyboard.down(t) : p.keyboard.up(t)); };
let kaza = 0, once = '', dmax = 0; const son = Date.now() + +sn * 1000;
while (Date.now() < son) {
  const d = await p.evaluate(() => { const d = OYUN.sim.d, y = YOLDA?.(d.s + 6 + d.hiz * 0.75); return { durum: OYUN.durum, s: d.s, u: d.u, hiz: d.hiz, hata: y ? Math.atan2(Math.sin(y.yon - d.burun), Math.cos(y.yon - d.burun)) - d.u * 0.045 : 0, a: d }; });
  if (d.durum !== once) { if (d.durum === 'kaza') { kaza++; await p.waitForTimeout(700); await p.screenshot({ path: `${kl}/k${no}-kaza${kaza}.png` }); await p.waitForTimeout(150); await p.keyboard.press("Space"); } once = d.durum; if (d.durum === 'son') { await p.waitForTimeout(1500); await p.keyboard.press('Space'); } if (d.durum === 'sonuc') break; }
  dmax = Math.max(dmax, Math.abs(d.u)); await bas('ArrowRight', d.hata > 0.07); await bas('ArrowLeft', d.hata < -0.07); await bas('ArrowDown', d.hiz > 19 && Math.abs(d.hata) > 0.3); await p.waitForTimeout(35);
}
await p.waitForTimeout(600); await p.screenshot({ path: `${kl}/k${no}-bitis.png` }); console.log(no, await p.evaluate(() => ({ durum: OYUN.durum, s: Math.round(OYUN.sim.d.s), t: +OYUN.sim.d.t.toFixed(1) })), 'kaza', kaza, 'en uzak u', dmax.toFixed(1)); for (const l of log) console.log('  ', l); await b.close();
