// Gerçek akışla uzun sürüş: menü -> seç -> sür. node tools/surus.mjs <klasor> <bolum> [seviye=orta] [aralikMs=5000] [en] [boy] [ek sorgu]
// Ekran çeker, 40 ms üstü kareleri yer bilgisiyle yazar, sonucu ve konsolu raporlar.
import { chromium } from 'playwright'; import { mkdirSync } from 'node:fs';
const [kl, bolum, sev = 'orta', ara = 5000, en = 1600, boy = 900, ek = ''] = process.argv.slice(2); mkdirSync(kl, { recursive: true });
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-unsafe-webgpu', '--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio', '--autoplay-policy=no-user-gesture-required'] });
const p = await b.newPage({ viewport: { width: +en, height: +boy } }), log = new Map();
const yaz = (s) => log.set(s, (log.get(s) ?? 0) + 1); p.on('console', (m) => { if (['error', 'warning'].includes(m.type())) yaz(m.type() + ': ' + m.text().slice(0, 300)); }); p.on('pageerror', (e) => yaz('HATA ' + e.message));
const t0 = Date.now(); await p.goto(`http://localhost:${process.env.PORT ?? 5199}/?bolum=${bolum}${ek}`); await p.waitForFunction(() => window.HAZIR === true, null, { timeout: 60000 }); console.log(bolum, sev, 'yükleme ms', Date.now() - t0);
await p.evaluate((m) => { OYUN.basla(m, true); }, bolum); await p.waitForTimeout(700); if (await p.evaluate(() => OYUN.durum === 'acilis')) await p.keyboard.press('Space'); await p.waitForTimeout(100);
await p.evaluate(async (s) => { const { Surucu } = await import('/src/sim/surucu.ts'); OYUN.oto = new Surucu(s, 5, OYUN.sorgu.tKoy0); window.UZUN = []; window.KARELER = []; let t = performance.now(); const f = () => { const n = performance.now(); KARELER.push(n - t); if (n - t > 40) UZUN.push([Math.round(n - t), Math.round(OYUN.sim.d.s), OYUN.durum]); t = n; requestAnimationFrame(f); }; requestAnimationFrame(f); }, sev);
let i = 0, d; const bas = Date.now(); const kac = {};
do { await p.waitForTimeout(+ara); d = await p.evaluate(() => ({ durum: OYUN.durum, s: Math.round(OYUN.sim.d.s), t: +OYUN.sim.d.t.toFixed(1) })); kac[d.durum] = 1; await p.screenshot({ path: `${kl}/${bolum}-${String(i++).padStart(2, '0')}-${d.s}.png` }); } while (d.durum !== 'sonuc' && Date.now() - bas < 330000);
const r = await p.evaluate(() => { const k = KARELER.slice(3).sort((a, b) => a - b), q = (x) => +k[Math.floor((k.length - 1) * x)].toFixed(1); return { kare: k.length, p50: q(0.5), p95: q(0.95), p99: q(0.99), max: q(1), uzun: UZUN.slice(0, 25), uzunSay: UZUN.length, bellekMB: Math.round((performance.memory?.usedJSHeapSize ?? 0) / 1e6), geo: OYUN.S.r.info.memory.geometries, doku: OYUN.S.r.info.memory.textures }; });
console.log(bolum, sev, JSON.stringify(d), JSON.stringify(r)); for (const [l, n] of log) console.log(`  [${n}x]`, l); await b.close();
