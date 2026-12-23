import type { Engel, Girdi, KizakDurum, Olay, OlayTuru, NesneTuru } from '../contracts/types';
import { kar01, kis } from '../core/rng';
import { yukseklik } from '../track/arazi';
import { izdusum, MU, PURUZ, TOPLAM, TUTUS, yolda, yuzeyAt, type Izdusum, type YolNokta } from '../track/parkur';

export const DT = 1 / 120;
export const G = 9.81;
export const AYAR = {
  kDik: 0.0037, kKapali: 0.0024,
  tutus: 6.0, tutusKayma: 8.5, kapaliDonus: 0.75,
  yatmaSuresi: 0.18, kaymaYavasMin: 3.5, kaymaYavasMaks: 5, fren: 3.2,
  enKucukYaricap: 7, kisaBasis: 0.2, toparlanma: 0.25, itki: 0.8,
  kazaHizi: 5.2, inisAcisi: (30 * Math.PI) / 180, affetme: 0.1, yarimEn: 0.36,
};

export interface Dunya {
  /** Yakındaki sabit engeller */
  engeller(x: number, z: number): readonly Engel[];
  /** t anındaki hareketli engeller (traktör) */
  hareketli(t: number): readonly Engel[];
}
export const BOS_DUNYA: Dunya = { engeller: () => [], hareketli: () => [] };

const iz: Izdusum = { s: 0, u: 0, uzaklik: 0 };
const yn: YolNokta = { x: 0, y: 0, z: 0, yon: 0, egrilik: 0, en: 0 };
const aciFark = (a: number, b: number) => { let d = a - b; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; };

export function ilkDurum(s: number, hiz = 0, t = 0): KizakDurum {
  const p = yolda(s);
  return {
    t, basladi: t > 0, x: p.x, y: yukseklik(p.x, p.z), z: p.z, hiz, vy: 0, hareketYonu: p.yon, burun: p.yon, yatma: 0, kapanma: 0,
    kayma: 0, kaymaYonu: 0, kaymaSuresi: 0, havada: false, havaSuresi: 0, egim: 0, yalpa: 0, yanalIvme: 0, zorlanma: 0,
    s, u: 0, yuzey: yuzeyAt(s, 0), titresim: 0, kaza: null, bitti: false,
  };
}

/** Sabit adımlı, tekrarlanabilir kızak simülasyonu. Gerçek zaman ve rastgelelik kullanmaz. */
export class KizakSim {
  d: KizakDurum;
  olaylar: Olay[] = [];
  /** Bitiş çizgisi (s) */
  bitis: number;
  private kaymaIstegi = 0; // son boşluk basışından beri geçen affetme süresi
  private kaymaYari = 0; // kısa basış sayacı
  private oncekiKay = false;
  private cikis = 0;
  private yavas = 0;
  private yakin = new Set<Engel>();
  private carpisma = new Set<Engel>();
  constructor(durum: KizakDurum, public dunya: Dunya = BOS_DUNYA, bitis = TOPLAM) { this.d = durum; this.bitis = bitis; }

  private olay(tur: OlayTuru, deger = 0, ad?: NesneTuru) { const d = this.d; this.olaylar.push({ tur, t: d.t, deger, x: d.x, y: d.y, z: d.z, ad }); }

