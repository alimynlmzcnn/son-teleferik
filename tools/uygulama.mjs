// Paketlenmiş Mac uygulamasını açar, klavyeyle başlatır, Tam İniş'ten bir parça sürer: node tools/uygulama.mjs <app> <ad>
import { _electron } from 'playwright'; import { mkdtempSync } from 'node:fs'; import { tmpdir } from 'node:os';
const [, , yol, ad] = process.argv, t = Date.now(), log = new Set();
const a = await _electron.launch({ executablePath: `${yol}/Contents/MacOS/Son Teleferik`, args: ['--user-data-dir=' + mkdtempSync(tmpdir() + '/st-'), '--mute-audio'], timeout: 40000 });
const p = await a.firstWindow(); p.on('console', (m) => { if (['error', 'warning'].includes(m.type())) log.add(m.text().slice(0, 250)); }); p.on('pageerror', (e) => log.add('HATA ' + e.message));
await p.waitForFunction(() => window.HAZIR === true, null, { timeout: 45000 }); console.log(ad, 'menü ms', Date.now() - t, await p.evaluate(() => [location.href, OYUN.S.r.backend.isWebGPUBackend ? 'WebGPU' : 'WebGL2', innerWidth, innerHeight]));
await p.screenshot({ path: `goruntu/uyg/${ad}-menu.png` }); await p.keyboard.press('Enter'); await p.waitForTimeout(1200);
if (await p.evaluate(() => OYUN.durum === 'acilis')) await p.keyboard.press('Space'); await p.waitForTimeout(500); await p.keyboard.press('Space'); await p.waitForTimeout(6000);
console.log(ad, 'sürüş', await p.evaluate(() => [OYUN.durum, Math.round(OYUN.sim.d.s), +(OYUN.sim.d.hiz * 3.6).toFixed(0)])); await p.screenshot({ path: `goruntu/uyg/${ad}-surus.png` });
const kare = await p.evaluate(() => new Promise((c) => { const d = []; let o = performance.now(); const f = (n) => { d.push(n - o); o = n; d.length < 240 ? requestAnimationFrame(f) : c(d.slice(5).sort((x, y) => x - y)); }; requestAnimationFrame(f); })); console.log(ad, 'kare ms ortanca/p95', kare[kare.length >> 1].toFixed(1), kare[Math.floor(kare.length * .95)].toFixed(1));
console.log(ad, 'konsol', [...log]); await a.close();
