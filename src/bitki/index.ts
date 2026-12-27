import * as THREE from 'three/webgpu';
import type { Yerlesim } from '../contracts/types';
import type { Kalite, Kare, Sistem } from '../contracts/sahne';
import { yukseklik } from '../track/arazi';
import { cali, cam, goknar, kutuk, type Seviye } from './geo';
import { kartMalzemesi, kartPisir } from './kart';
import { kayaGeometrileri, kayaMalzemesi } from './kaya';
import { BANT, bitkiMalzemesi, ortu, uKam, uLod } from './malzeme';
import { karma } from '../core/rng';

/** ALT: LOD kararının verildiği iç bölme; tam modeller yalnız gerçekten yakındaki 8 m'lik bölmelerden gelir */
const HUCRE = 32, ALT = 4, ADIM = 8, GOKNAR = 6, CAM = 4, CALI = 5, KAYA = 8, AGAC = GOKNAR + CAM;
/** Örnek dizisindeki tür sırası: 0-9 ağaç, 10-14 çalı, 15 kaya (çeşit kaydın içinde), 16 büyük kaya */
const TUR = AGAC + CALI + 2, T_KAYA = AGAC + CALI, T_IRI = T_KAYA + 1;
interface Hucre { x0: number; z0: number; x1: number; z1: number; y0: number; y1: number; bas: Int32Array; veri: Float32Array; durum: number; uzak: number; alt: Hucre[] }
/** Örnek tamponunu paylaşan çizim: hangi türleri hangi uzaklık aralığından topladığı */
interface Cizim { ag: THREE.Mesh; geo: THREE.InstancedBufferGeometry; tampon: THREE.InstancedInterleavedBuffer; n: number; sinir: number }

/** 1,8 ölçekten küçük kayalar bu uzaklıktan (m) sonra çizilmez; orada birkaç pikseldirler */
const KUCUK_KAYA = 220;
const OLCEK: Record<Kalite, number> = { dusuk: 0.48, orta: 0.56, yuksek: 0.68, sinematik: 1 };
export interface BitkiOlcum { hucre: number; altHucre: number; doldurma: number; sonMs: number; enUzunMs: number; ornek: number[]; dokuMB: number; kurmaMs: number; ucgen: number[]; /** son kümede gönderilen toplam üçgen (gölge dahil) */ gonderilen: number }
export interface BitkiSistemi extends Sistem { olcum: BitkiOlcum }

