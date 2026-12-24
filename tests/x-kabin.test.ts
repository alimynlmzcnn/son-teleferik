import { expect, test } from 'vitest';
import { BOLUMLER, TOPLAM } from '../src/track/parkur';
import { DIREKLER, Kabin, KABIN_ORAN, kabloYakin, type KabinModu } from '../src/sim/kabin';
import tablo from '../src/sim/kabin-tablo.json';

const MODLAR: KabinModu[] = ['zirve', 'orman', 'koy', 'sehir', 'tam'];
const SEGMENT: Record<KabinModu, [number, number]> = {
  zirve: [0, 1100], orman: [1100, 2100], koy: [2100, 3000], sehir: [3000, 3800], tam: [0, TOPLAM],
};

test('her mod kurulur ve tablo 10 m aralıklıdır, bölüm uzunluğunu tam kapatır', () => {
  for (const m of MODLAR) {
    const [a, b] = SEGMENT[m];
    const L = (tablo as unknown as Record<string, number[]>)[m];
    expect(L.length - 1).toBe((b - a) / 10);
    expect(() => new Kabin(m)).not.toThrow();
  }
  for (const bo of BOLUMLER) expect(SEGMENT[bo.id as KabinModu][1] - SEGMENT[bo.id as KabinModu][0]).toBe(bo.s1 - bo.s0);
});

test('süre tabloları sıfırdan başlar ve hiç geri gitmez', () => {
  for (const m of MODLAR) {
    const L = (tablo as unknown as Record<string, number[]>)[m];
    expect(L[0]).toBe(0);
    for (let i = 1; i < L.length; i++) expect(L[i]).toBeGreaterThanOrEqual(L[i - 1]);
  }
});

test('sure son tablo değeri x 0,96 ve pozitif', () => {
  expect(KABIN_ORAN).toBe(0.96);
  for (const m of MODLAR) {
    const L = (tablo as unknown as Record<string, number[]>)[m];
    expect(new Kabin(m).sure).toBeCloseTo(L[L.length - 1] * 0.96, 9);
    expect(new Kabin(m).sure).toBeGreaterThan(0);
  }
});

test('zaman s ile artar, sınır dışı s kenara kıstırılır', () => {
  for (const m of MODLAR) {
    const k = new Kabin(m), [a, b] = SEGMENT[m];
    let onceki = -Infinity;
    for (let s = a; s <= b; s += 7) { const z = k.zaman(s); expect(z).toBeGreaterThanOrEqual(onceki); onceki = z; }
    expect(k.zaman(a - 500)).toBeCloseTo(k.zaman(a), 9);
    expect(Number.isFinite(k.zaman(b + 1e6))).toBe(true);
  }
});

test('konum(zaman(s)) gidiş dönüşte s değerine döner (0,5 m tolerans)', () => {
  for (const m of MODLAR) {
    const k = new Kabin(m), [a, b] = SEGMENT[m];
    for (let s = a + 3; s < b - 3; s += 37) expect(Math.abs(k.konum(k.zaman(s)) - s)).toBeLessThan(0.5);
  }
});

test('konum zamanla monoton artar ve geri gitmez', () => {
  for (const m of MODLAR) {
    const k = new Kabin(m);
    let onceki = -Infinity;
    for (let t = 0; t <= k.sure * 1.5; t += 0.25) { const s = k.konum(t); expect(s).toBeGreaterThanOrEqual(onceki - 1e-9); onceki = s; }
  }
});

test('konum sure sonrası sonlu kalır, TOPLAM+34 üstüne çıkmaz, negatif zaman başa döner', () => {
  for (const m of MODLAR) {
    const k = new Kabin(m);
    const sonra = k.konum(k.sure + 1e4);
    expect(Number.isFinite(sonra)).toBe(true);
    expect(sonra).toBeLessThanOrEqual(TOPLAM + 34);
    expect(k.konum(-10)).toBeCloseTo(SEGMENT[m][0], 6);
  }
});

test('fark işareti doğru: oyuncu önde ise pozitif, geride ise negatif', () => {
  const k = new Kabin('orman');
  const s = 1500, z = k.zaman(s);
  expect(k.fark(s, z)).toBeCloseTo(0, 9);
  expect(k.fark(s, z - 2)).toBeCloseTo(2, 9);
  expect(k.fark(s, z + 2)).toBeCloseTo(-2, 9);
});

test('durum: konum ve darbe sonlu, darbe 0-1 aralığında, salınım küçük', () => {
  for (const m of MODLAR) {
    const k = new Kabin(m);
    for (let t = 0; t <= k.sure; t += 1.7) {
      const d = k.durum(t);
      for (const v of [d.s, d.x, d.y, d.z, d.yon, d.direkGecis, d.salinim]) expect(Number.isFinite(v)).toBe(true);
      expect(d.direkGecis).toBeGreaterThanOrEqual(0);
      expect(d.direkGecis).toBeLessThanOrEqual(1);
      expect(Math.abs(d.salinim)).toBeLessThan(0.2);
    }
  }
});

test('kablo yakınlığı: direk noktasında sıfıra yakın, uzak noktada büyük', () => {
  expect(DIREKLER.length).toBeGreaterThan(10);
  for (const d of [DIREKLER[2], DIREKLER[5], DIREKLER[9]]) expect(kabloYakin(d.x, d.z)).toBeLessThan(1e-3);
  expect(kabloYakin(1e6, 1e6)).toBeGreaterThan(1000);
});

test('koy0 anahtarı tam tablosunun 2100 m değeriyle aynı (oyun ve denge aracı kullanıyor)', () => {
  const T = tablo as unknown as Record<string, number | number[]>;
  expect(T.koy0).toBe((T.tam as number[])[210]);
});

test('Tam İniş zamanı bölüm sürelerinin toplamıyla tutarlı (zirve sınırında)', () => {
  const tam = new Kabin('tam'), zirve = new Kabin('zirve');
  // Tam İniş 1100 m'ye varış süresi, zirve modunun süresiyle yaklaşık aynı olmalı (%10 tolerans)
  expect(Math.abs(tam.zaman(1100) - zirve.sure) / zirve.sure).toBeLessThan(0.1);
});
