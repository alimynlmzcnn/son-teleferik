import { expect, test } from 'vitest';
import { idealU, kardanAdamlar, KardanAdamSim, SAPMA, VURUS } from '../src/sim/kardanadam';
import { engelUzakligi } from '../src/sim/jeton';
import { ilkDurum, KizakSim } from '../src/sim/fizik';
import { Surucu } from '../src/sim/surucu';
import { BOLUMLER, izdusum, yolda } from '../src/track/parkur';
import { DunyaSorgu, dunyaKur } from '../src/world/yerlesim';
import type { Olay } from '../src/contracts/types';

const L = kardanAdamlar();
const durum = (no: number, ek: object = {}) => ({ ...ilkDurum(L[no].s, 10, 1), x: L[no].x, y: L[no].y, z: L[no].z, ...ek });

test('bölüm başına 4-6, sıralı, numaralar liste sırası', () => {
  for (const b of BOLUMLER) { const n = L.filter((k) => k.s >= b.s0 && k.s < b.s1).length; expect(n, b.ad).toBeGreaterThanOrEqual(4); expect(n).toBeLessThanOrEqual(6); }
  L.forEach((k, i) => { expect(k.no).toBe(i); if (i) expect(k.s - L[i - 1].s).toBeGreaterThanOrEqual(60); });
});
test('engelsiz, yol içinde, ideal çizginin yarım metre dışında', () => {
  for (const k of L) {
    expect(Math.min(...dunyaKur().engeller.map((e) => engelUzakligi(e, k.x, k.z)))).toBeGreaterThanOrEqual(1.4);
    const i = izdusum(k.x, k.z);
    expect(Math.abs(i.u)).toBeLessThanOrEqual(yolda(i.s).en / 2 - 0.4);
    expect(Math.abs(Math.abs(i.u - idealU(k.s)) - SAPMA), `s=${k.s}`).toBeLessThan(0.15);
  }
});
test('çarpınca bir kez devrilir, hız %3 düşer, turbo sürer', () => {
  const a = new KardanAdamSim(), d = durum(0, { turbo: 1.5, turboGuc: 2 }), ol: Olay[] = [];
  a.kontrol(d, ol); a.kontrol(d, ol);
  expect(ol).toHaveLength(1); expect(ol[0].tur).toBe('kardanadam');
  expect(d.hiz).toBeCloseTo(9.7); expect(d.turbo).toBe(1.5); expect(a.sayi).toBe(1); expect(d.kaza).toBeNull();
  a.sifirla(); expect(a.sayi).toBe(0); expect(a.devrik[0]).toBe(0);
});
test('üstünden uçulur, yanından geçilir', () => {
  const a = new KardanAdamSim(), ol: Olay[] = [];
  a.kontrol(durum(0, { y: L[0].y + 2 }), ol);
  a.kontrol(durum(0, { x: L[0].x + VURUS + 0.1 }), ol);
  expect(ol).toHaveLength(0);
});
test('usta çizgisi çoğunu ıskalar, koşu tekrarlanabilir', () => {
  const kos = () => {
    const sim = new KizakSim(ilkDurum(0), new DunyaSorgu()), a = new KardanAdamSim(), su = new Surucu('usta'), ol: Olay[] = [];
    for (let i = 0; i < 120 * 420 && !sim.d.bitti; i++) { sim.olaylar.length = 0; sim.adim(su.girdi(sim.d)); a.kontrol(sim.d, ol); }
    return { kim: ol.map((o) => o.no), s: sim.d.s };
  };
  const bir = kos();
  console.log('usta devirdi', bir.kim.length, '/', L.length, 's', bir.s.toFixed(0), L.map((k) => k.s).join(' '));
  expect(bir.kim.length).toBeLessThanOrEqual(L.length / 2);
  expect(kos().kim).toEqual(bir.kim);
});
