// Zaman şeridi: node tools/serit.mjs <klasor> "<yol>" "<komutlar>"  komut: bekle:ms | bas:Tus | tut:Tus | birak:Tus | cek:ad | cekN:ad:adet:aralikMs | js:ifade
import { chromium } from 'playwright'; import { mkdirSync, readFileSync } from 'node:fs';
const [kl, yol, kom] = process.argv.slice(2); mkdirSync(kl, { recursive: true });
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-unsafe-webgpu', '--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio', '--autoplay-policy=no-user-gesture-required'] });
const p = await b.newPage({ viewport: { width: 1600, height: 900 } }), log = new Set();
p.on('console', (m) => { if (['error', 'warning'].includes(m.type())) log.add(m.type() + ': ' + m.text().slice(0, 500)); }); p.on('pageerror', (e) => log.add('HATA ' + e.message + ' ' + (e.stack ?? '').slice(0, 400)));
const t0 = Date.now(); await p.goto(`http://localhost:${process.env.PORT ?? 5199}/${yol}`); await p.waitForFunction(() => window.HAZIR === true, null, { timeout: 50000 }).catch(() => log.add('HAZIR gelmedi')); console.log('yükleme', Date.now() - t0, 'ms');
for (const k of kom.split(';').map((x) => x.trim()).filter(Boolean)) {
  const [a, ...r] = k.split(':');
  if (a === 'bekle') await p.waitForTimeout(+r[0]); else if (a === 'bas') await p.keyboard.press(r[0]); else if (a === 'tut') await p.keyboard.down(r[0]); else if (a === 'birak') await p.keyboard.up(r[0]);
  else if (a === 'cek') await p.screenshot({ path: `${kl}/${r[0]}.png` }); else if (a === 'cekN') for (let i = 0; i < +r[1]; i++) { const t = Date.now(); await p.screenshot({ path: `${kl}/${r[0]}${String(i).padStart(2, '0')}.png` }); await p.waitForTimeout(Math.max(0, +r[2] - (Date.now() - t))); }
  else if (a === 'dosya') console.log(r[0].split('/').pop(), '=>', JSON.stringify(await p.evaluate(readFileSync(r[0], 'utf8'))));
  else if (a === 'js') console.log(r.join(':'), '=>', JSON.stringify(await p.evaluate(r.join(':'))));
}
for (const l of log) console.log(l); await b.close();
