import { Oyun } from './oyun/oyun';
import { kurKaydet } from './ui/kur';
const o = new Oyun(document.getElementById('k') as HTMLCanvasElement, document.getElementById('arayuz')!);
o.baslat().catch((e) => { console.error(e); o.cokme(e); });
(window as any).OYUN = o;
kurKaydet();
if (import.meta.env.DEV) import('three/webgpu').then((T) => ((o as any).GT = (T as any).GPUTimer)); // ölçüm araçları için
