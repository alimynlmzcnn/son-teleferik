import type * as THREE from 'three/webgpu';
import { gecisSuz } from '../render/gecis';

/** Efekt nesneleri küçüktür: bundan geniş gölge kamerasında (m, uzak kaskad) gölgeleri seçilmez, çizilmez */
const KASKAD_EN = 110;

export function yakinGolge(kok: THREE.Object3D) {
  kok.traverse((o) => {
    const m = o as THREE.Mesh; if (!m.isMesh || !m.castShadow) return;
    gecisSuz(m, (en) => en <= KASKAD_EN);
  });
}
