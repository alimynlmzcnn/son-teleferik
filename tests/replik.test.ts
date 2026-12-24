import { expect, test } from 'vitest';
import type { KizakDurum, Olay } from '../src/contracts/types';
import { ARA, ARA_TEPKI, DENEME, ENCOK, KESKIN, ReplikYoneticisi, SOZLER, VIRAJ_ONCESI, YINELEME, type ReplikKare, type ReplikModu } from '../src/hikaye/replik';
import { SAHNELER, sonSec } from '../src/hikaye/sahneler';
import { bolumAt, yolda } from '../src/track/parkur';
import { baslangic, bitisS } from '../src/sim/kosu';
import { KizakSim, ilkDurum } from '../src/sim/fizik';
import { Kabin } from '../src/sim/kabin';
import { Surucu } from '../src/sim/surucu';
import { DunyaSorgu } from '../src/world/yerlesim';
import { M } from '../src/ui/dil';

const R = M.replik;
const olay = (tur: Olay['tur'], deger = 0, ad?: Olay['ad']): Olay => ({ tur, deger, ad, t: 0, x: 0, y: 0, z: 0 });
const kare = (t: number, s: number, o: Partial<ReplikKare> & { kaza?: KizakDurum['kaza']; hiz?: number } = {}): ReplikKare =>
  ({ ...o, bolumSaati: t, d: { s, hiz: o.hiz ?? 4, kaza: o.kaza ?? null, basladi: true, bitti: false }, olaylar: o.olaylar ?? [] });
/** Yavaş (4 m/s) sürüşte hiçbir viraj keskin değildir; yalnız tetikleyiciler sınanır. */
const metin = (y: ReplikYoneticisi, k: ReplikKare, fark = 0, mod: ReplikModu = 'tam') => y.guncelle(k, fark, mod)?.metin ?? null;

