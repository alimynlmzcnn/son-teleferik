// İki derlemenin gerçek yükü: macOS GPU kullanım yüzdesi ve Chrome CPU süresi. İki 'vite preview' açık olmalı (5302 eski, 5301 yeni): node tools/yuk.mjs "orman&metre=300"
import { chromium } from 'playwright'; import { execSync } from 'node:child_process';
const sh = (c) => execSync(c, { encoding: 'utf8' }), med = (l) => l.sort((a, b) => a - b)[l.length >> 1];
const gpu = () => +(/"Device Utilization %"=(\d+)/.exec(sh('ioreg -r -d 1 -w 0 -c IOAccelerator'))?.[1] ?? -1);
const cpu = (kok) => { const s = sh('ps -axo pid=,ppid=,time=').trim().split('\n').map((l) => l.trim().split(/\s+/)); const ic = new Set([kok]); for (let d = 1; d; ) { d = 0; for (const [p, pp] of s) if (ic.has(+pp) && !ic.has(+p)) { ic.add(+p); d = 1; } } return s.filter(([p]) => ic.has(+p)).reduce((a, [, , t]) => { const q = t.split(':').map(Number); return a + q.reduce((x, y) => x * 60 + y, 0); }, 0); };
const R = {};
for (const m of process.argv.slice(2)) for (const [ad, port] of [['eski', 5302], ['yeni', 5301], ['yeni', 5301], ['eski', 5302]]) {
  const im = 'yuk' + Date.now(), b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-unsafe-webgpu', '--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio', '--' + im] }); const kok = +sh(`pgrep -f -- --${im} | sort -n | head -1`).trim();
  const p = await b.newPage({ viewport: { width: 1600, height: 900 } }); await p.goto(`http://localhost:${port}/?bolum=${m}&hud=0&k=yuksek&oynat=1`); await p.waitForFunction(() => window.HAZIR === true, null, { timeout: 60000 }); await p.waitForTimeout(1000);
  await p.evaluate(() => { window.__n = 0; const f = () => { window.__n++; requestAnimationFrame(f); }; f(); }); const c0 = cpu(kok), t0 = Date.now(), n0 = await p.evaluate(() => __n), g = []; while (Date.now() - t0 < 7000) { g.push(gpu()); await p.waitForTimeout(300); }
  const sn = (Date.now() - t0) / 1000, k = (R[m] ??= {})[ad] ??= { gpu: [], cpu: [], fps: [] }; k.cpu.push(+((cpu(kok) - c0) / sn * 100).toFixed(0)); k.fps.push(+(((await p.evaluate(() => __n)) - n0) / sn).toFixed(0)); k.gpu.push(med(g)); await b.close();
}
console.log(JSON.stringify(R, null, 0).replace(/},"/g, '},\n"'));
