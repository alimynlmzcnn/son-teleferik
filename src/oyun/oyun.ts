import * as THREE from 'three/webgpu';
import type { Girdi, KizakDurum, Olay } from '../contracts/types';
import type { DenizSistemi, Kalite, Kare, SesSistemi, Sistem, YanKarakter } from '../contracts/sahne';
import { ara, kis } from '../core/rng';
import { BOLUMLER, TOPLAM, yandan, yolda } from '../track/parkur';
import { yukseklik } from '../track/arazi';
import { DT, ilkDurum, KizakSim } from '../sim/fizik';
import { Kabin, type KabinModu } from '../sim/kabin';
import { baslangic, bitisS } from '../sim/kosu';
import { Surucu, type Seviye } from '../sim/surucu';
import { DunyaSorgu, dunyaKur, type DunyaVerisi } from '../world/yerlesim';
import tablo from '../sim/kabin-tablo.json';
import { Sahne } from '../render/sahne';
import { A } from '../render/atmosfer';
import { TakipKamera } from './kamera';
import { Puan } from './puan';
import { SahneOynatici } from './arasahne';
import { arayuzKur, type Arayuz } from '../ui/index';
import { GirdiYoneticisi } from '../ui/girdi';
import { ayarlariOku, gizliSonAcik, rekorYaz, type Ayarlar } from '../ui/kayit';
import { sonSec } from '../hikaye/sahneler';
import { ReplikYoneticisi } from '../hikaye/replik';
import { M } from '../ui/dil';
import { karakterYukle } from '../karakter/index';
import { bitkiKur } from '../bitki/index';
import { teleferikKur, yapiKur } from '../yapi/index';
import { efektKur } from '../efekt/index';
import { sesKur } from '../audio/index';

type Durum = 'yukleme' | 'menu' | 'acilis' | 'surus' | 'kaza' | 'duraklat' | 'son' | 'sonuc';
const TK0 = (tablo as any).koy0 as number;
const BOS: Girdi = { yon: 0, kapan: false, kay: false, fren: false };
const aciAra = (a: number, b: number, t: number) => { let d = b - a; d = Math.atan2(Math.sin(d), Math.cos(d)); return a + d * t; };

export class Oyun {
  S = new Sahne(); durum: Durum = 'yukleme'; mod: KabinModu = 'zirve';
  sim!: KizakSim; onceki!: KizakDurum; gorsel!: KizakDurum; dunya!: DunyaVerisi; sorgu!: DunyaSorgu; kabin!: Kabin;
  tk!: TakipKamera; puan = new Puan(); arayuz!: Arayuz; girdi!: GirdiYoneticisi; ayar!: Ayarlar; replik!: ReplikYoneticisi;
  deniz!: DenizSistemi; ece!: YanKarakter; kemal!: YanKarakter; ses!: SesSistemi; tel!: Sistem & { kabin: THREE.Object3D; eceYeri: THREE.Object3D };
  sistemler: Sistem[] = []; oynatici!: SahneOynatici; kalite: Kalite = 'yuksek';
  private birikim = 0; private sonT = 0; zaman = 0; private olaylar: Olay[] = []; private kn = 0; private kazaT = 0; private uzaklik = 0; private oto: Surucu | null = null;
  private kare!: Kare; private odak = new THREE.Vector3(); private sorguU = new URLSearchParams(location.search); private hudGizli = false; private atla = 0; private kayitci: MediaRecorder | null = null;
  private olcum: number[] = []; private denge = 0; private menuS = 40; private donuk = false; private vuru = 0; private basMod: KabinModu = 'zirve'; private hazirKare = 0; private yenidenIstek = 0;
  constructor(private kanvas: HTMLCanvasElement, private kok: HTMLElement) {}

