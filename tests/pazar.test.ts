import { expect, it } from 'vitest';
import { Kasalar } from '../src/efekt/pazar';
import { dunyaKur } from '../src/world/yerlesim';
import type { KizakDurum } from '../src/contracts/types';

const dunya = dunyaKur();
function vur(havada: boolean, saniye: number) {
  const k = new Kasalar(dunya) as any, o = k.o[0];
  const d = { s: o.s, x: o.x, z: o.z, hiz: 15, hareketYonu: 0, havada, y: havada ? 1000 : o.y ?? -1e3 } as unknown as KizakDurum;
  k.guncelle(d, 1 / 60);
  const uzak = { ...d, x: d.x + 500 };
  for (let i = 0; i < saniye * 60; i++) k.guncelle(uzak, 1 / 60);
  const c = k.c.filter((c: any) => c.g === 0);
  return { vurdu: o.vurdu as boolean, uyanik: c.filter((c: any) => c.uyan) as any[], c: c as any[] };
}

// Yamaçta portakallar ve kasalar durup uyur
it('10 sn sonra her cisim uyur', () => {
  const r = vur(false, 10);
  console.log('uyanik', r.uyanik.length, '/', r.c.length, 'portakal', r.uyanik.filter((c) => c.m).length,
    'hiz', Math.max(0, ...r.uyanik.map((c) => c.v.length())).toFixed(2), 'yol', Math.max(...r.c.map((c) => c.p.distanceTo(c.ev))).toFixed(1));
  expect(r.uyanik.length).toBe(0);
});
// Kızak havadayken kasalar fırlamaz
it('havada ve yüksekte geçen kızak kasaya dokunmaz', () => { expect(vur(true, 0).vurdu).toBe(false); });
it('yerde geçen kızak kasayı devirir', () => { expect(vur(false, 0).vurdu).toBe(true); });
