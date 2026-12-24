import { beforeEach, expect, test } from 'vitest';
import type { KosuOzeti } from '../src/contracts/ilerleme';
import type { KizakDurum, Olay } from '../src/contracts/types';
import { GorevDefteri, SABLONLAR, seviyeDurum } from '../src/oyun/gorev';
import { OzetToplayici, type Ozet } from '../src/oyun/ozet';
import { kayitYaz } from '../src/ui/kayit';

beforeEach(() => kayitYaz('gorev', null));
const bos = (): Ozet => ({ ...new OzetToplayici().o, yakinTur: {} });
/** Her görevi bitirecek kadar iyi bir iniş */
const efsane = (mod: KosuOzeti['mod']): Ozet => ({ ...bos(), mod, bitti: true, kazandi: true, puan: 1e5, jeton: 2000, yakin: 100, enKombo: 40, kayma: 200, turbo: [20, 20, 20], hava: 30, enHava: 2, numara: 20, kardanadam: 30, enHiz: 27, kapan: 200, traktorKapan: 1, yakinTur: { kaya: 9, cit: 9, araba: 9, tezgah: 9 } });
const turu = (id: string) => SABLONLAR.find((s) => s.id === id)!;
const denetle = (d: GorevDefteri) => {
  const a = d.aktif();
  expect(a.map((g) => turu(g.id).kapsam)).toEqual([0, 1, 2]);
  expect(new Set(a.map((g) => turu(g.id).tur)).size).toBe(3);
  for (const g of a) { expect(turu(g.id).seviye).toBeLessThanOrEqual(d.seviye().no); expect(g.ilerleme).toBeGreaterThanOrEqual(0); expect(g.ilerleme).toBeLessThanOrEqual(g.hedef); }
};

test('en az 45 görev; kimlikler tekil, ödüller sınırda', () => {
  expect(SABLONLAR.length).toBeGreaterThanOrEqual(45);
  expect(new Set(SABLONLAR.map((s) => s.id)).size).toBe(SABLONLAR.length);
  for (const s of SABLONLAR) { expect(s.jeton).toBeGreaterThanOrEqual(15); expect(s.jeton).toBeLessThanOrEqual(80); expect(s.metin).not.toMatch(/—/); }
});

test('biten görevin yerine hemen başkası gelir; üç yuva hep kurallı', () => {
  const d = new GorevDefteri(), gorulen = new Set<string>();
  const modlar = ['zirve', 'orman', 'koy', 'sehir', 'tam'] as const;
  for (let i = 0; i < 300; i++) {
    denetle(d);
    const once = d.aktif(), r = d.isle(efsane(modlar[i % 5]));
    for (const g of r.biten) { expect(r.aktif.map((x) => x.id)).not.toContain(g.id); gorulen.add(g.id); }
    expect(r.xp).toBe(30 + r.biten.reduce((a, g) => a + g.xp, 0));
    expect(r.jeton).toBe(r.biten.reduce((a, g) => a + g.jeton, 0));
    expect(once.length).toBe(3);
  }
  expect(gorulen.size).toBeGreaterThan(45); // hiçbir köşede sıkışıp aynı görevleri döndürmez
});

test('seçim tekrarlanabilir ve kayıttan sürer', () => {
  const oyna = () => { kayitYaz('gorev', null); const d = new GorevDefteri(); for (let i = 0; i < 20; i++) d.isle(efsane('tam')); return d; };
  const a = oyna(), ilk = a.aktif(), b = oyna();
  expect(b.aktif()).toEqual(ilk);
  expect(new GorevDefteri().aktif()).toEqual(ilk);
  expect(new GorevDefteri().seviye()).toEqual(b.seviye());
});

test('birikimli toplanır, tek inişlik en iyiyi tutar, bölüm görevi başka bölümde saymaz', () => {
  kayitYaz('gorev', { aktif: [{ id: 't-jeton50' }, { id: 'b-yakin10' }, { id: 'z-kapan' }] });
  const d = new GorevDefteri();
  d.isle({ ...bos(), mod: 'orman', jeton: 20, yakin: 3, kapan: 50 });
  const r = d.isle({ ...bos(), mod: 'orman', jeton: 10, yakin: 4 });
  expect(r.aktif.map((g) => g.ilerleme)).toEqual([20, 7, 0]);
  expect(d.isle({ ...bos(), mod: 'zirve', kapan: 31 }).biten.map((g) => g.id)).toEqual(['z-kapan']);
});

test('bozuk kayıt, silinmiş kimlik, eksi ve dev sayılarla yine açılır', () => {
  for (const k of ['çöp', 7, [], { aktif: 'x', xp: 'y' }, { xp: -5, sayac: -1, aktif: [null, 3, {}] }, { xp: 1e308, sayac: 1e308 },
    { aktif: [{ id: 'yok-artik', ilerleme: 4 }, { id: 't-jeton30' }, { id: 'z-jeton', ilerleme: -9 }] },
    { aktif: [{ id: 't-jeton30', ilerleme: 999 }, { id: 'b-jeton100', ilerleme: NaN }, { id: 'z-jeton' }] }]) {
    kayitYaz('gorev', k);
    const d = new GorevDefteri();
    denetle(d); d.isle(bos()); denetle(d);
    expect(Number.isFinite(d.seviye().ust)).toBe(true);
  }
});

test('eski kaydın XP si korunur', () => { kayitYaz('gorev', { xp: 300 }); expect(new GorevDefteri().seviye()).toMatchObject({ no: 3, xp: 300 }); });

test('seviye aralıkları kesintisiz', () => {
  for (let x = 0; x < 9000; x += 10) { const s = seviyeDurum(x); expect(x).toBeGreaterThanOrEqual(s.alt); expect(x).toBeLessThan(s.ust); }
});

test('özet: engel türü ve traktörde kapanma sayılır, sıfırlanır', () => {
  const t = new OzetToplayici(); t.sifirla('koy', false);
  const olay = (ad: Olay['ad']): Olay => ({ tur: 'yakinGecis', t: 1, deger: 0.5, x: 0, y: 0, z: 0, ad });
  const d = (kapanma: number) => ({ t: 1, hiz: 15, kapanma } as KizakDurum);
  t.guncelle(d(0), [olay('traktor'), olay('cit')], 0);
  expect(t.o.traktorKapan).toBe(0);
  t.guncelle(d(1), [olay('traktor')], 0);
  expect(t.o).toMatchObject({ yakin: 3, traktorKapan: 1, yakinTur: { traktor: 2, cit: 1 } });
  t.sifirla('koy', false);
  expect(t.o).toMatchObject({ yakin: 0, traktorKapan: 0, yakinTur: {} });
});
