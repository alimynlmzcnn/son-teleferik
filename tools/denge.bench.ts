// Denge raporu: MOD ortam değişkeni ile tek bölüm. tools/denge.sh hepsini koşut çalıştırır.
import { test } from 'vitest';
import { appendFileSync, writeFileSync, existsSync, readFileSync } from 'node:fs';
import { DunyaSorgu, dunyaKur } from '../src/world/yerlesim';
import { kos } from '../src/sim/kosu';
const m = (process.env.MOD ?? 'zirve') as any, L = (...a: any[]) => appendFileSync(`goruntu/denge-${m}.txt`, a.join(' ') + '\n');
test('denge ' + m, () => {
  writeFileSync(`goruntu/denge-${m}.txt`, '');
  const a = Date.now(); const w = dunyaKur(); L('dünya', Date.now() - a, 'ms', w.nesneler.length, w.engeller.length);
  if (m === 'zirve') { const say: any = {}; for (const n of w.nesneler) say[n.tur] = (say[n.tur] ?? 0) + 1; L(JSON.stringify(say)); }
  const eski = JSON.parse(readFileSync('src/sim/kabin-tablo.json', 'utf8'));
  const q = new DunyaSorgu(m === 'tam' ? (eski.koy0 ?? 150) : 0);
  for (const sv of ['acemi', 'orta', 'usta'] as const) {
    const b = Date.now(), r = kos(m, sv, 3, q);
    if (sv === 'orta') writeFileSync(`goruntu/tablo-${m}.json`, JSON.stringify(r.tablo.map((v) => +v.toFixed(3))));
    L(m, sv, r.t.toFixed(1), r.bitti ? '' : 'BİTMEDİ', 'ort', r.ortHiz.toFixed(1), 'maks', r.enHiz.toFixed(1), 'hava', r.hava.toFixed(2), 'yakın', r.yakin, 'sürt', r.surtunme, r.kazalar.length, JSON.stringify(r.kazalar.slice(0, 7)), Date.now() - b, 'ms');
  }
});
void existsSync;
