import { chromium } from 'playwright';
const b=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-webgpu','--use-angle=metal','--enable-gpu','--ignore-gpu-blocklist','--mute-audio']});
const p=await b.newPage({viewport:{width:1280,height:720}}),log=new Set();p.on('console',m=>{if(['error','warning'].includes(m.type()))log.add(m.text().slice(0,300))});p.on('pageerror',e=>log.add('HATA '+e.message));
await p.goto('http://localhost:5201/?bolum=tam&oynat=1&oto=orta');await p.waitForFunction(()=>window.HAZIR===true,null,{timeout:90000});let d,i=0,o='';const t=Date.now();
do{await p.waitForTimeout(1500);d=await p.evaluate(()=>[OYUN.durum,Math.round(OYUN.sim.d.s),+OYUN.sim.d.t.toFixed(1)]);if(d[0]!==o){console.log(JSON.stringify(d));o=d[0];if(o==='son'||o==='sonuc')await p.screenshot({path:`goruntu/tur5/tam-${i++}.png`})}if(o==='kaza')await p.keyboard.press('Space')}while(o!=='sonuc'&&Date.now()-t<560000);
console.log('konsol',[...log]);await b.close();
