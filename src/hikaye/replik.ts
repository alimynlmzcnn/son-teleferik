import type { KizakDurum, Olay } from '../contracts/types';
import { rng, type Rng } from '../core/rng';
import { bolumAt, BOLUMLER, TOPLAM, yolda, type YolNokta } from '../track/parkur';
import { M } from '../ui/dil';

export type ReplikModu = 'zirve' | 'orman' | 'koy' | 'sehir' | 'tam';
/** Kare'nin bu sınıfa gereken parçası; Kare doğrudan verilebilir. */
export interface ReplikKare {
  bolumSaati: number;
  d: Pick<KizakDurum, 's' | 'hiz' | 'kaza' | 'basladi' | 'bitti'>;
  olaylar: readonly Olay[];
  /** Tavuk veya köpek yakınından geçildi. Sözleşmede olay türü yok; hayvan sistemi bunu verir. */
  hayvanYakin?: boolean;
  /** Aynı yarışın üst üste kaçıncı denemesi, 0'dan */
  tekrar?: number;
  /** Kendi hayaletine fark (sn), >0 oyuncu önde; hayalet yoksa null */
  hayalet?: number | null;
  /** Puan zinciri; verilmezse zincir sözleri susar */
  kombo?: { halka: number };
  gunluk?: boolean;
  /** O anki göğün atölye kimliği; verilmezse yalnız günün inişinin genel sözleri çıkar */
  gok?: string;
}
export interface Replik { kim: 'ece' | 'kemal'; metin: string; ms: number }

export const ARA = 8, ENCOK = 4, GOSTERIM = 2.5, ENAZ = 1.6, VIRAJ_ONCESI = 2;
/** Bu yanal ivmeyi (m/s²) aşan viraj kaymadan dönülmez: "keskin" (tasarım 5.5) */
export const KESKIN = 6;
const UZUN_KAYMA = 1; // sn
const SON = 150;
const AGAC = new Set(['goknar', 'cam']);

