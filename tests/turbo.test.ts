import { expect, test } from 'vitest';
import type { Engel, Girdi, KizakDurum, Olay } from '../src/contracts/types';
import { kis, rng } from '../src/core/rng';
import { AYAR, BOS_DUNYA, DT, ilkDurum, KizakSim, TURBO, type Dunya } from '../src/sim/fizik';
import { Surucu, type Seviye, type SurucuAyari } from '../src/sim/surucu';
import { yukseklik } from '../src/track/arazi';
import { BOLUMLER, yandan, yolda } from '../src/track/parkur';
import { DunyaSorgu } from '../src/world/yerlesim';

const q = new DunyaSorgu(0), DUZ: Girdi = { yon: 0, kapan: false, kay: false, fren: false }, T2 = 2 * Math.PI;
const aci = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
/** Yolun ortasını izleyen yön girdisi; kayarken kızağın kendi dönüşünü de hesaba katar */
function izle(d: KizakDurum, kay = false, u = 0): number {
  const L = 4 + d.hiz * 0.7, h = yandan(d.s + L, u), a = aci(Math.atan2(h.x - d.x, -(h.z - d.z)) - d.hareketYonu), istek = (2 * Math.sin(a) * d.hiz * d.hiz) / L;
  return kis(kay ? (istek / AYAR.tutusKayma - 0.45 * d.kaymaYonu) / 0.75 : istek / AYAR.tutus, -1, 1);
}
/** Bölüm koşusu. itkisiz: turbo hiç itmez, davranış aynı kalır */
function kos(id: (typeof BOLUMLER)[number]['id'], sev: Seviye, tohum = 3, ek: Partial<SurucuAyari> = {}, itkisiz = false) {
  const b = BOLUMLER.find((x) => x.id === id)!, sim = new KizakSim(ilkDurum(b.s0), q, b.s1), su = new Surucu(sev, tohum, 0, ek), turbo = [0, 0, 0]; let enHiz = 0, n = 0;
  while (!sim.d.bitti && !sim.d.kaza && sim.d.t < 200) {
    sim.adim(su.girdi(sim.d)); enHiz = Math.max(enHiz, sim.d.hiz); if (itkisiz) sim.d.turbo = sim.d.turboGuc = 0;
    for (; n < sim.olaylar.length; n++) if (sim.olaylar[n].tur === 'turbo') turbo[sim.olaylar[n].deger - 1]++;
  }
  return { t: sim.d.t, bitti: sim.d.bitti, turbo, enHiz, olaylar: sim.olaylar, d: sim.d };
}
const TURBOSUZ: Partial<SurucuAyari> = { turbo: 0, bak: 25, ileri: 0.88, plan: 1.2, kayma: 1.04 };

// --- Doluş ---
test('sert virajda kademeler 0,6, 1,3 ve 2,2 sn dolaylarında dolar', () => {
  for (const [s0, v] of [[1310, 17], [1500, 16], [284, 19]]) {
    const sim = new KizakSim(ilkDurum(s0, v, 1)), yon = Math.sign(yolda(s0 + 20).egrilik), t: number[] = [];
    for (let i = 0; i < 400 && t.length < 3; i++) { sim.olaylar.length = 0; sim.adim({ ...DUZ, kay: true, yon: sim.d.kaymaYonu ? izle(sim.d, true, yon) : yon }); for (const o of sim.olaylar) if (o.tur === 'sarj') { expect(o.deger).toBe(t.length + 1); t.push(sim.d.kaymaSuresi); } }
    [0.6, 1.3, 2.2].forEach((h, i) => { expect(t[i], `s=${s0} kademe ${i + 1}`).toBeGreaterThan(h - 0.02); expect(t[i], `s=${s0} kademe ${i + 1}`).toBeLessThan(h + 0.35); });
  }
});
test('düz yolda ve virajın tersine kayma doldurmaz', () => {
  const kay = (s: number, y: (d: KizakDurum) => number, sn: number) => { const sim = new KizakSim(ilkDurum(s, 16, 1)); for (let i = 0; i < sn / DT && !sim.d.kaza; i++) sim.adim({ ...DUZ, kay: true, yon: y(sim.d) }); return sim.d; };
  expect(kay(165, (d) => (d.kaymaYonu ? izle(d, true) : 1), 2.2).sarj).toBeLessThan(0.5);
  expect(kay(1312, () => -1, 0.6).sarj).toBeLessThan(0.2); // sağ virajda sola
});

