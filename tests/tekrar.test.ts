import { PerspectiveCamera, Vector3 } from 'three';
import { expect, test, vi } from 'vitest';
import type { Olay } from '../src/contracts/types';
import { HayaletKayit } from '../src/oyun/hayalet';
import { kesitSec, TekrarYonetmen } from '../src/oyun/tekrar';
import { ilkDurum, KizakSim } from '../src/sim/fizik';
import type { KabinModu } from '../src/sim/kabin';
import { baslangic, bitisS } from '../src/sim/kosu';
import { Surucu } from '../src/sim/surucu';
import { yukseklik } from '../src/track/arazi';
import { DunyaSorgu, dunyaKur } from '../src/world/yerlesim';

vi.setConfig({ testTimeout: 180_000 });
function kosu(mod: KabinModu) {
  const q = new DunyaSorgu(0), K = new HayaletKayit(), sim = new KizakSim(ilkDurum(baslangic(mod)), q, bitisS(mod)), su = new Surucu('usta', 3, q.tKoy0);
  while (sim.d.t < 400 && !sim.d.bitti && !sim.d.kaza) { sim.adim(su.girdi(sim.d)); K.ekle(sim.d); }
  return { kod: K.kodla(), olaylar: sim.olaylar as Olay[], sure: sim.d.t };
}
/** Gevşetilmemiş şekille denetim: nokta engelin içinde mi */
function icinde(p: Vector3) {
  return dunyaKur().engeller.some((e) => {
    if (p.y < e.alt || p.y > e.ust) return false;
    if (e.sekil === 'daire') return Math.hypot(p.x - e.x, p.z - e.z) < e.r;
    if (e.sekil === 'cizgi') { const bx = e.bx - e.ax, bz = e.bz - e.az, f = Math.max(0, Math.min(1, ((p.x - e.ax) * bx + (p.z - e.az) * bz) / (bx * bx + bz * bz))); return Math.hypot(p.x - e.ax - bx * f, p.z - e.az - bz * f) < e.r; }
    const dx = p.x - e.x, dz = p.z - e.z, c = Math.cos(e.a), s = Math.sin(e.a);
    return Math.abs(dx * c + dz * s) < e.en / 2 && Math.abs(dx * s - dz * c) < e.derinlik / 2;
  });
}

for (const mod of ['zirve', 'orman', 'koy', 'sehir', 'tam'] as const) {
  test(`${mod}: 20-25 sn yayın, kamera yerin ve engellerin dışında, kızak kadrajda`, () => {
    const k = kosu(mod), Y = new TekrarYonetmen(), kam = new PerspectiveCamera(60, 16 / 9, 0.1, 2000), v = new Vector3();
    expect(Y.basla(k.kod, k.olaylar)).toBe(true);
    let kare = 0, dis = 0, kapali = 0;
    const n = new Vector3();
    for (let r; kare < 3000 && (r = Y.guncelle(1 / 60, kam)); kare++) {
      expect(kam.position.y).toBeGreaterThan(yukseklik(kam.position.x, kam.position.z) + 0.3);
      expect(icinde(kam.position)).toBe(false);
      expect(Number.isFinite(r.hiz)).toBe(true); expect(r.hiz).toBeLessThan(40);
      v.set(r.kare.x, r.kare.y + 0.6, r.kare.z).project(kam);
      if (Math.abs(v.x) > 1 || Math.abs(v.y) > 1 || v.z > 1) dis++;
      v.set(r.kare.x, r.kare.y + 0.6, r.kare.z);
      for (let i = 1; i < 12; i++) if (icinde(n.lerpVectors(kam.position, v, i / 13))) { kapali++; break; }
    }
    expect(kare / 60).toBeGreaterThanOrEqual(20); expect(kare / 60).toBeLessThanOrEqual(25);
    expect(dis).toBe(0);
    expect(kapali / kare).toBeLessThan(0.1); // araya engel girmesin
    Y.bitir(); expect(kam.fov).toBe(60);
  });
}

test('en değerli anlar seçilir: sıralı, binmesiz, bitiş sonda, ağır çekim tek', () => {
  const l = kesitSec(80, [{ t: 50, tur: 'numara' }, { t: 10, tur: 'turbo' }, { t: 11, tur: 'turbo' }, { t: 30, tur: 'havalanma' }, { t: 60, tur: 'jeton' }, { t: 65, tur: 'yakinGecis' }]);
  expect(l.map((k) => k.an).slice(0, -1)).toEqual([10, 30, 50, 65]);
  expect(l.at(-1)!.b).toBeGreaterThan(80);
  l.forEach((k, i) => { if (i) expect(k.a).toBeGreaterThanOrEqual(l[i - 1].b); });
  expect(l.filter((k) => k.yavas).map((k) => k.an)).toEqual([50]);
  l.forEach((k, i) => { if (i) expect(k.tip).not.toBe(l[i - 1].tip); });
});

test('olaysız ve kısa koşu da kesit verir; bozuk kayıt başlamaz', () => {
  expect(kesitSec(70, []).length).toBe(5);
  expect(kesitSec(6, [{ t: NaN, tur: 'numara' }]).length).toBeGreaterThan(0);
  const Y = new TekrarYonetmen(), kam = new PerspectiveCamera();
  for (const kod of ['', 'bozuk!', 'AAAA']) { expect(Y.basla(kod, [])).toBe(false); expect(Y.guncelle(1 / 60, kam)).toBeNull(); }
});
