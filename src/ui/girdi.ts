import './girdi.css';
import type { PuanTuru } from '../contracts/ilerleme';
import type { Girdi, OlayTuru } from '../contracts/types';
import { M } from './dil';
import { varsayilanTuslar, type Eylem, type Tuslar } from './kayit';
import { oncelikli, titretDeseni, type Titret } from './girdi-titret';

/** Basıldığı an bir kez bildirilen eylemler. `kay`, sahne atlama ve kazadan sonra devam için de kullanılır. */
export type GirdiOlayi = 'kay' | 'yeniden' | 'bolumSec' | 'klip' | 'gizle' | 'duraklat';
const OLAYLAR: readonly GirdiOlayi[] = ['kay', 'yeniden', 'bolumSec', 'klip', 'gizle', 'duraklat'];
const SURUKLE = 64; // tam dönüş için parmak yolu (px)
const OLU = 0.16; // kol ölü bölgesi
const KENAR = 24; // ekran kenarında başlayan dokunuş sistem hareketine kalır (px)
/** Standart kol düğmeleri -> olay. Omuz tuşları (4, 5) menüde sekme değiştirir, bkz. kolOku. */
const KOL: readonly [number, GirdiOlayi][] = [[0, 'kay'], [2, 'yeniden'], [8, 'bolumSec'], [9, 'duraklat']];
/** Omuz tuşu -> menüde sekme tuşu (Q önceki, E sonraki) */
const OMUZ: readonly [number, string, string][] = [[4, 'q', 'KeyQ'], [5, 'e', 'KeyE']];

/**
 * Klavye, oyun kolu ve dokunma. `oku()` her karede çağrılır ve aynı nesneyi döndürür.
 * `etkin` false iken tuşlar arayüze kalır; kol, menüde odağı gezdirir. Arayuz.girdiBagla bunu kendisi ayarlar.
 */
export class GirdiYoneticisi {
  private g: Girdi = { yon: 0, kapan: false, kay: false, fren: false };
  private basili = new Set<string>();
  /** Son okumadan beri basılanlar: iki kare arasında basılıp bırakılan tuş da bir kez okunur */
  private vurus = new Set<string>();
  private kod = new Map<string, Eylem>();
  private dinleyen = new Map<GirdiOlayi, Set<() => void>>();
  private kolOnce: boolean[] = [];
  private parmak = -1; private parmakX = 0; private dokunYon = 0; private dokunKay = false; private dokunVurus = false; private dokunKapan = false;
  private _etkin = false;
  /** Etkinlik değişince kolda basılı olan düğmeler, bırakılana kadar yok sayılır (sekme takılı kalmasın). */
  private kilit: boolean[] = []; private kilitYeni = false;
  /** Sarsıntı ayarı kapalıyken titreşim gitmez. `sarsinti` ayarından beslenir. */
  titresimAcik = true;
  private bekleyen: Titret[] = []; private gonderilecek = false;
  private iptal = new AbortController();
  /** Dokunma katmanı; yalnız dokunmatik ekranda görünür (stil.css). */
  readonly katman: HTMLElement;

