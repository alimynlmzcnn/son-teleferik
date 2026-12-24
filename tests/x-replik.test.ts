import { expect, test } from 'vitest';
import type { KizakDurum, Olay } from '../src/contracts/types';
import { ARA, ENCOK, ENAZ, GOSTERIM, ReplikYoneticisi, SOZLER, YINELEME, type ReplikKare, type ReplikModu } from '../src/hikaye/replik';
import { BOLUMLER, TOPLAM, bolumAt } from '../src/track/parkur';
import { rng } from '../src/core/rng';

type Satir = { t: number; metin: string; ms: number; kosu: number; bolum: string };

const olay = (tur: Olay['tur'], deger = 0, ad?: Olay['ad']): Olay => ({ tur, deger, ad, t: 0, x: 0, y: 0, z: 0 });

/** Tam koşu: her saniye bir kare, hız 4 m/s, tetikleyiciler sık. Tohum aynı girdiyi üretir. */
function kosu(y: ReplikYoneticisi, no: number, tohum: number, mod: ReplikModu, sikMi = true): Satir[] {
  const r = rng(tohum), cikti: Satir[] = [];
  y.sifirla();
  const bitis = mod === 'tam' ? TOPLAM : BOLUMLER.find((b) => b.id === mod)!.s1;
  for (let t = 0; t * 4 <= bitis; t++) {
    const s = Math.min(t * 4, bitis - 1);
    const olaylar: Olay[] = [];
    if (sikMi) {
      if (r() < 0.3) olaylar.push(olay('turbo', 1 + Math.floor(r() * 3)));
      if (r() < 0.2) olaylar.push(olay('jeton', 5 + Math.floor(r() * 20)));
      if (r() < 0.1) olaylar.push(olay('numara', 1));
      if (r() < 0.1) olaylar.push(olay('kaymaBit', 1.2));
      if (r() < 0.05) olaylar.push(olay('yakinGecis', 0.5, 'goknar'));
    }
    const fark = (r() - 0.5) * 4;
    const k: ReplikKare = {
      bolumSaati: t, olaylar, tekrar: no % 4, kombo: { halka: Math.floor(r() * 9) }, gunluk: no % 3 === 0,
      hayalet: (r() - 0.5) * 3, hayvanYakin: r() < 0.1,
      d: { s, hiz: 4, kaza: null, basladi: true, bitti: false },
    };
    const sonuc = y.guncelle(k, fark, mod);
    if (sonuc) cikti.push({ t, metin: sonuc.metin, ms: sonuc.ms, kosu: no, bolum: bolumAt(s).id });
  }
  return cikti;
}

test('aynı tohum ve aynı girdi aynı replik dizisini üretir', () => {
  const a = new ReplikYoneticisi(42), b = new ReplikYoneticisi(42);
  const sa = [0, 1, 2].flatMap((n) => kosu(a, n, 100 + n, 'tam'));
  const sb = [0, 1, 2].flatMap((n) => kosu(b, n, 100 + n, 'tam'));
  expect(sa.length).toBeGreaterThan(5);
  expect(sb).toEqual(sa);
});

test('bir koşuda aynı replik iki kez çıkmaz', () => {
  const y = new ReplikYoneticisi(7);
  for (let no = 0; no < 30; no++) {
    const satirlar = kosu(y, no, 500 + no, 'tam');
    const gorulen = new Set<string>();
    for (const s of satirlar) {
      expect(gorulen.has(s.metin), `koşu ${no} tekrar: ${s.metin}`).toBe(false);
      gorulen.add(s.metin);
    }
  }
});

test('aynı replik en az YINELEME koşu sonra yeniden çıkabilir, daha yakın koşuda çıkmaz', () => {
  const y = new ReplikYoneticisi(9);
  const son = new Map<string, number>();
  for (let no = 0; no < 60; no++) {
    for (const s of kosu(y, no, 900 + no, 'tam')) {
      const onceki = son.get(s.metin);
      if (onceki !== undefined) expect(no - onceki, `${s.metin} ${onceki}->${no}`).toBeGreaterThanOrEqual(YINELEME);
      son.set(s.metin, no);
    }
  }
});

test('iki replik arası en az ARA saniye, bölüm başına en çok ENCOK', () => {
  const y = new ReplikYoneticisi(3);
  for (let no = 0; no < 10; no++) {
    const satirlar = kosu(y, no, 2000 + no, 'tam');
    for (let i = 1; i < satirlar.length; i++) expect(satirlar[i].t - satirlar[i - 1].t).toBeGreaterThanOrEqual(ARA);
    for (const bo of BOLUMLER) {
      const n = satirlar.filter((s) => s.bolum === bo.id).length;
      expect(n, `${bo.id} bölümü ${n} replik`).toBeLessThanOrEqual(ENCOK);
    }
  }
});

