import { chromium } from 'playwright';
const K='goruntu/tur3';const b=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-webgpu','--use-angle=metal','--enable-gpu','--ignore-gpu-blocklist','--mute-audio']});
const p=await b.newPage({viewport:{width:1600,height:900}});p.on('console',m=>{if(['error','warning'].includes(m.type()))console.log(m.text().slice(0,300))});p.on('pageerror',e=>console.log('HATA',e.message));
await p.goto('http://localhost:5199/');await p.waitForFunction(()=>window.HAZIR===true,null,{timeout:60000});
await p.getByRole('button',{name:'Ayarlar'}).first().click();await p.waitForTimeout(500);await p.screenshot({path:K+'/ayar.png'});
for(const ad of ['Büyük yazı','Yüksek kontrast','Kamera sarsılsın','Hareket bulanıklığı']){const e=p.getByLabel(ad,{exact:false}).first();try{await e.click({timeout:1500})}catch(x){console.log('tıklanamadı',ad,x.message.slice(0,120))}}
await p.waitForTimeout(400);await p.screenshot({path:K+'/ayar2.png'});
await p.getByRole('button',{name:'Tamam'}).click();await p.waitForTimeout(400);await p.keyboard.press('Enter');await p.waitForTimeout(900);if(await p.evaluate(()=>OYUN.durum==='acilis'))await p.keyboard.press('Space');await p.waitForTimeout(400);await p.keyboard.down('ArrowUp');await p.waitForTimeout(6000);await p.screenshot({path:K+'/kontrast.png'});await p.keyboard.up('ArrowUp');
await p.reload();await p.waitForFunction(()=>window.HAZIR===true,null,{timeout:60000});console.log('kalıcı ayar:',await p.evaluate(()=>JSON.stringify(OYUN.ayar)));
for (const q of ['dusuk','orta','sinematik']){await p.goto('http://localhost:5199/?bolum=orman&metre=420&hud=0&k='+q);await p.waitForFunction(()=>window.HAZIR===true,null,{timeout:60000});await p.screenshot({path:`${K}/q-${q}.png`})}
await b.close();
