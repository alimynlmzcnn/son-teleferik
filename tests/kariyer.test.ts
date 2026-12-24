import { beforeEach, describe, expect, test, vi } from 'vitest';
import type { KosuOzeti } from '../src/contracts/ilerleme';

const ANAHTAR = 'son-teleferik:1:kariyer';
let depo: Map<string, string>;
const yukle = () => import('../src/oyun/kariyer');
const oz = (ek: Partial<KosuOzeti> = {}): KosuOzeti => ({ mod: 'zirve', gunluk: false, bitti: true, kazandi: false, sure: 70, fark: 0, puan: 0, kaza: 0, jeton: 0, yakin: 0, enKombo: 0, kayma: 0, enKayma: 0, turbo: [0, 0, 0], hava: 0, enHava: 0, numara: 0, kardanadam: 0, enHiz: 0, kapan: 0, ...ek });
const tablo = (l: readonly { ad: string; deger: string }[]) => Object.fromEntries(l.map((x) => [x.ad, x.deger]));
beforeEach(() => {
  vi.resetModules(); depo = new Map();
  vi.stubGlobal('localStorage', { getItem: (k: string) => depo.get(k) ?? null, setItem: (k: string, v: string) => void depo.set(k, v) });
});

describe('kariyer', () => {
  test('hiç inmeden sıfırlar görünür, oran uydurulmaz', async () => {
    const { Kariyer } = await yukle();
    expect(tablo(new Kariyer().satirlar())).toEqual({ 'Toplam yol': '0 m', 'İniş': '0', 'Kabini geçme': 'henüz yok', 'En uzun zincir': '0 halka', 'En yüksek hız': '0 km/sa', 'Devrilen kardan adam': '0', 'Havada geçen süre': '0 sn' });
  });
  test('toplamlar birikir, en iyiler korunur, yeniden açılışta kalır', async () => {
    const { Kariyer } = await yukle(), k = new Kariyer();
    k.isle(oz({ kazandi: true, enKombo: 14, enHiz: 22.5, kardanadam: 2, hava: 1.25 }));
    k.isle(oz({ mod: 'tam', enKombo: 6, enHiz: 18, kardanadam: 1, hava: 70 }));
    k.isle(oz({ mod: 'orman' }));
    expect(tablo(new Kariyer().satirlar())).toEqual({ 'Toplam yol': '5,9 km', 'İniş': '3', 'Kabini geçme': '%33', 'En uzun zincir': '14 halka', 'En yüksek hız': '81 km/sa', 'Devrilen kardan adam': '3', 'Havada geçen süre': '1 dk 11 sn' });
  });
  test('bitmeyen koşu iniş ve yol saymaz', async () => {
    const { Kariyer } = await yukle(), k = new Kariyer();
    k.isle(oz({ bitti: false, kazandi: true, kardanadam: 1 }));
    expect(tablo(k.satirlar())).toMatchObject({ 'Toplam yol': '0 m', 'İniş': '0', 'Kabini geçme': 'henüz yok', 'Devrilen kardan adam': '1' });
  });
  test.each(['{yarım', '[]', '7', '{"inis":-3,"yol":"9","kazanma":1e999}', '{"inis":1,"kazanma":50}'])('bozuk kayıt %s anlamsız sayı göstermez', async (ham) => {
    depo.set(ANAHTAR, ham);
    const { Kariyer } = await yukle(), t = tablo(new Kariyer().satirlar());
    expect(Object.values(t).join(' ')).not.toMatch(/NaN|Infinity|-|%[2-9]\d\d|%5000/);
  });
  test('sayı olmayan özet alanları toplamları bozmaz', async () => {
    const { Kariyer } = await yukle(), k = new Kariyer();
    k.isle(oz({ enHiz: NaN, hava: Infinity, kardanadam: -4, enKombo: NaN }));
    expect(tablo(new Kariyer().satirlar())).toMatchObject({ 'En yüksek hız': '0 km/sa', 'Havada geçen süre': '0 sn', 'Devrilen kardan adam': '0', 'En uzun zincir': '0 halka' });
  });
});