  constructor(kok: HTMLElement, tuslar: Tuslar = varsayilanTuslar()) {
    this.tuslariAyarla(tuslar);
    const o = { signal: this.iptal.signal };
    addEventListener('keydown', this.asagi, o); addEventListener('keyup', this.yukari, o);
    addEventListener('blur', this.birak, o);
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.birak(); }, o);

    const k = this.katman = document.createElement('div'); k.className = 'st-dokunma';
    const yonAlani = document.createElement('div'); yonAlani.className = 'st-yon-alani';
    yonAlani.addEventListener('pointerdown', (e) => { if (this.parmak >= 0 || e.clientX < KENAR) return; this.parmak = e.pointerId; this.parmakX = e.clientX; yonAlani.setPointerCapture(e.pointerId); e.preventDefault(); });
    yonAlani.addEventListener('pointermove', (e) => {
      if (e.pointerId !== this.parmak) return;
      const d = e.clientX - this.parmakX;
      this.dokunYon = Math.max(-1, Math.min(1, d / SURUKLE));
      // Merkez parmağın arkasından gelir; ters yöne dönüş gecikmez.
      if (Math.abs(d) > SURUKLE) this.parmakX = e.clientX - Math.sign(d) * SURUKLE;
    });
    const yonBit = (e: PointerEvent) => { if (e.pointerId === this.parmak) { this.parmak = -1; this.dokunYon = 0; } };
    yonAlani.addEventListener('pointerup', yonBit); yonAlani.addEventListener('pointercancel', yonBit);
    const dugme = (ad: string, sinif: string, ayarla: (b: boolean) => void) => {
      const b = document.createElement('button'); b.type = 'button'; b.className = sinif; b.textContent = ad; b.tabIndex = -1;
      b.addEventListener('pointerdown', (e) => { b.setPointerCapture(e.pointerId); b.classList.add('basili'); ayarla(true); e.preventDefault(); });
      const bit = () => { b.classList.remove('basili'); ayarla(false); };
      b.addEventListener('pointerup', bit); b.addEventListener('pointercancel', bit); b.addEventListener('contextmenu', (e) => e.preventDefault());
      return b;
    };
    k.append(yonAlani,
      dugme(M.surus.kapan, 'st-d-kapan', (b) => { this.dokunKapan = b; }),
      dugme(M.surus.kay, 'st-d-kay', (b) => { this.dokunKay = b; if (b) { this.dokunVurus = true; this.bildir('kay'); } }));
    kok.append(k);
  }

  get etkin() { return this._etkin; }
  set etkin(e: boolean) { if (e !== this._etkin) { this._etkin = e; this.kilitYeni = true; this.birak(); } }

  tuslariAyarla(t: Tuslar) {
    this.kod.clear(); this.basili.clear();
    for (const e of Object.keys(t) as Eylem[]) for (const c of t[e]) this.kod.set(c, e);
  }
  /** Dinleyiciyi kaldıran işlevi döndürür. */
  dinle(ad: GirdiOlayi, f: () => void): () => void {
    let s = this.dinleyen.get(ad); if (!s) this.dinleyen.set(ad, (s = new Set()));
    s.add(f); return () => s.delete(f);
  }
  private bildir(ad: GirdiOlayi) { this.dinleyen.get(ad)?.forEach((f) => f()); }

  private asagi = (e: KeyboardEvent) => {
    if (!this._etkin || e.ctrlKey || e.metaKey || e.altKey) return;
    const a = this.kod.get(e.code); if (!a) return;
    e.preventDefault();
    if (e.repeat || this.basili.has(e.code)) return;
    this.basili.add(e.code); this.vurus.add(e.code);
    if ((OLAYLAR as readonly string[]).includes(a)) this.bildir(a as GirdiOlayi);
  };
  private yukari = (e: KeyboardEvent) => { this.basili.delete(e.code); };
  private birak = () => {
    this.basili.clear(); this.vurus.clear(); this.parmak = -1; this.dokunYon = 0; this.dokunKay = this.dokunKapan = false;
    this.katman?.querySelectorAll('.basili').forEach((b) => b.classList.remove('basili'));
  };
  private var(a: Eylem) { for (const c of this.basili) if (this.kod.get(c) === a) return true; for (const c of this.vurus) if (this.kod.get(c) === a) return true; return false; }

  oku(): Girdi {
    const g = this.g;
    g.yon = (this.var('sag') ? 1 : 0) - (this.var('sol') ? 1 : 0); g.kapan = this.var('kapan'); g.kay = this.var('kay'); g.fren = this.var('fren');
    if (this.dokunYon) g.yon = this.dokunYon;
    g.kay ||= this.dokunKay || this.dokunVurus; this.dokunVurus = false; g.kapan ||= this.dokunKapan;
    this.vurus.clear(); this.kolOku(g);
    if (!this._etkin) { g.yon = 0; g.kapan = g.kay = g.fren = false; }
    return g;
  }

  private kolOku(g: Girdi) {
    if (!document.hasFocus()) { this.kolOnce.length = 0; return; }
    let p: Gamepad | null = null;
    for (const q of navigator.getGamepads?.() ?? []) if (q?.connected && q.mapping === 'standard') { p = q; break; }
    if (!p) return;
    const ham = (i: number) => !!p.buttons[i]?.pressed;
    if (this.kilitYeni) { this.kilitYeni = false; this.kilit = []; for (let i = 0; i < p.buttons.length; i++) this.kilit[i] = ham(i); }
    for (let i = 0; i < p.buttons.length; i++) if (!ham(i)) this.kilit[i] = false;
    const b = (i: number) => ham(i) && !this.kilit[i];
    const x = p.axes[0] ?? 0, m = Math.abs(x);
    if (m > OLU) g.yon = Math.sign(x) * Math.min(1, ((m - OLU) / (0.95 - OLU)) ** 1.3);
    if (b(14)) g.yon = -1; if (b(15)) g.yon = 1;
    // RT kapan, LT fren; omuz tuşları (4, 5) kapan değildir, menüde sekme değiştirir.
    g.kay ||= b(0); g.kapan ||= b(7) || b(12); g.fren ||= b(6) || b(13);
    // Önceki durum dinleyicilerden önce yazılır: yeniden başlatma girdiyi iç içe okur, aynı basış bir daha sayılmamalı
    const once = this.kolOnce, basti = (i: number) => b(i) && once[i] === false; this.kolOnce = p.buttons.map((_, i) => b(i));
    if (this._etkin) { for (const [i, ad] of KOL) if (basti(i)) this.bildir(ad); }
    else {
      const h = document.activeElement ?? document.body;
      const tus = (key: string, code = '') => h.dispatchEvent(new KeyboardEvent('keydown', { key, code, bubbles: true, cancelable: true }));
      if (basti(12)) tus('ArrowUp'); if (basti(13)) tus('ArrowDown'); if (basti(14)) tus('ArrowLeft'); if (basti(15)) tus('ArrowRight');
      for (const [i, key, code] of OMUZ) if (basti(i)) tus(key, code);
      if (basti(2)) this.bildir('yeniden');
      if (basti(0)) (h as HTMLElement).click?.(); if (basti(1) || basti(9)) tus('Escape');
    }
  }

  /**
   * Sürüş ve puan olaylarında telefonu ve oyun kolunu titretir. Aynı karedeki çağrılar tek titreşime iner
   * (en güçlüsü). Ayar kapalıyken ya da desteksiz cihazda sessizce geçer.
   */
  titret(tur: OlayTuru | PuanTuru, deger: number) {
    if (!this.titresimAcik) return;
    const t = titretDeseni(tur, deger); if (!t) return;
    this.bekleyen.push(t);
    if (!this.gonderilecek) { this.gonderilecek = true; queueMicrotask(() => this.titretGonder()); }
  }

  private titretGonder() {
    this.gonderilecek = false;
    const t = oncelikli(this.bekleyen); this.bekleyen.length = 0;
    if (!t || !this.titresimAcik) return;
    try {
      navigator.vibrate?.(t.desen);
      const sure = t.desen.reduce((a, c) => a + c, 0);
      for (const p of navigator.getGamepads?.() ?? []) {
        if (!p?.connected) continue;
        p.vibrationActuator?.playEffect('dual-rumble', { startDelay: 0, duration: sure, strongMagnitude: t.guc, weakMagnitude: t.guc * 0.5 }).catch(() => { /* desteksiz ya da engelli: sessiz */ });
      }
    } catch { /* titreşim hatası oyunu durdurmaz */ }
  }

  temizle() { this.iptal.abort(); this.katman.remove(); this.dinleyen.clear(); }
}
