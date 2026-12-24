// Ekran görüntüsü aracı. Kullanım: node tools/cek.mjs <cikti-klasoru> <ad>=<yol+sorgu> ... [--en 1280 --boy 720 --bekle 0]
// Aynı kalitedeki kareler tek sayfada art arda çekilir (OYUN.denetim); her kare ~1 sn, yalnız ilki ~10 sn sürer. Tek işte çok kare iste.
// Sayfa hazır olunca window.HAZIR = true olmalı. Gerçek GPU ile sistem Chrome'u kullanır.
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
const a = process.argv.slice(2), op = (n, v) => { const i = a.indexOf('--' + n); return i < 0 ? v : +a.splice(i, 2)[1]; };
const en = op('en', 1280), boy = op('boy', 720), bekle = op('bekle', 0), kos = op('kos', +(process.env.KOS ?? 3)), port = op('port', +(process.env.PORT ?? 5199));
const [cikti, ...is] = a; mkdirSync(cikti, { recursive: true });
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-unsafe-webgpu', '--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio'] });
let hata = 0;
const isci = async () => {
  let p = null, tur = '', log = [];
  const ac = async () => {
    await p?.close(); p = await b.newPage({ viewport: { width: en, height: boy } }); p.on('console', (m) => { if (['error', 'warning'].includes(m.type())) log.push(m.type() + ': ' + m.text().slice(0, 600)); }); p.on('pageerror', (e) => log.push('HATA ' + e.message + '\n' + (e.stack ?? '').slice(0, 500)));
  };
  for (let t; (t = is.shift()); ) {
    const i = t.indexOf('='), ad = t.slice(0, i), yol = t.slice(i + 1), q = new URLSearchParams(yol), yeni = q.get('k') + '|' + q.get('gl') + '|' + (yol.startsWith('?') ? '' : yol); log.length = 0;
    try {
      if (p && yeni === tur && await p.evaluate(() => !!window.OYUN?.denetim)) await p.evaluate((y) => window.OYUN.denetim(y), yol);
      else { await ac(); tur = yeni; await p.goto(`http://localhost:${port}/${yol}`); }
      await p.waitForFunction(() => window.HAZIR === true, null, { timeout: 60000 }); if (bekle) await p.waitForTimeout(bekle); await p.screenshot({ path: `${cikti}/${ad}.png` }); console.log('tamam', ad, await p.evaluate(() => window.OLCUM ? JSON.stringify(window.OLCUM) : '')); }
    catch (e) { hata++; console.log('BAŞARISIZ', ad, e.message.slice(0, 200)); try { await p.screenshot({ path: `${cikti}/${ad}-hata.png` }); } catch {} tur = ''; }
    for (const l of [...new Set(log)].slice(0, 6)) console.log('  ', ad, l);
  }
  await p?.close();
};
await Promise.all(Array.from({ length: kos }, isci)); await b.close(); process.exit(hata ? 1 : 0);
