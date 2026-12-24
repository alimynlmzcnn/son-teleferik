// Ölçülmüş bot süreleri ve kabin tablosundan madalya eşikleri. Sıra: bronz > gümüş > altın > dede.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';

const MODLAR = ['zirve', 'orman', 'koy', 'sehir', 'tam'];
const KABIN_ORAN = 0.96; // src/sim/kabin.ts ile aynı
const tablo = JSON.parse(readFileSync('src/sim/kabin-tablo.json', 'utf8'));
const adim = (v) => Math.ceil(v * 10 - 1e-9) / 10; // 0,1 sn'ye yukarı yuvarla
const medyan = (d) => { const s = [...d].sort((a, b) => a - b), k = s.length >> 1; return s.length % 2 ? s[k] : (s[k - 1] + s[k]) / 2; };
const cikti = {}, olcum = {};

for (const m of MODLAR) {
  const yol = `goruntu/madalya-${m}.json`;
  if (!existsSync(yol)) throw new Error(`${yol} yok: önce tools/madalya.sh`);
  const veri = JSON.parse(readFileSync(yol, 'utf8'));
  const sureler = (sv) => veri[sv].map((k) => k.sure).filter((x) => x !== null);
  const acemi = sureler('acemi'), orta = sureler('orta'), usta = sureler('usta');
  if (!orta.length || !usta.length) throw new Error(`${m}: orta ya da usta koşusu bitmedi`);
  const kabin = tablo[m][tablo[m].length - 1] * KABIN_ORAN;
  const ortaMed = medyan(orta), ustaMed = medyan(usta), enIyi = Math.min(...usta);
  const esik = [adim(ortaMed * 1.03), adim(kabin), adim(ustaMed * 1.02), adim(enIyi)];
  if (!(esik[0] > esik[1] && esik[1] > esik[2] && esik[2] > esik[3])) throw new Error(`${m}: sıra bozuk ${esik}`);
  cikti[m] = esik;
  olcum[m] = {
    orta: +ortaMed.toFixed(2), usta: +ustaMed.toFixed(2), enIyiUsta: +enIyi.toFixed(2), kabin: +kabin.toFixed(2),
    acemiBronzOrani: +(acemi.filter((x) => x <= esik[0]).length / Math.max(1, acemi.length)).toFixed(2),
    ortaBronzOrani: +(orta.filter((x) => x <= esik[0]).length / orta.length).toFixed(2),
    ustaAltinOrani: +(usta.filter((x) => x <= esik[2]).length / usta.length).toFixed(2),
    ustaDedeOrani: +(usta.filter((x) => x <= esik[3]).length / usta.length).toFixed(2),
  };
}
const yaz = process.env.YAZ === '1';
console.log(JSON.stringify({ esik: cikti, olcum }, null, 1));
if (yaz) writeFileSync('src/oyun/madalya-tablo.json', JSON.stringify({ ...cikti, _olcum: olcum }, null, 1) + '\n');
