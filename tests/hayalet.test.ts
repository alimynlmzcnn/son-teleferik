import { expect, test, vi } from 'vitest';
import type { HayaletKare } from '../src/contracts/ilerleme';
import type { KizakDurum } from '../src/contracts/types';
import { rng } from '../src/core/rng';
import { HayaletKayit, HayaletOynatici } from '../src/oyun/hayalet';
import { DT, ilkDurum, KizakSim } from '../src/sim/fizik';
import type { KabinModu } from '../src/sim/kabin';
import { baslangic, bitisS } from '../src/sim/kosu';
import { Surucu, type Seviye } from '../src/sim/surucu';
import { DunyaSorgu } from '../src/world/yerlesim';

vi.setConfig({ testTimeout: 180_000 }); // koşular gerçek simülasyonla üretilir; yüklü makinede yavaş
const bos = (): HayaletKare => ({ s: 0, x: 0, y: 0, z: 0, burun: 0, egim: 0, yalpa: 0, yatma: 0, kapanma: 0, kayma: 0 });
const kopya = (d: KizakDurum) => ({ ...d });
/** Oyundaki akış: sabit adımda ekle, kazada saat işler, kontrol noktasına dönülür */
function kosKaydet(mod: KabinModu, sev: Seviye, kazaAni = Infinity) {
  const q = new DunyaSorgu(0), s0 = baslangic(mod), s1 = bitisS(mod), K = new HayaletKayit(), iz: KizakDurum[] = [];
  let sim = new KizakSim(ilkDurum(s0), q, s1), su = new Surucu(sev, 3, q.tKoy0), kn = s0, kaza = 0;
  while (sim.d.t < 900 && !sim.d.bitti) {
    sim.adim(su.girdi(sim.d));
    if (kaza === 0 && sim.d.t >= kazaAni) sim.d.kaza = 'carpma';
    K.ekle(sim.d); if (sim.d.basladi) iz.push(kopya(sim.d));
    if (sim.d.s > kn + 130) kn = Math.floor((sim.d.s - s0) / 130) * 130 + s0;
    if (sim.d.kaza) { kaza++; const y = ilkDurum(kn, 9, sim.d.t + 2.5); sim = new KizakSim(y, q, s1); su = new Surucu(sev, 3 + kaza, q.tKoy0); }
  }
  return { kod: K.kodla(), iz, kaza, sure: sim.d.t };
}
function hata(k: ReturnType<typeof kosKaydet>) {
  const H = new HayaletOynatici(k.kod), o = bos(); let konum = 0, zaman = 0, s = 0, enS = -Infinity;
  expect(H.gecerli).toBe(true);
  for (const d of k.iz) {
    if (d.t > H.sure) continue;
    expect(H.kare(d.t, o)).toBe(true);
    konum = Math.max(konum, Math.hypot(o.x - d.x, o.y - d.y, o.z - d.z)); s = Math.max(s, Math.abs(o.s - d.s));
    if (d.s > enS) { enS = d.s; if (d.hiz > 5) zaman = Math.max(zaman, Math.abs(H.zaman(d.s)! - d.t)); }
  }
  return { konum, zaman, s };
}

for (const [mod, sinir] of [['zirve', 2000], ['orman', 2000], ['koy', 2000], ['sehir', 2000], ['tam', 6000]] as const) {
  test(`${mod}: kayıt sığar ve doğru oynar`, () => {
    for (const sev of ['usta', 'acemi'] as const) {
      const k = kosKaydet(mod, sev), h = hata(k);
      expect(k.kod).toMatch(/^[A-Za-z0-9_-]+$/);
      expect(k.kod.length).toBeLessThanOrEqual(sinir);
      expect(h.konum).toBeLessThanOrEqual(0.2);
      expect(h.zaman).toBeLessThanOrEqual(0.02);
      expect(Math.abs(new HayaletOynatici(k.kod).sure - k.sure)).toBeLessThanOrEqual(0.02);
    }
  });
}

test('uçuşta yükseklik kayıttan gelir', () => {
  const k = kosKaydet('zirve', 'usta'), H = new HayaletOynatici(k.kod), o = bos(), hava = k.iz.filter((d) => d.havada && d.havaSuresi > 0.3);
  expect(hava.length).toBeGreaterThan(10);
  for (const d of hava) { H.kare(d.t, o); expect(Math.abs(o.y - d.y)).toBeLessThanOrEqual(0.2); }
});

