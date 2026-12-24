import { writeFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import type { BolumId } from '../src/contracts/types';
import { rng } from '../src/core/rng';
import { ligDurum, ligGecilen } from '../src/oyun/lig';
import { ESIK } from '../src/oyun/madalya';
import { ilkDurum, KizakSim } from '../src/sim/fizik';
import { Surucu, type Seviye } from '../src/sim/surucu';
import { BOLUMLER } from '../src/track/parkur';
import { DunyaSorgu } from '../src/world/yerlesim';

const MODLAR: readonly BolumId[] = ['zirve', 'orman', 'koy', 'sehir'];
const SEVIYELER: readonly Seviye[] = ['acemi', 'orta', 'usta'];
/** Dede dışındaki dokuz rakibin acemi (1) ile usta (0) arasındaki yeri; tepeye doğru aralar daralır */
const BASAMAK = [1, 0.8, 0.63, 0.48, 0.36, 0.25, 0.16, 0.08, 0];

/** Botların tohumu süreyi neredeyse değiştirmez. Ara süreler için ustalık 0..2 arasıdır ve her 60 metrede iki komşu seviyeden biri sürer. */
function sur(mod: BolumId, ustalik: number, tohum: number, dunya: DunyaSorgu): number | null {
  const { s0, s1 } = BOLUMLER.find((b) => b.id === mod)!, r = rng(tohum);
  let sim = new KizakSim(ilkDurum(s0), dunya, s1), kn = s0, kaza = 0, dilim = -1, secili = 0;
  const kur = () => SEVIYELER.map((s) => new Surucu(s, tohum + kaza * 7, dunya.tKoy0));
  let botlar = kur();
  while (sim.d.t < 300 && !sim.d.bitti && kaza <= 10) {
    const n = Math.floor((sim.d.s - s0) / 60);
    if (n > dilim) { dilim = n; secili = Math.min(2, Math.floor(ustalik) + (r() < ustalik % 1 ? 1 : 0)); }
    // Hepsi her adımda sürer: seviye değişince gecikme kuyruğu boş kalmaz
    const girdiler = botlar.map((b) => b.girdi(sim.d)); sim.adim(girdiler[secili]); const d = sim.d;
    if (d.s > kn + 130) kn = Math.floor((d.s - s0) / 130) * 130 + s0;
    if (d.kaza) { kaza++; sim = new KizakSim(ilkDurum(kn, 7, d.t + 3), dunya, s1); botlar = kur(); }
  }
  return sim.d.bitti ? sim.d.t : null;
}

test.runIf(process.env.YAZ)('tabloyu ölç', () => {
  const dunya = new DunyaSorgu(), tablo: Record<string, number[]> = {};
  for (const mod of MODLAR) {
    const havuz: number[] = [];
    for (let i = 0; i <= 40; i++) for (let t = 1; t <= 4; t++) { const s = sur(mod, i / 20, t * 101 + i, dunya); if (s !== null) havuz.push(Math.round(s * 100) / 100); }
    const acemi = sur(mod, 0, 1, dunya)!, usta = sur(mod, 2, 1, dunya)!;
    let once = Infinity;
    tablo[mod] = BASAMAK.map((w, i) => {
      const hedef = usta + (acemi - usta) * w, kalan = 8 - i;
      const uygun = [...new Set(havuz)].filter((s) => s < once - 0.4).sort((a, b) => Math.abs(a - hedef) - Math.abs(b - hedef));
      expect(uygun.length, `${mod}: ${kalan} basamak daha var`).toBeGreaterThan(0);
      return (once = uygun[0]);
    });
    process.stdout.write(`${mod}: ${tablo[mod].join(' ')} | dede ${ESIK[mod][3].toFixed(2)}\n`);
  }
  writeFileSync('src/oyun/lig-tablo.json', JSON.stringify(tablo) + '\n');
}, 600000);

test('on rakip yavaştan hızlıya, en hızlısı Dede ve rekoru', () => {
  for (const m of MODLAR) {
    const r = ligDurum(m, null).rakipler;
    expect(r).toHaveLength(10); expect(r[9].ad).toBe('Dede'); expect(r[9].sure).toBeLessThanOrEqual(ESIK[m][3]);
    for (let i = 1; i < 10; i++) expect(r[i - 1].sure - r[i].sure, `${m} ${i}`).toBeGreaterThan(0.15);
  }
});
test('aralar bir iki koşuda geçilecek kadar küçük', () => {
  for (const m of MODLAR) { const r = ligDurum(m, null).rakipler; for (let i = 1; i < 10; i++) expect(r[i - 1].sure - r[i].sure, `${m} ${i}`).toBeLessThan(7); }
});
test('sıra ve sıradaki en iyi süreden çıkar', () => {
  const r = ligDurum('orman', null);
  expect(r).toMatchObject({ sira: 11, siradaki: { ad: 'Nermin' } });
  expect(ligDurum('orman', r.rakipler[2].sure)).toMatchObject({ sira: 8, siradaki: { ad: 'Yusuf' } });
  expect(ligDurum('orman', 1)).toMatchObject({ sira: 1, siradaki: null });
  expect(ligDurum('orman', NaN).sira).toBe(11);
});
test('geçilenler yalnız bu koşuda ilk kez geçilenlerdir', () => {
  const s = ligDurum('koy', null).rakipler.map((r) => r.sure), ad = (l: { ad: string }[]) => l.map((r) => r.ad);
  expect(ad(ligGecilen('koy', null, s[1]))).toEqual(['Nermin', 'Nuri']);
  expect(ad(ligGecilen('koy', s[1], s[3]))).toEqual(['Sevim', 'Yusuf']);
  expect(ligGecilen('koy', s[3], s[1])).toEqual([]);
  expect(ligGecilen('koy', null, 999)).toEqual([]);
});