/** Konu başına satırlar, docs/suru/soz biçiminde ("Ece|..." ya da "Kemal|..."): yeni satırı ilgili konunun sonuna yapıştır. */
const EK = {
  kabinOnde: `
Ece|Buradan her şey minicik.
Ece|El sallıyorum, gördün mü?
Kemal|Kabin yorulmaz, haberin ola.
Ece|Camı buğuladım, adını yazdım.
Ece|Acele etme. Ya da et.`,
  denizOnde: `
Ece|Bu kızakta motor mu var?
Kemal|Vay, kabini solladı.
Ece|Tamam, etkilendim. Bir gram.
Ece|Camdan küçücük kaldın.
Kemal|Halatı suçlama, o iyi.`,
  uzunKayma: `
Ece|Kar senden imza aldı.
Kemal|O izi ben kırk yıl çizemem.
Ece|Kaydın, kaydın, bitmedin.
Ece|Pergel gibisin maşallah.
Kemal|Kızak yan gitmeyi sevmiş.`,
  ormanGiris: `
Ece|Ağaç çok, sen teksin.
Kemal|Ormanda selam ver, geç.
Ece|Çamlar seni bekliyormuş.
Kemal|Sincaplara yol ver evlat.
Ece|Göknarlara çarpma, küserler.`,
  agacYakin: `
Ece|O ağaçla tanıştınız mı?
Kemal|Kabuğunu sıyırdın neredeyse.
Ece|Kalbim ağaçta kaldı.
Ece|Dal saçımı taradı sandım.
Kemal|O çam benden yaşlı, yavaş.`,
  ormanKazasiz: `
Ece|Ağaçlar alkışlıyor bak.
Kemal|Temiz iniş. Deden gibi.
Ece|Hiç çarpmadın. Sen kimsin?
Ece|Sincap bile şaşırdı.
Kemal|Orman seni sevdi bugün.`,
  koyGiris: `
Ece|Köy uyanık, el salla.
Kemal|Muhtara selam söyle.
Ece|Burnuma gözleme kokusu geldi.
Kemal|Tavuklar alıngandır, dikkat.
Ece|Teyzeler camda, bilesin.`,
  hayvanYakin: `
Ece|Tavuk şikâyetçi olacak.
Kemal|O köpek bizim Karabaş.
Ece|Tavuk uçmayı öğrendi.
Ece|Köpeğe selam, bana da.
Kemal|Gıdaklamaya kulak asma.`,
  sehirGiris: `
Ece|Şehir! Salep kokusu!
Kemal|Kaldırım buzlu, demedi deme.
Ece|Vitrinlere bakma, sür.
Ece|Işıklar senin için sanki.
Kemal|Son düzlük yakın, toparlan.`,
  sehirGeride: `
Ece|Çayını soğutmadan gel.
Kemal|Daha bitmedi, asıl kızağa.
Ece|Yerini tutuyorum, koş.
Ece|Az kaldı, yetişirsin.
Kemal|Kabin önde ama sen inatçısın.`,
  sehirOnde: `
Ece|Kabin yavaş, sen mi uçtun?
Kemal|Frene ben basmadım, yemin.
Ece|İnince imzanı isteyeceğim.
Ece|Sana sevgiyle yuh diyorum.
Kemal|Teleferiği utandırdın.`,
  hadi: `
Ece|KOŞ!
Ece|AZ KALDI!
Kemal|BAS EVLAT!
Ece|ŞİMDİ!
Kemal|HAYDİ ASLAN!`,
  kaza: `
Ece|Kardan melek mi yaptın?
Kemal|Kar yumuşaktır. Gurur nasıl?
Ece|Bu iniş sayılır mı? Sayılır.
Kemal|Kalk evlat, kızak bekliyor.
Ece|Berene bir şey olmasın da.
Kemal|Ben buna yuvarlanma derim.
Ece|On üzerinden sekizlik takla.
Kemal|Deden de burada düşerdi.
Ece|Karla kucaklaşman bitti mi?`,
  turbo: `
Ece|Yanaklarım ensemde kaldı!
Kemal|Bıyığım kulağıma dolandı.
Ece|Sesim arkada kaldı, bekle!
Kemal|Takma dişim olsa uçmuştu.
Kemal|Dedikodu bile böyle uçmaz.
Ece|Alnın rüzgârdan ütülendi.
Kemal|Çorbaya mı yetişiyorsun?
Ece|Penguenler imza istiyor.
Kemal|Postacı olsan işe alırdım.
Ece|Gülme, dişin üşür. Gül gül!
Ece|Bu ne hız, saçım uçtu!
Kemal|Körüklü soba gibi gittin.
Ece|Kızağa roket mi taktın?
Kemal|Yadigâr gençleşti vallahi.
Ece|Vınn! Ben dedim, sen yaptın.
Ece|Kar arkandan yetişemiyor.
Kemal|Onu ben yağlamıştım, belli.
Ece|Bir daha yap, kaçırdım!`,
  jeton: `
Ece|Mıknatıs mı yuttun sen?
Kemal|Emekliliğim yerlere saçılmış.
Kemal|Maaşım yokuştan kaçmış meğer.
Kemal|Bana abi deme, ortak de.
Ece|Dağ iflasını açıkladı.
Kemal|Teleferiği alırsın bu gidişle.
Ece|Doğum günüm yaklaşıyor da...
Kemal|Vergi dairesi duymasın.
Ece|Simit de ısmarlarsın artık.
Ece|Cebin şıngırdıyor.
Kemal|Eski jetonlar! Kıymetlidir.
Ece|Salepler senden o zaman.
Kemal|Kumbara gibisin evlat.
Ece|Hepsi senin mi? Açgözlü şey.
Kemal|Onlar benim gişeden düşme.
Ece|Şıkır şıkır, ne güzel ses.
Ece|Zengin oldun, beni unutma.`,
  kardanadam: `
Ece|Adamın kafası gitti, sakin o.
Kemal|Merak etme, beyni de kardandı.
Ece|Üç toptu, şimdi otuz oldu.
Kemal|Atkısını kurtar, o benimdi.
Ece|Tanık havuç, konuşacak.
Kemal|Muhtarlığa aday olacaktı.
Ece|O sadece sarılmak istemişti.
Kemal|Zaten bahara çıkmazdı.
Kemal|Bir dakika saygı. Yeter, sür.
Ece|Kardan adam sana küstü.
Kemal|Onu sabah ben yapmıştım.
Ece|Havuç uçtu! HAVUÇ!
Kemal|Geçmiş olsun kardan bey.
Ece|Burnu bende, merak etme.
Kemal|Yenisini yaparız, üzülme.
Ece|Bir selam verseydin bari.
Ece|Kar topu oldu garibim.`,
  numara: `
Ece|Martı mısın, kızak mısın?
Kemal|Muhtar uçan cisim bildirdi.
Kemal|Havaya da bilet keseceğim.
Kemal|Deden de dönerdi. Düşerken.
Kemal|Yadigâr kendini leylek sandı.
Kemal|Bu yaşta bana da öğret.
Ece|Telefonum cebimdeydi! Tekrar!
Kemal|Teleferik kıskançlıktan durdu.
Ece|Annen görmesin, bayılır.
Ece|Döndün mü sen az önce?
Kemal|Fırıldak gibi maşallah.
Ece|Başım döndü, seninki?
Kemal|Kızak dediğin uçmaz. Uçtu.
Ece|Onu ağır çekimde isterim.
Ece|Jüri benim: tam puan!
Kemal|Sirkten teklif gelir bak.
Ece|Bir an kuş sandım seni.`,
  zincir: `
Ece|Zincir uzadı, köy kıskandı.
Kemal|Bunu bakkala assan satılır.
Ece|Parmak bitti, çorap çıkıyor.
Kemal|Muhtar görse maaş bağlar.
Ece|Ben yapmışım gibi havalıyım.
Ece|Dur diyen olursa ısırırım.
Ece|Durmuyorsun, devam devam!
Kemal|Tespih gibi diziyorsun.
Ece|Sayamadım, çok oldu.
Kemal|Ustalık bu işte, bozma.
Ece|Nefesimi tuttum, sürdür.
Ece|Bu gidiş efsane gidiş.
Kemal|Eli alıştı bunun.`,
  zincirDustu: `
Ece|Zincir koptu, ben toplarım.
Kemal|Tespih dağıldı, sabır aynı.
Ece|Tüh! Çorabı geri giyiyorum.
Ece|Annem hâlâ sayıyor, söyleme.
Ece|Kimse görmedi. Ben hariç.
Kemal|Muhtara çaktırmayalım.
Kemal|Zincir nazlıdır, yine gelir.
Ece|Zincir gitti, sen sağlamsın.
Kemal|Yenisi örülür, kalk hele.
Ece|Ne güzel diziydi, yine yap.
Kemal|Olur öyle, kar kaypaktır.
Ece|Ben saydım, sayılır.
Ece|O seri gözümde hâlâ.
Kemal|İp koptu, usta kopmaz.`,
  hayaletGecti: `
Ece|Hayalet arkadan "pardon" dedi.
Kemal|Hayaleti de solladın, pes!
Kemal|Gölgen emeklilik istiyor.
Kemal|Öbürü hâlâ bere arıyor.
Kemal|Dünkü sen salepte kaldı.
Ece|Çarşaflıya kar sıçrattın!
Ece|Kendine nispet, bayıldım!
Ece|Eski seni geçtin!
Kemal|Dünkü çocuk geride kaldı.
Ece|Hayaletin bozuldu biraz.
Kemal|Kendini sollayan ilk sensin.
Ece|Bay bay eski Deniz!
Ece|Gölgene toz yutturdun.
Kemal|Aferin, kendini aştın.`,
  hayaletKaldi: `
Ece|Hayalet dönüp dil çıkardı.
Kemal|O hafif tabii, karnı boş.
Ece|Duvardan geçmiyor, şükür.
Ece|Az kaldı, ensesi göründü!
Kemal|Hayaletle yarış, dedenlik iş.
Ece|Sen ısın, o zaten üşümüyor.
Ece|"Böö" de, belki şaşırır.
Ece|Hayaletin hava atıyor.
Kemal|Peşine takıl, yolu biliyor.
Ece|O da sensin, yaparsın.
Kemal|Acele yok, virajda alırsın.
Ece|Öndeki sen pek havalı.
Ece|Yakala şu şeffaf ukalayı.
Kemal|Gölge kovalamak da spordur.`,
  tekrar: `
Ece|Bir daha mı? Bayıldım.
Kemal|İnat iyidir evlat.
Ece|Bu sefer olacak, hissettim.
Kemal|Teleferik bedava, rahat ol.
Ece|Salebi yine ısıttım.
Ece|Yine sen! Yine ben!
Kemal|Kızağın tabanı ısındı.
Ece|Saymıyorum. Peki, sayıyorum.
Kemal|Usta dediğin tekrar eder.`,
  gok: `
Kemal|Meteoroloji benim sol dizim.
Ece|Havayı ben seçtim, beğen.
Ece|Hava durumu: yüzde yüz sen.
Ece|Bugünün inişi, bugünün sen.
Kemal|Hava bugün başka, dikkat.
Ece|Gökyüzüne bak, sonra sür.
Kemal|Günün karı taze, tadını al.
Ece|Bugüne özel tezahürat: YUPİ!
Ece|Takvime not: efsane gün.
Kemal|Bu havayı deden severdi.`,
  gok_sabah: `
Kemal|Güneş yeni kalktı, huysuz.
Ece|Bu saatte ben hâlâ yastığım.
Kemal|Horozu bugün ben uyandırdım.
Ece|Günaydın! Kibarlığım bu kadar.
Kemal|Fırın bile daha açmadı.`,
  gok_sis: `
Kemal|Bu sisi ben sipariş etmedim.
Ece|Sen misin o, direk mi?
Kemal|Burnunu görüyorsan yeter.
Ece|El sallıyorum. Var say.
Kemal|Sisin içinde sesin kayboldu.`,
  gok_dolunay: `
Ece|Ay bile seni izlemeye gelmiş.
Kemal|Dolunay çıktı, feneri kıstım.
Ece|Ulursan duymamış gibi yaparım.
Kemal|Ay tepside börek gibi. Acıktım
Ece|Gölgen ay ışığında pek uzun.`,
  gok_tipi: `
Kemal|Buna tipi derler. Tipim kaydı.
Ece|Kaşların kardan adam olmuş.
Ece|Ağzını açma, kar doluyor.
Kemal|Bıyığım dondu, lafım kısa.
Ece|Rüzgâr lafımı alıp kaçıyor.`,
  gok_kutup: `
Ece|Gök disko açmış, davetliyiz!
Kemal|Gök yeşil. Salepte ne vardı?
Kemal|Gök yanık kalmış. Fatura kime?
Ece|Dilek tuttum: sıcak çorap.
Kemal|Deden görse şapka çıkarırdı.`,
};
/** Sayı söyleyen deneme sözleri yalnız o denemede çıkar; anahtar kaçıncı iniş olduğu. */
const SAYILI: Record<number, string> = {
  2: `
Ece|İlki ısınmaydı, anlaştık.
Kemal|Yolla tanıştın, samimi ol.`,
  3: `
Ece|Üç oldu. Ağaçlar seni tanıdı.
Kemal|Çamlar "yine o" diyor.`,
  4: `
Ece|Dört! Eldivenim bile heyecanlı
Kemal|Kızak yolu ezberledi, bırak.`,
  6: `
Ece|Altı! Sincaplar bilet aldı.
Kemal|Tabureyi çektim, izliyorum.`,
  8: `
Ece|Sekiz! Atkın yarıyı geçti.
Kemal|Sekiz iniş, sıfır çay. Olmaz.`,
  10: `
Ece|ON! Kaşıktan madalya yaptım.
Kemal|Onuncuya gözleme benden.`,
  12: `
Ece|On iki. Karla senli benlisin.
Kemal|Kabin bile adını öğrendi.`,
  14: `
Ece|Annem soruyor: hâlâ mı iniyor?
Kemal|Bu yokuş senden kira ister.`,
  16: `
Ece|On altı. Salep bitti, turşu?
Kemal|Muhtar yolu sana soracakmış.`,
  18: `
Ece|Çamlara isim verdim. Hepsine.
Kemal|Ben emekli oldum, sen hâlâ in.`,
  20: `
Ece|YİRMİ! Pastaya kızak diktim.
Kemal|Tapuyu getir, yokuş senin.
Ece|Yirmi kere "bir daha". Aşk bu.
Kemal|Heykelin kardan, idare et.`,
};
type Ad = keyof typeof EK;
export interface Soz { kim: Replik['kim']; metin: string }
const coz = (l: string): Soz => { const i = l.indexOf('|'); return { kim: l.slice(0, i) === 'Kemal' ? 'kemal' : 'ece', metin: l.slice(i + 1) }; };
export const SOZLER = Object.fromEntries((Object.keys(EK) as Ad[]).map((ad) => {
  const eski: string | readonly string[] = (M.replik as Partial<Record<string, string | readonly string[]>>)[ad] ?? [];
  return [ad, [...(typeof eski === 'string' ? [eski] : eski).map((metin): Soz => ({ kim: 'ece', metin })), ...EK[ad].trim().split('\n').map(coz)]];
})) as unknown as Record<Ad, readonly Soz[]>;
export const DENEME: Record<number, readonly Soz[]> = Object.fromEntries(Object.entries(SAYILI).map(([n, l]) => [n, l.trim().split('\n').map(coz)]));
/** Bir satır en az bu kadar koşu sonra yinelenir */
export const YINELEME = 5;
/** Oyun tepkileri yol sözlerinden seyrek: daha uzun sessizlik ister, bölüm başına sayılıdır. */
export const ARA_TEPKI = 12;
const TEPKI = new Set<Ad>(['turbo', 'jeton', 'kardanadam', 'numara', 'zincir', 'hayaletGecti', 'hayaletKaldi', 'tekrar', 'gok']);
const gokHavuzu = (gok?: string) => (gok && `gok_${gok}` in EK ? (`gok_${gok}` as Ad) : null);
interface Bekleyen { ad: Ad; son: number; oncelik: number }

