import type * as THREE from 'three/webgpu';
import type { KizakDurum } from '../../contracts/types';

/** Her koşuda bir tanesi görünen küçük olay. Ağları kurulurken sahneye girer; seçilmediği koşuda görünmez ve hiçbir iş yapmaz. */
export interface Surpriz {
  ad: string; grup: THREE.Object3D;
  /** Görünebileceği parkur aralığı, metre */
  s: [number, number];
  /** Gece olması gerekiyorsa 'gece', gündüzse 'gunduz' */
  vakit: 'gece' | 'gunduz' | 'hep';
  /** Koşu başında: aynı tohum aynı olayı üretir */
  baslat(tohum: number): void;
  /** Yalnız seçildiği koşuda, her karede */
  guncelle(d: KizakDurum, dt: number, zaman: number): void;
  sifirla(): void;
}
export type SurprizKur = () => Surpriz | Promise<Surpriz>;