test('kaza beklerken hayalet yerinde durur, sonra kontrol noktasına sıçrar', () => {
  const k = kosKaydet('orman', 'orta', 30), H = new HayaletOynatici(k.kod), o = bos();
  expect(k.kaza).toBe(1);
  const i = k.iz.findIndex((d) => d.kaza), once = k.iz[i], sonra = k.iz[i + 1];
  for (const t of [once.t + 0.05, once.t + 1.2, sonra.t - 0.05]) { H.kare(t, o); expect(Math.hypot(o.x - once.x, o.z - once.z)).toBeLessThanOrEqual(0.2); }
  H.kare(sonra.t + 0.02, o); expect(Math.abs(o.s - sonra.s)).toBeLessThan(1);
  expect(H.zaman(once.s - 1)!).toBeLessThan(once.t); // sıçramadan önceki ilk varış
  expect(hata(k).konum).toBeLessThanOrEqual(0.2);
});

test('saat başa dönerse kayıt baştan başlar', () => {
  const K = new HayaletKayit(), q = new DunyaSorgu(0), su = new Surucu('usta', 1);
  const sur = (sn: number) => { const sim = new KizakSim(ilkDurum(0), q, 1100); while (sim.d.t < sn) { sim.adim(su.girdi(sim.d)); K.ekle(sim.d); } };
  sur(8); sur(4);
  expect(new HayaletOynatici(K.kodla()).sure).toBeCloseTo(4, 1);
});

test('tur atarken burun tersine dönmez, inişte sıçramaz', () => {
  const K = new HayaletKayit(), d = ilkDurum(100, 10, 1);
  let donus = 0;
  for (let i = 0; i < 240; i++) { d.t += DT; donus = i < 66 ? donus + ((2 * Math.PI) / 0.55) * DT : 0; d.donus = donus; K.ekle(d); }
  const H = new HayaletOynatici(K.kodla()), o = bos(); let onceki: number | null = null;
  for (let t = 1.02; t < H.sure; t += DT) { H.kare(t, o); if (onceki !== null) expect(Math.abs(o.burun - onceki)).toBeLessThan(0.3); onceki = o.burun; }
});

test('çok uzun ve dolambaçlı koşu da 6000 karakteri aşmaz', () => {
  const K = new HayaletKayit(), d = ilkDurum(0, 4, 1), r = rng(5);
  for (let i = 0; i < 120 * 880; i++) {
    d.t += DT; d.s = (i / (120 * 880)) * 3700;
    if (i % 60 === 0) { d.yatma = r() * 2 - 1; d.kapanma = r(); }
    const p = ilkDurum(d.s); d.x = p.x + Math.sin(d.t * 2) * 2; d.z = p.z; d.y = p.y; K.ekle(d);
  }
  const kod = K.kodla();
  expect(kod.length).toBeLessThanOrEqual(6000);
  expect(new HayaletOynatici(kod).gecerli).toBe(true);
});

test('boş kayıt ve eski biçim geçersiz', () => {
  for (const kod of [new HayaletKayit().kodla(), '', 'x', btoa(JSON.stringify([[1, 2, 3]])), 'A'.repeat(10_000_000), undefined as unknown as string, 5 as unknown as string]) {
    const H = new HayaletOynatici(kod);
    expect(H.gecerli).toBe(false); expect(H.kare(1, bos())).toBe(false); expect(H.zaman(10)).toBeNull();
  }
});

test('2000 bozuk girdi: hata yok, donma yok, sonuç sonlu', () => {
  const saglam = kosKaydet('orman', 'usta').kod, r = rng(99), H64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
  const harf = () => (r() < 0.02 ? '!+/=ğ '[Math.floor(r() * 6)] : H64[Math.floor(r() * 64)]);
  const basla = performance.now(), o = bos();
  for (let i = 0; i < 2000; i++) {
    let kod: string;
    if (i % 4 === 0) kod = Array.from({ length: Math.floor(r() * 400) }, harf).join('');
    else if (i % 4 === 1) kod = saglam.slice(0, Math.floor(r() * saglam.length));
    else if (i % 4 === 2) { const l = [...saglam]; for (let n = 1 + Math.floor(r() * 4); n > 0; n--) l[Math.floor(r() * l.length)] = harf(); kod = l.join(''); }
    else kod = saglam.slice(0, 8) + Array.from({ length: 5990 }, harf).join('');
    const H = new HayaletOynatici(kod);
    for (const t of [-1, 0, H.sure / 2, H.sure, NaN]) if (H.kare(t, o) && Number.isFinite(t)) for (const v of Object.values(o)) expect(Number.isFinite(v)).toBe(true);
    const z = H.zaman(r() * 4000); if (z !== null) expect(Number.isFinite(z)).toBe(true);
  }
  expect(performance.now() - basla).toBeLessThan(120_000); // donma yok
});