// --- Bırakış ---
/** Düz yolda verilen kademeyle bırakır; [0,4 sn sonraki hız, 3 sn sonraki yol] */
const birak = (kademe: number) => { const sim = new KizakSim(ilkDurum(3330, 14, 1)); sim.d.sarj = kademe; let v = 0; for (let i = 0; i < 360; i++) { sim.adim({ ...DUZ, yon: izle(sim.d) }); if (i === 48) v = sim.d.hiz; } return [v, sim.d.s, sim.d.hiz]; };
test('bırakış fırlatır ve net kazandırır; üst kademe daha çok', () => {
  const r = [0.9, 1, 2, 3].map(birak);
  for (let i = 1; i < 4; i++) { expect(r[i][0]).toBeGreaterThan(r[i - 1][0] + (i === 1 ? 2 : 0.8)); expect(r[i][1]).toBeGreaterThan(r[i - 1][1] + 1.5); expect(r[i][2]).toBeGreaterThan(r[i - 1][2]); }
});
test('zayıf turbo güçlüyü kesmez, süresini uzatır', () => {
  const sim = new KizakSim(ilkDurum(3330, 14, 1)); sim.d.sarj = 3; for (let i = 0; i < 80; i++) sim.adim(DUZ);
  const once = sim.d.turbo; sim.d.sarj = 1; sim.adim(DUZ);
  expect(sim.d.turboGuc).toBe(3); expect(sim.d.turbo).toBeGreaterThan(once); expect(sim.d.turbo).toBeLessThanOrEqual(TURBO.sure[3]);
});
test('hız turboyla bile 27 m/s üstüne çıkmaz', () => {
  let en = 0; for (const [s, v] of [[596, 26.5], [1030, 27], [160, 24]]) { const sim = new KizakSim(ilkDurum(s, v, 1)); for (let i = 0; i < 600 && !sim.d.kaza; i++) { if (i % 60 === 0) sim.d.sarj = 3; sim.adim({ ...DUZ, kapan: true, yon: izle(sim.d) }); en = Math.max(en, sim.d.hiz); } }
  expect(en).toBeLessThanOrEqual(TURBO.tepe); expect(en).toBeGreaterThan(25); expect(TURBO.tepe).toBe(27);
});
/** Usta virajı alır; ilk bırakışını gec saniye geciktirir. Çıkıştan ~55 m sonraki an ve bırakılan ilk kademe */
function gecBirak(s0: number, s1: number, v: number, gec: number) {
  const sim = new KizakSim(ilkDurum(s0, v, 1), q), su = new Surucu('usta', 1); let tuttu = false, kalan: number | null = null;
  while (sim.d.s < s1 && !sim.d.kaza && sim.d.t < 30) {
    const g = { ...su.girdi(sim.d) }; if (g.kay) tuttu = true; else if (tuttu) kalan ??= gec;
    if (kalan !== null && kalan > 0) { kalan -= DT; g.kay = true; g.kapan = false; g.yon = izle(sim.d, true); }
    sim.adim(g);
  }
  return { t: sim.d.kaza ? Infinity : sim.d.t, kademe: sim.olaylar.find((o) => o.tur === 'turbo')?.deger ?? 0 };
}
test('viraj bittikten sonra tutmak zaman kaybettirir', () => {
  for (const [a, b, v] of [[1490, 1640, 16], [1860, 1965, 16], [2210, 2310, 14], [2300, 2410, 14], [3275, 3400, 12]]) {
    const r = [0, 0.5, 1, 1.5].map((g) => gecBirak(a, b, v, g));
    for (let i = 1; i < 4; i++) { expect(r[i].kademe).toBe(r[0].kademe); expect(r[i].t, `s=${a}`).toBeGreaterThan(r[i - 1].t + 0.1); }
  }
});
test('duvara sürtmek turboyu ve şarjı söndürür', () => {
  const S = 3330, a = yandan(S + 4, 2.2), b = yandan(S + 60, 2.2), y = yukseklik(a.x, a.z), duvar: Engel = { sekil: 'cizgi', ax: a.x, az: a.z, bx: b.x, bz: b.z, r: 0.16, alt: y - 12, ust: y + 3, tur: 'cit' }, dunya: Dunya = { engeller: () => [duvar], hareketli: () => [] };
  const kosu = (w: Dunya) => { const sim = new KizakSim(ilkDurum(S, 14, 1), w); sim.d.hareketYonu += 0.18; sim.d.sarj = 3; for (let i = 0; i < 150; i++) sim.adim(DUZ); return sim; };
  const acik = kosu(BOS_DUNYA), dar = kosu(dunya);
  expect(dar.d.kaza).toBeNull(); expect(dar.olaylar.map((o) => o.tur)).toEqual(expect.arrayContaining(['turbo', 'surtunme', 'turboBit']));
  expect(dar.d.turbo).toBe(0); expect(acik.d.turbo).toBeGreaterThan(0); expect(dar.d.hiz).toBeLessThan(acik.d.hiz - 2);
});

