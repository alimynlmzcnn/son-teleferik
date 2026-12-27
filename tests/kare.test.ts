import { expect, test } from 'vitest';
import { KareSiniri } from '../src/core/kare';

const say = (hz: number, adim: number, titre = 0) => {
  const k = new KareSiniri(); let n = 0, son = -1, enUzun = 0;
  for (let i = 0; i < hz * 10; i++) { const t = 1000 + (i * 1000) / hz + (i % 3 - 1) * titre; if (k.gec(t, adim)) { n++; if (son >= 0) enUzun = Math.max(enUzun, t - son); son = t; } }
  return { fps: n / 10, enUzun };
};
const A = 1000 / 60;
test('sınır yokken her kare çizilir', () => { expect(say(120, 0).fps).toBe(120); });
test('60 Hz ekranda kare atlamaz', () => { for (const hz of [59.94, 60]) expect(say(hz, A, 1).fps).toBeGreaterThan(hz - 0.3); });
test('hızlı ekranlarda ortalama 60 kare', () => { for (const hz of [75, 90, 120, 144, 165, 240]) { const r = say(hz, A, 0.3); expect(r.fps, `${hz} Hz`).toBeGreaterThan(54); expect(r.fps, `${hz} Hz`).toBeLessThan(62); } });
test('120 Hz ekranda kareler eşit aralıklı', () => { expect(say(120, A, 0.3).enUzun).toBeLessThan(18); });
test('uzun duraktan sonra kareler yığılmaz', () => { const k = new KareSiniri(); k.gec(0, A); k.gec(5000, A); expect(k.gec(5008, A)).toBe(false); expect(k.gec(5016.7, A)).toBe(true); });
