import { expect, test } from 'vitest';
import { izdusum, yandan, yolda, BOLUMLER } from '../src/track/parkur';
import { RAMPALAR, rampaYuksekligi } from '../src/track/rampa';
import { dunyaKur, DunyaSorgu } from '../src/world/yerlesim';
import { ilkDurum, KizakSim } from '../src/sim/fizik';
import { Surucu, type Seviye } from '../src/sim/surucu';

test('bölüm başına 1-2 rampa, yolun yarısından dar, dudak 0,7-1,3 m', () => {
  expect(RAMPALAR.length).toBeGreaterThanOrEqual(6);
  expect(RAMPALAR.length).toBeLessThanOrEqual(7);
  for (const b of BOLUMLER) {
    const n = RAMPALAR.filter((r) => r.s >= b.s0 && r.s < b.s1).length;
    expect(n).toBeGreaterThanOrEqual(1); expect(n).toBeLessThanOrEqual(2);
  }
  RAMPALAR.forEach((r, i) => {
    const yari = yolda(r.s).en / 2;
    expect(r.en).toBeLessThan(yari);
    expect(Math.abs(r.u) + r.en / 2).toBeLessThan(yari);
    expect(r.yuk).toBeGreaterThanOrEqual(0.7); expect(r.yuk).toBeLessThanOrEqual(1.3);
    expect(rampaYuksekligi(r.s, r.u)).toBeCloseTo(r.yuk);
    if (i) expect(r.s).toBeGreaterThan(RAMPALAR[i - 1].s);
  });
});

test('kenarlar ızgarada yumuşak', () => {
  for (const r of RAMPALAR) for (let s = r.s - r.boy - 2; s < r.s + 24; s += 0.5) for (let u = r.u - r.en; u < r.u + r.en; u += 0.5) {
    expect(Math.abs(rampaYuksekligi(s, u + 0.5) - rampaYuksekligi(s, u))).toBeLessThan(0.75);
    expect(Math.abs(rampaYuksekligi(s + 0.5, u) - rampaYuksekligi(s, u))).toBeLessThan(0.55);
  }
});

test('önü, üstü ve inişi engelsiz', () => {
  const E = dunyaKur().engeller;
  for (const r of RAMPALAR) for (let s = r.s - r.boy - 8; s <= r.s + 30; s += 0.5) for (const k of [-1, 0, 1]) {
    const p = yandan(s, r.u + (k * r.en) / 2);
    for (const e of E) {
      if (e.sekil === 'cizgi') continue;
      const yari = e.sekil === 'daire' ? e.r : Math.min(e.en, e.derinlik) / 2;
      expect(Math.hypot(e.x - p.x, e.z - p.z), `${r.s}: ${e.tur} ${izdusum(e.x, e.z).s.toFixed(0)}`).toBeGreaterThan(yari + 0.36);
    }
  }
});

/** Her rampanın 45 m gerisinden botu sürer; dudaktan sonraki en uzun uçuşu ve kazayı döndürür */
function atla(r: (typeof RAMPALAR)[number], sev: Seviye, hiz: number) {
  const dunya = new DunyaSorgu(), bas = r.s - 45, d0 = ilkDurum(bas, hiz, 1);
  const sim = new KizakSim(d0, dunya), bot = new Surucu(sev, 1, dunya.tKoy0);
  let hava = 0, girisHizi = 0, ustunde = false;
  while (sim.d.s < r.s + 45 && !sim.d.kaza && sim.d.t < 30) {
    sim.adim(bot.girdi(sim.d));
    const d = sim.d;
    if (!girisHizi && d.s >= r.s) { girisHizi = d.hiz; ustunde = Math.abs(d.u - r.u) < r.en / 2; }
    if (d.havada && d.s > r.s - 1 && d.s < r.s + 30) hava = Math.max(hava, d.havaSuresi);
  }
  return { kaza: sim.d.kaza, hava, girisHizi, ustunde };
}

test('usta, baştan sona sürerken her rampada 0,6-1,1 sn havada kalır', () => {
  const dunya = new DunyaSorgu(), sim = new KizakSim(ilkDurum(0), dunya), bot = new Surucu('usta', 1, 0);
  const hava = RAMPALAR.map(() => 0), hiz = RAMPALAR.map(() => 0);
  while (sim.d.s < RAMPALAR[RAMPALAR.length - 1].s + 40 && !sim.d.kaza && sim.d.t < 600) {
    sim.adim(bot.girdi(sim.d));
    const d = sim.d;
    RAMPALAR.forEach((r, i) => {
      if (!hiz[i] && d.s >= r.s) hiz[i] = d.hiz;
      if (d.havada && d.s > r.s - 1 && d.s < r.s + 30) hava[i] = Math.max(hava[i], d.havaSuresi);
    });
  }
  console.log('usta', RAMPALAR.map((r, i) => `${r.s}: ${hiz[i].toFixed(1)} m/s ${hava[i].toFixed(2)} sn`).join(', '), sim.d.kaza);
  expect(sim.d.kaza).toBeNull();
  hava.forEach((h, i) => { expect(h, String(RAMPALAR[i].s)).toBeGreaterThanOrEqual(0.6); expect(h, String(RAMPALAR[i].s)).toBeLessThanOrEqual(1.1); });
});

test('acemi ve orta rampada düşmez', () => {
  for (const r of RAMPALAR) for (const sev of ['acemi', 'orta'] as const) for (const hiz of [8, 13, 19]) {
    const a = atla(r, sev, hiz);
    if (hiz === 13) console.log(sev, r.s, a.girisHizi.toFixed(1), a.hava.toFixed(2), a.ustunde);
    expect(a.kaza, `${sev} ${r.s} ${hiz}`).toBeNull();
  }
});
