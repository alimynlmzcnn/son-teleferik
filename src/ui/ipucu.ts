import './ipucu.css';
import type { KizakDurum, Olay } from '../contracts/types';
import { ayarlariOku, kayitOku, kayitYaz, nesne, sayi } from './kayit';
import { el, tusAdi, type Cocuk } from './ortak';

/** Öğretilen hareket: viraj (kay), tur (havada numara), jeton (jeton dizisi) */
type Tur = 'viraj' | 'tur' | 'jeton';
/** y: yapılan hareket sayısı, g: ipucunun gösterildiği koşu sayısı, b: artık çıkmaz */
interface Kayit { y: number; g: number; b: boolean }
type Kayitlar = Record<Tur, Kayit>;

const YAPILDI = 2; // bu kadar hareket yapılınca ipucu biter
const SUSMA = 3; // bu kadar koşu gösterilip hareket yapılmazsa ipucu susar
const GOSTER = 3.6; // sn, balonun ekranda kalma süresi (oyun saatiyle ölçülür)
const VIRAJ_SURE = 1.2; // sn, kesintisiz viraj süresi
const VIRAJ_YATMA = 0.5; // |yatma| eşiği: belirgin yatık viraj
const VIRAJ_HIZ = 12; // m/s, altındaki hızda viraj sayılmaz
const TUR_HAVA = 0.35; // sn, havada bu kadar kalınca numara ipucu çıkar

function kayitlariOku(): Kayitlar {
  const k = nesne(kayitOku('ipucu'));
  const bir = (t: Tur): Kayit => {
    const r = nesne(k[t]);
    return { y: sayi(r.y, 0), g: sayi(r.g, 0), b: r.b === true };
  };
  return { viraj: bir('viraj'), tur: bir('tur'), jeton: bir('jeton') };
}

/** Dokunmatikte kök .st üstünde dokunmatik sınıfı olur; kök henüz bağlı değilse klavye sayılır. */
const dokunmatikMi = (kok: HTMLElement) => kok.closest('.st')?.classList.contains('dokunmatik') === true;
/** Standart oyun kolu bağlı mı; tarayıcı kolu ancak bir tuştan sonra listeler. */
const kolBagli = () => typeof navigator !== 'undefined' && (navigator.getGamepads?.() ?? []).some((p) => p?.connected && p.mapping === 'standard');

/** Balonun içeriği. Dokunmatikte b ve i gizlenir (stil.css), bu yüzden metin tek parça kalır. */
function metin(t: Tur, kok: HTMLElement, ayar: ReturnType<typeof ayarlariOku>): Cocuk[] {
  const dok = dokunmatikMi(kok), kol = !dok && kolBagli();
  const vurgu = (s: string) => (dok ? s : el('b', '', {}, s));
  if (t === 'viraj') {
    if (dok) return ['Virajda Kay düğmesini basılı tut, doldur, bırak'];
    if (kol) return ['Virajda ', vurgu('A düğmesini'), ' basılı tut, doldur, bırak'];
    return ['Virajda ', vurgu(tusAdi(ayar.tuslar.kay[0])), ' tuşunu basılı tut, doldur, bırak'];
  }
  if (t === 'tur') {
    if (dok) return ['Havadayken ekranı sağa ya da sola kaydır, inişte puan kazan'];
    if (kol) return ['Havadayken sol çubukla tur at, inişte puan kazan'];
    return ['Havadayken ', vurgu(`${tusAdi(ayar.tuslar.sol[0])} / ${tusAdi(ayar.tuslar.sag[0])}`), ' ile tur at, inişte puan kazan'];
  }
  return ['Jeton dizisini takip et: bakır 1, gümüş 5, altın 25 puan'];
}

/** Öğrenilen ipuçları bir daha çıkmaz; her koşuda en çok bir ipucu gösterilir. */
export function ipucuKur() {
  const kok = el('p', 'st-ipucu st-ogren', { role: 'status' }); kok.hidden = true;
  let kayit = kayitlariOku();
  let kosuGosterildi = false;
  let gosterilen: Tur | null = null;
  let gosterimBitis = -1; // oyun saatiyle (d.t) gizlenme anı
  let onceki = -1; // önceki karenin oyun saati
  let simdi = 0; // son karenin oyun saati; olay anında gösterim için
  let viraj = 0; // kesintisiz viraj süresi (sn)
  let kayitDeg = false;

  const yaz = () => { if (kayitDeg) { kayitYaz('ipucu', kayit); kayitDeg = false; } };
  const gizle = () => { kok.hidden = true; gosterilen = null; };

  function goster(t: Tur) {
    const k = kayit[t];
    if (k.b || kosuGosterildi || k.y >= YAPILDI) return;
    kosuGosterildi = true;
    gosterilen = t;
    k.g++;
    if (k.g >= SUSMA && k.y < YAPILDI) k.b = true;
    kayitDeg = true; yaz();
    kok.replaceChildren(...metin(t, kok, ayarlariOku()));
    kok.hidden = false;
    gosterimBitis = simdi + GOSTER;
  }

  function yap(t: Tur) {
    const k = kayit[t];
    if (k.b) return;
    k.y++;
    if (k.y >= YAPILDI) k.b = true;
    kayitDeg = true; yaz();
    if (gosterilen === t) gizle();
  }

  return {
    kok,
    /** Her karede çağrılır. Viraj ve havadaki ipuçları burada tetiklenir. */
    guncelle(d: KizakDurum) {
      if (d.t < onceki) onceki = -1; // yeni koşu, saat geri döndü
      const dt = onceki < 0 ? 0 : Math.min(0.1, Math.max(0, d.t - onceki));
      onceki = d.t; simdi = d.t;
      if (!d.basladi || d.bitti || d.kaza) { viraj = 0; if (gosterilen) gizle(); return; }
      if (gosterilen && simdi >= gosterimBitis) gizle();
      if (!d.havada && d.kayma < 0.05 && Math.abs(d.yatma) >= VIRAJ_YATMA && d.hiz >= VIRAJ_HIZ) {
        viraj += dt;
        if (viraj >= VIRAJ_SURE) goster('viraj');
      } else viraj = 0;
      if (d.havada && d.havaSuresi >= TUR_HAVA) goster('tur');
    },
    /** Olay akışından (Kare.olaylar) gelen hareketler: kayma şarjı, numara, jeton. */
    olay(o: Olay) {
      if (o.tur === 'sarj' && o.deger === 1) yap('viraj');
      else if (o.tur === 'numara') yap('tur');
      else if (o.tur === 'jeton') { yap('jeton'); goster('jeton'); }
    },
    /** Yeni koşu: sayaçlar sıfırlanır, öğrenilenler kalır. */
    sifirla() {
      gizle();
      kosuGosterildi = false; viraj = 0; onceki = -1; gosterimBitis = -1;
      kayit = kayitlariOku();
    },
  };
}

