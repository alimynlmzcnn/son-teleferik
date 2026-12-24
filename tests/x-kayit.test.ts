import { beforeEach, describe, expect, test, vi } from 'vitest';
import { ILK_SECIM } from '../src/contracts/ilerleme';

const ON = 'son-teleferik:1:';
let depo: Map<string, string>;
const sahte = (ek: Partial<Storage> = {}) => vi.stubGlobal('localStorage', { getItem: (k: string) => depo.get(k) ?? null, setItem: (k: string, v: string) => void depo.set(k, v), ...ek });
const kota = () => { throw new Error('QuotaExceededError'); };
/** Her test modülün kendi bellek kopyasıyla başlar */
const yukleK = () => import('../src/ui/kayit');
const yukleA = () => import('../src/oyun/atolye');
beforeEach(() => { vi.resetModules(); vi.unstubAllGlobals(); depo = new Map(); sahte(); });

describe('kapalı ve dolu depolama', () => {
  test('erişim hata verince okuma boş döner, yazılan değer oturum boyunca kalır', async () => {
    sahte({ getItem: kota, setItem: kota });
    const k = await yukleK();
    expect(k.kayitOku('ayar')).toBeNull();
    k.kayitYaz('ayar', { kalite: 'dusuk' });
    expect(k.kayitOku('ayar')).toEqual({ kalite: 'dusuk' });
    expect(depo.size).toBe(0);
  });

  test('localStorage hiç yoksa çökmez, rekor oturumda yazılır', async () => {
    vi.stubGlobal('localStorage', undefined);
    const k = await yukleK();
    expect(() => k.kayitYaz('rekor', {})).not.toThrow();
    expect(k.rekorYaz('zirve', { sure: 61, puan: 3, kaza: 0, kazandi: true })).toBe(true);
    expect(k.rekorOku('zirve')?.sure).toBe(61);
  });

  test('kota doluyken yeni rekor yine yeni sayılır, daha kötü süre sayılmaz', async () => {
    sahte({ setItem: kota });
    const k = await yukleK();
    expect(k.rekorYaz('orman', { sure: 70, puan: 5, kaza: 0, kazandi: true })).toBe(true);
    expect(k.rekorYaz('orman', { sure: 72, puan: 9, kaza: 0, kazandi: true })).toBe(false);
    expect(k.rekorOku('orman')).toEqual({ sure: 70, puan: 9, temiz: true });
    expect(depo.size).toBe(0);
  });

  test('kota dolunca yazılamayan değer yeniden yüklemede kaybolur, önce yazılan kalır', async () => {
    const k1 = await yukleK();
    k1.kayitYaz('ayar', { kalite: 'orta' });
    sahte({ setItem: kota });
    k1.kayitYaz('rekor', { zirve: { sure: 60, puan: 1, temiz: true } });
    vi.resetModules();
    const k2 = await yukleK();
    expect(k2.kayitOku('ayar')).toEqual({ kalite: 'orta' });
    expect(k2.kayitOku('rekor')).toBeNull();
  });
});

describe('bozuk ayar kaydı', () => {
  test('geçersiz kalite, yanlış tipli ve aralık dışı alanlar varsayılana ya da sınıra döner', async () => {
    depo.set(ON + 'ayar', JSON.stringify({ kalite: 'ultra', kameraYatma: 'evet', bulaniklik: 9, ses: { genel: 'yüksek', muzik: -1, efekt: 0.5 } }));
    const k = await yukleK();
    const a = k.ayarlariOku();
    expect(a.kalite).toBe('otomatik');
    expect(typeof a.kameraYatma).toBe('boolean');
    expect(a.bulaniklik).toBe(1);
    expect(a.ses).toEqual({ genel: 0.8, muzik: 0, efekt: 0.5 });
  });

  test('boş veya yanlış tipli tuş listesi o eylemde varsayılanı korur, geçerli olan uygulanır', async () => {
    depo.set(ON + 'ayar', JSON.stringify({ tuslar: { sol: [], sag: [1], kapan: ['KeyW', 'KeyI'] } }));
    const k = await yukleK();
    const t = k.ayarlariOku().tuslar;
    expect(t.sol).toEqual(['ArrowLeft', 'KeyA']);
    expect(t.sag).toEqual(['ArrowRight', 'KeyD']);
    expect(t.kapan).toEqual(['KeyW', 'KeyI']);
  });
});

