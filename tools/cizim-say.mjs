// Çizim çağrılarını grup ve geçişe göre döker, çizim döngüsünün CPU payını ölçer: node tools/cizim-say.mjs "<sorgu>"
import { chromium } from 'playwright';
const [q] = process.argv.slice(2);
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-unsafe-webgpu', '--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio'] });
const p = await b.newPage({ viewport: { width: 1600, height: 900 } });
await p.goto(`http://localhost:${process.env.PORT ?? 5199}/${q}&hud=0&gpuolc=1&k=yuksek`); await p.waitForFunction(() => window.HAZIR === true && window.OYUN?.GT, null, { timeout: 60000 }); await p.waitForTimeout(500);
const s = await p.evaluate(async () => {
  const S = OYUN.S, r = S.r; r.setAnimationLoop(null); r.info.autoReset = false; let t = performance.now();
  const kare = () => { t += 16.7; r.info.reset(); OYUN.dongu(t); };
  for (let i = 0; i < 60; i++) { kare(); await new Promise((c) => setTimeout(c, 16)); }
  const ust = (o) => { let a = o; while (a.parent && a.parent !== S.sahne) a = a.parent; return a.parent ? a.name || a.type : 'sahne-disi'; };
  const say = {}; const eski = r.backend.draw; let sure = 0, n = 0;
  r.backend.draw = function (ro, info) { const o = ro.object, k = ro.camera, gecis = k.isOrthographicCamera ? 'orto' + Math.round(k.right - k.left) : 'kamera'; const bos = o.geometry.drawRange.start >= 1e8; if (!bos) { const a = ust(o) + ' ' + gecis + ' ' + (ro.material.name || ro.material.type).slice(0, 18); say[a] = (say[a] ?? 0) + 1; n++; } return eski.call(this, ro, info); };
  kare(); r.backend.draw = eski; const toplam = r.info.render.drawCalls;
  // süre: nesne başına yol (_renderObjectDirect) ile bütün kare
  const d = r._handleObjectFunction, f = r._renderObjectDirect; let ic = 0; r._renderObjectDirect = function (...a) { const c = performance.now(); f.apply(this, a); ic += performance.now() - c; }; r._handleObjectFunction = r._renderObjectDirect;
  let cpu = 0; const N = 200; for (let i = 0; i < N; i++) { const c = performance.now(); kare(); cpu += performance.now() - c; if (i % 4 === 3) await new Promise((c) => setTimeout(c, 4)); }
  r._renderObjectDirect = f; r._handleObjectFunction = d;
  return { toplam, n, cpu: cpu / N, nesne: ic / N, say };
});
console.log('çizim', s.toplam, 'cpu ms', s.cpu.toFixed(2), 'nesne yolu ms', s.nesne.toFixed(2));
const g = {}; for (const [a, v] of Object.entries(s.say)) { const [u, gc] = a.split(' '); g[u + ' ' + gc] = (g[u + ' ' + gc] ?? 0) + v; }
console.log(Object.entries(g).sort((a, b) => b[1] - a[1]).map((x) => x.join(': ')).join(' | '));
console.log(Object.entries(s.say).sort((a, b) => b[1] - a[1]).slice(0, 25).map((x) => x.join(': ')).join('\n'));
const w = await p.evaluate(async () => { const q = OYUN.S.r.backend.device.queue, f = q.writeBuffer.bind(q), m = {}, k2 = (window.K2 = {}); let t = performance.now() + 9e4;
  q.writeBuffer = (...a) => { const buf = a[0], k = (buf.label || '?').replace(/_?\d+$/, '').slice(0, 30) + ' ' + buf.size; if (buf.size > 4000) { const e = []; OYUN.S.sahne.traverse((o) => { if (!o.isMesh) return; if (o.skeleton?.boneMatrices?.byteLength === buf.size) e.push('kemik:' + o.name); for (const [an, at] of Object.entries(o.geometry.attributes)) { const ar = at.data?.array ?? at.array; if (ar === a[2]) e.push(an + ':' + (o.name || o.parent?.name || o.parent?.parent?.name)); } if (o.instanceMatrix?.array === a[2]) e.push('ornek:' + (o.name || o.parent?.name || o.parent?.parent?.name)); }); if (e.length) k2[k] = [...new Set(e)].slice(0, 3).join(','); else k2[k] ??= a[2].constructor.name + ' ' + new Error().stack.split('\n').slice(2, 6).map((x) => x.trim().split(' ')[1]).join('<'); } const v = (m[k] ??= [0, 0]); v[0]++; const n = a[4] !== undefined ? a[4] * (a[2].BYTES_PER_ELEMENT ?? 1) : a[2].byteLength - (a[3] ?? 0) * (a[2].BYTES_PER_ELEMENT ?? 1); v[1] += n; return f(...a); };
  for (let i = 0; i < 60; i++) { await new Promise((c) => requestAnimationFrame(c)); t += 16.7; OYUN.dongu(t); } delete q.writeBuffer; return { m, k2 }; });
const wl = Object.entries(w.m); console.log('writeBuffer/kare', (wl.reduce((a, x) => a + x[1][0], 0) / 60).toFixed(0), 'KB/kare', (wl.reduce((a, x) => a + x[1][1], 0) / 61440).toFixed(0));
console.log(wl.sort((a, b) => b[1][1] - a[1][1]).slice(0, 14).map(([k, v]) => k + ' x' + (v[0] / 60).toFixed(1) + ' ' + (v[1] / 61440).toFixed(1) + 'KB ' + (w.k2[k] ?? '')).join('\n'));
// rAF hızında: kare başına CPU ve örneklemeli profil
const c = await p.context().newCDPSession(p); await c.send('Profiler.enable'); await c.send('Profiler.setSamplingInterval', { interval: 100 }); await c.send('Profiler.start');
const h = await p.evaluate(async () => { const l = []; let t = performance.now() + 1e5; for (let i = 0; i < 300; i++) { await new Promise((c) => requestAnimationFrame(c)); t += 16.7; const a = performance.now(); OYUN.dongu(t); l.push(performance.now() - a); } l.sort((x, y) => x - y); return { orta: l[150], p95: l[285] }; });
const { profile: pr } = await c.send('Profiler.stop');
console.log('rAF hızında cpu ms orta', h.orta.toFixed(2), 'p95', h.p95.toFixed(2));
const ad = new Map(pr.nodes.map((n) => [n.id, n])), sz = {}, ds = {}; let top = 0;
pr.samples.forEach((id, i) => { const f = ad.get(id).callFrame; if (/^\((idle|program|root)\)$/.test(f.functionName)) return; const ms = pr.timeDeltas[i] / 1000 / 300; top += ms; const d = f.url.split('?')[0].split('/').slice(-2).join('/') || f.functionName; ds[d] = (ds[d] ?? 0) + ms; const k = f.functionName + ' ' + d; sz[k] = (sz[k] ?? 0) + ms; });
const bas = (o, n) => Object.entries(o).sort((a, b) => b[1] - a[1]).slice(0, n).map(([k, v]) => k + ' ' + v.toFixed(3)).join('\n');
console.log('profil toplam ms/kare', top.toFixed(2)); console.log(bas(ds, 10)); console.log('--'); console.log(bas(sz, 22));
await b.close();
