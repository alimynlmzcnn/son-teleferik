// Donmuş sahnede her grubun GPU bedeli: node tools/maliyet.mjs "<sorgu>" [en] [boy] [dpr]
import { chromium } from 'playwright';
const [q, en = 1600, boy = 900, dpr = 1] = process.argv.slice(2);
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-unsafe-webgpu', '--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio'] });
const p = await b.newPage({ viewport: { width: +en, height: +boy }, deviceScaleFactor: +dpr }); await p.goto(`http://localhost:${process.env.PORT ?? 5199}/${q}&gpuolc=1`); await p.waitForFunction(() => window.HAZIR === true, null, { timeout: 60000 }); await p.waitForTimeout(800);
console.log(JSON.stringify(await p.evaluate(async () => {
  const S = OYUN.S, r = S.r; r.setAnimationLoop(null); let t = performance.now(); const dev = r.backend.device;
  const olc=async(n=26)=>{const l=[],g=window.GPUTIMER??=new OYUN.GT(r);for(let i=0;i<n;i++){t+=16.7;g.begin();OYUN.dongu(t);const q=await g.end();l.push(q?.delta??-1)}l.sort((a,b)=>a-b);return +l[n>>1].toFixed(2)};
  await olc(); const out = { tum: await olc(40), px: r.getPixelRatio() }; const sil = async (ad, kapa, ac) => { kapa(); await olc(6); out[ad] = +(out.tum - (await olc())).toFixed(2); ac(); };
  for (const g of S.sahne.children) if (g.visible && (g.children.length || g.isMesh) && !g.isLight) await sil(g.name || g.type + g.id, () => (g.visible = false), () => (g.visible = true));
  const alt = location.search.match(/alt=(\w+)/)?.[1]; if (alt) { const G = S.sahne.getObjectByName(alt), ks = {}; for (const c of G.children) (ks[c.name.replace(/\d+/g, '')] ??= []).push(c); for (const [ad, l] of Object.entries(ks)) await sil(alt + '/' + ad + 'x' + l.length + '=' + l.reduce((s, c) => s + (c.geometry?.instanceCount ?? 1), 0), () => l.forEach((c) => { c.__v = c.layers.mask; c.layers.mask = 0; }), () => l.forEach((c) => (c.layers.mask = c.__v))); }
  const isiklar = []; S.sahne.traverse((o) => { if (o.isDirectionalLight && o.castShadow) isiklar.push(o); }); await sil('golge(donuk)', () => { r.shadowMap.autoUpdate = false; r.shadowMap.needsUpdate = false; isiklar.forEach((l) => (l.shadow.autoUpdate = false)); S.csm?.lights?.forEach((l) => (l.shadow.autoUpdate = false)); }, () => { r.shadowMap.autoUpdate = true; isiklar.forEach((l) => (l.shadow.autoUpdate = true)); S.csm?.lights?.forEach((l) => (l.shadow.autoUpdate = true)); });
  await sil('sonislem', () => { S.__c = S.ciz; S.ciz = () => r.render(S.sahne, S.kam); }, () => (S.ciz = S.__c)); return out;
}))); await b.close();
