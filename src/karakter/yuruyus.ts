/**
 * Adım, saate değil alınan yola bağlıdır: ayak yere basınca yerinde kalır, kaymaz. Hız sıfıra inerken adımlar kısalıp duruşa karışır.
 * Ölçüler 1,76 m boy içindir. Yerel uzayda ileri -z.
 */
const kis = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v), ara = (a: number, b: number, t: number) => a + (b - a) * t;
const yum = (a: number, b: number, x: number) => { const t = kis((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

/** İki adımlık çevrimde alınan yol (m): hız arttıkça adım uzar */
export const cevrim = (v: number) => (v < 1.4 ? 0.62 + 0.56 * v : v < 3.4 ? 1.404 + 0.5 * (v - 1.4) : 2.404 + 0.35 * (v - 3.4));
/** Yürüyüşten koşuya geçiş payı */
export const kosu = (v: number) => yum(2.1, 3.3, v);
/** Ayağın yerde kaldığı pay; koşuda yarının altı, iki ayak da havada kalır */
export const basma = (v: number) => ara(0.62, 0.36, kosu(v));

export interface Ayak { /** gövdeye göre ileri (+) geri (-) yer (m) */ ileri: number; /** bileğin yükselmesi (m) */ yuk: number; /** burun yukarı (+) */ egim: number; parmak: number }
/** p: 0..1 çevrim içindeki yer, 0 topuğun değdiği an */
export function ayakYolu(p: number, v: number, o: Ayak): Ayak {
  p -= Math.floor(p); const r = kosu(v), b = basma(v), A = (cevrim(v) * b) / 2, k = yum(0.05, 0.8, v), it = (0.72 + 0.18 * r) * k, vur = 0.32 * (1 - 0.75 * r) * k;
  if (p < b) { // yerde: gövde hızıyla birebir geriye akar
    const q = p / b, e = yum(0.62, 1, q) * it; o.ileri = A * (1 - 2 * q) + 0.14 * (1 - Math.cos(e)); o.egim = vur * (1 - yum(0, 0.2, q)) - e; o.yuk = 0.15 * Math.sin(e); o.parmak = 0.62 * e; return o;
  }
  const q = (p - b) / (1 - b), m = (2 * A * (1 - b)) / b, q2 = q * q, q3 = q2 * q; // havada: iki uçta da yerdeki hızla birleşir
  o.ileri = -((2 * q3 - 3 * q2 + 1) * A + (q3 - 2 * q2 + q) * m + (-2 * q3 + 3 * q2) * -A + (q3 - q2) * m) + 0.14 * (1 - Math.cos(it)) * (1 - yum(0, 0.4, q));
  o.egim = ara(ara(-it, 0.08 * k, yum(0, 0.6, q)), vur, yum(0.6, 1, q)); o.yuk = 0.15 * Math.sin(it) * (1 - yum(0, 0.45, q)) + ara(0.055, 0.2, r) * k * Math.sin(Math.PI * Math.pow(q, 0.8)); o.parmak = 0.62 * it * (1 - yum(0, 0.3, q)); return o;
}

/** Yer değiştirmeden hız, adım evresi ve yön çıkarır. Sahne kesmesindeki sıçrama adım sayılmaz. */
export class Yuruyus {
  hiz = 0; faz = 0.12; ivme = 0; /** gidiş yönü, yerel uzayda birim */ dx = 0; dz = -1; private x = 0; private z = 0; private ilk = true;
  sifirla() { this.ilk = true; this.hiz = this.ivme = 0; }
  /** x, z: ana uzayda yer; donus: gövdenin y dönüşü; boy: ölçek S */
  olc(x: number, z: number, donus: number, dt: number, boy: number) {
    const a = x - this.x, b = z - this.z, l = Math.hypot(a, b); this.x = x; this.z = z;
    if (this.ilk || dt <= 0 || l > 0.9) { if (this.ilk || l > 0.9) this.hiz = this.ivme = 0; this.ilk = false; return this; }
    const v = l / dt / boy, once = this.hiz; this.hiz += (v - once) * (1 - Math.exp(-dt * 16)); if (this.hiz < 0.01) this.hiz = 0; this.ivme += ((this.hiz - once) / dt - this.ivme) * (1 - Math.exp(-dt * 7));
    this.faz = (this.faz + l / boy / cevrim(Math.max(v, this.hiz))) % 1;
    if (l > 1e-4) { const c = Math.cos(donus), s = Math.sin(donus), u = (a * c - b * s) / l, w = (a * s + b * c) / l, q = 1 - Math.exp(-dt * 12); this.dx += (u - this.dx) * q; this.dz += (w - this.dz) * q; }
    return this;
  }
}
/** 0..1: hızlanıp sabit yürüyen, sonunda yavaşlayan yol payı. pay: hızlanma ve yavaşlama süresinin payı */
export const yolPayi = (u: number, bas = 0.22, son = 0.3) => { u = kis(u, 0, 1); const V = 1 / (1 - bas / 2 - son / 2); return u < bas ? (V * u * u) / (2 * bas) : u <= 1 - son ? V * (u - bas / 2) : 1 - (V * (1 - u) * (1 - u)) / (2 * son); };
export { yum as yumusak };
