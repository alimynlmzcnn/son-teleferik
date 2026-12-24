import { beforeEach, describe, expect, test } from 'vitest';
import { bugun, gunlukDurum, gunlukIsle, gununInisi } from '../src/oyun/gunluk';
import { kayitYaz } from '../src/ui/kayit';
import { meydanBaglantisi, meydanKodla, meydanOku } from '../src/oyun/meydan';

beforeEach(() => kayitYaz('gunluk', null));

describe('takvim sınırları: yıl sonu, artık yıl, yaz saati', () => {
  test('yıl sonunu geçen seri kesilmez ve ödül artar', () => {
    expect(gunlukIsle('2026-12-30', 60)).toEqual({ seri: 1, odul: 40 });
    expect(gunlukIsle('2026-12-31', 60)).toEqual({ seri: 2, odul: 50 });
    expect(gunlukIsle('2027-01-01', 60)).toEqual({ seri: 3, odul: 60 });
    expect(gunlukDurum('2027-01-01')).toEqual({ seri: 3, bugun: true, enIyi: 60 });
  });

  test('artık gün 29 Şubat seriyi ve iniş sırasını bozmaz', () => {
    expect(gunlukIsle('2028-02-28', 60).seri).toBe(1);
    expect(gunlukIsle('2028-02-29', 60).seri).toBe(2);
    expect(gunlukIsle('2028-03-01', 60).seri).toBe(3);
    const adlar = ['2028-02-28', '2028-02-29', '2028-03-01'].map((g) => gununInisi(g).ad);
    expect(new Set(adlar).size).toBe(3);
  });

  test('yıl sonunda bir gün atlanırsa seri 1den başlar', () => {
    gunlukIsle('2026-12-31', 60);
    expect(gunlukDurum('2027-01-02')).toEqual({ seri: 0, bugun: false, enIyi: null });
    expect(gunlukIsle('2027-01-02', 60)).toEqual({ seri: 1, odul: 40 });
  });

  test('yaz saati geçişlerinde (Mart ve Ekim) seri kesilmez', () => {
    expect(gunlukIsle('2026-03-28', 60).seri).toBe(1);
    expect(gunlukIsle('2026-03-29', 60).seri).toBe(2);
    expect(gunlukIsle('2026-03-30', 60).seri).toBe(3);
    expect(gunlukIsle('2026-10-24', 60).seri).toBe(1);
    expect(gunlukIsle('2026-10-25', 60).seri).toBe(2);
    expect(gunlukIsle('2026-10-26', 60).seri).toBe(3);
  });

  test('yerel gece yarısına yakın saatler doğru takvim gününü verir', () => {
    expect(bugun(new Date(2026, 2, 29, 0, 30))).toBe('2026-03-29');
    expect(bugun(new Date(2026, 9, 25, 23, 59))).toBe('2026-10-25');
    expect(bugun(new Date(2026, 11, 31, 23, 59, 59))).toBe('2026-12-31');
    expect(bugun(new Date(2027, 0, 1, 0, 0, 0))).toBe('2027-01-01');
  });

  test('yıl sonu ertesinde saat bir yıl geri alınırsa kayda dokunulmaz', () => {
    gunlukIsle('2027-01-01', 60);
    gunlukIsle('2027-01-02', 60);
    expect(gunlukIsle('2026-12-31', 30)).toEqual({ seri: 2, odul: 0 });
    expect(gunlukDurum('2027-01-02')).toEqual({ seri: 2, bugun: true, enIyi: 60 });
  });
});

describe('meydan bağlantısı: yarım, bozuk ya da kuşkulu veri', () => {
  const m = { mod: 'zirve' as const, sure: 61.5, puan: 300, ad: 'Ayşe', hayalet: 'AbC-_9' };
  const kod = meydanKodla(m);

  test('kodla ve oku birbirini tutar; Latin dışı işaretler adresten ayıklanır', () => {
    expect(meydanOku(kod)).toEqual({ mod: 'zirve', sure: 61.5, puan: 300, ad: 'Ayşe', hayalet: 'AbC-_9' });
    const emojili = meydanOku(meydanKodla({ ...m, ad: 'Dede 🎿 ☃' }));
    expect(emojili?.ad).toBe('Dede');
  });

  test('bağlantının her kesik hâli (yarım iletim) geçersiz sayılır', () => {
    for (let n = 0; n < kod.length; n++) expect(meydanOku(kod.slice(0, n)), `kesik ${n}`).toBeNull();
  });

  test('gövdede tek karakter bozulursa sağlama tutmaz', () => {
    const govde = kod.slice(3, kod.lastIndexOf('.'));
    for (let i = 0; i < govde.length; i++) {
      const c = govde[i] === 'a' ? 'b' : 'a';
      const bozuk = `#m=${govde.slice(0, i)}${c}${govde.slice(i + 1)}${kod.slice(kod.lastIndexOf('.'))}`;
      expect(meydanOku(bozuk), `bozuk ${i}`).toBeNull();
    }
  });

  test('süre sınırları: 20 sn kabul, 19.999 sn ve 900.001 sn reddedilir', () => {
    expect(meydanOku(meydanKodla({ ...m, sure: 20 }))?.sure).toBe(20);
    expect(meydanOku(meydanKodla({ ...m, sure: 900 }))?.sure).toBe(900);
    expect(meydanOku(meydanKodla({ ...m, sure: 19.999 }))).toBeNull();
    expect(meydanOku(meydanKodla({ ...m, sure: 900.001 }))).toBeNull();
  });

  test('geçersiz tür, boş ya da tip dışı girdi null döner', () => {
    expect(meydanOku(undefined as unknown as string)).toBeNull();
    expect(meydanOku(null as unknown as string)).toBeNull();
    expect(meydanOku('')).toBeNull();
    expect(meydanOku('#m=1.yok.1.1.Ad..0')).toBeNull();
    expect(meydanOku('#m=1.zirve.00.1..x')).toBeNull();
  });

  test('uzunluğu sınırı aşan bağlantı reddedilir, ayrıştırmaya girmez', () => {
    expect(meydanOku(kod + 'a'.repeat(7000))).toBeNull();
  });

  test('ortamda konum yoksa paylaşım bağlantısı null döner', () => {
    expect(meydanBaglantisi(m)).toBeNull();
  });

  test('dev hayalet verisi bağlantıya girmez ama bağlantı geçerli kalır', () => {
    const dev = meydanKodla({ ...m, hayalet: 'A'.repeat(6001) });
    expect(meydanOku(dev)?.hayalet).toBe('');
  });
});