// --- Sallanma: düz yolda doldurmaya çalışmak hiçbir biçimde kapanıp gitmekten hızlı değil ---
type Sofor = (d: KizakDurum, t: number) => Girdi;
/** Düzlüğün %65'inde verilen sürücü, kalanında kapanma: artakalan turbo hızı da sayılır */
function duzluk(a: number, b: number, v: number, f: Sofor) {
  const sim = new KizakSim(ilkDurum(a, v, 1)), ara = a + (b - a) * 0.65; let turbo = 0, n = 0;
  while (sim.d.s < b && !sim.d.kaza && sim.d.t < 60) { sim.adim(sim.d.s < ara ? f(sim.d, sim.d.t - 1) : { ...DUZ, kapan: true, yon: izle(sim.d) }); for (; n < sim.olaylar.length; n++) if (sim.olaylar[n].tur === 'turbo') turbo++; }
  return { t: sim.d.kaza ? Infinity : sim.d.t - 1, turbo };
}
/** Bir yana kayar; başı phi'yi geçince ya da kademe dolunca bırakıp öbür yana kayar */
const yilan = (phi: number, kademe: number, bosluk: number, kapan: boolean): Sofor => { let y = 1, dur = 0; return (d) => {
  if (dur > 0) { dur -= DT; return { ...DUZ, kapan, yon: y }; }
  if (aci(d.hareketYonu - yolda(d.s).yon) * y > phi || d.sarj >= kademe) { y = -y; dur = bosluk; return { ...DUZ, kapan, yon: y }; }
  return { ...DUZ, kay: true, yon: y };
}; };
/** Tek kaymayı bırakmadan, yönü değiştirerek düz tutar; kademe dolunca bırakır */
const surunen = (kademe: number, tik: number): Sofor => (d, t) => (d.sarj >= kademe ? { ...DUZ, yon: izle(d) } : { ...DUZ, kay: true, yon: !d.kaymaYonu ? 1 : tik ? (izle(d, true) > (Math.floor(t / tik) % 2 ? 0.3 : -0.3) ? 1 : -1) : izle(d, true) });
test('düz yolda sallanarak doldurmak kapanıp düz gitmekten yavaş', () => {
  let denenen = 0, enIyi = Infinity, turbo = 0;
  for (const [a, b, v] of [[1702, 1782, 17], [1550, 1640, 16], [2455, 2545, 13], [3325, 3535, 12], [3325, 3535, 20]]) {
    const duz = duzluk(a, b, v, (d) => ({ ...DUZ, kapan: true, yon: izle(d) })).t, S: Sofor[] = [];
    for (const phi of [0.05, 0.1, 0.18, 0.28, 0.4, 0.6]) for (const k of [1, 2]) for (const g of [0.03, 0.15, 0.4]) for (const kp of [false, true]) S.push(yilan(phi, k, g, kp));
    for (const k of [0.2, 1, 2]) for (const tik of [0, 0.08, 0.2, 0.4]) S.push(surunen(k, tik));
    for (const f of S) { const r = duzluk(a, b, v, f); denenen++; turbo += r.turbo; enIyi = Math.min(enIyi, r.t / duz); expect(r.t).toBeGreaterThan(duz); }
  }
  console.log(`sallanma: ${denenen} desen, en iyisi düz gidişin ${enIyi.toFixed(4)} katı, ${turbo} turbo`);
});

