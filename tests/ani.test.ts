import { beforeEach, expect, test } from 'vitest';
import { ANILAR, ANI_YARICAP, AniSim, idealU } from '../src/sim/ani';
import { engelUzakligi, PAY } from '../src/sim/jeton';
import { ilkDurum, KizakSim } from '../src/sim/fizik';
import { BOLUMLER, yandan, yolda } from '../src/track/parkur';
import { kayitYaz } from '../src/ui/kayit';
import { DunyaSorgu, dunyaKur } from '../src/world/yerlesim';
import type { Olay } from '../src/contracts/types';

beforeEach(() => kayitYaz('ani', []));
const dibinde = (i: number) => { const a = ANILAR[i]; return { ...ilkDurum(a.s, 10, 1), x: a.x, z: a.z, y: a.y - 0.6 }; };

test('12 zarf, bölüm başına 3, parkur ve yıl sırasıyla', () => {
  expect(ANILAR).toHaveLength(12);
  for (const b of BOLUMLER) expect(ANILAR.filter((a) => a.s >= b.s0 && a.s < b.s1)).toHaveLength(3);
  ANILAR.forEach((a, i) => { expect(a.id).toBe(i); if (i) { expect(a.s).toBeGreaterThan(ANILAR[i - 1].s); expect(+a.yil).toBeGreaterThanOrEqual(+ANILAR[i - 1].yil); } });
  expect([ANILAR[0].yil, ANILAR[11].yil]).toEqual(['1974', '1999']);
});
test('metinler 25-45 sözcük; Ece ve Kemal son zarfta buluşur', () => {
  for (const a of ANILAR) {
    const n = a.metin.split(/\s+/).length;
    expect(n, a.baslik).toBeGreaterThanOrEqual(25); expect(n, a.baslik).toBeLessThanOrEqual(45);
    expect(a.metin + a.baslik + a.ipucu).not.toMatch(/—|–/);
  }
  expect(ANILAR[11].metin).toMatch(/Ece/); expect(ANILAR[11].metin).toMatch(/Kemal/); expect(ANILAR[11].metin).toMatch(/kabin/);
});
test('engelin içinde değil, ideal çizginin dışında', () => {
  for (const a of ANILAR) {
    expect(Math.min(...dunyaKur().engeller.map((e) => engelUzakligi(e, a.x, a.z))), a.baslik).toBeGreaterThanOrEqual(PAY);
    expect(Math.abs(a.u), a.baslik).toBeLessThanOrEqual(yolda(a.s).en / 2);
    expect(Math.abs(a.u - idealU(a.s)), a.baslik).toBeGreaterThan(ANI_YARICAP);
  }
});
test('her zarf sürerek, kazasız alınabilir', () => {
  const q = new DunyaSorgu(0), hizlar: number[] = [];
  for (const a of ANILAR) {
    const sim = new KizakSim(ilkDurum(a.s - 45, 13, 1), q), ani = new AniSim();
    while (sim.d.s < a.s + 4 && !sim.d.kaza && sim.d.t < 30) {
      const d = sim.d, ileri = d.s + 8, h = yandan(ileri, a.u * Math.min(1, Math.max(0, (d.s - a.s + 40) / 25)));
      let f = Math.atan2(h.x - d.x, -(h.z - d.z)) - d.hareketYonu; f = Math.atan2(Math.sin(f), Math.cos(f));
      let k = 0.001; for (let m = 0; m < 24; m += 3) k = Math.max(k, Math.abs(yolda(d.s + m).egrilik));
      const v = Math.min(17, Math.sqrt(5 / k));
      sim.adim({ yon: Math.max(-1, Math.min(1, f * 4)), kapan: false, kay: false, fren: d.hiz > v });
      const once = ani.yeni.length; ani.kontrol(sim.d, []); if (ani.yeni.length > once) hizlar[a.id] = +sim.d.hiz.toFixed(1);
    }
    expect(sim.d.kaza, a.baslik).toBeNull();
    expect(ani.bulunan.has(a.id), a.baslik).toBe(true);
  }
  console.log('alış hızları m/s', hizlar.join(' '), 'u', ANILAR.map((a) => a.u.toFixed(1)).join(' '));
});
test('bir kez toplanır, olay çıkar, albüm kalıcı, sifirla yalnız yeniyi boşaltır', () => {
  const s = new AniSim(), ol: Olay[] = [];
  s.kontrol(dibinde(3), ol); s.kontrol(dibinde(3), ol);
  expect(ol.map((o) => [o.tur, o.no])).toEqual([['ani', 3]]); expect(s.yeni).toEqual([3]);
  s.sifirla(); expect(s.yeni).toEqual([]); expect(s.bulunan.has(3)).toBe(true);
  expect([...new AniSim().bulunan]).toEqual([3]);
});
test('bozuk kayıt yok sayılır; uzaktan toplanmaz', () => {
  kayitYaz('ani', [1, 99, -2, 'x', 2.5, null]);
  expect([...new AniSim().bulunan]).toEqual([1]);
  kayitYaz('ani', { a: 1 });
  const s = new AniSim(), a = ANILAR[0], q = yandan(a.s, a.u - Math.sign(a.u) * (ANI_YARICAP + 0.3));
  s.kontrol({ ...dibinde(0), x: q.x, z: q.z }, []);
  expect(s.bulunan.size).toBe(0);
});