test('zirvede geçişler', () => {
  const y = new ReplikYoneticisi();
  expect(metin(y, kare(1, 20), 1)).toBeNull(); // ilk taraf geçiş değildir
  expect(metin(y, kare(2, 25), 0.1)).toBeNull(); // ölü bant
  expect(metin(y, kare(3, 30), -0.5)).toBe(R.kabinOnde);
  expect(metin(y, kare(12, 60), 0.5)).toBe(R.denizOnde);
  expect(metin(y, kare(25, 90), -0.5)).toBeNull(); // aynı replik koşuda bir kez
});
test('olay tetikleyicileri', () => {
  let y = new ReplikYoneticisi();
  expect(metin(y, kare(1, 20, { olaylar: [olay('kaymaBit', 0.5)] }))).toBeNull();
  expect(metin(y, kare(2, 20, { olaylar: [olay('kaymaBit', 1.4)] }))).toBe(R.uzunKayma);
  y = new ReplikYoneticisi();
  expect(metin(y, kare(1, 1105))).toBe(R.ormanGiris);
  expect(metin(y, kare(10, 1150, { olaylar: [olay('yakinGecis', 0.8, 'kaya')] }))).toBeNull();
  expect(metin(y, kare(11, 1155, { olaylar: [olay('yakinGecis', 0.8, 'goknar')] }))).toBe(R.agacYakin);
  expect(metin(y, kare(20, 1200))).toBeNull();
  expect(metin(y, kare(21.5, 1205))).toBe(R.ormanKazasiz);
  y = new ReplikYoneticisi();
  expect(metin(y, kare(1, 2105))).toBe(R.koyGiris);
  expect(metin(y, kare(10, 2150, { hayvanYakin: true }))).toBe(R.hayvanYakin);
});
test('ormanda kaza 20 saniyelik sayacı sıfırlar', () => {
  const y = new ReplikYoneticisi(); metin(y, kare(0, 1105));
  metin(y, kare(15, 1200, { kaza: 'carpma' }));
  expect(metin(y, kare(30, 1200))).toBeNull();
  expect(metin(y, kare(36, 1210))).toBe(R.ormanKazasiz);
});
test('şehir ve son düzlük', () => {
  for (const [f, m] of [[1, R.sehirOnde], [-1, R.sehirGeride]] as const) {
    const y = new ReplikYoneticisi();
    expect(metin(y, kare(1, 3005), f)).toBe(R.sehirGiris);
    expect(metin(y, kare(10, 3100), f)).toBe(m);
    expect(metin(y, kare(25, 3640), f)).toBeNull();
    expect(metin(y, kare(30, 3660), f)).toBe(R.hadi);
  }
  const y = new ReplikYoneticisi(); metin(y, kare(1, 3005), 5);
  expect(metin(y, kare(30, 3660), 2.5)).not.toBe(R.hadi);
});
test('kaza replikleri art arda aynı gelmez, hepsi çıkar', () => {
  const y = new ReplikYoneticisi(7), g = new Set<string>(); let once = '';
  for (let i = 0; i < 200; i++) {
    y.sifirla(); metin(y, kare(1, 20));
    const m = metin(y, kare(2, 20, { kaza: 'carpma' }))!; expect(SOZLER.kaza.map((x) => x.metin)).toContain(m); expect(m).not.toBe(once); once = m; g.add(m);
  }
  expect(g.size).toBe(SOZLER.kaza.length);
});
test('saat geri sarınca yeni koşu başlar', () => {
  const y = new ReplikYoneticisi(); expect(metin(y, kare(50, 1105))).toBe(R.ormanGiris); expect(SOZLER.ormanGiris.map((x) => x.metin)).toContain(metin(y, kare(0.5, 1105)));
});
test('gerçek koşularda sınırlar korunur ve replikler çıkar', () => {
  const dunya = new DunyaSorgu(), ozet: string[] = [];
  for (const mod of ['zirve', 'orman', 'koy', 'sehir', 'tam'] as const) for (const sev of ['acemi', 'orta', 'usta'] as const) {
    const y = new ReplikYoneticisi(3), kabin = new Kabin(mod), s0 = baslangic(mod), s1 = bitisS(mod);
    let sim = new KizakSim(ilkDurum(s0), dunya, s1), sur = new Surucu(sev, 5, dunya.tKoy0), bas = 0, son = -99, kn = s0, n = 0, kaza = 0; const say: Record<string, number> = {};
    while (sim.d.t < 600 && !sim.d.bitti && kaza < 30) {
      sim.adim(sur.girdi(sim.d)); const d = sim.d;
      const r = y.guncelle({ bolumSaati: d.t, d, olaylar: sim.olaylar.slice(bas) }, kabin.fark(d.s, d.t), mod); bas = sim.olaylar.length;
      if (r) {
        n++; expect(d.t - son).toBeGreaterThanOrEqual(ARA - 1e-6); son = d.t; const b = bolumAt(d.s).id; say[b] = (say[b] ?? 0) + 1; expect(say[b]).toBeLessThanOrEqual(ENCOK);
        expect(r.ms).toBeLessThanOrEqual(2500);
        if (!d.kaza) for (let q = 0; q < (r.ms / 1000 + VIRAJ_ONCESI) * d.hiz - 2; q++) expect(d.hiz ** 2 * Math.abs(yolda(d.s + q).egrilik)).toBeLessThanOrEqual(KESKIN * 1.12);
      }
      if (d.s > kn + 130) kn = Math.floor((d.s - s0) / 130) * 130 + s0;
      if (d.kaza) { kaza++; sim = new KizakSim(ilkDurum(kn, 7, d.t + 3), dunya, s1); bas = 0; sur = new Surucu(sev, 5 + kaza * 7, dunya.tKoy0); }
    }
    ozet.push(`${mod}/${sev}: ${n} replik, ${kaza} kaza`);
    if (mod === 'tam') expect(n).toBeGreaterThanOrEqual(5);
  }
  process.stdout.write(ozet.join('\n') + '\n');
});
test('yeni satırlar kısa ve birbirinden farklı', () => {
  const hepsi = [...Object.values(SOZLER), ...Object.values(DENEME)].flat().map((x) => x.metin), eski = new Set(Object.values(R).flat());
  expect(new Set(hepsi).size).toBe(hepsi.length);
  const yeni = hepsi.filter((m) => !eski.has(m));
  expect(yeni.length).toBeGreaterThanOrEqual(90);
  for (const m of yeni) { expect(m.length, m).toBeLessThanOrEqual(30); expect(m).not.toMatch(/[\u2013\u2014|]/); }
  for (const l of Object.values(SOZLER)) expect(l.length).toBeGreaterThanOrEqual(YINELEME);
});
test('art arda beş koşuda aynı satır çıkmaz', () => {
  const y = new ReplikYoneticisi(2), kosular: string[][] = [];
  for (let i = 0; i < 40; i++) {
    y.sifirla(); const l: (string | null)[] = [];
    l.push(metin(y, kare(1, 1105, { tekrar: 1 }), 0, 'orman'), metin(y, kare(14, 1150, { olaylar: [olay('numara', 1)] }), 0, 'orman'), metin(y, kare(33, 1170, { kaza: 'carpma' }), 0, 'orman'));
    kosular.push(l.filter((m): m is string => !!m));
    expect(kosular[i].length, JSON.stringify([i, l])).toBe(3);
    const son = kosular.slice(-YINELEME).flat(); expect(new Set(son).size).toBe(son.length);
  }
});
test('turbo, jeton, kardan adam, tur', () => {
  for (const [ad, l] of [['turbo', [olay('turbo', 2)]], ['jeton', Array.from({ length: 7 }, () => olay('jeton', 1))], ['kardanadam', [olay('kardanadam')]], ['numara', [olay('numara', 1)]]] as const) {
    const y = new ReplikYoneticisi(); expect(metin(y, kare(1, 20, { olaylar: l }))).toBe(SOZLER[ad][0].metin);
    expect(metin(y, kare(1 + ARA_TEPKI, 40, { olaylar: l }))).toBeNull(); // koşuda bir kez
  }
  expect(metin(new ReplikYoneticisi(), kare(1, 20, { olaylar: [olay('turbo', 1)] }))).toBeNull();
});
test('zincir, kopan zincir, hayalet, deneme, günün inişi', () => {
  let y = new ReplikYoneticisi();
  expect(metin(y, kare(1, 20, { kombo: { halka: 6 } }))).toBe(SOZLER.zincir[0].metin);
  expect(metin(y, kare(10, 40, { kaza: 'carpma', kombo: { halka: 0 } }))).toBe(SOZLER.zincirDustu[0].metin);
  y = new ReplikYoneticisi();
  expect(metin(y, kare(1, 20, { hayalet: -1 }))).toBeNull();
  expect(metin(y, kare(2, 30, { hayalet: 0.6 }))).toBe(SOZLER.hayaletGecti[0].metin);
  y = new ReplikYoneticisi(); metin(y, kare(1, 20, { hayalet: -2 }));
  expect(metin(y, kare(25, 90, { hayalet: -2 }))).toBe(SOZLER.hayaletKaldi[0].metin);
  expect(metin(new ReplikYoneticisi(), kare(1, 20, { tekrar: 2 }))).toBe(DENEME[3][0].metin);
  expect(metin(new ReplikYoneticisi(), kare(1, 20, { tekrar: 21 }))).toBe(SOZLER.tekrar[0].metin);
  expect(metin(new ReplikYoneticisi(), kare(1, 20, { gok: 'tipi' }))).toBe(SOZLER.gok_tipi[0].metin);
  expect(metin(new ReplikYoneticisi(), kare(1, 20, { gok: 'sis', gunluk: true }))).toBe(SOZLER.gok_sis[0].metin);
  expect(metin(new ReplikYoneticisi(), kare(1, 20, { gok: 'klasik' }))).toBeNull();
  expect(metin(new ReplikYoneticisi(), kare(1, 20, { gunluk: true }))).toBe(SOZLER.gok[0].metin);
});
test('sahneler süre sınırına uyar, boşluk yok', () => {
  for (const s of Object.values(SAHNELER)) { let t = 0; for (const a of s.adimlar) { expect(a.t).toBeCloseTo(t); t = a.t + a.sure; } expect(s.sure).toBeCloseTo(t); expect(s.sure).toBeLessThanOrEqual(15); }
  expect(SAHNELER.acilis.sure).toBe(12);
  expect(new Set(SAHNELER.acilis.adimlar.map((a) => a.kamera)).size).toBe(3);
  expect([sonSec(1, false), sonSec(1, true), sonSec(-1, false), sonSec(-3.5, false)]).toEqual(['kazandi', 'gizli', 'kilPayi', 'acikFark']);
});
