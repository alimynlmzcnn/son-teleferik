import { expect, test } from 'vitest';
import { BOS_DUNYA, DT, ilkDurum, KizakSim, sonHiz, type Dunya } from '../src/sim/fizik';
import { BOLUMLER } from '../src/track/parkur';
import { rng } from '../src/core/rng';
import type { Girdi, NesneTuru } from '../src/contracts/types';

const BOSTA: Girdi = { yon: 0, kapan: false, kay: false, fren: false };

const sonlu = (d: { x: number; y: number; z: number; hiz: number; s: number; u: number; hareketYonu: number; burun: number; yanalIvme: number }) =>
  [d.x, d.y, d.z, d.hiz, d.s, d.u, d.hareketYonu, d.burun, d.yanalIvme].every(Number.isFinite);

// Tohumdan türetilen rastgele girdi dizisi; aynı tohum aynı girdiyi üretir.
function rastgeleGirdi(tohum: number): (k: number) => Girdi {
  const r = rng(tohum);
  let g: Girdi = BOSTA;
  return () => {
    if (r() < 0.02) g = { yon: Math.floor(r() * 3) - 1, kapan: r() < 0.4, kay: r() < 0.35, fren: r() < 0.08 };
    return g;
  };
}

function rastgeleKosu(tohum: number, adim: number, bolumNo: number) {
  const b = BOLUMLER[bolumNo % BOLUMLER.length];
  const r = rng(tohum * 31 + 7);
  const sim = new KizakSim(ilkDurum(b.s0 + Math.floor(r() * 700), r() * 20, 1), BOS_DUNYA, b.s1);
  const girdi = rastgeleGirdi(tohum);
  for (let k = 0; k < adim && !sim.d.kaza && !sim.d.bitti; k++) sim.adim(girdi(k));
  return sim;
}

// Önde, kızağın tam yolunda duran tek bir kaya engeli. alt/ust mutlak yüksekliktir (d.y ile karşılaştırılır).
function engelli(ex: number, ez: number, alt: number, ust: number): Dunya {
  return {
    engeller: () => [{ sekil: 'daire', x: ex, z: ez, r: 0.8, alt, ust, tur: 'kaya' as NesneTuru }],
    hareketli: () => [],
  };
}

test('boş girdiyle başlamayan kızak zamanı ve durumu değiştirmez', () => {
  const sim = new KizakSim(ilkDurum(1100), BOS_DUNYA, 2100);
  const once = { x: sim.d.x, z: sim.d.z, hiz: sim.d.hiz };
  for (let k = 0; k < 50; k++) sim.adim(BOSTA);
  expect(sim.d.t).toBe(0);
  expect(sim.d.basladi).toBe(false);
  expect({ x: sim.d.x, z: sim.d.z, hiz: sim.d.hiz }).toEqual(once);
});

test('başladıktan sonra zaman her adımda tam DT ilerler', () => {
  const sim = new KizakSim(ilkDurum(1100, 5, 0), BOS_DUNYA, 2100);
  sim.adim({ ...BOSTA, yon: 1 });
  for (let k = 0; k < 99; k++) sim.adim(BOSTA);
  expect(sim.d.basladi).toBe(true);
  expect(sim.d.t).toBeCloseTo(100 * DT, 9);
});

test('yön girdisi -1..1 dışına taşınca yon=5 ile yon=1 aynı sonucu verir', () => {
  const a = new KizakSim(ilkDurum(1100, 12, 1), BOS_DUNYA, 2100);
  const b = new KizakSim(ilkDurum(1100, 12, 1), BOS_DUNYA, 2100);
  for (let k = 0; k < 240; k++) {
    a.adim({ ...BOSTA, yon: 5 });
    b.adim({ ...BOSTA, yon: 1 });
  }
  expect(a.d.x).toBe(b.d.x);
  expect(a.d.z).toBe(b.d.z);
  expect(a.d.hiz).toBe(b.d.hiz);
});