describe('atölye bozuk kayıt', () => {
  test.each([
    ['yazı', { jeton: 'çok' }, 0],
    ['eksi', { jeton: -50 }, 0],
    ['sonsuz', { jeton: 1e999 }, 0],
    ['kesirli', { jeton: 12.9 }, 12],
    ['dizi', [], 0],
  ])('jeton alanı %s ise doğru değer kullanılır', async (_ad, veri, bekle) => {
    depo.set(ON + 'atolye', JSON.stringify(veri));
    const { Atolye } = await yukleA();
    expect(new Atolye().jeton).toBe(bekle);
  });

  test('sahip listesi dizi değilse ya da sahte kimlik içeriyorsa yalnız geçerli kimlikler sayılır', async () => {
    depo.set(ON + 'atolye', JSON.stringify({ sahip: 'boya:nane', jeton: 5 }));
    const { Atolye } = await yukleA();
    expect(new Atolye().sahip('boya', 'nane')).toBe(false);

    depo.set(ON + 'atolye', JSON.stringify({ sahip: ['boya:yok', 'boya:nane', 5, null, 'boya:nane'] }));
    vi.resetModules();
    const b = new (await yukleA()).Atolye();
    expect(b.sahip('boya', 'nane')).toBe(true);
    expect(b.sahip('boya', 'yok')).toBe(false);
  });

  test('sahip olunmayan seçim kayıttan gelse de varsayılana döner, sahip olunan seçim korunur', async () => {
    depo.set(ON + 'atolye', JSON.stringify({ sahip: ['boya:nane'], secim: { boya: 'altin', mont: 'hardal' } }));
    const { Atolye } = await yukleA();
    const a = new Atolye();
    expect(a.secim.boya).toBe(ILK_SECIM.boya);
    expect(a.secim.mont).toBe('hardal');
    depo.set(ON + 'atolye', JSON.stringify({ sahip: ['boya:nane'], secim: { boya: 'nane' } }));
    vi.resetModules();
    const b = new (await yukleA()).Atolye();
    expect(b.secim.boya).toBe('nane');
  });

  test('on bin sahte sahip kimliği yüklenir, geçerli olan doğru tanınır', async () => {
    const sahip = Array.from({ length: 10000 }, (_, i) => 'boya:x' + i);
    sahip.push('boya:nane');
    depo.set(ON + 'atolye', JSON.stringify({ sahip }));
    const { Atolye } = await yukleA();
    const a = new Atolye();
    expect(a.sahip('boya', 'nane')).toBe(true);
    expect(a.sahip('boya', 'x5')).toBe(false);
  });
});

describe('atölye satın alma ve dolu depolama', () => {
  test('kota doluyken satın alma oturumda geçerli kalır, kayıt dosyası değişmez', async () => {
    depo.set(ON + 'atolye', JSON.stringify({ jeton: 200 }));
    sahte({ setItem: kota });
    const { Atolye, esyaBul } = await yukleA();
    const a = new Atolye();
    expect(a.al(esyaBul('boya', 'nane')!, 1)).toBe(true);
    expect(a.jeton).toBe(120);
    expect(JSON.parse(depo.get(ON + 'atolye')!)).toEqual({ jeton: 200 });
    expect(new Atolye().jeton).toBe(120);
    expect(new Atolye().sahip('boya', 'nane')).toBe(true);
  });

  test('jeton yetmez, seviye düşük ya da zaten sahipse satın alma reddedilir ve kayıt değişmez', async () => {
    depo.set(ON + 'atolye', JSON.stringify({ jeton: 100 }));
    const before = depo.get(ON + 'atolye');
    const { Atolye, esyaBul } = await yukleA();
    const a = new Atolye();
    const altin = esyaBul('boya', 'altin')!, nane = esyaBul('boya', 'nane')!, yadigar = esyaBul('boya', 'yadigar')!;
    expect(a.durum(altin, 8)).toBe('jetonYok');
    expect(a.al(altin, 8)).toBe(false);
    expect(a.durum(nane, 0)).toBe('seviyeYok');
    expect(a.al(nane, 0)).toBe(false);
    expect(a.al(yadigar, 1)).toBe(false);
    expect(a.jeton).toBe(100);
    expect(depo.get(ON + 'atolye')).toBe(before);
  });

  test('sahip olunmayan eşya seçilemez ve kayda yazılmaz', async () => {
    const { Atolye } = await yukleA();
    const a = new Atolye();
    a.sec('boya', 'altin');
    expect(a.secim.boya).toBe(ILK_SECIM.boya);
    expect(depo.has(ON + 'atolye')).toBe(false);
  });

  test.each([NaN, -5, Infinity, -Infinity])('kazanç %s geçersizse jeton ve kayıt değişmez', async (n) => {
    const { Atolye } = await yukleA();
    const a = new Atolye();
    a.kazan(n);
    expect(a.jeton).toBe(0);
    expect(depo.has(ON + 'atolye')).toBe(false);
  });
});
