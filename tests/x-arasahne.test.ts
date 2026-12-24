import { describe, expect, it } from 'vitest';
import { SahneOynatici } from '../src/oyun/arasahne';
import { SAHNELER, type SahneAdi } from '../src/hikaye/sahneler';

/** Her şeyi yutan sahte nesne */
const yut = (): any => new Proxy(function () {}, { get: (h: any, k) => (k in h && k !== 'name' && k !== 'length' ? h[k] : (h[k] = yut())), apply: () => undefined });
function kur() {
  const d = { alt: '', kara: 0 };
  const o = yut();
  o.arayuz = { altyazi: (_: string, m: string) => { d.alt = m; }, karartma: (k: number) => { d.kara = k; }, siyahBant: () => {} };
  o.kabin = { sDurum: () => ({ x: 0, y: 10, z: 0 }) };
  const THREEKam = { position: { x: 0, y: 0, z: 0, copy() { return this; }, lerp() {}, add() {} }, quaternion: { x: 0, y: 0, z: 0, w: 1, copy() { return this; }, slerp() {} }, up: { set() {} }, lookAt() {}, updateProjectionMatrix() {}, fov: 50 };
  o.S = { kam: THREEKam, sahne: { add() {} } };
  o.gorsel = { x: 0, y: 0, z: 0, hiz: 10, hareketYonu: 0, burun: 0 };
  o.sim = { d: { ...o.gorsel } };
  return { d, p: new SahneOynatici(o), kare: () => ({ kabin: {} }) as any };
}
// gizli sahnesi tuval ister, burada yok
const ADLAR: SahneAdi[] = ['acilis', 'kazandi', 'kilPayi', 'acikFark'];

describe('altyazı takılmaz', () => {
  for (const ad of ADLAR) for (const yol of ['son', 'atla', 'dur'] as const) it(`${ad} ${yol}`, () => {
    const sure = SAHNELER[ad].sure;
    for (let kes = 0.05; kes < sure; kes += yol === 'son' ? sure : 0.35) for (const dt of [1 / 60, 0.1]) {
      const { d, p, kare } = kur();
      p.basla(ad, () => {});
      for (let t = 0; t < (yol === 'son' ? sure + 0.3 : kes) && p.etkin; t += dt) p.guncelle(dt, kare());
      if (yol === 'atla') p.atla(); else if (yol === 'dur') p.dur();
      expect(d.alt).toBe('');
      if (yol === 'dur') expect(d.kara).toBe(0);
    }
  });
});