const _n: YolNokta = { x: 0, y: 0, z: 0, yon: 0, egrilik: 0, en: 0 };
/** Şu anki hızla kaç saniye sonra keskin bir viraj başlıyor. Viraj içindeyken 0. */
export function keskineSure(s: number, hiz: number, ufuk = GOSTERIM + VIRAJ_ONCESI): number {
  const v = Math.max(hiz, 1);
  for (let m = 0; m <= v * ufuk; m += 2) if (v * v * Math.abs(yolda(s + m, _n).egrilik) > KESKIN) return m / v;
  return ufuk;
}

/** Ece ile Kemal Abi'nin bölüm içi mesajları (tasarım 4.3). Saf mantık: DOM, saat ve Math.random kullanmaz. */
export class ReplikYoneticisi {
  private bekleyen: Bekleyen[] = [];
  private soylenen = new Set<Ad>();
  private sayi = 0; private sonT = -1e9; private bolum = ''; private bolumT = 0; private sonKazaT = 0;
  private onde: boolean | null = null; private kazada = false; private r: Rng;
  private kosu = 0; private konustu = false; private soyKosu = new Map<string, number>();
  private tepki = 0; private bas = true; private jetonN = 0; private jetonT = 0; private halka = 0; private kopan = 0; private gecti: boolean | null = null;
  constructor(tohum = 1) { this.r = rng(tohum); }

