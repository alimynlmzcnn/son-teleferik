import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, test } from 'vitest';
import { M } from '../src/ui/dil';

const KOK = join(dirname(fileURLToPath(import.meta.url)), '..');
const EMOJI = /\p{Extended_Pictographic}/u;
const TIRE = /[\u2013\u2014]/;
const GIZLI = /[\u200B-\u200D\u2060\uFEFF\u00AD\uFFFD]/;
// Türkçe harf yerine ASCII'ye düşmüş yaygın kelimeler (ş ğ ı ç ö ü İ eksik).
// Harfin hemen yanındaki kelimeler eşleşmez: "kullanıyor" içindeki "kullan" sayılmaz.
const ASCII_DUSEN = new RegExp(
  '(?<!\\p{L})(' + [
    'yukleniyor', 'atolye', 'gunluk', 'sonuc', 'bolum', 'gorev', 'kayit', 'yuksek', 'dusuk',
    'sarsinti', 'gunes', 'sehir', 'ozet', 'dogru', 'yanlis',
    'kazandi', 'tuslar', 'goruntu', 'basla', 'gec', 'sure', 'kapali', 'acik', 'yadigar',
    'hizli', 'hizlandir', 'kulaklik', 'donanim', 'guncel', 'yuzde', 'icin',
  ].join('|') + ')(?!\\p{L})',
  'iu',
);
const UZUNLUK_SINIRI = 160;

function yapraklar(o: unknown, yol = ''): [string, string][] {
  if (typeof o === 'string') return [[yol, o]];
  if (Array.isArray(o)) return o.flatMap((v, i) => yapraklar(v, `${yol}[${i}]`));
  if (o && typeof o === 'object') {
    return Object.entries(o).flatMap(([k, v]) => yapraklar(v, yol ? `${yol}.${k}` : k));
  }
  return [];
}

// Oyuncuya görünebilecek dizge: boşluklu ya da büyük harfle başlayan, kod ya da CSS sınıfı olmayan.
function cumleMi(s: string): boolean {
  if (s.length < 2 || /[/{}$=?;:<>_\\.#()]/.test(s)) return false;
  if (/^[a-z0-9-]+( [a-z0-9-]+)*$/.test(s)) return false;
  return / /.test(s) || /^\p{Lu}/u.test(s);
}

function kaynakLiteralleri(klasor: string): { dosya: string; metin: string }[] {
  const sonuc: { dosya: string; metin: string }[] = [];
  for (const ad of readdirSync(join(KOK, klasor), { recursive: true }) as string[]) {
    if (!ad.endsWith('.ts')) continue;
    const dosya = join(klasor, ad);
    const kaynak = readFileSync(join(KOK, dosya), 'utf8');
    for (const m of kaynak.matchAll(/'((?:[^'\\\n]|\\.)*)'/g)) {
      if (cumleMi(m[1])) sonuc.push({ dosya, metin: m[1] });
    }
  }
  return sonuc;
}

const METINLER = yapraklar(M);
const LITERALLER = ['src/ui', 'src/oyun', 'src/hikaye'].flatMap(kaynakLiteralleri);

describe('oyuncunun gördüğü Türkçe metinler (M sözlüğü)', () => {
  test('sözlükte yeterince metin var ve hiçbiri boş değil', () => {
    expect(METINLER.length).toBeGreaterThan(80);
    const bos = METINLER.filter(([, s]) => s.trim() === '').map(([y]) => y);
    expect(bos).toEqual([]);
  });

  test('metinlerin başında, sonunda ya da arasında gereksiz boşluk yok', () => {
    const kusurlu = METINLER.filter(([, s]) => s !== s.trim() || /\s{2,}/.test(s)).map(([y, s]) => `${y}=${JSON.stringify(s)}`);
    expect(kusurlu).toEqual([]);
  });

  test('uzun tire (—) ve orta tire (–) yok', () => {
    expect(METINLER.filter(([, s]) => TIRE.test(s)).map(([y]) => y)).toEqual([]);
  });

  test('emoji ve görünmez karakter yok', () => {
    expect(METINLER.filter(([, s]) => EMOJI.test(s) || GIZLI.test(s)).map(([y]) => y)).toEqual([]);
  });

  test('hiçbir metin ASCII\'ye düşmüş Türkçe kelime içermez', () => {
    expect(METINLER.filter(([, s]) => ASCII_DUSEN.test(s)).map(([y, s]) => `${y}=${s}`)).toEqual([]);
  });

  test(`hiçbir metin ${UZUNLUK_SINIRI} karakteri geçmez`, () => {
    expect(METINLER.filter(([, s]) => [...s].length > UZUNLUK_SINIRI).map(([y]) => y)).toEqual([]);
  });

  test('ğ, ş, ı, İ harfleri doğru yazılmış örnek metinlerde', () => {
    expect(M.menu.gunluk).toBe('Günün inişi');
    expect(M.bolum.koy.ad).toBe('Köy Yolu');
    expect(M.bolum.tam.ad).toBe('Tam İniş');
    expect(M.bolum.orman.tanim).toBe('Işık çubukları arasında, dar ve hızlı.');
    expect(M.ayar.kaliteler.sinematik).toBe('Sinematik');
    expect(M.ayar.genel).toBe('Genel');
    expect(M.sonuc.sure).toBe('Süre');
    expect(M.ayar.tuslar).toBe('Tuşlar');
  });
});

describe('kaynak dosyalarındaki sabit metin literalleri', () => {
  test('tarama en az yüz oyuncu dizgesi buluyor', () => {
    expect(LITERALLER.length).toBeGreaterThan(100);
  });

  test('literallerde emoji, uzun tire ya da görünmez karakter yok', () => {
    const hatali = LITERALLER.filter(({ metin }) => EMOJI.test(metin) || TIRE.test(metin) || GIZLI.test(metin));
    expect(hatali.map(({ dosya, metin }) => `${dosya}: ${metin}`)).toEqual([]);
  });

  test('literallerde ASCII\'ye düşmüş Türkçe kelime yok', () => {
    const hatali = LITERALLER.filter(({ metin }) => ASCII_DUSEN.test(metin));
    expect(hatali.map(({ dosya, metin }) => `${dosya}: ${metin}`)).toEqual([]);
  });
});
