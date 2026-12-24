import { describe, expect, it } from 'vitest';
import { ESYALAR } from '../src/oyun/atolye';
import { bosAnahtar, gokAni, GOKLER } from '../src/render/gok';
import { TOPLAM, yolda } from '../src/track/parkur';

/** atmosfer.ts sisDugumu ile aynı hesap: oyuncudan `uz` metre ilerideki yol noktasının sisten geçen payı */
const gecen = (id: string, s: number, uz: number, t: number) => {
  const g = GOKLER[id], o = bosAnahtar(); gokAni(g, s, t, o); const y0 = yolda(s).y + 1.4, y1 = yolda(s + uz).y, kot = o.katman[1] + (g.bagli ? yolda(s).y : 0), w = o.katman[2], kis = (v: number) => Math.max(-40, Math.min(40, v));
  const a = kis((y0 - kot) / w), b = kis((y1 - kot) / w), L = (q: number) => Math.log(Math.exp(q) + 1), pay = Math.abs(b - a) < 0.02 ? 1 / (1 + Math.exp(a)) : 1 - (L(b) - L(a)) / (b - a);
  const yuk = Math.exp(-Math.max(-1.2, (y0 + y1) / 2 - yolda(s).y) / 60);
  return Math.exp(-uz * (o.sis * yuk * (g.esinti ? 1.75 : 1) + o.katman[0] * pay)); // esintide en yoğun an
};
describe('gokyuzu', () => {
  it('atölyedeki her gök tanımlı', () => { for (const e of ESYALAR) if (e.tur === 'gok' && e.id !== 'klasik') expect(GOKLER[e.id], e.id).toBeTruthy(); });
  it('anahtarlar bütün parkuru sırayla kaplar, değerler sayıdır', () => {
    for (const [ad, g] of Object.entries(GOKLER)) {
      expect(g.an[0].s, ad).toBe(0); expect(g.an.at(-1)!.s, ad).toBeGreaterThanOrEqual(TOPLAM); for (let i = 1; i < g.an.length; i++) expect(g.an[i].s, ad).toBeGreaterThan(g.an[i - 1].s);
      const o = bosAnahtar(); for (let s = 0; s <= TOPLAM; s += 95) { gokAni(g, s, s * 0.37, o); for (const v of Object.values(o).flat()) expect(Number.isFinite(v), ad + s).toBe(true); expect(o.el).toBeGreaterThan(3); expect(o.poz).toBeGreaterThan(0.6); }
    }
  });
  it('yol 45 m ötede sisin arkasında kaybolmaz', () => {
    const en: Record<string, number> = {}; for (const ad of Object.keys(GOKLER)) { en[ad] = 1; for (let s = 0; s < TOPLAM - 50; s += 25) for (let t = 0; t < 40; t += 5) en[ad] = Math.min(en[ad], gecen(ad, s, 45, t)); }
    console.log('45 m geçen ışık', JSON.stringify(en)); for (const [ad, v] of Object.entries(en)) expect(v, ad).toBeGreaterThan(0.4);
  });
});
