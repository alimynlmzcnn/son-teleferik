import { ara, kar01, kis, rng } from '../core/rng';
import { telAdi } from './sentez';

export type Banka = Map<string, AudioBuffer>;
/**
 * Özgün tema. Makam: uşşak rengi (ikinci perde çeyrek sese yakın), B bölümünde hicaz.
 * Yazım: "derece.uzunluk"; uzunluk sekizlik cinsinden, r = es. 0 = re.
 */
const USSAK: Record<string, number> = { '-3': 57, '-2': 58, '-1': 60, 0: 62, 1: 63.55, 2: 65, 3: 67, 4: 69, 5: 70, 6: 72, 7: 74, 8: 75.55, 9: 77, 10: 79, 11: 81 };
const HICAZ: Record<string, number> = { '-3': 57, '-2': 58, '-1': 60, 0: 62, 1: 63.15, 2: 65.9, 3: 67, 4: 69, 5: 70, 6: 72, 7: 74, 8: 75.15, 9: 77.9, 10: 79, 11: 81 };
interface Nota { bas: number; sure: number; m: number; ust: number }
interface Kisim { ad: string; notalar: Nota[]; akor: string[]; hicaz: boolean }
const coz = (ad: string, metin: string, akor: string, hicaz = false): Kisim => {
  const d = hicaz ? HICAZ : USSAK, notalar: Nota[] = []; let b = 0;
  for (const t of metin.replace(/\|/g, ' ').trim().split(/\s+/)) { const [a, l] = t.split('.'); if (a !== 'r') notalar.push({ bas: b, sure: +l, m: d[a], ust: d[+a + 1] ?? d[a] }); b += +l; }
  if (b !== 64) throw new Error(`Ezgi ${ad}: ${b} sekizlik, 64 olmalı`);
  return { ad, notalar, akor: akor.split(' '), hicaz };
};
const A = coz('A', '4.3 5.3 4.2 | 3.3 2.1 3.4 | 2.3 3.3 2.2 | 1.3 0.5 | 0.2 4.4 6.2 | 5.3 4.3 3.2 | 2.2 3.1 2.1 1.4 | 0.6 r.2', 'Dm Gm Bb D5 Dm Gm C5 D5');
const A2 = coz('A2', '4.3 5.3 4.2 | 3.3 2.1 3.4 | 4.3 6.3 7.2 | 6.3 4.5 | 7.4 6.2 5.2 | 4.3 5.1 4.2 3.2 | 2.1 3.1 2.2 1.4 | 0.6 r.2', 'Dm Gm F Dm Bb Gm C5 D5');
const B = coz('B', '7.6 6.2 | 5.3 4.3 5.2 | 4.2 5.1 4.1 3.4 | 2.3 3.5 | 4.3 3.3 2.2 | 1.3 2.3 1.2 | 0.2 1.1 0.1 -1.4 | 0.6 r.2', 'D Gm Gm D D Eb Cm D', true);
const C = coz('C', '-3.6 0.2 | 2.8 | 3.3 2.1 1.4 | 0.6 r.2 | -1.3 0.3 2.2 | 3.8 | 2.2 1.2 0.2 -1.2 | 0.8', 'D5 Bb Gm D5 Bb Gm C5 D5');
const D = coz('D', 'r.2 7.1 6.1 4.4 | r.2 6.1 5.1 3.4 | r.2 5.1 4.1 2.4 | 3.2 4.2 1.4 | r.2 4.1 6.1 7.4 | 9.3 8.1 7.2 6.2 | 5.2 4.2 3.2 1.2 | 0.6 r.2', 'Dm C5 Bb C5 Dm F Gm D5');
/** 56 ölçü; her dönüşte süslemeler ve oktavlar tohumla değişir */
const SIRA = [A, A2, C, B, D, A, B];
const TAM = [A2, B, D, A2, B, A];
const AKOR: Record<string, number[]> = { D5: [50, 57, 62, 69], Dm: [50, 57, 62, 65], D: [50, 57, 62, 65.9], Gm: [43, 55, 62, 70], Bb: [46, 58, 62, 65], C5: [48, 55, 60, 67], F: [53, 60, 65, 69], Eb: [51, 58, 63.15, 67], Cm: [48, 55, 63.15, 67] };
/** Tanbur ostinatosu 3+3+2 */
const KALIP = [[0, 1, 2, 0, 1, 2, 0, 1], [0, 2, 1, 0, 2, 1, 2, 1], [0, 1, 2, 1, 0, 2, 1, 2]];
const hz = (m: number) => 440 * Math.pow(2, (m - 69) / 12);

