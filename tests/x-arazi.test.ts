import { expect, test } from 'vitest';
import { izdusum, N, OZEL, TOPLAM, yandan, yolda } from '../src/track/parkur';
import { yukseklik, yukseklikHam } from '../src/track/arazi';

const yari = (s: number) => yolda(s).en / 2;
const noktaY = (s: number, u: number) => {
  const p = yandan(s, u);
  return yukseklikHam(p.x, p.z);
};

test('sonlu ve sınırlı: geniş ızgarada NaN ya da patlama yok', () => {
  let kotu = 0, enb = 0, sayac = 0;
  for (let s = -60; s <= N + 80; s += 23) for (let u = -150; u <= 150; u += 6) {
    const p = yandan(s, u);
    const h = yukseklikHam(p.x, p.z);
    sayac++;
    if (!Number.isFinite(h)) kotu++;
    enb = Math.max(enb, Math.abs(h));
  }
  for (let x = -3000; x <= 3000; x += 500) for (let z = -3000; z <= 3000; z += 500) {
    const h = yukseklikHam(x, z);
    sayac++;
    if (!Number.isFinite(h)) kotu++;
    enb = Math.max(enb, Math.abs(h));
  }
  console.log('sonlu: örnek', sayac, 'sonsuz/NaN', kotu, 'en büyük |h|', enb.toFixed(1));
  expect(kotu).toBe(0);
  // 3 km uzaktaki dağ arazisi için üst sınır; NaN/patlama yakalamak için
  expect(enb).toBeLessThan(1000);
});

test('yol içi basamak: merdivende 0,02 m adımda sıçrama yok ve basamak gerçekten var', () => {
  let enb = 0, en = Infinity, ek = -Infinity, onceki = noktaY(OZEL.merdiven[0], 0);
  for (let s = OZEL.merdiven[0] + 0.02; s <= OZEL.merdiven[1]; s += 0.02) {
    const h = noktaY(s, 0);
    enb = Math.max(enb, Math.abs(h - onceki));
    en = Math.min(en, h); ek = Math.max(ek, h);
    onceki = h;
  }
  console.log('basamak: en büyük 0,02 m adım farkı', enb.toFixed(4), 'yükseklik aralığı', (ek - en).toFixed(3));
  expect(enb).toBeLessThan(0.05);
  expect(ek - en).toBeGreaterThan(0.05);
});

// Düzeltildi: kenar yığını s=3000'de birden alçalıp yol kenarında 9 cm basamak yapıyordu.
test('yol kenarı (e=3,2 m) geçişinde yükseklik sıçramaz', () => {
  const sonuc: string[] = [];
  let enb = 0, yer = '';
  for (let s = 0; s <= TOPLAM; s += 25) for (const taraf of [-1, 1]) {
    const w = yari(s);
    const h1 = noktaY(s, taraf * (w + 3.19));
    const h2 = noktaY(s, taraf * (w + 3.21));
    const fark = Math.abs(h2 - h1);
    if (fark > enb) { enb = fark; yer = `s=${s} taraf=${taraf}`; }
    if (fark > 0.05) sonuc.push(`s=${s} taraf=${taraf} fark=${fark.toFixed(4)}`);
  }
  for (const s of [3392, 3398, 3404]) for (const taraf of [-1, 1]) {
    const w = yari(s);
    const fark = Math.abs(noktaY(s, taraf * (w + 3.21)) - noktaY(s, taraf * (w + 3.19)));
    sonuc.push(`merdiven s=${s} taraf=${taraf} fark=${fark.toFixed(4)}`);
  }
  console.log('kenar geçişi en büyük', enb.toFixed(4), yer, '\n' + sonuc.join('\n'));
  // Viraj içinde 1 m'lik çoklu çizgiye izdüşüm s'yi ~0,2 m atlatır (s=825: 5,2 cm); e=3,2 basamağı değildir.
  expect(enb).toBeLessThan(0.06);
});

test('uç noktalar: başlangıç gerisi tırmanır, sonlu kalır', () => {
  const geri: number[] = [], oncesi: number[] = [];
  for (let x = -200; x <= 200; x += 10) for (let z = -200; z <= 200; z += 10) {
    const h = yukseklikHam(x, z);
    expect(Number.isFinite(h)).toBe(true);
    const iz = izdusum(x, z);
    if (iz.s < -60) geri.push(h);
    else if (iz.s > -20 && iz.s < 0) oncesi.push(h);
  }
  const ort = (a: number[]) => a.reduce((p, c) => p + c, 0) / Math.max(1, a.length);
  console.log('uç: s<-60 nokta', geri.length, 'ort', ort(geri).toFixed(2), '| -20..0 nokta', oncesi.length, 'ort', ort(oncesi).toFixed(2));
  expect(geri.length).toBeGreaterThan(0);
  expect(oncesi.length).toBeGreaterThan(0);
  expect(ort(geri) - ort(oncesi)).toBeGreaterThan(10);
});

test('parça dikişi: parça sınırında (x=0 ve x=32) yükseklik sürekli', () => {
  for (const z of [-70.3, 0.1, 45.7, 120.2]) {
    expect(Math.abs(yukseklik(31.999, z) - yukseklik(32.001, z))).toBeLessThan(0.02);
    expect(Math.abs(yukseklik(-0.001, z) - yukseklik(0.001, z))).toBeLessThan(0.02);
  }
});

test('ızgara okuması: düğümde Ham ile aynı, ara noktada makul', () => {
  const x = 100.5, z = -50;
  expect(Math.abs(yukseklik(x, z) - yukseklikHam(x, z))).toBeLessThan(0.01);
  const ara = Math.abs(yukseklik(100.75, -50.25) - yukseklikHam(100.75, -50.25));
  console.log('ızgara ara nokta farkı', ara.toFixed(4));
  expect(ara).toBeLessThan(0.3);
});

test('tekrarlanabilirlik: aynı girdi, sıra değişse de aynı çıktı', () => {
  const noktalar: [number, number][] = [[12.3, -45.6], [800.1, 220.9], [-300.2, 14.4], [3300, -10]];
  const ilk = noktalar.map(([x, z]) => yukseklikHam(x, z));
  const ters = [...noktalar].reverse().map(([x, z]) => yukseklikHam(x, z)).reverse();
  expect(ters).toEqual(ilk);
  expect(TOPLAM).toBeGreaterThan(0);
});
