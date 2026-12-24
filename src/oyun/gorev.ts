import type { Gorev, GorevSonuc, KosuOzeti, SeviyeDurum, YarisModu } from '../contracts/ilerleme';
import type { NesneTuru } from '../contracts/types';
import { rng } from '../core/rng';
import { kayitOku, kayitYaz, nesne, sayi } from '../ui/kayit';
import { bugun } from './gunluk';
import type { Ozet } from './ozet';

const AD = ['Çaylak', 'Kar yoğuran', 'Virajcı', 'Kestirmeci', 'Yokuş kurdu', 'Fırtına', 'Teleferik düşmanı', 'Yadigârın sahibi'];
/** Seviyelerin başladığı toplam XP; liste bitince her seviye SON_BOY kadar sürer */
const ESIK_XP = [0, 80, 250, 560, 1050, 1700, 2450, 3200], SON_BOY = 1000;
const BASLANGIC_XP = 30; // görev bitmese de her iniş bir şey kazandırır
const XP_TAVAN = 1e7;
/** Yeni oyuncu henüz kaymayı bilmeden de bitirebileceği görevlerle başlar */
const ILK = ['t-jeton30', 'b-bitir3', 'z-temiz'];

type Zorluk = 1 | 2 | 3;
export interface Sablon {
  id: string; tur: string; kapsam: 0 | 1 | 2; // yuva: 0 tek iniş, 1 birikimli, 2 bölüme özel
  metin: string; hedef: number; zorluk: Zorluk; seviye: number; xp: number; jeton: number;
  mod?: readonly YarisModu[]; say(o: Ozet): number;
}
const XP = { 1: 40, 2: 70, 3: 120 } as const;
type Say = (o: Ozet) => number;
const g = (kapsam: 0 | 1 | 2, id: string, tur: string, zorluk: Zorluk, jeton: number, hedef: number, metin: string, say: Say, seviye = 1, mod?: readonly YarisModu[]): Sablon =>
  ({ id, tur, kapsam, metin, hedef, zorluk, seviye, xp: XP[zorluk], jeton, say, mod });

const jeton: Say = (o) => o.jeton, yakin: Say = (o) => o.yakin, kayma: Say = (o) => o.kayma, turbo: Say = (o) => o.turbo[0] + o.turbo[1] + o.turbo[2];
const guclu: Say = (o) => o.turbo[1] + o.turbo[2], tam3: Say = (o) => o.turbo[2], numara: Say = (o) => o.numara, adam: Say = (o) => o.kardanadam;
const hiz: Say = (o) => o.enHiz * 3.6, temiz: Say = (o) => +(o.bitti && !o.kaza), kabin: Say = (o) => +(o.bitti && o.kazandi), bitir: Say = (o) => +o.bitti;
/** Verilen türden engellerin kıl payı sayısı */
const sv = (...t: NesneTuru[]): Say => (o) => t.reduce((a, k) => a + (o.yakinTur?.[k] ?? 0), 0);

const Z = ['zirve'] as const, O = ['orman'] as const, K = ['koy'] as const, S = ['sehir'] as const;