// --- Havada tur ---
/** Düz yolda zıplar. bas(t): havadaki t anında kay+yön basılı mı (0 değil, yönü) */
function zipla(vy: number, bas: (t: number) => number, once: Partial<KizakDurum> = {}, yer?: (d: KizakDurum) => Girdi) {
  const sim = new KizakSim({ ...ilkDurum(1705, 16, 1), ...once }); sim.adim(DUZ); Object.assign(sim.d, { havada: true, vy, y: sim.d.y + 0.08, havaSuresi: 0 });
  let son = 0, sicrama = 0, burun = sim.d.burun, hava = 0;
  while (sim.d.havada && !sim.d.kaza) { son = sim.d.donus; hava = sim.d.havaSuresi; const y = bas(hava); sim.adim({ ...DUZ, kay: y !== 0, yon: y }); const c = sim.d.burun + sim.d.donus; sicrama = Math.max(sicrama, Math.abs(aci(c - burun))); burun = c; }
  const inis = sim.d.hiz; if (yer) for (let i = 0; i < 60; i++) sim.adim(yer(sim.d));
  return { sim, son, sicrama, hava, inis, numara: sim.olaylar.filter((o) => o.tur === 'numara').map((o) => o.deger), turbo: sim.olaylar.filter((o) => o.tur === 'turbo').map((o) => o.deger), kaza: sim.d.kaza };
}
test('tam tur numara ve turbo verir, iki tur daha büyüğünü', () => {
  for (const y of [1, -1]) { const r = zipla(2, (t) => (t < 0.45 ? y : 0)); expect(r.hava).toBeGreaterThan(0.6); expect(r.kaza).toBeNull(); expect(r.numara).toEqual([y]); expect(r.turbo).toEqual([2]); expect(r.sim.d.donus).toBe(0); }
  const iki = zipla(4.5, (t) => (t < 0.95 ? 1 : 0)); expect(iki.numara).toEqual([2]); expect(iki.turbo).toEqual([3]);
});
test('yarım tur kaza değil hız kaybıdır; küçük eksik ve fazla bağışlanır', () => {
  const duz = zipla(2, () => 0); let yarim = 0, tam = 0;
  for (let bas = 0; bas < 0.8; bas += 0.02) for (const y of [1, -1]) {
    const r = zipla(2, (t) => (t >= bas ? y : 0)), kalan = Math.abs(r.son - Math.round(r.son / T2) * T2), tur = Math.round(r.son / T2);
    expect(r.kaza).toBeNull(); expect(r.sicrama).toBeLessThan(0.2);
    if (kalan > TURBO.affet + 0.12) { yarim++; expect(r.numara).toEqual([]); expect(r.turbo).toEqual([]); expect(r.inis).toBeLessThan(duz.inis * 0.85); expect(r.inis).toBeGreaterThan(duz.inis * 0.6); }
    else if (kalan < TURBO.affet - 0.12) { expect(r.numara).toEqual(tur ? [tur] : []); expect(r.inis).toBeGreaterThan(duz.inis * 0.97); if (tur) tam++; }
  }
  expect(yarim).toBeGreaterThan(5); expect(tam).toBeGreaterThan(5);
});
test('kısa dokunuş toparlanır, tümsekte tuşa basılı kalmak ceza getirmez', () => {
  const duz = zipla(2, () => 0), tik = zipla(2, (t) => (t < 0.12 ? 1 : 0)); expect(tik.numara).toEqual([]); expect(tik.inis).toBeCloseTo(duz.inis, 1); expect(Math.abs(tik.son)).toBeLessThan(0.1);
  const h0 = zipla(-1.9, () => 0), h1 = zipla(-1.9, () => 1); expect(h1.hava).toBeLessThan(TURBO.enAz); expect(h1.numara).toEqual([]); expect(h1.inis).toBeCloseTo(h0.inis, 2);
});
test('şarj uçuşta korunur, inince bırakılınca turboya döner', () => {
  const sim = new KizakSim(ilkDurum(1312, 16, 1)); while (sim.d.sarj < 1.1) sim.adim({ ...DUZ, kay: true, yon: sim.d.kaymaYonu ? izle(sim.d, true) : 1 });
  Object.assign(sim.d, { havada: true, vy: 0.5, y: sim.d.y + 0.05, havaSuresi: 0 }); const sarj = sim.d.sarj; sim.olaylar.length = 0;
  while (sim.d.havada) sim.adim({ ...DUZ, kay: true }); expect(sim.d.sarj).toBeCloseTo(sarj, 5);
  for (let i = 0; i < 3; i++) sim.adim(DUZ); expect(sim.olaylar.filter((o) => o.tur === 'turbo').map((o) => o.deger)).toEqual([1]); expect(sim.d.sarj).toBe(0);
});

