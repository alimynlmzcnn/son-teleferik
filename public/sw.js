// Son Teleferik çevrimdışı önbelleği. Ağ önce; ağ düşünce önbellek.
// Sürüm değişince SURUM artırılır: eski önbellekler etkinleştirmede silinir.
const SURUM = 'son-teleferik-v1';
// Hizmet çalışanı kendi klasörüne göre çalışır; böylece /son-teleferik/ altında da doğru yolları bulur.
const KOK = new URL('./', self.location.href).href;
const ILK_YUKLEME = ['./', './index.html', './manifest.webmanifest', './simge/ikon-192.png', './simge/ikon-512.png', './simge/ikon-maskable-512.png', './simge/elma-180.png'];

self.addEventListener('install', (olay) => {
  olay.waitUntil(
    caches.open(SURUM).then((onbellek) =>
      // Tek bir dosya eksikse kurulum düşmesin; ağ kapalıyken yalnız bulunanlar önbelleğe girer.
      Promise.all(ILK_YUKLEME.map((yol) => fetch(yol).then((yanit) => (yanit.ok ? onbellek.put(new URL(yol, KOK).href, yanit) : undefined)).catch(() => undefined))),
    ),
  );
  self.skipWaiting();
});

self.addEventListener('activate', (olay) => {
  olay.waitUntil(
    caches.keys().then((anahtarlar) => Promise.all(anahtarlar.filter((a) => a !== SURUM).map((a) => caches.delete(a)))).then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (olay) => {
  const istek = olay.request;
  if (istek.method !== 'GET') return;
  const adres = new URL(istek.url);
  if (adres.origin !== self.location.origin || !adres.href.startsWith(KOK)) return;
  olay.respondWith(agOncelikli(istek));
});

async function agOncelikli(istek) {
  try {
    const yanit = await fetch(istek);
    if (yanit.ok && yanit.type === 'basic') {
      const onbellek = await caches.open(SURUM);
      if (istek.mode === 'navigate') await eskileriSil(onbellek, istek, yanit.clone());
      onbellek.put(istek, yanit.clone()).catch(() => undefined);
    }
    return yanit;
  } catch (hata) {
    const hit = await caches.match(istek);
    if (hit) return hit;
    if (istek.mode === 'navigate') {
      const kabuk = await caches.match(KOK + 'index.html');
      if (kabuk) return kabuk;
    }
    throw hata;
  }
}

// Yeni sürüm yayınlanınca sayfa değişir: eski derlemenin adında özet olan dosyaları birikmesin.
async function eskileriSil(onbellek, istek, yeni) {
  try {
    const eski = await onbellek.match(istek);
    if (!eski || (await eski.text()) === (await yeni.text())) return;
    for (const k of await onbellek.keys()) if (k.url.startsWith(KOK + 'assets/')) await onbellek.delete(k);
  } catch { /* temizlik başarısızsa oyun yine açılır */ }
}
