import { expect, test, vi } from 'vitest';
import type { HayaletKare } from '../src/contracts/ilerleme';
import type { KizakDurum } from '../src/contracts/types';
import { HayaletKayit, HayaletOynatici } from '../src/oyun/hayalet';
import { DT, ilkDurum } from '../src/sim/fizik';
import { yukseklikTek } from '../src/track/arazi';
import { yolda } from '../src/track/parkur';

vi.setConfig({ testTimeout: 60_000 });
const bos = (): HayaletKare => ({ s: 0, x: 0, y: 0, z: 0, burun: 0, egim: 0, yalpa: 0, yatma: 0, kapanma: 0, kayma: 0 });
const sonlu = (o: HayaletKare) => Object.values(o).every((v) => Number.isFinite(v));

/** Parkur üzerinde sabit hızla düz sürüş; her DT adımında ekle çağrılır */
function surus(K: HayaletKayit, s0: number, s1: number, hiz: number, t0 = 0, d: KizakDurum = ilkDurum(s0, hiz, t0)) {
  d.basladi = true; d.hiz = hiz; d.kaza = null; d.bitti = false;
  let t = t0;
  for (let s = s0; s <= s1; s += hiz * DT, t += DT) {
    const p = yolda(s);
    Object.assign(d, { t, s, x: p.x, z: p.z, burun: p.yon, donus: 0, y: yukseklikTek(p.x, p.z) });
    K.ekle(d);
  }
  return { d, t };
}

test('bozuk ya da yanlış tipte kayıt hata atmaz, hayalet yok sayılır', () => {
  const girdiler = [undefined, null, 42, {}, '', 'x', '!!!', 'AAAA', 'A'.repeat(7000), '\u00e7\u011f\u0131'];
  for (const k of girdiler) {
    const H = new HayaletOynatici(k as unknown as string), o = bos();
    expect(H.gecerli, String(k)).toBe(false);
    expect(H.sure).toBe(0);
    expect(H.kare(1, o)).toBe(false);
    expect(H.zaman(10)).toBeNull();
  }
});

test('boş ve az kareli kayıt kod üretmez; başlamamış kare kayda girmez', () => {
  expect(new HayaletKayit().kodla()).toBe('');
  const K = new HayaletKayit();
  surus(K, 100, 100, 10);
  expect(K.kodla()).toBe('');
  const K2 = new HayaletKayit(), d = ilkDurum(100, 10, 0);
  for (let i = 0; i < 600; i++) { d.t = i * DT; d.s = 100 + i; d.basladi = false; K2.ekle(d); }
  expect(K2.kodla()).toBe('');
});

test('düz sürüş kayıttan geri okunur: konum ve yol uzunluğu sapması küçük', () => {
  const K = new HayaletKayit();
  const { t } = surus(K, 100, 400, 20);
  const kod = K.kodla();
  expect(kod).toMatch(/^[A-Za-z0-9_-]+$/);
  const H = new HayaletOynatici(kod), o = bos();
  expect(H.gecerli).toBe(true);
  expect(Math.abs(H.sure - (t - DT))).toBeLessThanOrEqual(0.05);
  for (let tt = 0.5; tt < H.sure; tt += 0.5) {
    expect(H.kare(tt, o)).toBe(true);
    expect(sonlu(o)).toBe(true);
    const s = 100 + 20 * tt, p = yolda(s);
    expect(Math.hypot(o.x - p.x, o.z - p.z), `t=${tt}`).toBeLessThanOrEqual(0.2);
    expect(Math.abs(o.s - s), `t=${tt}`).toBeLessThanOrEqual(0.5);
  }
});

test('kayıttaki her tek karakter bozulması çökertmez, çıkan kareler sonlu kalır', () => {
  const K = new HayaletKayit();
  surus(K, 100, 300, 20);
  const kod = K.kodla();
  const o = bos();
  for (let i = 0; i < Math.min(kod.length, 80); i++) {
    for (const c of ['A', 'z', '-', '_']) {
      if (c === kod[i]) continue;
      const bozuk = kod.slice(0, i) + c + kod.slice(i + 1);
      const H = new HayaletOynatici(bozuk);
      if (!H.gecerli) continue;
      for (let tt = 0; tt <= H.sure; tt += 0.25) { H.kare(tt, o); expect(sonlu(o), `konum ${i} ${c}`).toBe(true); }
    }
  }
});

