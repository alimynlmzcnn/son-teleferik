import * as THREE from 'three/webgpu';
/**
 * Ara sahnede canlılık: bakış (baş, boyun ve biraz göğüs hedefe döner) ve konuşma payı. İkisi de yumuşak girer çıkar.
 * Yerel uzayda ileri -z; yan > 0 sola, dik > 0 yukarı.
 */
const kis = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
/** Baş bundan öteye dönmez (rad); hedef arkadaysa bakış bırakılır */
export const YAN_SINIR = 1.15, DIK_SINIR = 0.5;
export interface Canli { /** rad */ yan: number; dik: number; /** 0..1 bakış payı */ pay: number; /** 0..1 konuşma payı */ soz: number }
const v = new THREE.Vector3();
export class Bakis implements Canli {
  yan = 0; dik = 0; pay = 0; soz = 0; private vy = 0; private vd = 0;
  sifirla() { this.yan = this.dik = this.pay = this.soz = this.vy = this.vd = 0; }
  /** hedef: dünya; bas: grubun yerel uzayında başın yeri. Kritik sönümlü: baş hızlanıp yavaşlayarak döner */
  guncelle(hedef: THREE.Vector3 | null, konusuyor: boolean, grup: THREE.Object3D, bas: THREE.Vector3, dt: number) {
    this.soz += ((konusuyor ? 1 : 0) - this.soz) * (1 - Math.exp(-dt * 5)); let y = 0, d = 0, p = 0;
    if (hedef) {
      v.copy(hedef); grup.parent?.worldToLocal(v); v.sub(grup.position).applyQuaternion(Q.copy(grup.quaternion).invert()).sub(bas); y = Math.atan2(-v.x, -v.z); d = Math.atan2(v.y, Math.hypot(v.x, v.z));
      p = 1 - kis((Math.abs(y) - 1.7) / 0.7, 0, 1); y = kis(y, -YAN_SINIR, YAN_SINIR); d = kis(d, -DIK_SINIR, DIK_SINIR);
    }
    this.pay += (p - this.pay) * (1 - Math.exp(-dt * 4)); const W = 7.5, n = Math.max(1, Math.ceil(dt / 0.012)), h = dt / n;
    if (hedef) for (let i = 0; i < n; i++) { this.vy += (W * W * (y - this.yan) - 2 * W * this.vy) * h; this.yan += this.vy * h; this.vd += (W * W * (d - this.dik) - 2 * W * this.vd) * h; this.dik += this.vd * h; }
    return this;
  }
}
const Q = new THREE.Quaternion();
/** Konuşurken el vuruşu: 0..1, düzensiz aralıklı kısa hareketler. faz iki eli ayırır */
export const vurus = (t: number, faz: number) => { const a = Math.sin(t * 2.3 + faz) * 0.6 + Math.sin(t * 3.7 + faz * 2.3) * 0.4; return kis((a + 0.35) / 1.1, 0, 1); };
