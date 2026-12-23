// Kaza, dönüş süresi, 50 yeniden başlatmada bellek, sekme gizleme, duraklatma. node tools/kaza.mjs <klasor>
import { chromium } from 'playwright'; import { mkdirSync } from 'node:fs';
const kl = process.argv[2]; mkdirSync(kl, { recursive: true });
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-unsafe-webgpu', '--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio', '--autoplay-policy=no-user-gesture-required', '--js-flags=--expose-gc'] });
const p = await b.newPage({ viewport: { width: 1600, height: 900 } }), log = new Map(), yaz = (s) => log.set(s, (log.get(s) ?? 0) + 1);
p.on('console', (m) => { if (['error', 'warning'].includes(m.type())) yaz(m.type() + ': ' + m.text().slice(0, 300)); }); p.on('pageerror', (e) => yaz('HATA ' + e.message));
await p.goto(`http://localhost:${process.env.PORT ?? 5199}/?bolum=orman`); await p.waitForFunction(() => window.HAZIR === true, null, { timeout: 60000 });
const durum = () => p.evaluate(() => OYUN.durum), bek = (ms) => p.waitForTimeout(ms);
await p.evaluate(() => OYUN.basla('orman', true)); await bek(600); console.log('basla ->', await durum());
await p.keyboard.down('KeyW'); await bek(5000); await p.keyboard.down('KeyD');
const t0 = Date.now(); while ((await durum()) !== 'kaza' && Date.now() - t0 < 40000) await bek(30);
console.log('kaza', await durum(), await p.evaluate(() => [OYUN.sim.d.kaza, Math.round(OYUN.sim.d.s), +OYUN.sim.d.hiz.toFixed(1)]));
for (let i = 0; i < 12; i++) { await p.screenshot({ path: `${kl}/kaza-${String(i).padStart(2, '0')}.png` }); await bek(90); }
await p.keyboard.up('KeyD'); await p.keyboard.up('KeyW');
const don = []; await p.keyboard.press('Space'); await bek(500); console.log('Boşluk ->', await durum(), 'DONUS_MS', await p.evaluate(() => window.DONUS_MS)); await p.screenshot({ path: `${kl}/donus.png` });
const bellek = () => p.evaluate(() => { globalThis.gc?.(); const m = OYUN.S.r.info.memory; return { js: Math.round(performance.memory.usedJSHeapSize / 1e6), geo: m.geometries, doku: m.textures, dugum: document.querySelectorAll('*').length }; });
console.log('bellek önce', JSON.stringify(await bellek()));
for (let i = 0; i < 50; i++) { await p.evaluate(() => { OYUN.sim.d.kaza = 'carpma'; }); await bek(330); don.push(await p.evaluate(() => new Promise((c) => { const a = performance.now(); dispatchEvent(new KeyboardEvent('keydown', { code: 'Space', key: ' ', bubbles: true })); dispatchEvent(new KeyboardEvent('keyup', { code: 'Space', key: ' ', bubbles: true })); requestAnimationFrame(() => requestAnimationFrame(() => c(OYUN.durum === 'surus' ? performance.now() - a : 9999))); }))); await bek(60); }
don.sort((a, b) => a - b); console.log('50 dönüş: ortanca', don[25]?.toFixed?.(1), 'en kötü', don[49]?.toFixed?.(1)); console.log('bellek sonra', JSON.stringify(await bellek()), await durum());
await bek(300); const a = await p.evaluate(() => { Object.defineProperty(document, 'hidden', { value: true, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); return OYUN.sim.d.t; }); await bek(800);
console.log('sekme gizli ->', await durum(), 'saat ilerledi mi', (await p.evaluate(() => OYUN.sim.d.t)) - a); await p.evaluate(() => { Object.defineProperty(document, 'hidden', { value: false, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); }); await p.screenshot({ path: `${kl}/duraklat.png` });
await p.keyboard.press('Escape'); await bek(400); console.log('Esc ->', await durum()); await p.keyboard.press('KeyN'); await bek(700); console.log('N ->', await durum()); await p.screenshot({ path: `${kl}/menu.png` });
for (const [l, n] of log) console.log(`[${n}x]`, l); await b.close();