type Katman = 'bag' | 'tan' | 'bas' | 'dav' | 'ped' | 'yay' | 'ek';
/** Yeni denemede parça başka bölümden, başka bir katman önde girer: üst üste denemede aynı giriş bıktırır */
const GIRIS = [{ kisim: 1, on: 'tan' }, { kisim: 3, on: 'bas' }, { kisim: 4, on: 'dav' }, { kisim: 5, on: 'bag' }] as const;
const GIRIS_OLCU = 4;
export class Muzik {
  readonly giris: GainNode; readonly suzgec: BiquadFilterNode; private kat = {} as Record<Katman, GainNode>;
  private pedler: { g: GainNode; o: OscillatorNode[] }[] = []; private pedSira = 0;
  private yayO: OscillatorNode[] = []; private yayG: GainNode; private yayF: BiquadFilterNode;
  private r = rng(1974); private adim = 0; private sonraki = -1; private bpm = 74; private tur = 0; private vurus = 0;
  yogunluk = 0; fark = 0; tam = false; sakin = false; /** çekilmişse nota üretme */ kapali = false;
  /** Oyunun anlık hali; ezgiye ölçü başında (turbo vuruşta) işlenir */
  zincir = 0; turbo = 0; /** son 150 m: 0..1 */ gerilim = 0; /** imza anı: yalnız ped ve kalp atışı */ cekik = false;
  private dolu = false; private bosluk = 0; private tv = 0; private ger = 0; private geride = false; private yalin = false;
  private deneme = 0; private bekleyen = false; private giriste = 0; private on: Katman = 'bag';
  constructor(private ctx: BaseAudioContext, private b: Banka, cikis: AudioNode, yanki: AudioNode) {
    this.giris = ctx.createGain(); this.suzgec = ctx.createBiquadFilter(); this.suzgec.type = 'lowpass'; this.suzgec.frequency.value = 17000; this.suzgec.Q.value = 0.3;
    this.giris.connect(this.suzgec).connect(cikis); const gon = ctx.createGain(); gon.gain.value = 0.3; cikis.connect(gon).connect(yanki);
    const pan: Record<Katman, number> = { bag: 0.1, tan: -0.38, bas: 0, dav: 0.05, ped: 0, yay: -0.12, ek: 0.3 };
    for (const k of Object.keys(pan) as Katman[]) { const g = ctx.createGain(), p = ctx.createStereoPanner(); g.gain.value = k === 'ped' ? 0.5 : k === 'bag' ? 0.7 : 0; p.pan.value = pan[k]; g.connect(p).connect(this.giris); this.kat[k] = g; }
    // Sıcak ped: iki takım, akor değişiminde çapraz geçer. Kalıcı düğümler.
    const im = new Float32Array(14); for (let i = 1; i < 14; i++) im[i] = Math.pow(i, -1.75) * (i % 2 ? 1 : 0.75);
    const dalga = ctx.createPeriodicWave(new Float32Array(14), im), pf = ctx.createBiquadFilter(); pf.type = 'lowpass'; pf.frequency.value = 1300; pf.Q.value = 0.4; pf.connect(this.kat.ped);
    const lfo = ctx.createOscillator(), lg = ctx.createGain(); lfo.frequency.value = 0.11; lg.gain.value = 420; lfo.connect(lg).connect(pf.frequency); lfo.start();
    for (let t = 0; t < 2; t++) {
      const g = ctx.createGain(); g.gain.value = 0; g.connect(pf); const o: OscillatorNode[] = [];
      for (let i = 0; i < 8; i++) { const x = ctx.createOscillator(), p = ctx.createStereoPanner(); x.setPeriodicWave(dalga); x.detune.value = (i % 2 ? 1 : -1) * (4 + i * 0.4); x.frequency.value = hz(AKOR.D5[i >> 1]); p.pan.value = (i % 2 ? 1 : -1) * 0.55; x.connect(p).connect(g); x.start(); o.push(x); }
      this.pedler.push({ g, o });
    }
    // Yaylı ses: ezginin uzun notalarını taşır (kabak kemane rengi)
    this.yayG = ctx.createGain(); this.yayG.gain.value = 0; this.yayF = ctx.createBiquadFilter(); this.yayF.type = 'lowpass'; this.yayF.frequency.value = 1900; this.yayF.Q.value = 0.6;
    const gog = ctx.createBiquadFilter(); gog.type = 'peaking'; gog.frequency.value = 620; gog.gain.value = 5; gog.Q.value = 1.4; const vib = ctx.createOscillator(), vg = ctx.createGain(); vib.frequency.value = 5.1; vg.gain.value = 11; vib.connect(vg); vib.start();
    for (let i = 0; i < 2; i++) { const x = ctx.createOscillator(); x.type = 'sawtooth'; x.frequency.value = 293.66; x.detune.value = i ? 5 : -5; vg.connect(x.detune); x.connect(this.yayF); x.start(); this.yayO.push(x); }
    this.yayF.connect(gog).connect(this.yayG).connect(this.kat.yay);
  }
  private get sirasi() { return this.tam ? TAM : SIRA; }
  get sekizlik() { return 30 / this.bpm; }
  /** t'den sonraki ilk vuruş anı */
  vurusAni(t: number) { const v = this.sekizlik * 2; if (this.vurus <= 0) return t; return this.vurus + Math.ceil((t - this.vurus) / v - 1e-3) * v; }
  /** Yeni deneme: müzik kesilmez, sonraki ölçü başında başka bir girişe geçer */
  yeniden() { this.deneme++; this.bekleyen = true; this.zincir = this.turbo = this.gerilim = 0; this.dolu = this.geride = false; this.bosluk = 0; }
  bastan(tam: boolean, t: number) { this.zincir = this.turbo = this.gerilim = this.tv = this.ger = this.bosluk = this.giriste = 0; this.dolu = this.geride = this.yalin = this.cekik = this.bekleyen = false; this.tam = tam; this.kapali = false; this.adim = 0; this.tur = 0; this.sonraki = this.vurusAni(t + 0.02); if (tam) this.bpm = 82; }
  /** Katman seviyeleri; saniyede birkaç kez yeterli */
  dengele(t: number) {
    const y = this.tam ? 1 : this.sakin ? 0.3 : this.yogunluk, on = this.tam ? 1 : kar01(-4, 5, this.fark), k = this.kat;
    const h = (p: AudioParam, v: number, tau: number) => p.setTargetAtTime(v, t, tau);
    const g = this.ger, giris = (ad: Katman) => this.giriste > 0 && this.on === ad;
    h(k.ped.gain, this.yalin ? 0.3 : this.tam ? 0.36 : 0.44 - 0.1 * y, 1.2); h(k.bag.gain, 0.86 + 0.2 * y, 0.8);
    h(k.bas.gain, Math.max(0.5 * kar01(0.12, 0.42, y), giris('bas') ? 0.42 : 0, g && 0.4 + 0.18 * g, this.geride ? 0.3 : 0), 0.4);
    h(k.tan.gain, Math.max(0.34 * kar01(0.02, 0.6, y), giris('tan') ? 0.3 : 0, g && 0.28), 0.4);
    h(k.ek.gain, this.tv ? 0.34 + 0.07 * this.tv : this.dolu ? 0.34 : 0, this.tv ? 0.12 : 0.3);
    h(k.dav.gain, Math.max(0.52 * kar01(0.28, 0.72, y), giris('dav') ? 0.32 : 0, g && 0.34 + 0.22 * g, this.dolu ? 0.46 : 0, this.yalin ? 0.4 : 0), 0.4); h(k.yay.gain, this.tam ? 0.17 : this.sakin ? 0.1 : 0.13 * kar01(0.62, 0.95, y) * on, 1.5);
  }
  private cal(ad: string, t: number, g: number, kat: Katman, ince = 0, sure = 0) {
    const b = this.b.get(ad); if (!b || g < 0.01) return;
    const s = this.ctx.createBufferSource(), v = this.ctx.createGain(); s.buffer = b; if (ince) s.detune.value = ince; v.gain.value = g; s.connect(v).connect(this.kat[kat]); s.start(t);
    if (sure > 0) { v.gain.setValueAtTime(g, t + sure); v.gain.setTargetAtTime(0, t + sure, 0.09); s.stop(t + sure + 0.6); }
  }
  private yayli(m: number, t: number, sure: number, g: number) {
    for (const o of this.yayO) o.frequency.setTargetAtTime(hz(m), t, 0.035);
    this.yayG.gain.setTargetAtTime(g, t + 0.01, 0.14); this.yayF.frequency.setTargetAtTime(1300 + 900 * g, t, 0.2); this.yayG.gain.setTargetAtTime(g * 0.35, t + sure * 0.82, 0.16);
  }
  /** Ufuk kadar ileriyi planlar. Kare hızından bağımsızdır. */
  planla(ufuk: number) {
    const t = this.ctx.currentTime; if (this.sonraki < 0) this.sonraki = t + 0.12;
    if (this.sonraki < t - 0.4) this.sonraki = t + 0.05; // sekme uykudan döndü
    while (this.sonraki < t + ufuk) { if (this.adim % 2 === 0) this.vurus = this.sonraki; this.sekiz(this.sonraki); this.sonraki += this.sekizlik; this.adim++; }
  }
  private sekiz(t: number) {
    const S = this.sirasi, y = this.tam ? 1 : this.sakin ? 0.3 : this.yogunluk, r = this.r, n8 = this.sekizlik;
    if (this.bekleyen && this.adim % 8 === 0) { this.bekleyen = false; const G = GIRIS[this.deneme % GIRIS.length]; this.adim = G.kisim * 64; this.on = G.on; this.giriste = GIRIS_OLCU + 1; }
    if (this.adim >= S.length * 64) { this.adim = 0; this.tur++; }
    const k = S[Math.floor(this.adim / 64)], ic = this.adim % 64, olcu = ic >> 3, a = ic & 7, akor = AKOR[k.akor[olcu]], insan = () => (r() - 0.5) * 0.011;
    if (a === 0) {
      const yaris = !this.tam && !this.sakin, once = this.dolu;
      this.dolu = yaris && this.zincir > 8; if (once && !this.dolu) this.bosluk = 2; else if (this.bosluk) this.bosluk--; if (this.dolu) this.bosluk = 0;
      this.yalin = yaris && this.cekik; this.ger = yaris && !this.yalin ? this.gerilim : 0; this.geride = yaris && this.fark < -3; if (this.giriste) this.giriste--;
      this.bpm += kis((this.tam ? 82 : this.sakin ? 72 : ara(73, 94, y) + (this.fark < 0 ? 2 : 0) + 5 * this.ger) - this.bpm, -2, 1.6 + 1.4 * this.ger);
      const p = this.pedler[(this.pedSira ^= 1)], e = this.pedler[this.pedSira ^ 1];
      p.o.forEach((o, i) => o.frequency.setValueAtTime(hz(akor[i >> 1]), t)); p.g.gain.setTargetAtTime(0.1, t, 0.32); e.g.gain.setTargetAtTime(0, t, 0.3);
      this.dengele(t);
    }
    // Turbo ölçüyü bekleyemez (bir ölçüden kısa sürer): vuruş başında girer ve çıkar
    if (a % 2 === 0) { const v = this.tam || this.sakin ? 0 : Math.ceil(this.turbo); if (v !== this.tv) { if (v && !this.tv) this.cal('dum0', t, 0.7, 'dav'); this.tv = v; this.dengele(t); } }
    if (this.kapali) return;
    if (this.yalin) { if (a === 0 || a === 1 || a === 4 || a === 5) this.cal('dum0', t, a % 4 ? 0.45 : 0.8, 'dav'); return; }
    const giris = this.giriste > 0, bos = this.bosluk > 0, g1 = this.ger;
    if (giris && this.on === 'bas' && (a === 0 || a === 4)) this.cal('bas', t, 0.7, 'bas', 0, n8 * 3);
    if (giris && this.on === 'dav' && (a === 0 || a === 3 || a === 6)) this.cal(a ? 'tek1' : 'dum1', t, 0.6, 'dav');
    // Turbo ve uzun zincir: on altılık zil, ara vuruşlar
    if (this.tv || this.dolu) {
      this.cal('zil' + (a % 3), t + insan(), a % 2 ? 0.34 : 0.22, 'ek'); this.cal('zil' + ((a + 1) % 3), t + n8 * 0.5, this.tv ? 0.22 : 0.13, 'ek');
      if (a === 2 || a === 5) this.cal('tek' + (a % 3), t + insan(), 0.4, 'ek');
      if (this.dolu && olcu % 2 && a >= 6) { this.cal('tek0', t, 0.34, 'ek'); this.cal('tek2', t + n8 * 0.5, 0.42, 'ek'); }
    }
    // Son metreler: her vuruşta düm, her sekizlikte kök bas
    if (g1) { const m = AKOR[k.akor[olcu]][0]; this.cal('bas', t, (a % 2 ? 0.28 : 0.5) + 0.2 * g1, 'bas', (m - 38 - (m > 49 ? 12 : 0)) * 100, n8 * 0.7); if (a === 2 || a === 4) this.cal('dum1', t, 0.35 + 0.35 * g1, 'dav'); }
    // Kabin önde: kovalayan bas
    else if (this.geride && !bos && (a === 2 || a === 5)) this.cal('bas', t, 0.5, 'bas', (akor[0] - 38 - (akor[0] > 49 ? 12 : 0)) * 100, n8 * 0.9);
    const cift = (this.tur + Math.floor(this.adim / 64)) % 2 === 1;
    // Bağlama
    for (const q of k.notalar) if (q.bas === ic) {
      const g = (a === 0 ? 0.92 : a === 3 || a === 6 ? 0.8 : 0.66) * (0.9 + r() * 0.15), s = q.sure * n8, z = t + insan();
      if (q.sure >= 3 && r() < 0.18 + 0.4 * y) { this.cal(telAdi('b', q.ust), z, g * 0.55, 'bag', 0, 0.07); this.cal(telAdi('b', q.m), z + 0.075, g, 'bag', 0, s * 1.6); } // çarpma
      else this.cal(telAdi('b', q.m), z, g, 'bag', 0, s * 1.6);
      if (q.sure >= 4 && y > 0.3) for (let j = 2; j < q.sure; j += y > 0.7 && r() < 0.6 ? 1 : 2) this.cal(telAdi('b', q.m), t + j * n8 + insan(), g * (0.34 + 0.12 * r()), 'bag', (r() - 0.5) * 5, n8 * 1.4); // tezene tekrarı
      if (y > 0.55 && (cift || this.tam) && q.m >= 69 && q.m - 12 >= 57) this.cal(telAdi('b', q.m - 12), z + 0.012, g * 0.42, 'bag', 0, s * 1.4);
      if (this.tam && q.sure >= 2) { const M = k.hicaz ? HICAZ : USSAK, alt = Object.values(M).filter((m) => m < q.m - 2.4 && m > q.m - 5.2 && akor.some((c) => Math.abs(((c - m) % 12 + 12) % 12) < 0.2)).pop(); if (alt) this.cal(telAdi('b', alt), z + 0.02, g * 0.5, 'bag', 0, s * 1.3); }
      if (this.tv && q.m <= 74) this.cal(telAdi('b', q.m + 12), z + 0.018, g * 0.5, 'ek', 0, s);
      if (q.sure >= 2) this.yayli(q.m, z, s, 0.75);
    }
    // Tanbur ostinato
    const T = KALIP[(olcu >> 2) + (cift ? 1 : 0)], kok = akor[0], ses = [kok, akor[1], akor[2] > 62.5 ? akor[1] : akor[2]];
    if (!bos && (y > 0.05 || g1 || (giris && this.on === 'tan')) && (y > 0.3 || g1 || (giris && this.on === 'tan') || a === 0 || a === 3 || a === 6)) this.cal(telAdi('t', Math.round(ses[T[a]])), t + insan(), (a === 0 ? 0.8 : a === 3 || a === 6 ? 0.66 : 0.42) * (0.88 + 0.2 * r()), 'tan', 0, n8 * 2.6);
    // Bas
    if (!g1 && y > 0.12 && (a === 0 || (a === 3 && y > 0.45) || (a === 6 && y > 0.3))) { const m = a === 6 && olcu % 2 ? kok + 7 : kok; this.cal('bas', t, a === 0 ? 0.85 : 0.6, 'bas', (m - 38 - (m > 49 ? 12 : 0)) * 100, n8 * (a === 0 ? 2.4 : 1.6)); }
    // Davul: düm . . tek . . düm tek
    if (bos) { if (a === 0 && y > 0.28) this.cal('dum0', t, 0.7, 'dav'); }
    else if (y > 0.28 || this.dolu) {
      const doldur = olcu === 7 && a >= 4;
      if (a === 0 || a === 6 || (a === 4 && y > 0.8 && olcu % 2)) this.cal('dum' + (r() < 0.5 ? 0 : 1), t, a === 0 ? 0.9 : 0.62, 'dav');
      if (a === 3 || a === 7 || doldur) this.cal('tek' + Math.floor(r() * 3), t + insan(), (a === 3 ? 0.62 : 0.4) * (0.85 + 0.3 * r()), 'dav');
      if (y > 0.6) { this.cal('zil' + Math.floor(r() * 3), t + insan(), (a % 2 ? 0.2 : 0.12) * y, 'dav'); if (y > 0.8) this.cal('zil' + Math.floor(r() * 3), t + n8 * 0.5 + insan(), 0.09, 'dav'); }
      if (y > 0.75 && (a === 1 || a === 5)) this.cal('tek' + Math.floor(r() * 3), t + n8 * 0.5, 0.17, 'dav');
    }
  }
  vur(t: number) { this.cal('dum0', t, 0.9, 'dav'); this.cal(telAdi('b', 62), t, 0.75, 'bag', 0, 1.2); this.cal(telAdi('b', 69), t + 0.014, 0.6, 'bag', 0, 1.2); }
  /** Arayüz motifleri de aynı telden */
  motif(notalar: readonly (readonly [number, number, number])[], cikis: AudioNode) { const t = this.ctx.currentTime + 0.01; for (const [m, z, g] of notalar) { const b = this.b.get(telAdi('b', m)); if (!b) continue; const s = this.ctx.createBufferSource(), v = this.ctx.createGain(); s.buffer = b; v.gain.value = g; s.connect(v).connect(cikis); s.start(t + z); } }
}
