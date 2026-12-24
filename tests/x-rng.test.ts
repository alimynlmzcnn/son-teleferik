import { expect, test } from 'vitest';
import { fbm, gurultu, karma, rng } from '../src/core/rng';

function dizi(tohum: number, n: number): number[] {
  const r = rng(tohum);
  const out: number[] = [];
  for (let i = 0; i < n; i++) out.push(r());
  return out;
}

function pearson(a: number[], b: number[]): number {
  const n = a.length;
  const ma = a.reduce((s, v) => s + v, 0) / n;
  const mb = b.reduce((s, v) => s + v, 0) / n;
  let sab = 0, saa = 0, sbb = 0;
  for (let i = 0; i < n; i++) {
    const da = a[i] - ma, db = b[i] - mb;
    sab += da * db; saa += da * da; sbb += db * db;
  }
  return sab / Math.sqrt(saa * sbb);
}

test('rng: aynı tohum aynı dizi üretir (tekrarlanabilirlik)', () => {
  expect(dizi(12345, 1000)).toEqual(dizi(12345, 1000));
});

test('rng: farklı tohumlar farklı dizi üretir (ilişkisizlik)', () => {
  const a = dizi(1, 1000), b = dizi(2, 1000);
  expect(a).not.toEqual(b);
  expect(Math.abs(pearson(a, b))).toBeLessThan(0.08);
});

test('rng: aynı tohumlu iki üreteç kendi durumunu taşır, birbirini etkilemez', () => {
  const r1 = rng(99), r2 = rng(99);
  const ilk = [r1(), r1(), r1()];
  r2(); r2();
  expect([r2()]).toEqual([ilk[2]]);
});

test('rng: değerler her zaman [0, 1) aralığında ve sonlu', () => {
  const v = dizi(7, 200000);
  for (const x of v) {
    expect(Number.isFinite(x)).toBe(true);
    expect(x >= 0 && x < 1).toBe(true);
  }
});

test('rng: 200 bin örnekte ortalama ve 10 kovada düzgün dağılım', () => {
  const v = dizi(42, 200000);
  const ort = v.reduce((s, x) => s + x, 0) / v.length;
  expect(Math.abs(ort - 0.5)).toBeLessThan(0.005);
  const kova = new Array(10).fill(0);
  for (const x of v) kova[Math.floor(x * 10)]++;
  for (const k of kova) expect(Math.abs(k - 20000) / 20000).toBeLessThan(0.03);
});

test('rng: ardışık değerler arasında korelasyon yok', () => {
  const v = dizi(2024, 100000);
  expect(Math.abs(pearson(v.slice(0, -1), v.slice(1)))).toBeLessThan(0.02);
});

test('rng: sınır tohumlar (0, negatif, tam sayı dışı, çok büyük, NaN) hata vermez ve sonlu üretir', () => {
  for (const t of [0, -1, 1.5, 2 ** 32 + 5, Number.MAX_SAFE_INTEGER, NaN, Infinity]) {
    const v = dizi(t, 100);
    expect(v.every((x) => Number.isFinite(x) && x >= 0 && x < 1)).toBe(true);
  }
});

test('rng: 1 milyon adımda takılma yok (tekrar eden kısa döngü yok)', () => {
  const r = rng(5);
  const gorulen = new Set<number>();
  for (let i = 0; i < 1000000; i++) gorulen.add(r());
  expect(gorulen.size).toBeGreaterThan(999000);
});

test('karma: aynı girdi aynı çıktı, değer [0, 1) içinde', () => {
  for (let x = -20; x <= 20; x++) {
    for (let y = -20; y <= 20; y++) {
      const v = karma(x, y, 3);
      expect(v).toBe(karma(x, y, 3));
      expect(v >= 0 && v < 1).toBe(true);
    }
  }
});

test('karma: komşu hücreler arasında korelasyon yok', () => {
  const a: number[] = [], b: number[] = [];
  for (let x = 0; x < 200; x++) for (let y = 0; y < 200; y++) {
    a.push(karma(x, y, 1)); b.push(karma(x + 1, y, 1));
  }
  expect(Math.abs(pearson(a, b))).toBeLessThan(0.05);
});

test('gurultu: [-1, 1] aralığında ve tam kafes noktasında karma ile birebir uyumlu', () => {
  for (let i = 0; i < 2000; i++) {
    const x = (i * 0.731) % 97 - 48, y = (i * 1.337) % 89 - 44;
    const g = gurultu(x, y, 4);
    expect(g >= -1 && g <= 1).toBe(true);
  }
  expect(gurultu(3, 4, 7)).toBeCloseTo(karma(3, 4, 7) * 2 - 1, 12);
});

test('gurultu: sürekli, küçük adımda sıçramıyor', () => {
  for (let i = 0; i < 500; i++) {
    const x = i * 0.0173 - 4, y = i * 0.0291;
    expect(Math.abs(gurultu(x + 1e-7, y, 0) - gurultu(x, y, 0))).toBeLessThan(1e-4);
  }
});

test('fbm: oktav 0 sıfır döndürür, tek oktav gurultu ile aynıdır', () => {
  expect(fbm(1.3, 2.7, 0, 9)).toBe(0);
  expect(fbm(1.3, 2.7, 1, 9)).toBeCloseTo(0.5 * gurultu(1.3, 2.7, 9), 12);
});

test('fbm: büyük oktav sayısında bile sonlu kalır', () => {
  for (let i = 0; i < 100; i++) {
    expect(Number.isFinite(fbm(i * 0.37, -i * 0.91, 30, 2))).toBe(true);
  }
});
