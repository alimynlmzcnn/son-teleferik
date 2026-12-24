import type { Rozet } from '../contracts/ek';
import type { KosuOzeti, YarisModu } from '../contracts/ilerleme';
import { BOLUMLER, TOPLAM } from '../track/parkur';
import { kayitOku, kayitYaz, nesne, sayi } from '../ui/kayit';
import { bugun } from './gunluk';

/** Rozetlerin baktığı her şey: toplamlar ve tek inişlik en iyiler, ada göre */
type Defter = Record<string, number>;
interface Sablon { id: string; ad: string; tanim: string; alan: string; hedef: number; gizli: boolean }
const r = (id: string, ad: string, tanim: string, alan: string, hedef = 1, gizli = false): Sablon => ({ id, ad, tanim, alan, hedef, gizli });

const SABLONLAR: readonly Sablon[] = [
  // --- İlkler ---
  r('ilk-inis', 'Ayağının tozuyla', 'İlk inişini tamamla', 'inis'),
  r('ilk-kabin', 'Teleferik kim?', 'Kabinden önce in', 'kabin'),
  r('ilk-turbo', 'Fişek', 'Turbo ateşle', 'turbo'),
  r('ilk-guclu', 'Sabrın sonu', '3. kademe turbo al', 'tam3'),
  r('ilk-kilpayi', 'Boyasına kadar', 'Bir engeli kıl payı geç', 'yakin'),
  r('ilk-tur', 'Fırıldak', 'Havada bir tam tur at', 'numara'),
  r('ilk-adam', 'Özür dilerim', 'Bir kardan adam devir', 'adam'),
  r('ilk-tam', 'Kapıdan kapıya', "Tam İniş'i bitir", 'tamInis'),
  // --- Birikim ---
  r('inis10', 'Alıştı bacaklar', '10 iniş tamamla', 'inis', 10),
  r('inis100', 'Yokuşun kiracısı', '100 iniş tamamla', 'inis', 100),
  r('yol50', 'Dağ taş kızak', 'Toplam 50 kilometre kay', 'yol', 50000),
  r('yol200', 'Muhtarlık ayrı', 'Toplam 200 kilometre kay', 'yol', 200000),
  r('jeton1000', 'Kumbara', 'Toplam 1000 jeton topla', 'jeton', 1000),
  r('jeton5000', 'Kasabanın zengini', 'Toplam 5000 jeton topla', 'jeton', 5000),
  r('yakin200', 'Sigortacının kâbusu', 'Toplam 200 kıl payı yap', 'yakin', 200),
  r('turbo500', 'Körük', 'Toplam 500 turbo ateşle', 'turbo', 500),
  r('kayma600', 'Yan yan yaşamak', 'Toplam 10 dakika kay', 'kayma', 600),
  r('numara100', 'Başı dönen', 'Havada toplam 100 tur at', 'numara', 100),
  r('kabin50', 'Biletsiz yolcu', 'Kabini 50 kez geride bırak', 'kabin', 50),
  r('gunluk7', 'Takvim yaprağı', 'Günün inişini 7 kez tamamla', 'gunluk', 7),
  // --- Ustalık ---
  r('tam-temiz', 'Tek çizik yok', "Tam İniş'i kazasız bitir", 'tamTemiz'),
  r('dort-temiz', 'Dört dörtlük', 'Dört bölümü de kazasız bitir', 'temizBolum', 4),
  r('halka20', 'Zincirci', '20 halkalık zincir kur', 'enKombo', 20),
  r('halka40', 'Kopmaz', '30 halkalık zincir kur', 'enKombo', 30),
  r('fark10', 'Çayı koy', 'Kabini 10 saniye farkla geç', 'enFark', 10),
  r('hiz90', 'Bere uçtu', 'Saatte 85 kilometreye çık', 'enHiz', 85),
  r('hava1', 'Kuş sayılır', 'Tek atlayışta 0,9 saniye havada kal', 'enHava', 0.9),
  r('yakin15', 'Milim milim', 'Tek inişte 15 kıl payı yap', 'enYakin', 15),
  r('tur5', 'Dönme dolap', 'Tek inişte 5 tur at', 'enNumara', 5),
  r('jeton100', 'Cepler şıngır', 'Tek inişte 100 jeton topla', 'enJeton', 100),
  // --- Gizli tuhaflıklar ---
  r('adam10', 'Kardan adam sendikası davacı', 'Toplam 10 kardan adam devir', 'adam', 10, true),
  r('sonuncu', 'Sondan birinci', 'Kabinin 30 saniye gerisinden gel', 'sonuncu', 1, true),
  r('ayni3', 'Plak takıldı', 'Aynı gün üç kez aynı sürede in', 'ayni', 3, true),
  r('jetonsuz', 'Gözü tok', 'Hiç jeton almadan in', 'jetonsuz', 1, true),
  r('kaymasiz', 'Cetvelle çizilmiş', 'Hiç kaymadan kabini geç', 'kaymasiz', 1, true),
  r('kapida', 'Kapı yüzüne kapandı', 'Kabini yarım saniyeden azla kaçır', 'kapida', 1, true),
];

