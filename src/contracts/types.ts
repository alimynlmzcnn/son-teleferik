/**
 * Ortak sözleşmeler. Bu dosya yönetmen onayı olmadan değişmez.
 * Eksenler: +Y yukarı. Yön açısı h: ileri = (sin h, 0, -cos h), sağ = (cos h, 0, sin h). Pozitif h sağa döner.
 * s = parkur başından itibaren metre (0..TOPLAM), u = merkez çizgisinden sağa doğru metre.
 */
export type BolumId = 'zirve' | 'orman' | 'koy' | 'sehir';
export type Yuzey = 'ezilmis' | 'sehirkari' | 'incekar' | 'camur' | 'buz' | 'derin' | 'tas';

export interface Girdi {
  yon: number; // -1 sol .. 1 sağ
  kapan: boolean;
  kay: boolean;
  fren: boolean;
}

export type KazaTuru = 'carpma' | 'yoldan' | 'inis';

/** Simülasyonun tam durumu. Yalnızca sayı ve boolean içerir. */
export interface KizakDurum {
  t: number; // bölüm saati (sn)
  basladi: boolean;
  x: number; y: number; z: number; // kızağın zemindeki orta noktası
  hiz: number; // m/s, yüzey boyunca
  vy: number;
  hareketYonu: number; // hız vektörünün yön açısı
  burun: number; // kızak burnunun yön açısı
  yatma: number; // -1..1, 0,18 sn gecikmeli ağırlık
  kapanma: number; // 0..1
  kayma: number; // 0..1 kayma pozunun şiddeti
  kaymaYonu: number; // -1 | 0 | 1
  kaymaSuresi: number;
  havada: boolean;
  havaSuresi: number;
  egim: number; // burun yukarı pozitif, rad
  yalpa: number; // sağa yatık pozitif, rad
  yanalIvme: number; // m/s², sağa pozitif
  zorlanma: number; // 0..1, tutuş sınırına yakınlık
  s: number; u: number;
  yuzey: Yuzey;
  titresim: number; // 0..1 yüzey pürüzü
  sarj: number; // 0..3 kayarken dolan turbo şarjı; tam kısmı, bırakınca alınacak seviye
  turbo: number; // kalan turbo süresi (sn), 0 yok
  turboGuc: number; // 0..3 etkin turbonun seviyesi
  donus: number; // havadaki numaranın biriken açısı (rad, sağa pozitif); yerde 0. Çizilen durumda burun'a eklenmiştir.
  kaza: KazaTuru | null;
  bitti: boolean;
}

export type OlayTuru =
  | 'yakinGecis' | 'surtunme' | 'havalanma' | 'inis' | 'kaymaBasla' | 'kaymaBit'
  | 'kaza' | 'bitis' | 'kontrolNoktasi' | 'yuzeyDegisti'
  | 'sarj' | 'turbo' | 'turboBit' | 'numara' | 'jeton' | 'kardanadam' | 'ani';
/**
 * x,y,z: kızağın konumu; yakinGecis için geçilen engelin en yakın noktası, jeton için jetonun yeri.
 * deger: sarj ve turbo 1..3 seviye, numara tam tur sayısı (sağa pozitif), jeton değeri. no: jetonun sırası.
 */
export interface Olay { tur: OlayTuru; t: number; deger: number; x: number; y: number; z: number; ad?: NesneTuru; no?: number }

export type NesneTuru =
  | 'goknar' | 'cam' | 'cali' | 'kaya' | 'direk' | 'ev' | 'cit' | 'tasduvar' | 'odun' | 'traktor'
  | 'cesme' | 'araba' | 'lamba' | 'tezgah' | 'kasa' | 'dagevi' | 'istasyon' | 'kutuk' | 'bayrak'
  | 'camasir' | 'tabela' | 'isaret' | 'vitrin' | 'cati' | 'bariyer';

/** Dünyadaki tek nesne. y zemindir. donus: yön açısı (yukarıdaki kural; modelin önü -Z). */
export interface Yerlesim {
  tur: NesneTuru; cesit: number;
  x: number; y: number; z: number;
  donus: number; olcek: number; kar: number; // kar 0..1
  s: number; u: number;
  /** cit, tasduvar, bayrak, camasir için uzunluk; ev için cephe genişliği */
  en?: number; boy?: number; derinlik?: number; metin?: string;
}

export type Engel =
  | { sekil: 'daire'; x: number; z: number; r: number; alt: number; ust: number; tur: NesneTuru }
  | { sekil: 'kutu'; x: number; z: number; a: number; en: number; derinlik: number; alt: number; ust: number; tur: NesneTuru }
  | { sekil: 'cizgi'; ax: number; az: number; bx: number; bz: number; r: number; alt: number; ust: number; tur: NesneTuru };

export interface KabinDurum {
  s: number; x: number; y: number; z: number; yon: number; salinim: number; direkGecis: number; // 0..1 son direk geçişinin sönen darbesi
}
