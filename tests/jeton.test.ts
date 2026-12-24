import { expect, test } from 'vitest';
import { engelUzakligi, JetonSim, jetonlar, MIKNATIS, PAY, RISK, rampaYayi } from '../src/sim/jeton';
import { ilkDurum, KizakSim } from '../src/sim/fizik';
import { Surucu, type Seviye } from '../src/sim/surucu';
import { BOLUMLER, yandan, yolda } from '../src/track/parkur';
import { yukseklik } from '../src/track/arazi';
import { DunyaSorgu, dunyaKur, TRAKTOR } from '../src/world/yerlesim';
import type { Olay } from '../src/contracts/types';

const L = jetonlar();
const bolumde = (i: number) => L.filter((j) => j.s >= BOLUMLER[i].s0 && j.s < BOLUMLER[i].s1);
const enYakin = (x: number, z: number) => Math.min(...dunyaKur().engeller.map((e) => engelUzakligi(e, x, z)));
/** Kızağı jetonun dibine, verilen yana kaydırarak koyar */
const durum = (no: number, yan = 0, ek: object = {}) => {
  const j = L[no], q = yandan(j.s, j.u + yan);
  return { ...ilkDurum(j.s, 10, 1), x: q.x, z: q.z, y: j.y - 0.6, ...ek };
};

test('bölüm başına 50-70 jeton, tek altın, birkaç gümüş', () => {
  for (let i = 0; i < 4; i++) {
    const l = bolumde(i);
    expect(l.length).toBeGreaterThanOrEqual(50); expect(l.length).toBeLessThanOrEqual(70);
    expect(l.filter((j) => j.deger === 25)).toHaveLength(1);
    expect(l.filter((j) => j.deger === 5).length).toBeGreaterThanOrEqual(3);
  }
});
test('sıralı, numaralar liste sırası', () => {
  L.forEach((j, i) => { expect(j.no).toBe(i); if (i) expect(j.s).toBeGreaterThanOrEqual(L[i - 1].s); });
});
test('hiçbiri engelin içinde, yol dışında ya da havada değil', () => {
  for (const j of L) {
    expect(Math.abs(j.u)).toBeLessThanOrEqual(yolda(j.s).en / 2 + 0.55);
    expect(enYakin(j.x, j.z), `s=${j.s.toFixed(0)} u=${j.u.toFixed(1)}`).toBeGreaterThanOrEqual(j.deger === 5 ? RISK[0] : PAY);
    expect(j.y - yukseklik(j.x, j.z)).toBeGreaterThan(0.3);
  }
});
test('gümüş engelin 1,2-1,6 m yanında', () => {
  for (const j of L) if (j.deger === 5) expect(enYakin(j.x, j.z)).toBeLessThanOrEqual(RISK[1]);
});
test('traktör şeridinde jeton yok', () => {
  for (const j of L) if (j.s > TRAKTOR.s0 && j.s < TRAKTOR.sSon && j.deger === 1) expect(j.u).toBeLessThan(0);
});
test('bakırlar diziler hâlinde, araları boş', () => {
  const b = L.filter((j) => j.deger === 1), diziler: number[] = [1];
  for (let i = 1; i < b.length; i++) if (b[i].s - b[i - 1].s < 12) diziler[diziler.length - 1]++; else diziler.push(1);
  expect(diziler.length).toBeGreaterThanOrEqual(28);
  expect(Math.max(...diziler)).toBeLessThanOrEqual(9);
  expect(diziler.filter((n) => n >= 4).length / diziler.length).toBeGreaterThan(0.9);
});
test('rampa yayı dudaktan yükselip iner', () => {
  // %14 aşağı eğimli yolda 7 m yaklaşmalı, 1 m dudaklı rampa
  const yer = (s: number) => -0.14 * s + (s > 93 && s <= 100 ? ((s - 93) / 7) ** 2 : 0);
  const y = rampaYayi({ s: 100, u: 1, boy: 7, en: 3, yuk: 1 }, yer);
  expect(y.length).toBeGreaterThanOrEqual(4);
  expect(Math.max(...y.map((n) => n.y - yer(n.s)))).toBeGreaterThan(1.2);
  for (const n of y) { expect(n.u).toBe(1); expect(n.s).toBeGreaterThan(100); expect(n.s).toBeLessThan(130); }
});
test('rampasız düz yamaçta yay yok', () => {
  expect(rampaYayi({ s: 100, u: 0, boy: 7, en: 3, yuk: 1 }, (s) => -0.14 * s)).toHaveLength(0);
});
test('bir kez alınır, çarpan uygulanır, sıfırlanınca geri gelir', () => {
  const sim = new JetonSim(2), ol: Olay[] = [], no = L.findIndex((j) => j.deger === 5);
  sim.kontrol(durum(no), ol); sim.kontrol(durum(no), ol);
  expect(ol.filter((o) => o.no === no)).toHaveLength(1);
  expect(ol.find((o) => o.no === no)!.deger).toBe(10);
  sim.sifirla(); expect(sim.toplam).toBe(0); expect(sim.alinan[no]).toBe(0);
});
test('çekim turbo sırasında büyür', () => {
  const no = L.findIndex((j) => j.deger === 25), yan = -Math.sign(L[no].u) * (MIKNATIS + 0.7);
  const duz = new JetonSim(), turbo = new JetonSim();
  duz.kontrol(durum(no, yan), []); turbo.kontrol(durum(no, yan, { turbo: 1, turboGuc: 3 }), []);
  expect(duz.alinan[no]).toBe(0); expect(turbo.alinan[no]).toBe(1);
});

/** Tam bölüm koşusu; kazada son kontrol noktasından sürer */
function topla(i: number, sev: Seviye, tohum: number) {
  const b = BOLUMLER[i], q = new DunyaSorgu(0), j = new JetonSim(), ol: Olay[] = [];
  let sim = new KizakSim(ilkDurum(b.s0), q, b.s1), su = new Surucu(sev, tohum), kn = b.s0, kaza = 0;
  while (!sim.d.bitti && sim.d.t < 400 && kaza < 40) {
    sim.adim(su.girdi(sim.d)); j.kontrol(sim.d, ol); ol.length = 0;
    if (sim.d.s > kn + 130) kn = Math.floor((sim.d.s - b.s0) / 130) * 130 + b.s0;
    if (sim.d.kaza) { sim = new KizakSim(ilkDurum(kn, 7, sim.d.t + 3), q, b.s1); su = new Surucu(sev, tohum + ++kaza * 7); }
  }
  const l = bolumde(i);
  return l.filter((x) => j.alinan[x.no]).length / l.length;
}
test('usta %45-70, orta %30-50 toplar', () => {
  const oran = (sev: Seviye) => BOLUMLER.map((_, i) => (topla(i, sev, 3) + topla(i, sev, 11)) / 2);
  const u = oran('usta'), o = oran('orta'), a = oran('acemi');
  const ort = (l: number[]) => l.reduce((x, y) => x + y) / l.length;
  console.log(JSON.stringify({ n: BOLUMLER.map((_, i) => bolumde(i).length), gumus: BOLUMLER.map((_, i) => bolumde(i).filter((j) => j.deger === 5).length), usta: u.map((v) => +v.toFixed(2)), orta: o.map((v) => +v.toFixed(2)), acemi: a.map((v) => +v.toFixed(2)) }));
  expect(ort(u)).toBeGreaterThan(0.45); expect(ort(u)).toBeLessThan(0.7);
  expect(ort(o)).toBeGreaterThan(0.3); expect(ort(o)).toBeLessThan(0.5);
});