// --- Tekrarlanabilirlik ve sağlamlık ---
test('turbolu koşu tekrarlanabilir ve kare hızından bağımsız', () => {
  const sur = (fps: number) => { const sim = new KizakSim(ilkDurum(0), q, 1100), su = new Surucu('usta', 2); let bir = 0; for (let k = 0; k < fps * 60; k++) { bir += 1 / fps; while (bir >= DT - 1e-9 && sim.d.t < 45) { sim.adim(su.girdi(sim.d)); bir -= DT; } } return [{ ...sim.d }, sim.olaylar.map((o) => ({ ...o }))]; };
  const a = sur(60); expect((a[1] as Olay[]).filter((o) => o.tur === 'turbo').length).toBeGreaterThan(1);
  expect(sur(60)).toEqual(a); expect(sur(30)).toEqual(a); expect(sur(144)).toEqual(a);
});
test('rastgele girdi ve aşırı kurallarda NaN yok, turbo alanları sınırda', () => {
  for (let i = 0; i < 150; i++) {
    const r = rng(i * 17 + 5), b = BOLUMLER[i % 4], sim = new KizakSim(ilkDurum(b.s0 + r() * 700, r() * 27, 1), q, b.s1, { tutus: 0.3 + r() * 1.2, surtunme: r() * 2.5, jeton: 1 }); let g = { ...DUZ };
    for (let k = 0; k < 120 * 20 && !sim.d.kaza && !sim.d.bitti; k++) {
      if (r() < 0.03) g = { yon: r() < 0.02 ? NaN : r() * 2 - 1, kapan: r() < 0.3, kay: r() < 0.5, fren: r() < 0.08 };
      if (r() < 0.002) sim.d.sarj = r() * 3; if (r() < 0.002) Object.assign(sim.d, { havada: true, vy: r() * 5, y: sim.d.y + 0.1, havaSuresi: 0 });
      sim.adim(g); const d = sim.d; for (const v of Object.values(d)) if (typeof v === 'number' && !Number.isFinite(v)) throw new Error(`sonlu değil: ${i} ${JSON.stringify(d)}`);
      if (d.sarj < 0 || d.sarj > 3 || d.turbo < 0 || d.turbo > TURBO.sure[d.turboGuc] || (d.turbo > 0) !== (d.turboGuc > 0) || d.hiz > TURBO.tepe || (!d.havada && d.donus !== 0)) throw new Error(`sınır: ${i} ${JSON.stringify(d)}`);
    }
  }
});

// --- Botlar ---
test('usta 2 ve 3. kademeyi bilerek kullanır, orta ara sıra 1, acemi hiç; turbo ustaya %3-6 kazandırır', () => {
  let ortaTop = 0, a = 0, c = 0; const yazi: string[] = [];
  for (const b of BOLUMLER) {
    const u = kos(b.id, 'usta'), yok = kos(b.id, 'usta', 3, TURBOSUZ, true), o = [3, 5, 11].map((t) => kos(b.id, 'orta', t)), k = 1 - u.t / yok.t; a += u.t; c += yok.t;
    yazi.push(`${b.id} usta ${u.t.toFixed(2)} [${u.turbo}] turbosuz ${yok.t.toFixed(2)} kazanç %${(100 * k).toFixed(1)} orta ${o.map((x) => `${x.t.toFixed(1)}[${x.turbo}]`).join(' ')}`);
    expect(u.bitti && yok.bitti && o.every((x) => x.bitti)).toBe(true); expect(u.turbo[1] + u.turbo[2]).toBeGreaterThanOrEqual(2); expect(u.turbo[1] + u.turbo[2]).toBeGreaterThan(u.turbo[0]);
    expect(k, b.id).toBeGreaterThan(0.02); expect(k, b.id).toBeLessThan(0.075); expect(u.enHiz).toBeLessThanOrEqual(27);
    for (const x of o) { expect(x.turbo[0]).toBeLessThanOrEqual(9); expect(x.turbo[1] + x.turbo[2]).toBeLessThanOrEqual(1); ortaTop += x.turbo[0]; }
    expect(kos(b.id, 'acemi').turbo).toEqual([0, 0, 0]);
  }
  console.log(yazi.join('\n')); expect(1 - a / c).toBeGreaterThan(0.03); expect(1 - a / c).toBeLessThan(0.06); expect(ortaTop).toBeGreaterThan(5);
});
