import { beforeEach, expect, test } from 'vitest';
import type { KosuOzeti, YarisModu } from '../src/contracts/ilerleme';
import type { KizakDurum, Olay } from '../src/contracts/types';
import { rng } from '../src/core/rng';
import { GorevDefteri, SABLONLAR, seviyeDurum } from '../src/oyun/gorev';
import { OzetToplayici, type Ozet } from '../src/oyun/ozet';
import { kayitYaz } from '../src/ui/kayit';

const MODLAR: YarisModu[] = ['zirve', 'orman', 'koy', 'sehir', 'tam'];
const turu = (id: string) => SABLONLAR.find((s) => s.id === id)!;
const bos = (mod: YarisModu): Ozet => ({ ...new OzetToplayici().o, mod, yakinTur: {} });

/** Her görevi bitirecek kadar iyi bir iniş; mod sınırlı görevler yalnız kendi bölümünde sayılır */
const efsane = (mod: KosuOzeti['mod']): Ozet => ({
  ...bos(mod), bitti: true, kazandi: true, puan: 1e5, jeton: 2000, yakin: 100, enKombo: 40, kayma: 200,
  turbo: [20, 20, 20], hava: 30, enHava: 2, numara: 20, kardanadam: 30, enHiz: 27, kapan: 200, traktorKapan: 1,
  yakinTur: { kaya: 9, cit: 9, araba: 9, tezgah: 9 },
});

/** Sayıları rastgele ama gerçekçi aralıkta olan koşu özeti */
function rastgele(r: () => number, mod: YarisModu): Ozet {
  const u = (n: number) => Math.floor(r() * n);
  const bitti = r() < 0.7;
  return {
    ...bos(mod), gunluk: false, bitti, kazandi: bitti && r() < 0.8, sure: r() * 300, fark: r() * 20 - 10,
    puan: u(60000), kaza: u(4), jeton: u(300), yakin: u(30), enKombo: u(25), kayma: r() * 40, enKayma: r() * 10,
    turbo: [u(10), u(6), u(4)], hava: r() * 15, enHava: r() * 2, numara: u(6), kardanadam: u(8), enHiz: 5 + r() * 27,
    kapan: r() * 120, traktorKapan: u(2), yakinTur: { kaya: u(4), cit: u(3), araba: u(3), tezgah: u(2), traktor: u(2) },
  };
}

/** Yuva sırası, tür tekilliği, sınırlar ve seviye uygunluğu her an tutmalı */
function denetle(d: GorevDefteri) {
  const a = d.aktif();
  expect(a.map((g) => turu(g.id).kapsam)).toEqual([0, 1, 2]);
  expect(new Set(a.map((g) => turu(g.id).tur)).size).toBe(3);
  for (const g of a) {
    expect(turu(g.id).seviye).toBeLessThanOrEqual(d.seviye().no);
    expect(g.ilerleme).toBeGreaterThanOrEqual(0);
    expect(g.ilerleme).toBeLessThanOrEqual(g.hedef);
    expect(Number.isFinite(g.ilerleme)).toBe(true);
  }
}

beforeEach(() => kayitYaz('gorev', null));

test('1000 rastgele koşu: defter bozulmaz, yuvalar ve sınırlar her adımda tutar', () => {
  const r = rng(68);
  const d = new GorevDefteri();
  let biten = 0;
  for (let i = 0; i < 1000; i++) {
    const s = d.isle(rastgele(r, MODLAR[i % MODLAR.length]));
    biten += s.biten.length;
    expect(Number.isFinite(s.xp)).toBe(true);
    expect(s.aktif).toHaveLength(3);
    denetle(d);
  }
  expect(biten).toBeGreaterThan(0);
});

test('tamamlanan görev yerine aynı kimlik gelmez; bölüm dışı mod sınırlı görev sayılmaz', () => {
  const d = new GorevDefteri();
  const once = d.aktif();
  const s = d.isle(efsane('zirve'));
  const yeni = d.aktif();
  for (const g of s.biten) expect(yeni.some((x) => x.id === g.id)).toBe(false);
  for (const g of s.biten) expect(turu(g.id).mod?.includes('zirve') ?? true).toBe(true);
  // Tamamlanmayan her görevin ilerlemesi hedefin altında kalır, tamamlananlar sıfırlanır
  expect(yeni.length).toBe(once.length);
  denetle(d);
});

test('mod sınırlı görev yalnız kendi bölümünde ilerler', () => {
  kayitYaz('gorev', { xp: 0, sayac: 0, aktif: [{ id: 't-jeton30' }, { id: 'b-bitir3' }, { id: 'o-kabin' }], degisim: '' });
  const zirve = new GorevDefteri();
  zirve.isle(efsane('zirve'));
  expect(zirve.aktif()[2]).toMatchObject({ id: 'o-kabin', ilerleme: 0 });

  kayitYaz('gorev', { xp: 0, sayac: 0, aktif: [{ id: 't-jeton30' }, { id: 'b-bitir3' }, { id: 'o-kabin' }], degisim: '' });
  const orman = new GorevDefteri();
  const s = orman.isle(efsane('orman'));
  expect(s.biten.map((g) => g.id)).toContain('o-kabin');
});

