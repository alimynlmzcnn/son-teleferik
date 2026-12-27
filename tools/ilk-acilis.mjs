// tools/ilk-acilis.sh çağırır: aynı tarayıcıda iki temiz profil, menüye kadar geçen süre
import { chromium } from 'playwright';
for (const ad of ['ilk açılış', 'sonraki açılış']) {
  const b = await chromium.launch({ executablePath: process.env.TARAYICI, headless: true, args: ['--enable-unsafe-webgpu', '--use-angle=metal', '--mute-audio'] }), p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  await p.goto('about:blank'); await p.waitForTimeout(1500); const t = Date.now(); await p.goto(process.argv[2]); await p.waitForFunction(() => window.HAZIR === true, null, { timeout: 120000 }); console.log(ad, ((Date.now() - t) / 1000).toFixed(1), 'sn'); await b.close();
}
