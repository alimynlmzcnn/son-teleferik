import { afterEach, expect, test, vi } from 'vitest';
import type { Meydan } from '../src/contracts/ilerleme';
import { meydanBaglantisi, meydanKodla, meydanOku, ozet32 } from '../src/oyun/meydan';
import { rng } from '../src/core/rng';

const m: Meydan = { mod: 'orman', sure: 83.456, puan: 12340, ad: 'Deniz Ağır 7', hayalet: 'AbC_-019' };
const b64 = (s: string) => Buffer.from(s, 'utf8').toString('base64url');
/** Sağlaması doğru ama alanları keyfi bağlantı: saldırgan sağlamayı kendisi hesaplayabilir */
const elle = (o: Partial<Record<'s' | 'mod' | 'sure' | 'puan' | 'ad' | 'h', string>> = {}) => {
  const g = [o.s ?? '1', o.mod ?? 'orman', o.sure ?? (83456).toString(36), o.puan ?? '9', o.ad ?? b64('Ece'), o.h ?? ''].join('.');
  return `#m=${g}.${ozet32(g).toString(36)}`;
};
afterEach(() => vi.unstubAllGlobals());

test('gidiş dönüş her alanı korur, adres güvenlidir', () => {
  const k = meydanKodla(m);
  expect(meydanOku(k)).toEqual(m);
  expect(k).toMatch(/^#m=[A-Za-z0-9._-]+$/);
  expect(k.length).toBeLessThan(80);
});
test('en uzun hayalet ve boş ad geçer', () => {
  const u = { ...m, ad: '', mod: 'tam' as const, hayalet: 'a'.repeat(6000) };
  expect(meydanOku(meydanKodla(u))).toEqual(u);
});
test('süre ve puan sınırları', () => {
  for (const sure of [20, 900]) expect(meydanOku(meydanKodla({ ...m, sure }))?.sure).toBe(sure);
  for (const sure of [19.99, 900.01, 0, -30, NaN, Infinity]) expect(meydanOku(meydanKodla({ ...m, sure }))).toBeNull();
  for (const puan of [-1, 1e8, NaN]) expect(meydanOku(meydanKodla({ ...m, puan }))).toBeNull();
});
test('gönderirken ad temizlenir, kurala uymayan hayalet atılır', () => {
  expect(meydanOku(meydanKodla({ ...m, ad: '  <b>Ali!</b>\u202e  Veli 🎿 ' }))?.ad).toBe('bAlib Veli');
  expect(meydanOku(meydanKodla({ ...m, ad: 'ş'.repeat(40) }))?.ad).toBe('ş'.repeat(16));
  for (const hayalet of ['a'.repeat(6001), 'W1tdXQ==', '"><img>']) expect(meydanOku(meydanKodla({ ...m, hayalet }))?.hayalet).toBe('');
});
test('sağlaması doğru olsa da kuşkulu alan reddedilir', () => {
  expect(meydanOku(elle())?.ad).toBe('Ece');
  const kotu = [
    { s: '2' }, { mod: 'uzay' }, { mod: '__proto__' }, { mod: 'toString' }, { sure: '1' }, { sure: 'zzzz' }, { sure: '0' + (83456).toString(36) }, { sure: '-5' },
    { puan: '' }, { puan: 'zzzzz' }, { ad: b64('<img src=x>') }, { ad: b64('a'.repeat(17)) }, { ad: b64(' Ece') }, { ad: b64('E\u200bce') }, { ad: b64('\u3164') },
    { ad: b64('E\nce') }, { ad: Buffer.from([0xff, 0xfe]).toString('base64url') }, { ad: 'A' }, { h: 'a'.repeat(6001) }, { h: 'ab+/=' }, { h: 'a.b' },
  ];
  for (const o of kotu) expect(meydanOku(elle(o)), JSON.stringify(o).slice(0, 60)).toBeNull();
});
test('bozuk, yarım ve yabancı girdi null döner', () => {
  const k = meydanKodla(m);
  for (const g of ['', '#', '#m=', '#m=1', '#x=1', k.slice(1), k + '.', k + 'x', ' ' + k, k + '\n', '#m=' + encodeURIComponent(JSON.stringify(m)), '#m=' + '.'.repeat(100), '#m=' + 'a'.repeat(1e6)]) expect(meydanOku(g)).toBeNull();
  for (const g of [null, undefined, 5, {}, []]) expect(meydanOku(g as unknown as string)).toBeNull();
  for (let i = 0; i < k.length; i++) expect(meydanOku(k.slice(0, i))).toBeNull();
});
test('tek karakter bozulması yakalanır; rastgele girdi hata atmaz', () => {
  const k = meydanKodla(m), r = rng(5), A = 'abcXYZ019._-#=%';
  for (let i = 0; i < 2000; i++) {
    const n = Math.floor(r() * k.length), c = A[Math.floor(r() * A.length)];
    if (c !== k[n]) expect(meydanOku(k.slice(0, n) + c + k.slice(n + 1))).toBeNull();
    expect(meydanOku('#m=' + Array.from({ length: Math.floor(r() * 60) }, () => A[Math.floor(r() * A.length)]).join(''))).toBeNull();
  }
});
test('bağlantı yalnız web adresinde ve sınır içindeki koşuda üretilir', () => {
  expect(meydanBaglantisi(m)).toBeNull(); // location yok
  vi.stubGlobal('location', { protocol: 'https:', origin: 'https://ornek.test', pathname: '/oyun/' });
  expect(meydanBaglantisi(m)).toBe('https://ornek.test/oyun/' + meydanKodla(m));
  expect(meydanBaglantisi({ ...m, sure: 1000 })).toBeNull();
  for (const protocol of ['oyun:', 'file:', 'app:']) { vi.stubGlobal('location', { protocol, origin: 'null', pathname: '/index.html' }); expect(meydanBaglantisi(m)).toBeNull(); }
});
