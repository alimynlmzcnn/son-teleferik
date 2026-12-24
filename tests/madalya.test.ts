import { describe, expect, test } from 'vitest';
import type { YarisModu } from '../src/contracts/ilerleme';
import { Kabin } from '../src/sim/kabin';
import { kos } from '../src/sim/kosu';
import { DunyaSorgu } from '../src/world/yerlesim';
import { ESIK, MADALYA_OLCUM, madalyaBul, sonrakiMadalya } from '../src/oyun/madalya';

const MODLAR: YarisModu[] = ['zirve', 'orman', 'koy', 'sehir', 'tam'];

describe('eşik tablosu', () => {
  test('her bölümde dört eşik var, gevşekten sıkıya sıralı (bronz > gümüş > altın > dede)', () => {
    for (const m of MODLAR) {
      const [b, g, a, d] = ESIK[m];
      expect([b, g, a, d].every((x) => Number.isFinite(x) && x > 0)).toBe(true);
      expect(b).toBeGreaterThan(g);
      expect(g).toBeGreaterThan(a);
      expect(a).toBeGreaterThan(d);
    }
  });

  test('süreler 0,1 sn adımlı, akılda kalır', () => {
    for (const m of MODLAR) for (const x of ESIK[m]) expect(Math.abs(x * 10 - Math.round(x * 10))).toBeLessThan(1e-6);
  });

  test('gümüş kabini geçmekle eşleşir (kabin süresinin altına inmez)', () => {
    for (const m of MODLAR) expect(ESIK[m][1]).toBeGreaterThanOrEqual(new Kabin(m).sure);
  });

  test('dede rekoru: ölçülen en iyi usta koşusu bu süreye yetişir', () => {
    for (const m of MODLAR) expect(MADALYA_OLCUM[m].enIyiUsta).toBeLessThanOrEqual(ESIK[m][3]);
  });

  test('dede rekoru canlı bot koşusuyla ulaşılır (zirve, usta, tohum 1)', () => {
    const r = kos('zirve', 'usta', 1, new DunyaSorgu(0));
    expect(r.bitti).toBe(true);
    expect(r.t).toBeLessThanOrEqual(ESIK.zirve[3]);
    expect(madalyaBul('zirve', r.t)).toBe(4);
  }, 120000);

  test('altın: usta botun yarısından fazlası altın alır, dede bunun altındadır', () => {
    for (const m of MODLAR) {
      expect(MADALYA_OLCUM[m].ustaAltinOrani).toBeGreaterThanOrEqual(0.5);
      expect(ESIK[m][3]).toBeLessThan(ESIK[m][2]);
    }
  });
});

describe('madalyaBul', () => {
  const [b, g, a, d] = ESIK.zirve;

  test('eşik değerinin kendisi o madalyayı verir (<=)', () => {
    expect(madalyaBul('zirve', b)).toBe(1);
    expect(madalyaBul('zirve', g)).toBe(2);
    expect(madalyaBul('zirve', a)).toBe(3);
    expect(madalyaBul('zirve', d)).toBe(4);
  });

  test('eşiğin hemen üstü bir alt madalya', () => {
    expect(madalyaBul('zirve', b + 0.001)).toBe(0);
    expect(madalyaBul('zirve', g + 0.001)).toBe(1);
    expect(madalyaBul('zirve', a + 0.001)).toBe(2);
    expect(madalyaBul('zirve', d + 0.001)).toBe(3);
  });

  test('geçersiz süre (NaN, sonsuz) madalya vermez', () => {
    expect(madalyaBul('zirve', NaN)).toBe(0);
    expect(madalyaBul('zirve', Infinity)).toBe(0);
    expect(madalyaBul('zirve', -Infinity)).toBe(0);
  });

  test('sıfır ya da negatif süre en üst madalya (sınır, çökmez)', () => {
    expect(madalyaBul('tam', 0)).toBe(4);
    expect(madalyaBul('tam', -1)).toBe(4);
  });

  test('bilinmeyen bölüm çökmez, madalya 0', () => {
    expect(madalyaBul('yok' as YarisModu, 10)).toBe(0);
  });
});

describe('sonrakiMadalya', () => {
  test('en üst madalyada null', () => {
    expect(sonrakiMadalya('koy', ESIK.koy[3])).toBeNull();
  });

  test('madalyasız oyuncuya bronz ve aradaki fark', () => {
    const s = ESIK.koy[0] + 2;
    const r = sonrakiMadalya('koy', s);
    expect(r?.madalya).toBe(1);
    expect(r?.kalan).toBeCloseTo(2, 6);
  });

  test('altındayken dede ve kalan süre', () => {
    const s = ESIK.koy[2] - 0.5;
    const r = sonrakiMadalya('koy', s);
    expect(r?.madalya).toBe(4);
    expect(r?.kalan).toBeCloseTo(s - ESIK.koy[3], 6);
  });
});
