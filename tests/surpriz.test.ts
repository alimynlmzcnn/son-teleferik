import * as THREE from 'three/webgpu';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import type { KizakDurum } from '../src/contracts/types';
import type { Surpriz, SurprizKur } from '../src/efekt/surpriz/tur';

let depo: Map<string, string>;
beforeEach(() => {
  vi.resetModules(); vi.unstubAllGlobals(); depo = new Map();
  vi.stubGlobal('localStorage', { getItem: (k: string) => depo.get(k) ?? null, setItem: (k: string, v: string) => void depo.set(k, v) });
});

const sahte = (ad: string, ek: Partial<Surpriz> = {}) => ({ ad, grup: new THREE.Group(), s: [100, 200] as [number, number], vakit: 'hep' as const, baslat: vi.fn(), guncelle: vi.fn(), sifirla: vi.fn(), ...ek }) satisfies Surpriz;
const kurulu = async (l: Surpriz[], ek: SurprizKur[] = []) => {
  const { SurprizYonetmeni } = await import('../src/efekt/surpriz');
  const y = new SurprizYonetmeni();
  await y.kur([...l.map((s) => () => s), ...ek]);
  return y;
};
const d = {} as KizakDurum;
const ADLAR = ['a', 'b', 'c', 'd', 'e'];
/** n koşu; boş koşular atlanır */
const kos = (y: { basla(t: number, a: number, b: number, g: boolean): string | null }, n: number, gece = false, ilk = 1) =>
  Array.from({ length: n }, (_, i) => y.basla(ilk + i, 0, 1000, gece)).filter((a): a is string => a !== null);

describe('kurulum', () => {
  test('ağlar gruba girer ve görünmez durur', async () => {
    const l = [sahte('a'), sahte('b')], y = await kurulu(l);
    expect(y.grup.children).toEqual([l[0].grup, l[1].grup]);
    expect(l.every((s) => !s.grup.visible)).toBe(true);
  });
  test('patlayan ya da reddeden kurucu diğerlerini durdurmaz', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const y = await kurulu([sahte('a')], [() => { throw new Error('x'); }, () => Promise.reject(new Error('y'))]);
    expect(y.grup.children).toHaveLength(1);
    expect(new Set(kos(y, 20))).toEqual(new Set(['a']));
  });
  test('hiç sürpriz yoksa null', async () => {
    const y = await kurulu([]);
    expect(y.basla(1, 0, 1000, false)).toBeNull();
    expect(() => y.guncelle(d, 0.016, 0)).not.toThrow();
  });
  test('dosyalardan toplama: olmayan ya da bozuk modül oyunu durdurmaz', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { SurprizYonetmeni } = await import('../src/efekt/surpriz');
    await expect(new SurprizYonetmeni().kur()).resolves.toBeUndefined();
  });
});

describe('torba', () => {
  test('hepsi görülmeden aynısı gelmez, tur sınırında arka arkaya tekrar yok', async () => {
    const sira = kos(await kurulu(ADLAR.map((a) => sahte(a))), 200);
    for (let i = 0; i + 5 <= sira.length; i += 5) expect(new Set(sira.slice(i, i + 5)).size).toBe(5);
    expect(sira.some((a, i) => a === sira[i - 1])).toBe(false);
  });
  test('torba kayıtta kalır: oyun yeniden açılınca sürer', async () => {
    const ilk = kos(await kurulu(ADLAR.map((a) => sahte(a))), 3);
    vi.resetModules();
    const son = kos(await kurulu(ADLAR.map((a) => sahte(a))), 10, false, 50).slice(0, 5 - ilk.length);
    expect(new Set([...ilk, ...son]).size).toBe(5);
  });
  test.each(['{yarım', '7', '{"a":1}', '[1,null]'])('bozuk kayıt %j sorun çıkarmaz', async (ham) => {
    depo.set('son-teleferik:1:surpriz', ham);
    expect(kos(await kurulu([sahte('a')]), 10).length).toBeGreaterThan(0);
  });
  test('koşuların yaklaşık %15 inde hiçbiri', async () => {
    const n = 4000, bos = n - kos(await kurulu(ADLAR.map((a) => sahte(a))), n).length;
    expect(bos / n).toBeGreaterThan(0.12);
    expect(bos / n).toBeLessThan(0.18);
  });
  test('aynı tohum ve aynı kayıt aynı sürprizi verir', async () => {
    const a = kos(await kurulu(ADLAR.map((x) => sahte(x))), 12);
    vi.resetModules(); depo.clear();
    expect(kos(await kurulu(ADLAR.map((x) => sahte(x))), 12)).toEqual(a);
  });
});

describe('aralık ve vakit', () => {
  test('parkur dışındaki atlanır', async () => {
    const y = await kurulu([sahte('yakin'), sahte('uzak', { s: [2000, 2100] })]);
    expect(new Set(kos(y, 30))).toEqual(new Set(['yakin']));
  });
  test('gece ve gündüz ayrılır', async () => {
    const y = await kurulu([sahte('gece', { vakit: 'gece' }), sahte('gunduz', { vakit: 'gunduz' })]);
    expect(new Set(kos(y, 30, true))).toEqual(new Set(['gece']));
    expect(new Set(kos(y, 30, false))).toEqual(new Set(['gunduz']));
  });
  test('uymayan görülmemiş dururken uyanlar dönmeye devam eder, uyunca hemen sırasını alır', async () => {
    const y = await kurulu([sahte('a'), sahte('b'), sahte('g', { vakit: 'gece' })]);
    const gunduz = kos(y, 40);
    expect(gunduz.some((a, i) => a === gunduz[i - 1])).toBe(false);
    expect(kos(y, 10, true, 100).slice(0, 2)).toContain('g');
  });
});

describe('koşu', () => {
  test('yalnız seçilen görünür, başlar ve güncellenir', async () => {
    const l = ADLAR.map((a) => sahte(a)), y = await kurulu(l);
    const ad = y.basla(3, 0, 1000, false), sec = l.find((s) => s.ad === ad)!;
    y.guncelle(d, 0.016, 1);
    expect(sec.baslat).toHaveBeenCalledWith(3);
    expect(sec.guncelle).toHaveBeenCalledWith(d, 0.016, 1);
    expect(l.filter((s) => s.grup.visible)).toEqual([sec]);
    expect(l.filter((s) => s !== sec).every((s) => !vi.mocked(s.guncelle).mock.calls.length && !vi.mocked(s.baslat).mock.calls.length)).toBe(true);
  });
  test('sifirla gizler ve güncellemeyi keser', async () => {
    const s = sahte('a'), y = await kurulu([s]);
    kos(y, 1); y.sifirla(); y.guncelle(d, 0.016, 1);
    expect(s.sifirla).toHaveBeenCalled();
    expect(s.grup.visible).toBe(false);
    expect(s.guncelle).not.toHaveBeenCalled();
  });
  test.each(['baslat', 'guncelle', 'sifirla'] as const)('%s patlarsa oyun sürer, ağ gizlenir', async (ad) => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const s = sahte('a', { [ad]: () => { throw new Error('x'); } }), y = await kurulu([s]);
    expect(() => { y.basla(1, 0, 1000, false); y.guncelle(d, 0.016, 1); y.sifirla(); }).not.toThrow();
    expect(s.grup.visible).toBe(false);
  });
});
