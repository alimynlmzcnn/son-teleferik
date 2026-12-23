// Sabit adımlı oynanış kaydı: node tools/video.mjs <cikti.mp4> [fps=30]. Kareler tek tek çizilir; ses aynı sürüşün gerçek zamanlı koşusundan alınır.
import { chromium } from 'playwright'; import { mkdirSync, writeFileSync, rmSync } from 'node:fs'; import { execFileSync } from 'node:child_process'; import { join } from 'node:path';
const cikti = process.argv[2], fps = +(process.argv[3] ?? 30), is = process.env.IS ?? '.video'; mkdirSync(is, { recursive: true });
const PARCA = (process.env.PARCA ?? 'zirve:430:11,orman:330:12,koy:585:12,sehir:120:10').split(',').map((x) => x.split(':'));
const SON = process.env.SON ?? 'kazandi:7', kosu = +(process.env.KOS ?? 2);
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-unsafe-webgpu', '--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required', '--mute-audio'] });
const liste = [...PARCA.map(([m, k, s], i) => ({ i, yol: `?bolum=${m}&metre=${k}&oynat=1&oto=usta&tohum=3`, sure: +s })), ...(SON ? [{ i: PARCA.length, yol: `?bolum=sehir&metre=798&sonsahne=${SON.split(':')[0]}`, sure: +SON.split(':')[1], sahne: SON.split(':')[0] }] : [])];
const yap = process.env.YALNIZ ? liste.filter((q) => process.env.YALNIZ.split(',').includes(String(q.i))) : liste; // yalnız seçilen parçalar yeniden çekilir
const sira = [...yap], isci = async () => { for (let q; (q = sira.shift()); ) {
  const p = await b.newPage({ viewport: { width: 1600, height: 900 } }); await p.addInitScript(() => { window.KAYIT = 1; });
  await p.goto(`http://localhost:${process.env.PORT ?? 5199}/${q.yol}`); await p.waitForFunction(() => window.HAZIR === true, null, { timeout: 60000 });
  await p.evaluate((s) => { OYUN.S.r.setAnimationLoop(null); if (s) OYUN.oynatici.basla(s, () => {}); window.T0 = performance.now(); }, q.sahne);
  const d = join(is, 'p' + q.i); rmSync(d, { recursive: true, force: true }); mkdirSync(d, { recursive: true }); const n = Math.round(q.sure * fps);
  for (let k = 0; k < n; k++) { await p.evaluate(async ([k, fps]) => { const a = 1000 / fps; OYUN.dongu(T0 + (k * a)); await OYUN.S.r.backend.device?.queue.onSubmittedWorkDone(); }, [k, fps]); await p.screenshot({ path: `${d}/${String(k).padStart(5, '0')}.jpg`, type: 'jpeg', quality: 95 }); }
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(fps), '-i', `${d}/%05d.jpg`, '-c:v', 'libx264', '-crf', '16', '-preset', 'medium', '-pix_fmt', 'yuv420p', join(is, `p${q.i}.mp4`)]); console.log('parça', q.i, n, 'kare'); await p.close(); } };
await Promise.all(Array.from({ length: kosu }, isci));
// Ses: aynı parça gerçek zamanda bir kez daha koşar; oyunun ses çıkışı sayfanın içinde kaydedilir
for (const q of yap) {
  const p = await b.newPage({ viewport: { width: 640, height: 360 } });
  await p.addInitScript(() => { const bag = AudioNode.prototype.connect; AudioNode.prototype.connect = function (h, ...k) { if (h instanceof AudioDestinationNode) { const c = this.context; c.__kay ??= c.createMediaStreamDestination(); window.SESKAY = c.__kay; bag.call(this, c.__kay); } return bag.call(this, h, ...k); }; });
  await p.goto(`http://localhost:${process.env.PORT ?? 5199}/${q.yol}`); await p.waitForFunction(() => window.HAZIR === true, null, { timeout: 60000 });
  const b64 = await p.evaluate(async ([sure, sahne]) => {
    const r = OYUN.S.r; r.setAnimationLoop(null); await OYUN.ses.baslat(); if (!window.SESKAY) return null;
    const k = new MediaRecorder(SESKAY.stream, { mimeType: 'audio/webm;codecs=opus', audioBitsPerSecond: 256000 }), l = []; k.ondataavailable = (e) => l.push(e.data);
    const bitti = new Promise((c) => (k.onstop = c)); await new Promise((c) => { k.onstart = c; k.start(); }); if (sahne) OYUN.oynatici.basla(sahne, () => {}); OYUN.sonT = 0; r.setAnimationLoop((t) => OYUN.dongu(t)); await new Promise((c) => setTimeout(c, sure * 1000 + 150)); k.stop(); await bitti;
    const u = new Uint8Array(await new Blob(l).arrayBuffer()); let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768)); return btoa(s);
  }, [q.sure, q.sahne]);
  const w = join(is, `s${q.i}.webm`), v = join(is, `p${q.i}.mp4`), o = join(is, `v${q.i}.mp4`); if (!b64) throw new Error('ses yok: ' + q.yol); writeFileSync(w, Buffer.from(b64, 'base64'));
  const f = `apad,atrim=0:${q.sure},afade=t=in:d=0.25,afade=t=out:st=${q.sure - 0.3}:d=0.3`;
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', v, '-i', w, '-filter_complex', `[1:a]${f}[a]`, '-map', '0:v', '-map', '[a]', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-ar', '48000', o]); console.log('ses', q.i); await p.close();
}
await b.close();
writeFileSync(join(is, 'liste.txt'), liste.map((q) => `file 'v${q.i}.mp4'`).join('\n'));
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', join(is, 'liste.txt'), '-c', 'copy', '-movflags', '+faststart', cikti]); console.log('yazıldı', cikti);
