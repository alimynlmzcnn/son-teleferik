import type { Gorev, KosuOzeti, Madalya, SeviyeDurum, SonucEk } from '../contracts/ilerleme';
import { ESIK } from '../oyun/madalya';
import type { SonucVeri } from './index';
import { ondalik, sureYaz } from './ortak';

/** Koşunun sayacı da gelirse ipucu turboyu bilir; gelmezse genel öğüde düşer. */
export type Ek = SonucEk & { ozet?: KosuOzeti };
/** Bir kazanın bedeli (sn). Botlarla ölçüldü, 88 zorla kaza: alt çeyrek 6,7, ortanca 8,9 */
const KAZA_EN_AZ = 6.5, KAZA_ORTA = 9;
/** `Oyun.odulHesapla` ile aynı: yeni madalyanın jetonu */
const MADALYA_JETON = 25;
const YE = ['', 'Bronza', 'Gümüşe', 'Altına', 'Dedenin rekoruna'], SENIN = ['', 'bronz', 'gümüş', 'altın', 'dedenin rekoru'];

const onda = (t: number) => Math.floor(t * 10 + 1e-6);
/** Ekranda yazan iki sürenin farkı, onda bir saniye: oyuncunun kafadan çıkarmasıyla aynı sonuç */
export const araOnda = (a: number, b: number) => onda(a) - onda(b);
export const sn = (o: number) => `${Math.floor(o / 10)},${o % 10} sn`;

export function baslikBul(v: SonucVeri): string {
  const f = ondalik(v.fark);
  if (f === '0,0') return v.kazandi ? 'Kabini kıl payı geçtin' : 'Kabin kıl payı önce indi';
  return v.kazandi ? `Kabinden ${f} sn önce indin` : `Kabin ${f} sn önce indi`;
}
/** vurgu fosforlu kalemle çizilir */
export function farkBul(v: SonucVeri): { vurgu: string; soz: string } {
  const e = v.ek, gun = e?.gunluk ? 'Bugünkü' : 'En';
  if (!e) return v.rekor ? { vurgu: 'Yeni rekor', soz: '' } : { vurgu: '', soz: '' };
  if (e.enIyi === null) return { vurgu: e.gunluk ? 'Günün ilk inişi' : 'İlk iniş', soz: 'artık geçilecek bir süren var' };
  const f = araOnda(e.enIyi, v.sure);
  if (v.sure < e.enIyi) return { vurgu: e.gunluk ? 'Günün rekoru' : 'Yeni rekor', soz: f > 0 ? `öncekinden ${sn(f)} hızlı` : 'öncekinden kıl payı hızlı' };
  return { vurgu: '', soz: f === 0 ? 'En iyi sürenle aynı, bir nefes daha' : `${gun} iyin ${sureYaz(e.enIyi)}. Arada ${sn(-f)} var` };
}

