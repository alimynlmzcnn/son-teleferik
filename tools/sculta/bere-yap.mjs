// Şapka GLB'lerini üretir: node tools/sculta/bere-yap.mjs [ad...]
// Normaller ve sculta ek verileri atılır (toplam boyut sınırı); normaller yüklenirken hesaplanır.
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
const adlar = process.argv.slice(2).length ? process.argv.slice(2) : ['ponpon', 'tilki', 'kulaklik', 'kasket', 'kask', 'fener', 'tac'];
mkdirSync('public/varlik', { recursive: true });
let toplam = 0;
for (const ad of adlar) {
  const yol = `public/varlik/bere-${ad}.glb`;
  execFileSync('npx', ['-y', 'sculta-3d', 'eval', `tools/sculta/bere-${ad}.sculta`, '--no-strict', '--scene', '--out', yol], { stdio: 'ignore' });
  const b = readFileSync(yol), n = b.readUInt32LE(12), j = JSON.parse(b.subarray(20, 20 + n)), ikili = b.subarray(28 + n);
  const erisim = [], gorunum = [], parca = [];
  let boy = 0, ucgen = 0;
  const tasi = (i) => {
    const a = j.accessors[i], g = j.bufferViews[a.bufferView], uz = a.count * (a.type === 'VEC3' ? 3 : 1) * (a.componentType === 5123 ? 2 : 4), bas = (g.byteOffset ?? 0) + (a.byteOffset ?? 0), dolgu = (4 - (uz % 4)) % 4;
    parca.push(ikili.subarray(bas, bas + uz), Buffer.alloc(dolgu));
    gorunum.push({ buffer: 0, byteOffset: boy, byteLength: uz }); boy += uz + dolgu;
    erisim.push({ ...a, bufferView: gorunum.length - 1, byteOffset: 0 });
    return erisim.length - 1;
  };
  for (const m of j.meshes) { delete m.extras; for (const p of m.primitives) { ucgen += j.accessors[p.indices].count / 3; delete p.extras; p.attributes = { POSITION: tasi(p.attributes.POSITION) }; p.indices = tasi(p.indices); } }
  Object.assign(j, { accessors: erisim, bufferViews: gorunum, buffers: [{ byteLength: boy }], asset: { version: '2.0' } });
  let js = Buffer.from(JSON.stringify(j)); js = Buffer.concat([js, Buffer.alloc((4 - (js.length % 4)) % 4, 0x20)]);
  const bas = Buffer.alloc(20), ara = Buffer.alloc(8);
  bas.writeUInt32LE(0x46546c67, 0); bas.writeUInt32LE(2, 4); bas.writeUInt32LE(28 + js.length + boy, 8); bas.writeUInt32LE(js.length, 12); bas.writeUInt32LE(0x4e4f534a, 16);
  ara.writeUInt32LE(boy, 0); ara.writeUInt32LE(0x004e4942, 4);
  const cikti = Buffer.concat([bas, js, ara, ...parca]); writeFileSync(yol, cikti); toplam += cikti.length;
  console.log(ad, ucgen, 'üçgen', Math.round(cikti.length / 1024), 'KB');
}
console.log('toplam', Math.round(toplam / 1024), 'KB');
