import { expect, test } from 'vitest';
import type { PuanOlay } from '../src/contracts/ilerleme';
import type { KizakDurum, Olay, OlayTuru } from '../src/contracts/types';
import { Puan, ZINCIR } from '../src/oyun/puan';
import { ilkDurum } from '../src/sim/fizik';

const olay = (tur: OlayTuru, deger = 0): Olay => ({ tur, t: 0, deger, x: 0, y: 0, z: 0 });
const kilPayi = (m = 1) => olay('yakinGecis', m);
const kayma = (m = 2) => olay('kaymaBit', m);

/** Her kare: yol (m) ileri, dt (sn) zaman ilerler, olaylar işlenir */
function kur(s0 = 0) {
  const p = new Puan(), d: KizakDurum = ilkDurum(s0); p.sifirla(s0);
  const kare = (ol: Olay[] = [], yol = 0, dt = 1 / 60): PuanOlay[] => {
    d.t += dt; d.s += yol; return [...p.guncelle(d, ol)];
  };
  return { p, d, kare };
}

test('geri sürüş metre puanı vermez, kontrol noktasından sonra yalnız yeni yol sayılır', () => {
  const { p, d, kare } = kur();
  kare([], 50); expect(p.puan).toBe(50);
  d.s = 30; kare([], 0); expect(p.puan).toBe(50);
  p.konum(20); kare([], 40); // s 30 -> 70: yalnız 50 üstü 20 m puan
  expect(p.puan).toBe(70);
});

test('aynı kayma 10 m içinde tekrar puan vermez, 10 m sonra verir', () => {
  const { p, kare } = kur();
  kare([kayma(2)]);
  kare([kayma(2)], 5);
  expect(p.kombo).toMatchObject({ halka: 1, puan: 180 });
  kare([kayma(2)], 5); // puan 180 * önceki çarpan 1; sonra çarpan 2
  expect(p.kombo).toMatchObject({ halka: 2, puan: 360, carpan: 2 });
});

test('kayma değeri 4 ile sınırlanır, eşik değerinde (0,45) hiç puan vermez', () => {
  const { p, kare } = kur();
  kare([kayma(ZINCIR.kaymaEnAz)]);
  expect(p.kombo.halka).toBe(0);
  const q = kur(); q.kare([kayma(1000)]);
  expect(q.p.kombo.puan).toBe(360);
  expect(p.kombo.puan).toBe(0);
});

test('zincir süresi sınırı: süre dolmadan kopmaz, tam dolunca kopar', () => {
  const a = kur(); a.kare([kilPayi()]); a.kare([], 0, ZINCIR.sure - 0.001);
  expect(a.p.kombo.halka).toBe(1);
  const b = kur(); b.kare([kilPayi()]); b.kare([], 0, ZINCIR.sure);
  expect(b.p.kombo.halka).toBe(0);
});

test('kaza sonrası aynı yerde zincir uzar ama puan vermez, geçilmemiş yol da puan vermez', () => {
  const { p, kare } = kur();
  kare([], 100);
  kare([kilPayi(1)]);
  expect(p.kombo.puan).toBe(50);
  kare([olay('kaza')]);
  expect(p.kombo.halka).toBe(0);
  expect(p.puan).toBe(125); // 100 metre + açık 50 puanın yarısı (25)
  kare([kilPayi(1)], -5);
  expect(p.kombo).toMatchObject({ halka: 1, puan: 0 });
  expect(p.puan).toBe(125);
});

test('zincir koptuğunda açık puanın yarısı kasaya girer, kalanı yanar', () => {
  const { p, kare } = kur();
  kare([kilPayi(1)]); // 40 + 0.15*70 = 50.5 -> 50
  expect(p.kombo.puan).toBe(50);
  kare([olay('kaza')]);
  expect(p.puan).toBe(25);
  expect(p.kombo).toMatchObject({ halka: 0, puan: 0, kalan: 0, carpan: 1 });
});

test('bitir iki kez çağrılırsa puan iki kez artmaz', () => {
  const { p, kare } = kur();
  kare([], 20); kare([kilPayi(1)]);
  const ilk = p.bitir();
  expect(ilk).toBe(70);
  expect(p.bitir()).toBe(70);
});

test('jeton zincir yokken doğrudan puan verir, halka saymaz', () => {
  const { p, kare } = kur();
  kare([olay('jeton', 2)]);
  expect(p.puan).toBe(10);
  expect(p.kombo.halka).toBe(0);
});

test('NaN değer puanı bozmaz', () => {
  const { p, kare } = kur();
  kare([olay('jeton', NaN)]);
  kare([], 10);
  expect(Number.isFinite(p.puan)).toBe(true);
});

test('negatif jeton değeri puanı düşürmez', () => {
  const { p, kare } = kur();
  kare([olay('jeton', -3)]);
  expect(p.puan).toBeGreaterThanOrEqual(0);
});

test('10000 karelik sabit tohumlu rastgele koşuda puan sonlu, azalmaz, çarpan 8 üstüne çıkmaz', () => {
  const { p, kare } = kur();
  let seed = 12345;
  const r = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
  let onceki = 0, azalan = 0, kayip = 0, enCarpan = 0;
  for (let i = 0; i < 10000; i++) {
    const ol: Olay[] = [];
    if (r() < 0.05) ol.push(kilPayi(r() * 1.2));
    if (r() < 0.02) ol.push(kayma(r() * 3));
    if (r() < 0.01) ol.push(olay('jeton', 1 + Math.floor(r() * 3)));
    if (r() < 0.003) ol.push(olay('kaza'));
    kare(ol, r() * 0.2);
    if (!Number.isFinite(p.puan)) kayip++;
    if (p.puan < onceki) azalan++;
    onceki = p.puan;
    enCarpan = Math.max(enCarpan, p.carpan);
  }
  expect(kayip).toBe(0);
  expect(azalan).toBe(0);
  expect(enCarpan).toBeLessThanOrEqual(8);
  expect(p.kaza).toBeGreaterThan(0);
});
