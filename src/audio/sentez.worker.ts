import { TARIF } from './sentez';
/** Tampon işçisi: hepsini sırayla üretir, kopyasız gönderir. */
const kapi = self as unknown as { postMessage(m: unknown, t?: Transferable[]): void };
for (const ad of Object.keys(TARIF)) { const k = TARIF[ad](); kapi.postMessage({ ad, k }, k.map((x) => x.buffer as ArrayBuffer)); }
kapi.postMessage({ bitti: true });
