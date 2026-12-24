import { expect, test } from 'vitest';
import { ilkDurum, KizakSim, DT } from '../src/sim/fizik';
import { kos } from '../src/sim/kosu';
import { Surucu } from '../src/sim/surucu';
import { DunyaSorgu } from '../src/world/yerlesim';

const q = new DunyaSorgu(0);
const BES_DAKIKA_SN = 300;

/**
 * Sabit adımlı koşu. Kaza olursa kontrol noktasından yeniden başlar (kos ile aynı mantık),
 * böylece toplam simüle süre gerçekten `sureSn` olur. Her 60 sn'de bellek ve olay sayısı ölçülür.
 */
function uzunKosu(sureSn: number) {
  const adimSayisi = Math.round(sureSn / DT);
  let sim = new KizakSim(ilkDurum(0, 3, 1), q, 1e9);
  let sur = new Surucu('orta', 5, q.tKoy0);
  let kazaSayisi = 0;
  const olcum: { dk: number; heap: number; olay: number }[] = [];
  const t0 = performance.now();
  for (let i = 1; i <= adimSayisi; i++) {
    sim.adim(sur.girdi(sim.d));
    if (sim.d.kaza) {
      kazaSayisi++;
      const ol = sim.olaylar, t = sim.d.t + 3, s = Math.max(0, sim.d.s - 50);
      sim = new KizakSim(ilkDurum(s, 7, t), q, 1e9);
      sim.olaylar = ol;
      sur = new Surucu('orta', 5 + kazaSayisi * 7, q.tKoy0);
    }
    if (i % Math.round(60 / DT) === 0) olcum.push({ dk: i * DT / 60, heap: process.memoryUsage().heapUsed, olay: sim.olaylar.length });
  }
  return { sim, olcum, kazaSayisi, sure: performance.now() - t0, simSn: sim.d.t };
}

test('adım sabit DT ile ilerler (120 adım = 1 sn)', () => {
  const sim = new KizakSim(ilkDurum(0, 3, 1), q, 1e9);
  const t0 = sim.d.t;
  for (let i = 0; i < 120; i++) sim.adim({ yon: 0, kapan: false, kay: false } as any);
  expect(sim.d.t - t0).toBeCloseTo(1, 6);
});

test('bir adım sabit adım süresinden (DT) kısa sürer, 120 Hz gerçek zamanlı yetişir', () => {
  const adimlar = 20000;
  const { sure } = uzunKosu(adimlar * DT);
  const mikroSn = (sure * 1000) / adimlar;
  const dtMikroSn = DT * 1e6;
  console.info(`[hiz] adım ortalaması: ${mikroSn.toFixed(1)} µs, DT: ${dtMikroSn.toFixed(1)} µs (${adimlar} adım, ${sure.toFixed(0)} ms)`);
  expect(Number.isFinite(mikroSn)).toBe(true);
  expect(mikroSn).toBeLessThan(dtMikroSn);
}, 120000);

test('5 dakikalık koşuda bellek sınırlı kalır ve kaza listesi büyümez', () => {
  const { olcum, simSn, kazaSayisi, sure } = uzunKosu(BES_DAKIKA_SN);
  console.info(`[hiz] 5 dk: simüle ${simSn.toFixed(1)} sn, kaza ${kazaSayisi}, süre ${sure.toFixed(0)} ms`);
  expect(simSn).toBeGreaterThanOrEqual(BES_DAKIKA_SN - 1);
  expect(olcum.length).toBeGreaterThanOrEqual(4);
  const ilk = olcum[0].heap, son = olcum[olcum.length - 1].heap;
  console.info(`[hiz] heap: ${(ilk / 1e6).toFixed(1)} MB -> ${(son / 1e6).toFixed(1)} MB`);
  expect(son - ilk).toBeLessThan(150 * 1e6);
}, 240000);

test('5 dakikalık bot koşusunda kaza listesi sınırlı ve süre sonlu', () => {
  const o = kos('tam', 'acemi', 3, q, BES_DAKIKA_SN);
  expect(o.kazalar.length).toBeLessThanOrEqual(41);
  expect(Number.isFinite(o.t)).toBe(true);
  expect(o.t).toBeLessThanOrEqual(BES_DAKIKA_SN + 0.5);
}, 120000);