  async baslat() {
    const q = this.sorguU; this.ayar = ayarlariOku();
    this.arayuz = arayuzKur(this.kok, {
      basla: (m) => this.basla(m, true), devam: () => this.devam(), yeniden: () => this.basla(this.mod, false), menu: () => this.menu(), duraklat: () => this.duraklat(),
      ayarDegisti: (a) => { this.ayar = a; this.ayarUygula(); }, bolumOnizle: (m) => { if (this.durum === 'menu') this.onizle(m); }, sesTik: (ad) => this.ses?.arayuz(ad as any),
    });
    this.arayuz.ekran('yukleme'); this.arayuz.yukleme(0.05, 'Dağ hazırlanıyor');
    this.kalite = (q.get('k') as Kalite) ?? (this.ayar.kalite === 'otomatik' ? this.tahminKalite() : this.ayar.kalite);
    if (!('gpu' in navigator) && !document.createElement('canvas').getContext('webgl2')) { this.arayuz.ekran('webgpuYok'); return; }
    await this.S.kur(this.kanvas, this.kalite, q.get('gl') === '1');
    this.ses = sesKur(); this.dunya = dunyaKur(); this.arayuz.yukleme(0.2, 'Orman dikiliyor');
    const r = this.S.r, say = { n: 0 }, ad = async <T>(p: Promise<T>, m: string) => { const v = await p; this.arayuz.yukleme(0.2 + 0.5 * (++say.n / 5), m); return v; };
    const [bitki, yapi, tel, kar, efekt] = await Promise.all([
      ad(bitkiKur(this.dunya.nesneler, this.kalite, r), 'Köy uyanıyor'), ad(yapiKur(this.dunya, this.kalite), 'Kabin yola çıkıyor'), ad(teleferikKur(), 'Kızak yağlanıyor'), ad(karakterYukle(), 'Kar yağıyor'), ad(efektKur(this.dunya, this.kalite), 'Güneş alçalıyor'),
    ]);
    this.deniz = kar.deniz; this.ece = kar.ece; this.kemal = kar.kemal; this.tel = tel;
    this.sistemler = [bitki, yapi, tel, efekt]; (this as any).yapi = yapi; (efekt as any).bacalarAyarla?.(yapi.bacalar);
    for (const s of [...this.sistemler, this.deniz]) this.S.sahne.add(s.grup);
    this.S.sahne.add(this.kemal.grup); this.kemal.grup.visible = false; tel.eceYeri.add(this.ece.grup); this.ece.poz('ayakta', 0);
    this.girdi = new GirdiYoneticisi(this.kok, this.ayar.tuslar); this.arayuz.girdiBagla(this.girdi);
    this.sorgu = new DunyaSorgu(0); this.tk = new TakipKamera(this.S.kam, this.sorgu); this.replik = new ReplikYoneticisi();
    this.oynatici = new SahneOynatici(this);
    this.hazirla((q.get('bolum') as KabinModu) ?? 'zirve');
    this.kareKur(); this.ayarUygula(); this.tuslar();
    addEventListener('resize', () => this.S.boyutla(this.kalite)); document.addEventListener('visibilitychange', () => { this.sonT = 0; if (document.hidden && this.durum === 'surus' && !this.oto) this.duraklat(); });
    this.arayuz.yukleme(0.75, 'Işık ayarlanıyor');
    // Gölgelendiricileri önceden derle: her bölümden birer kare çiz
    this.S.r.setAnimationLoop((t) => this.dongu(t));
    if (q.get('metre') || q.get('oto')) this.test(); else await this.isit();
  }
  /** Her bölümü bir kez çizer; sürüşte ilk kullanım takılması olmaz */
  private async isit() {
    this.donuk = true;
    for (const [i, s] of [3700, 3480, 2800, 2650, 1640, 1400, 620, this.menuS].entries()) {
      const p = yolda(s); this.gorsel = this.onceki = ilkDurum(s, 15); this.tk.sifirla(); this.tk.guncelle(this.gorsel, 0.016);
      this.S.arazi.guncelle(p.x, p.z, true); this.cizKare(0.016); await new Promise((c) => requestAnimationFrame(c)); this.arayuz.yukleme(0.75 + 0.03 * i, 'Işık ayarlanıyor');
    }
    // Bütün ağlar bir kez çizilir: tampon ve gölgelendirici yüklemesi sürüşe takılma olarak düşmesin
    { const e: [THREE.Object3D, boolean, boolean][] = []; for (const g of [...this.sistemler.map((x) => x.grup), this.deniz.grup, this.kemal.grup]) g.traverse((o) => { e.push([o, o.visible, o.frustumCulled]); o.visible = true; o.frustumCulled = false; });
      for (let i = 0; i < 2; i++) { this.S.ciz(); await new Promise((c) => requestAnimationFrame(c)); } for (const [o, v, f] of e) { o.visible = v; o.frustumCulled = f; } }
    this.hazirla(this.mod); this.tk.sifirla(); this.tk.guncelle(this.gorsel, 0.016); this.S.arazi.guncelle(this.S.kam.position.x, this.S.kam.position.z, true);
    for (let i = 0; i < 400 && this.S.arazi.kalan > 12; i++) await new Promise((c) => setTimeout(c, 25));
    this.donuk = false; this.arayuz.yukleme(1, 'Hazır'); this.menu(); setTimeout(() => ((window as any).HAZIR = true), 600);
  }
  private tahminKalite(): Kalite { return /Mobi|Android/i.test(navigator.userAgent) ? 'dusuk' : 'yuksek'; }
  private ayarUygula() {
    const a = this.ayar; this.tk.yatmaAcik = a.kameraYatma; this.tk.sarsintiAcik = a.sarsinti; this.ses?.ayar(a.ses);
    if (a.kalite !== 'otomatik' && a.kalite !== this.kalite && !this.sorguU.get('k')) this.kaliteDegistir(a.kalite);
  }
  kaliteDegistir(k: Kalite) { this.kalite = k; this.S.son.kur(k); this.S.arazi.olcek = { dusuk: 0.6, orta: 0.85, yuksek: 1, sinematik: 1.4 }[k]; for (const s of this.sistemler) s.kaliteAyarla?.(k); this.S.boyutla(k); }

