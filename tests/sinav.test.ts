import { beforeEach, expect, test } from 'vitest';
import type { Sinav } from '../src/contracts/ek';
import type { KosuOzeti } from '../src/contracts/ilerleme';
import { Puan } from '../src/oyun/puan';
import { OzetToplayici } from '../src/oyun/ozet';
import { sinavBul, sinavIlerleme, sinavIsle, sinavlar } from '../src/oyun/sinav';
import { DT, ilkDurum, KizakSim } from '../src/sim/fizik';
import { JetonSim } from '../src/sim/jeton';
import { Kabin } from '../src/sim/kabin';
import { KardanAdamSim } from '../src/sim/kardanadam';
import { baslangic, bitisS } from '../src/sim/kosu';
import { Surucu, type Seviye } from '../src/sim/surucu';
import { DunyaSorgu } from '../src/world/yerlesim';
import { kayitYaz } from '../src/ui/kayit';

// kayit.ts değerleri bellekte de tutar; her test boş kayıtla başlar
beforeEach(() => kayitYaz('sinav', null));

const q = new DunyaSorgu(0);
/** Sınavın kuralıyla oyunun akışındaki gibi bir bot koşusu; kazada durur */
function bot(s: Sinav, sev: Seviye, tohum: number): KosuOzeti {
  const s0 = baslangic(s.mod), sim = new KizakSim(ilkDurum(s0), q, bitisS(s.mod), s.kural), su = new Surucu(sev, tohum, q.tKoy0);
  const p = new Puan(), j = new JetonSim(s.kural.jeton), a = new KardanAdamSim(), oz = new OzetToplayici();
  p.sifirla(s0); oz.sifirla(s.mod, false);
  while (sim.d.t < 600 && !sim.d.bitti && !sim.d.kaza) {
    sim.olaylar.length = 0;
    for (let i = 0; i < Math.round(1 / 60 / DT) && !sim.d.kaza && !sim.d.bitti; i++) { sim.adim(su.girdi(sim.d)); j.kontrol(sim.d, sim.olaylar); a.kontrol(sim.d, sim.olaylar); }
    p.guncelle(sim.d, sim.olaylar); oz.guncelle(sim.d, sim.olaylar, p.kombo.halka);
  }
  const fark = new Kabin(s.mod).sure - sim.d.t;
  return oz.bitir({ bitti: sim.d.bitti, kazandi: fark > 0, sure: sim.d.t, fark, puan: p.bitir() });
}
const ozet = (ek: Partial<KosuOzeti> = {}): KosuOzeti => ({ mod: 'koy', gunluk: false, bitti: true, kazandi: true, sure: 60, fark: 1, puan: 0, kaza: 0, jeton: 45, yakin: 0, enKombo: 0, kayma: 0, enKayma: 0, turbo: [0, 0, 0], hava: 0, enHava: 0, numara: 0, kardanadam: 0, enHiz: 0, kapan: 0, ...ek });

test('12 sınav, kimlikler ayrı, ödül 60-300, başta yalnız ilki açık', () => {
  const l = sinavlar(1);
  expect(l).toHaveLength(12);
  expect(new Set(l.map((s) => s.id)).size).toBe(12);
  for (const s of l) { expect(s.odul).toBeGreaterThanOrEqual(60); expect(s.odul).toBeLessThanOrEqual(300); }
  expect(l.map((s) => s.acik)).toEqual([true, ...Array(11).fill(false)]);
});

test('her sınav en az bir bot sürüşüyle sırayla geçilebilir', () => {
  for (const { id } of sinavlar(99)) {
    const s = sinavBul(id)!;
    expect(s.acik, id).toBe(true);
    const gecti = (['usta', 'orta'] as const).some((sev) => [1, 2, 3].some((t) => sinavIsle(id, bot(s, sev, t))));
    expect(gecti, `${id} hiçbir botla geçilemedi`).toBe(true);
  }
  expect(sinavlar(99).every((s) => s.gecildi)).toBe(true);
}, 120000);

test('ödül bir kez, sıradaki seviye yeterse açılır', () => {
  expect(sinavIsle('hasat', ozet())).toBe(true);
  expect(sinavIsle('hasat', ozet())).toBe(false);
  expect(sinavBul('ruzgar')!.acik).toBe(true);
  expect(sinavlar(1)[2].acik).toBe(false);
});

test('eksik amaç, yarım koşu, yanlış bölüm, günün inişi ve kapalı sınav sayılmaz', () => {
  for (const o of [ozet({ jeton: 44 }), ozet({ bitti: false }), ozet({ mod: 'orman' }), ozet({ gunluk: true })]) expect(sinavIsle('hasat', o)).toBe(false);
  expect(sinavIsle('ruzgar', ozet({ mod: 'zirve', kapan: 99 }))).toBe(false);
  expect(sinavIsle('yok', ozet())).toBe(false);
  expect(sinavBul('yok')).toBeUndefined();
});

test('bozuk kayıtla açılır', () => {
  for (const v of ['{', 5, { gecilen: 7 }, { gecilen: [1, null] }]) {
    kayitYaz('sinav', v);
    expect(sinavlar(1)[0]).toMatchObject({ acik: true, gecildi: false });
  }
});

test('canlı sayaç hedefi aşmaz ve dolmadan dolu görünmez', () => {
  expect(sinavIlerleme('hasat', ozet({ jeton: 12 }))).toBe('Jeton 12/45');
  expect(sinavIlerleme('hasat', ozet({ jeton: 80 }))).toBe('Jeton 45/45');
  expect(sinavIlerleme('ucurtma', ozet({ enHava: 0.69 }))).toBe('Havada 0,6/0,7 sn');
  expect(sinavIlerleme('camyol', ozet())).toBe('Kaza yok');
  expect(sinavIlerleme('camyol', ozet({ kaza: 2 }))).toContain('Kaza 2');
  expect(sinavIlerleme('yok', ozet())).toBe('');
});
