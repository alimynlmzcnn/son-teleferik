import { describe, expect, it } from 'vitest';
import { ayakYolu, basma, cevrim, Yuruyus, yolPayi } from '../src/karakter/yuruyus';
const A = () => ({ ileri: 0, yuk: 0, egim: 0, parmak: 0 });
describe('yürüyüş', () => {
  it('basan ayak yerde kaymaz', () => {
    for (const v of [0.4, 1, 1.4, 2, 3, 4.2]) {
      const b = basma(v), C = cevrim(v), n = 60; let ilk = 0;
      // itiş başlamadan önce (evrenin %60'ı): gövde ilerler, ayak o kadar geride kalır
      for (let i = 0; i <= n; i++) { const p = (b * 0.6 * i) / n, y = p * C + ayakYolu(p, v, A()).ileri; if (!i) ilk = y; expect(Math.abs(y - ilk)).toBeLessThan(1e-9); }
    }
  });
  it('ayak yolu süreklidir, yere batmaz', () => {
    for (const v of [0.2, 1, 1.4, 2.4, 3, 4.2]) { let o = ayakYolu(0, v, A()); for (let i = 1; i <= 2000; i++) { const q = ayakYolu(i / 2000, v, A()); for (const k of ['ileri', 'yuk', 'egim'] as const) expect(Math.abs(q[k] - o[k])).toBeLessThan(0.012); expect(q.yuk).toBeGreaterThanOrEqual(0); o = q; } }
  });
  it('kare hızından bağımsız aynı adımı atar, kesmede sıçramaz', () => {
    const git = (fps: number) => { const y = new Yuruyus(); for (let i = 0; i <= fps * 2; i++) y.olc(0, -1.4 * (i / fps), 0, 1 / fps, 1); return y; }, a = git(30), b = git(120);
    expect(Math.abs(a.faz - b.faz)).toBeLessThan(0.06); expect(a.hiz).toBeCloseTo(1.4, 2); expect(a.dz).toBeCloseTo(-1, 3);
    const f = a.faz; a.olc(50, 50, 0, 1 / 30, 1); expect(a.faz).toBe(f); expect(a.hiz).toBe(0);
  });
  it('yol payı 0..1, tekdüze, uçlarda durgun', () => { let o = 0; for (let i = 0; i <= 100; i++) { const w = yolPayi(i / 100); expect(w).toBeGreaterThanOrEqual(o - 1e-12); o = w; } expect(o).toBeCloseTo(1, 9); expect(yolPayi(0.02)).toBeLessThan(0.002); expect(1 - yolPayi(0.98)).toBeLessThan(0.002); });
});
