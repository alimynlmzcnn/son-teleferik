export type Rng = () => number;
/** mulberry32 */
export function rng(tohum: number): Rng {
  let a = tohum >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function karma(x: number, y: number, tohum = 0): number {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(tohum | 0, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
/** Düzgün değer gürültüsü, -1..1 */
export function gurultu(x: number, y: number, tohum = 0): number {
  const xi = Math.floor(x), yi = Math.floor(y);
  const fx = x - xi, fy = y - yi;
  const u = fx * fx * fx * (fx * (fx * 6 - 15) + 10), v = fy * fy * fy * (fy * (fy * 6 - 15) + 10);
  const a = karma(xi, yi, tohum), b = karma(xi + 1, yi, tohum), c = karma(xi, yi + 1, tohum), d = karma(xi + 1, yi + 1, tohum);
  return (a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v) * 2 - 1;
}
export function fbm(x: number, y: number, oktav: number, tohum = 0): number {
  let t = 0, g = 0.5, f = 1;
  for (let i = 0; i < oktav; i++) { t += g * gurultu(x * f, y * f, tohum + i * 17); f *= 2.03; g *= 0.5; }
  return t;
}
export const kis = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
export const kar01 = (a: number, b: number, v: number) => { const t = kis((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const ara = (a: number, b: number, t: number) => a + (b - a) * t;