test('kare aralık dışında false döner, içinde sonlu değer verir; zaman monoton', () => {
  const K = new HayaletKayit();
  surus(K, 100, 250, 15);
  const H = new HayaletOynatici(K.kodla()), o = bos();
  expect(H.kare(-1, o)).toBe(true);
  expect(sonlu(o)).toBe(true);
  expect(H.kare(H.sure + 5, o)).toBe(false);
  expect(H.kare(H.sure, o)).toBe(true);
  let onceki = -Infinity;
  for (let s = 100; s <= 250; s += 2) {
    const t = H.zaman(s);
    if (t === null) continue;
    expect(Number.isFinite(t)).toBe(true);
    expect(t).toBeGreaterThanOrEqual(onceki - 1e-6);
    onceki = t;
  }
  expect(H.zaman(100000)).toBeNull();
});

test('uzun kaza beklemesi: hayalet yerinde durur, kayıt sınırı aşmaz', () => {
  const K = new HayaletKayit(), d = ilkDurum(100, 0, 0);
  const { d: son, t } = surus(K, 100, 200, 20, 0, d);
  const kazaX = son.x, kazaZ = son.z, kazaS = son.s;
  son.kaza = 'carpma'; son.hiz = 0;
  for (let i = 1; i <= 240 / DT; i++) { son.t = t + i * DT; son.hiz = 0; K.ekle(son); }
  const kod = K.kodla();
  if (kod === '') return; // sınır aşıldıysa boş dönmek de kabul edilir
  expect(kod.length).toBeLessThanOrEqual(6000);
  const H = new HayaletOynatici(kod), o = bos();
  expect(H.gecerli).toBe(true);
  for (const tt of [t + 10, t + 120, H.sure - 0.1]) {
    if (tt > H.sure) continue;
    expect(H.kare(tt, o)).toBe(true);
    expect(Math.hypot(o.x - kazaX, o.z - kazaZ), `t=${tt}`).toBeLessThanOrEqual(0.5);
  }
  expect(kazaS).toBeGreaterThan(100);
});

test('kontrol noktasına dönüşte hayalet yeni konuma sıçrar, ilk varış korunur', () => {
  const K = new HayaletKayit();
  const { d, t } = surus(K, 100, 300, 20);
  // Kaza: kontrol noktası s=200, 2,5 sn sonra yeniden başlar
  const yeniT = t + 2.5;
  surus(K, 200, 260, 20, yeniT, { ...d, s: 200 });
  const H = new HayaletOynatici(K.kodla()), o = bos();
  expect(H.gecerli).toBe(true);
  const ilk = H.zaman(250);
  expect(ilk).not.toBeNull();
  expect(Math.abs(ilk! - 7.5)).toBeLessThanOrEqual(0.1);
  H.kare(yeniT + 0.05, o);
  const p = yolda(200 + 20 * 0.05);
  expect(Math.hypot(o.x - p.x, o.z - p.z)).toBeLessThanOrEqual(0.2);
  expect(o.s).toBeLessThan(260);
});

test('NaN içeren kare kayda girerse çıkan kayıt sonlu değer verir', () => {
  const K = new HayaletKayit();
  surus(K, 100, 200, 20);
  const d = ilkDurum(200, 20, 20);
  d.basladi = true; d.x = NaN; d.z = NaN; d.t = 20;
  K.ekle(d);
  const kod = K.kodla();
  if (kod === '') return;
  const H = new HayaletOynatici(kod), o = bos();
  if (!H.gecerli) return;
  for (let tt = 0; tt <= H.sure; tt += 0.5) { H.kare(tt, o); expect(sonlu(o), `t=${tt}`).toBe(true); }
});

test('iki bin metrelik düz koşu: kayıt sığar ve kodu çözülür', () => {
  const K = new HayaletKayit();
  surus(K, 100, 2100, 20);
  const kod = K.kodla();
  expect(kod.length).toBeLessThanOrEqual(6000);
  if (kod === '') return;
  const H = new HayaletOynatici(kod);
  expect(H.gecerli).toBe(true);
  expect(H.sure).toBeGreaterThan(90);
});