  adim(g: Girdi) {
    const d = this.d;
    if (d.kaza) return;
    if (!d.basladi) {
      if (g.yon === 0 && !g.kapan && !g.kay) return;
      d.basladi = true; d.hiz = Math.max(d.hiz, 2.2);
    }
    d.t += DT;
    const yon = kis(g.yon, -1, 1);
    // 0,18 sn'de hedefe ulaşan yatma (doğrusal + yumuşak uç)
    const hedefY = yon, dy = hedefY - d.yatma, enA = DT / AYAR.yatmaSuresi;
    d.yatma += kis(dy, -enA * (dy * d.yatma < 0 ? 1.6 : 1), enA * (dy * d.yatma < 0 ? 1.6 : 1));
    d.kapanma += kis((g.kapan && !g.kay ? 1 : 0) - d.kapanma, -DT / 0.22, DT / 0.28);

    // --- Kayma durumu ---
    if (g.kay && !this.oncekiKay) this.kaymaIstegi = AYAR.affetme + DT;
    this.oncekiKay = g.kay;
    this.kaymaIstegi = Math.max(0, this.kaymaIstegi - DT);
    if ((g.kay || this.kaymaIstegi > 0) && !d.havada && d.kaymaYonu === 0 && Math.abs(yon) > 0.2 && d.hiz > 4) {
      d.kaymaYonu = Math.sign(yon); d.kaymaSuresi = 0; this.cikis = 0; this.kaymaIstegi = 0; this.olay('kaymaBasla', d.hiz);
    }
    const kayiyor = d.kaymaYonu !== 0 && this.cikis === 0;
    if (kayiyor) {
      d.kaymaSuresi += DT;
      const uzun = d.kaymaSuresi > AYAR.kisaBasis;
      if ((!g.kay && d.kaymaSuresi > 0.09) || d.hiz < 3 || d.havada) {
        // Çıkış: yolun yönüyle hizalıysa küçük itki
        yolda(d.s, yn);
        const uyum = 1 - kis(Math.abs(aciFark(yn.yon, d.hareketYonu)) / 0.35, 0, 1);
        if (uzun && !d.havada && d.hiz > 5) d.hiz += AYAR.itki * uyum * kis(d.kaymaSuresi / 0.9, 0, 1);
        this.kaymaYari = uzun ? 0 : 0.16;
        this.cikis = DT; this.olay('kaymaBit', d.kaymaSuresi);
      }
      d.kayma = Math.min(1, d.kayma + DT / 0.2);
    } else {
      d.kayma = Math.max(0, d.kayma - DT / AYAR.toparlanma);
      if (this.cikis > 0) { this.cikis += DT; if (this.cikis > AYAR.toparlanma * 0.6) { d.kaymaYonu = 0; this.cikis = 0; } }
    }
    this.kaymaYari = Math.max(0, this.kaymaYari - DT);

    // --- Zemin ---
    const e = 0.55, sy = Math.sin(d.burun), cy = Math.cos(d.burun);
    const hO = yukseklik(d.x + sy * e, d.z - cy * e), hA = yukseklik(d.x - sy * e, d.z + cy * e);
    const hS = yukseklik(d.x + cy * 0.28, d.z + sy * 0.28), hL = yukseklik(d.x - cy * 0.28, d.z - sy * 0.28);
    const zemin = (hO + hA + hS + hL) / 4;
    const mx = Math.sin(d.hareketYonu), mz = -Math.cos(d.hareketYonu);
    const eM = 0.9;
    const egimM = (yukseklik(d.x + mx * eM, d.z + mz * eM) - yukseklik(d.x - mx * eM, d.z - mz * eM)) / (2 * eM);
    const egimY = (yukseklik(d.x - mz * eM, d.z + mx * eM) - yukseklik(d.x + mz * eM, d.z - mx * eM)) / (2 * eM); // sağa doğru

    const yz = yuzeyAt(d.s, d.u);
    if (yz !== d.yuzey) { d.yuzey = yz; this.olay('yuzeyDegisti'); }

    let hizYatay: number;
    if (!d.havada) {
      const teta = Math.atan(-egimM), cosT = Math.cos(teta);
      const k = AYAR.kDik + (AYAR.kKapali - AYAR.kDik) * d.kapanma;
      let a = G * Math.sin(teta) - MU[yz] * G * cosT - k * d.hiz * d.hiz;
      // Yanal
      const tutus = TUTUS[yz];
      const kay = kayiyor || this.kaymaYari > 0;
      const sinir = (kay ? AYAR.tutusKayma : AYAR.tutus * (1 - (1 - AYAR.kapaliDonus) * d.kapanma)) * tutus;
      // Düşük hızda dönüş yarıçapı, yüksek hızda tutuş sınırlar.
      const enCok = Math.min(sinir, (d.hiz * d.hiz) / AYAR.enKucukYaricap + 0.4 * d.hiz);
      const yonK = kayiyor ? kis(d.yatma * 0.75 + d.kaymaYonu * 0.45, -1, 1) : d.yatma;
      const istek = yonK * enCok;
      // Kızak ağızları yanal yerçekiminin çoğunu tutar.
      const yanYer = -G * egimY * (kay ? 0.55 : 0.3);
      const hedefA = istek + yanYer;
      d.yanalIvme += kis(hedefA - d.yanalIvme, -90 * DT, 90 * DT);
      d.zorlanma = kis(Math.abs(istek) / (AYAR.tutus * tutus) - (kay ? 0.35 : 0), 0, 1) * kar01(4, 10, d.hiz);
      if (kayiyor && d.kaymaSuresi > AYAR.kisaBasis) a -= (AYAR.kaymaYavasMin + (AYAR.kaymaYavasMaks - AYAR.kaymaYavasMin) * Math.abs(d.yatma)) * tutus;
      else if (kay) a -= 1.2;
      if (g.fren) a -= AYAR.fren * tutus;
      // Hafif sürtünmeli dönüş kaybı
      a -= 0.05 * Math.abs(d.yanalIvme);
      d.hiz = Math.max(0, d.hiz + a * DT);
      if (d.hiz < 1.2 && !g.fren && a > -2) d.hiz = Math.min(1.2, d.hiz + 1.6 * DT); // ayakla itme: asla sıkışma yok
      if (d.hiz > 0.3) d.hareketYonu += (d.yanalIvme / Math.max(d.hiz, 2)) * DT;
      // Çok yavaşken Deniz ayağıyla iter ve burnu yola çevirir: oyuncu hiçbir yerde sıkışmaz.
      if (d.hiz < 4 && !g.fren) { yolda(d.s + 6, yn); const hx = yn.x - d.x, hz = yn.z - d.z; d.hareketYonu += aciFark(Math.atan2(hx, -hz), d.hareketYonu) * DT * (4 - d.hiz) * 0.8; }
      this.yavas = d.hiz < 2 && d.yuzey === 'derin' ? this.yavas + DT : 0;
      if (this.yavas > 3) { this.kaza('yoldan', 0); return; }
      hizYatay = d.hiz * cosT;
      const hizTit = kis(d.hiz / 20, 0, 1);
      d.titresim += (PURUZ[yz] * hizTit - d.titresim) * 0.05;
    } else {
      hizYatay = d.hiz;
      d.havaSuresi += DT;
      d.hareketYonu += d.yatma * 0.12 * DT;
      d.yanalIvme *= 0.98; d.zorlanma = 0; d.titresim *= 0.97;
    }
    // Burun: gidiş yönü + kayma açısı + sınırda açılma
    const kaymaAcisi = d.kaymaYonu * d.kayma * (((kayiyor || d.kaymaSuresi > AYAR.kisaBasis ? 25 + 15 * Math.abs(d.yatma) : 14) * Math.PI) / 180);
    const acilma = d.yatma * d.zorlanma * d.zorlanma * 0.1;
    const hedefB = d.hareketYonu + kaymaAcisi + acilma;
    d.burun += aciFark(hedefB, d.burun) * Math.min(1, DT * 16);

    const ox = d.x, oz = d.z;
    d.x += Math.sin(d.hareketYonu) * hizYatay * DT;
    d.z -= Math.cos(d.hareketYonu) * hizYatay * DT;
    this.carp(ox, oz);
    if (d.kaza as unknown) return;

    // --- Düşey ---
    const zy = zemin + egimM * hizYatay * DT, zeminVy = egimM * hizYatay;
    if (!d.havada) {
      // Zemin yerçekiminden hızlı alçalırsa kızak balistik yolda kalır; boşluk büyüyünce havadadır.
      d.vy -= G * DT;
      const serbest = d.y + d.vy * DT;
      if (serbest > zy + 0.002 && d.hiz > 6) {
        d.y = serbest;
        if (serbest > zy + 0.07) { d.havada = true; d.havaSuresi = 0; this.olay('havalanma', d.hiz); }
      } else { d.vy = zeminVy; d.y += (zy - d.y) * 0.55; }
      d.egim += (Math.atan2(hO - hA, 2 * e) - d.egim) * 0.16;
      d.yalpa += (Math.atan2(hL - hS, 0.56) - d.yalpa) * 0.16;
    } else {
      d.vy -= G * DT; d.y += d.vy * DT;
      d.egim += kis((g.kapan ? -0.9 : g.fren ? 0.9 : 0) + (Math.atan2(d.vy, Math.max(hizYatay, 1)) - d.egim) * 1.4, -1.2, 1.2) * DT;
      d.yalpa *= 0.995;
      if (d.y <= zy) {
        const vur = zeminVy - d.vy;
        const aci = Math.abs(d.egim - Math.atan(egimM));
        d.havada = false; d.y = zy;
        if (d.havaSuresi > 0.12) {
          if (aci > AYAR.inisAcisi || vur > 11) { this.kaza('inis', vur); return; }
          this.olay('inis', vur);
          d.hiz = Math.max(0, d.hiz - kis(vur - 2, 0, 6) * 0.22);
        }
        d.vy = zeminVy;
      }
    }
    // --- Parkur konumu ---
    izdusum(d.x, d.z, d.s, iz);
    if (iz.uzaklik > 40) izdusum(d.x, d.z, -1, iz);
    d.s = iz.s; d.u = iz.u;
    yolda(d.s, yn);
    if (Math.abs(d.u) > yn.en / 2 + (d.s < 1050 ? 17 : 11)) { this.kaza('yoldan', d.hiz); return; }
    if (d.s >= this.bitis && !d.bitti) { d.bitti = true; this.olay('bitis', d.t); }
  }

