import type * as THREE from 'three/webgpu';

/** Işığın kamerasının eni (m); ana kamerada 0 */
const isikEni = (k: THREE.Camera) => { const q = k as THREE.OrthographicCamera; return q.isOrthographicCamera ? q.right - q.left : 0; };

/**
 * Ağ, `cizilsin(en)` yanlış dediğinde o geçişte çizilmez (çizim aralığı sona itilir). en: ışık kamerasının eni, ana kamerada 0.
 * three gölgeyi ana geçişin ortasında, gölge alan ilk nesnenin onBeforeRender'ından sonra çizer. İç geçiş aralığı
 * değiştirilmiş bırakırsa o nesne ana görüntüden düşer; bu yüzden her geçiş önceki değeri geri koyar.
 */
export function gecisSuz(m: THREE.Mesh, cizilsin: (en: number) => boolean) {
  const once = m.onBeforeRender, sonra = m.onAfterRender, yigin: number[] = [];
  m.onBeforeRender = function (...a) { once.apply(this, a); const d = m.geometry.drawRange; yigin.push(d.start); d.start = cizilsin(isikEni(a[2])) ? 0 : 1e9; };
  m.onAfterRender = function (...a) { m.geometry.drawRange.start = yigin.pop() ?? 0; sonra.apply(this, a); };
}