export const SABLONLAR: readonly Sablon[] = [
  // --- Tek inişte ---
  g(0, 't-jeton30', 'jeton', 1, 20, 20, 'Tek inişte 20 jeton topla', jeton),
  g(0, 't-jeton50', 'jeton', 2, 40, 50, 'Tek inişte 50 jeton topla', jeton),
  g(0, 't-jeton75', 'jeton', 3, 70, 75, 'Tek inişte 75 jeton: cepler dolsun', jeton, 4),
  g(0, 't-yakin3', 'yakin', 1, 20, 3, 'Tek inişte 3 engeli kıl payı geç', yakin),
  g(0, 't-yakin7', 'yakin', 2, 45, 7, 'Tek inişte 7 kıl payı. Boya kalsın', yakin, 2),
  g(0, 't-yakin12', 'yakin', 3, 75, 12, 'Tek inişte 12 kıl payı. Annen görmesin', yakin, 5),
  g(0, 't-kayma4', 'kayma', 1, 15, 4, 'Tek inişte toplam 4 saniye kay', kayma),
  g(0, 't-kayma10', 'kayma', 2, 40, 10, 'Tek inişte 10 saniye yan yan git', kayma, 2),
  g(0, 't-turbo3', 'turbo', 1, 25, 3, 'Tek inişte 3 kez turbo ateşle', turbo),
  g(0, 't-guclu2', 'turbo', 2, 45, 2, 'Kaymayı uzat: 2 kez güçlü turbo al', guclu, 3),
  g(0, 't-tam3', 'turbo', 3, 70, 1, 'Sabret, 3. kademe turboyu patlat', tam3, 4),
  g(0, 't-kombo5', 'kombo', 1, 20, 5, '5 halkalık zincir kur', (o) => o.enKombo),
  g(0, 't-kombo12', 'kombo', 2, 45, 12, 'Zinciri koparmadan 12 halka yap', (o) => o.enKombo, 3),
  g(0, 't-kombo20', 'kombo', 3, 80, 20, '20 halkalık zincir. Nefes almak yok', (o) => o.enKombo, 5),
  g(0, 't-puan3', 'puan', 1, 20, 2500, 'Tek inişte 2500 puan yap', (o) => o.puan),
  g(0, 't-puan8', 'puan', 2, 45, 8000, 'Tek inişte 8000 puan yap', (o) => o.puan, 3),
  g(0, 't-hiz65', 'hiz', 1, 15, 65, 'Saatte 65 kilometreyi gör', hiz),
  g(0, 't-hiz80', 'hiz', 2, 40, 80, 'Saatte 80 kilometre. Bere sende kalsın', hiz, 2),
  g(0, 't-hiz90', 'hiz', 3, 70, 85, 'Saatte 85 kilometreye çık', hiz, 5),
  g(0, 't-adam2', 'adam', 2, 35, 2, 'Tek inişte iki kardan adam devir', adam),
  g(0, 't-numara1', 'numara', 2, 50, 1, 'Havada bir tam tur at', numara, 3),
  g(0, 't-numara3', 'numara', 3, 80, 3, 'Tek inişte 3 tur at, başın dönsün', numara, 5),
  g(0, 't-hava', 'hava', 2, 40, 1, 'Tek atlayışta 0,8 saniye havada kal', (o) => +(o.enHava >= 0.8), 3),
  g(0, 't-temizkabin', 'temiz', 3, 80, 1, 'Kazasız in, kabini de geç', (o) => temiz(o) * kabin(o), 4),

  // --- Birikimli ---
  g(1, 'b-jeton100', 'jeton', 1, 20, 100, 'Toplam 100 jeton topla', jeton),
  g(1, 'b-jeton400', 'jeton', 2, 45, 400, 'Toplam 400 jeton biriktir', jeton, 3),
  g(1, 'b-jeton1000', 'jeton', 3, 80, 1000, 'Toplam 1000 jeton. Dede gurur duyar', jeton, 5),
  g(1, 'b-yakin10', 'yakin', 1, 25, 10, 'Toplam 10 kıl payı yap', yakin),
  g(1, 'b-yakin40', 'yakin', 2, 50, 40, 'Toplam 40 engeli sıyırıp geç', yakin, 3),
  g(1, 'b-kayma20', 'kayma', 1, 20, 20, 'Toplam 20 saniye kay', kayma),
  g(1, 'b-kayma90', 'kayma', 2, 50, 90, 'Toplam 90 saniye kay, kar cilalansın', kayma, 3),
  g(1, 'b-turbo10', 'turbo', 1, 25, 10, 'Toplam 10 turbo ateşle', turbo),
  g(1, 'b-turbo40', 'turbo', 2, 50, 40, 'Toplam 40 turbo ateşle', turbo, 3),
  g(1, 'b-tam8', 'turbo', 3, 75, 8, 'Toplam 8 kez 3. kademe turbo al', tam3, 5),
  g(1, 'b-bitir3', 'bitir', 1, 25, 3, '3 inişi sonuna kadar götür', bitir),
  g(1, 'b-bitir10', 'bitir', 2, 50, 10, '10 iniş tamamla', bitir, 3),
  g(1, 'b-temiz3', 'temiz', 2, 50, 3, '3 inişi kazasız bitir', temiz, 2),
  g(1, 'b-kabin3', 'kabin', 2, 45, 3, 'Kabini 3 kez geride bırak', kabin, 2),
  g(1, 'b-kabin10', 'kabin', 3, 80, 10, 'Kabini 10 kez geç. Teleferik küssün', kabin, 5),
  g(1, 'b-adam6', 'adam', 1, 25, 6, 'Toplam 6 kardan adam devir', adam),
  g(1, 'b-adam20', 'adam', 2, 50, 20, '20 kardan adam devir. Şikâyet var', adam, 3),
  g(1, 'b-numara8', 'numara', 2, 50, 8, 'Havada toplam 8 tur at', numara, 3),
  g(1, 'b-hava10', 'hava', 2, 40, 10, 'Toplam 10 saniye havada kal', (o) => o.hava, 3),
  g(1, 'b-kapan90', 'kapan', 1, 20, 90, 'Toplam 90 saniye kapanarak git', (o) => o.kapan),
  g(1, 'b-puan50', 'puan', 2, 45, 30000, 'Toplam 30000 puan topla', (o) => o.puan, 2),

  // --- Bölüme özel ---
  g(2, 'z-temiz', 'temiz', 1, 25, 1, 'Zirveyi kazasız bitir', temiz, 1, Z),
  g(2, 'z-jeton', 'jeton', 1, 20, 22, 'Zirvede 22 jeton topla', jeton, 1, Z),
  g(2, 'z-kaya', 'yakin', 2, 40, 2, 'Zirvede 2 kayayı kıl payı geç', sv('kaya'), 2, Z),
  g(2, 'z-kapan', 'kapan', 1, 20, 30, 'Zirvede 30 saniye kapanarak git', (o) => o.kapan, 1, Z),
  g(2, 'z-kabin', 'kabin', 2, 45, 1, 'Zirveden kabinden önce in', kabin, 2, Z),
  g(2, 'o-temiz', 'temiz', 2, 40, 1, 'Ormanı kazasız bitir, ağaçlar sağ kalsın', temiz, 1, O),
  g(2, 'o-yakin', 'yakin', 2, 45, 2, 'Ormanda 2 engeli kıl payı geç', yakin, 2, O),
  g(2, 'o-turbo', 'turbo', 1, 25, 4, 'Ormanda 4 turbo ateşle', turbo, 1, O),
  g(2, 'o-kayma', 'kayma', 2, 40, 8, 'Ormanda 8 saniye kayarak virajları süpür', kayma, 2, O),
  g(2, 'o-kabin', 'kabin', 2, 45, 1, 'Ormanda kabini geride bırak', kabin, 2, O),
  g(2, 'k-traktor', 'traktor', 2, 45, 1, 'Traktörü geçerken kapan', (o) => o.traktorKapan ?? 0, 2, ['koy', 'tam']),
  g(2, 'k-duvar', 'yakin', 2, 40, 3, 'Köyde 3 kez çiti ya da duvarı sıyır geç', sv('cit', 'tasduvar'), 2, K),
  g(2, 'k-temiz', 'temiz', 2, 40, 1, 'Köy yolunu kazasız bitir', temiz, 1, K),
  g(2, 'k-kayma', 'kayma', 1, 25, 3, 'Köy yolunda 3 saniye kay', kayma, 1, K),
  g(2, 'k-kombo', 'kombo', 2, 45, 8, 'Köyde 8 halkalık zincir kur', (o) => o.enKombo, 3, K),
  g(2, 's-araba', 'yakin', 2, 45, 2, 'Şehirde 2 park etmiş arabayı sıyır', sv('araba'), 2, S),
  g(2, 's-tezgah', 'tezgah', 2, 40, 1, 'Pazarda bir tezgâhın dibinden geç', sv('tezgah'), 2, S),
  g(2, 's-temiz', 'temiz', 2, 40, 1, 'Şehri kazasız bitir', temiz, 1, S),
  g(2, 's-jeton', 'jeton', 1, 20, 25, 'Şehirde 25 jeton topla', jeton, 1, S),
  g(2, 's-kabin', 'kabin', 2, 45, 1, 'Şehirde istasyona kabinden önce var', kabin, 2, S),
  g(2, 'tam-bitir', 'bitir', 2, 50, 1, "Tam İniş'i baştan sona bitir", bitir, 2, ['tam']),
  g(2, 'tam-temiz', 'temiz', 3, 80, 1, "Tam İniş'i kazasız bitir", temiz, 5, ['tam']),
];
const BUL = new Map(SABLONLAR.map((s) => [s.id, s]));