  private kaza(tur: 'carpma' | 'yoldan' | 'inis', deger: number, ad?: NesneTuru) { this.d.kaza = tur; this.olay('kaza', deger, ad); }

  private carp(_ox: number, _oz: number) {
    const d = this.d;
    const l1 = this.dunya.engeller(d.x, d.z), l2 = this.dunya.hareketli(d.t);
    for (let k = 0; k < l1.length + l2.length; k++) {
      const e = k < l1.length ? l1[k] : l2[k - l1.length];
      if (d.y > e.ust || d.y + 1.0 < e.alt) continue;
      let nx: number, nz: number, m: number; // m: yüzeye uzaklık (negatif = içeride)
      if (e.sekil === 'daire') { nx = d.x - e.x; nz = d.z - e.z; const l = Math.hypot(nx, nz) || 1e-6; m = l - e.r - AYAR.yarimEn; nx /= l; nz /= l; }
      else if (e.sekil === 'cizgi') {
        const bx = e.bx - e.ax, bz = e.bz - e.az, t = kis(((d.x - e.ax) * bx + (d.z - e.az) * bz) / (bx * bx + bz * bz), 0, 1);
        nx = d.x - e.ax - bx * t; nz = d.z - e.az - bz * t; const l = Math.hypot(nx, nz) || 1e-6; m = l - e.r - AYAR.yarimEn; nx /= l; nz /= l;
      } else {
        // Yerel eksenler: sağ (cos a, sin a), ileri (sin a, -cos a)
        const dx = d.x - e.x, dz = d.z - e.z, ca = Math.cos(e.a), sa = Math.sin(e.a);
        const lx = dx * ca + dz * sa, lz = dx * sa - dz * ca, hx = e.en / 2, hz = e.derinlik / 2;
        const px = Math.abs(lx) - hx, pz = Math.abs(lz) - hz;
        let ax = 0, az = 0;
        if (px > 0 && pz > 0) { const l = Math.hypot(px, pz); m = l; ax = (px / l) * Math.sign(lx); az = (pz / l) * Math.sign(lz); }
        else if (px > pz) { m = px; ax = Math.sign(lx) || 1; } else { m = pz; az = Math.sign(lz) || 1; }
        m -= AYAR.yarimEn;
        nx = ax * ca + az * sa; nz = ax * sa - az * ca;
      }
      if (m > 0) {
        if (m < 1.15 && d.hiz > 9 && !this.yakin.has(e)) { this.yakin.add(e); this.olay('yakinGecis', m, e.tur); const o = this.olaylar[this.olaylar.length - 1]; o.x -= nx * (m + AYAR.yarimEn); o.z -= nz * (m + AYAR.yarimEn); }
        if (m > 2 && this.carpisma.has(e)) this.carpisma.delete(e);
        continue;
      }
      const vx = Math.sin(d.hareketYonu) * d.hiz, vz = -Math.cos(d.hareketYonu) * d.hiz;
      const vn = vx * nx + vz * nz;
      const esik = e.sekil === 'cizgi' || e.sekil === 'kutu' ? AYAR.kazaHizi + 1.3 : AYAR.kazaHizi;
      if (-vn > esik) { this.kaza('carpma', -vn, e.tur); return; }
      d.x -= nx * m; d.z -= nz * m;
      if (d.hiz < 3) { // engele dayanmış: yol ortasına doğru kay
        yolda(d.s, yn); const k = -Math.sign(d.u) * 1.1 * DT; d.x += Math.cos(yn.yon) * k; d.z += Math.sin(yn.yon) * k;
      }
      if (vn < 0) {
        const tx = vx - nx * vn * 1.15, tz = vz - nz * vn * 1.15, yeni = Math.hypot(tx, tz);
        d.hiz = Math.max(0, yeni * (this.carpisma.has(e) ? 0.997 : 0.93));
        if (yeni > 0.2) d.hareketYonu = d.hareketYonu + aciFark(Math.atan2(tx, -tz), d.hareketYonu);
        d.titresim = 1;
        if (!this.carpisma.has(e)) { this.carpisma.add(e); this.olay('surtunme', -vn, e.tur); }
      }
    }
  }
}

/** Düz eğimde kuramsal son hız */
export const sonHiz = (egim: number, kapali: boolean, mu = MU.ezilmis) => { const t = Math.atan(egim); return Math.sqrt((G * Math.sin(t) - mu * G * Math.cos(t)) / (kapali ? AYAR.kKapali : AYAR.kDik)); };
