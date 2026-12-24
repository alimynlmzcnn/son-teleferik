import { readFileSync } from 'node:fs';
import RAPIER from '@dimforge/rapier3d-compat';
import * as THREE from 'three/webgpu';
import { beforeAll, expect, it } from 'vitest';
import { Iskelet } from '../src/karakter/iskelet';
import { Ragdoll, rapierHazir } from '../src/karakter/ragdoll';
import { yukseklik } from '../src/track/arazi';
import { dunyaKur } from '../src/world/yerlesim';

beforeAll(async () => { dunyaKur(); await rapierHazir(); });

function iskelet() { // GLB'nin yalnız düğüm ağacı
  const b = readFileSync('public/varlik/karakter-deniz.glb'), j = JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString());
  const eklem = new Set(j.skins.flatMap((s: any) => s.joints)); let ek: any;
  const O = j.nodes.map((n: any, i: number) => { const o = eklem.has(i) ? new THREE.Bone() : new THREE.Object3D(); o.name = n.name; if (n.translation) o.position.fromArray(n.translation); if (n.extras?.S) ek = n.extras; return o; });
  j.nodes.forEach((n: any, i: number) => n.children?.forEach((c: number) => O[i].add(O[c])));
  const kok = new THREE.Group(); for (const i of j.scenes[0].nodes) kok.add(O[i]);
  return new Iskelet(kok, ek ?? j.scenes[0].extras);
}

function kos(s0: number, kaza: string, hiz: number) {
  const rag = new Ragdoll(), g = new THREE.Group(); g.position.set(0, yukseklik(0, -s0), -s0); g.updateMatrixWorld(true);
  const kz = new THREE.Object3D(); g.add(kz); g.updateMatrixWorld(true);
  rag.basla(iskelet(), g.matrixWorld, kz, { kaza, hiz, hareketYonu: 0, yatma: 0, u: 0 } as any, []);
  const kizak = (rag as any).P.get('kizak'); let enAlt = 0, uzak = 0;
  for (let i = 0; i < 360; i++) {
    rag.guncelle(1 / 60);
    const t = kizak.g.translation(), y = t.y - yukseklik(t.x, t.z), k = rag.konum('kalca');
    enAlt = Math.min(enAlt, y); uzak = Math.max(uzak, Math.abs(t.x - k.x), Math.abs(t.z - k.z));
  }
  rag.bitir(); return { enAlt, uzak };
}

// Kızak gövdeden onlarca metre uzaklaşır; kendi yükseklik alanı olmazsa karın içinden düşer
it('kızak arazinin altına düşmez', () => {
  for (const [s0, kaza] of [[1400, 'yoldan'], [1400, 'inis'], [2400, 'inis']] as const) {
    const r = kos(s0, kaza, 25); console.log(s0, kaza, 'kızak en alt', r.enAlt.toFixed(2), 'm; gövdeden en uzak', r.uzak.toFixed(1), 'm');
    expect(r.enAlt).toBeGreaterThan(-1);
  }
});
