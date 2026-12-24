import { describe, expect, it, vi } from 'vitest';
import type { Engel, Yerlesim } from '../src/contracts/types';
import { dunyaKur, DunyaSorgu, traktorYeri, TRAKTOR, TABELALAR } from '../src/world/yerlesim';
import { izdusum, TOPLAM, yolda } from '../src/track/parkur';
import { yukseklikTek as yukseklik } from '../src/track/arazi';

const finite = (n: unknown) => typeof n === 'number' && Number.isFinite(n);
const AGAC = new Set(['cam', 'goknar', 'cali']);
const SOKAK_DISI = new Set(['cam', 'goknar', 'cali', 'kaya']);

describe('dünya yerleşimi (x-yerlesim)', () => {
  const dv = dunyaKur();

  it('dünya tohumla tekrarlanabilir: yeniden yüklenen modül aynı nesneleri üretir', async () => {
    const ilk = JSON.stringify(dv);
    vi.resetModules();
    const yeni = await import('../src/world/yerlesim');
    expect(JSON.stringify(yeni.dunyaKur())).toBe(ilk);
  });

  it('her yerleşim nesnesinin sayısal alanları sonlu ve aralıkta', () => {
    expect(dv.nesneler.length).toBeGreaterThan(1000);
    for (const o of dv.nesneler as Yerlesim[]) {
      for (const v of [o.x, o.y, o.z, o.donus, o.olcek, o.kar, o.s, o.u]) expect(finite(v)).toBe(true);
      expect(o.kar).toBeGreaterThanOrEqual(0);
      expect(o.kar).toBeLessThanOrEqual(1);
      // Başlangıç çizgisinin gerisindeki dekor en çok ~61 m geride (ızgara z=60'tan başlar)
      expect(o.s).toBeGreaterThanOrEqual(-70);
      expect(o.s).toBeLessThanOrEqual(TOPLAM + 100);
      if (o.en !== undefined) expect(o.en).toBeGreaterThan(0);
      if (o.boy !== undefined) expect(finite(o.boy)).toBe(true);
    }
  });

  it('ağaç, çalı ve kaya yolun içine taşmaz (yol kenarından en az 1.2 m uzakta)', () => {
    const ihlal: string[] = [];
    for (const o of dv.nesneler) {
      if (!SOKAK_DISI.has(o.tur)) continue;
      const i = izdusum(o.x, o.z);
      const kenar = yolda(i.s).en / 2;
      if (i.uzaklik - kenar < 1.2) ihlal.push(`${o.tur}@${o.s.toFixed(1)}:${(i.uzaklik - kenar).toFixed(2)}`);
    }
    expect(ihlal.slice(0, 5)).toEqual([]);
  });

  it('ağaçlar yere basar: taban kotu arazi yüksekliğine yakın (havada ya da gömülü değil)', () => {
    const uzak: string[] = [];
    for (const o of dv.nesneler) {
      if (!AGAC.has(o.tur)) continue;
      const fark = Math.abs(o.y - yukseklik(o.x, o.z));
      if (fark > 0.3) uzak.push(`${o.tur}:${fark.toFixed(2)}`);
    }
    expect(uzak.slice(0, 5)).toEqual([]);
  });

  it('engeller sonlu, boyutları pozitif ve üst yüzey alttan yüksek', () => {
    expect(dv.engeller.length).toBeGreaterThan(100);
    for (const e of dv.engeller as Engel[]) {
      expect(finite(e.alt) && finite(e.ust)).toBe(true);
      expect(e.ust).toBeGreaterThan(e.alt);
      if (e.sekil === 'daire') expect(e.r).toBeGreaterThan(0);
      if (e.sekil === 'kutu') {
        expect(e.en).toBeGreaterThan(0);
        expect(e.derinlik).toBeGreaterThan(0);
      }
      if (e.sekil === 'cizgi') {
        expect(finite(e.ax) && finite(e.az) && finite(e.bx) && finite(e.bz)).toBe(true);
        expect(e.r).toBeGreaterThan(0);
      }
    }
  });

  it('uzun ağaç engelleri (daire) yol içine girmez: merkez kenar dışında', () => {
    const ihlal: string[] = [];
    for (const e of dv.engeller as Engel[]) {
      if (e.sekil !== 'daire' || !AGAC.has(e.tur)) continue;
      const i = izdusum(e.x, e.z);
      const kenar = yolda(i.s).en / 2;
      if (i.uzaklik < kenar) ihlal.push(`${e.tur}@${i.s.toFixed(1)}`);
    }
    expect(ihlal.slice(0, 5)).toEqual([]);
  });

  it('her engel, merkezinin hücresinde sorgulanınca bulunur (ızgara kaçırmaz)', () => {
    const sorgu = new DunyaSorgu(0);
    const kacan: string[] = [];
    for (const e of dv.engeller as Engel[]) {
      const x = e.sekil === 'cizgi' ? (e.ax + e.bx) / 2 : e.x;
      const z = e.sekil === 'cizgi' ? (e.az + e.bz) / 2 : e.z;
      if (!sorgu.engeller(x, z).includes(e)) kacan.push(`${e.tur}@${x.toFixed(1)},${z.toFixed(1)}`);
    }
    expect(kacan.slice(0, 5)).toEqual([]);
  });

  it('dünya dışı ve sayı olmayan koordinatlar boş liste döndürür, fırlatmaz', () => {
    const sorgu = new DunyaSorgu(0);
    for (const [x, z] of [[1e9, -1e9], [NaN, NaN], [Infinity, 0], [-5000, 5000]] as const) {
      expect(() => sorgu.engeller(x, z)).not.toThrow();
      expect(Array.isArray(sorgu.engeller(x, z))).toBe(true);
    }
    expect(sorgu.engeller(1e9, -1e9)).toEqual([]);
  });

  it('traktör yolun bağlı olduğu s aralığında kalır ve sınırlarda kenetlenir', () => {
    expect(traktorYeri(0).s).toBeCloseTo(TRAKTOR.s0, 6);
    expect(traktorYeri(-500).s).toBeCloseTo(TRAKTOR.s0, 6);
    expect(traktorYeri(1e6).s).toBeCloseTo(TRAKTOR.sSon, 6);
    let onceki = -Infinity;
    for (let t = 0; t <= 600; t += 5) {
      const p = traktorYeri(t);
      for (const v of [p.s, p.x, p.z, p.yon]) expect(finite(v)).toBe(true);
      expect(p.s).toBeGreaterThanOrEqual(onceki);
      onceki = p.s;
    }
  });

  it('hareketli traktör engeli zamanla yerini değiştirir ve sonlu kalır', () => {
    const sorgu = new DunyaSorgu(10);
    // hareketli aynı nesneyi yeniden kullanır: değerleri her çağrıdan hemen sonra kopyala
    const bir0 = sorgu.hareketli(12)[0] as Extract<Engel, { sekil: 'kutu' }>;
    const bir = { x: bir0.x, z: bir0.z, alt: bir0.alt, ust: bir0.ust };
    const iki = sorgu.hareketli(90)[0] as Extract<Engel, { sekil: 'kutu' }>;
    expect(finite(bir.x) && finite(bir.z) && finite(bir.alt) && finite(bir.ust)).toBe(true);
    expect(Math.hypot(iki.x - bir.x, iki.z - bir.z)).toBeGreaterThan(0.5);
    expect(iki.ust).toBeGreaterThan(iki.alt);
  });

  it('tabela adları boş değil, yinelenmez ve bozuk karakter (� ya da ?) içermez', () => {
    expect(new Set(TABELALAR).size).toBe(TABELALAR.length);
    for (const ad of TABELALAR) {
      expect(ad.trim()).toBe(ad);
      expect(ad.length).toBeGreaterThan(0);
      expect(ad.length).toBeLessThanOrEqual(24);
      expect(/[\uFFFD?]/.test(ad)).toBe(false);
    }
  });

  it('köy çeşmesi ve istasyon gibi sabit yapılar sonlu konumda', () => {
    const sabit = (dv.nesneler as Yerlesim[]).filter((o) => o.tur === 'istasyon' || o.tur === 'cesme');
    expect(sabit.length).toBeGreaterThanOrEqual(3);
    for (const o of sabit) {
      expect(finite(o.x) && finite(o.z) && finite(o.y)).toBe(true);
      expect(Math.abs(o.y - yukseklik(o.x, o.z))).toBeLessThan(10);
    }
  });
});
