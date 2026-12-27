import { beforeEach, describe, expect, test, vi } from 'vitest';

// Kaynak: git show yedek-v1:src/ui/kayit.ts. Eski biçim: aynı önek, aynı JSON, aynı alan adları.
const ON = 'son-teleferik:1:';
let depo: Map<string, string>;
const sahte = () => vi.stubGlobal('localStorage', { getItem: (k: string) => depo.get(k) ?? null, setItem: (k: string, v: string) => void depo.set(k, v) });
const yukle = () => import('../src/ui/kayit');

const eskiAyar = {
  kalite: 'yuksek', kameraYatma: false, sarsinti: true, bulaniklik: 0.3,
  buyukYazi: true, yuksekKontrast: true, renkKoru: true,
  ses: { genel: 0.4, muzik: 0.2, efekt: 0.6 },
  tuslar: {
    sol: ['KeyJ'], sag: ['KeyL'], kapan: ['KeyI'], fren: ['KeyK'], kay: ['Enter'],
    yeniden: ['KeyR'], bolumSec: ['KeyN'], klip: ['KeyC'], gizle: ['KeyH'], duraklat: ['Escape'],
  },
};
const eskiRekor = {
  zirve: { sure: 61.5, puan: 120, temiz: true },
  orman: { sure: 80.25, puan: 0, temiz: false },
  koy: { sure: 95, puan: 40, temiz: true },
  sehir: { sure: 130, puan: 75, temiz: true },
  tam: { sure: 300, puan: 999, temiz: false },
};
const eskiDepo = () => {
  depo.set(ON + 'ayar', JSON.stringify(eskiAyar));
  depo.set(ON + 'rekor', JSON.stringify(eskiRekor));
};

beforeEach(() => { vi.resetModules(); vi.unstubAllGlobals(); depo = new Map(); sahte(); });

describe('yedek-v1 kayıtları yeni sürümde', () => {
  test('ayar kaydı alan alan aynen okunur', async () => {
    eskiDepo();
    const k = await yukle();
    expect(k.ayarlariOku()).toEqual({ ...eskiAyar, kare60: false });
  });

  test('her modun rekoru süre, puan ve temiz bayrağıyla korunur', async () => {
    eskiDepo();
    const k = await yukle();
    for (const m of ['zirve', 'orman', 'koy', 'sehir', 'tam'] as const) {
      expect(k.rekorOku(m)).toEqual(eskiRekor[m]);
    }
  });

  test('gizli son eski rekorlardan doğru hesaplanır', async () => {
    eskiDepo();
    const k = await yukle();
    expect(k.gizliSonAcik()).toBe(false);
    depo.set(ON + 'rekor', JSON.stringify({ ...eskiRekor, orman: { sure: 80, puan: 0, temiz: true } }));
    vi.resetModules();
    const k2 = await yukle();
    expect(k2.gizliSonAcik()).toBe(true);
  });

  test('daha yavaş yeni koşu eski en iyi rekoru bozmaz, temiz bayrağı düşmez', async () => {
    eskiDepo();
    const k = await yukle();
    expect(k.rekorYaz('zirve', { sure: 70, puan: 100, kaza: 0, kazandi: true })).toBe(false);
    expect(k.rekorOku('zirve')).toEqual({ sure: 61.5, puan: 120, temiz: true });
  });

  test('daha hızlı temiz koşu eski rekoru günceller ve temiz bayrağını korur', async () => {
    eskiDepo();
    const k = await yukle();
    expect(k.rekorYaz('orman', { sure: 75, puan: 30, kaza: 0, kazandi: true })).toBe(true);
    expect(k.rekorOku('orman')).toEqual({ sure: 75, puan: 30, temiz: true });
    expect(k.rekorOku('zirve')).toEqual(eskiRekor.zirve);
  });

  test('eski kaydı okuyup yeniden yazmak hiçbir alanı kaybettirmez', async () => {
    eskiDepo();
    const k = await yukle();
    k.ayarlariYaz(k.ayarlariOku());
    expect(JSON.parse(depo.get(ON + 'ayar') ?? 'null')).toEqual({ ...eskiAyar, kare60: false });
    expect(k.ayarlariOku()).toEqual({ ...eskiAyar, kare60: false });
  });

  test('eksik alanlı eski ayar kaydı kalan alanları varsayılana çevirir, verilenleri korur', async () => {
    depo.set(ON + 'ayar', JSON.stringify({ kalite: 'dusuk', ses: { genel: 0.5 } }));
    const k = await yukle();
    const a = k.ayarlariOku();
    expect(a.kalite).toBe('dusuk');
    expect(a.ses).toEqual({ genel: 0.5, muzik: 0.7, efekt: 0.9 });
    expect(a.tuslar).toEqual(k.varsayilanAyarlar().tuslar);
  });

  test('tip uyuşmayan eski rekor alanları eski sürümle aynı sonucu verir', async () => {
    depo.set(ON + 'rekor', JSON.stringify({ zirve: { sure: '61', puan: 'x', temiz: 'evet' }, orman: { sure: 70, puan: 'x', temiz: 'evet' } }));
    const k = await yukle();
    expect(k.rekorOku('zirve')).toBeNull();
    expect(k.rekorOku('orman')).toEqual({ sure: 70, puan: 0, temiz: false });
  });

  test('bozuk JSON eski kaydı çökertmez, yeni koşu yazılabilir', async () => {
    depo.set(ON + 'rekor', '{bozuk');
    const k = await yukle();
    expect(k.rekorOku('zirve')).toBeNull();
    expect(k.rekorYaz('zirve', { sure: 60, puan: 10, kaza: 0, kazandi: true })).toBe(true);
    expect(k.rekorOku('zirve')).toEqual({ sure: 60, puan: 10, temiz: true });
  });

  test('negatif puan eski sürümde olduğu gibi okunur', async () => {
    depo.set(ON + 'rekor', JSON.stringify({ zirve: { sure: 50, puan: -5, temiz: false } }));
    const k = await yukle();
    expect(k.rekorOku('zirve')?.puan).toBe(-5);
  });
});
