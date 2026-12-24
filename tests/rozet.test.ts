import { beforeEach, expect, test } from 'vitest';
import type { KosuOzeti } from '../src/contracts/ilerleme';
import { GorevDefteri, SABLONLAR } from '../src/oyun/gorev';
import { OzetToplayici } from '../src/oyun/ozet';
import { RozetDefteri } from '../src/oyun/rozet';
import { kayitYaz } from '../src/ui/kayit';

beforeEach(() => { kayitYaz('rozet', null); kayitYaz('gorev', null); });
const kosu = (k: Partial<KosuOzeti> = {}): KosuOzeti => ({ ...new OzetToplayici().o, turbo: [0, 0, 0], bitti: true, sure: 70, fark: -5, jeton: 10, kayma: 2, ...k });
const alinanlar = (d: RozetDefteri) => d.liste().filter((r) => r.alindi).map((r) => r.id);

test('36 rozet, 6 gizli; kimlik ve ad tekil; baştan hiçbiri alınmamış', () => {
  const l = new RozetDefteri().liste();
  expect(l.length).toBe(36);
  expect(l.filter((r) => r.gizli).length).toBe(6);
  expect(new Set(l.map((r) => r.id)).size).toBe(36);
  expect(new Set(l.map((r) => r.ad)).size).toBe(36);
  expect(l.every((r) => !r.alindi && r.ilerleme === 0)).toBe(true);
});

test('rozet bir kez verilir, kayıttan sürer; yarım koşu sayılmaz', () => {
  const d = new RozetDefteri();
  expect(d.isle(kosu({ bitti: false }))).toEqual([]);
  expect(d.isle(kosu({ mod: 'zirve' })).map((r) => r.id)).toContain('ilk-inis');
  expect(d.isle(kosu({ mod: 'zirve', sure: 71 })).map((r) => r.id)).not.toContain('ilk-inis');
  const e = new RozetDefteri();
  expect(alinanlar(e)).toEqual(alinanlar(d));
  expect(e.liste().find((r) => r.id === 'inis10')!.ilerleme).toBeCloseTo(0.2);
});

test('aynı süre üç kez yalnız aynı gün içinde sayılır', () => {
  const d = new RozetDefteri();
  d.isle(kosu(), '2026-01-01'); d.isle(kosu(), '2026-01-01'); d.isle(kosu(), '2026-01-02');
  expect(alinanlar(d)).not.toContain('ayni3');
  d.isle(kosu(), '2026-01-02');
  expect(new RozetDefteri().isle(kosu(), '2026-01-02').map((r) => r.id)).toContain('ayni3');
});

test('36 rozetin hepsi alınabilir', () => {
  const d = new RozetDefteri();
  const usta = { kazandi: true, fark: 12, jeton: 120, yakin: 20, enKombo: 45, kayma: 30, turbo: [5, 3, 2] as [number, number, number], numara: 6, kardanadam: 2, enHiz: 26, enHava: 1.1, gunluk: true };
  for (const mod of ['zirve', 'orman', 'koy', 'sehir'] as const) d.isle(kosu({ ...usta, mod }));
  for (let i = 0; i < 100; i++) d.isle(kosu({ ...usta, mod: 'tam', sure: 200 + i }));
  d.isle(kosu({ fark: -40, jeton: 0 })); d.isle(kosu({ fark: -0.2 })); d.isle(kosu({ kazandi: true, fark: 1, kayma: 0 }));
  for (let i = 0; i < 3; i++) d.isle(kosu());
  expect(d.liste().filter((r) => !r.alindi).map((r) => r.id)).toEqual([]);
});

test('bozuk rozet kaydıyla yine açılır', () => {
  for (const k of ['çöp', 5, { d: 'x', alinan: 3 }, { d: { inis: -4, yol: 'a' }, alinan: [1, null], sureler: [1] }]) {
    kayitYaz('rozet', k);
    const d = new RozetDefteri();
    expect(d.liste().every((r) => r.ilerleme >= 0 && r.ilerleme <= 1)).toBe(true);
    expect(d.isle(kosu()).map((r) => r.id)).toContain('ilk-inis');
  }
});

test('görev günde bir kez değişir; yenisi başka türden ve kayıtlı kalır', () => {
  const d = new GorevDefteri(), tur = (id: string) => SABLONLAR.find((s) => s.id === id)!.tur;
  const once = d.aktif();
  expect(d.degistir(3, '2026-01-01')).toBe(false);
  expect(d.degistir(0, '2026-01-01')).toBe(true);
  const sonra = d.aktif();
  expect(tur(sonra[0].id)).not.toBe(tur(once[0].id));
  expect(sonra.slice(1)).toEqual(once.slice(1));
  expect(new Set(sonra.map((g) => tur(g.id))).size).toBe(3);
  const e = new GorevDefteri();
  expect(e.aktif()).toEqual(sonra);
  expect(e.degistir(1, '2026-01-01')).toBe(false);
  e.isle(kosu()); // koşu işlemek hakkı geri vermez
  expect(new GorevDefteri().degisebilir('2026-01-01')).toBe(false);
  expect(e.degistir(1, '2026-01-02')).toBe(true);
});
