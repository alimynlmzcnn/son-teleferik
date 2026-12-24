// Fiyatların bekçisi: jeton, görev ve madalya modüllerinden biri değişip tempo kayarsa burada görünür.
import { expect, test, vi } from 'vitest';
import type { KosuOzeti, Madalya, YarisModu } from '../src/contracts/ilerleme';
import { DT, ilkDurum, KizakSim } from '../src/sim/fizik';
import { JetonSim } from '../src/sim/jeton';
import { baslangic, bitisS } from '../src/sim/kosu';
import { Surucu, type Seviye } from '../src/sim/surucu';
import { Atolye, ESYALAR } from '../src/oyun/atolye';
import { GorevDefteri } from '../src/oyun/gorev';
import { madalyaBul } from '../src/oyun/madalya';
import { OzetToplayici } from '../src/oyun/ozet';
import { Puan } from '../src/oyun/puan';
import { DunyaSorgu } from '../src/world/yerlesim';

const dunya = new DunyaSorgu(0), onbellek = new Map<string, KosuOzeti>();
/** Bot koşusu; oyun.ts'teki gibi adım adım özet tutar. Aynı bölüm ve seviye bir kez sürülür. */
function sur(m: YarisModu, sv: Seviye): KosuOzeti {
  const var_ = onbellek.get(m + sv);
  if (var_) return var_;
  let sim = new KizakSim(ilkDurum(baslangic(m)), dunya, bitisS(m)), su = new Surucu(sv, 3), kn = baslangic(m), kaza = 0, adim = 0;
  const j = new JetonSim(), o = new OzetToplayici(), p = new Puan();
  o.sifirla(m, false); p.sifirla(sim.d.s);
  while (!sim.d.bitti && sim.d.t < 900 && kaza <= 40) {
    sim.olaylar.length = 0; sim.adim(su.girdi(sim.d)); j.kontrol(sim.d, sim.olaylar);
    p.guncelle(sim.d, sim.olaylar); o.guncelle(sim.d, sim.olaylar, p.kombo.halka);
    const d = sim.d;
    if (d.s > kn + 130) kn = d.s;
    if (d.kaza) { kaza++; sim = new KizakSim(ilkDurum(kn, 7, d.t + 3), dunya, bitisS(m)); su = new Surucu(sv, 3 + kaza * 7); p.konum(kn); }
    adim++;
  }
  expect(sim.d.bitti, `${m} ${sv} ${(adim * DT).toFixed(0)} sn`).toBe(true);
  const r = { ...o.bitir({ bitti: true, kazandi: sv !== 'acemi', sure: sim.d.t, fark: 0, puan: Math.round(p.bitir()) }) };
  onbellek.set(m + sv, r);
  return r;
}

const SIRA: YarisModu[] = ['zirve', 'orman', 'zirve', 'koy', 'orman', 'sehir', 'koy', 'tam'];
/** Yeni oyuncu: ilk 3 koşu acemi, 30. koşuya dek orta, sonrası usta. Gücü yeten en ucuz eşyayı alır. Günlük ödül sayılmaz (taban kazanç). */
function kariyer() {
  vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => {} });
  const defter = new GorevDefteri(), cuzdan = new Atolye(), enIyi = new Map<YarisModu, number>(), satilik = ESYALAR.filter((x) => x.fiyat).sort((a, b) => a.fiyat - b.fiyat);
  let ilk = 0, kazanc = 0, kosu = 0;
  while (satilik.some((x) => !cuzdan.sahip(x.tur, x.id)) && kosu < 400) {
    const m = SIRA[kosu % SIRA.length], o = sur(m, kosu < 3 ? 'acemi' : kosu < 30 ? 'orta' : 'usta');
    kosu++;
    const once = enIyi.get(m), mo: Madalya = once ? madalyaBul(m, once) : 0, yeni = Math.min(o.sure, once ?? Infinity), ms = madalyaBul(m, yeni);
    enIyi.set(m, yeni);
    const n = o.jeton + defter.isle(o).jeton + (ms > mo ? 25 * ms : 0); // oyun.ts odulHesapla ile aynı toplam
    kazanc += n; cuzdan.kazan(n);
    for (const x of satilik) if (cuzdan.al(x, defter.seviye().no) && !ilk) ilk = kosu;
  }
  return { ilk, kosu, ortalama: kazanc / kosu };
}

test('ilk satın alma 2.-3. koşuda, hepsi yaklaşık 100 koşuda', () => {
  const r = kariyer(), toplam = ESYALAR.reduce((a, x) => a + x.fiyat, 0);
  console.log(`ekonomi: toplam ${toplam}, koşu başı ${r.ortalama.toFixed(0)}, ilk alış ${r.ilk}. koşu, hepsi ${r.kosu} koşu`);
  expect(r.ilk).toBeGreaterThanOrEqual(2);
  expect(r.ilk).toBeLessThanOrEqual(3);
  expect(r.kosu).toBeGreaterThanOrEqual(80);
  expect(r.kosu).toBeLessThanOrEqual(120);
}, 120000);