export interface Hedef { soz: string; /** Bu kademenin yerinde yazan süre (onda bir sn) */ no: Madalya; kalan: number; /** ipucunda geçen kazanım; boşsa her şey alınmış */ kazanc: string }
/** Bir sonraki koşunun tek hedefi: önce meydan okuma, sonra alınmamış ilk madalya, günün inişinde kabin. */
export function hedefBul(v: SonucVeri): Hedef {
  const e = v.ek, m = e?.madalya, Y = e?.meydan, geri = Math.round(-v.fark * 10);
  let no: Madalya = 0, kalan = 0;
  if (m && m.simdi < 4) {
    no = (m.simdi + 1) as Madalya; kalan = Math.max(0, araOnda(v.sure, ESIK[v.mod][no - 1]));
    if (no === 2 && !v.kazandi && Math.abs(kalan - geri) <= 1) kalan = geri; // gümüş kabinin süresidir: başlıkla aynı sayı yazsın
  }
  if (Y) { const f = araOnda(v.sure, Y.sure); return Y.gecti ? { soz: 'Meydan okumayı kazandın', no, kalan, kazanc: '' } : { soz: f > 0 ? `Meydan okuyana ${sn(f)}` : 'Meydan okuyana kıl payı', no, kalan, kazanc: 'meydan senin' }; }
  if (no) return { soz: kalan ? `${YE[no]} ${sn(kalan)}` : `${YE[no]} kıl payı`, no, kalan, kazanc: `${SENIN[no]} senin` };
  if (m) return { soz: 'Dedenin rekoru senin', no, kalan, kazanc: '' };
  if (!v.kazandi) return { soz: geri > 0 ? `Kabini geçmene ${sn(geri)}` : 'Kabini geçmene kıl payı', no, kalan: 0, kazanc: 'kabin arkanda kalır' };
  return { soz: e?.gunluk ? 'Yarın yeni bir iniş var' : '', no, kalan, kazanc: '' };
}
const OGUT = ['Uzun virajda kaymayı üçüncü kademeye kadar tut.', 'Düzlükte kapan, rüzgâr seni tutmasın.', 'Virajı içeriden al, yol kısalır.'];
/** Hedefe götüren tek öğüt. Kaza ve erken bırakılan turbo sayısından çıkar; sira öğütleri döndürür. */
export function ogutBul(v: SonucVeri, h: Hedef, sira: number): string {
  const e = v.ek as Ek | null, Y = e?.meydan, g = e?.gunluk;
  if (Y?.gecti) return `${Y.ad || 'Rakibin'} ${sureYaz(Y.sure)} ile inmişti. Sıra onda, sen de ona yolla.`;
  if (!h.kazanc) return e?.madalya ? 'Dağda bundan hızlısı yok. Rakibin artık kendi hayaletin.' : g ? g.odul ? `${g.seri > 1 ? `${g.seri} gündür her gün indin, bugün` : 'İlk gün'} ${g.odul} jeton getirdi.` : 'Bugünün ödülü sende. Şimdi kendi sürenle yarış.' : '';
  const kalan = Y ? v.sure - Y.sure : h.no ? h.kalan / 10 : -v.fark;
  if (v.kaza) return kalan <= v.kaza * KAZA_EN_AZ ? `Kazasız inersen ${h.kazanc}.` : `Önce kazasız bir iniş: ${v.kaza === 1 ? 'kaza' : `${v.kaza} kaza`} yaklaşık ${v.kaza * KAZA_ORTA} sn tuttu.`;
  const t = e?.ozet?.turbo;
  if (t) {
    const hepsi = t[0] + t[1] + t[2], erken = hepsi - t[2];
    if (!hepsi) return 'Virajda kay, turbo dolsun, çıkışta bırak.';
    if (erken) return hepsi === 1 ? 'Turboyu erken bıraktın, üçüncü kademeyi bekle.' : `${hepsi} turbonun ${erken} tanesi erken bırakıldı, üçüncü kademeyi bekle.`;
  }
  return OGUT[sira % OGUT.length];
}

/** Yeni madalyanın jetonu; yeni değilse 0 */
export const madalyaJetonu = (e: SonucEk) => (e.madalya && e.madalya.simdi > e.madalya.once ? MADALYA_JETON * e.madalya.simdi : 0);
export const kazancBul = (e: SonucEk) => e.jeton + e.gorev.jeton + madalyaJetonu(e) + (e.gunluk?.odul ?? 0);

export interface GorevSatiri { /** bu koşuda biten; yerine simdi gelir */ biten: Gorev | null; simdi: Gorev; once: number }
/** Üç yerin her birinde ne oldu: önceki listeyle sırası sırasına karşılaştırılır. */
export function gorevSatirlari(e: SonucEk, onceki: readonly Gorev[]): GorevSatiri[] {
  const kalan = [...e.gorev.biten], l = e.gorev.aktif.map((simdi, i): GorevSatiri => {
    const o = onceki[i], b = o ? kalan.findIndex((x) => x.id === o.id) : -1;
    return b >= 0 ? { biten: kalan.splice(b, 1)[0], simdi, once: o.ilerleme } : { biten: null, simdi, once: o?.id === simdi.id ? Math.min(o.ilerleme, simdi.ilerleme) : 0 };
  });
  for (const s of l) if (!s.biten && kalan.length && s.simdi.ilerleme === 0) s.biten = kalan.shift()!;
  return l;
}
export const seviyeOran = (s: SeviyeDurum) => (s.ust > s.alt ? Math.min(1, Math.max(0, (s.xp - s.alt) / (s.ust - s.alt))) : 1);

const sozSure = (t: number) => { const o = onda(t), d = Math.floor(o / 600); return `${d ? `${d} dakika ` : ''}${Math.floor(o / 10) % 60},${o % 10} saniye`; };
/** Ekran okuyucuya tek paragraf: sayaç ve damga canlandırması ona kapalıdır */
export function okunur(yer: string, v: SonucVeri, p: { baslik: string; fark: { vurgu: string; soz: string }; madalya: string; hedef: string; ogut: string; gorev: GorevSatiri[]; seviye: string; jeton: string }): string {
  const c = (s: string) => s.replace(/ sn\b/g, ' saniye').replace(/[.\s]+$/, '');
  return [yer, p.baslik, `Süre ${sozSure(v.sure)}`, [p.fark.vurgu, p.fark.soz].filter(Boolean).join(', '), p.madalya, p.hedef, p.ogut,
    ...p.gorev.map((g) => (g.biten ? `Görev bitti: ${g.biten.metin}. Yeni görev: ${g.simdi.metin}` : `Görev: ${g.simdi.metin}, ${g.simdi.ilerleme} / ${g.simdi.hedef}`)), p.seviye, p.jeton].map(c).filter(Boolean).join('. ') + '.';
}
