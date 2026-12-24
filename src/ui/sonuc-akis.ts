/** Sonuç sırasının tek saati. Zamanı kare damgasından alır; atlanınca kalan her şey bir kerede son hâline geçer. */
interface Iz { a: number; b: number; f(k: number): void }
interface An { t: number; sonra: number; f(atlandi: boolean): void }
const EN_UZUN = 80; // ms: takılan ya da uyuyan sekmede saat bekler, geciken sesler üst üste binmez

/** gorunur: ekran kapandıysa saat durur */
export function akisKur(gorunur: () => boolean) {
  let izler: Iz[] = [], anlar: An[] = [], istek = 0, g = 0, once = 0, suruyor = false, bitti: () => void = () => {};
  const dur = () => { suruyor = false; cancelAnimationFrame(istek); izler = []; anlar = []; };
  const bitir = (atlandi: boolean) => { const i = izler, n = anlar; dur(); for (const z of i) z.f(1); for (const x of n) x.f(atlandi); bitti(); };
  const kare = (t: number) => {
    if (!suruyor) return; if (!gorunur()) { dur(); return; }
    if (once) g += Math.min(EN_UZUN, t - once); once = t;
    izler = izler.filter((z) => { if (g < z.a) return true; const k = Math.min(1, (g - z.a) / (z.b - z.a)); z.f(k); return k < 1; });
    while (anlar.length && anlar[0].t <= g) anlar.shift()!.f(false);
    if (izler.length || anlar.length) istek = requestAnimationFrame(kare); else bitir(false);
  };
  return {
    get suruyor() { return suruyor; },
    /** a..a+sure arasında her karede k 0..1 */
    iz(a: number, sure: number, f: (k: number) => void) { izler.push({ a, b: a + sure, f }); },
    /** Tek an. sonra: başka bir hareketin değdiği an; sıra kısaltılsa da bu gecikme kısalmaz */
    an(t: number, f: (atlandi: boolean) => void, sonra = 0) { anlar.push({ t, sonra, f }); },
    /** Sıra enCok ms'yi aşarsa bütün aralıklar aynı oranda daralır. */
    basla(enCok: number, f: () => void) {
      const o = Math.min(1, ...izler.map((z) => enCok / z.b), ...anlar.map((x) => (enCok - x.sonra) / Math.max(1, x.t)));
      for (const z of izler) { z.a *= o; z.b *= o; } for (const x of anlar) x.t = x.t * o + x.sonra;
      anlar.sort((x, y) => x.t - y.t); bitti = f; suruyor = true; g = once = 0; istek = requestAnimationFrame(kare);
    },
    atla() { if (suruyor) bitir(true); },
    dur,
  };
}
export type Akis = ReturnType<typeof akisKur>;
