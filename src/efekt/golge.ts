import type * as THREE from 'three/webgpu';

/** Efekt nesneleri küçüktür: bundan geniş gölge kamerasında (m, uzak kaskad) gölgeleri seçilmez, çizilmez */
const KASKAD_EN = 110;

export function yakinGolge(kok: THREE.Object3D) {
  kok.traverse((o) => {
    const m = o as THREE.Mesh; if (!m.isMesh || !m.castShadow) return;
    const g = m.geometry, onceki = m.onBeforeRender;
    // Çizim aralığı sona itilince three o geçişte çizim göndermez
    m.onBeforeRender = function (...a) { onceki.apply(this, a); const k = a[2] as THREE.OrthographicCamera; g.drawRange.start = k.isOrthographicCamera && k.right - k.left > KASKAD_EN ? 1e9 : 0; };
  });
}