  /** Yeni koşu. Söylenen satırlar hatırlanır, böylece yakın koşularda yinelenmez. */
  sifirla() {
    if (this.konustu) { this.kosu++; this.konustu = false; }
    this.tepki = this.jetonN = this.jetonT = this.halka = this.kopan = 0; this.bas = true; this.gecti = null;
    this.bekleyen.length = 0; this.soylenen.clear(); this.sayi = 0; this.sonT = -1e9; this.bolum = ''; this.bolumT = this.sonKazaT = 0; this.onde = null; this.kazada = false;
  }
  private ekle(ad: Ad, simdi: number, omur: number, oncelik = 1) {
    if (ad !== 'kaza' && this.soylenen.has(ad)) return;
    const b = this.bekleyen.find((x) => x.ad === ad);
    if (b) b.son = simdi + omur; else this.bekleyen.push({ ad, son: simdi + omur, oncelik });
  }

  /** @param fark sn, >0 oyuncu önde */
  guncelle(k: ReplikKare, fark: number, mod: ReplikModu): Replik | null {
    const t = k.bolumSaati, d = k.d;
    if (!d.basladi || d.bitti) return null;
    if (t < this.sonT - 1 || t < this.bolumT) this.sifirla(); // saat geri sardı: yeni koşu
    const b = bolumAt(d.s).id, bitis = mod === 'tam' ? TOPLAM : BOLUMLER.find((x) => x.id === mod)!.s1, kalan = bitis - d.s;
    if (b !== this.bolum) {
      this.bolum = b; this.bolumT = t; this.sayi = this.tepki = 0; this.bekleyen.length = 0;
      if (b === 'orman') this.ekle('ormanGiris', t, 9, 3); else if (b === 'koy') this.ekle('koyGiris', t, 12, 3); else if (b === 'sehir') this.ekle('sehirGiris', t, 12, 3);
    }
    // Kaza
    if (d.kaza && !this.kazada) { this.sonKazaT = t; this.bekleyen.length = 0; this.kopan = this.halka; this.ekle('kaza', t, 4, 5); }
    this.kazada = !!d.kaza; if (this.kazada) this.sonKazaT = t;

    for (const o of k.olaylar) {
      if (o.tur === 'kaymaBit' && o.deger >= UZUN_KAYMA) this.ekle('uzunKayma', t, 4, 2);
      else if (o.tur === 'yakinGecis' && b === 'orman' && o.ad && AGAC.has(o.ad)) this.ekle('agacYakin', t, 4, 2);
      else if (o.tur === 'turbo' && o.deger >= 2) this.ekle('turbo', t, 3, o.deger >= 3 ? 1.8 : 1.2);
      else if (o.tur === 'numara') this.ekle('numara', t, 4, 2.5);
      else if (o.tur === 'kardanadam') this.ekle('kardanadam', t, 4, 2.4);
      else if (o.tur === 'jeton') {
        this.jetonN = t - this.jetonT < 1.5 ? this.jetonN + 1 : 1; this.jetonT = t;
        if (this.jetonN === 7 || o.deger >= 25) this.ekle('jeton', t, 4, 1.5);
      }
    }
    const halka = k.kombo?.halka ?? 0;
    if (halka >= 6 && this.halka < 6) this.ekle('zincir', t, 4, 1.6);
    this.halka = halka;
    // Deneme ve günün sözü koşunun başında; ilk üç denemeden sonra iki denemede bir
    if (this.bas) {
      this.bas = false; const n = k.tekrar ?? 0;
      if (n > 0 && (n <= 3 || n % 2 === 1)) this.ekle('tekrar', t, 6, 3.4); else if (k.gunluk || gokHavuzu(k.gok)) this.ekle('gok', t, 6, 3.4);
    }
    if (k.hayalet != null && !d.kaza) {
      const g = k.hayalet > 0.3 ? true : k.hayalet < -0.3 ? false : this.gecti;
      if (g === true && this.gecti === false) { this.dusur('hayaletKaldi'); this.ekle('hayaletGecti', t, 6, 2.2); }
      this.gecti = g;
      if (k.hayalet < -1.5 && t - this.bolumT > 20) this.ekle('hayaletKaldi', t, 1, 0.8);
    }
    if (b === 'koy' && k.hayvanYakin) this.ekle('hayvanYakin', t, 4, 4);
    if (b === 'orman' && t - Math.max(this.bolumT, this.sonKazaT) >= 20) this.ekle('ormanKazasiz', t, 6);
    // Öne geçme: 0,3 sn'lik ölü bant titremeyi yutar. İlk belirlenen taraf geçiş sayılmaz.
    const yan = fark > 0.3 ? true : fark < -0.3 ? false : this.onde;
    if (yan !== null && yan !== this.onde) { if (b === 'zirve' && this.onde !== null) { this.dusur('denizOnde', 'kabinOnde'); this.ekle(yan ? 'denizOnde' : 'kabinOnde', t, 6, 2); } this.onde = yan; }
    if (b === 'sehir' && t - this.bolumT > ARA && Math.abs(fark) > 0.3) { this.dusur('sehirOnde', 'sehirGeride'); this.ekle(fark > 0 ? 'sehirOnde' : 'sehirGeride', t, 1); }
    // Son 150 m için hem yer hem 8 sn sessizlik ayrılır.
    const sonda = kalan <= SON, yaklasti = kalan <= SON + d.hiz * ARA && Math.abs(fark) < 3;
    this.dusur('hadi');
    if (sonda && Math.abs(fark) < 2) this.ekle('hadi', t, 1, 9);

    if (!this.bekleyen.length) return null;
    this.bekleyen = this.bekleyen.filter((x) => x.son >= t);
    if (t - this.sonT < ARA || this.sayi >= ENCOK) return null;
    let s: Bekleyen | null = null;
    for (const x of this.bekleyen) {
      if (this.kazada !== (x.ad === 'kaza')) continue;
      if (TEPKI.has(x.ad) && (t - this.sonT < ARA_TEPKI || this.tepki >= (mod === 'tam' ? 1 : 2))) continue;
      if (x.ad !== 'hadi' && (yaklasti || (this.sayi >= ENCOK - 1 && bitis <= BOLUMLER.find((q) => q.id === b)!.s1))) continue;
      if (!s || x.oncelik > s.oncelik) s = x;
    }
    if (!s) return null;
    // Balon, keskin virajdan 2 sn önce kapanmış olmalı. Kazada yol akmaz.
    const sure = this.kazada ? GOSTERIM : Math.min(GOSTERIM, keskineSure(d.s, d.hiz) - VIRAJ_ONCESI);
    if (sure < (s.ad === 'hadi' ? 0.8 : ENAZ)) return null;
    // Kopan uzun zincir, kaza sözünün yerini alır: söz sayısı artmaz.
    const gok = s.ad === 'gok' ? gokHavuzu(k.gok) : null, sayili = s.ad === 'tekrar' ? DENEME[(k.tekrar ?? 0) + 1] : undefined;
    const soz = (sayili && this.sec('tekrar', sayili)) || (gok && this.sec(gok)) || this.sec(s.ad === 'kaza' && this.kopan >= 4 ? 'zincirDustu' : s.ad);
    if (s.ad !== 'kaza') this.soylenen.add(s.ad);
    this.dusur(s.ad);
    if (!soz) return null;
    if (TEPKI.has(s.ad)) this.tepki++;
    this.soyKosu.set(soz.metin, this.kosu); this.konustu = true; this.sayi++; this.sonT = t;
    return { kim: soz.kim, metin: soz.metin, ms: Math.round(sure * 1000) };
  }
  /** En uzun süredir söylenmeyen; kaza sözleri uygunlar arasından rastgele. Hepsi yeni söylendiyse susar. */
  private sec(ad: Ad, havuz = SOZLER[ad]): Soz | null {
    let en = 0, n = 0, soz: Soz | null = null;
    for (const x of havuz) {
      const k = this.soyKosu.get(x.metin) ?? -1e9;
      if (k > this.kosu - YINELEME) continue;
      if (ad === 'kaza') { if (this.r() * ++n < 1) soz = x; } else if (!soz || k < en) { soz = x; en = k; }
    }
    return soz;
  }
  private dusur(...ad: Ad[]) { for (let i = this.bekleyen.length - 1; i >= 0; i--) if (ad.includes(this.bekleyen[i].ad)) this.bekleyen.splice(i, 1); }
}