const boy = (mod: YarisModu) => { const b = BOLUMLER.find((x) => x.id === mod); return b ? b.s1 - b.s0 : TOPLAM; };

/** 36 rozet. Alınan geri alınmaz. Kendi kaydını tutar. */
export class RozetDefteri {
  private d: Defter = {}; private alinan = new Set<string>();
  /** Bugünün süreleri ve kaç kez yapıldıkları */
  private gun = ''; private sureler: Record<string, number> = {};
  constructor() {
    const k = nesne(kayitOku('rozet'));
    for (const [a, v] of Object.entries(nesne(k.d))) this.d[a] = sayi(v, 0);
    for (const [a, v] of Object.entries(nesne(k.sureler))) this.sureler[a] = sayi(v, 0);
    if (typeof k.gun === 'string') this.gun = k.gun;
    if (Array.isArray(k.alinan)) for (const id of k.alinan) if (typeof id === 'string') this.alinan.add(id);
  }
  liste(): Rozet[] { return SABLONLAR.map((s) => this.rozet(s)); }
  private rozet(s: Sablon): Rozet {
    const alindi = this.alinan.has(s.id);
    return { id: s.id, ad: s.ad, tanim: s.tanim, alindi, gizli: s.gizli, ilerleme: alindi ? 1 : Math.min(1, (this.d[s.alan] ?? 0) / s.hedef) };
  }
  /** Koşuyu işler; bu koşuda alınanları döner. Yarım kalan koşu sayılmaz. */
  isle(o: KosuOzeti, gun = bugun()): Rozet[] {
    if (!o.bitti) return [];
    const d = this.d, ekle = (a: string, v: number) => { d[a] = (d[a] ?? 0) + sayi(v, 0); }, enCok = (a: string, v: number) => { d[a] = Math.max(d[a] ?? 0, sayi(v, 0)); };
    const tur = o.turbo[0] + o.turbo[1] + o.turbo[2];
    ekle('inis', 1); ekle('yol', boy(o.mod)); ekle('jeton', o.jeton); ekle('yakin', o.yakin); ekle('turbo', tur); ekle('tam3', o.turbo[2]);
    ekle('kayma', o.kayma); ekle('numara', o.numara); ekle('adam', o.kardanadam); ekle('kabin', +o.kazandi); ekle('gunluk', +o.gunluk);
    enCok('enKombo', o.enKombo); enCok('enFark', o.fark); enCok('enHiz', o.enHiz * 3.6); enCok('enHava', o.enHava);
    enCok('enYakin', o.yakin); enCok('enNumara', o.numara); enCok('enJeton', o.jeton);
    if (o.mod === 'tam') { enCok('tamInis', 1); enCok('tamTemiz', +!o.kaza); }
    else if (!o.kaza) enCok(`temiz-${o.mod}`, 1);
    d.temizBolum = BOLUMLER.filter((b) => d[`temiz-${b.id}`]).length;
    enCok('sonuncu', +(o.fark <= -30)); enCok('jetonsuz', +(o.jeton === 0)); enCok('kaymasiz', +(o.kazandi && o.kayma === 0)); enCok('kapida', +(o.fark < 0 && o.fark > -0.5));
    if (gun !== this.gun) { this.gun = gun; this.sureler = {}; }
    const a = `${o.mod}:${o.sure.toFixed(1)}`; // ekranda okunan süreyle aynı yuvarlama
    enCok('ayni', (this.sureler[a] = (this.sureler[a] ?? 0) + 1));
    const yeni = SABLONLAR.filter((s) => !this.alinan.has(s.id) && (d[s.alan] ?? 0) >= s.hedef);
    for (const s of yeni) this.alinan.add(s.id);
    kayitYaz('rozet', { d, alinan: [...this.alinan], gun: this.gun, sureler: this.sureler });
    return yeni.map((s) => this.rozet(s));
  }
}
