import type { SesSistemi } from '../contracts/sahne';
import { Motor } from './motor';
import { odulCal, puanCal } from './oduller';
import type { Banka } from './muzik';
import { SR, TARIF, type Ham } from './sentez';

/** Ham örnekleri işçide üretir; işçi açılamazsa aralıklı olarak burada. Ses bağlamı gerektirmez. */
export function hamUret(): Promise<Map<string, Ham>> {
  const m = new Map<string, Ham>();
  const burada = async () => { for (const ad of Object.keys(TARIF)) if (!m.has(ad)) { m.set(ad, TARIF[ad]()); await new Promise((r) => setTimeout(r, 0)); } return m; };
  return new Promise((coz) => {
    try {
      const w = new Worker(new URL('./sentez.worker.ts', import.meta.url), { type: 'module' });
      w.onmessage = (e: MessageEvent) => { if (e.data.bitti) { w.terminate(); coz(m); } else m.set(e.data.ad, e.data.k); };
      w.onerror = (e) => { e.preventDefault(); w.terminate(); void burada().then(coz); };
    } catch { void burada().then(coz); }
  });
}
export function bankaKur(ctx: BaseAudioContext, ham: Map<string, Ham>): Banka {
  const b: Banka = new Map(); for (const [ad, k] of ham) { const t = ctx.createBuffer(k.length, k[0].length, SR); k.forEach((x, i) => t.copyToChannel(x as Float32Array<ArrayBuffer>, i)); b.set(ad, t); } return b;
}

/** Sentez hemen arka planda başlar; AudioContext ilk baslat() çağrısına kadar oluşturulmaz. */
export function sesKur(): SesSistemi {
  const ham = hamUret(); let motor: Motor | null = null, ctx: AudioContext | null = null, acilis: Promise<void> | null = null, sus = false, sahne: boolean | null = null;
  let ayarlar = { genel: 1, muzik: 1, efekt: 1 };
  // Hiçbir şey duyulmuyorken (duraklatma, ana ses 0) bağlam uyur: bütün çizge yoksa sessizce işlenmeye devam eder
  let uyku = 0; const sessiz = () => sus || !ayarlar.genel;
  const gorunur = () => {
    if (!ctx) return; clearTimeout(uyku);
    if (document.hidden) void ctx.suspend(); else if (!sessiz()) void ctx.resume(); else uyku = window.setTimeout(() => void ctx!.suspend(), 400); // önce kısılma bitsin
  };
  return {
    baslat() {
      if (acilis) { if (ctx && ctx.state !== 'running' && !document.hidden && !sessiz()) return ctx.resume(); return acilis; }
      ctx = new AudioContext({ sampleRate: SR, latencyHint: 'interactive' }); const c = ctx, uyan = c.resume(); // hareket izni eşzamanlı kullanılır
      acilis = (async () => {
        const h = await ham; const m = new Motor(c, bankaKur(c, h)); h.clear(); m.hazirla(); m.ayar(ayarlar); m.sustur(sus); m.ac(); if (sahne !== null) m.sonSahne(sahne); motor = m;
        document.addEventListener('visibilitychange', gorunur); setInterval(() => { if (c.state === 'running') m.nabiz(); }, 100); await uyan; gorunur();
      })();
      return acilis;
    },
    guncelle(k, fark) { if (motor && ctx!.state === 'running') motor.guncelle(k, fark); },
    arayuz(ad) { if (!sessiz()) motor?.arayuz(ad); }, // uyurken istenen ses birikip uyanınca hep birden çalmasın
    kaza(acik) { motor?.kaza(acik); },
    sonSahne(gizli) { sahne = motor ? null : gizli; motor?.sonSahne(gizli); },
    ayar(a) { ayarlar = { ...a }; motor?.ayar(ayarlar); if (!sus) motor?.sustur(false); gorunur(); },
    sustur(s) { sus = s; motor?.sustur(s); gorunur(); },
    puan(o) { if (motor && !sessiz()) puanCal(motor, o); },
    odul(ad, v) { if (motor && !sessiz()) odulCal(motor, ad, v); },
  };
}
