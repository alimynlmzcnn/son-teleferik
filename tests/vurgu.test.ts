import { describe, expect, it } from 'vitest';
import { ESIK } from '../src/oyun/madalya';
import { hedefSoz, sureYaz, VurguSirasi, type VurguGirdi } from '../src/oyun/vurgu';
const G = (o: Partial<VurguGirdi> = {}): VurguGirdi => ({ t: 10, s: 0, basladi: true, kazada: false, fark: 0, hayalet: null, ...o });
const kur = (h: string | null = null) => { const v = new VurguSirasi(); v.basla(0, 1000, h); return v; };
describe('koşu içi vurgu', () => {
  it('hedef sıradaki madalyayı ve yeten süreyi söyler', () => {
    expect(hedefSoz('orman', null)).toBe('Kabinden önce in'); const [b, g] = ESIK.orman;
    expect(hedefSoz('orman', b + 5)).toBe(`Hedef: Bronz ${sureYaz(b)}`); expect(hedefSoz('orman', b - 0.01)).toBe(`Hedef: Gümüş ${sureYaz(g)}`); expect(hedefSoz('orman', 1)).toBe('Rekorun: 0:01,0');
    expect(sureYaz(58.09)).toBe('0:58,0'); expect(sureYaz(61.2)).toBe('1:01,2');
  });
  it('hedef kalkıştan biraz sonraya kadar durur, bir kez çıkar', () => {
    const v = kur('H'); expect(v.guncelle(G({ t: 0, basladi: false }))?.metin).toBe('H'); expect(v.guncelle(G({ t: 0, basladi: false }))).toBeNull(); expect(v.guncelle(G({ t: 1 }))).toBeNull();
    expect(v.guncelle(G({ t: 1.7 }))?.metin).toBe(''); expect(v.guncelle(G({ t: 1.8 }))).toBeNull();
  });
  it('kabin geçişi: başa baş titremez, art arda çıkmaz', () => {
    const v = kur(); v.guncelle(G({ t: 1, fark: -1 })); expect(v.guncelle(G({ t: 10, fark: 0.2 }))).toBeNull(); expect(v.guncelle(G({ t: 11, fark: 0.5 }))?.metin).toBe('Kabini geçtin!');
    expect(v.guncelle(G({ t: 15, fark: -0.5 }))).toBeNull(); expect(v.guncelle(G({ t: 17.5, fark: -0.5 }))?.metin).toBe('Kabin öne geçti'); expect(v.guncelle(G({ t: 30, fark: -2 }))).toBeNull();
  });
  it('ara derece yalnız hayalet varken, noktasında bir kez', () => {
    const v = kur(); expect(v.guncelle(G({ t: 20, s: 251, hayalet: 0.61 }))).toMatchObject({ metin: 'Çeyrek: 0,6 sn önde', tur: 'iyi' }); expect(v.guncelle(G({ t: 30, s: 300, hayalet: 0.6 }))).toBeNull();
    expect(v.guncelle(G({ t: 40, s: 500, hayalet: -1.24 }))).toMatchObject({ metin: 'Yarı yol: 1,2 sn geride', tur: 'kotu' }); expect(v.guncelle(G({ t: 60, s: 751 }))).toBeNull();
    const w = kur(); expect(w.guncelle(G({ t: 20, s: 260, hayalet: 0.02 }))?.metin).toBe('Çeyrek: başa baş');
  });
  it('kazada susar', () => { const v = kur(); v.guncelle(G({ t: 1, fark: -1 })); expect(v.guncelle(G({ t: 9, fark: 3, kazada: true }))).toBeNull(); });
});
