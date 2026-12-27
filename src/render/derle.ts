import type * as THREE from 'three/webgpu';

/**
 * Yükleme sırasında gölgelendirici boru hatlarını topluca derletir. Önbellek boşken (oyunu ilk kez açan herkes) sürücü
 * yaklaşık 150 boru hattını sırayla derler ve ana iş parçacığı 30 sn kilitlenirdi; eşzamansız istekler paralel derlenir.
 * Açıkken three, hazır olmayan nesneyi o karede çizmez: tek seferlik pişirmeler (ağaç kartı, gök yansıması) bu aralıkta yapılmamalı ya da sonra yinelenmeli.
 */
export class TopluDerleme {
  private bekleyen: Promise<unknown>[] = []; private eski: unknown = null; private be: any;
  constructor(r: THREE.WebGPURenderer) { this.be = r.backend; }
  basla() {
    if (this.eski || typeof this.be.createRenderPipeline !== 'function') return; const f = (this.eski = this.be.createRenderPipeline) as (o: unknown, p: unknown) => void;
    this.be.createRenderPipeline = (o: unknown, p: unknown) => f.call(this.be, o, p ?? this.bekleyen);
  }
  /** O ana kadar istenenler bitince çözülür; ilerleme 0-1 */
  async bekle(ilerle?: (p: number) => void) {
    let n = 0, top = 0;
    while (this.bekleyen.length) { const l = this.bekleyen.splice(0); top += l.length; await Promise.all(l.map((p) => p.then(() => ilerle?.(++n / top)))); }
  }
  bitir() { if (this.eski) { delete this.be.createRenderPipeline; if (this.be.createRenderPipeline !== this.eski) this.be.createRenderPipeline = this.eski; this.eski = null; } }
}