  /** Bölümü baştan kurar; yükleme yok */
  hazirla(m: KabinModu, s = baslangic(m), hiz = 0, t = 0) {
    this.mod = m; this.sorgu.tKoy0 = m === 'tam' ? TK0 : 0; if ((this as any).yapi) (this as any).yapi.tKoy0 = this.sorgu.tKoy0;
    this.kabin = new Kabin(m); this.sim = new KizakSim(ilkDurum(s, hiz, t), this.sorgu, bitisS(m)); this.onceki = { ...this.sim.d }; this.gorsel = { ...this.sim.d }; this.kn = s; this.birikim = 0; this.deniz.sifirla();
  }
  basla(m: KabinModu, ilkMi: boolean) {
    void this.ses.baslat(); this.hazirla(m); this.puan.sifirla(this.sim.d.s); this.replik.sifirla(); this.tk.sifirla(); this.ses.kaza(false); this.arayuz.kaza(false); this.arayuz.karartma(0); this.basMod = m;
    if (ilkMi && (m === 'zirve' || m === 'tam') && !this.sorguU.get('oto')) { this.durum = 'acilis'; this.arayuz.ekran('acilis'); this.oynatici.basla('acilis', () => this.surusBaslat()); }
    else this.surusBaslat();
  }
  private surusBaslat() { this.oynatici.dur(); this.durum = 'surus'; this.arayuz.siyahBant(false); this.arayuz.ekran('surus'); this.arayuz.gizle(this.hudGizli); this.atla = 0.12; }
  menu() { this.oynatici.dur(); this.durum = 'menu'; this.hazirla(this.basMod); this.arayuz.kaza(false); this.arayuz.siyahBant(false); this.arayuz.ekran('menu'); this.ses?.kaza(false); }
  private onizle(m: KabinModu) { this.basMod = m; this.hazirla(m); this.tk.sifirla(); }
  duraklat() { if (this.durum !== 'surus' && this.durum !== 'kaza') return; this.uzaklik = this.durum === 'kaza' ? 1 : 0; this.durum = 'duraklat'; this.arayuz.ekran('duraklat'); this.ses.sustur(true); }
  /** Arayüzdeki "devam" ve "geç" düğmeleri de buraya gelir; sahnede ve kazada kay tuşu gibi davranır */
  devam() { if (this.durum === 'acilis' || this.durum === 'son' || this.durum === 'kaza') { this.tus('kay'); return; } if (this.durum !== 'duraklat') return; this.durum = this.uzaklik ? 'kaza' : 'surus'; this.arayuz.ekran('surus'); this.ses.sustur(false); this.atla = 0.12; this.sonT = 0; }
  private tuslar() {
    for (const ad of ['kay', 'yeniden', 'bolumSec', 'klip', 'gizle', 'duraklat'] as const) this.girdi.dinle(ad, () => this.tus(ad));
  }
  private tus(ad: 'kay' | 'yeniden' | 'bolumSec' | 'klip' | 'gizle' | 'duraklat') {
      if (ad === 'gizle') { this.hudGizli = !this.hudGizli; this.arayuz.gizle(this.hudGizli); return; }
      if (ad === 'klip') { this.klip(); return; }
      if (this.durum === 'acilis' || this.durum === 'son') { if (ad === 'kay' || ad === 'duraklat') this.oynatici.atla(); return; }
      if (ad === 'duraklat') { this.durum === 'duraklat' ? this.devam() : this.duraklat(); return; }
      if (ad === 'yeniden' && ['surus', 'kaza', 'sonuc', 'duraklat'].includes(this.durum)) { if (this.durum === 'duraklat') this.ses.sustur(false); this.basla(this.mod, false); return; }
      if (ad === 'bolumSec' && this.durum !== 'yukleme') { if (this.durum === 'duraklat') this.ses.sustur(false); this.menu(); return; }
      if (ad === 'kay' && this.durum === 'kaza' && this.kazaT > 0.25) this.kontrolNoktasi();
  }
  /** Kazadan dönüş: yükleme yok, tek karede */
  kontrolNoktasi() {
    const a = performance.now(), t = this.sim.d.t, s = this.kn, k = this.puan;
    this.hazirla(this.mod, s, s > baslangic(this.mod) ? 9 : 0, s > baslangic(this.mod) ? t : 0); k.konum(s); this.tk.sifirla(); this.durum = 'surus'; this.ses.kaza(false); this.arayuz.kaza(false); this.atla = 0.12;
    (window as any).DONUS_MS = performance.now() - a;
  }
  private kareKur() { this.kare = { dt: 0, zaman: 0, bolumSaati: 0, kamera: this.S.kam, d: this.gorsel, kabin: this.kabin.durum(0), gece: 0, olaylar: [], duraklatildi: false }; }

