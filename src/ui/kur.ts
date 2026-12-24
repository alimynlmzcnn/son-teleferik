// Hizmet çalışanını yalnız üretimde ve http(s) üzerinde kaydeder. Geliştirme sunucusu önbelleğe takılmasın diye.
// Yollar sayfanın adresine göre çözülür: kök alanda da /son-teleferik/ altında da çalışır.
export async function kurKaydet(): Promise<ServiceWorkerRegistration | undefined> {
  if (!import.meta.env.PROD) return undefined;
  if (typeof location === 'undefined' || (location.protocol !== 'http:' && location.protocol !== 'https:')) return undefined;
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return undefined;
  try {
    return await navigator.serviceWorker.register(new URL('sw.js', location.href).href, { scope: new URL('./', location.href).href });
  } catch (hata) {
    console.warn('Çevrimdışı önbellek kurulamadı', hata);
    return undefined;
  }
}
