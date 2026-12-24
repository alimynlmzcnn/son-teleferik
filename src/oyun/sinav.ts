import { OLAGAN, type KosuOzeti, type Kural, type YarisModu } from '../contracts/ilerleme';
import type { Sinav } from '../contracts/ek';
import { kayitOku, kayitYaz, nesne } from '../ui/kayit';

/** Canlı sayaç: koşu özetinden okunan değer ve gereken */
interface Sayac { ad: string; deger: (o: KosuOzeti) => number; hedef: number; birim?: string; ondalik?: boolean }
interface Tanim {
  id: string; ad: string; tanim: string; hedef: string; mod: YarisModu; kural?: Partial<Kural>; gok?: string; odul: number;
  /** gereken oyuncu seviyesi */
  seviye: number; sayac?: Sayac; kazasiz?: boolean;
  /** Kabinle en az bu fark (sn); eksi değer geride bitirmeye izin verir */
  fark?: number;
}
// Eşikler bot koşularıyla ölçüldü (tests/sinav.test.ts); fizik ya da parkur değişirse test hangisinin kaydığını söyler.
const SINAVLAR: readonly Tanim[] = [
  { id: 'hasat', ad: 'Hasatçı', tanim: 'Köy yolu jeton dolu.', hedef: "Köy'de 45 jeton topla ve bitir", mod: 'koy', odul: 60, seviye: 1,
    sayac: { ad: 'Jeton', deger: (o) => o.jeton, hedef: 45 } },
  { id: 'ruzgar', ad: 'Rüzgâr gibi', tanim: 'Eğil, rüzgâr üstünden geçsin.', hedef: "Zirve'de toplam 35 sn kapan ve bitir", mod: 'zirve', odul: 70, seviye: 1,
    sayac: { ad: 'Kapanarak', deger: (o) => o.kapan, hedef: 35, birim: ' sn' } },
  { id: 'camyol', ad: 'Cam yol', tanim: 'Yol buz tutmuş, kızak durmak bilmiyor.', hedef: "Şehir'i kazasız bitir, kabini 6 sn farkla geç", mod: 'sehir', kural: { surtunme: 0.6 }, gok: 'dolunay', odul: 90, seviye: 1,
    kazasiz: true, fark: 6 },
  { id: 'makas', ad: 'Makas', tanim: 'Dar sokakta her şeyin dibinden.', hedef: "Köy'de 2 engeli kıl payı geç ve bitir", mod: 'koy', odul: 100, seviye: 2,
    sayac: { ad: 'Kıl payı', deger: (o) => o.yakin, hedef: 2 } },
  { id: 'buzdansi', ad: 'Buz dansı', tanim: 'Tutuş azaldı. Virajı erken düşün.', hedef: "Orman'ı kazasız bitir ve kabini geç", mod: 'orman', kural: { tutus: 0.7 }, gok: 'sis', odul: 120, seviye: 2,
    kazasiz: true, fark: 0 },
  { id: 'kayakci', ad: 'Yan yan', tanim: 'Burun bir yana, yol öbür yana.', hedef: "Zirve'de toplam 8 sn kay ve bitir", mod: 'zirve', kural: { tutus: 0.5 }, odul: 130, seviye: 3,
    sayac: { ad: 'Kayma', deger: (o) => o.kayma, hedef: 8, birim: ' sn' } },
  { id: 'agirkar', ad: 'Ağır kar', tanim: 'Kar yapışıyor. Her metre emek.', hedef: "Zirve'de kabinden en çok 5 sn geride bitir", mod: 'zirve', kural: { surtunme: 1.6 }, gok: 'tipi', odul: 140, seviye: 3,
    fark: -5 },
  { id: 'turbocu', ad: 'Turbocu', tanim: 'Uzun kay, sabret, sonra bırak.', hedef: "Köy'de üç kez 3. kademe turbo al ve bitir", mod: 'koy', kural: { tutus: 0.5 }, odul: 160, seviye: 4,
    sayac: { ad: '3. kademe turbo', deger: (o) => o.turbo[2], hedef: 3 } },
  { id: 'ucurtma', ad: 'Uçurtma', tanim: 'Zirvede bir an yerden kesil.', hedef: "Zirve'de havada 0,7 sn kal ve bitir", mod: 'zirve', odul: 170, seviye: 4,
    sayac: { ad: 'Havada', deger: (o) => o.enHava, hedef: 0.7, birim: ' sn', ondalik: true } },
  { id: 'kardanadam', ad: 'Kardan adam avı', tanim: 'Yol boyunca bekleyenler var.', hedef: "Tam İniş'te 2 kardan adam devir ve bitir", mod: 'tam', odul: 190, seviye: 5,
    sayac: { ad: 'Kardan adam', deger: (o) => o.kardanadam, hedef: 2 } },
  { id: 'zincir', ad: 'Kopmayan zincir', tanim: 'Bir hareket biterken öbürü başlasın.', hedef: "Tam İniş'te 15 halkalık zincir kur ve bitir", mod: 'tam', odul: 220, seviye: 5,
    sayac: { ad: 'Zincir', deger: (o) => o.enKombo, hedef: 15 } },
  { id: 'dedeyolu', ad: 'Dedenin yolu', tanim: 'Kaygan kar, tek hak, bütün dağ.', hedef: "Tam İniş'i kazasız bitir, kabini 15 sn farkla geç", mod: 'tam', kural: { tutus: 0.8 }, gok: 'kutup', odul: 300, seviye: 6,
    kazasiz: true, fark: 15 },
];

