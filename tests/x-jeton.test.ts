import { expect, test } from 'vitest';
import { JetonSim, jetonlar, MIKNATIS, MIKNATIS_TURBO, rampaYayi } from '../src/sim/jeton';
import { ilkDurum } from '../src/sim/fizik';
import { TOPLAM } from '../src/track/parkur';
import type { KizakDurum, Olay } from '../src/contracts/types';
import type { Rampa } from '../src/contracts/ilerleme';

const L = jetonlar();
const KAPASITE = 512; // src/sim/jeton.ts içindeki alinan dizisinin boyu
/** src/track/rampa.ts şu an boş dizi; yay sınaması için sentetik bir rampa */
const RAMPA: Rampa = { s: 500, u: 0, boy: 20, en: 6, yuk: 1.2 };
/** Dudağa doğru yükselen, sonra düşen zemin: rampa yayının başlayabilmesi için */
const ZEMIN = (s: number) => (s <= 500 ? 0.5 * (s - 498) : 1 - (s - 500));

/** Kızağı jetonun tam üstüne koyar; ek alanlar üzerine yazılır */
const ustunde = (no: number, ek: Partial<KizakDurum> = {}): KizakDurum => {
  const j = L[no];
  return { ...ilkDurum(j.s, 10, 1), x: j.x, z: j.z, y: j.y - 0.6, s: j.s, ...ek };
};
const topla = (sim: JetonSim, d: KizakDurum): Olay[] => {
  const ol: Olay[] = [];
  sim.kontrol(d, ol);
  return ol;
};

test('jeton sayısı tampon kapasitesini aşmaz ve tüm değerler geçerli', () => {
  expect(L.length).toBeGreaterThan(0);
  expect(L.length).toBeLessThanOrEqual(KAPASITE);
  for (const j of L) {
    expect([1, 5, 25]).toContain(j.deger);
    expect(Number.isFinite(j.x) && Number.isFinite(j.y) && Number.isFinite(j.z)).toBe(true);
    expect(j.s).toBeGreaterThan(0);
    expect(j.s).toBeLessThan(TOPLAM);
  }
});

test('numaralar liste sırasında ve s değerleri azalmaz', () => {
  L.forEach((j, i) => {
    expect(j.no).toBe(i);
    if (i > 0) expect(j.s).toBeGreaterThanOrEqual(L[i - 1].s);
  });
});

test('tam üstteki jeton alınır, olay doğru alanlarla eklenir', () => {
  const sim = new JetonSim();
  const idx = 10;
  const ol = topla(sim, ustunde(idx));
  expect(sim.alinan[idx]).toBe(1);
  const e = ol.find((o) => o.tur === 'jeton' && o.no === idx);
  expect(e).toBeDefined();
  expect(e).toMatchObject({ tur: 'jeton', deger: L[idx].deger, no: idx });
});

test('yatay sınır: MIKNATIS içinde alınır, dışında alınmaz', () => {
  const idx = 20;
  const j = L[idx];
  const iceri = new JetonSim();
  topla(iceri, ustunde(idx, { x: j.x + MIKNATIS - 0.01, z: j.z }));
  expect(iceri.alinan[idx]).toBe(1);
  const disari = new JetonSim();
  topla(disari, ustunde(idx, { x: j.x + MIKNATIS + 0.01, z: j.z }));
  expect(disari.alinan[idx]).toBe(0);
});

test('dikey sınır: |dy| 1,4 m sınırında, aşınca alınmaz', () => {
  const idx = 30;
  const j = L[idx];
  const iceri = new JetonSim();
  topla(iceri, ustunde(idx, { y: j.y - 0.6 + 1.39 }));
  expect(iceri.alinan[idx]).toBe(1);
  const disari = new JetonSim();
  topla(disari, ustunde(idx, { y: j.y - 0.6 + 1.41 }));
  expect(disari.alinan[idx]).toBe(0);
});

test('zaman penceresi: s farkı 4 m dışındaki jeton, yakın olsa da alınmaz', () => {
  const idx = 40;
  const j = L[idx];
  const uzak = new JetonSim();
  topla(uzak, ustunde(idx, { s: j.s + 4.5 }));
  expect(uzak.alinan[idx]).toBe(0);
  const geri = new JetonSim();
  topla(geri, ustunde(idx, { s: j.s - 4.5 }));
  expect(geri.alinan[idx]).toBe(0);
});

