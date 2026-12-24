import { expect, test } from 'vitest';
import type { PuanOlay } from '../src/contracts/ilerleme';
import type { KizakDurum, Olay, OlayTuru } from '../src/contracts/types';
import { Puan, ZINCIR } from '../src/oyun/puan';
import { ilkDurum } from '../src/sim/fizik';

const olay = (tur: OlayTuru, deger = 0): Olay => ({ tur, t: 0, deger, x: 0, y: 0, z: 0 });
function kur() {
  const p = new Puan(), d: KizakDurum = ilkDurum(100); p.sifirla(100);
  /** dt sn ve yol m ilerleyip bir kare işler; çıktının kopyasını verir */
  const kare = (ol: Olay[] = [], dt = 1 / 60, yol = 0): PuanOlay[] => { d.t += dt; d.s += yol; return [...p.guncelle(d, ol)]; };
  return { p, d, kare };
}
const yazilar = (c: PuanOlay[]) => c.map((o) => o.metin).filter(Boolean);
const kilPayi = (m = 1) => olay('yakinGecis', m);

test('her hareket halkayı uzatır, çubuğu tazeler, çarpan büyür', () => {
  const { p, kare } = kur();
  kare([kilPayi()]); kare([], ZINCIR.sure / 2);
  expect(p.kombo.kalan).toBeCloseTo(0.5, 2);
  const c = kare([kilPayi()]);
  expect(p.kombo).toMatchObject({ halka: 2, kalan: 1, carpan: 2 });
  expect(c.some((o) => o.tur === 'komboArti' && o.metin === '')).toBe(true);
  for (let i = 0; i < 40; i++) kare([kilPayi()]);
  expect(p.carpan).toBe(8);
});

test('süre dolunca zincir kasaya girer', () => {
  const { p, kare } = kur();
  kare([kilPayi()]); const acik = p.kombo.puan;
  const c = kare([], ZINCIR.sure + 0.1);
  expect(c).toContainEqual(expect.objectContaining({ tur: 'komboBitti', puan: acik }));
  expect(p.puan).toBe(acik); expect(p.kombo.halka).toBe(0);
});

test('havada ve uzun kaymada süre işlemez', () => {
  const { p, d, kare } = kur();
  kare([kilPayi()]);
  d.havada = true; kare([], 10); expect(p.kombo.kalan).toBe(1);
  d.havada = false; d.kaymaYonu = 1; d.kaymaSuresi = 2; kare([], 10); expect(p.kombo.halka).toBe(1);
});

test('jeton zinciri biraz uzatır, tam tazelemez; halka saymaz', () => {
  const { p, kare } = kur();
  kare([kilPayi()]); kare([], ZINCIR.sure * 0.5); kare([olay('jeton', 1)], 0);
  expect(p.kombo.kalan).toBeCloseTo(0.5 + ZINCIR.jeton, 5); expect(p.kombo.halka).toBe(1);
  for (let i = 0; i < 10; i++) kare([olay('jeton', 1)], 0);
  expect(p.kombo.kalan).toBe(1);
});

test('zincir yokken jeton puanı doğrudan yazılır, kazada kaybolmaz', () => {
  const { p, kare } = kur();
  kare([olay('jeton', 5)]); kare([olay('kaza')]);
  expect(p.puan).toBe(25); expect(p.kombo.puan).toBe(0);
});

test('kıl payı uzaklığa göre üç söz, yaklaştıkça puan artar', () => {
  const al = (m: number) => kur().kare([kilPayi(m)]).find((o) => o.tur === 'kilpayi')!;
  const [uzak, orta, yakin] = [al(1), al(0.5), al(0.1)];
  expect(uzak.metin).toMatch(/^Kıl payı \+\d+$/); expect(orta.metin).toMatch(/^Ucu ucuna \+/); expect(yakin.metin).toMatch(/^Saç teli \+/);
  expect(yakin.puan).toBeGreaterThan(orta.puan); expect(orta.puan).toBeGreaterThan(uzak.puan);
});