/** Seviyeye göre istenen zorluk aralığı: başta kolay, sonra bedava görev yok */
const aralik = (no: number): readonly [number, number] => (no < 3 ? [1, 1] : no < 5 ? [1, 2] : no < 7 ? [1, 3] : [2, 3]);

export function seviyeDurum(xp: number): SeviyeDurum {
  let no = 1; while (xp >= seviyeEsigi(no + 1)) no++;
  return { no, ad: AD[Math.min(AD.length - 1, no - 1)], xp, alt: seviyeEsigi(no), ust: seviyeEsigi(no + 1) };
}
function seviyeEsigi(no: number) { const n = ESIK_XP.length; return no <= n ? ESIK_XP[no - 1] : ESIK_XP[n - 1] + (no - n) * SON_BOY; }

interface Yuva { id: string; ilerleme: number }
/** Üç etkin görev, XP ve seviye. Kendi kaydını tutar. */
export class GorevDefteri {
  private xp: number; private sayac: number; private yuva: Yuva[] = []; /** son ücretsiz değişimin günü */ private degisim: string;
  constructor() {
    const k = nesne(kayitOku('gorev')), l = Array.isArray(k.aktif) ? k.aktif : ILK.map((id) => ({ id }));
    this.xp = Math.min(XP_TAVAN, sayi(k.xp, 0)); this.sayac = Math.floor(sayi(k.sayac, 0)) % 1e9;
    this.degisim = typeof k.degisim === 'string' ? k.degisim : '';
    // Önce sağlam kayıtlar yerine oturur; boşlar sonra onlarla çakışmadan seçilir
    for (let i = 0; i < 3; i++) {
      const y = nesne(l[i]), s = BUL.get(y.id as string);
      if (s && s.kapsam === i && !this.yuva.some((x) => x && BUL.get(x.id)!.tur === s.tur)) this.yuva[i] = { id: s.id, ilerleme: Math.min(s.hedef, Math.floor(sayi(y.ilerleme, 0))) };
    }
    for (let i = 0; i < 3; i++) if (!this.yuva[i]) this.yuva[i] = this.sec(i);
  }
  private sec(i: number, biten?: string, kacin?: string): Yuva {
    const no = this.seviye().no, [az, cok] = aralik(no), turler = this.yuva.filter((y, j) => y && j !== i).map((y) => BUL.get(y.id)!.tur);
    const uygun = SABLONLAR.filter((s) => s.kapsam === i && s.seviye <= no && s.id !== biten && !turler.includes(s.tur));
    // Değiştirilen görevin türü, başka aday varken geri gelmez
    const baska = uygun.filter((s) => s.tur !== kacin), a = baska.length ? baska : uygun;
    const denk = a.filter((s) => s.zorluk >= az && s.zorluk <= cok), l = denk.length ? denk : a;
    return { id: l[Math.floor(rng(1974 + this.sayac++ * 7919)() * l.length)].id, ilerleme: 0 };
  }
  private gorev(y: Yuva): Gorev { const s = BUL.get(y.id)!; return { id: s.id, metin: s.metin, ilerleme: y.ilerleme, hedef: s.hedef, xp: s.xp, jeton: s.jeton }; }
  aktif(): Gorev[] { return this.yuva.map((y) => this.gorev(y)); }
  seviye(): SeviyeDurum { return seviyeDurum(this.xp); }
  private kaydet() { kayitYaz('gorev', { xp: this.xp, sayac: this.sayac, aktif: this.yuva, degisim: this.degisim }); }
  degisebilir(gun = bugun()): boolean { return this.degisim !== gun; }
  /** Günde bir kez bedava: yuvadaki görev yenisiyle değişir, ilerlemesi gider */
  degistir(i: number, gun = bugun()): boolean {
    const y = this.yuva[i];
    if (!y || !this.degisebilir(gun)) return false;
    this.yuva[i] = this.sec(i, y.id, BUL.get(y.id)!.tur); this.degisim = gun; this.kaydet();
    return true;
  }
  /** Koşuyu işler, biten görevin yerine yenisini koyar, kaydeder */
  isle(o: KosuOzeti): GorevSonuc {
    const once = this.seviye().no, biten: Gorev[] = [], bitenYuva: number[] = []; let xp = BASLANGIC_XP, jeton = 0;
    this.yuva.forEach((y, i) => {
      const s = BUL.get(y.id)!;
      if (s.mod && !s.mod.includes(o.mod)) return;
      const v = Math.floor(sayi(s.say(o as Ozet), 0));
      // Tek inişlik görevlerde en iyi deneme görünür, birikimliler toplanır
      y.ilerleme = Math.min(s.hedef, s.kapsam === 1 ? y.ilerleme + v : Math.max(y.ilerleme, v));
      if (y.ilerleme >= s.hedef) { biten.push(this.gorev(y)); bitenYuva.push(i); xp += s.xp; jeton += s.jeton; }
    });
    this.xp = Math.min(XP_TAVAN, this.xp + xp);
    for (const i of bitenYuva) this.yuva[i] = this.sec(i, this.yuva[i].id);
    this.kaydet();
    return { biten, aktif: this.aktif(), xp, jeton, seviyeOnce: once, seviyeSonra: this.seviye().no };
  }
}
