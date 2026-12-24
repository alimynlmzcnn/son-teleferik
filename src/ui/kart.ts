import { M } from './dil';
import type { BolumId } from '../contracts/types';
import type { SonucVeri } from './index';
import { ondalik, sureYaz } from './ortak';
import { BOLUMLER, TOPLAM, yolda } from '../track/parkur';

/** Paylaşılacak sonuç kartı (1200×630 PNG). Çizilemezse null. Ad, kişisel veri ya da ağ isteği içermez. */
const W = 1200, H = 630, AILE = 'National Park';
const GECE = '#0a1022', HARDAL = '#f2b632', TURKUAZ = '#4fd8ce', KAR = '#f4f7fb', GRI = '#cfd9e8';
/** Madalya: [açık, koyu] halka renkleri; 1 bronz, 2 gümüş, 3 altın, 4 dedenin rekoru */
const MADALYA: Record<1 | 2 | 3 | 4, { renk: [string, string]; etiket: string }> = {
  1: { renk: ['#f0b27a', '#8a5327'], etiket: 'BRONZ' },
  2: { renk: ['#ffffff', '#8e9bb3'], etiket: 'GÜMÜŞ' },
  3: { renk: ['#ffe08a', '#b6811b'], etiket: 'ALTIN' },
  4: { renk: ['#a6f5ec', '#2a9d94'], etiket: 'DEDE' },
};
/** Dağ katmanları, uzaktan yakına. Tepe çizgisi sinüs toplamıdır; rastgelelik yok, her kart aynıdır. */
const DAGLAR = [
  { taban: 330, genlik: 90, faz: 0.8, renk: '#1b2c54' },
  { taban: 400, genlik: 66, faz: 2.1, renk: '#122241' },
  { taban: 468, genlik: 40, faz: 4.4, renk: '#0b1630' },
] as const;

const tepe = (x: number, d: (typeof DAGLAR)[number]) =>
  d.taban - d.genlik * (0.5 * Math.sin(x * 0.0061 + d.faz) + 0.3 * Math.sin(x * 0.0173 + d.faz * 2.7) + 0.2 * Math.sin(x * 0.0467 + d.faz * 0.9));
/** Sabit sahte rastgelelik: yıldız konumları her karede aynı kalsın */
const hash = (n: number) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

/** Yazı tipini kartın kendisi yükler; atölye sayfası ve oyun aynı dosyayı kullanır. */
let yaziYuk: Promise<void> | undefined;
function yazi(): Promise<void> {
  yaziYuk ??= (async () => {
    try {
      await Promise.all([['400', 'Regular'], ['700', 'Bold']].map(async ([agirlik, ad]) => {
        const f = new FontFace(AILE, `url(${import.meta.env.BASE_URL}yazi/NationalPark-${ad}.ttf)`, { weight: agirlik });
        document.fonts.add(f); await f.load();
      }));
    } catch { /* yazı yüklenmezse sistem yazısıyla çizilir */ }
  })();
  return yaziYuk;
}

export async function paylasimKarti(v: SonucVeri): Promise<Blob | null> {
  try {
    await yazi();
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const g = cv.getContext('2d'); if (!g) return null;
    kartCiz(g, v);
    return await new Promise<Blob | null>((coz) => cv.toBlob(coz, 'image/png'));
  } catch { return null; }
}