function gecilenler(): Set<string> {
  const l = nesne(kayitOku('sinav')).gecilen;
  return new Set(Array.isArray(l) ? l.filter((x): x is string => typeof x === 'string') : []);
}
/** Sıra sıra açılır: öncekini geçmeden sonraki kapalı */
function kur(i: number, g: Set<string>, seviye = Infinity): Sinav {
  const t = SINAVLAR[i], gecildi = g.has(t.id);
  return {
    id: t.id, ad: t.ad, tanim: t.tanim, hedef: t.hedef, mod: t.mod, kural: { ...OLAGAN, ...t.kural }, gok: t.gok, odul: t.odul,
    gecildi, acik: gecildi || ((i === 0 || g.has(SINAVLAR[i - 1].id)) && seviye >= t.seviye),
  };
}
export function sinavlar(seviye: number): Sinav[] { const g = gecilenler(); return SINAVLAR.map((_, i) => kur(i, g, seviye)); }
/** Seviye şartına bakmaz; o listede (sinavlar) uygulanır */
export function sinavBul(id: string): Sinav | undefined { const i = SINAVLAR.findIndex((t) => t.id === id); return i < 0 ? undefined : kur(i, gecilenler()); }

/** Biten koşuyu işler. Yalnız ilk geçişte true döner: ödül bir kez verilir. */
export function sinavIsle(id: string, o: KosuOzeti): boolean {
  const i = SINAVLAR.findIndex((t) => t.id === id), t = SINAVLAR[i], g = gecilenler();
  if (!t || g.has(id) || !kur(i, g).acik || !o.bitti || o.gunluk || o.mod !== t.mod) return false;
  if ((t.kazasiz && o.kaza > 0) || (t.fark !== undefined && !(o.fark >= t.fark)) || (t.sayac && !(t.sayac.deger(o) >= t.sayac.hedef))) return false;
  kayitYaz('sinav', { gecilen: [...g, id] });
  return true;
}
/** Sürüş sırasında gösterilen sayaç */
export function sinavIlerleme(id: string, o: KosuOzeti): string {
  const t = SINAVLAR.find((x) => x.id === id);
  if (!t) return '';
  const kaza = t.kazasiz ? (o.kaza ? `Kaza ${o.kaza}: baştan dene` : 'Kaza yok') : '';
  if (!t.sayac) return kaza || 'Kabinle yarış';
  const { ad, deger, hedef, birim = '', ondalik } = t.sayac;
  // Aşağı yuvarlanır: sayaç dolmadan dolmuş görünmesin
  const yaz = (v: number) => (ondalik ? (Math.floor(v * 10 + 1e-9) / 10).toFixed(1).replace('.', ',') : String(Math.floor(v)));
  return `${ad} ${yaz(Math.min(deger(o), hedef))}/${yaz(hedef)}${birim}`;
}
