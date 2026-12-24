import { beforeEach, describe, expect, test, vi } from 'vitest';

const ON = 'son-teleferik:1:';
let depo: Map<string, string>;
const sahte = (ek: Partial<Storage> = {}) => vi.stubGlobal('localStorage', { getItem: (k: string) => depo.get(k) ?? null, setItem: (k: string, v: string) => void depo.set(k, v), ...ek });
/** Modülün bellek kopyası testler arasında taşınmasın diye her seferinde yeniden yüklenir */
const yukle = () => import('../src/ui/kayit');
beforeEach(() => { vi.resetModules(); vi.unstubAllGlobals(); depo = new Map(); sahte(); });

describe('eski kayıtlar', () => {
  test('rekor ve ayar aynen okunur', async () => {
    depo.set(ON + 'rekor', JSON.stringify({ zirve: { sure: 64.2, puan: 1800, temiz: true } }));
    depo.set(ON + 'ayar', JSON.stringify({ kalite: 'orta', sarsinti: false, ses: { genel: 0.3, muzik: 0, efekt: 1 } }));
    const k = await yukle();
    expect(k.rekorOku('zirve')).toEqual({ sure: 64.2, puan: 1800, temiz: true });
    expect(k.ayarlariOku()).toMatchObject({ kalite: 'orta', sarsinti: false, ses: { genel: 0.3, muzik: 0, efekt: 1 } });
  });
  test('yeni rekor diğer bölümlerinkini silmez', async () => {
    depo.set(ON + 'rekor', JSON.stringify({ orman: { sure: 70, puan: 5, temiz: false } }));
    const k = await yukle();
    expect(k.rekorYaz('zirve', { sure: 60, puan: 9, kaza: 0, kazandi: true })).toBe(true);
    expect(JSON.parse(depo.get(ON + 'rekor')!)).toEqual({ orman: { sure: 70, puan: 5, temiz: false }, zirve: { sure: 60, puan: 9, temiz: true } });
  });
});

describe('bozuk depolama', () => {
  test.each(['{yarım', '', 'null', '7', '"yazı"', '[]', '[1,2]', 'true'])('ham değer %j: varsayılanlar gelir, yeni rekor kalıcı olur', async (ham) => {
    depo.set(ON + 'rekor', ham); depo.set(ON + 'ayar', ham);
    const k = await yukle();
    expect(k.rekorOku('zirve')).toBeNull();
    expect(k.ayarlariOku().kalite).toBe('otomatik');
    k.rekorYaz('zirve', { sure: 60, puan: 9, kaza: 1, kazandi: true });
    expect(JSON.parse(depo.get(ON + 'rekor')!).zirve.sure).toBe(60);
  });
  test('sonsuz süre ve sayı olmayan puan rekor sayılmaz', async () => {
    depo.set(ON + 'rekor', '{"zirve":{"sure":1e999},"orman":{"sure":70,"puan":1e999},"koy":{"sure":"60"}}');
    const k = await yukle();
    expect(k.rekorOku('zirve')).toBeNull();
    expect(k.rekorOku('orman')).toEqual({ sure: 70, puan: 0, temiz: false });
    expect(k.rekorOku('koy')).toBeNull();
  });
  test('erişim yasaksa ve kota doluysa değerler oturum boyunca yaşar', async () => {
    const at = () => { throw new Error('QuotaExceededError'); };
    sahte({ getItem: at, setItem: at });
    const k = await yukle();
    expect(k.kayitOku('x')).toBeNull();
    k.kayitYaz('x', { a: 1 });
    expect(k.kayitOku('x')).toEqual({ a: 1 });
  });
});