function kartCiz(g: CanvasRenderingContext2D, v: SonucVeri) {
  const ek = v.ek;
  // Gökyüzü: mavi saat, ufukta hafif sodyum ışığı
  const gok = g.createLinearGradient(0, 0, 0, H);
  gok.addColorStop(0, '#060a18'); gok.addColorStop(0.5, '#101b38'); gok.addColorStop(0.8, '#24406c'); gok.addColorStop(1, GECE);
  g.fillStyle = gok; g.fillRect(0, 0, W, H);
  const isik = g.createRadialGradient(980, 430, 0, 980, 430, 440);
  isik.addColorStop(0, 'rgba(242,182,50,0.16)'); isik.addColorStop(1, 'rgba(242,182,50,0)');
  g.fillStyle = isik; g.fillRect(0, 0, W, H);
  for (let i = 0; i < 70; i++) {
    g.globalAlpha = 0.25 + 0.6 * hash(i + 900); g.fillStyle = KAR;
    g.beginPath(); g.arc(hash(i) * W, hash(i + 500) * H * 0.5, 0.6 + hash(i + 77) * 1.3, 0, Math.PI * 2); g.fill();
  }
  g.globalAlpha = 1;
  for (const d of DAGLAR) {
    g.fillStyle = d.renk; g.beginPath(); g.moveTo(0, H);
    for (let x = 0; x <= W; x += 8) g.lineTo(x, tepe(x, d));
    g.lineTo(W, H); g.closePath(); g.fill();
  }
  teleferik(g);
  // Metin okunsun diye sol kenarda koyu perde
  const perde = g.createLinearGradient(0, 0, W * 0.62, 0);
  perde.addColorStop(0, 'rgba(7,11,25,0.72)'); perde.addColorStop(1, 'rgba(7,11,25,0)');
  g.fillStyle = perde; g.fillRect(0, 0, W, H);

  // Bölüm adı ve rekor işareti
  g.textAlign = 'left'; g.textBaseline = 'alphabetic';
  g.font = `700 28px "${AILE}", sans-serif`; g.letterSpacing = '5px'; g.fillStyle = TURKUAZ;
  g.fillText(`${M.bolum[v.mod].ad}`.toLocaleUpperCase('tr') + (v.rekor ? '  ·  EN İYİ SÜREN' : ''), 64, 98);
  g.letterSpacing = '0px';

  // Büyük süre: genişliğe sığacak kadar küçülür
  const sure = sureYaz(v.sure);
  let boy = 250; g.font = `700 ${boy}px "${AILE}", sans-serif`;
  const gen = g.measureText(sure).width; if (gen > 700) boy = Math.floor(250 * 700 / gen);
  g.font = `700 ${boy}px "${AILE}", sans-serif`; g.fillStyle = HARDAL;
  g.shadowColor = 'rgba(242,182,50,0.22)'; g.shadowBlur = 14;
  g.fillText(sure, 60, 340); g.shadowBlur = 0; g.shadowColor = 'transparent';

  // Kabin farkı
  const f = v.fark;
  g.font = `400 40px "${AILE}", sans-serif`; g.fillStyle = GRI;
  g.fillText(Math.abs(f) < 0.05 ? 'Kabinle başa baş' : `Kabinden ${ondalik(f)} saniye ${f > 0 ? 'önde' : 'geride'}`, 64, 396);

  // Meydan okuma
  g.font = `700 60px "${AILE}", sans-serif`; g.fillStyle = KAR;
  g.shadowColor = 'rgba(7,11,25,0.85)'; g.shadowBlur = 18;
  g.fillText('Beni geçebilir misin?', 64, 470); g.shadowBlur = 0; g.shadowColor = 'transparent';

  // Madalya: yalnız madalya kazanılmışsa
  const m = ek?.madalya?.simdi;
  if (m) rozet(g, m);

  profil(g, v.mod);

  g.textAlign = 'right'; g.font = `700 26px "${AILE}", sans-serif`; g.letterSpacing = '6px'; g.fillStyle = KAR;
  g.globalAlpha = 0.9; g.fillText('SON TELEFERİK', W - 64, 610); g.globalAlpha = 1; g.letterSpacing = '0px';
}

