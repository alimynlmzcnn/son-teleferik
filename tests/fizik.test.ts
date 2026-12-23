import { expect, test } from 'vitest';
import { DT, ilkDurum, KizakSim, sonHiz } from '../src/sim/fizik';
import { kos } from '../src/sim/kosu';
import { Kabin } from '../src/sim/kabin';
import { Surucu } from '../src/sim/surucu';
import { DunyaSorgu } from '../src/world/yerlesim';
import { rng } from '../src/core/rng';
import { yukseklik } from '../src/track/arazi';
import { BOLUMLER } from '../src/track/parkur';

const q = new DunyaSorgu(0);
test('6.1 son hız: dik ~19, kapalı ~24 m/s', () => {
  expect(sonHiz(0.18, false)).toBeGreaterThan(18); expect(sonHiz(0.18, false)).toBeLessThan(20);
  expect(sonHiz(0.18, true)).toBeGreaterThan(23); expect(sonHiz(0.18, true)).toBeLessThan(25);
});
test('aynı girdi kaydı aynı sonucu verir', () => {
  const a = kos('orman', 'orta', 5, q), b = kos('orman', 'orta', 5, q);
  expect(a.t).toBe(b.t); expect(a.tablo).toEqual(b.tablo);
});
test('kare hızından bağımsız', () => {
  const kosFps = (fps: number) => {
    const sim = new KizakSim(ilkDurum(1100), q, 2100), su = new Surucu('orta', 2); let bir = 0;
    for (let k = 0; k < fps * 40; k++) { bir += 1 / fps; while (bir >= DT - 1e-9 && sim.d.t < 30) { sim.adim(su.girdi(sim.d)); bir -= DT; } }
    return [sim.d.x, sim.d.z, sim.d.t];
  };
  expect(kosFps(30)).toEqual(kosFps(144)); expect(kosFps(60)).toEqual(kosFps(144));
});
test('Usta kabini en az %4,5 geçer, Orta geride kalır, Acemi bitirir', () => {
  for (const b of BOLUMLER) {
    const k = new Kabin(b.id).sure, o = kos(b.id, 'orta', 3, q), u = kos(b.id, 'usta', 3, q), a = kos(b.id, 'acemi', 3, q);
    expect(u.t / k).toBeLessThan(0.955); expect(o.t).toBeGreaterThan(k); expect(a.bitti).toBe(true);
  }
});
test('200 rastgele girdi: sıkışma, düşme, sonsuz yuvarlanma yok', () => {
  for (let i = 0; i < 200; i++) {
    const r = rng(i * 31 + 7), b = BOLUMLER[i % 4], s0 = b.s0 + Math.floor(r() * 700); const sim = new KizakSim(ilkDurum(s0, r() * 20, 1), q, b.s1);
    let g = { yon: 0, kapan: false, kay: false, fren: false }, son = s0, sonT = 1;
    for (let k = 0; k < 120 * 25 && !sim.d.kaza && !sim.d.bitti; k++) {
      if (r() < 0.02) g = { yon: Math.floor(r() * 3) - 1, kapan: r() < 0.4, kay: r() < 0.35, fren: r() < 0.08 };
      sim.adim(g); const d = sim.d;
      if (!Number.isFinite(d.x + d.y + d.z + d.hiz)) throw new Error('NaN ' + i);
      if (d.y < yukseklik(d.x, d.z) - 0.6) throw new Error(`zemin altı ${i} s=${d.s} ${d.y - yukseklik(d.x, d.z)}`);
      if (Math.abs(d.s - son) > 1.5) { son = d.s; sonT = d.t; } else if (d.t - sonT > 9) throw new Error(`sıkıştı ${i} s=${d.s.toFixed(1)} u=${d.u.toFixed(1)}`);
    }
  }
});
