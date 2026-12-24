import { expect, test } from 'vitest';
import type { Engel, Girdi, Olay } from '../src/contracts/types';
import { AYAR, ilkDurum, KizakSim, type Dunya } from '../src/sim/fizik';
import { yukseklik } from '../src/track/arazi';
import { yandan } from '../src/track/parkur';

const DUZ: Girdi = { yon: 0, kapan: false, kay: false, fren: false }, S0 = 170, S1 = 190, R = 0.3;
/** Yolun ortasından bosluk metre açıkta duran tek ağaç; bosluk kızağın yanından ağacın kabuğuna */
function agac(bosluk: number, s = S1): Engel { const p = yandan(s, bosluk + AYAR.yarimEn + R), y = yukseklik(p.x, p.z); return { sekil: 'daire', x: p.x, z: p.z, r: R, alt: y - 1, ust: y + 7, tur: 'goknar' }; }
/** Düz yolda ağacın yanından geçer; her adımda kabuğa gerçek uzaklığı da ölçer */
function gec(e: Engel[], hiz = 15) {
  const dunya: Dunya = { engeller: () => e, hareketli: () => [] }, sim = new KizakSim(ilkDurum(S0, hiz, 1), dunya), olaylar: Olay[] = [], enYakin = e.map(() => 9), adim = e.map(() => 0);
  for (let n = 0; n < 480 && !sim.d.kaza && sim.d.s < S1 + 20; n++) {
    sim.olaylar.length = 0; sim.adim(DUZ); olaylar.push(...sim.olaylar);
    e.forEach((x, i) => { if (x.sekil !== 'daire') return; const m = Math.hypot(sim.d.x - x.x, sim.d.z - x.z) - x.r - AYAR.yarimEn; if (m < enYakin[i]) { enYakin[i] = m; adim[i] = sim.d.t; } });
  }
  return { sim, enYakin, adim, yakin: olaylar.filter((o) => o.tur === 'yakinGecis'), olaylar };
}

test('yakın geçiş bir kez, geçiş bitince ve en küçük uzaklıkla bildirilir', () => {
  for (const bosluk of [0.12, 0.4, 0.8]) {
    const e = agac(bosluk), { yakin, enYakin, adim } = gec([e]);
    expect(yakin).toHaveLength(1);
    expect(enYakin[0]).toBeLessThan(bosluk + 0.12); // ağaç gerçekten bu kadar yakından geçildi
    expect(yakin[0].deger).toBeCloseTo(enYakin[0], 5);
    expect(yakin[0].t).toBeGreaterThan(adim[0]); expect(yakin[0].t - adim[0]).toBeLessThan(0.1);
    expect(yakin[0].ad).toBe('goknar');
    if (e.sekil === 'daire') expect(Math.hypot(yakin[0].x - e.x, yakin[0].z - e.z)).toBeCloseTo(R, 2); // olayın yeri kabuğun en yakın noktası
  }
});
test('uzaklık ile değer birlikte küçülür; açıktan ve yavaş geçiş sayılmaz', () => {
  const d = [0.9, 0.6, 0.3, 0.1].map((b) => gec([agac(b)]).yakin[0].deger);
  for (let i = 1; i < d.length; i++) expect(d[i]).toBeLessThan(d[i - 1] - 0.1);
  expect(gec([agac(1.4)]).yakin).toHaveLength(0); expect(gec([agac(0.4)], 6).yakin).toHaveLength(0);
});
test('art arda iki engel ayrı ayrı sayılır', () => {
  const { yakin, enYakin } = gec([agac(0.3), agac(0.7, S1 + 1.5)]);
  expect(yakin.map((o) => o.deger)).toEqual([expect.closeTo(enYakin[0], 5), expect.closeTo(enYakin[1], 5)]);
});
test('kaza olan ya da değen geçiş yakın geçiş değildir', () => {
  const k = gec([agac(-AYAR.yarimEn - R)]); expect(k.sim.d.kaza).toBe('carpma'); expect(k.yakin).toHaveLength(0);
  const s = gec([agac(-0.03)]); expect(s.sim.d.kaza).toBeNull(); expect(s.olaylar.some((o) => o.tur === 'surtunme')).toBe(true); expect(s.yakin).toHaveLength(0);
});