export async function bitkiKur(nesneler: Yerlesim[], kalite: Kalite, renderer: THREE.WebGPURenderer): Promise<BitkiSistemi> {
  const t0 = performance.now(), grup = new THREE.Group(); grup.name = 'bitki';
  ortu.esik = renderer.samples > 1 ? 0.12 : 0.45;
  const bekle = () => new Promise<void>((r) => setTimeout(r)); // yükleme ekranı donmasın

  // --- Örnekleri hücrelere böl; hücre içinde türe göre bitişik dizilir ---
  const kova = new Map<string, Yerlesim[]>(), kutukler: Yerlesim[] = [];
  const turu = (o: Yerlesim) => (o.tur === 'goknar' ? o.cesit % GOKNAR : o.tur === 'cam' ? GOKNAR + (o.cesit % CAM) : o.tur === 'cali' ? AGAC + (o.cesit % CALI) : o.tur === 'kaya' ? (o.olcek > 1.8 ? T_IRI : T_KAYA) : -1);
  for (const o of nesneler) {
    if (o.tur === 'kutuk') { kutukler.push(o); continue; }
    if (turu(o) < 0) continue;
    const k = `${Math.floor(o.x / HUCRE)},${Math.floor(o.z / HUCRE)}`; let l = kova.get(k); if (!l) kova.set(k, (l = [])); l.push(o);
  }
  const hucreler: Hucre[] = [], toplam = new Int32Array(TUR); let yaprakSay = 0;
  const hucreYap = (l: Yerlesim[]): Hucre => {
    l.sort((a, b) => turu(a) - turu(b));
    const h: Hucre = { x0: Infinity, z0: Infinity, x1: -Infinity, z1: -Infinity, y0: Infinity, y1: -Infinity, bas: new Int32Array(TUR + 1), veri: new Float32Array(l.length * ADIM), durum: 0, uzak: 0, alt: [] };
    l.forEach((o, i) => {
      const t = turu(o), boy = t < AGAC ? 13.5 * o.olcek : 1.7 * o.olcek; h.bas[t + 1]++;
      const cs = t < T_KAYA ? t : o.cesit % KAYA, a = -o.donus;
      h.veri.set([o.x, o.y, o.z, o.olcek, Math.cos(a), Math.sin(a), o.kar, cs + 0.02 + 0.95 * karma(Math.round(o.x * 10), Math.round(o.z * 10), 3)], i * ADIM);
      // Sınırlar kök noktasınındır; taç payı görüş konisi sınanırken eklenir
      h.x0 = Math.min(h.x0, o.x); h.x1 = Math.max(h.x1, o.x); h.z0 = Math.min(h.z0, o.z); h.z1 = Math.max(h.z1, o.z); h.y0 = Math.min(h.y0, o.y - 0.5); h.y1 = Math.max(h.y1, o.y + boy);
    });
    for (let t = 0; t < TUR; t++) h.bas[t + 1] += h.bas[t];
    return h;
  };
  for (const l of kova.values()) {
    const h = hucreYap(l), ic = new Map<number, Yerlesim[]>(), b = HUCRE / ALT;
    for (const o of l) { toplam[turu(o)]++; const k = Math.floor(o.x / b) * 65536 + Math.floor(o.z / b); let m = ic.get(k); if (!m) ic.set(k, (m = [])); m.push(o); }
    for (const m of ic.values()) h.alt.push(hucreYap(m));
    hucreler.push(h); yaprakSay += h.alt.length;
  }

  // --- Çizimler ---
  const ucgen: number[] = [];
  const kur = (g: THREE.BufferGeometry, m: THREE.Material, sinir: number, ad: string, golge: 'al' | 'yalniz' | 'yok'): Cizim => {
    const geo = new THREE.InstancedBufferGeometry(); geo.setIndex(g.index); for (const k of Object.keys(g.attributes)) geo.setAttribute(k, g.attributes[k] as THREE.BufferAttribute);
    const tampon = new THREE.InstancedInterleavedBuffer(new Float32Array(Math.max(1, sinir) * ADIM), ADIM);
    // DynamicDrawUsage yok: three 0.188 böyle tamponu her geçişte baştan yükler (kare başına ~1 MB). needsUpdate yeter.
    geo.setAttribute('oA', new THREE.InterleavedBufferAttribute(tampon, 4, 0)); geo.setAttribute('oB', new THREE.InterleavedBufferAttribute(tampon, 4, 4)); geo.instanceCount = 0;
    const ag = new THREE.Mesh(geo, m); ag.name = ad; ag.frustumCulled = false; ag.matrixAutoUpdate = false; ag.castShadow = golge === 'yalniz'; ag.receiveShadow = golge === 'al'; grup.add(ag);
    const c: Cizim = { ag, geo, tampon, n: 0, sinir }; ucgen.push(g.index!.count / 3);
    // Gölge ağı ana geçişte hiç çizilmez: örnek sayısı yalnız ışığın (dik izdüşümlü) kamerasında açılır
    if (golge === 'yalniz') ag.onBeforeRender = (_r, _s, k) => { geo.instanceCount = (k as THREE.OrthographicCamera).isOrthographicCamera ? c.n : 0; };
    return c;
  };
  const agacGeo = (c: number, s: Seviye) => (c < GOKNAR ? goknar(c, s) : cam(c - GOKNAR, s));
  const tamM = bitkiMalzemesi({ ic: null, dis: uLod.x }), sadeM = bitkiMalzemesi({ ic: uLod.x, dis: uLod.y, sade: true }), caliM = bitkiMalzemesi({ ic: null, dis: uLod.z, cali: true }), golgeM = bitkiMalzemesi({ ic: null, dis: null, golge: true });
  const tam: Cizim[] = [], sade: Cizim[] = [], golge: Cizim[] = [], calilar: Cizim[] = [], kartGeo: THREE.BufferGeometry[] = [];
  for (let c = 0; c < AGAC; c++) {
    const g = agacGeo(c, 0); kartGeo.push(g);
    tam.push(kur(g, tamM, Math.min(toplam[c], 160), `agac${c}-tam`, 'al')); /* sade ağaç gölge haritası örneklemez: tacın kendi sönümü yeter, ormanda ~2 ms */ sade.push(kur(agacGeo(c, 1), sadeM, Math.min(toplam[c], 700), `agac${c}-sade`, 'yok')); golge.push(kur(agacGeo(c, 2), golgeM, Math.min(toplam[c], 260), `agac${c}-golge`, 'yalniz'));
    if (c % 3 === 2) await bekle();
  }
  for (let c = 0; c < CALI; c++) { const g = cali(c, 0); kartGeo.push(g); calilar.push(kur(g, caliM, Math.min(toplam[AGAC + c], 200), `cali${c}`, 'al')); }
  for (const c of calilar) c.ag.castShadow = true;
  await bekle();
  const kg = kayaGeometrileri(), kayaTop = toplam[T_KAYA] + toplam[T_IRI];
  const kayaIri = kur(kg[0].g, kayaMalzemesi(kg[0], null, uLod.x), Math.min(kayaTop, 60), 'kaya-iri', 'al'), kayaTam = kur(kg[1].g, kayaMalzemesi(kg[1], null, uLod.x), Math.min(kayaTop, 160), 'kaya-tam', 'al');
  const kayaSade = kur(kg[2].g, kayaMalzemesi(kg[2], uLod.x, uLod.w), kayaTop, 'kaya-sade', 'al'), kayaGolge = kur(kg[2].g, kayaMalzemesi(kg[2], null, null, true), Math.min(kayaTop, 300), 'kaya-golge', 'yalniz');
  await bekle();
  const pisen = kartPisir(renderer, kartGeo, AGAC);
  const kartG = new THREE.PlaneGeometry(1, 1); kartG.translate(0, 0.5, 0); kartG.deleteAttribute('normal'); kartG.deleteAttribute('uv');
  let kartSinir = 0; for (let t = 0; t < T_KAYA; t++) kartSinir += toplam[t];
  const kart = kur(kartG, kartMalzemesi(pisen, AGAC), kartSinir, 'kart', 'yok');

  for (const c of [...tam, ...calilar, kayaIri, kayaTam]) c.ag.renderOrder = 1; for (const c of [...sade, kayaSade]) c.ag.renderOrder = 2; kart.ag.renderOrder = 3;

  // --- Devrik gövde: tek örnek, zeminine göre kurulur ---
  for (const o of kutukler) {
    const en = o.en ?? 11, dx = Math.sin(o.donus) * (en / 2), dz = -Math.cos(o.donus) * (en / 2);
    // Yol yokuş aşağı: gövde eğime yatırılır, uçlar kalan farkla zemine basar
    const on = yukseklik(o.x + dx, o.z + dz) - o.y, arka = yukseklik(o.x - dx, o.z - dz) - o.y;
    const c = kur(kutuk(en, arka, on), bitkiMalzemesi({ ic: null, dis: null }), 1, 'kutuk', 'al');
    const a = -o.donus; (c.tampon.array as Float32Array).set([o.x, o.y, o.z, 1, Math.cos(a), Math.sin(a), o.kar, 0.5]); c.tampon.needsUpdate = true; c.geo.instanceCount = 1; c.ag.castShadow = true;
    c.geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(o.x, o.y + 1.2, o.z), en * 0.7); c.ag.frustumCulled = true;
  }

  // --- Kare döngüsü ---
  const olcum: BitkiOlcum = { hucre: hucreler.length, altHucre: yaprakSay, doldurma: 0, sonMs: 0, enUzunMs: 0, ornek: [0, 0, 0, 0, 0, 0], dokuMB: 0, kurmaMs: 0, ucgen, gonderilen: 0 };
  olcum.dokuMB = (2048 * 2048 * 4 * 2.25 * 1.334 + pisen.bayt + kg.reduce((a, k) => a + k.bayt, 0) + 512 * 512 * 4 * 1.334 + 256 * 256 * 4 * 1.334) / 1048576;
  const duzlem = new THREE.Frustum(), mat = new THREE.Matrix4(), kutu = new THREE.Box3();
  const ekle = (c: Cizim, h: Hucre, a: number, b: number) => {
    const n = Math.min(h.bas[b] - h.bas[a], c.sinir - c.n); if (n <= 0) return;
    (c.tampon.array as Float32Array).set(h.veri.subarray(h.bas[a] * ADIM, (h.bas[a] + n) * ADIM), c.n * ADIM); c.n += n;
  };
  const hepsi = [...tam, ...sade, ...golge, ...calilar, kayaIri, kayaTam, kayaSade, kayaGolge, kart];
  let golgeR = 68, tazele = true;
  const KOVA = 64, kovalar: Hucre[][] = Array.from({ length: KOVA }, () => []);
  const doldurHucre = (h: Hucre) => {
    const d = h.durum;
    if (d & 1) { for (let c = 0; c < AGAC; c++) ekle(tam[c], h, c, c + 1); ekle(kayaTam, h, T_KAYA, T_KAYA + 1); ekle(kayaIri, h, T_IRI, T_IRI + 1); }
    if (d & 2) for (let c = 0; c < AGAC; c++) ekle(sade[c], h, c, c + 1);
    if (d & 4) ekle(kart, h, 0, AGAC);
    if (d & 8) for (let c = 0; c < CALI; c++) ekle(calilar[c], h, AGAC + c, AGAC + c + 1);
    if (d & 16) ekle(kart, h, AGAC, T_KAYA);
    if (d & 32) ekle(kayaSade, h, h.uzak < KUCUK_KAYA ? T_KAYA : T_IRI, TUR);
    if (d & 64) { for (let c = 0; c < AGAC; c++) ekle(golge[c], h, c, c + 1); ekle(kayaGolge, h, T_KAYA, TUR); }
  };
  const doldur = () => {
    const t = performance.now(); for (const c of hepsi) c.n = 0;
    // Önden arkaya sıra: alfa kesmeli yaprakta örtülen pikseller derinlik sınamasında düşer
    for (const k of kovalar) k.length = 0;
    for (const h of hucreler) if (h.durum) kovalar[Math.min(KOVA - 1, h.uzak >> 3)].push(h); else for (const y of h.alt) if (y.durum) kovalar[Math.min(KOVA - 1, y.uzak >> 3)].push(y);
    for (const k of kovalar) for (const h of k) doldurHucre(h);
    olcum.gonderilen = 0;
    for (const c of hepsi) { c.geo.instanceCount = c.n; olcum.gonderilen += (c.n * c.geo.index!.count) / 3; if (c.n) { c.tampon.clearUpdateRanges(); c.tampon.addUpdateRange(0, c.n * ADIM); c.tampon.needsUpdate = true; } }
    const top = (l: Cizim[]) => { let s = 0; for (const c of l) s += c.n; return s; };
    olcum.ornek[0] = top(tam); olcum.ornek[1] = top(sade); olcum.ornek[2] = kart.n; olcum.ornek[3] = top(golge); olcum.ornek[4] = top(calilar); olcum.ornek[5] = kayaIri.n + kayaTam.n + kayaSade.n;
    olcum.doldurma++; olcum.sonMs = performance.now() - t; if (olcum.doldurma > 1) olcum.enUzunMs = Math.max(olcum.enUzunMs, olcum.sonMs);
  };
  /** Küme, kamera bu kadar (m) kaymadan ya da yaklaşık 2° dönmeden yeniden sınanmaz; sınırlar aynı payla geniş tutulur */
  const PAY = 2, sonK = new THREE.Vector3(1e9, 0, 0), sonY = new THREE.Vector3(), yonV = new THREE.Vector3(); let sonFov = 0;
  let kx = 0, kz = 0;
  const enYakin = (h: Hucre) => { const x = Math.max(h.x0 - kx, 0, kx - h.x1), z = Math.max(h.z0 - kz, 0, kz - h.z1); return Math.max(0, Math.sqrt(x * x + z * z) - PAY); };
  const enUzak = (h: Hucre) => { const x = Math.max(Math.abs(h.x0 - kx), Math.abs(h.x1 - kx)), z = Math.max(Math.abs(h.z0 - kz), Math.abs(h.z1 - kz)); return Math.sqrt(x * x + z * z) + PAY; };
  const gorunur = (h: Hucre) => { const p = 5.5 + h.uzak * 0.035; kutu.min.set(h.x0 - p, h.y0 - p, h.z0 - p); kutu.max.set(h.x1 + p, h.y1 + p, h.z1 + p); return duzlem.intersectsBox(kutu); };
  /** Hücrenin hangi çizimlere katılacağını bit bit verir */
  const karar = (h: Hucre, yakin: number, gor: boolean): number => {
    const L = uLod.value, a = 1 - BANT, b = 1 + BANT; let d = 0;
    if (yakin < golgeR) d |= 64; if (!gor || yakin > L.w) return d;
    const uzak = enUzak(h);
    if (yakin < L.x * b) d |= 1; if (uzak > L.x * a) { if (yakin < L.y * b) d |= 2; d |= 32; }
    if (uzak > L.y * a) d |= 4; if (yakin < L.z * b) d |= 8; if (uzak > L.z * a && yakin < L.y * b) d |= 16;
    return d;
  };
  const sistem: BitkiSistemi = {
    grup, olcum,
    guncelle(k: Kare) {
      const kam = k.kamera; kx = kam.position.x; kz = kam.position.z; uKam.value.copy(kam.position);
      kam.getWorldDirection(yonV);
      if (!tazele && sonK.distanceToSquared(kam.position) < PAY * PAY && yonV.dot(sonY) > 0.9994 && Math.abs(kam.fov - sonFov) < 1) return;
      sonK.copy(kam.position); sonY.copy(yonV); sonFov = kam.fov; duzlem.setFromProjectionMatrix(mat.multiplyMatrices(kam.projectionMatrix, kam.matrixWorldInverse), kam.coordinateSystem, kam.reversedDepth);
      const sinir = Math.max(uLod.value.y * (1 + BANT), golgeR); let fark = tazele; tazele = false;
      for (const h of hucreler) {
        const yakin = (h.uzak = enYakin(h)), gor = yakin < uLod.value.w && gorunur(h), ince = yakin < sinir, d = ince ? 0 : karar(h, yakin, gor);
        if (d !== h.durum) { h.durum = d; fark = true; }
        for (const y of h.alt) { let e = 0; if (ince) { const u = (y.uzak = enYakin(y)); e = karar(y, u, gor && gorunur(y)); } if (e !== y.durum) { y.durum = e; fark = true; } }
      }
      if (fark) doldur();
    },
    kaliteAyarla(q: Kalite) { const o = OLCEK[q], y = q === 'sinematik' ? 1.4 : 1; uLod.value.set(31 * o * y, 92 * o * y, 36 * o * y, 2000); golgeR = q === 'dusuk' ? 45 : 68; tazele = true; },
  };
  sistem.kaliteAyarla!(kalite); olcum.kurmaMs = performance.now() - t0;
  return sistem;
}
