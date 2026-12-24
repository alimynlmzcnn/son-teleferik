import * as THREE from 'three/webgpu';
import type { KizakDurum } from '../../contracts/types';
import { rng } from '../../core/rng';
import { kayitOku, kayitYaz } from '../../ui/kayit';
import type { Surpriz, SurprizKur } from './tur';

const KAYIT = 'surpriz', BOS_PAYI = 0.15;
const MODULLER = import.meta.glob<{ kur?: SurprizKur }>('./{geyik,kartopu,tren,fener,balon,cig,parasut,ezici,kus,senlik}.ts');
/** Modüller tembel yüklenir: biri yüklenemezse yalnız o sürpriz eksik kalır */
const surprizKurucular = (): SurprizKur[] => Object.keys(MODULLER).sort().map((yol) => async () => {
  const { kur } = await MODULLER[yol]();
  if (!kur) throw new Error(yol + ': kur yok');
  return kur();
});

export class SurprizYonetmeni {
  grup = new THREE.Group();
  private hepsi: Surpriz[] = [];
  private secili: Surpriz | null = null;
  constructor() { this.grup.name = 'surpriz'; }

  async kur(kurucular: SurprizKur[] = surprizKurucular()) {
    for (const r of await Promise.allSettled(kurucular.map(async (k) => k()))) {
      if (r.status === 'rejected') { console.warn('sürpriz kurulamadı', r.reason); continue; }
      r.value.grup.visible = false;
      this.hepsi.push(r.value); this.grup.add(r.value.grup);
    }
  }

  /** Torba: kayıtta bu turda görülenler gösterim sırasıyla durur. Dönen: seçilenin adı, ya da null */
  basla(tohum: number, sMin: number, sMax: number, gece: boolean): string | null {
    this.sifirla();
    const r = rng(tohum);
    if (r() < BOS_PAYI) return null;
    const uygun = this.hepsi.filter((x) => x.s[0] <= sMax && x.s[1] >= sMin && (x.vakit === 'hep' || (x.vakit === 'gece') === gece));
    if (!uygun.length) return null;
    const k = kayitOku(KAYIT);
    let sira = Array.isArray(k) ? k.filter((a): a is string => typeof a === 'string') : [];
    const son = sira[sira.length - 1];
    let aday = uygun.filter((x) => !sira.includes(x.ad));
    if (!aday.length) {
      // Tur bittiyse torba tümden dolar; bitmediyse yalnız uyanlar geri girer, uymayanlar sırasını korur
      sira = this.hepsi.every((x) => sira.includes(x.ad)) ? [] : sira.filter((a) => !uygun.some((x) => x.ad === a));
      const baska = uygun.filter((x) => x.ad !== son);
      aday = baska.length ? baska : uygun;
    }
    const s = aday[Math.floor(r() * aday.length)];
    if (!this.dene(s, () => s.baslat(tohum))) return null;
    kayitYaz(KAYIT, [...sira, s.ad]);
    this.secili = s; s.grup.visible = true;
    return s.ad;
  }

  guncelle(d: KizakDurum, dt: number, zaman: number) {
    const s = this.secili;
    if (!s) return;
    try { s.guncelle(d, dt, zaman); } catch (e) { this.sustur(s, e); }
  }

  sifirla() {
    const s = this.secili;
    if (!s) return;
    this.secili = null; s.grup.visible = false;
    this.dene(s, () => s.sifirla());
  }

  private dene(s: Surpriz, is: () => void): boolean {
    try { is(); return true; } catch (e) { this.sustur(s, e); return false; }
  }
  private sustur(s: Surpriz, e: unknown) {
    console.warn('sürpriz durdu: ' + s.ad, e);
    s.grup.visible = false; this.secili = null;
  }
}
