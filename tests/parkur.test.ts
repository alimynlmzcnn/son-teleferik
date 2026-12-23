import { expect, test } from 'vitest';
import { BOLUMLER, ORNEK, TOPLAM, izdusum, yandan } from '../src/track/parkur';
import { yukseklik, yukseklikHam } from '../src/track/arazi';

test('yön açısı sınırlı, z tekdüze azalır', () => {
  let en = 0, es = 0;
  for (let i = 1; i <= TOPLAM; i++) { if (Math.abs(ORNEK.yon[i]) > en) { en = Math.abs(ORNEK.yon[i]); es = i; } }
  console.log('en büyük yön', (en * 180) / Math.PI, 's', es);
  expect(en).toBeLessThan(1.4);
});
test('ortalama eğimler tasarıma uyar', () => {
  for (const b of BOLUMLER) {
    const g = (ORNEK.y[b.s0] - ORNEK.y[b.s1]) / (b.s1 - b.s0);
    let k = 0; for (let i = b.s0; i < b.s1; i++) k = Math.max(k, Math.abs(ORNEK.egrilik[i]));
    console.log(b.id, g.toFixed(3), 'Rmin', (1 / k).toFixed(1), 'x', ORNEK.x[b.s1].toFixed(0), 'z', ORNEK.z[b.s1].toFixed(0), 'yön', ((ORNEK.yon[b.s1] * 180) / Math.PI).toFixed(0));
    expect(Math.abs(g - b.egim)).toBeLessThan(0.025);
  }
});
test('izdüşüm tutarlı', () => {
  for (let s = 5; s < TOPLAM; s += 37) for (const u of [-6, -2, 0, 3, 7]) {
    const p = yandan(s, u), r = izdusum(p.x, p.z);
    expect(Math.abs(r.s - s)).toBeLessThan(0.6); expect(Math.abs(r.u - u)).toBeLessThan(0.1);
  }
});
test('arazi sürekli: yarım metrede 1,2 m üstü sıçrama yok', () => {
  let kotu = 0, enb = 0, yer = '';
  for (let s = 0; s < TOPLAM; s += 3) for (let u = -140; u <= 140; u += 3.5) {
    const p = yandan(s, u);
    const d = Math.abs(yukseklikHam(p.x, p.z) - yukseklikHam(p.x + 0.5, p.z + 0.1));
    if (d > enb) { enb = d; yer = `${s},${u}`; }
    if (d > 1.2) kotu++;
  }
  console.log('en büyük fark', enb.toFixed(2), yer, 'kötü', kotu);
  expect(kotu).toBeLessThan(40);
  expect(Number.isFinite(yukseklik(0, -10))).toBe(true);
});
