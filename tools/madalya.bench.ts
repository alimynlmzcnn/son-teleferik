// Madalya ölçümü: MOD ortam değişkeni ile tek bölüm. tools/madalya.sh hepsini koşut çalıştırır.
import { test } from 'vitest';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { DunyaSorgu } from '../src/world/yerlesim';
import { kos } from '../src/sim/kosu';
import type { KabinModu } from '../src/sim/kabin';
import type { Seviye } from '../src/sim/surucu';

const m = (process.env.MOD ?? 'zirve') as KabinModu;
const TOHUMLAR = [1, 2, 3, 4, 5, 6, 7, 8];
const SEVIYELER: Seviye[] = ['acemi', 'orta', 'usta'];

test('madalya ' + m, () => {
  const eski = JSON.parse(readFileSync('src/sim/kabin-tablo.json', 'utf8'));
  const q = new DunyaSorgu(m === 'tam' ? (eski.koy0 ?? 150) : 0);
  const sonuc: Record<string, { tohum: number; sure: number | null; kaza: number }[]> = {};
  for (const sv of SEVIYELER) {
    sonuc[sv] = TOHUMLAR.map((tohum) => {
      const r = kos(m, sv, tohum, q);
      return { tohum, sure: r.bitti ? +r.t.toFixed(3) : null, kaza: r.kazalar.length };
    });
  }
  mkdirSync('goruntu', { recursive: true });
  writeFileSync(`goruntu/madalya-${m}.json`, JSON.stringify(sonuc));
}, 900000);
