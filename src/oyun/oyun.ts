import * as THREE from 'three/webgpu';
import type { BolumId, Girdi, KizakDurum, Olay } from '../contracts/types';
import { OLAGAN, type EsyaTuru, type GunlukInis, type HayaletKare, type Kural, type Madalya, type MenuEk, type Meydan, type Secim, type SonucEk, type YarisModu } from '../contracts/ilerleme';
import type { DenizSistemi, HayaletSistemi, Kalite, Kare, SesSistemi, Sistem, YanKarakter } from '../contracts/sahne';
import { KareSiniri } from '../core/kare';
import { ara, kis } from '../core/rng';
import { TopluDerleme } from '../render/derle';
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
import { Atolye } from './atolye';
import { GorevDefteri } from './gorev';
import type { LigDurum, Sinav } from '../contracts/ek';
import { ANILAR } from '../sim/ani';
import { AniGorsel } from '../efekt/ani';
import { SurprizYonetmeni } from '../efekt/surpriz';
import { FotoKamera, fotoCek } from './foto';
import { sinavBul, sinavIlerleme, sinavIsle, sinavlar } from './sinav';
import { TekrarYonetmen, type TekrarAn } from './tekrar';
import { AniSim } from '../sim/ani';
import { Kariyer } from './kariyer';
import { ligDurum, ligGecilen } from './lig';
import { RozetDefteri } from './rozet';
import { bugun, gunlukDurum, gunlukIsle, gunlukOdul, gununInisi } from './gunluk';
import { HayaletKayit, hayaletOku, HayaletOynatici, hayaletYaz } from './hayalet';
import { madalyaBul, sonrakiMadalya } from './madalya';
import { hedefSoz, sureYaz as sureSoz, VurguSirasi } from './vurgu';
import { meydanBaglantisi, meydanOku } from './meydan';
import { OzetToplayici } from './ozet';
import { JetonSim } from '../sim/jeton';
import { KardanAdamSim } from '../sim/kardanadam';
import { SahneOynatici } from './arasahne';
import { arayuzKur, type Arayuz } from '../ui/index';
import { GirdiYoneticisi } from '../ui/girdi';
import { ayarlariOku, gizliSonAcik, MODLAR, rekorOku, rekorYaz, type Ayarlar } from '../ui/kayit';
import { sonSec } from '../hikaye/sahneler';
import { ReplikYoneticisi } from '../hikaye/replik';
import { M } from '../ui/dil';
import { karakterYukle } from '../karakter/index';
import { bitkiKur } from '../bitki/index';
import { teleferikKur, yapiKur } from '../yapi/index';
import { efektKur, type EfektSistemi } from '../efekt/index';
import { sesKur } from '../audio/index';

type Durum = 'yukleme' | 'menu' | 'acilis' | 'surus' | 'kaza' | 'duraklat' | 'son' | 'sonuc';
const TK0 = (tablo as any).koy0 as number;
const aciAra = (a: number, b: number, t: number) => { let d = b - a; d = Math.atan2(Math.sin(d), Math.cos(d)); return a + d * t; };

export class Oyun {
  S = new Sahne(); durum: Durum = 'yukleme'; mod: KabinModu = 'zirve';
  sim!: KizakSim; onceki!: KizakDurum; gorsel!: KizakDurum; dunya!: DunyaVerisi; sorgu!: DunyaSorgu; kabin!: Kabin;
  tk!: TakipKamera; puan = new Puan(); arayuz!: Arayuz; girdi!: GirdiYoneticisi; ayar!: Ayarlar; replik!: ReplikYoneticisi;
  deniz!: DenizSistemi; ece!: YanKarakter; kemal!: YanKarakter; ses!: SesSistemi; tel!: Sistem & { kabin: THREE.Object3D; eceYeri: THREE.Object3D };
  yayin = new TekrarYonetmen(); private anlar: TekrarAn[] = []; private izliyor = false; private sonKod = ''; private sinav: Sinav | null = null; foto!: FotoKamera; surpriz = new SurprizYonetmeni(); aniG = new AniGorsel(); private kosuNo = 0;
  ani = new AniSim(); rozet = new RozetDefteri(); kariyer = new Kariyer(); jeton = new JetonSim(); adam = new KardanAdamSim(); ozet = new OzetToplayici(); defter = new GorevDefteri(); atolye = new Atolye(); hKayit = new HayaletKayit(); hayalet: HayaletOynatici | null = null; hGorsel!: HayaletSistemi; efekt!: EfektSistemi;
  /** Bu yarışın türü: ikisi de null ise olağan */ gunluk: GunlukInis | null = null; yarisMeydan: Meydan | null = null; gelenMeydan = meydanOku(location.hash); private kural: Kural = OLAGAN; private sonKosu: Meydan | null = null;
  private atolyede = false; private bakilan: EsyaTuru = 'boya'; private acilisGoruldu = false; private hKare: HayaletKare = { s: 0, x: 0, y: 0, z: 0, burun: 0, egim: 0, yalpa: 0, yatma: 0, kapanma: 0, kayma: 0 }; private dondur = false; private testKam = '';
  sistemler: Sistem[] = []; oynatici!: SahneOynatici; kalite: Kalite = 'yuksek';
  private birikim = 0; private sonT = 0; zaman = 0; private olaylar: Olay[] = []; private kn = 0; private kazaT = 0; private uzaklik = 0; private oto: Surucu | null = null;
  private kare!: Kare; private odak = new THREE.Vector3(); private sorguU = new URLSearchParams(location.search); private hudGizli = false; private kayTut = false; /** Kalan ağır çekim (sn) ve yumuşatılmış zaman akışı */ private agirT = 0; private akis = 1; private demo: { sim: KizakSim; su: Surucu; bir: number } | null = null; private kayitci: MediaRecorder | null = null;
  private olcum: number[] = []; private denge = 0; private menuS = 40; private donuk = false; private vuru = 0; private basMod: KabinModu = 'zirve'; private hazirKare = 0; private yenidenIstek = 0;
  constructor(private kanvas: HTMLCanvasElement, private kok: HTMLElement) {}