test('aynı jeton iki kez alınmaz, toplam ikiye katlanmaz', () => {
  const sim = new JetonSim();
  const idx = 50;
  topla(sim, ustunde(idx));
  const once = sim.toplam;
  const ol2 = topla(sim, ustunde(idx));
  expect(ol2.filter((o) => o.no === idx)).toHaveLength(0);
  expect(sim.toplam).toBe(once);
  expect(once).toBe(L[idx].deger);
});

test('çarpan değeri ve toplamı orantılı artırır', () => {
  const idx = 60;
  const sim = new JetonSim(3);
  const ol = topla(sim, ustunde(idx));
  expect(sim.toplam).toBe(L[idx].deger * 3);
  expect(ol.find((o) => o.no === idx)?.deger).toBe(L[idx].deger * 3);
});

test('turbo çekim yarıçapını MIKNATIS_TURBO kadar büyütür', () => {
  const idx = 70;
  const j = L[idx];
  const r = MIKNATIS + MIKNATIS_TURBO * 1 - 0.01;
  const turbosuz = new JetonSim();
  topla(turbosuz, ustunde(idx, { x: j.x + r, z: j.z }));
  expect(turbosuz.alinan[idx]).toBe(0);
  const turbolu = new JetonSim();
  topla(turbolu, ustunde(idx, { x: j.x + r, z: j.z, turbo: 1, turboGuc: 1 }));
  expect(turbolu.alinan[idx]).toBe(1);
});

test('sifirla alınanları ve toplamı sıfırlar, jeton yeniden alınabilir', () => {
  const sim = new JetonSim();
  topla(sim, ustunde(80));
  sim.sifirla();
  expect(sim.toplam).toBe(0);
  expect(sim.alinan[80]).toBe(0);
  topla(sim, ustunde(80));
  expect(sim.alinan[80]).toBe(1);
});

test('uzaktaki kızak hiçbir jeton almaz ve olay üretmez', () => {
  const sim = new JetonSim();
  const ol = topla(sim, { ...ustunde(90), x: 1e6, z: 1e6 });
  expect(ol).toHaveLength(0);
  expect(sim.toplam).toBe(0);
  expect(sim.alinan.every((v) => v === 0)).toBe(true);
});

test('aynı kızak yolu iki kez koşulunca aynı jetonları alır', () => {
  const yol = [ustunde(100), ustunde(101), ustunde(102)];
  const a = new JetonSim();
  const b = new JetonSim();
  for (const d of yol) { topla(a, d); topla(b, d); }
  expect(Array.from(b.alinan)).toEqual(Array.from(a.alinan));
  expect(b.toplam).toBe(a.toplam);
});

test('NaN konumda çökme ya da sayısal bozulma olmaz', () => {
  const sim = new JetonSim();
  expect(() => topla(sim, { ...ustunde(110), x: NaN })).not.toThrow();
  expect(Number.isNaN(sim.toplam)).toBe(false);
});

test('NaN x konumu jeton almamalı (kanıt: x=NaN iken pencere içindeki jetonlar alınıyor)', () => {
  // Beklenen: hiçbir jeton alınmaz. Çıkan: karşılaştırmalar NaN'da false döndüğü için mesafe denetimi geçilir.
  const sim = new JetonSim();
  const ol = topla(sim, { ...ustunde(110), x: NaN });
  expect(ol).toHaveLength(0);
  expect(sim.toplam).toBe(0);
});

test('rampa yayı sonlu ve s değerleri artan; hız değişince bozulmaz', () => {
  for (const hiz of [5, 17, 40]) {
    const yay = rampaYayi(RAMPA, ZEMIN, hiz);
    expect(yay.length).toBeGreaterThan(0);
    let son = -Infinity;
    for (const n of yay) {
      expect(Number.isFinite(n.y)).toBe(true);
      expect(n.s).toBeGreaterThan(son);
      son = n.s;
    }
  }
});

test('rampa yayı yer çizgisinin altına inmez (0,15 m pay)', () => {
  const yay = rampaYayi(RAMPA, ZEMIN, 17);
  expect(yay.length).toBeGreaterThan(0);
  for (const n of yay) expect(n.y - 0.62 - ZEMIN(n.s)).toBeGreaterThanOrEqual(0.15 - 1e-9);
});

test('rampa yayı hız 0 iken boş döner, NaN üretmez', () => {
  const yay = rampaYayi(RAMPA, undefined, 0);
  expect(yay).toEqual([]);
});
