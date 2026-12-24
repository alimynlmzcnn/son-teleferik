import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import vm from 'node:vm';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { kurKaydet } from '../src/ui/kur';

const KOK = join(__dirname, '..', 'public');
const SW_KAYNAK = readFileSync(join(KOK, 'sw.js'), 'utf8');
const ADRES = 'https://oyun.example/son-teleferik/';
const mutlak = (yol: string) => new URL(yol, ADRES).href;

type Dinleyici = (olay: any) => void;
type Yanit = { ok: boolean; type: string; durum: string; clone(): Yanit };
const yanit = (durum = 'ağ'): Yanit => ({ ok: true, type: 'basic', durum, clone() { return this; } });
const istek = (yol: string, ek: Record<string, unknown> = {}) => ({ url: mutlak(yol), method: 'GET', mode: 'cors', ...ek });

// sw.js klasik betik; tarayıcı ortamını taklit eden sahte self ve caches ile çalıştırılır.
function sahteSw(ag: (istek: unknown) => Promise<Yanit>) {
  const dinleyiciler = new Map<string, Dinleyici>();
  const depolar = new Map<string, Map<string, Yanit>>();
  const anahtar = (k: unknown) => (typeof k === 'string' ? k : (k as { url: string }).url);
  const cacheApi = {
    open: async (ad: string) => {
      if (!depolar.has(ad)) depolar.set(ad, new Map());
      const d = depolar.get(ad)!;
      return { put: async (k: unknown, v: Yanit) => void d.set(anahtar(k), v), match: async (k: unknown) => d.get(anahtar(k)) };
    },
    keys: async () => [...depolar.keys()],
    delete: async (ad: string) => depolar.delete(ad),
    match: async (k: unknown) => {
      for (const d of depolar.values()) if (d.has(anahtar(k))) return d.get(anahtar(k));
      return undefined;
    },
  };
  const sahteSelf = {
    location: { href: mutlak('sw.js'), origin: 'https://oyun.example' },
    addEventListener: (t: string, f: Dinleyici) => void dinleyiciler.set(t, f),
    skipWaiting: vi.fn(),
    clients: { claim: async () => undefined },
  };
  vm.runInNewContext(SW_KAYNAK, { self: sahteSelf, caches: cacheApi, fetch: ag, URL, Promise });
  // Olayı işler; respondWith ya da waitUntil'e verilen söz döner, hiçbiri yoksa undefined.
  const olay = async (tur: string, request?: unknown): Promise<Yanit | undefined> => {
    let bekle: Promise<Yanit | undefined> | undefined;
    const veri = { request, waitUntil: (p: Promise<Yanit | undefined>) => (bekle = p), respondWith: (p: Promise<Yanit | undefined>) => (bekle = p) };
    dinleyiciler.get(tur)?.(veri);
    return bekle;
  };
  return { olay, cacheApi, sahteSelf };
}

describe('kurulabilir uygulama dosyaları', () => {
  test('manifest geçerli ve ikonlar diskte', () => {
    const m = JSON.parse(readFileSync(join(KOK, 'manifest.webmanifest'), 'utf8'));
    expect(m.name).toBe('Son Teleferik');
    expect(m.start_url).toBe('./');
    expect(m.scope).toBe('./');
    expect(m.display).toBe('standalone');
    expect(m.lang).toBe('tr');
    for (const ik of m.icons) expect(existsSync(join(KOK, ik.src)), ik.src).toBe(true);
    expect(m.icons.some((ik: { purpose: string }) => ik.purpose === 'maskable')).toBe(true);
  });

  test('sw.js kök yollarını göreli kurar', () => {
    expect(SW_KAYNAK).toContain("new URL('./', self.location.href)");
    expect(SW_KAYNAK).not.toMatch(/['"`]\/[a-z]/);
  });
});

describe('kurKaydet', () => {
  let kayit: ReturnType<typeof vi.fn>;
  beforeEach(() => {
    kayit = vi.fn(async () => ({}));
    vi.stubGlobal('navigator', { serviceWorker: { register: kayit } });
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  test('geliştirmede kaydetmez', async () => {
    vi.stubGlobal('location', { href: ADRES, protocol: 'https:' });
    expect(await kurKaydet()).toBeUndefined();
    expect(kayit).not.toHaveBeenCalled();
  });

  test('üretimde ve https üzerinde alt klasör kapsamıyla kaydeder', async () => {
    vi.stubEnv('PROD', true);
    vi.stubGlobal('location', { href: ADRES, protocol: 'https:' });
    await kurKaydet();
    expect(kayit).toHaveBeenCalledWith(mutlak('sw.js'), { scope: ADRES });
  });

  test('file: adresinde kaydetmez', async () => {
    vi.stubEnv('PROD', true);
    vi.stubGlobal('location', { href: 'file:///oyun/index.html', protocol: 'file:' });
    expect(await kurKaydet()).toBeUndefined();
    expect(kayit).not.toHaveBeenCalled();
  });
});

describe('sw.js davranışı', () => {
  test('ağ varken yanıtı verir ve önbelleğe koyar', async () => {
    const sw = sahteSw(async () => yanit('ağ'));
    const cevap = await sw.olay('fetch', istek('assets/app.js'));
    expect(cevap?.durum).toBe('ağ');
    expect((await sw.cacheApi.match(mutlak('assets/app.js')))?.durum).toBe('ağ');
  });

  test('ağ düşünce önbellekten döner', async () => {
    let cevrimdisi = false;
    const sw = sahteSw(async () => {
      if (cevrimdisi) throw new TypeError('ağ yok');
      return yanit('ağ');
    });
    await sw.olay('fetch', istek('assets/app.js'));
    cevrimdisi = true;
    expect((await sw.olay('fetch', istek('assets/app.js')))?.durum).toBe('ağ');
  });

  test('çevrimdışı gezinti kabuğa düşer', async () => {
    const sw = sahteSw(async () => {
      throw new TypeError('ağ yok');
    });
    const c = await sw.cacheApi.open('son-teleferik-v1');
    await c.put(mutlak('index.html'), yanit('kabuk'));
    expect((await sw.olay('fetch', istek('kayit/son', { mode: 'navigate' })))?.durum).toBe('kabuk');
  });

  test('POST, başka köken ve kök dışındaki istekleri ele almaz', async () => {
    const sw = sahteSw(async () => yanit());
    expect(await sw.olay('fetch', istek('a.js', { method: 'POST' }))).toBeUndefined();
    expect(await sw.olay('fetch', { url: 'https://baska.example/son-teleferik/a.js', method: 'GET', mode: 'cors' })).toBeUndefined();
    expect(await sw.olay('fetch', { url: 'https://oyun.example/diger/a.js', method: 'GET', mode: 'cors' })).toBeUndefined();
    expect((await sw.olay('fetch', istek('a.js')))?.durum).toBe('ağ');
  });

  test('etkinleşmede eski önbellekler silinir', async () => {
    const sw = sahteSw(async () => yanit());
    await sw.cacheApi.open('son-teleferik-v0');
    await sw.cacheApi.open('son-teleferik-v1');
    await sw.olay('activate');
    expect(await sw.cacheApi.keys()).toEqual(['son-teleferik-v1']);
  });
});
