// Ses atölyesinden WAV alır. node tools/ses.mjs [sahne ...] ; ham:<ad> tek hammadde örneği verir. Çıktı: goruntu/ses/
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync } from 'node:fs';
mkdirSync('goruntu/ses', { recursive: true });
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio'] }), p = await b.newPage();
p.on('console', (m) => { if (['error', 'warning'].includes(m.type())) console.log(m.type(), m.text()); }); p.on('pageerror', (e) => console.log('HATA', e.message, e.stack?.slice(0, 400)));
await p.goto('http://localhost:5199/atolye/ses.html'); await p.waitForFunction(() => window.HAZIR === true, null, { timeout: 60000 }); console.log(await p.textContent('#d'));
let l = process.argv.slice(2); if (!l.length) l = ['zirve-surus', 'orman-kayma-agac', 'koy-tas', 'sehir-son150', 'kaza-donus', 'muzik-60', 'gizli-son'];
for (const ad of l) try {
  if (ad.startsWith('ham:')) { writeFileSync(`goruntu/ses/ham-${ad.slice(4)}.wav`, Buffer.from(await p.evaluate((a) => window.HAM(a), ad.slice(4)), 'base64')); console.log(ad); continue; }
  const r = await p.evaluate((a) => window.URET(a), ad); writeFileSync(`goruntu/ses/${ad}.wav`, Buffer.from(r.wav, 'base64')); console.log(ad, Math.round(r.ms) + ' ms', 's=' + Math.round(r.s), r.kayit.slice(0, 14).join(' '));
} catch (e) { console.log('BAŞARISIZ', ad, e.message.slice(0, 500)); process.exitCode = 1; }
await b.close();
