import { olayCal } from './oduller';
import type { Kare } from '../contracts/sahne';
import type { NesneTuru, Olay, Yuzey } from '../contracts/types';
import { ara, kar01, kis, rng } from '../core/rng';
import { TOPLAM } from '../track/parkur';
import { dunyaKur, TRAKTOR } from '../world/yerlesim';
import { Muzik, type Banka } from './muzik';
import { VUUS_TEPE } from './sentez';

/** Gereksiz otomasyon yazmayan parametre sarmalayıcısı */
class Par {
  private son = NaN; constructor(private p: AudioParam, private esik = 0.01) {}
  git(v: number, tau: number, t: number) { if (!Number.isFinite(v)) return; if (v === this.son || Math.abs(v - this.son) < this.esik * Math.max(Math.abs(this.son), 0.004)) return; this.son = v; this.p.setTargetAtTime(v, t, tau); }
}
interface Dongu { g: Par; f: Par; hiz: Par; pan: Par }
interface Gecis { s: number; u: number; x: number; z: number; tur: 'agac' | 'ince' | 'buyuk'; menzil: number; yari: number; ad: NesneTuru }
const GECIS: Partial<Record<NesneTuru, [Gecis['tur'], number, number]>> = { // ses, menzil (yüzeyden m), yarı genişlik
  goknar: ['agac', 10, 0.3], cam: ['agac', 10, 0.3], direk: ['ince', 13, 0], lamba: ['ince', 6.5, 0.1], isaret: ['ince', 6, 0.2], kaya: ['buyuk', 7.5, 0.7], ev: ['buyuk', 8, 3.8], araba: ['buyuk', 6, 0.9], tezgah: ['buyuk', 6, 0.8], cesme: ['buyuk', 6, 0.7], odun: ['agac', 6, 0.5], kutuk: ['buyuk', 7, 0.4], cit: ['ince', 5, 0.1], tasduvar: ['agac', 5, 0.1], bariyer: ['agac', 5, 0.1], dagevi: ['buyuk', 14, 4],
};
const YUZEY: Record<Yuzey, { kat: number; f0: number; f1: number; r0: number; r1: number }> = {
  ezilmis: { kat: 1.35, f0: 1500, f1: 6500, r0: 0.72, r1: 0.5 }, sehirkari: { kat: 1.4, f0: 1800, f1: 7000, r0: 0.75, r1: 0.45 }, incekar: { kat: 1.2, f0: 2200, f1: 8000, r0: 0.75, r1: 0.45 },
  derin: { kat: 1.7, f0: 700, f1: 2600, r0: 0.7, r1: 0.45 }, buz: { kat: 0.85, f0: 6000, f1: 9000, r0: 0.85, r1: 0.25 }, tas: { kat: 1.45, f0: 2600, f1: 7000, r0: 0.6, r1: 0.6 }, camur: { kat: 1.8, f0: 500, f1: 1100, r0: 0.7, r1: 0.5 },
};
const YUZEYLER = Object.keys(YUZEY) as Yuzey[];
const KADEME = [1, 1.26, 1.5, 2, 2]; // dolan kayma ıslığının perde basamakları