test('tam modda her bölümde en çok bir tepki repliği çıkar', () => {
  const tepki = new Set<string>(['turbo', 'jeton', 'kardanadam', 'numara', 'zincir', 'hayaletGecti', 'hayaletKaldi', 'tekrar', 'gok'] as const);
  const tepkiMetin = new Set<string>();
  for (const [ad, liste] of Object.entries(SOZLER)) if (tepki.has(ad)) liste.forEach((s) => tepkiMetin.add(s.metin));
  for (const [ad, liste] of Object.entries(SOZLER)) if (!tepki.has(ad)) liste.forEach((s) => tepkiMetin.delete(s.metin));
  const y = new ReplikYoneticisi(11);
  for (let no = 0; no < 10; no++) {
    const satirlar = kosu(y, no, 3000 + no, 'tam');
    for (const bo of BOLUMLER) {
      const n = satirlar.filter((s) => s.bolum === bo.id && tepkiMetin.has(s.metin)).length;
      expect(n, `koşu ${no} ${bo.id} tepki ${n}`).toBeLessThanOrEqual(1);
    }
  }
});

test('ses süresi 0,8 ile 2,5 saniye arasında; hadi dışında en az ENAZ', () => {
  const hadi = new Set(SOZLER.hadi.map((s) => s.metin));
  const y = new ReplikYoneticisi(5);
  for (let no = 0; no < 10; no++) {
    for (const s of kosu(y, no, 4000 + no, 'tam')) {
      expect(s.ms).toBeLessThanOrEqual(GOSTERIM * 1000);
      expect(s.ms).toBeGreaterThanOrEqual(hadi.has(s.metin) ? 800 : ENAZ * 1000);
    }
  }
});

test('boş ya da kapalı kare replik vermez', () => {
  const y = new ReplikYoneticisi(1);
  const kare = (d: Partial<KizakDurum>, o: Partial<ReplikKare> = {}): ReplikKare => ({
    bolumSaati: 1, olaylar: [], ...o,
    d: { s: 20, hiz: 4, kaza: null, basladi: true, bitti: false, ...d } as ReplikKare['d'],
  });
  expect(y.guncelle(kare({ basladi: false }, { olaylar: [olay('turbo', 3)] }), 0, 'tam')).toBeNull();
  expect(y.guncelle(kare({ bitti: true }, { olaylar: [olay('turbo', 3)] }), 0, 'tam')).toBeNull();
  expect(y.guncelle(kare({}), 0, 'tam')).toBeNull();
  expect(y.guncelle(kare({ s: 0, hiz: 0 }), 0, 'tam')).toBeNull();
});

test('kaza anında yalnız kaza repliği çıkar, kaza sırasında tepki çıkmaz', () => {
  const kaza = new Set(SOZLER.kaza.map((s) => s.metin));
  const y = new ReplikYoneticisi(13);
  y.guncelle({ bolumSaati: 1, olaylar: [], d: { s: 20, hiz: 4, kaza: null, basladi: true, bitti: false } }, 0, 'tam');
  const r = y.guncelle({ bolumSaati: 2, olaylar: [olay('turbo', 3)], d: { s: 25, hiz: 4, kaza: 'carpma', basladi: true, bitti: false } }, 0, 'tam');
  expect(r).not.toBeNull();
  expect(kaza.has(r!.metin)).toBe(true);
});

test('uzunluk, kişi ve yazım: her replik tanımlı kişiye ait, emoji ve uzun tire yok, en çok 60 karakter', () => {
  for (const [ad, liste] of Object.entries(SOZLER)) {
    expect(liste.length, ad).toBeGreaterThan(0);
    for (const s of liste) {
      expect(['ece', 'kemal']).toContain(s.kim);
      expect(s.metin.trim().length, `${ad}: boş`).toBeGreaterThan(0);
      expect(s.metin.length, `${ad}: ${s.metin}`).toBeLessThanOrEqual(60);
      expect(/[\u2014\u2013]/.test(s.metin), `${ad} uzun tire: ${s.metin}`).toBe(false);
      expect(/\p{Extended_Pictographic}/u.test(s.metin), `${ad} emoji: ${s.metin}`).toBe(false);
    }
  }
});

test('her koşu hiç sonsuz döngüye girmez ve süre boyunca 200 koşuda tutarlı kalır', () => {
  const y = new ReplikYoneticisi(21);
  let toplam = 0;
  for (let no = 0; no < 200; no++) toplam += kosu(y, no, 7000 + no, 'tam').length;
  expect(toplam).toBeGreaterThan(200);
});