test('kayma süreye, uçuş havada kalışa, numara tur sayısına göre puanlar', () => {
  const al = (ol: Olay, hava = 0) => { const k = kur(); k.d.havaSuresi = hava; return k.kare([ol]).find((o) => o.metin)!; };
  expect(al(olay('kaymaBit', 2)).puan).toBeGreaterThan(al(olay('kaymaBit', 1)).puan);
  expect(al(olay('inis'), 1).puan).toBeGreaterThan(al(olay('inis'), 0.5).puan);
  expect(al(olay('numara', 1)).metin).toMatch(/^360 \+/);
  expect(al(olay('numara', -2)).metin).toMatch(/^720 \+/);
  expect(al(olay('numara', 2)).puan).toBeGreaterThan(2 * al(olay('numara', 1)).puan);
});

test('kısa uçuş ve kısa kayma sayılmaz', () => {
  const { p, d, kare } = kur();
  d.havaSuresi = 0.2; kare([olay('inis'), olay('kaymaBit', 0.3)]);
  expect(p.kombo.halka).toBe(0);
});

test('aynı kareye düşen hareketler tek yazıda birleşir', () => {
  const { p, d, kare } = kur();
  d.havaSuresi = 0.9;
  const c = kare([olay('inis'), olay('numara', 1), olay('turbo', 1)]);
  expect(yazilar(c)).toEqual([expect.stringMatching(/^Uçuş \+ 360 \+\d+$/)]);
  expect(c.find((o) => o.metin)).toMatchObject({ tur: 'numara', seviye: 3, puan: Number(yazilar(c)[0].split('+').pop()) });
  expect(p.kombo.halka).toBe(3);
});

test('kazada açık zincirin yarısı kasaya girer', () => {
  const { p, d, kare } = kur();
  d.havaSuresi = 1; kare([olay('inis')]); // 200
  const c = kare([olay('kaza')]);
  expect(c).toContainEqual({ tur: 'komboDustu', puan: 100, metin: 'Zincir koptu +100', seviye: 0 });
  expect(p.puan).toBe(100); expect(p.kombo.halka).toBe(0); expect(p.kaza).toBe(1);
});

test('kaza döngüsü puan basmaz: aynı yer ikinci kez metre de hareket de vermez', () => {
  const { p, d, kare } = kur();
  const tur = () => { kare([], 1, 50); kare([kilPayi()]); kare([olay('kaza')]); d.s = 100; p.konum(100); };
  tur(); const ilk = p.puan; expect(ilk).toBeGreaterThan(50);
  for (let i = 0; i < 20; i++) tur();
  kare([], 1, 50); kare([kilPayi()]); kare([], ZINCIR.sure + 0.1);
  expect(p.puan).toBe(ilk);
  kare([kilPayi()], 1, 10); // yeni yolda yine puan var
  expect(p.kombo.puan).toBeGreaterThan(0);
});

test('yerinde kayma zincir örmez', () => {
  const { p, kare } = kur();
  for (let i = 0; i < 50; i++) kare([olay('kaymaBit', 1)], 0.6, 0.1); // 5 m: tek kayma sayılır
  expect(p.kombo.halka).toBe(0);
  expect(p.bitir()).toBeLessThan(100);
});

test('duvara sürtme puan vermez', () => {
  const { p, kare } = kur();
  for (let i = 0; i < 100; i++) kare([olay('surtunme', 3)]);
  expect(p.bitir()).toBe(0);
});

test('bitiş açık zinciri kasaya ekler, sıfırlama her şeyi temizler', () => {
  const { p, kare } = kur();
  kare([kilPayi()]); const acik = p.kombo.puan;
  expect(p.bitir()).toBe(acik); expect(p.bitir()).toBe(acik);
  p.sifirla(100); expect(p.puan).toBe(0); expect(p.carpan).toBe(1);
});
