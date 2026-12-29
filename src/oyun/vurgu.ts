import type { YarisModu } from '../contracts/ilerleme';
import { ESIK, MADALYA_ADI, sonrakiMadalya } from './madalya';

/** Koşu içinde ortada beliren tek satır: baştaki hedef, kabini geçme anı, kendi rekoruna ara derece. DOM ve ses dışarıda */
export interface Vurgu { metin: string; tur: 'hedef' | 'iyi' | 'kotu'; /** 0: yenisi gelene kadar durur */ ms: number }
export interface VurguGirdi { t: number; s: number; basladi: boolean; kazada: boolean; /** Kabine fark (sn), >0 önde */ fark: number; /** Hayalete fark (sn) */ hayalet: number | null }
/** Yazılar arası en az süre (sn) */
export const ARA = 3;
const TARAF = 0.4, KABIN_ARA = 6, ILK = 4, NOKTA = [[0.25, 'Çeyrek'], [0.5, 'Yarı yol'], [0.75, 'Son çeyrek']] as const;
const sn = (v: number) => (Math.round(Math.abs(v) * 10) / 10).toFixed(1).replace('.', ',');
/** "0:58,0": madalya eşikleri onda bir gösterilir, aşağı yuvarlanır ki yazan süre gerçekten yetsin */
export const sureYaz = (t: number) => { const o = Math.floor(t * 10 + 1e-6), d = Math.floor(o / 600); return `${d}:${String(Math.floor(o / 10) - d * 60).padStart(2, '0')},${o % 10}`; };

/** en: bu bölümdeki en iyi süre. İlk koşuda hedef kabindir */
export function hedefSoz(mod: YarisModu, en: number | null): string {
  if (en === null) return 'Kabinden önce in';
  const m = sonrakiMadalya(mod, en); return m ? `Hedef: ${MADALYA_ADI[m.madalya]} ${sureYaz(ESIK[mod][m.madalya - 1])}` : `Rekorun: ${sureYaz(en)}`;
}

export class VurguSirasi {
  private hedef: string | null = null; private acik = false; private taraf = 0; private son = -9; private kabinT = -9; private nokta = 0;
  constructor(private s0 = 0, private s1 = 1) {}
  /** hedef null: baştaki satır çıkmaz (sınav kendi hedefini yazar) */
  basla(s0: number, s1: number, hedef: string | null) { this.s0 = s0; this.s1 = s1; this.hedef = hedef; this.acik = false; this.taraf = this.nokta = 0; this.son = this.kabinT = -9; }
  guncelle(g: VurguGirdi): Vurgu | null {
    if (this.hedef) { const metin = this.hedef; this.hedef = null; this.acik = true; return { metin, tur: 'hedef', ms: 0 }; }
    if (!g.basladi || g.kazada) return null;
    if (this.acik && g.t > 1.6) { this.acik = false; return { metin: '', tur: 'hedef', ms: 0 }; }
    // Ara derece noktası geçilince sayılır; yazı sırası doluysa atlanır, geç kalan ara derece yanlış yeri anlatır
    let ara: string | null = null; while (this.nokta < 3 && g.s >= this.s0 + (this.s1 - this.s0) * NOKTA[this.nokta][0]) ara = NOKTA[this.nokta++][1];
    if (g.t < ILK) { this.taraf = Math.sign(g.fark); return null; }
    if (g.t - this.son < ARA) return null;
    if (ara && g.hayalet !== null) { this.son = g.t; const h = g.hayalet, y = sn(h); return { metin: y === '0,0' ? `${ara}: başa baş` : `${ara}: ${y} sn ${h > 0 ? 'önde' : 'geride'}`, tur: h >= 0 || y === '0,0' ? 'iyi' : 'kotu', ms: 2200 }; }
    const y = Math.abs(g.fark) < TARAF ? 0 : Math.sign(g.fark);
    if (!y || y === this.taraf) return null;
    if (!this.taraf) { this.taraf = y; return null; }
    if (g.t - this.kabinT < KABIN_ARA) return null;
    this.taraf = y; this.son = this.kabinT = g.t; return y > 0 ? { metin: 'Kabini geçtin!', tur: 'iyi', ms: 2000 } : { metin: 'Kabin öne geçti', tur: 'kotu', ms: 1800 };
  }
}
