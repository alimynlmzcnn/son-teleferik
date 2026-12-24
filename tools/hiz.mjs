// Sürüşte kare aralığı (vsync'li) ve GPU bitiş süresi: node tools/hiz.mjs [kalite] [en] [boy] — sayfaları sırayla açar, makine boşken çalıştır
import { chromium } from 'playwright';
const [k = 'yuksek', en = 1600, boy = 900, dpr = 1, yalniz] = process.argv.slice(2);
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-unsafe-webgpu', '--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio'] });
for (const [ad, y] of [['zirve', 'bolum=zirve&metre=500'], ['orman', 'bolum=orman&metre=400'], ['koy', 'bolum=koy&metre=600'], ['sehir', 'bolum=sehir&metre=200']]) {
  if (yalniz && !yalniz.split(',').includes(ad)) continue;
  const p = await b.newPage({ viewport: { width: +en, height: +boy }, deviceScaleFactor: +dpr }); await p.goto(`http://localhost:${process.env.PORT ?? 5199}/?${y}&hud=0&oynat=1${k === 'otomatik' ? '' : '&k=' + k}`); await p.waitForFunction(() => window.HAZIR === true, null, { timeout: 60000 }); await p.waitForTimeout(1500);
  if (process.env.ISIN) await p.waitForTimeout(+process.env.ISIN); // otomatik kalite otursun
  const r = await p.evaluate(() => new Promise((c) => { const l = [], g = []; let t = performance.now(); const S = OYUN.S, eski = S.ciz.bind(S), ozet = (x) => { x.sort((a, b) => a - b); const q = (p) => +x[Math.min(x.length - 1, Math.floor(x.length * p))].toFixed(1); return [q(0.5), q(0.95), q(0.99), q(1)]; };
    S.ciz = (...a) => { const o = performance.now(); eski(...a); S.r.backend.device?.queue.onSubmittedWorkDone().then(() => g.push(performance.now() - o)); };
    const bas = t, f = () => { const n = performance.now(); l.push(n - t); t = n; if (n - bas < 6000) requestAnimationFrame(f); else { S.ciz = eski; c({ kare_50_95_99_max: ozet(l), cizimdenGpuBitisine: ozet(g), n: l.length, s: Math.round(OYUN.sim.d.s), ucgen: S.r.info.render.triangles, cizim: S.r.info.render.drawCalls }); } }; requestAnimationFrame(f); }));
  console.log(k, ad, JSON.stringify(r), await p.evaluate(() => `${OYUN.kalite} x${OYUN.S.olcekK.toFixed(2)}`)); await p.close();
}
await b.close();