/** Bütün ses çizgesi. AudioContext da OfflineAudioContext da verilebilir. */
export class Motor {
  readonly muzik: Muzik; private genel: GainNode; private efekt: GainNode; private muzikSes: GainNode; private dunya: GainNode; private yatak: GainNode; private tekil: GainNode; private arayuzG: GainNode; private yankiE: GainNode;
  private D = {} as Record<string, Dongu>; private gz: Gecis[] | null = null; private imlec = 0; private oncekiS = NaN; private oncekiSaat = 0; private r = rng(77);
  private sonSes = new Map<Gecis, number>(); private gicirT = 0; private oncekiYatma = 0; private dolu = 0; private nefesT = 0.5; private nefesAl = true; private ortamT = 2; private cekilme = 0; private cekT = 0; private dengeT = -1; private y = 0; private sonGecis = -1;
  private kazada = false; private sahne: 0 | 1 | 2 = 0; private durak = false; private pG!: Par; private pMuz!: Par; private pLp!: Par; private pDunya!: Par; private lpKilit = 0;
  private a = { genel: 1, muzik: 1, efekt: 1 }; private sus = false; private gorev = 0;
  constructor(readonly ctx: BaseAudioContext, private b: Banka) {
    const G = (v = 1) => { const g = ctx.createGain(); g.gain.value = v; return g; };
    // Çıkış: hafif yapıştırıcı sıkıştırma -> yumuşak tavan (-1,4 dB). Tavan hiçbir girişte aşılmaz.
    const yap = ctx.createDynamicsCompressor(); yap.threshold.value = -15; yap.ratio.value = 2; yap.knee.value = 12; yap.attack.value = 0.012; yap.release.value = 0.22;
    const tavan = ctx.createWaveShaper(), n = 4097, c = new Float32Array(n), T = 0.84, k = 0.5; for (let i = 0; i < n; i++) { const x = (i / (n - 1)) * 4 - 2, m = Math.abs(x); c[i] = Math.sign(x) * (m <= k ? m : k + (T - k) * Math.tanh((m - k) / (T - k))); } tavan.curve = c; tavan.oversample = '4x';
    const on = G(0.49), dc = ctx.createBiquadFilter(); dc.type = 'highpass'; dc.frequency.value = 32; dc.Q.value = 0.5;
    this.genel = G(0); this.genel.connect(dc).connect(yap).connect(on).connect(tavan).connect(ctx.destination);
    this.efekt = G(); this.dunya = G(); this.muzikSes = G(); this.arayuzG = G(0.5); this.yatak = G(0.25); this.yatak.connect(this.dunya); this.tekil = G(0.72); this.tekil.connect(this.dunya); this.dunya.connect(this.efekt).connect(this.genel); this.muzikSes.connect(this.genel); this.arayuzG.connect(this.genel);
    const yk = ctx.createConvolver(); yk.normalize = false; yk.buffer = b.get('yanki')!; yk.connect(this.genel); const yg = G(0.5); yg.connect(yk); this.yankiE = G(0.5); this.yankiE.connect(yk);
    this.muzik = new Muzik(ctx, b, this.muzikSes, yg);
    this.pG = new Par(this.genel.gain); this.pMuz = new Par(this.muzikSes.gain); this.pLp = new Par(this.muzik.suzgec.frequency); this.pDunya = new Par(this.dunya.gain);
    const dongu = (ad: string, tampon: string, tip: BiquadFilterType, f: number, q = 0.5) => {
      const s = ctx.createBufferSource(), fl = ctx.createBiquadFilter(), g = G(0), p = ctx.createStereoPanner(); s.buffer = b.get(tampon)!; s.loop = true; fl.type = tip; fl.frequency.value = f; fl.Q.value = q; s.connect(fl).connect(g).connect(p).connect(this.yatak); s.start(0, this.r() * s.buffer.duration * 0.8);
      this.D[ad] = { g: new Par(g.gain), f: new Par(fl.frequency, 0.02), hiz: new Par(s.playbackRate, 0.008), pan: new Par(p.pan, 0.03) };
    };
    dongu('ruzgarAlt', 'ruzgar', 'lowpass', 300); dongu('ruzgarUst', 'ruzgar', 'bandpass', 900, 0.75); dongu('zirve', 'zirveUgultu', 'lowpass', 2400); dongu('orman', 'ormanDongu', 'lowpass', 2600); dongu('sehir', 'trafik', 'lowpass', 1500); dongu('insan', 'insanlar', 'lowpass', 1500);
    for (const y of YUZEYLER) dongu(y, y, 'lowpass', 3000);
    dongu('kesik', 'kesik', 'lowpass', 900); dongu('serpinti', 'serpinti', 'highpass', 900); dongu('sarsinti', 'tas', 'lowpass', 800); dongu('kablo', 'kablo', 'lowpass', 900); dongu('makara', 'makara', 'lowpass', 5000);
    dongu('sarj', 'sarjTon', 'lowpass', 5200); dongu('turboRuzgar', 'turboRuzgar', 'lowpass', 2500); dongu('turboUgultu', 'turboUgultu', 'lowpass', 340);
  }
  /** Tek atımlık ses. pan0 -> pan1 geçişi panSure içinde. */
  private at(ad: string, g: number, o: { t?: number; pan?: number; pan1?: number; panSure?: number; oran?: number; oran1?: number; lp?: number; yanki?: number; cikis?: AudioNode } = {}) {
    const b = this.b.get(ad); if (!b || !(g > 0.004)) return; const c = this.ctx, t = Math.max(c.currentTime, o.t ?? c.currentTime), s = c.createBufferSource(), v = c.createGain(), p = c.createStereoPanner();
    s.buffer = b; s.playbackRate.value = o.oran ?? 1; if (o.oran1) s.playbackRate.linearRampToValueAtTime(o.oran1, t + b.duration); v.gain.value = g; p.pan.setValueAtTime(kis(o.pan ?? 0, -1, 1), t); if (o.pan1 !== undefined) p.pan.linearRampToValueAtTime(kis(o.pan1, -1, 1), t + (o.panSure ?? 0.3));
    let x: AudioNode = s; if (o.lp) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = o.lp; x = x.connect(f); } x.connect(v).connect(p).connect(o.cikis ?? this.tekil); if (o.yanki) { const y = c.createGain(); y.gain.value = o.yanki; p.connect(y).connect(this.yankiE); } s.start(t);
  }
  private tikFark = 99;
  private sec(ad: string, n: number) { return ad + Math.floor(this.r() * n); }

  ayar(a: { genel: number; muzik: number; efekt: number }) { Object.assign(this.a, a); const t = this.ctx.currentTime; this.efekt.gain.setTargetAtTime(a.efekt, t, 0.05); this.yankiE.gain.setTargetAtTime(a.efekt * 0.5, t, 0.05); this.arayuzG.gain.setTargetAtTime(a.efekt * 0.5, t, 0.05); }
  sustur(s: boolean) { this.sus = s; this.pG.git(s ? 0 : this.a.genel, 0.04, this.ctx.currentTime); }
  ac() { this.pG.git(this.sus ? 0 : this.a.genel, 0.12, this.ctx.currentTime); }

  arayuz(ad: 'sec' | 'tikla' | 'mesaj' | 'bitis' | 'rekor') {
    const c = this.arayuzG, m = this.muzik;
    if (ad === 'sec') this.at(this.sec('tek', 3), 0.4, { cikis: c, oran: 1.5 }); else if (ad === 'tikla') { this.at('tek0', 0.7, { cikis: c, oran: 1.12 }); this.at('dum0', 0.25, { cikis: c, oran: 1.6 }); }
    else if (ad === 'mesaj') m.motif([[69, 0, 0.5], [74, 0.13, 0.62]], c);
    else if (ad === 'bitis') m.motif([[62, 0, 0.8], [69, 0.02, 0.7], [67, 0.2, 0.55], [69, 0.4, 0.6], [74, 0.62, 0.9], [62, 0.64, 0.6]], c);
    else m.motif([[62, 0, 0.7], [65, 0.1, 0.6], [69, 0.2, 0.65], [74, 0.3, 0.8], [72, 0.5, 0.55], [74, 0.62, 0.7], [77, 0.75, 0.75], [81, 0.95, 0.9], [69, 0.97, 0.6], [62, 0.98, 0.6]], c);
  }
  kaza(acik: boolean) {
    const t = this.ctx.currentTime, m = this.muzik, f = m.suzgec.frequency, g = m.giris.gain; if (acik === this.kazada) return; this.kazada = acik;
    f.cancelScheduledValues(t); g.cancelScheduledValues(t); this.pLp = new Par(f);
    if (acik) { f.setTargetAtTime(380, t, 0.07); g.setTargetAtTime(0.62, t, 0.12); this.lpKilit = Infinity; }
    else { const v = m.vurusAni(t + 0.12), s = v - t; f.setTargetAtTime(17000, t, s / 2.5); g.setTargetAtTime(1, t, s / 3); if (this.cekilme < 0.5) m.vur(v); this.lpKilit = v + 0.3; }
  }
  sonSahne(gizli: boolean) { const t = this.ctx.currentTime; this.sahne = gizli ? 2 : 1; this.muzik.sakin = !gizli; this.muzik.bastan(gizli, t + 0.25); this.dengeT = -1; }

  /** Yanından geçilecek nesnelerin dizini; açılışta bir kez */
  hazirla() {
    const l: Gecis[] = []; for (const n of dunyaKur().nesneler) { const g = GECIS[n.tur]; if (!g || (n.tur === 'kaya' && n.olcek < 0.7)) continue; l.push({ s: n.s, u: n.u, x: n.x, z: n.z, tur: g[0], menzil: g[1], yari: g[2] * (n.tur === 'kaya' ? n.olcek : 1), ad: n.tur }); }
    this.gz = l.sort((a, b) => a.s - b.s);
  }
  private vuus(g: Gecis, yan: number, uz: number, hiz: number, yakin: boolean, t: number) {
    const once = this.sonSes.get(g); if (once !== undefined && t - once < 1.2 && !yakin) return; if (once !== undefined && t - once < 1.2 && yakin && t - once > 0.35) return; this.sonSes.set(g, t); if (this.sonSes.size > 80) this.sonSes.clear();
    const v = kis(hiz / 19, 0, 1.35), dizi = g.ad === 'cit' || g.ad === 'bariyer' || g.ad === 'tasduvar', sik = kis((t - this.sonGecis) / 0.16, 0.45, 1); if (!yakin) this.sonGecis = t;
    const a = Math.min(1.2, 2 * Math.pow(v, 1.4) * (yakin ? 0.8 : Math.pow(1 - kis(uz / g.menzil, 0, 1), 0.8) * sik) * (dizi && !yakin ? 0.3 : 1)), oran = (0.84 + 0.3 * v) * (0.93 + this.r() * 0.14); if (a < 0.03) return;
    const ad = this.sec(g.tur, g.tur === 'agac' ? 6 : 3); // önden yana, sonra arkaya
    this.at(ad, a, { pan: yan * 0.35, pan1: yan * 0.95, panSure: (VUUS_TEPE + 0.05) / oran, oran: oran * 1.06, oran1: oran * 0.9, lp: 2600 + 9000 * kis(v * (1 - uz / 16), 0, 1), yanki: g.tur === 'buyuk' ? 0.1 : 0.05 });
  }
  private olay(o: Olay, k: Kare, t: number) {
    const d = k.d, pan = kis(d.yatma * 0.2, -0.3, 0.3);
    switch (o.tur) {
      case 'yakinGecis': {
        // Olay.x,z kızağın konumudur; yanı bulmak için aynı türden en yakın nesneye bakılır.
        let en: Gecis | null = null, eu = 1e9; if (this.gz) for (let i = Math.max(0, this.imlec - 60); i < this.gz.length && this.gz[i].s < d.s + 12; i++) { const g = this.gz[i]; if (g.ad !== o.ad) continue; const q = Math.hypot(g.x - o.x, g.z - o.z); if (q < eu) { eu = q; en = g; } }
        const yan = o.ad === 'traktor' ? Math.sign(TRAKTOR.u - d.u) || 1 : en ? Math.sign(en.u - d.u) || 1 : 1; this.vuus(en ?? { s: 0, u: 0, x: 0, z: 0, tur: 'buyuk', menzil: 5, yari: 0, ad: o.ad ?? 'kaya' }, yan, o.deger, d.hiz, true, t); break;
      }
      case 'surtunme': { const s = o.ad === 'kaya' || o.ad === 'tasduvar' || o.ad === 'bariyer' || o.ad === 'araba' || o.ad === 'cesme', g = kis(0.35 + o.deger * 0.13, 0, 1); this.at(this.sec(s ? 'sTas' : 'sAhsap', 3), g, { pan, oran: 0.92 + this.r() * 0.16, yanki: 0.1 }); this.at(this.sec('gicir', 8), g * 0.4, { pan }); break; }
      case 'havalanma': this.at(this.sec('savur', 3), 0.3 * kis(o.deger / 18, 0.2, 1), { oran: 1.15 }); this.at(this.sec('gicir', 8), 0.22); break;
      case 'inis': { const g = kis(0.2 + o.deger * 0.115, 0, 1.15); this.at('govde', g * 0.85); this.at(this.sec('inis', 3), g, { oran: 1.08 - 0.02 * o.deger, yanki: 0.12 }); if (d.yuzey === 'tas') this.at(this.sec('sTas', 3), g * 0.5); this.at(this.sec('gicir', 8), g * 0.4, { t: t + 0.07 }); break; }
      case 'kaymaBasla': this.at(this.sec('savur', 3), 0.5 * kis(o.deger / 16, 0.25, 1), { pan: -d.kaymaYonu * 0.25, oran: 0.9 + this.r() * 0.15 }); break;
      case 'turbo': this.at('turboAtes', 0.3 + 0.12 * o.deger); break;
      case 'turboBit': this.at('turboIn', 0.4, { pan }); break;
      case 'kardanadam': this.at(this.sec('adam', 2), 0.85, { pan, oran: 0.94 + this.r() * 0.12, yanki: 0.15 }); break;
      case 'kaymaBit': if (this.dolu >= 1) this.at('turboIn', 0.12 * Math.floor(this.dolu), { pan: d.kaymaYonu * 0.2, oran: 1.9 }); if (o.deger > 0.25) this.at(this.sec('savur', 3), 0.3 * kis(d.hiz / 16, 0, 1), { pan: d.kaymaYonu * 0.25, oran: 1.2 }); break;
      case 'kaza': { const s = o.ad && ['kaya', 'tasduvar', 'bariyer', 'araba', 'cesme', 'ev', 'direk', 'lamba'].includes(o.ad) ? 'cTas' : o.ad ? 'cAhsap' : 'cKar'; this.at(this.sec(s, 2), kis(0.7 + o.deger * 0.03, 0, 1.15), { yanki: 0.3 }); if (o.ad === 'goknar' || o.ad === 'cam') this.at('karDus0', 0.7, { t: t + 0.35 }); this.at(this.sec('nefesVer', 3), 0.5, { t: t + 0.12, oran: 1.35 }); break; }
    }
  }
  guncelle(k: Kare, fark: number) {
    const t = this.ctx.currentTime, d = k.d, D = this.D; this.gorev = t; if (!this.gz) this.hazirla(); const gz = this.gz!;
    const surus = d.basladi && !d.kaza && !d.bitti, v = d.hiz, w = kis(v / 22, 0, 1.25);
    // Geri sarma / yeniden başlatma
    const bastanMi = k.bolumSaati < this.oncekiSaat - 1; if (bastanMi && !this.sahne) this.muzik.yeniden();
    if (d.s < this.oncekiS - 25 || bastanMi) { if (this.sahne) { this.sahne = 0; this.muzik.sakin = false; this.muzik.bastan(false, t); } this.cekilme = 0; this.muzik.kapali = false; this.oncekiS = d.s; this.imlec = 0; }
    this.oncekiSaat = k.bolumSaati;
    // Kamera yönü
    const e = k.kamera.matrixWorld.elements, kY = Math.atan2(-e[8], e[10]), bagil = d.hareketYonu - kY, sx = Math.sin(bagil), L = Math.hypot(e[0], e[2]) || 1, rx = e[0] / L, rz = e[2] / L;
    // Duraklatma
    if (k.duraklatildi !== this.durak) { this.durak = k.duraklatildi; } this.pDunya.git(this.durak ? 0 : this.sahne ? 0.55 : 1, 0.09, t);

    // --- Rüzgâr ---
    const son = this.sahne ? 0 : kar01(3645, 3672, d.s), or = kar01(1040, 1160, d.s) * (1 - kar01(2040, 2160, d.s)), ko = kar01(2040, 2160, d.s) * (1 - kar01(2940, 3060, d.s)), se = kar01(2940, 3060, d.s), zi = 1 - kar01(1040, 1160, d.s);
    const acik = (zi * 0.8 + or * 0.66 + ko * 0.72 + se * 0.6) * (1 - 0.65 * son), hava = d.havada ? 1.25 : 1, ferah = d.havada ? 1 : 0, turbo = surus && d.turbo > 0 ? d.turboGuc : 0, es = 1 + 0.16 * Math.sin(t * 0.7) * Math.sin(t * 0.31 + 2) + 0.07 * Math.sin(t * 2.3);
    D.ruzgarAlt.g.git((0.12 * zi + 0.05 + 1.45 * Math.pow(w, 1.6)) * acik * (ferah ? 0.85 : 1) * es, 0.14, t); D.ruzgarAlt.f.git(150 + 560 * w * es, 0.16, t); D.ruzgarAlt.pan.git(kis(sx * 1.1 + 0.12 * Math.sin(t * 0.43), -0.6, 0.6), 0.2, t);
    D.ruzgarUst.g.git((0.02 + 1.25 * Math.pow(w, 2.1)) * acik * hava * hava * es * (1 - 0.22 * d.kapanma), 0.12, t); D.ruzgarUst.f.git(420 + 1500 * w * (0.9 + 0.1 * es) + 350 * d.kapanma * w + 900 * ferah, 0.14, t); D.ruzgarUst.pan.git(kis(sx * 1.9 + d.yatma * 0.12 + 0.2 * Math.sin(t * 0.29 + 1), -0.9, 0.9), 0.16, t);

    // --- Kızak ---
    const yerde = surus && !d.havada, bas = kis(v / 15, 0, 1.3), yuk = 1 + 0.35 * kis(Math.abs(d.yanalIvme) / 8, 0, 1), kay = yerde ? d.kayma : 0;
    for (const y of YUZEYLER) { const q = YUZEY[y], x = D[y], bu = yerde && d.yuzey === y; x.g.git(bu ? q.kat * Math.pow(bas, 1.05) * yuk * (1 - 0.35 * kay) * (1 - 0.3 * son) : 0, d.havada ? 0.018 : 0.05, t); if (bu) { x.f.git(ara(q.f0, q.f1, kis(w, 0, 1)), 0.08, t); x.hiz.git(q.r0 + q.r1 * w, 0.1, t); x.pan.git(kis(d.yatma * 0.22, -0.3, 0.3), 0.1, t); } }
    const yumusak = d.yuzey !== 'tas' && d.yuzey !== 'buz'; D.sarsinti.g.git(yerde && yumusak ? 0.5 * kar01(0.12, 0.8, d.titresim) * bas : 0, 0.04, t); D.sarsinti.hiz.git(0.55 + 0.5 * w, 0.1, t);
    let aci = d.burun - d.hareketYonu; aci = Math.abs(Math.atan2(Math.sin(aci), Math.cos(aci))); const kes = kay * kis(0.35 + aci * 1.15, 0, 1.1) * kis(v / 14, 0, 1.25);
    // Kayma doluşu: kesilen kar ve ıslık kademe kademe tizleşir; bırakınca hemen boşalır
    const sarj = yerde && d.kaymaYonu !== 0 ? kis(d.sarj, 0, 3) : 0, kademe = Math.floor(sarj), tiz = 1 + 0.14 * sarj, dolar = kis(sarj * 4, 0, 1); this.dolu = sarj;
    D.sarj.g.git(dolar * (0.85 + 0.3 * kademe), sarj > 0 ? 0.06 : 0.025, t); D.sarj.hiz.git(KADEME[kademe] * (1 + 0.1 * (sarj - kademe)), 0.035, t); D.sarj.pan.git(-d.kaymaYonu * 0.25, 0.1, t);
    D.kesik.g.git(kes * (yumusak ? 1.9 : 0.9), 0.045, t); D.kesik.f.git((420 + 900 * w + 700 * aci) * (1 + 0.45 * sarj), 0.08, t); D.kesik.hiz.git((0.62 + 0.55 * w - 0.12 * aci) * tiz, 0.06, t); D.kesik.pan.git(-d.kaymaYonu * 0.3 * kay, 0.1, t);
    D.serpinti.g.git(kes * (yumusak ? 0.95 : 0.4) * (0.5 + 0.6 * w), 0.06, t); D.serpinti.f.git(2300 - 1300 * kis(aci * 1.3, 0, 1), 0.1, t); D.serpinti.hiz.git((0.8 + 0.35 * w) * tiz, 0.08, t); D.serpinti.pan.git(-d.kaymaYonu * 0.45 * kay, 0.1, t);
    // Turbo: rüzgâr ve alçak uğultu
    D.turboRuzgar.g.git(turbo ? 0.85 + 0.35 * turbo : 0, turbo ? 0.05 : 0.22, t); D.turboRuzgar.hiz.git(0.85 + 0.12 * turbo, 0.15, t); D.turboUgultu.g.git(turbo ? 0.7 + 0.3 * turbo : 0, turbo ? 0.07 : 0.3, t); D.turboUgultu.hiz.git(0.9 + 0.07 * turbo, 0.2, t);
    // Ahşap gıcırtısı: ağırlık değişince ve sarsıntıda
    const dy = Math.abs(d.yatma - this.oncekiYatma) / Math.max(k.dt, 0.004); this.oncekiYatma = d.yatma;
    if (surus && v > 3 && t > this.gicirT) { const z = kis(dy / 5, 0, 1) * 0.6 + d.titresim * 0.3 + d.zorlanma * 0.25; if (z > 0.22 && this.r() < z * 0.12 * (k.dt * 60)) { this.at(this.sec('gicir', 8), 0.12 + 0.26 * kis(z, 0, 1), { pan: kis(d.yatma * 0.4, -0.5, 0.5), oran: 0.88 + this.r() * 0.26, lp: 4200 }); this.gicirT = t + 0.35 + this.r() * 1.1; } }

    // --- Yanından geçilenler: olay beklemeden, düz giderken de ---
    if (!(Math.abs(d.s - this.oncekiS) < 25)) this.imlec = 0;
    const on = d.s + v * VUUS_TEPE; if (this.imlec === 0) while (this.imlec < gz.length && gz[this.imlec].s < on) this.imlec++;
    for (; this.imlec < gz.length && gz[this.imlec].s < on; this.imlec++) { const g = gz[this.imlec], du = g.u - d.u, uz = Math.max(0, Math.abs(du) - g.yari); if (surus && v > 5 && uz < g.menzil) this.vuus(g, Math.sign(du) || 1, uz, v, false, t); }
    this.oncekiS = d.s;
    for (const o of k.olaylar) { this.olay(o, k, t); olayCal(this, o, t); }

    // --- Teleferik: gerçek konumundan ---
    const kx = k.kabin.x - e[12], ky = k.kabin.y - e[13], kz = k.kabin.z - e[14], uz = Math.hypot(kx, ky, kz) || 1, yan = (kx * rx + kz * rz) / uz, zay = 1 / (1 + Math.pow(uz / 20, 1.4)), kp = kis(yan * 0.95, -0.9, 0.9), lp = 700 + 7000 * Math.exp(-uz / 60), kh = this.sahne || k.kabin.s >= 3833 ? 0 : 1;
    D.kablo.g.git(kh * zay * (0.55 + 0.45 * son), 0.15, t); D.kablo.f.git(Math.min(lp, 1500), 0.2, t); D.kablo.pan.git(kp, 0.12, t); D.makara.g.git(kh * (zay * (0.16 + 1.5 * k.kabin.direkGecis) + son * 0.4 / (1 + uz / 70)), 0.07, t); D.makara.f.git(lp, 0.2, t); D.makara.pan.git(kp, 0.12, t); D.makara.hiz.git(0.92 + 0.12 * k.kabin.direkGecis, 0.2, t);

    // --- Ortam ---
    const sessiz = 1 - 0.9 * son; D.zirve.g.git(zi * 0.75 * es, 0.4, t); D.zirve.pan.git(kis(Math.sin(1.2 - kY) * 0.5, -0.5, 0.5), 0.3, t); D.orman.g.git((or * 0.5 + ko * 0.16) * sessiz, 0.5, t); D.sehir.g.git((se * 0.95 + ko * 0.05) * sessiz, 0.5, t); D.insan.g.git((se * 0.24 + ko * 0.05 + 0.3 * kar01(3400, 3450, d.s) * (1 - kar01(3520, 3580, d.s))) * sessiz, 0.5, t);
    if (t > this.ortamT && !this.durak && son < 0.5) {
      const r = this.r, p = (r() - 0.5) * 1.7, uzak = 0.5 + 0.5 * r(); let ara1 = 3, ara2 = 4;
      if (or > 0.5) { if (r() < 0.6) this.at(this.sec('dal', 4), 0.34 * uzak, { pan: p, lp: 3200, yanki: 0.5 }); else this.at(this.sec('karDus', 2), 0.4 * uzak, { pan: p, lp: 3000, yanki: 0.25 }); ara1 = 4; ara2 = 7; }
      else if (ko > 0.5) { const q = r(); if (q < 0.42) this.at(this.sec('kopek', 4), 0.26 * uzak, { pan: p, lp: 1900, oran: 0.92 + r() * 0.14, yanki: 0.75 }); else if (q < 0.68) this.at(this.sec('tavuk', 3), 0.2 * uzak, { pan: p, lp: 3000, yanki: 0.25 }); else this.at(this.sec('can', 4), 0.2 * uzak, { pan: p, lp: 3800, yanki: 0.45 }); ara1 = 1.8; ara2 = 3.5; }
      else if (se > 0.5) { if (r() < 0.45) this.at('korna', 0.07 * uzak, { pan: p, lp: 1200, oran: 0.94 + r() * 0.12, yanki: 0.6 }); else this.at(this.sec('kopek', 4), 0.07 * uzak, { pan: p, lp: 1300, yanki: 0.6 }); ara1 = 7; ara2 = 9; }
      this.ortamT = t + ara1 + r() * ara2;
    }
    // --- Nefes ---
    const efor = kis(0.12 + 0.4 * d.zorlanma + 0.3 * d.kapanma + 0.7 * son, 0, 1); if (d.kaza) this.nefesT = Math.max(this.nefesT, t + 1.2);
    if (surus && t > this.nefesT && !this.durak) { const al = this.nefesAl; this.nefesAl = !al; const g = (al ? 0.62 : 0.85) * ara(0.07, 0.6, son) * (0.85 + 0.3 * this.r()); this.at(this.sec(al ? 'nefesAl' : 'nefesVer', 3), g, { oran: 1 + 0.12 * efor, lp: 6500 }); this.nefesT = t + (al ? ara(0.85, 0.56, efor) : ara(1.5, 0.82, efor)); }

    // --- Müzik ---
    if (son > 0.3 && !this.sahne) this.cekilme = 1; else if (this.sahne) this.cekilme = 0;
    // Son 150 m. Bölüm bitişini Kare.bitis verir; yoksa parkurun sonu sayılır
    const kalan = ((k as Kare & { bitis?: number }).bitis ?? TOPLAM) - d.s;
    const basaBas = Math.abs(fark) <= 5; // fark azsa gerilim 300 m'de 0,4'ten başlar, 150 m'de tamdır
    this.muzik.gerilim = !surus || kalan <= 0 ? 0 : basaBas && kalan < 300 ? Math.min(1, 0.4 + (300 - kalan) / 250) : kalan < 150 ? 1 - kalan / 150 : 0;
    if (surus && basaBas && kalan > 0 && kalan < 300 && Math.abs(fark - this.tikFark) >= 0.5) { this.tikFark = fark; this.at('tek2', 0.3, { cikis: this.arayuzG, oran: 2 }); } this.muzik.cekik = !!this.cekilme;
    this.muzik.zincir = k.kombo?.halka ?? 0; this.muzik.turbo = surus && d.turbo > 0 ? d.turboGuc : 0;
    const yakinYaris = Math.exp(-((fark / 3.5) ** 2)), hedef = surus ? kis(kar01(4, 21, v) * 0.72 + 0.2 * yakinYaris + (fark < 0 ? 0.1 : 0.04) + 0.08 * d.kapanma, 0, 1) : 0.08; this.y += (hedef - this.y) * Math.min(1, k.dt * (hedef > this.y ? 0.35 : 0.22));
    this.muzik.yogunluk = this.kazada ? Math.min(this.y, 0.3) : this.y; this.muzik.fark = fark;
    if (t > this.dengeT) { this.dengeT = t + 0.25; this.muzik.dengele(t); }
    this.pMuz.git(this.a.muzik * 0.9 * (this.durak ? 0.55 : this.cekilme ? 0.5 : this.sahne === 2 ? 0.95 : 1), this.cekilme ? 1.1 : 0.25, t);
    if (!this.kazada && t > this.lpKilit) this.pLp.git(this.durak ? 900 : 17000, 0.12, t);
  }
  /** Oyun kareleri kesildiyse (menü, yükleme) dünya seslerini kıs; müzik sürsün */
  nabiz() { const t = this.ctx.currentTime; if (t - this.gorev > 0.6) { this.pDunya.git(0, 0.2, t); this.pMuz.git(this.a.muzik * 0.9 * (this.cekilme && !this.sahne ? 0.5 : 1), 0.3, t); if (t > this.dengeT) { this.dengeT = t + 0.25; this.muzik.dengele(t); } } this.muzik.planla(0.45); }
}
