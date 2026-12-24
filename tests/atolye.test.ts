import { beforeEach, describe, expect, test, vi } from 'vitest';
import { ESYA_TURLERI, ILK_SECIM, type EsyaTuru } from '../src/contracts/ilerleme';

const ANAHTAR = 'son-teleferik:1:atolye';
let depo: Map<string, string>;
const sahte = (ek: Partial<Storage> = {}) => vi.stubGlobal('localStorage', { getItem: (k: string) => depo.get(k) ?? null, setItem: (k: string, v: string) => void depo.set(k, v), ...ek });
const yukle = () => import('../src/oyun/atolye');
const kayitli = (v: unknown) => depo.set(ANAHTAR, JSON.stringify(v));
beforeEach(() => { vi.resetModules(); vi.unstubAllGlobals(); depo = new Map(); sahte(); });

describe('katalog', () => {
  test('türe göre dizili; tür içinde seviye ve fiyat azalmaz', async () => {
    const { ESYALAR } = await yukle();
    expect([...new Set(ESYALAR.map((x) => x.tur))]).toEqual(ESYA_TURLERI);
    ESYALAR.forEach((x, i) => {
      const o = ESYALAR[i - 1];
      if (o?.tur !== x.tur) return;
      expect(ESYALAR.findIndex((y) => y.tur === x.tur)).toBeLessThan(i);
      expect(x.seviye, x.id).toBeGreaterThanOrEqual(o.seviye);
      expect(x.fiyat, x.id).toBeGreaterThanOrEqual(o.fiyat);
    });
  });
  test('her türde tek bedava eşya var ve o ilk seçim', async () => {
    const { ESYALAR } = await yukle();
    for (const t of ESYA_TURLERI) expect(ESYALAR.filter((x) => x.tur === t && !x.fiyat).map((x) => x.id)).toEqual([ILK_SECIM[t]]);
  });
  test('kimlikler değişmez', async () => {
    const { ESYALAR } = await yukle();
    const k = (t: EsyaTuru) => ESYALAR.filter((x) => x.tur === t).map((x) => x.id).join(' ');
    expect(k('boya')).toBe('yadigar nane nar gece bakir yaris cini altin');
    expect(k('mont')).toBe('hardal kizil cam buz cizgili fosfor kilim aksam');
    expect(k('bere')).toBe('bordo ponpon tilki kulaklik kasket kask fener tac');
    expect(k('iz')).toBe('klasik kilim kristal altin kiraz koz kuzey yildiz');
    expect(k('gok')).toBe('klasik sabah sis dolunay tipi kutup');
  });
});

describe('alışveriş', () => {
  test('satın alma jeton düşer, takar ve yeniden açılışta kalır', async () => {
    kayitli({ jeton: 500 });
    const { Atolye, esyaBul } = await yukle(), x = esyaBul('mont', 'kizil')!, a = new Atolye();
    expect(a.al(x, 1)).toBe(true);
    expect(a.al(x, 1)).toBe(false);
    const b = new Atolye();
    expect([b.jeton, b.secim.mont, b.sahip('mont', 'kizil')]).toEqual([500 - x.fiyat, 'kizil', true]);
  });
  test('jeton ya da seviye yetmezse hiçbir şey değişmez', async () => {
    const { Atolye, esyaBul } = await yukle(), x = esyaBul('boya', 'gece')!;
    kayitli({ jeton: x.fiyat - 1 });
    const a = new Atolye();
    expect(a.durum(x, x.seviye)).toBe('jetonYok');
    a.kazan(1);
    expect(a.durum(x, x.seviye - 1)).toBe('seviyeYok');
    expect(a.al(x, x.seviye - 1)).toBe(false);
    expect([a.jeton, a.secim.boya]).toEqual([x.fiyat, 'yadigar']);
    expect(a.al(x, x.seviye)).toBe(true);
    expect(a.jeton).toBe(0);
  });
  test('sahip olunmayan ya da bilinmeyen eşya takılmaz', async () => {
    const { Atolye } = await yukle(), a = new Atolye();
    a.sec('boya', 'altin'); a.sec('iz', 'yok');
    expect(a.secim).toEqual(ILK_SECIM);
  });
  test('eksi, sıfır ve sayı olmayan kazanç cüzdanı bozmaz', async () => {
    kayitli({ jeton: 50 });
    const { Atolye } = await yukle(), a = new Atolye();
    for (const n of [-100, 0, NaN, Infinity, -Infinity]) a.kazan(n);
    expect(a.jeton).toBe(50);
    expect(new Atolye().jeton).toBe(50);
  });
});

describe('bozuk kayıt', () => {
  test.each(['{yarım', 'null', '[]', '"x"', '{"jeton":-5}', '{"jeton":"900"}', '{"jeton":1e999}', '{"sahip":{},"secim":7}'])('%s: sıfır cüzdan, ilk seçim', async (ham) => {
    depo.set(ANAHTAR, ham);
    const { Atolye } = await yukle(), a = new Atolye();
    expect(a.jeton).toBe(0);
    expect(a.secim).toEqual(ILK_SECIM);
  });
  test('yabancı öğeler atılır, geçerli olanlar kalır', async () => {
    kayitli({ jeton: 12.7, sahip: [null, 5, 'boya:yok', 'mont:nar', 'boya:nar'], secim: { boya: 'nar', mont: 'kilim', bere: 3, gok: '__proto__' } });
    const { Atolye } = await yukle(), a = new Atolye();
    expect(a.jeton).toBe(12);
    expect(a.secim).toEqual({ ...ILK_SECIM, boya: 'nar' });
  });
  test('dolu depolamada da satın alma oturum boyunca geçerli', async () => {
    sahte({ setItem: () => { throw new Error('QuotaExceededError'); } });
    const { Atolye, esyaBul } = await yukle(), a = new Atolye();
    a.kazan(1000);
    expect(a.al(esyaBul('bere', 'ponpon')!, 1)).toBe(true);
    expect(new Atolye().secim.bere).toBe('ponpon');
  });
});
