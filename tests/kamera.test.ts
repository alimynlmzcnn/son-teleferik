import { expect, test } from 'vitest';
import * as THREE from 'three/webgpu';
import type { KizakDurum, Olay } from '../src/contracts/types';
import { TakipKamera } from '../src/oyun/kamera';
import { ilkDurum } from '../src/sim/fizik';
import { yukseklik } from '../src/track/arazi';

const BOS = { engeller: () => [], hareketli: () => [] };
/** 4 sn'lik senaryo: kayma, turbo, rampa, sert iniş, kıl payı. Anlar 1/30'un katı, her kare hızında aynı kareye düşer */
function surus(fps: number, ayar: { sarsinti?: boolean; yatma?: boolean } = {}) {
  const d = ilkDurum(1100, 18), k = new THREE.PerspectiveCamera(), tk = new TakipKamera(k, BOS), x0 = d.x, z0 = d.z, h0 = d.hareketYonu, y0 = yukseklik(x0, z0);
  tk.sarsintiAcik = ayar.sarsinti ?? true; tk.yatmaAcik = ayar.yatma ?? true;
  const iz: { p: THREE.Vector3; fov: number; yatik: number; q: THREE.Quaternion }[] = [], sag = new THREE.Vector3();
  for (let n = 0; n <= 4 * fps; n++) {
    const t = n / fps, an = (s: number) => n === Math.round(s * fps), ara = (a: number, b: number) => n >= Math.round(a * fps) && n < Math.round(b * fps);
    d.x = x0 + Math.sin(h0) * 18 * t; d.z = z0 - Math.cos(h0) * 18 * t; d.s = 1100 + 18 * t;
    d.kayma = ara(0.5, 1.5) ? 1 : 0; d.kaymaYonu = d.kayma; d.yanalIvme = d.kayma * 14;
    d.turbo = ara(1.5, 2.5) ? 1 : 0; d.turboGuc = d.turbo ? 3 : 0;
    d.havada = ara(2.5, 3); d.havaSuresi = d.havada ? t - 2.5 : 0; d.y = y0 + 6 + (d.havada ? Math.sin((t - 2.5) * 2 * Math.PI) : 0);
    const ol: Olay[] = [], o = (tur: Olay['tur'], deger: number) => ol.push({ tur, t, deger, x: d.x + 1, y: d.y, z: d.z });
    if (an(1.5)) o('turbo', 3); if (an(3)) o('inis', 7); if (an(3.5)) o('yakinGecis', 0.3);
    tk.guncelle(d, n ? 1 / fps : 0, ol);
    if (n % (fps / 30) === 0) { sag.set(1, 0, 0).applyQuaternion(k.quaternion); iz.push({ p: k.position.clone().sub(new THREE.Vector3(d.x, d.y, d.z)), fov: k.fov, yatik: (Math.asin(sag.y) * 180) / Math.PI, q: k.quaternion.clone() }); }
  }
  return iz;
}
test('30, 60 ve 120 karede aynı yol', () => {
  const a = surus(30), b = surus(60), c = surus(120);
  for (const x of [a, b]) x.forEach((k, i) => {
    expect(k.p.distanceTo(c[i].p)).toBeLessThan(0.08);
    expect(Math.abs(k.fov - c[i].fov)).toBeLessThan(0.5);
    expect((k.q.angleTo(c[i].q) * 180) / Math.PI).toBeLessThan(1);
  });
});
test('turbo 0,15 sn içinde açılır, kamera geri kalıp yetişir', () => {
  const a = surus(60), once = a[44], acik = a[50];
  expect(acik.fov - once.fov).toBeGreaterThan(13);
  expect(Math.hypot(a[51].p.x, a[51].p.z)).toBeGreaterThan(Math.hypot(once.p.x, once.p.z) + 0.5);
});
test('yatma 9 dereceyi aşmaz; kapalıyken yatma ve vuruşlar susar', () => {
  for (const k of surus(60)) expect(Math.abs(k.yatik)).toBeLessThanOrEqual(9.01);
  const s = surus(60, { sarsinti: false, yatma: false });
  for (const k of s) expect(Math.abs(k.yatik)).toBeLessThan(0.01);
  expect(s[50].fov - s[44].fov).toBeLessThan(1);
});