test('kayıt gidiş-dönüş: aynı görev durumu yeniden açılınca aynı kalır', () => {
  const r = rng(7);
  const d1 = new GorevDefteri();
  for (let i = 0; i < 25; i++) d1.isle(rastgele(r, MODLAR[i % MODLAR.length]));
  const d2 = new GorevDefteri();
  expect(d2.aktif()).toEqual(d1.aktif());
  expect(d2.seviye()).toEqual(d1.seviye());
});

test('bozuk kayıt güvenle yüklenir: yanlış kapsamlı, bilinmeyen, sayısı bozuk alanlar atılır', () => {
  kayitYaz('gorev', { xp: 'çok', sayac: -5.5, aktif: [{ id: 'yok' }, null, { id: 't-jeton30', ilerleme: 99 }], degisim: 7 });
  const d = new GorevDefteri();
  denetle(d);
  expect(d.seviye().no).toBe(1);
  expect(d.aktif()[2].id).not.toBe('yok');
});

test('aktif listesi dizi değilse ilk üç görev kullanılır', () => {
  kayitYaz('gorev', { xp: 0, sayac: 0, aktif: 'bozuk', degisim: '' });
  expect(new GorevDefteri().aktif().map((g) => g.id)).toEqual(['t-jeton30', 'b-bitir3', 'z-temiz']);
});

test('günde bir bedava değişim: ikinci değişim reddedilir, değişen görev türü geri gelmez', () => {
  const d = new GorevDefteri();
  const eski = d.aktif()[0];
  expect(d.degistir(0, '2026-01-01')).toBe(true);
  expect(d.degisebilir('2026-01-01')).toBe(false);
  expect(d.degistir(1, '2026-01-01')).toBe(false);
  const yeni = d.aktif()[0];
  expect(yeni.id).not.toBe(eski.id);
  expect(turu(yeni.id).tur).not.toBe(turu(eski.id).tur);
  expect(yeni.ilerleme).toBe(0);
  expect(d.degistir(0, '2026-01-02')).toBe(true);
  denetle(d);
});

test('geçersiz yuva numarası ve bilinmeyen gün güvenle reddedilir', () => {
  const d = new GorevDefteri();
  expect(d.degistir(-1, '2026-01-01')).toBe(false);
  expect(d.degistir(3, '2026-01-01')).toBe(false);
  expect(d.degistir(9, '2026-01-01')).toBe(false);
  denetle(d);
});

test('seviye eşikleri sınırda doğru, aşırı ve bozuk xp sonlu kalır', () => {
  expect(seviyeDurum(0).no).toBe(1);
  expect(seviyeDurum(79).no).toBe(1);
  expect(seviyeDurum(80).no).toBe(2);
  expect(seviyeDurum(3199).no).toBe(7);
  expect(seviyeDurum(3200).no).toBe(8);
  expect(seviyeDurum(4200).no).toBe(9);
  expect(seviyeDurum(4200).ad).toBe('Yadigârın sahibi');
  const b = seviyeDurum(1e7);
  expect(Number.isFinite(b.no)).toBe(true);
  expect(b.alt).toBeLessThanOrEqual(1e7);
  expect(b.ust).toBeGreaterThan(1e7);
  expect(seviyeDurum(NaN).no).toBe(1);
});

test('ozet: kapanma süresi geri gitmez, turbo kademesi kıskaçlanır, numara mutlak değerle sayılır', () => {
  const t = new OzetToplayici();
  t.sifirla('zirve', false);
  const kare = (tt: number, kapanma: number, olaylar: Olay[] = [], havaSuresi = 0): KizakDurum =>
    ({ t: tt, hiz: 10, kapanma, havaSuresi, havada: havaSuresi > 0 } as unknown as KizakDurum);
  t.guncelle(kare(0, 1), [], 0);
  t.guncelle(kare(0.5, 1), [], 0);
  t.guncelle(kare(0.2, 1), [], 0); // zaman geri gitti: süre eklenmez
  expect(t.o.kapan).toBeCloseTo(0.5, 9);
  t.guncelle(kare(1, 0), [
    { tur: 'turbo', t: 1, deger: 0, x: 0, y: 0, z: 0 },
    { tur: 'turbo', t: 1, deger: 9, x: 0, y: 0, z: 0 },
    { tur: 'numara', t: 1, deger: -2, x: 0, y: 0, z: 0 },
  ], 0);
  expect(t.o.turbo).toEqual([1, 0, 1]);
  expect(t.o.numara).toBe(2);
  t.sifirla('orman', true);
  expect(t.o.jeton).toBe(0);
  expect(t.o.gunluk).toBe(true);
});

test('ozet: boş ve geçersiz olay listesi sayaçları bozmaz', () => {
  const t = new OzetToplayici();
  t.sifirla('koy', false);
  t.guncelle({ t: 0, hiz: NaN, kapanma: 0, havaSuresi: 0 } as unknown as KizakDurum, [], 0);
  t.guncelle({ t: 1, hiz: 3, kapanma: 0, havaSuresi: 0 } as unknown as KizakDurum, [{ tur: 'bilinmeyen', t: 1, deger: 5, x: 0, y: 0, z: 0 } as unknown as Olay], 0);
  expect(Object.values(t.o).every((v) => !(typeof v === 'number') || !Number.isNaN(v))).toBe(true);
  expect(t.o.jeton).toBe(0);
  expect(t.o.kaza).toBe(0);
});