/** Dağların üstünde asılı hat, iki direk ve bir kabin */
function teleferik(g: CanvasRenderingContext2D) {
  const x0 = 640, y0 = 196, x1 = 1200, y1 = 158;
  const hat = (t: number) => y0 + (y1 - y0) * t + 22 * 4 * t * (1 - t);
  g.strokeStyle = GRI; g.lineWidth = 2; g.globalAlpha = 0.5;
  g.beginPath(); g.moveTo(x0, y0);
  for (let t = 0.02; t <= 1.0001; t += 0.02) g.lineTo(x0 + (x1 - x0) * t, hat(t));
  g.stroke();
  g.lineWidth = 4;
  for (const t of [0.3, 0.74]) {
    const x = x0 + (x1 - x0) * t, bas = tepe(x, DAGLAR[1]);
    g.beginPath(); g.moveTo(x, hat(t)); g.lineTo(x, bas); g.moveTo(x - 9, hat(t) + 8); g.lineTo(x + 9, hat(t) + 8); g.stroke();
  }
  g.globalAlpha = 0.9;
  const gx = x0 + (x1 - x0) * 0.62, gy = hat(0.62);
  g.strokeStyle = GRI; g.lineWidth = 1.5; g.beginPath(); g.moveTo(gx, gy); g.lineTo(gx, gy + 22); g.stroke();
  g.fillStyle = GECE; g.fillRect(gx - 13, gy + 22, 26, 20);
  g.fillStyle = TURKUAZ; g.fillRect(gx - 9, gy + 26, 18, 8);
  g.globalAlpha = 1;
}

/** Madalya rozeti, sağ üstte; yalnız madalya kazanılmışsa çizilir */
function rozet(g: CanvasRenderingContext2D, m: 1 | 2 | 3 | 4) {
  const { renk, etiket } = MADALYA[m], cx = 1088, cy = 96, r = 52;
  const halka = g.createRadialGradient(cx - 14, cy - 16, 6, cx, cy, r);
  halka.addColorStop(0, renk[0]); halka.addColorStop(1, renk[1]);
  g.shadowColor = 'rgba(0,0,0,0.5)'; g.shadowBlur = 16;
  g.fillStyle = halka; g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.fill();
  g.shadowBlur = 0; g.shadowColor = 'transparent';
  g.strokeStyle = 'rgba(244,247,251,0.6)'; g.lineWidth = 2; g.beginPath(); g.arc(cx, cy, r + 7, 0, Math.PI * 2); g.stroke();
  g.fillStyle = GECE; g.textAlign = 'center'; g.font = `700 24px "${AILE}", sans-serif`; g.letterSpacing = '2px';
  g.fillText(etiket, cx + 1, cy + 8); g.letterSpacing = '0px';
}

/** Gerçek iniş çizgisi: yolda() ile parkurun yüksekliği, bölüm başından sonuna. Tam iniş için bütün parkur. */
function profil(g: CanvasRenderingContext2D, mod: BolumId | 'tam') {
  const b = BOLUMLER.find((x) => x.id === mod);
  const s0 = b ? b.s0 : 0, s1 = b ? b.s1 : TOPLAM;
  const N = 240, X0 = 64, X1 = W - 64, YU = 494, YA = 566;
  const ys: number[] = [];
  for (let i = 0; i <= N; i++) ys.push(yolda(s0 + ((s1 - s0) * i) / N).y);
  const lo = Math.min(...ys), hi = Math.max(...ys), aralik = hi - lo || 1;
  const nokta = (i: number) => [X0 + ((X1 - X0) * i) / N, YU + ((ys[i] - lo) / aralik) * (YA - YU)] as const;
  const yol = new Path2D(); const [sx, sy] = nokta(0); yol.moveTo(sx, sy);
  for (let i = 1; i <= N; i++) { const [x, y] = nokta(i); yol.lineTo(x, y); }
  const dolgu = new Path2D(yol); dolgu.lineTo(X1, YA + 20); dolgu.lineTo(X0, YA + 20); dolgu.closePath();
  const boya = g.createLinearGradient(0, YU, 0, YA + 20);
  boya.addColorStop(0, 'rgba(242,182,50,0.16)'); boya.addColorStop(1, 'rgba(242,182,50,0)');
  g.save();
  g.fillStyle = boya; g.fill(dolgu);
  g.shadowColor = 'rgba(242,182,50,0.7)'; g.shadowBlur = 14; g.strokeStyle = HARDAL; g.lineWidth = 5; g.lineJoin = 'round';
  g.stroke(yol);
  g.restore();
  const [ex, ey] = nokta(N);
  g.fillStyle = TURKUAZ; g.shadowColor = 'rgba(79,216,206,0.9)'; g.shadowBlur = 18;
  g.beginPath(); g.arc(ex, ey, 7, 0, Math.PI * 2); g.fill();
  g.shadowBlur = 0; g.shadowColor = 'transparent';
}