  async baslat() {
    const q = this.sorguU; this.ayar = ayarlariOku();
    this.arayuz = arayuzKur(this.kok, {
      basla: (m) => this.yeniYaris(m, true), devam: () => this.devam(), yeniden: () => this.basla(this.mod, false), menu: () => this.menu(), duraklat: () => this.duraklat(),
      ayarDegisti: (a) => { this.ayar = a; this.ayarUygula(); }, bolumOnizle: (m) => { if (this.durum === 'menu') this.onizle(m); }, sesTik: (ad) => this.ses?.arayuz(ad as any), odul: (ad, v) => this.ses?.odul(ad, v),
      gunluk: () => { const i = gununInisi(bugun()); this.yeniYaris(i.mod, false, i); }, meydan: () => { const m = this.gelenMeydan; if (m) this.yeniYaris(m.mod, false, null, m); }, meydanBaglantisi: () => (this.sonKosu ? meydanBaglantisi(this.sonKosu) : null),
      menuEk: () => this.menuEk(), atolye: this.atolye, seviye: () => this.defter.seviye().no,
      lig: () => this.arayuz.ligAc({ lig: (['zirve', 'orman', 'koy', 'sehir'] as const).map((b) => { const enIyi = rekorOku(b)?.sure ?? null; return { ...ligDurum(b, enIyi), enIyi }; }), sinavlar: sinavlar(this.defter.seviye().no) }),
      rozet: () => this.arayuz.rozetAc({ rozetler: this.rozet.liste(), kariyer: this.kariyer.satirlar() }), album: () => this.arayuz.albumAc({ anilar: [...ANILAR], bulunan: this.ani.bulunan }),
      gorevDegistir: (i) => { this.defter.degistir(i); }, gorevDegisebilir: () => this.defter.degisebilir(), sinavBasla: (id) => this.sinavBasla(id), izle: () => this.izle(),
      fotoAc: () => { if (this.durum !== 'duraklat') return; this.foto.ac(this.S.kam, this.gorsel); this.arayuz.fotoAc(this.foto); }, fotoKapat: () => this.fotoKapat(), fotoCek: () => fotoCek(this.kanvas, () => this.S.ciz()),
      atolyeAcik: (a) => { this.atolyede = a; if (!a) this.stilUygula(this.atolye.secim); }, atolyeBak: (t) => { this.bakilan = t; }, esyaDene: (s) => this.stilUygula(s),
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
    this.derleme = new TopluDerleme(r); this.derleme.basla(); // ağaç kartları pişti; bundan sonraki boru hatları paralel derlenir
    this.hGorsel = kar.hayalet; this.efekt = efekt; efekt.bagla(this.jeton, this.adam); this.deniz = kar.deniz; this.ece = kar.ece; this.kemal = kar.kemal; this.tel = tel;
    this.sistemler = [bitki, yapi, tel, efekt]; (this as any).yapi = yapi; (efekt as any).bacalarAyarla?.(yapi.bacalar);
    for (const s of [...this.sistemler, this.deniz]) this.S.sahne.add(s.grup);
    this.S.sahne.add(this.kemal.grup, this.hGorsel.grup); this.kemal.grup.visible = false; tel.eceYeri.add(this.ece.grup); this.ece.poz('ayakta', 0);
    this.girdi = new GirdiYoneticisi(this.kok, this.ayar.tuslar); this.arayuz.girdiBagla(this.girdi);
    await this.surpriz.kur(); this.aniG.bagla(ANILAR, this.ani.bulunan); this.S.sahne.add(this.surpriz.grup, this.aniG.grup);
    this.sorgu = new DunyaSorgu(0); this.foto = new FotoKamera(this.sorgu); this.tk = new TakipKamera(this.S.kam, this.sorgu); this.replik = new ReplikYoneticisi();
    this.oynatici = new SahneOynatici(this);
    this.adrestenStil(q);
    this.hazirla((q.get('bolum') as KabinModu) ?? 'zirve');
    this.kareKur(); this.ayarUygula(); this.tuslar();
    addEventListener('resize', () => this.S.boyutla(this.kalite)); document.addEventListener('visibilitychange', () => { this.sonT = 0; if (document.hidden && this.durum === 'surus' && !this.oto) this.duraklat(); });
    this.arayuz.yukleme(0.75, 'Işık ayarlanıyor');
    // Gölgelendiricileri önceden derle: her bölümden birer kare çiz
    this.S.r.setAnimationLoop((t) => { if (this.kareSiniri.gec(t, this.ayar.kare60 ? 1000 / 60 : 0)) this.dongu(t); });
    if (q.get('metre') || q.get('oto')) { await this.derlemeBitsin(); this.test(); } else await this.isit();
  }
  /** Her bölümü bir kez çizer; sürüşte ilk kullanım takılması olmaz */
  private async isit() {
    this.donuk = true;
    for (const [i, s] of [3700, 3480, 2800, 2650, 1640, 1400, 620, this.menuS].entries()) {
      const p = yolda(s); this.gorsel = this.onceki = ilkDurum(s, 15); this.tk.sifirla(); this.tk.guncelle(this.gorsel, 0.016);
      this.S.arazi.guncelle(p.x, p.z, true); this.cizKare(0.016); await new Promise((c) => requestAnimationFrame(c)); this.arayuz.yukleme(0.75 + 0.03 * i, 'Işık ayarlanıyor');
    }
    const tumu = async () => {
    // Bütün ağlar bir kez çizilir: tampon ve gölgelendirici yüklemesi sürüşe takılma olarak düşmesin
    { const e: [THREE.Object3D, boolean, boolean][] = []; for (const g of [...this.sistemler.map((x) => x.grup), this.deniz.grup, this.kemal.grup, this.hGorsel.grup, this.surpriz.grup, this.aniG.grup]) g.traverse((o) => { e.push([o, o.visible, o.frustumCulled]); o.visible = true; o.frustumCulled = false; });
      for (let i = 0; i < 2; i++) { this.S.ciz(); await new Promise((c) => requestAnimationFrame(c)); } for (const [o, v, f] of e) { o.visible = v; o.frustumCulled = f; } }
    };
    await tumu(); await this.derlemeBitsin(); await tumu(); // ilkinde boru hatları istenir, ikincisinde gerçekten çizilir
    this.hazirla(this.mod); this.tk.sifirla(); this.tk.guncelle(this.gorsel, 0.016); this.S.arazi.guncelle(this.S.kam.position.x, this.S.kam.position.z, true);
    for (let i = 0; i < 400 && this.S.arazi.kalan > 12; i++) await new Promise((c) => setTimeout(c, 25));
    this.donuk = false; this.arayuz.yukleme(1, 'Hazır'); this.menu(); setTimeout(() => ((window as any).HAZIR = true), 600);
  }
  private derleme!: TopluDerleme;
  /** Paralel derlemeyi bekler, sonra yarım pişen gök yansımasını yeniler */
  private async derlemeBitsin() { await this.derleme.bekle((p) => this.arayuz.yukleme(0.85 + 0.13 * p, 'Işık ayarlanıyor')); this.derleme.bitir(); this.S.ortamTazele(); }
  private tahminKalite(): Kalite { return /Mobi|Android/i.test(navigator.userAgent) ? 'dusuk' : 'yuksek'; }
  private ayarUygula() {
    const a = this.ayar; this.tk.yatmaAcik = a.kameraYatma; this.tk.sarsintiAcik = a.sarsinti; if (this.girdi) this.girdi.titresimAcik = a.sarsinti; this.ses?.ayar(a.ses);
    if (a.kalite !== 'otomatik' && a.kalite !== this.kalite && !this.sorguU.get('k')) this.kaliteDegistir(a.kalite);
  }
  kaliteDegistir(k: Kalite) { this.kalite = k; this.S.son.kur(k); this.S.arazi.olcek = { dusuk: 0.6, orta: 0.85, yuksek: 1, sinematik: 1.4 }[k]; for (const s of this.sistemler) s.kaliteAyarla?.(k); this.S.boyutla(k); }

  /** Bölümü baştan kurar; yükleme yok */
  hazirla(m: KabinModu, s = baslangic(m), hiz = 0, t = 0) {
    if (this.kare) this.kare.bitis = bitisS(m);
    this.mod = m; this.sorgu.tKoy0 = m === 'tam' ? TK0 : 0; if ((this as any).yapi) (this as any).yapi.tKoy0 = this.sorgu.tKoy0;
    this.kabin = new Kabin(m); this.sim = new KizakSim(ilkDurum(s, hiz, t), this.sorgu, bitisS(m), this.kural); this.onceki = { ...this.sim.d }; this.gorsel = { ...this.sim.d }; this.kn = s; this.birikim = 0; this.deniz.sifirla();
  }
  /** Menüden, günün inişinden ya da meydan okumadan; R ile yeniden başlatma türü korur */
  yeniYaris(m: KabinModu, ilkMi: boolean, gunluk: GunlukInis | null = null, meydan: Meydan | null = null) { this.sinav = null; this.gunluk = gunluk; this.yarisMeydan = meydan; this.kural = gunluk?.kural ?? OLAGAN; this.jeton.carpan = this.kural.jeton; if (!this.sorguU.get('gok')) this.S.gokSec(gunluk?.gok ?? this.atolye.secim.gok); this.basla(m, ilkMi); }
  private hayaletBul(m: YarisModu) { if (this.yarisMeydan) { const h = new HayaletOynatici(this.yarisMeydan.hayalet); return h.gecerli ? h : null; } return this.gunluk || this.sinav || this.oto ? null : hayaletOku(m); }
  private stilUygula(s: Secim) { this.deniz.stil(s); this.efekt.izStili(s.iz); this.S.gokSec(this.gunluk?.gok ?? s.gok); }
  menuEk(): MenuEk {
    const g = bugun(), madalya = Object.fromEntries(MODLAR.map((m) => { const r = rekorOku(m); return [m, r ? madalyaBul(m, r.sure) : 0]; })) as Record<YarisModu, Madalya>, m = this.gelenMeydan;
    const gd = gunlukDurum(g);
    return { jeton: this.atolye.jeton, seviye: this.defter.seviye(), gorev: this.defter.aktif(), madalya, lig: Object.fromEntries((['zirve', 'orman', 'koy', 'sehir'] as const).map((b) => [b, ligDurum(b, rekorOku(b)?.sure ?? null)])) as Record<BolumId, LigDurum>, gunluk: { ...gununInisi(g), ...gd, odul: gd.bugun ? 0 : gunlukOdul(gd.seri + 1) }, meydan: m && { ad: m.ad, mod: m.mod, sure: m.sure } };
  }
  basla(m: KabinModu, ilkMi: boolean) {
    this.ses?.sustur(false); // duraklatmadan da gelinir
    this.agirT = 0; this.akis = 1; this.izleBit(); this.anlar.length = 0;
    { const y = m + (this.gunluk?.gun ?? '') + (this.yarisMeydan ? 'm' : ''); this.tekrar = y === this.sonYaris ? this.tekrar + 1 : 0; this.sonYaris = y; }
    void this.ses.baslat(); this.hazirla(m); this.puan.sifirla(this.sim.d.s); this.jeton.sifirla(); this.adam.sifirla(); this.ani.sifirla(); this.aniG.sifirla(); this.surpriz.basla(Math.floor(performance.now()) + ++this.kosuNo * 7919, baslangic(m), bitisS(m), this.S.atm.gece > 0.5); this.ozet.sifirla(m, !!this.gunluk); this.hKayit.sifirla(); this.hayalet = this.hayaletBul(m); this.replik.sifirla(); this.arayuz.vurgu('', 'hedef', 0); this.vurgu.basla(baslangic(m), bitisS(m), this.sinav || this.oto ? null : this.gunluk ? this.gunluk.tanim : this.yarisMeydan ? `${this.yarisMeydan.ad}: ${sureSoz(this.yarisMeydan.sure)}` : hedefSoz(m, rekorOku(m)?.sure ?? null)); this.tk.sifirla(); this.ses.kaza(false); this.arayuz.kaza(false); this.arayuz.karartma(0); this.basMod = m;
    if (ilkMi && !this.acilisGoruldu && (m === 'zirve' || m === 'tam') && !this.sorguU.get('oto')) { this.acilisGoruldu = true; this.durum = 'acilis'; this.arayuz.ekran('acilis'); this.oynatici.basla('acilis', () => this.surusBaslat()); }
    else this.surusBaslat();
  }
  private surusBaslat() { this.oynatici.dur(); this.durum = 'surus'; this.arayuz.siyahBant(false); this.arayuz.ekran('surus'); this.arayuz.gizle(this.hudGizli); this.kayTut = this.girdi.oku().kay; } // sahneyi geçen basış yarışı başlatmasın, sonraki ilk basış başlatsın
  sinavBasla(id: string) { const s = sinavBul(id); if (!s?.acik) return; this.gunluk = this.yarisMeydan = null; this.sinav = s; this.kural = s.kural; this.jeton.carpan = s.kural.jeton; this.S.gokSec(s.gok ?? this.atolye.secim.gok); this.basla(s.mod, false); this.arayuz.puanPatla(s.hedef); }
  private izle() { this.izliyor = this.yayin.basla(this.sonKod, this.anlar); this.arayuz.izleniyor(this.izliyor); }
  private izleBit() { if (!this.izliyor) return; this.izliyor = false; this.yayin.bitir(); this.arayuz.izleniyor(false); }
  private fotoKapat() { this.foto.kapat(); this.arayuz.fotoKapat(); }
  menu() { this.ses?.sustur(false); this.izleBit(); this.sinav = null; this.surpriz.sifirla(); this.oynatici.dur(); this.durum = 'menu'; this.gunluk = this.yarisMeydan = null; this.kural = OLAGAN; this.jeton.carpan = 1; this.jeton.sifirla(); this.adam.sifirla(); if (!this.sorguU.get('gok')) this.S.gokSec(this.atolye.secim.gok); this.hazirla(this.basMod); this.arayuz.kaza(false); this.arayuz.siyahBant(false); this.arayuz.ekran('menu'); this.ses?.kaza(false); }
  private onizle(m: KabinModu) { this.basMod = m; this.hazirla(m); this.tk.sifirla(); }
  duraklat() { if (this.durum !== 'surus' && this.durum !== 'kaza') return; this.uzaklik = this.durum === 'kaza' ? 1 : 0; this.durum = 'duraklat'; this.arayuz.ekran('duraklat'); this.ses.sustur(true); }
  /** Arayüzdeki "devam" ve "geç" düğmeleri de buraya gelir; sahnede ve kazada kay tuşu gibi davranır */
  devam() { if (this.durum === 'acilis' || this.durum === 'son' || this.durum === 'kaza') { this.tus('kay'); return; } if (this.durum !== 'duraklat') return; this.durum = this.uzaklik ? 'kaza' : 'surus'; this.arayuz.ekran('surus'); this.ses.sustur(false); this.kayTut = true; this.sonT = 0; }
  private tuslar() {
    for (const ad of ['kay', 'yeniden', 'bolumSec', 'klip', 'gizle', 'duraklat'] as const) this.girdi.dinle(ad, () => this.tus(ad));
  }
  private tus(ad: 'kay' | 'yeniden' | 'bolumSec' | 'klip' | 'gizle' | 'duraklat') {
      if (this.foto?.acik) { if (ad === 'duraklat') this.fotoKapat(); return; }
      if (this.izliyor && ad !== 'yeniden') { this.izleBit(); return; }
      if (ad === 'gizle') { this.hudGizli = !this.hudGizli; this.arayuz.gizle(this.hudGizli); return; }
      if (ad === 'klip') { this.klip(); return; }
      if (this.durum === 'acilis' || this.durum === 'son') { if (ad === 'kay' || ad === 'duraklat') this.oynatici.atla(); return; }
      if (ad === 'duraklat') { this.durum === 'duraklat' ? this.devam() : this.duraklat(); return; }
      if (ad === 'yeniden' && ['surus', 'kaza', 'sonuc', 'duraklat'].includes(this.durum)) { this.basla(this.mod, false); return; }
      if (ad === 'bolumSec' && this.durum !== 'yukleme') { this.menu(); return; }
      if (ad === 'kay' && this.durum === 'kaza' && this.kazaT > 0.25) this.kontrolNoktasi();
  }
  /** Kazadan dönüş: yükleme yok, tek karede */
  kontrolNoktasi() {
    const a = performance.now(), t = this.sim.d.t, s = this.kn, k = this.puan;
    this.hazirla(this.mod, s, s > baslangic(this.mod) ? 9 : 0, s > baslangic(this.mod) ? t : 0); k.konum(s); this.tk.sifirla(); this.durum = 'surus'; this.ses.kaza(false); this.arayuz.kaza(false); this.kayTut = this.girdi.oku().kay;
    (window as any).DONUS_MS = performance.now() - a;
  }
  private kareKur() { this.kare = { dt: 0, zaman: 0, bolumSaati: 0, kamera: this.S.kam, d: this.gorsel, kabin: this.kabin.durum(0), gece: 0, olaylar: [], duraklatildi: false, kombo: this.puan.kombo, bitis: bitisS(this.mod) }; }

  private kareSiniri = new KareSiniri();
  private dongu(ms: number) {
    const dt = this.sonT ? Math.min(0.1, (ms - this.sonT) / 1000) : 1 / 60; const ham = this.sonT ? ms - this.sonT : 16.7; this.sonT = ms; if (this.donuk) return;
    this.akis += ((this.agirT > 0 ? 0.28 : 1) - this.akis) * (1 - Math.exp(-dt * 22)); this.agirT = Math.max(0, this.agirT - dt); if (this.durum !== 'surus' && this.durum !== 'sonuc') this.akis = 1; const adt = dt * this.akis;
    this.zaman += adt; this.olaylar.length = 0; if (this.durum !== 'surus') this.girdi.oku();
    if (this.durum === 'surus') this.simIlerle(adt); else if (this.durum === 'son' || this.durum === 'sonuc') { if (!this.izliyor) this.yavasla(adt); }
    this.cizKare(adt, ham);
  }
  private simIlerle(dt: number) {
    this.birikim += dt; const G = this.oto ? null : this.girdi.oku(); if (G && this.kayTut) { if (G.kay) G.kay = false; else this.kayTut = false; } this.sim.olaylar.length = 0;
    while (this.birikim >= DT) {
      Object.assign(this.onceki, this.sim.d); this.sim.adim(G ?? this.oto!.girdi(this.sim.d)); this.jeton.kontrol(this.sim.d, this.sim.olaylar); this.adam.kontrol(this.sim.d, this.sim.olaylar); if (G) this.ani.kontrol(this.sim.d, this.sim.olaylar); this.hKayit.ekle(this.sim.d); this.birikim -= DT;
      if (this.sim.d.kaza || this.sim.d.bitti) break;
    }
    for (const o of this.sim.olaylar) { this.olaylar.push(o); this.girdi.titret(o.tur, o.deger); if (this.anlar.length < 4000) this.anlar.push({ t: o.t, tur: o.tur }); } this.agirCekim(); this.araDurum(this.birikim / DT);
    const d = this.sim.d; for (const o of this.puan.guncelle(d, this.olaylar)) { this.arayuz.olay(o); this.ses.puan(o); this.girdi.titret(o.tur, o.seviye); } this.ozet.guncelle(d, this.olaylar, this.puan.kombo.halka);
    if (d.s > this.kn + 130 && Math.abs(d.u) < yolda(d.s).en / 2 && !d.havada && Math.abs(yolda(d.s + 15).egrilik) < 0.012) this.kn = d.s;
    if (d.kaza) { this.durum = 'kaza'; this.kazaT = 0; this.vuru = 1; Object.assign(this.gorsel, d); this.deniz.kazaBasla(this.gorsel, this.yakinEngeller(d)); this.tk.bakis.set(d.x, d.y + 0.7, d.z); this.ses.kaza(true); this.arayuz.kaza(true); this.replikYaz(); }
    else if (d.bitti) this.bitir();
  }
  /** Büyük anlarda zaman ağırlaşır; yarış saati simülasyonla birlikte yavaşladığı için süreyi etkilemez */
  private agirCekim() { if (!this.ayar.sarsinti) return; for (const o of this.olaylar) { const s = o.tur === 'numara' ? 0.2 : o.tur === 'yakinGecis' && o.deger < 0.22 ? 0.12 : o.tur === 'turbo' && o.deger > 2 ? 0.05 : o.tur === 'kardanadam' ? 0.045 : o.tur === 'bitis' ? 0.55 : 0; this.agirT = Math.max(this.agirT, s); } }
  private araDurum(f: number) {
    const a = this.onceki, b = this.sim.d, g = this.gorsel; Object.assign(g, b);
    for (const k of ['x', 'y', 'z', 'hiz', 'yatma', 'kapanma', 'kayma', 'egim', 'yalpa', 'yanalIvme', 's', 'u', 't', 'sarj', 'turbo', 'donus'] as const) g[k] = ara(a[k], b[k], f);
    g.hareketYonu = aciAra(a.hareketYonu, b.hareketYonu, f); g.burun = aciAra(a.burun + a.donus, b.burun + b.donus, f);
  }
  /** Bitişten sonra kar püskürterek yan durur */
  private yavasla(dt: number) {
    const d = this.gorsel; d.sarj = d.turbo = d.turboGuc = d.donus = 0; if (d.hiz > 0.05) { d.hiz = Math.max(0, d.hiz - 7.5 * dt); d.x += Math.sin(d.hareketYonu) * d.hiz * dt; d.z -= Math.cos(d.hareketYonu) * d.hiz * dt; d.kayma = Math.min(1, d.kayma + dt * 5) * kis(d.hiz / 2, 0, 1); d.kaymaYonu = 1; d.kaymaSuresi = 1; d.burun = aciAra(d.burun, d.hareketYonu + 1.15, 1 - Math.exp(-dt * 5)); d.y = yukseklik(d.x, d.z); d.kapanma *= 0.9; d.yatma *= 0.95; d.havada = false; }
  }
  private sinavBitir(t: number, fark: number, p: number) {
    const s = this.sinav!, o = this.ozet.bitir({ bitti: true, kazandi: fark > 0, sure: t, fark, puan: p }), gecti = sinavIsle(s.id, o); if (gecti) this.atolye.kazan(s.odul); this.sonKod = this.hKayit.kodla(); this.sonKosu = null;
    this.ses.arayuz(gecti ? 'rekor' : 'bitis'); this.efekt.kutla(gecti ? 3 : 0, this.gorsel); this.durum = 'sonuc'; this.arayuz.siyahBant(false);
    this.arayuz.sonuc({ mod: this.mod, sure: t, fark, puan: p, rekor: false, kaza: this.puan.kaza, kazandi: fark > 0, ek: null, haber: gecti ? `${s.ad} sınavını geçtin: +${s.odul} jeton` : `${s.ad}: ${s.hedef}. ${sinavIlerleme(s.id, o)}` });
  }
  private bitir() {
    const t = this.sim.d.t, fark = this.kabin.sure - t, p = Math.round(this.puan.bitir()), son = this.mod === 'sehir' || this.mod === 'tam';
    if (this.sinav && !this.oto) { this.sinavBitir(t, fark, p); return; }
    const ek = this.oto ? null : this.odulHesapla(t, fark, p), rekor = this.oto || this.gunluk ? !!ek && ek.enIyi !== null && t < ek.enIyi : rekorYaz(this.mod, { sure: t, puan: p, kaza: this.puan.kaza, kazandi: fark > 0 });
    this.ses.arayuz(rekor ? 'rekor' : 'bitis'); this.efekt.kutla(ek?.madalya ? (ek.madalya.simdi > ek.madalya.once ? ek.madalya.simdi : +rekor) : +rekor, this.gorsel);
    const goster = () => { this.durum = 'sonuc'; this.arayuz.siyahBant(false); this.arayuz.sonuc({ mod: this.mod, sure: t, fark, puan: p, rekor, kaza: this.puan.kaza, kazandi: fark > 0, ek }); };
    if (!son) { this.durum = 'sonuc'; goster(); return; }
    const gizli = fark > 0 && this.puan.kaza === 0 && gizliSonAcik();
    this.durum = 'son'; this.arayuz.ekran('son'); this.ses.sonSahne(gizli); this.oynatici.basla(sonSec(fark, gizli), goster);
  }
  /** Bitişin bütün ödülleri. rekorYaz'dan önce çağrılır: önceki en iyiyle karşılaştırır. */
  private odulHesapla(t: number, fark: number, puan: number): SonucEk {
    const m = this.mod, G = this.gunluk, o = this.ozet.bitir({ bitti: true, kazandi: fark > 0, sure: t, fark, puan }), once = rekorOku(m), enIyi = G ? gunlukDurum(G.gun).enIyi : (once?.sure ?? null), gorev = this.defter.isle(o), rozet = this.rozet.isle(o); this.kariyer.isle(o);
    const mo = once ? madalyaBul(m, once.sure) : 0, ms = madalyaBul(m, Math.min(t, once?.sure ?? Infinity)), madalya = G ? null : { once: mo, simdi: ms, sonraki: sonrakiMadalya(m, t) }, g = G ? gunlukIsle(G.gun, t) : null, kod = this.hKayit.kodla(), Y = this.yarisMeydan;
    if (!G && (!once || t < once.sure)) hayaletYaz(m, kod);
    this.sonKod = kod; this.sonKosu = G ? null : { mod: m, sure: t, puan, ad: '', hayalet: kod };
    this.atolye.kazan(o.jeton + gorev.jeton + (g?.odul ?? 0) + (madalya && ms > mo ? 25 * ms : 0));
    return { ozet: o, rozet, lig: !G && m !== 'tam' ? ligGecilen(m, once?.sure ?? null, t) : [], enIyi, madalya, jeton: o.jeton, cuzdan: this.atolye.jeton, enKombo: o.enKombo, gorev, gunluk: g, meydan: Y ? { ad: Y.ad, sure: Y.sure, gecti: t < Y.sure } : null };
  }
  cizKare(dt: number, ham = 16) {
    const S = this.S, d = this.gorsel, K = this.kare; let gdt = dt;
    if (this.durum === 'kaza') { this.kazaT += dt; gdt = dt * ara(0.35, 1, kis((this.kazaT - 0.4) / 0.35, 0, 1)); }
    if (this.durum === 'duraklat' || this.dondur) gdt = 0;
    const saat = this.sim.d.t; K.dt = gdt; K.zaman = this.zaman; K.bolumSaati = saat; K.d = d; K.gece = S.atm.gece; K.olaylar = this.olaylar; K.duraklatildi = this.durum === 'duraklat';
    if (this.durum === 'menu') { K.kabin = this.kabin.durum(4 + (this.zaman % 40)); } else if (this.durum !== 'son' && this.durum !== 'sonuc') K.kabin = this.kabin.durum(this.durum === 'kaza' ? saat + this.kazaT : saat); else K.kabin = this.kabin.durum((this.sonSaat += dt));
    if (this.durum === 'surus' || this.durum === 'kaza') this.sonSaat = saat;
    // Kaza sırasında yarış saati işler
    if (this.durum === 'kaza') { this.sim.d.t += dt; }
    if (this.izliyor) { const r = this.yayin.guncelle(dt, S.kam); if (r) Object.assign(d, r.kare, { hiz: r.hiz, kayma: Math.abs(r.kare.kayma), kaymaYonu: Math.sign(r.kare.kayma), hareketYonu: r.kare.burun, havada: false }); else this.izleBit(); }
    else if (this.foto.acik) this.foto.guncelle(dt);
    else if (this.durum === 'menu') this.menuKamera(dt);
    else if (this.oynatici.etkin) this.oynatici.guncelle(dt, K);
    else if (this.durum === 'kaza') { this.deniz.odak(this.odak); this.tk.kaza(this.odak, gdt); }
    else if (this.durum !== 'duraklat' && this.durum !== 'yukleme' && !this.oynatici.tut) this.tk.guncelle(d, dt, this.olaylar);
    if (this.testKam) this.denetimKamerasi();
    { const H = this.hayalet, a = (this.durum === 'surus' || this.durum === 'kaza') && H && saat > 0 && H.kare(this.durum === 'kaza' ? saat : d.t, this.hKare); this.hGorsel.goster(a ? this.hKare : null, gdt, this.zaman); }
    const ks = this.durum === 'kaza' ? this.odak : null, ox = ks ? ks.x : d.x, oy = d.y, oz = ks ? ks.z : d.z;
    S.guncelle(d.s, ox, oy, oz, this.zaman); A.kizakHiz.value = d.hiz;
    S.lambaGuncelle(this.dunya.lambalar, d.s); { const I = this.oynatici.isik; if (I.siddet > 0) { const l = S.lambalar[4]; l.position.set(I.x, I.y, I.z); l.intensity = I.siddet; } }
    for (const s of this.sistemler) s.guncelle(K); this.deniz.guncelle(K); this.surpriz.guncelle(d, gdt, this.zaman); this.aniG.guncelle(d, gdt, this.zaman);
    this.ses.guncelle(K, this.kabin.fark(d.s, saat));
    this.vuru = Math.max(0, this.vuru - dt * 3);
    const P = S.son.p; P.bulanik.value = (this.durum === 'surus' ? kis((d.hiz - 7) / 17, 0, 1.15) : 0) * this.ayar.bulaniklik * 1.0;
    { const y = yolda(d.s + 45); _v.set(y.x, y.y + 1, y.z).project(S.kam); P.merkez.value.set(kis(_v.x * 0.5 + 0.5, 0.2, 0.8), kis(0.5 - _v.y * 0.5, 0.25, 0.65)); }
    renkAyari(d.s, P); S.atm.renkEk(P);
    P.turbo.value += ((d.turbo > 0 ? d.turboGuc / 3 : 0) - P.turbo.value) * (1 - Math.exp(-gdt * 8)); P.vurus.value *= Math.exp(-gdt * 5);
    for (const o of this.olaylar) P.vurus.value = Math.max(P.vurus.value, o.tur === 'numara' ? 1 : o.tur === 'turbo' ? o.deger / 3 : o.tur === 'kardanadam' ? 0.4 : 0);
    if (this.durum === 'surus' || this.durum === 'kaza') this.hud(d, saat);
    S.ciz(); this.olaylar.length = 0; this.olc(ham);
  }
  private yakinEngeller(d: KizakDurum) { return this.dunya.engeller.filter((e: any) => Math.hypot(e.x - d.x, e.z - d.z) < 22 + Math.max(e.r ?? 0, e.en ?? 0, e.derinlik ?? 0)); }
  private replikYaz() {
    const k = this.kare, h = k.d.s > 2640 && k.d.s < 2700 || k.d.s > 2752 && k.d.s < 2790, R = this.rk; R.bolumSaati = k.bolumSaati; R.d = k.d; R.olaylar = this.olaylar; R.hayvanYakin = h; R.tekrar = this.tekrar; R.kombo = this.puan.kombo; R.gunluk = !!this.gunluk; R.gok = this.sinav?.gok || this.gunluk?.gok || this.atolye.secim.gok; { const z = this.hayalet?.zaman(k.d.s); R.hayalet = z == null ? null : z - k.bolumSaati; }
    const r = this.replik.guncelle(R, this.kabin.fark(k.d.s, k.bolumSaati), this.mod); if (r) { this.arayuz.mesaj(r.kim, r.metin, r.ms); this.ses.arayuz('mesaj'); }
  }
  private rk = { bolumSaati: 0, d: null as any as KizakDurum, olaylar: [] as readonly Olay[], hayvanYakin: false, tekrar: 0, hayalet: null as number | null, kombo: this.puan.kombo, gunluk: false, gok: '' }; /** Aynı yarışın üst üste kaçıncı denemesi, 0'dan */ private tekrar = 0; private sonYaris = '';
  private sonSaat = 0; private hudV = { olaylar: [] as readonly Olay[], basladi: false, hiz: 0, sure: 0, puan: 0, carpan: 1, fark: 0, s: 0, kabinYon: null as null | { x: number; y: number }, kabinS: 0, d: null as any as KizakDurum, ek: { sarj: 0, turbo: 0, turboGuc: 0, kombo: this.puan.kombo, jeton: 0, hayalet: null as number | null } }; private yonV = { x: 0, y: 0 };
  private vurgu = new VurguSirasi(); private vurguV = { t: 0, s: 0, basladi: false, kazada: false, fark: 0, hayalet: null as number | null };
  private hud(d: KizakDurum, saat: number) {
    const h = this.hudV, k = this.kare.kabin; h.basladi = d.basladi; h.hiz = this.durum === 'kaza' ? 0 : d.hiz * 3.6; h.sure = saat; h.puan = this.puan.puan; h.carpan = this.puan.carpan; h.fark = this.kabin.fark(d.s, saat); h.s = d.s; h.kabinS = k.s; h.d = d;
    { const e = h.ek, z = this.hayalet?.zaman(d.s); e.sarj = d.sarj; e.turbo = d.turbo; e.turboGuc = d.turboGuc; e.jeton = this.jeton.toplam; e.hayalet = z == null || !d.basladi ? null : z - saat; }
    _v.set(k.x, k.y - 2, k.z).applyMatrix4(this.S.kam.matrixWorldInverse); const arka = _v.z > 0; _v.applyMatrix4(this.S.kam.projectionMatrix);
    if (arka || Math.abs(_v.x) > 0.97 || Math.abs(_v.y) > 0.97) { let x = arka ? -_v.x : _v.x, y = arka ? -Math.abs(_v.y) : _v.y; const m = Math.max(Math.abs(x), Math.abs(y), 0.001); this.yonV.x = x / m; this.yonV.y = y / m; h.kabinYon = this.yonV; } else h.kabinYon = null;
    h.olaylar = this.olaylar; this.arayuz.suru(h);
    { const V = this.vurguV; V.t = saat; V.s = d.s; V.basladi = d.basladi; V.kazada = this.durum === 'kaza'; V.fark = h.fark; V.hayalet = h.ek.hayalet; const y = this.vurgu.guncelle(V); if (y) { this.arayuz.vurgu(y.metin, y.tur, y.ms); if (y.tur === 'iyi') { this.ses.odul('gorev', 0); this.girdi.titret('turbo', 1); } } }
    if (this.durum === 'surus') { this.replikYaz(); }
  }
  private menuKamera(dt: number) {
    const s0 = baslangic(this.basMod), s = s0 + (this.basMod === 'orman' ? 395 : this.basMod === 'koy' ? 660 : this.basMod === 'sehir' ? 150 : 236), t = this.zaman * 0.08, p = yandan(s, Math.sin(t) * 0.8 + 1.2), y = yolda(s + 26), k = this.S.kam;
    const D = this.gorsel, q = yandan(s + 6.5, -0.4); D.x = q.x; D.z = q.z; D.y = yukseklik(q.x, q.z); D.s = s + 6.5; D.burun = D.hareketYonu = q.yon + 0.25; D.hiz = 0; D.yatma = 0; D.kapanma = 0; D.kayma = 0; D.u = -0.4; D.egim = Math.atan2(yukseklik(q.x + Math.sin(D.burun), q.z - Math.cos(D.burun)) - D.y, 1);
    k.position.set(p.x, yukseklik(p.x, p.z) + 1.25 + Math.sin(t * 1.7) * 0.12, p.z); _v.set(y.x, y.y + 2.6, y.z); k.up.set(0, 1, 0); k.lookAt(_v); if (k.fov !== 48) { k.fov = 48; k.updateProjectionMatrix(); }
    if (this.atolyede && this.bakilan === 'iz') this.izTanitimi(dt, s0); else { this.demo = null; if (this.atolyede) this.atolyeKamerasi(D, k); }
    this.kare.kabin = Object.assign(this.kare.kabin, this.kabinMenu(s + 60 + (this.zaman % 60) * 2)); void dt;
  }
  /** Kızağın çevresinde ağır dönüş. Panel yatayda solda, dikeyde altta: kızak boş kalan alana kaydırılır. */
  private atolyeKamerasi(D: KizakDurum, k: THREE.PerspectiveCamera) {
    const T = { boya: [2.5, 0.35], mont: [1.9, 0.75], bere: [1.25, 1.05], iz: [4, 0.2], gok: [6, 1.6] }[this.bakilan], dik = k.aspect < 1, u = T[0] * (dik ? 1.35 : 1), b = T[1], a = D.burun + 0.55 + this.zaman * 0.22, kay = dik ? 0 : u * 0.36 * Math.min(1.6, k.aspect) * 0.6, sx = -Math.cos(a), sz = -Math.sin(a);
    k.position.set(D.x + Math.sin(a) * u, 0, D.z - Math.cos(a) * u); k.position.y = Math.max(yukseklik(k.position.x, k.position.z) + 0.35, D.y + b + u * 0.16);
    k.up.set(0, 1, 0); k.lookAt(D.x - sx * kay, D.y + b - (dik ? u * 0.3 : 0), D.z - sz * kay); if (k.fov !== 42) { k.fov = 42; k.updateProjectionMatrix(); }
  }
  /** Atölyede iz sekmesi: usta bot önde kayar, seçilen iz arkasında kalır */
  private izTanitimi(dt: number, s0: number) {
    if (!this.demo || this.demo.sim.d.s > s0 + 620 || this.demo.sim.d.kaza || this.demo.sim.d.bitti) this.demo = { sim: new KizakSim(ilkDurum(s0 + 90, 13), this.sorgu), su: new Surucu('usta', 5, this.sorgu.tKoy0), bir: 0 };
    const m = this.demo, d = this.gorsel, k = this.S.kam; m.bir += dt; m.sim.olaylar.length = 0; while (m.bir >= DT) { m.sim.adim(m.su.girdi(m.sim.d)); m.bir -= DT; } Object.assign(d, m.sim.d); for (const o of m.sim.olaylar) this.olaylar.push(o);
    const h = d.hareketYonu, dik = k.aspect < 1, sx = Math.cos(h), sz = Math.sin(h), g = 5.6; k.position.set(d.x - Math.sin(h) * g + sx * 1.5, 0, d.z + Math.cos(h) * g + sz * 1.5); k.position.y = Math.max(yukseklik(k.position.x, k.position.z) + 1.5, d.y + 1.7);
    k.up.set(0, 1, 0); const kay = dik ? 0 : -1.3; k.lookAt(d.x - Math.sin(h) * 1.2 + sx * kay, d.y - (dik ? 1.4 : 0.1), d.z + Math.cos(h) * 1.2 + sz * kay); if (k.fov !== 55) { k.fov = 55; k.updateProjectionMatrix(); }
  }
  private kabinMenu(s: number) { return this.kabin.sDurum(s, this.zaman); }

  private olc(ms: number) {
    this.olcum.push(ms); if (this.olcum.length > 240) this.olcum.shift();
    // Otomatik kalite: 1,5 sn'de tek tük takılma dışındaki ortalama 17,3 ms'yi aşarsa (60 karenin altı) önce çözünürlük üç kademe iner, yetmezse kalite düşer
    if (this.durum === 'surus' && this.ayar.kalite === 'otomatik' && !this.sorguU.get('k') && !document.hidden && ++this.denge % 90 === 0) {
      const sirali = this.olcum.slice(-90).sort((a, b) => a - b), l = sirali[45], ort = sirali.slice(0, 82).reduce((a, b) => a + b, 0) / Math.min(82, sirali.length);
      if (sirali.length === 90 && ort > 17.3 && this.S.olcekK > 0.75) { this.S.olcekK = Math.max(0.72, this.S.olcekK - 0.1); this.S.boyutla(this.kalite); this.olcum.length = 0; }
      else if (l > 22 && this.kalite !== 'dusuk' && this.denge > 360) { this.S.olcekK = 0.9; this.kaliteDegistir(this.kalite === 'yuksek' ? 'orta' : 'dusuk'); this.denge = 0; this.olcum.length = 0; }
    }
    if (this.hazirKare > 0 && --this.hazirKare === 0) { const l = [...this.olcum].sort((a, b) => a - b); (window as any).OLCUM = { kareMs: +(l[l.length >> 1] ?? 0).toFixed(1), ucgen: this.S.r.info.render.triangles, cizim: this.S.r.info.render.drawCalls, s: +this.sim.d.s.toFixed(1), hiz: +this.sim.d.hiz.toFixed(1), durum: this.durum, gpu: this.S.webgpu }; (window as any).HAZIR = true; }
  }
  private adrestenStil(q: URLSearchParams) { const s = this.atolye.secim, ac = (t: EsyaTuru) => q.get(t) ?? s[t]; this.stilUygula({ boya: ac('boya'), mont: ac('mont'), bere: ac('bere'), iz: ac('iz'), gok: ac('gok') }); }
  /** Denetim: sayfayı yeniden yüklemeden başka bir ana geçer. OYUN.denetim('?bolum=orman&metre=420&kam=iz'), sonra HAZIR beklenir */
  denetim(adres: string) {
    const q = this.sorguU = new URLSearchParams(adres); (window as any).HAZIR = false; this.hazirKare = 0; this.olcum.length = 0; delete (this as any).simIlerle; this.oto = null; this.dondur = false; this.atolyede = false; this.testKam = '';
    this.oynatici.dur(); this.agirT = 0; this.akis = 1; this.jeton.sifirla(); this.adam.sifirla(); this.arayuz.kaza(false); this.arayuz.siyahBant(false); this.adrestenStil(q); this.hazirla((q.get('bolum') as KabinModu) ?? this.mod); this.test();
  }
  /** ?bolum=orman&metre=420&poz=kayma&hud=0 ya da ?bolum=orman&oto=usta */
  private test() {
    const q = this.sorguU, m = this.mod, metre = +(q.get('metre') ?? 0), s = baslangic(m) + metre, poz = q.get('poz') ?? 'duz';
    this.puan.sifirla(s); this.replik.sifirla(); this.hudGizli = q.get('hud') === '0'; const oto = (q.get('oto') as Seviye) || 'orta';
    const son = () => { this.surusBaslat(); this.oto = new Surucu(oto, +(q.get('tohum') ?? 3), this.sorgu.tKoy0); };
    if (q.get('oto') && !q.get('metre')) { this.hazirla(m); son(); (window as any).HAZIR = true; return; }
    // Gerçek sürüşle gelinmiş an: bölüm başından ekransız koştur, sonra dondur
    const izle = Math.min(metre, +(q.get('izle') ?? 0)); this.testKam = q.get('kam') ?? '';
    this.hazirla(m); const su = new Surucu(oto, 3, this.sorgu.tKoy0); let n = 0; while (this.sim.d.s < s - izle && n++ < 120 * 400 && !this.sim.d.kaza && !this.sim.d.bitti) { Object.assign(this.onceki, this.sim.d); this.sim.adim(su.girdi(this.sim.d)); }
    if (izle) this.onYurut(su, s); const d = this.sim.d; if (poz === 'kayma') { d.kayma = 1; d.kaymaYonu = Math.sign(yolda(d.s).egrilik) || 1; d.kaymaSuresi = 0.6; d.yatma = d.kaymaYonu; d.burun = d.hareketYonu + d.kaymaYonu * 0.6; d.yanalIvme = 8 * d.kaymaYonu; } if (poz === 'kapan') d.kapanma = 1; if (poz === 'sarj') { d.sarj = +(q.get('guc') ?? 2); d.kayma = 1; d.kaymaYonu = Math.sign(yolda(d.s).egrilik) || 1; } if (poz === 'turbo') { d.turboGuc = +(q.get('guc') ?? 2); d.turbo = 1; } if (poz === 'numara') { d.havada = true; d.havaSuresi = 0.4; d.y += 1.2; d.donus = 2; } if (poz === 'hava') { d.havada = true; d.havaSuresi = 0.4; d.y += 0.8; }
    Object.assign(this.gorsel, d); this.arayuz.ekran('surus'); this.arayuz.gizle(this.hudGizli); this.tk.sifirla(); for (let i = 0; i < 30; i++) this.tk.guncelle(this.gorsel, 0.03); this.durum = 'surus'; this.dondur = izle > 0; this.simIlerle = () => { Object.assign(this.gorsel, d); this.gorsel.burun += d.donus; };
    const ss = q.get('sonsahne'); if (ss) { delete (this as any).simIlerle; this.durum = 'son'; this.arayuz.ekran('son'); this.oynatici.basla(ss as any, () => { (window as any).SONBITTI = true; }); }
    if (q.get('oynat')) { delete (this as any).simIlerle; this.oto = su; this.dondur = false; }
    const bekle = () => { if (this.S.arazi.hazir) this.hazirKare = 25; else setTimeout(bekle, 60); }; setTimeout(bekle, 400);
  }
  /** Denetim: son metreleri kare kare yürütür; iz, parçacık ve jeton gerçek sürüşteki gibi oluşur */
  private onYurut(su: Surucu, s: number) {
    const K = this.kare, dt = 1 / 60; this.tk.sifirla();
    for (let n = 0; this.sim.d.s < s && n < 3600 && !this.sim.d.kaza && !this.sim.d.bitti; n++) {
      this.sim.olaylar.length = 0; for (let i = 0; i < 2; i++) { Object.assign(this.onceki, this.sim.d); this.sim.adim(su.girdi(this.sim.d)); this.jeton.kontrol(this.sim.d, this.sim.olaylar); this.adam.kontrol(this.sim.d, this.sim.olaylar); }
      Object.assign(this.gorsel, this.sim.d); this.zaman += dt; this.tk.guncelle(this.gorsel, dt); this.S.kam.updateMatrixWorld(); K.dt = dt; K.zaman = this.zaman; K.bolumSaati = this.sim.d.t; K.d = this.gorsel; K.gece = this.S.atm.gece; K.olaylar = this.sim.olaylar; this.puan.guncelle(this.sim.d, this.sim.olaylar);
      for (const x of this.sistemler) x.guncelle(K); this.deniz.guncelle(K);
    }
    K.olaylar = this.olaylar;
  }
  /** ?kam=iz arkadan alçak, yan yandan, ust tepeden, on önden */
  private denetimKamerasi() {
    const d = this.gorsel, h = d.hareketYonu, [g, y, u, b, by] = ({ iz: [5.2, 1.5, 0.9, 1.6, 0], yan: [2.2, 1.1, 3.2, 1.4, 0], ust: [4.5, 5.5, 0.1, 2.4, 0], on: [-3.6, 1.1, 0.8, 0, 0.5] } as Record<string, number[]>)[this.testKam] ?? [4, 1.5, 0, 0, 0.5], k = this.S.kam, X = (m: number) => d.x - Math.sin(h) * m, Z = (m: number) => d.z + Math.cos(h) * m;
    k.position.set(X(g) + Math.cos(h) * u, 0, Z(g) + Math.sin(h) * u); k.position.y = yukseklik(k.position.x, k.position.z) + y; k.up.set(0, 1, 0); k.lookAt(X(b), yukseklik(X(b), Z(b)) + by, Z(b)); if (k.fov !== 55) { k.fov = 55; k.updateProjectionMatrix(); }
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
