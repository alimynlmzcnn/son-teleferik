import { expect, test } from 'vitest';
import { baslangic, bitisS, kos } from '../src/sim/kosu';
import { DunyaSorgu } from '../src/world/yerlesim';
import { BOLUMLER, TOPLAM } from '../src/track/parkur';
import type { KabinModu } from '../src/sim/kabin';
import type { Seviye } from '../src/sim/surucu';

const q = new DunyaSorgu(0);
const MODLAR: KabinModu[] = ['zirve', 'orman', 'koy', 'sehir', 'tam'];

test('aynı mod, seviye ve tohum birebir aynı sonucu verir', () => {
  const durumlar: [KabinModu, Seviye, number][] = [['zirve', 'usta', 7], ['zirve', 'acemi', 3], ['sehir', 'orta', 12]];
  for (const [m, sv, t] of durumlar) {
    const a = kos(m, sv, t, q), b = kos(m, sv, t, q);
    expect(b, `${m} ${sv} ${t}`).toEqual(a);
  }
});

test('tohum değişince sonuç değişir', () => {
  const sureler = new Set<number>();
  for (let t = 1; t <= 10; t++) sureler.add(kos('zirve', 'orta', t, q).t);
  expect(sureler.size).toBeGreaterThan(1);
});

test('30 tohumda acemi bot zirve kabinini bitirir, takılmaz', () => {
  for (let t = 1; t <= 30; t++) {
    const o = kos('zirve', 'acemi', t, q);
    expect(o.bitti, `tohum ${t}`).toBe(true);
    expect(o.t, `tohum ${t}`).toBeLessThan(900);
    expect(o.t, `tohum ${t}`).toBeGreaterThan(0);
  }
});

test('30 tohumda orta bot zirve kabinini bitirir, takılmaz', () => {
  for (let t = 1; t <= 30; t++) {
    const o = kos('zirve', 'orta', t, q);
    expect(o.bitti, `tohum ${t}`).toBe(true);
    expect(o.t, `tohum ${t}`).toBeLessThan(900);
  }
});

test('tablo 10 m aralıklı, sıfırdan başlar, hiç geri gitmez ve son değeri süreye eşit', () => {
  for (const m of MODLAR.filter((x) => x !== 'tam')) {
    const o = kos(m, 'usta', 2, q), uzunluk = bitisS(m) - baslangic(m);
    expect(o.tablo[0]).toBe(0);
    expect(o.tablo.length).toBe(Math.floor(uzunluk / 10) + 1);
    for (let i = 1; i < o.tablo.length; i++) expect(o.tablo[i], `${m} ${i}`).toBeGreaterThanOrEqual(o.tablo[i - 1]);
    if (o.bitti) expect(o.tablo[o.tablo.length - 1]).toBe(o.t);
  }
});

test('zor koşulda (acemi, kaza bol) kaza listesi sınırlı, değerler sonlu ve sınır içinde', () => {
  for (let t = 1; t <= 5; t++) {
    const o = kos('sehir', 'acemi', t, q);
    expect(o.kazalar.length).toBeLessThanOrEqual(41);
    for (const k of o.kazalar) {
      expect(Number.isFinite(k.s) && Number.isFinite(k.u) && Number.isFinite(k.hiz)).toBe(true);
      expect(k.hiz).toBeGreaterThanOrEqual(0);
      expect(k.s).toBeLessThanOrEqual(bitisS('sehir') + 1);
      expect(k.tur.length).toBeGreaterThan(0);
    }
  }
});

test('ortalama hız sonlu ve pozitif, en yüksek hız ortalamadan küçük değil', () => {
  const o = kos('zirve', 'usta', 4, q);
  expect(Number.isFinite(o.ortHiz)).toBe(true);
  expect(o.ortHiz).toBeGreaterThan(0);
  expect(o.enHiz).toBeGreaterThanOrEqual(o.ortHiz);
  expect(o.yakin).toBeGreaterThanOrEqual(0);
  expect(o.surtunme).toBeGreaterThanOrEqual(0);
});

test('enCok sınırı koşuyu durdurur ve bitmemiş döner', () => {
  const o = kos('zirve', 'acemi', 1, q, 5);
  expect(o.bitti).toBe(false);
  expect(o.t).toBeGreaterThanOrEqual(5);
  expect(o.t).toBeLessThan(6);
});

test('bozuk tohum (0, negatif, çok büyük) çökertmez ve sonlu sonuç verir', () => {
  for (const t of [0, -5, 2 ** 31, Number.MAX_SAFE_INTEGER]) {
    const o = kos('zirve', 'orta', t, q, 120);
    expect(Number.isFinite(o.t), `tohum ${t}`).toBe(true);
    expect(o.tablo.every(Number.isFinite), `tohum ${t}`).toBe(true);
  }
});

test('30 tohumda tam parkur (acemi) bitirilir ya da kaza listesi sınırda durur, takılmaz', () => {
  for (let t = 1; t <= 30; t++) {
    const o = kos('tam', 'acemi', t, q);
    expect(o.t, `tohum ${t}`).toBeLessThan(900);
    expect(o.tablo.length, `tohum ${t}`).toBe(Math.floor(TOPLAM / 10) + 1);
    expect(o.bitti || o.kazalar.length > 0, `tohum ${t}`).toBe(true);
  }
});

test('mod başlangıç ve bitiş sınırları doğru, tam mod tüm parkuru kapsar', () => {
  expect(baslangic('tam')).toBe(0);
  expect(bitisS('tam')).toBe(TOPLAM);
  for (const b of BOLUMLER) {
    expect(baslangic(b.id as KabinModu)).toBe(b.s0);
    expect(bitisS(b.id as KabinModu)).toBe(b.s1);
  }
  expect(() => baslangic('yok' as KabinModu)).toThrow();
});
