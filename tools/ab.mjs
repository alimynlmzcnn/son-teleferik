// Dönüşümlü A/B GPU ölçümü (saat hızı kaymasına dayanıklı): node tools/ab.mjs "<sorgu>" "ad=<kapat js>;;<aç js>" ...
// Aday verilmezse sahnenin gruplarını ve gölgeyi dener. js içinde: S (sahne sistemi), r (çizici), bul(ad) (nesne), OYUN. Artı sayı = kapatınca kazanılan.
import { chromium } from 'playwright';
const [q, ...ad] = process.argv.slice(2);
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-unsafe-webgpu', '--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio'] });
const p = await b.newPage({ viewport: { width: 1600, height: 900 } }), log = new Set(); p.on('pageerror', (e) => log.add('HATA ' + e.message));
await p.goto(`http://localhost:${process.env.PORT ?? 5199}/${q}&hud=0&gpuolc=1${/[?&]k=/.test(q) ? '' : '&k=yuksek'}`); await p.waitForFunction(() => window.HAZIR === true && window.OYUN?.GT, null, { timeout: 60000 }); await p.waitForTimeout(500);
const s = await p.evaluate(async (ad) => {
  const S = OYUN.S, r = S.r, bul = (n) => S.sahne.getObjectByName(n), g = new OYUN.GT(r); r.setAnimationLoop(null); r.info.autoReset = false; let t = performance.now();
  const med = (l) => [...l].sort((a, b) => a - b)[l.length >> 1], yuv = (x) => +x.toFixed(2);
  const kare = async () => { t += 16.7; r.info.reset(); g.begin(); const c = performance.now(); OYUN.dongu(t); const cpu = performance.now() - c, z = (await g.end())?.delta ?? 0; return { gpu: z, cpu, cizim: r.info.render.drawCalls, ucgen: r.info.render.triangles }; };
  for (let i = 0; i < 40; i++) await kare(); // ısınma
  const taban = []; for (let i = 0; i < 40; i++) taban.push(await kare()); const o = (l, k) => med(l.map((x) => x[k]));
  let is = ad.map((x) => { const i = x.indexOf('='), [k, a] = x.slice(i + 1).split(';;'); const f = (js) => new Function('S', 'r', 'bul', 'OYUN', js); return [x.slice(0, i), () => f(k)(S, r, bul, OYUN), () => f(a ?? '')(S, r, bul, OYUN)]; });
  if (!is.length) { is = S.sahne.children.filter((x) => x.visible && (x.children.length || x.isMesh) && !x.isLight).map((x) => [x.name || x.type + x.id, () => (x.visible = false), () => (x.visible = true)]); const l = []; S.sahne.traverse((x) => { if (x.isDirectionalLight && x.castShadow) l.push(x); }); is.push(['golge', () => l.forEach((x) => (x.castShadow = false)), () => l.forEach((x) => (x.castShadow = true))]); }
  const sonuc = { taban: { gpu: yuv(o(taban, 'gpu')), cpu: yuv(o(taban, 'cpu')), cizim: o(taban, 'cizim'), ucgen: o(taban, 'ucgen') }, kazanc: {} };
  for (const [n, kapa, ac] of is) { const A = [], B = []; for (let i = 0; i < 9; i++) { for (let j = 0; j < 4; j++) { const x = await kare(); if (j > 1) A.push(x); } kapa(); for (let j = 0; j < 4; j++) { const x = await kare(); if (j > 1) B.push(x); } ac(); } const f = (k) => yuv(o(A, k) - o(B, k)); sonuc.kazanc[n] = { gpu: f('gpu'), cpu: f('cpu'), cizim: f('cizim'), ucgen: f('ucgen') }; }
  return sonuc;
}, ad);
console.log('taban', JSON.stringify(s.taban)); for (const [n, v] of Object.entries(s.kazanc).sort((a, b) => b[1].gpu - a[1].gpu)) if (Math.abs(v.gpu) > 0.1 || v.cizim > 3 || ad.length) console.log(n.padEnd(14), JSON.stringify(v));
if (log.size) console.log([...log].slice(0, 3)); await b.close();