  private dongu(ms: number) {
    const dt = this.sonT ? Math.min(0.1, (ms - this.sonT) / 1000) : 1 / 60; const ham = this.sonT ? ms - this.sonT : 16.7; this.sonT = ms; if (this.donuk) return;
    this.zaman += dt; this.olaylar.length = 0; if (this.durum !== 'surus') this.girdi.oku();
    if (this.durum === 'surus') this.simIlerle(dt); else if (this.durum === 'son' || this.durum === 'sonuc') this.yavasla(dt);
    this.cizKare(dt, ham);
  }
  private simIlerle(dt: number) {
    this.birikim += dt; const G = this.oto ? null : this.girdi.oku(); this.atla = Math.max(0, this.atla - dt); this.sim.olaylar.length = 0;
    while (this.birikim >= DT) {
      Object.assign(this.onceki, this.sim.d); this.sim.adim(G ? (this.atla > 0 ? BOS : G) : this.oto!.girdi(this.sim.d)); this.birikim -= DT;
      if (this.sim.d.kaza || this.sim.d.bitti) break;
    }
    this.olaylar.push(...this.sim.olaylar); this.araDurum(this.birikim / DT);
    const d = this.sim.d, y = this.puan.guncelle(d, this.olaylar); if (y) this.arayuz.puanPatla(y);
    if (d.s > this.kn + 130 && Math.abs(d.u) < yolda(d.s).en / 2 && !d.havada && Math.abs(yolda(d.s + 15).egrilik) < 0.012) this.kn = d.s;
    if (d.kaza) { this.durum = 'kaza'; this.kazaT = 0; this.vuru = 1; Object.assign(this.gorsel, d); this.deniz.kazaBasla(this.gorsel, this.yakinEngeller(d)); this.tk.bakis.set(d.x, d.y + 0.7, d.z); this.ses.kaza(true); this.arayuz.kaza(true); this.replikYaz(); }
    else if (d.bitti) this.bitir();
  }
  private araDurum(f: number) {
    const a = this.onceki, b = this.sim.d, g = this.gorsel; Object.assign(g, b);
    for (const k of ['x', 'y', 'z', 'hiz', 'yatma', 'kapanma', 'kayma', 'egim', 'yalpa', 'yanalIvme', 's', 'u', 't'] as const) g[k] = ara(a[k], b[k], f);
    g.hareketYonu = aciAra(a.hareketYonu, b.hareketYonu, f); g.burun = aciAra(a.burun, b.burun, f);
  }
  /** Bitişten sonra kar püskürterek yan durur */
  private yavasla(dt: number) {
    const d = this.gorsel; if (d.hiz > 0.05) { d.hiz = Math.max(0, d.hiz - 7.5 * dt); d.x += Math.sin(d.hareketYonu) * d.hiz * dt; d.z -= Math.cos(d.hareketYonu) * d.hiz * dt; d.kayma = Math.min(1, d.kayma + dt * 5) * kis(d.hiz / 2, 0, 1); d.kaymaYonu = 1; d.kaymaSuresi = 1; d.burun = aciAra(d.burun, d.hareketYonu + 1.15, 1 - Math.exp(-dt * 5)); d.y = yukseklik(d.x, d.z); d.kapanma *= 0.9; d.yatma *= 0.95; d.havada = false; }
  }
  private bitir() {
    const t = this.sim.d.t, fark = this.kabin.sure - t, p = Math.round(this.puan.puan), son = this.mod === 'sehir' || this.mod === 'tam';
    const rekor = this.oto ? false : rekorYaz(this.mod, { sure: t, puan: p, kaza: this.puan.kaza, kazandi: fark > 0 });
    this.ses.arayuz(rekor ? 'rekor' : 'bitis');
    const goster = () => { this.durum = 'sonuc'; this.arayuz.siyahBant(false); this.arayuz.sonuc({ mod: this.mod, sure: t, fark, puan: p, rekor, kaza: this.puan.kaza, kazandi: fark > 0 }); this.arayuz.ekran('sonuc'); };
    if (!son) { this.durum = 'sonuc'; goster(); return; }
    const gizli = fark > 0 && this.puan.kaza === 0 && gizliSonAcik();
    this.durum = 'son'; this.arayuz.ekran('son'); this.ses.sonSahne(gizli); this.oynatici.basla(sonSec(fark, gizli), goster);
  }
  cizKare(dt: number, ham = 16) {
    const S = this.S, d = this.gorsel, K = this.kare; let gdt = dt;
    if (this.durum === 'kaza') { this.kazaT += dt; gdt = dt * ara(0.35, 1, kis((this.kazaT - 0.4) / 0.35, 0, 1)); }
    if (this.durum === 'duraklat') gdt = 0;
    const saat = this.sim.d.t; K.dt = gdt; K.zaman = this.zaman; K.bolumSaati = saat; K.d = d; K.gece = S.atm.gece; K.olaylar = this.olaylar; K.duraklatildi = this.durum === 'duraklat';
    if (this.durum === 'menu') { K.kabin = this.kabin.durum(4 + (this.zaman % 40)); } else if (this.durum !== 'son' && this.durum !== 'sonuc') K.kabin = this.kabin.durum(this.durum === 'kaza' ? saat + this.kazaT : saat); else K.kabin = this.kabin.durum((this.sonSaat += dt));
    if (this.durum === 'surus' || this.durum === 'kaza') this.sonSaat = saat;
    // Kaza sırasında yarış saati işler
    if (this.durum === 'kaza') { this.sim.d.t += dt; }
    if (this.durum === 'menu') this.menuKamera(dt);
    else if (this.oynatici.etkin) this.oynatici.guncelle(dt, K);
    else if (this.durum === 'kaza') { this.deniz.odak(this.odak); this.tk.kaza(this.odak, gdt); }
    else if (this.durum !== 'duraklat' && this.durum !== 'yukleme' && !this.oynatici.tut) this.tk.guncelle(d, dt);
    const ks = this.durum === 'kaza' ? this.odak : null, ox = ks ? ks.x : d.x, oy = d.y, oz = ks ? ks.z : d.z;
    S.guncelle(d.s, ox, oy, oz, this.zaman); A.kizakHiz.value = d.hiz;
    S.lambaGuncelle(this.dunya.lambalar, d.s); { const I = this.oynatici.isik; if (I.siddet > 0) { const l = S.lambalar[4]; l.position.set(I.x, I.y, I.z); l.intensity = I.siddet; } }
    for (const s of this.sistemler) s.guncelle(K); this.deniz.guncelle(K);
    this.ses.guncelle(K, this.kabin.fark(d.s, saat));
    this.vuru = Math.max(0, this.vuru - dt * 3);
    const P = S.son.p; P.bulanik.value = (this.durum === 'surus' ? kis((d.hiz - 7) / 17, 0, 1.15) : 0) * this.ayar.bulaniklik * 1.0;
    { const y = yolda(d.s + 45); _v.set(y.x, y.y + 1, y.z).project(S.kam); P.merkez.value.set(kis(_v.x * 0.5 + 0.5, 0.2, 0.8), kis(0.5 - _v.y * 0.5, 0.25, 0.65)); }
    renkAyari(d.s, P);
    if (this.durum === 'surus' || this.durum === 'kaza') this.hud(d, saat);
    S.ciz(); this.olaylar.length = 0; this.olc(ham);
  }
  private yakinEngeller(d: KizakDurum) { return this.dunya.engeller.filter((e: any) => Math.hypot(e.x - d.x, e.z - d.z) < 22 + Math.max(e.r ?? 0, e.en ?? 0, e.derinlik ?? 0)); }
  private replikYaz() {
    const k = this.kare, h = k.d.s > 2640 && k.d.s < 2700 || k.d.s > 2752 && k.d.s < 2790, R = this.rk; R.bolumSaati = k.bolumSaati; R.d = k.d; R.olaylar = this.olaylar; R.hayvanYakin = h;
    const r = this.replik.guncelle(R, this.kabin.fark(k.d.s, k.bolumSaati), this.mod); if (r) { this.arayuz.mesaj(r.kim, r.metin, r.ms); this.ses.arayuz('mesaj'); }
  }
  private rk = { bolumSaati: 0, d: null as any as KizakDurum, olaylar: [] as readonly Olay[], hayvanYakin: false };
  private sonSaat = 0; private hudV = { basladi: false, hiz: 0, sure: 0, puan: 0, carpan: 1, fark: 0, s: 0, kabinYon: null as null | { x: number; y: number }, kabinS: 0 }; private yonV = { x: 0, y: 0 };
  private hud(d: KizakDurum, saat: number) {
    const h = this.hudV, k = this.kare.kabin; h.basladi = d.basladi; h.hiz = this.durum === 'kaza' ? 0 : d.hiz * 3.6; h.sure = saat; h.puan = this.puan.puan; h.carpan = this.puan.carpan; h.fark = this.kabin.fark(d.s, saat); h.s = d.s; h.kabinS = k.s;
    _v.set(k.x, k.y - 2, k.z).applyMatrix4(this.S.kam.matrixWorldInverse); const arka = _v.z > 0; _v.applyMatrix4(this.S.kam.projectionMatrix);
    if (arka || Math.abs(_v.x) > 0.97 || Math.abs(_v.y) > 0.97) { let x = arka ? -_v.x : _v.x, y = arka ? -Math.abs(_v.y) : _v.y; const m = Math.max(Math.abs(x), Math.abs(y), 0.001); this.yonV.x = x / m; this.yonV.y = y / m; h.kabinYon = this.yonV; } else h.kabinYon = null;
    this.arayuz.suru(h);
    if (this.durum === 'surus') { this.replikYaz(); }
  }
  private menuKamera(dt: number) {
    const s0 = baslangic(this.basMod), s = s0 + (this.basMod === 'orman' ? 395 : this.basMod === 'koy' ? 660 : this.basMod === 'sehir' ? 150 : 236), t = this.zaman * 0.08, p = yandan(s, Math.sin(t) * 0.8 + 1.2), y = yolda(s + 26), k = this.S.kam;
    const D = this.gorsel, q = yandan(s + 6.5, -0.4); D.x = q.x; D.z = q.z; D.y = yukseklik(q.x, q.z); D.s = s + 6.5; D.burun = D.hareketYonu = q.yon + 0.25; D.hiz = 0; D.yatma = 0; D.kapanma = 0; D.kayma = 0; D.u = -0.4; D.egim = Math.atan2(yukseklik(q.x + Math.sin(D.burun), q.z - Math.cos(D.burun)) - D.y, 1);
    k.position.set(p.x, yukseklik(p.x, p.z) + 1.25 + Math.sin(t * 1.7) * 0.12, p.z); _v.set(y.x, y.y + 2.6, y.z); k.up.set(0, 1, 0); k.lookAt(_v); if (k.fov !== 48) { k.fov = 48; k.updateProjectionMatrix(); }
    this.kare.kabin = Object.assign(this.kare.kabin, this.kabinMenu(s + 60 + (this.zaman % 60) * 2)); void dt;
  }
  private kabinMenu(s: number) { return this.kabin.sDurum(s, this.zaman); }

