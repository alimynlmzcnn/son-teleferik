import { beforeEach, expect, test } from 'vitest';
import { bugun, gunlukDurum, gunlukIsle, gunlukOdul, gununInisi } from '../src/oyun/gunluk';
import { kayitYaz } from '../src/ui/kayit';
import { ilkDurum, KizakSim } from '../src/sim/fizik';
import { Surucu } from '../src/sim/surucu';
import { BOLUMLER } from '../src/track/parkur';
import { DunyaSorgu } from '../src/world/yerlesim';
import type { Kural } from '../src/contracts/ilerleme';

const gun = (n: number) => new Date(Date.UTC(2026, 0, 1 + n)).toISOString().slice(0, 10);
beforeEach(() => kayitYaz('gunluk', null));

test('bugun yerel takvim gününü yazar', () => { expect(bugun(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05'); });
test('aynı gün aynı iniş; 14 günlük hiçbir pencerede tekrar yok', () => {
  expect(gununInisi('2026-12-24')).toEqual(gununInisi('2026-12-24'));
  const adlar = Array.from({ length: 800 }, (_, i) => gununInisi(gun(i)).ad);
  for (let i = 0; i + 14 <= adlar.length; i++) expect(new Set(adlar.slice(i, i + 14)).size).toBe(14);
});
test('gök kimlikleri atölyedekilerden, bölüm ve metin tutarlı', () => {
  for (let i = 0; i < 100; i++) {
    const g = gununInisi(gun(i));
    expect([undefined, 'sabah', 'sis', 'dolunay', 'tipi', 'kutup']).toContain(g.gok);
    expect(['zirve', 'orman', 'koy', 'sehir']).toContain(g.mod);
    expect(g.tanim).not.toMatch(/undefined/);
    expect(Number.isInteger(g.kural.jeton)).toBe(true);
  }
});
test('seri art arda günlerde artar, ödül 7. günde tavana varır', () => {
  const odul: number[] = [];
  for (let i = 0; i < 9; i++) { const r = gunlukIsle(gun(i), 60); expect(r.seri).toBe(i + 1); odul.push(r.odul); }
  expect(odul).toEqual([40, 50, 60, 70, 80, 90, 100, 100, 100]);
  expect(gunlukOdul(1000)).toBe(100);
});
test('aynı gün ikinci bitiriş ödül vermez, en iyiyi tutar', () => {
  gunlukIsle(gun(0), 60); expect(gunlukIsle(gun(0), 70)).toEqual({ seri: 1, odul: 0 }); gunlukIsle(gun(0), 55);
  expect(gunlukDurum(gun(0))).toEqual({ seri: 1, bugun: true, enIyi: 55 });
});
test('ertesi gün seri durur, bir gün kaçınca 1den başlar', () => {
  gunlukIsle(gun(0), 60); gunlukIsle(gun(1), 60);
  expect(gunlukDurum(gun(2))).toEqual({ seri: 2, bugun: false, enIyi: null });
  expect(gunlukDurum(gun(3)).seri).toBe(0);
  expect(gunlukIsle(gun(3), 60)).toEqual({ seri: 1, odul: 40 });
});
test('saat geri alınınca seri ve ödül şişmez', () => {
  for (let i = 0; i < 5; i++) gunlukIsle(gun(i), 60);
  for (const i of [3, 2, 0]) expect(gunlukIsle(gun(i), 30)).toEqual({ seri: 5, odul: 0 });
  expect(gunlukIsle(gun(4), 60)).toEqual({ seri: 5, odul: 0 });
  expect(gunlukIsle(gun(5), 60).seri).toBe(6);
});
test('çok ileri tarihli kayıt oyuncuyu kilitlemez', () => {
  kayitYaz('gunluk', { gun: '2036-01-01', seri: 40 });
  expect(gunlukIsle(gun(0), 60)).toEqual({ seri: 1, odul: 40 });
});
test('bozuk kayıt hata atmaz, seri uydurmaz', () => {
  for (const k of ['x', 7, [], { gun: 5, seri: 9 }, { gun: 'dün', seri: 9 }, { gun: gun(0), seri: -3 }, { gun: gun(0), seri: 'çok', enIyi: {} }]) {
    kayitYaz('gunluk', k); expect(gunlukDurum(gun(0)).seri).toBe(0); expect(gunlukDurum(gun(0)).enIyi).toBeNull();
    expect(gunlukIsle(gun(1), 60).seri).toBe(1);
  }
});
/** kosu.kos kural almaz; aynı döngünün kurallı kısa hali */
function biter(mod: (typeof BOLUMLER)[number]['id'], kural: Kural, dunya: DunyaSorgu) {
  const { s0, s1 } = BOLUMLER.find((b) => b.id === mod)!;
  let sim = new KizakSim(ilkDurum(s0), dunya, s1, kural), sur = new Surucu('usta', 3, dunya.tKoy0), kn = s0, kaza = 0;
  while (sim.d.t < 600 && !sim.d.bitti && kaza <= 40) {
    sim.adim(sur.girdi(sim.d)); const d = sim.d;
    if (d.s > kn + 130) kn = Math.floor((d.s - s0) / 130) * 130 + s0;
    if (d.kaza) { kaza++; sim = new KizakSim(ilkDurum(kn, 7, d.t + 3), dunya, s1, kural); sur = new Surucu('usta', 3 + kaza * 7, dunya.tKoy0); }
  }
  return sim.d.bitti;
}
test('her günlük kural her bölümde bitirilebilir', () => {
  // Fiziği yalnız tutuş ve sürtünme değiştirir; aynı çift bir kez sürülür
  const dunya = new DunyaSorgu(), kurallar = new Map(Array.from({ length: 30 }, (_, i) => gununInisi(gun(i))).map((g) => [`${g.kural.tutus}/${g.kural.surtunme}`, g]));
  for (const g of kurallar.values()) for (const b of BOLUMLER) expect(biter(b.id, g.kural, dunya), `${g.ad}/${b.id}`).toBe(true);
}, 120000);