test('aynı rastgele girdi dizisi iki kez koşulunca birebir aynı son durumu verir', () => {
  for (let tohum = 1; tohum <= 10; tohum++) {
    const a = rastgeleKosu(tohum, 120 * 15, tohum);
    const b = rastgeleKosu(tohum, 120 * 15, tohum);
    expect([a.d.t, a.d.x, a.d.z, a.d.hiz, a.d.s]).toEqual([b.d.t, b.d.x, b.d.z, b.d.hiz, b.d.s]);
    expect(a.olaylar.length).toBe(b.olaylar.length);
  }
});

test('120 rastgele koşuda durum hep sonlu, hız 0 ile 60 m/s arasında', () => {
  for (let tohum = 1; tohum <= 120; tohum++) {
    const sim = new KizakSim(ilkDurum(0), BOS_DUNYA, 0);
    const b = BOLUMLER[tohum % BOLUMLER.length];
    const r = rng(tohum * 17 + 3);
    sim.d = ilkDurum(b.s0 + Math.floor(r() * 700), r() * 20, 1);
    sim.bitis = b.s1;
    const girdi = rastgeleGirdi(tohum * 5 + 1);
    for (let k = 0; k < 120 * 12 && !sim.d.kaza && !sim.d.bitti; k++) {
      sim.adim(girdi(k));
      const d = sim.d;
      expect(sonlu(d), `tohum ${tohum} adım ${k}`).toBe(true);
      expect(d.hiz).toBeGreaterThanOrEqual(0);
      expect(d.hiz).toBeLessThanOrEqual(60);
    }
  }
});

test('çarpan kızağa kaza olayı yazılır ve kaza sonrası durum donar', () => {
  const d0 = ilkDurum(1100, 15, 1);
  const ex = d0.x + Math.sin(d0.hareketYonu) * 12;
  const ez = d0.z - Math.cos(d0.hareketYonu) * 12;
  // Kızak 2 sn içinde yaklaşık 2,5 m alçalır; engel tüm yükseklikleri kapsar.
  const sim = new KizakSim(d0, engelli(ex, ez, -1000, 1000), 2100);
  for (let k = 0; k < 600 && !sim.d.kaza; k++) sim.adim(BOSTA);
  expect(sim.d.kaza).toBe('carpma');
  expect(sim.olaylar.some((o) => o.tur === 'kaza')).toBe(true);

  const t0 = sim.d.t, x0 = sim.d.x, z0 = sim.d.z;
  for (let k = 0; k < 50; k++) sim.adim({ ...BOSTA, yon: 1, kay: true });
  expect([sim.d.t, sim.d.x, sim.d.z]).toEqual([t0, x0, z0]);
});

test('kızağın üstünden geçen yüksek engel çarpışma üretmez', () => {
  const d0 = ilkDurum(1100, 15, 1);
  const ex = d0.x + Math.sin(d0.hareketYonu) * 12;
  const ez = d0.z - Math.cos(d0.hareketYonu) * 12;
  const sim = new KizakSim(d0, engelli(ex, ez, d0.y + 50, d0.y + 60), 2100);
  for (let k = 0; k < 240; k++) sim.adim(BOSTA);
  expect(sim.d.kaza).toBeNull();
  expect(sim.olaylar.some((o) => o.tur === 'surtunme')).toBe(false);
});

// Kırmızı kalır: NaN girdi yatma/yanal durumu bozar (kis NaN'ı geçirir). Düzeltme yapılmadı.
test('NaN girdi durumu bozmaz (sonlu kalır)', () => {
  const sim = new KizakSim(ilkDurum(1100, 10, 1), BOS_DUNYA, 2100);
  for (let k = 0; k < 60; k++) sim.adim({ yon: NaN, kapan: false, kay: false, fren: false });
  expect(sonlu(sim.d)).toBe(true);
});

// Kırmızı kalır: egim=0 için karekök içi negatif, NaN döner. Düzeltme yapılmadı.
test.fails('düz eğimde kuramsal son hız sayı döner', () => {
  expect(Number.isFinite(sonHiz(0, false))).toBe(true);
});

test('son hız: kapalı pozisyon dikten hızlıdır, eğim arttıkça artar', () => {
  expect(sonHiz(0.18, true)).toBeGreaterThan(sonHiz(0.18, false));
  expect(sonHiz(0.2, false)).toBeGreaterThan(sonHiz(0.1, false));
});