  private olc(ms: number) {
    this.olcum.push(ms); if (this.olcum.length > 240) this.olcum.shift();
    // Otomatik kalite: 1,5 sn'lik ortanca 18,5 ms'yi aşarsa önce çözünürlük üç kademe iner, yetmezse kalite düşer
    if (this.durum === 'surus' && this.ayar.kalite === 'otomatik' && !this.sorguU.get('k') && !document.hidden && ++this.denge % 90 === 0) {
      const l = this.olcum.slice(-90).sort((a, b) => a - b)[45];
      if (l > 18.5 && this.S.olcekK > 0.75) { this.S.olcekK = Math.max(0.72, this.S.olcekK - 0.1); this.S.boyutla(this.kalite); this.olcum.length = 0; }
      else if (l > 22 && this.kalite !== 'dusuk' && this.denge > 360) { this.S.olcekK = 0.9; this.kaliteDegistir(this.kalite === 'yuksek' ? 'orta' : 'dusuk'); this.denge = 0; this.olcum.length = 0; }
    }
    if (this.hazirKare > 0 && --this.hazirKare === 0) { const l = [...this.olcum].sort((a, b) => a - b); (window as any).OLCUM = { kareMs: +l[l.length >> 1].toFixed(1), ucgen: this.S.r.info.render.triangles, cizim: this.S.r.info.render.drawCalls, s: +this.sim.d.s.toFixed(1), hiz: +this.sim.d.hiz.toFixed(1), durum: this.durum, gpu: this.S.webgpu }; (window as any).HAZIR = true; }
  }
  /** Denetim: ?bolum=orman&metre=420&poz=kayma&hud=0 ya da ?bolum=orman&oto=usta */
  private test() {
    const q = this.sorguU, m = this.mod, metre = +(q.get('metre') ?? 0), s = baslangic(m) + metre, poz = q.get('poz') ?? 'duz';
    this.puan.sifirla(s); this.replik.sifirla(); this.hudGizli = q.get('hud') === '0'; const oto = (q.get('oto') as Seviye) || 'orta';
    const son = () => { this.surusBaslat(); this.oto = new Surucu(oto, +(q.get('tohum') ?? 3), this.sorgu.tKoy0); };
    if (q.get('oto') && !q.get('metre')) { this.hazirla(m); son(); (window as any).HAZIR = true; return; }
    // Gerçek sürüşle gelinmiş an: bölüm başından ekransız koştur, sonra dondur
    this.hazirla(m); const su = new Surucu(oto, 3, this.sorgu.tKoy0); let n = 0; while (this.sim.d.s < s && n++ < 120 * 400 && !this.sim.d.kaza && !this.sim.d.bitti) { Object.assign(this.onceki, this.sim.d); this.sim.adim(su.girdi(this.sim.d)); }
    const d = this.sim.d; if (poz === 'kayma') { d.kayma = 1; d.kaymaYonu = Math.sign(yolda(d.s).egrilik) || 1; d.kaymaSuresi = 0.6; d.yatma = d.kaymaYonu; d.burun = d.hareketYonu + d.kaymaYonu * 0.6; d.yanalIvme = 8 * d.kaymaYonu; } if (poz === 'kapan') d.kapanma = 1; if (poz === 'hava') { d.havada = true; d.havaSuresi = 0.4; d.y += 0.8; }
    Object.assign(this.gorsel, d); this.arayuz.ekran('surus'); this.arayuz.gizle(this.hudGizli); this.tk.sifirla(); for (let i = 0; i < 30; i++) this.tk.guncelle(this.gorsel, 0.03); this.durum = 'surus'; this.simIlerle = () => { Object.assign(this.gorsel, d); };
    const ss = q.get('sonsahne'); if (ss) { delete (this as any).simIlerle; this.durum = 'son'; this.arayuz.ekran('son'); this.oynatici.basla(ss as any, () => { (window as any).SONBITTI = true; }); }
    if (q.get('oynat')) { delete (this as any).simIlerle; this.oto = su; }
    const bekle = () => { if (this.S.arazi.hazir) this.hazirKare = 25; else setTimeout(bekle, 60); }; setTimeout(bekle, 400);
  }
  private klip() {
    if (this.kayitci) { this.kayitci.stop(); return; }
    const ak = this.kanvas.captureStream(60), par: Blob[] = [], r = new MediaRecorder(ak, { videoBitsPerSecond: 16e6 }); this.kayitci = r;
    r.ondataavailable = (e) => par.push(e.data); r.onstop = () => { this.kayitci = null; const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(par, { type: r.mimeType })); a.download = 'son-teleferik.webm'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); this.arayuz.puanPatla('Klip kaydedildi'); }; r.start(); this.arayuz.puanPatla('Klip kaydı başladı'); setTimeout(() => { if (this.kayitci === r) r.stop(); }, 30000);
  }
  cokme(e: unknown) { try { this.arayuz?.ekran('webgpuYok'); if (this.S.r?.backend && !/webgpu|webgl|adapter|context/i.test(String(e))) { const y = this.kok.querySelector('.st-yok'); y!.querySelector('.st-baslik')!.textContent = M.webgpuYok.hataBaslik; y!.querySelector('.st-metin')!.textContent = M.webgpuYok.hataMetin; } } catch { this.kok.textContent = 'Oyun başlatılamadı: ' + String(e); } }
}
const _v = new THREE.Vector3();
/** Bölüm başına renk ayarı, yumuşak geçişli */
function renkAyari(s: number, P: Sahne['son']['p']) {
  const T: [number, number, [number, number, number], [number, number, number], number][] = [[0, 1.3, [1.02, 1, 0.97], [0, 0.004, 0.012], 1.12], [1100, 1.28, [1.04, 1, 0.93], [0.002, 0.006, 0.01], 1.12], [2300, 1.24, [1.05, 0.98, 0.97], [0.006, 0.002, 0.012], 1.1], [3100, 1.2, [1.02, 0.99, 1.0], [0.0, 0.003, 0.012], 1.08], [TOPLAM + 100, 1.2, [1.02, 0.99, 1.0], [0, 0.003, 0.012], 1.08]];
  let i = 0; while (i < T.length - 2 && T[i + 1][0] < s) i++; const a = T[i], b = T[i + 1], t = kis((s - a[0]) / (b[0] - a[0]), 0, 1);
  P.doygun.value = ara(a[1], b[1], t); P.sicak.value.setRGB(ara(a[2][0], b[2][0], t), ara(a[2][1], b[2][1], t), ara(a[2][2], b[2][2], t)); P.golge.value.setRGB(ara(a[3][0], b[3][0], t), ara(a[3][1], b[3][1], t), ara(a[3][2], b[3][2], t)); P.kontrast.value = ara(a[4], b[4], t);
}
void BOLUMLER;
