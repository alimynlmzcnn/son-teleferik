import { ESYA_TURLERI, ILK_SECIM, type Esya, type EsyaTuru, type Secim } from '../contracts/ilerleme';
import { kayitOku, kayitYaz, nesne, sayi } from '../ui/kayit';

const e = (tur: EsyaTuru, id: string, ad: string, tanim: string, fiyat: number, seviye: number, ...renk: string[]): Esya => ({ id, tur, ad, tanim, fiyat, seviye, renk });
/** Kimlikler görsel modüllerle (karakter/stil.ts, karakter/bere.ts, efekt/izstil.ts, render/atmosfer.ts) ortaktır, değişmez. */
export const ESYALAR: readonly Esya[] = [
  e('boya', 'yadigar', 'Yadigâr', 'Dedenin bıraktığı gibi.', 0, 1, '#7a4a28', '#a8322a'),
  e('boya', 'nane', 'Nane', 'Bahçe kapısından artan boya.', 80, 1, '#8fd6b4', '#f4efe2'),
  e('boya', 'nar', 'Nar', 'Uzaktan bile görünür.', 80, 1, '#a3182b', '#f0c9a0'),
  e('boya', 'gece', 'Gece mavisi', 'Karanlıkta ay gibi parlar.', 130, 2, '#14233f', '#9fc2ff'),
  e('boya', 'bakir', 'Bakır kaplama', 'Ustası üç gün dövdü.', 180, 3, '#b8693a', '#f2b98a'),
  e('boya', 'yaris', 'Yarış 74', 'Kapı numarası hâlâ okunuyor.', 220, 4, '#f3f1ea', '#c8322b', '#1d3c78'),
  e('boya', 'cini', 'Çini', 'Tek tek boyandı, dikkatli kay.', 300, 5, '#f5f7f4', '#1c5fa8', '#2aa7a0'),
  e('boya', 'altin', '1974 altını', 'Madalyanın eritilmiş hâli.', 640, 8, '#d9a634', '#fff0b8'),
  e('mont', 'hardal', 'Hardal', 'Kaybolursan ilk bunu görürler.', 0, 1, '#d9a21b'),
  e('mont', 'kizil', 'Kızıl', 'Hızlı gösterir.', 80, 1, '#b8322a'),
  e('mont', 'cam', 'Çam yeşili', 'Ormanda saklanmak için.', 80, 1, '#1f5a41'),
  e('mont', 'buz', 'Buz mavisi', 'Ece bunu kıskandı.', 120, 2, '#8cc4dc'),
  e('mont', 'cizgili', 'Retro çizgili', 'Yetmişlerden kalma.', 150, 3, '#e9dcc0', '#d2622a', '#7b2d26'),
  e('mont', 'fosfor', 'Fosforlu şerit', 'Lambanın altında yanar.', 190, 4, '#20262f', '#d6ff4a'),
  e('mont', 'kilim', 'Kilim', 'Nenenin sandığından.', 260, 5, '#8f2323', '#e2b04a', '#1f3b57'),
  e('mont', 'aksam', 'Akşam güneşi', 'Zirvedeki son on dakika.', 420, 7, '#ff9a4d', '#c2476b', '#3a2d6b'),
  e('bere', 'bordo', 'Bordo bere', 'Annen ördü.', 0, 1, '#7a1f2e'),
  e('bere', 'ponpon', 'İri ponpon', 'Rüzgârda kendi yolunu seçer.', 80, 1, '#f1ede2', '#c33b2f'),
  e('bere', 'tilki', 'Tilki kulak', 'Köpekler şüpheleniyor.', 120, 2, '#d06a2a', '#fff3e2'),
  e('bere', 'kulaklik', 'Kulaklıklı şapka', 'Kabinden laf atsalar duymazsın.', 140, 3, '#5a4632', '#d8c6a6'),
  e('bere', 'kasket', 'Kemal Abi’nin kasketi', 'Ödünç verdi, geri istemedi.', 170, 3, '#4b5145'),
  e('bere', 'kask', 'Deri pilot başlığı', 'Dede bununla inmişti.', 230, 5, '#6b3e22', '#c9d6dc'),
  e('bere', 'fener', 'Madenci feneri', 'Mavi saatte işe yarar.', 280, 6, '#e0b030', '#fff6cf'),
  e('bere', 'tac', 'Buz tacı', 'Erimeden aşağı in.', 560, 8, '#cfeeff', '#8fb8ff'),
  e('iz', 'klasik', 'Klasik', 'Kar ve kızak, başka bir şey yok.', 0, 1, '#e8eef5', '#a9bdd2'),
  e('iz', 'kilim', 'Kilim izi', 'Arkanda desen kalır.', 100, 1, '#a8322a', '#e2b04a', '#1f3b57'),
  e('iz', 'kristal', 'Buz kristali', 'Bastığın yer donar.', 130, 2, '#bfe9ff', '#6fb6ff'),
  e('iz', 'altin', 'Altın tozu', 'Güneş yerde kalır.', 170, 3, '#ffd36b', '#b87a1c'),
  e('iz', 'kiraz', 'Kiraz çiçeği', 'Bahar geldi mi?', 200, 4, '#ffc4d6', '#d9587f'),
  e('iz', 'koz', 'Köz', 'Kar bunu sevmiyor.', 240, 5, '#ff7a2f', '#4a1410'),
  e('iz', 'kuzey', 'Kuzey ışığı', 'Bu dağda yalnız senin arkanda yanar.', 340, 6, '#5cf0b0', '#7a5cff'),
  e('iz', 'yildiz', 'Yıldız tozu', 'Gece bittiğinde de parlar.', 500, 8, '#fff6d8', '#8fa8ff'),
  e('gok', 'klasik', 'Son ışık', 'Her şeyin başladığı akşam.', 0, 1, '#ffb066', '#2b4a7f'),
  e('gok', 'sabah', 'Pembe sabah', 'Kimse uyanmadan.', 130, 2, '#ffb9c0', '#8fb6e8'),
  e('gok', 'sis', 'Sis denizi', 'Yolu biliyorsan sorun yok.', 180, 3, '#c9d3dc', '#7d93a8'),
  e('gok', 'dolunay', 'Dolunay', 'Kar gümüşe döner.', 240, 5, '#cfe0ff', '#101c3a'),
  e('gok', 'tipi', 'Tipi', 'Teleferik bile sallanır.', 300, 6, '#e6ebf0', '#5d6b7c'),
  e('gok', 'kutup', 'Kutup ışığı', 'Dede bir kez gördüğünü söylerdi.', 560, 8, '#4df0a8', '#6a4cff'),
];
export const esyaBul = (tur: EsyaTuru, id: string) => ESYALAR.find((x) => x.tur === tur && x.id === id);
/** Cüzdan, sahip olunanlar ve seçim. Kendi kaydını tutar. */
export class Atolye {
  jeton = 0; secim: Secim = { ...ILK_SECIM }; private sahipler = new Set<string>();
  constructor() {
    const k = nesne(kayitOku('atolye')), s = nesne(k.secim); this.jeton = Math.floor(sayi(k.jeton, 0));
    if (Array.isArray(k.sahip)) for (const x of k.sahip) if (ESYALAR.some((y) => y.tur + ':' + y.id === x)) this.sahipler.add(x as string);
    for (const t of ESYA_TURLERI) if (typeof s[t] === 'string' && this.sahip(t, s[t] as string)) this.secim[t] = s[t] as string;
  }
  sahip(tur: EsyaTuru, id: string) { return esyaBul(tur, id)?.fiyat === 0 || this.sahipler.has(tur + ':' + id); }
  durum(x: Esya, seviye: number): 'sahip' | 'alinir' | 'jetonYok' | 'seviyeYok' { return this.sahip(x.tur, x.id) ? 'sahip' : seviye < x.seviye ? 'seviyeYok' : this.jeton < x.fiyat ? 'jetonYok' : 'alinir'; }
  al(x: Esya, seviye: number): boolean { if (this.durum(x, seviye) !== 'alinir') return false; this.jeton -= x.fiyat; this.sahipler.add(x.tur + ':' + x.id); this.sec(x.tur, x.id); return true; }
  sec(tur: EsyaTuru, id: string) { if (this.sahip(tur, id)) { this.secim[tur] = id; this.kaydet(); } }
  kazan(n: number) { if (Number.isFinite(n) && n > 0) { this.jeton += Math.round(n); this.kaydet(); } }
  private kaydet() { kayitYaz('atolye', { jeton: this.jeton, sahip: [...this.sahipler], secim: this.secim }); }
}
