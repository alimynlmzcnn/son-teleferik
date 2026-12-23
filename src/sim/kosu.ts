import type { KabinModu } from './kabin';
import { BOLUMLER, TOPLAM } from '../track/parkur';
import { DunyaSorgu } from '../world/yerlesim';
import { DT, ilkDurum, KizakSim } from './fizik';
import { Surucu, type Seviye } from './surucu';

export interface Sonuc { t: number; bitti: boolean; kazalar: { s: number; u: number; tur: string; hiz: number; ad?: string }[]; tablo: number[]; ortHiz: number; enHiz: number; hava: number; yakin: number; surtunme: number }
export const baslangic = (m: KabinModu) => (m === 'tam' ? 0 : BOLUMLER.find((b) => b.id === m)!.s0);
export const bitisS = (m: KabinModu) => (m === 'tam' ? TOPLAM : BOLUMLER.find((b) => b.id === m)!.s1);
/** Ekransız tam koşu. Kazada 3 sn ceza ve son kontrol noktasından devam. */
export function kos(mod: KabinModu, sev: Seviye, tohum = 1, dunya: DunyaSorgu, enCok = 900): Sonuc {
  const s0 = baslangic(mod), s1 = bitisS(mod);
  let sim = new KizakSim(ilkDurum(s0), dunya, s1); let sur = new Surucu(sev, tohum, dunya.tKoy0);
  const o: Sonuc = { t: 0, bitti: false, kazalar: [], tablo: [0], ortHiz: 0, enHiz: 0, hava: 0, yakin: 0, surtunme: 0 };
  let kn = s0;
  while (sim.d.t < enCok) {
    sim.adim(sur.girdi(sim.d)); const d = sim.d;
    while (o.tablo.length * 10 <= d.s - s0 && o.tablo.length * 10 <= s1 - s0) o.tablo.push(d.t);
    o.enHiz = Math.max(o.enHiz, d.hiz); if (d.havada) o.hava = Math.max(o.hava, d.havaSuresi);
    if (d.s > kn + 130) kn = Math.floor((d.s - s0) / 130) * 130 + s0;
    if (d.kaza) {
      const son = sim.olaylar[sim.olaylar.length - 1]; o.kazalar.push({ s: Math.round(d.s), u: +d.u.toFixed(1), tur: d.kaza, hiz: +d.hiz.toFixed(1), ad: son.ad });
      if (o.kazalar.length > 40) break;
      const y = ilkDurum(kn, 7, d.t + 3), ol = sim.olaylar; sim = new KizakSim(y, dunya, s1); sim.olaylar = ol; sur = new Surucu(sev, tohum + o.kazalar.length * 7, dunya.tKoy0);
    }
    if (d.bitti) { o.bitti = true; break; }
  }
  o.t = sim.d.t; while (o.tablo.length * 10 <= s1 - s0) o.tablo.push(o.t);
  o.yakin = sim.olaylar.filter((x) => x.tur === 'yakinGecis').length; o.surtunme = sim.olaylar.filter((x) => x.tur === 'surtunme').length;
  o.ortHiz = (s1 - s0) / o.t; void DT;
  return o;
}
