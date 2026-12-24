import type * as THREE from 'three/webgpu';
import type { Secim } from '../contracts/ilerleme';
import type { Kaplama, MalzemeAyar } from './malzeme';
import { boyaKur } from './stil-boya';
import { montKur } from './stil-mont';
import { kizakOlc, montOlc } from './stil-olcu';

export interface StilBagi { deniz: THREE.Object3D; kizak: THREE.Object3D; ayar: MalzemeAyar }
/** Seçimi kızağa ve monta uygulayan işlevi kurar. Malzeme ilk çizimden önce bir kez örülür; seçim yalnız uniform ve doku içeriği değiştirir, uygulama anında derleme olmaz. */
export function karakterStilKur(b: StilBagi): (s: Secim) => void {
  const boya = boyaKur(), mont = montKur(), giydir = (kok: THREE.Object3D, olc: (g: THREE.BufferGeometry) => void, k: Kaplama) => kok.traverse((o) => { const m = o as THREE.Mesh, f = (m.material as THREE.Material | undefined)?.userData?.giydir; if (m.isMesh && f && m.geometry.hasAttribute('_mal')) { olc(m.geometry); f(k); } });
  giydir(b.kizak, kizakOlc, boya.kaplama); giydir(b.deniz, montOlc, mont.kaplama);
  const son = { boya: '', mont: '' };
  return (s) => { if (s.boya !== son.boya) boya.sec((son.boya = s.boya)); if (s.mont !== son.mont) mont.sec((son.mont = s.mont)); };
}
