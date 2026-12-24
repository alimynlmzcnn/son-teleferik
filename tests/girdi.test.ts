import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GirdiYoneticisi } from '../src/ui/girdi';
import { oncelikli, titretDeseni } from '../src/ui/girdi-titret';
import { varsayilanTuslar } from '../src/ui/kayit';

/** Düğüm yerine geçen yalancı DOM öğesi: girdi sınıfı yalnız bu yüzeyi kullanır. */
function dugum(): any {
  return {
    className: '', textContent: '', type: '', tabIndex: 0, classList: { add() {}, remove() {} },
    append() {}, addEventListener() {}, setPointerCapture() {}, querySelectorAll: () => [], remove() {},
    dispatchEvent: () => true, click() {},
  };
}
const tus = (code: string) => ({ code, ctrlKey: false, metaKey: false, altKey: false, repeat: false, preventDefault() {} });

let dinle: Record<string, (e: any) => void> = {};
let pad: any;
let titresimler: number[][] = [];

beforeEach(() => {
  dinle = {}; titresimler = [];
  vi.stubGlobal('addEventListener', (t: string, f: (e: any) => void) => { dinle[t] = f; });
  vi.stubGlobal('document', { createElement: dugum, addEventListener() {}, hasFocus: () => true, activeElement: null, body: dugum() });
  pad = { connected: true, mapping: 'standard', axes: [0, 0], buttons: Array.from({ length: 16 }, () => ({ pressed: false })) };
  vi.stubGlobal('navigator', { getGamepads: () => [pad], vibrate: (p: number[]) => { titresimler.push(p); return true; } });
});
afterEach(() => { vi.unstubAllGlobals(); });

describe('GirdiYoneticisi', () => {
  it('klavye: etkin değilken girdi sıfır, etkinken basılı tuş okunur ve bir kez verilir', () => {
    const g = new GirdiYoneticisi(dugum(), varsayilanTuslar());
    const kod = varsayilanTuslar().kay[0];
    dinle.keydown(tus(kod));
    expect(g.oku().kay).toBe(false);
    g.etkin = true;
    dinle.keydown(tus(kod));
    expect(g.oku().kay).toBe(true);
    expect(g.oku().kay).toBe(true); // hâlâ basılı: tuş bırakılmadan kesilmez
    dinle.keyup(tus(kod));
    expect(g.oku().kay).toBe(false);
  });

  it('kol: sekme değişirken basılı A takılı kalmaz, yeniden basınca çalışır', () => {
    const g = new GirdiYoneticisi(dugum(), varsayilanTuslar());
    g.etkin = true;
    pad.buttons[0].pressed = true;
    expect(g.oku().kay).toBe(false);
    pad.buttons[0].pressed = false;
    g.oku();
    pad.buttons[0].pressed = true;
    expect(g.oku().kay).toBe(true);
  });

  it('kol: RT kapan, LT fren, RB (omuz) kapan değildir', () => {
    const g = new GirdiYoneticisi(dugum(), varsayilanTuslar());
    g.etkin = true;
    pad.buttons[5].pressed = true;
    expect(g.oku().kapan).toBe(false);
    pad.buttons[5].pressed = false;
    pad.buttons[7].pressed = true;
    expect(g.oku().kapan).toBe(true);
    pad.buttons[7].pressed = false;
    pad.buttons[6].pressed = true;
    expect(g.oku().fren).toBe(true);
  });

  it('titret: aynı karedeki çağrılar tek titreşime iner, en güçlüsü kalır', async () => {
    const g = new GirdiYoneticisi(dugum(), varsayilanTuslar());
    g.titret('jeton', 1); g.titret('kaza', 0); g.titret('jeton', 5);
    await new Promise((r) => setTimeout(r, 0));
    expect(titresimler).toEqual([[150]]);
  });

  it('titret: sarsıntı kapalıyken hiçbir titreşim gitmez', async () => {
    const g = new GirdiYoneticisi(dugum(), varsayilanTuslar());
    g.titresimAcik = false;
    g.titret('kaza', 0); g.titret('numara', 2);
    await new Promise((r) => setTimeout(r, 0));
    expect(titresimler).toEqual([]);
  });

  it('titret: oyun kolu motoru dual-rumble ile çalışır, desteksiz kolda hata atmaz', async () => {
    const g = new GirdiYoneticisi(dugum(), varsayilanTuslar());
    const playEffect = vi.fn(() => Promise.resolve());
    pad.vibrationActuator = { playEffect };
    g.titret('kaza', 0);
    await new Promise((r) => setTimeout(r, 0));
    expect(playEffect).toHaveBeenCalledWith('dual-rumble', expect.objectContaining({ duration: 150, strongMagnitude: 1 }));
    pad.vibrationActuator = undefined;
    g.titret('kaza', 0);
    await new Promise((r) => setTimeout(r, 0));
    expect(titresimler.length).toBe(2);
  });
});

describe('titreşim desenleri', () => {
  it('numara çift vuruş, kıl payı kısa, sessiz olaylar boş', () => {
    expect(titretDeseni('numara', 2)?.desen.length).toBe(3);
    expect(titretDeseni('yakinGecis', 0.1)?.desen).toEqual([18]);
    expect(titretDeseni('yakinGecis', 0.5)).toBeNull();
    expect(titretDeseni('surtunme', 1)).toBeNull();
  });

  it('kademe arttıkça vuruşlar uzar ve güçlenir', () => {
    const [k1, k3] = [titretDeseni('sarj', 1)!, titretDeseni('sarj', 3)!];
    expect(k3.desen[0]).toBeGreaterThan(k1.desen[0]);
    expect(k3.guc).toBeGreaterThan(k1.guc);
    expect(titretDeseni('sarj', 0)).toEqual(k1);
  });

  it('öncelik: en güçlü desen kazanır, eşitlikte daha uzun olan', () => {
    const jeton = titretDeseni('jeton', 1)!, kaza = titretDeseni('kaza', 0)!;
    expect(oncelikli([jeton, kaza])).toBe(kaza);
    expect(oncelikli([])).toBeNull();
  });
});
