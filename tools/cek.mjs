// Ekran görüntüsü aracı. Kullanım: node tools/cek.mjs <cikti-klasoru> <ad>=<yol+sorgu> ... [--en 1600 --boy 900 --bekle 0]
// Sayfa hazır olunca window.HAZIR = true olmalı. Gerçek GPU ile sistem Chrome'u kullanır.
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
const a = process.argv.slice(2), op = (n, v) => { const i = a.indexOf('--' + n); return i < 0 ? v : +a.splice(i, 2)[1]; };
const en = op('en', 1600), boy = op('boy', 900), bekle = op('bekle', 0), kos = op('kos', 3), port = op('port', 5199);
const [cikti, ...is] = a; mkdirSync(cikti, { recursive: true });
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-unsafe-webgpu', '--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio'] });
let hata = 0;
const isci = async () => {
  for (let t; (t = is.shift()); ) {
    const i = t.indexOf('='), ad = t.slice(0, i), yol = t.slice(i + 1), p = await b.newPage({ viewport: { width: en, height: boy } });
    const log = []; p.on('console', (m) => { if (['error', 'warning'].includes(m.type())) log.push(m.type() + ': ' + m.text().slice(0, 600)); }); p.on('pageerror', (e) => log.push('HATA ' + e.message + '\n' + (e.stack ?? '').slice(0, 500)));
    try { await p.goto(`http://localhost:${port}/${yol}`); await p.waitForFunction(() => window.HAZIR === true, null, { timeout: 60000 }); if (bekle) await p.waitForTimeout(bekle); await p.screenshot({ path: `${cikti}/${ad}.png` }); console.log('tamam', ad, await p.evaluate(() => window.OLCUM ? JSON.stringify(window.OLCUM) : '')); }
    catch (e) { hata++; console.log('BAŞARISIZ', ad, e.message.slice(0, 200)); try { await p.screenshot({ path: `${cikti}/${ad}-hata.png` }); } catch {} }
    for (const l of [...new Set(log)].slice(0, 6)) console.log('  ', ad, l);
    await p.close();
  }
};
await Promise.all(Array.from({ length: kos }, isci)); await b.close(); process.exit(hata ? 1 : 0);
