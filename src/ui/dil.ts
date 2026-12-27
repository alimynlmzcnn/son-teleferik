/** Bütün arayüz ve hikâye metinleri. Yeni dil: aynı biçimde bir nesne ekleyip DILLER'e yaz. */
const tr = {
  ad: 'Son Teleferik',
  yukleme: { hazirlik: 'Yadigâr hazırlanıyor', etiket: 'Yükleniyor' },
  menu: {
    kay: 'Kay', ayarlar: 'Ayarlar', bolumler: 'Bölüm seç', rekor: 'En iyi süren', rekorYok: 'Henüz inmedin',
    seviye: 'Seviye', jeton: 'jeton', xp: 'Seviye ilerlemesi', xpKaldi: 'XP sonra yeni seviye', gorevler: 'Görevler',
    gunluk: 'Günün inişi', seri: 'Seri', gun: 'gün', indin: 'Bugün indin.', enIyin: 'En iyin',
    atolye: 'Atölye', alinir: 'alabileceğin eşya var', lig: 'Lig', rozet: 'Rozetler', album: 'Albüm',
    meydanAd: 'meydan okuyor', meydanAdsiz: 'Bir arkadaşın meydan okuyor', kabul: 'Kabul et', madalya: 'madalya', madalyaYok: 'madalya yok',
  },
  bolum: {
    zirve: { ad: 'Zirve', tanim: 'Bulutların üstünde, son ışıkla.' },
    orman: { ad: 'Orman', tanim: 'Işık çubukları arasında, dar ve hızlı.' },
    koy: { ad: 'Köy Yolu', tanim: 'Bacalar tütüyor, gün bitiyor.' },
    sehir: { ad: 'Şehir', tanim: 'Işıklar yandı, istasyon aşağıda.' },
    tam: { ad: 'Tam İniş', tanim: 'Zirveden istasyona, hiç durmadan.' },
  },
  surus: {
    halka: 'halka', koptu: 'zincir koptu', hizBirim: 'km/sa', saniye: 'sn', onde: 'önde', geride: 'geride', basabas: 'başa baş', duraklat: 'Duraklat', kabin: 'Kabin',
    basla: 'başla, virajda kay', yonIpucu: 'yön', kapanIpucu: 'kapan', dokunIpucu: 'Başlamak için KAY düğmesine bas', devam: 'devam', bastan: 'baştan', gec: 'geç', kay: 'KAY', kapan: 'KAPAN', puan: 'puan',
  },
  duraklat: { baslik: 'Durakladın', devam: 'Devam et', yeniden: 'Baştan başla', menu: 'Bölüm seç', ayarlar: 'Ayarlar' },
  sonuc: {
    kazandi: 'Kabinden önce indin', kaybetti: 'Kabin önce indi', sure: 'Süre', fark: 'Kabinle fark', puan: 'Puan', kaza: 'Kaza',
    kazaYok: 'yok', rekor: 'Yeni rekor', siradaki: 'Sıradaki', yeniden: 'Baştan başla', menu: 'Bölüm seç',
  },
  ayar: {
    baslik: 'Ayarlar', geri: 'Tamam', goruntu: 'Görüntü', konfor: 'Hareket ve okunurluk', ses: 'Ses', tuslar: 'Tuşlar',
    kalite: 'Kalite', kaliteler: { otomatik: 'Otomatik', dusuk: 'Düşük', orta: 'Orta', yuksek: 'Yüksek', sinematik: 'Sinematik' },
    kare60: 'En çok 60 kare (pili korur)', kameraYatma: 'Kamera virajda yatsın', sarsinti: 'Kamera sarsılsın', bulaniklik: 'Hareket bulanıklığı',
    buyukYazi: 'Büyük yazı', yuksekKontrast: 'Yüksek kontrast', renkKoru: 'Yol çizgisinde desen kullan',
    genel: 'Genel', muzik: 'Müzik', efekt: 'Efekt', tusBekle: 'Bir tuşa bas', tusSifirla: 'Tuşları sıfırla', yuzde: 'yüzde',
  },
  eylem: {
    sol: 'Sola', sag: 'Sağa', kapan: 'Kapan', fren: 'Ayakla fren', kay: 'Kay', yeniden: 'Baştan', bolumSec: 'Bölüm seç',
    klip: 'Klip kaydet', gizle: 'Arayüzü gizle', duraklat: 'Duraklat',
  },
  tus: {
    Space: 'Boşluk', Escape: 'Esc', Enter: 'Enter', Tab: 'Sekme', Backspace: 'Geri sil', ShiftLeft: 'Sol Shift', ShiftRight: 'Sağ Shift',
    ControlLeft: 'Sol Ctrl', ControlRight: 'Sağ Ctrl', AltLeft: 'Sol Alt', AltRight: 'Sağ Alt', MetaLeft: 'Sol Cmd', MetaRight: 'Sağ Cmd',
    ArrowLeft: '←', ArrowRight: '→', ArrowUp: '↑', ArrowDown: '↓',
  } as Record<string, string>,
  webgpuYok: {
    baslik: 'Bu tarayıcı oyunu çizemiyor',
    metin: 'Oyun WebGPU kullanıyor ve burada kapalı. Chrome, Edge veya Safari’nin güncel sürümüyle aç. Güncelse donanım hızlandırmanın açık olduğuna bak.',
    dugme: 'Yeniden dene',
    hataBaslik: 'Oyun açılırken bir şey koptu',
    hataMetin: 'Sayfayı yenile. Yine olursa tarayıcını güncelle.',
  },
  kisi: { ece: 'Ece', deniz: 'Deniz', kemal: 'Kemal Abi' },
  replik: {
    kabinOnde: 'Manzara çok güzel. Sana da anlatırım.',
    denizOnde: 'Hile yapıyorsun. Nasıl bilmiyorum ama yapıyorsun.',
    uzunKayma: 'O neydi öyle?',
    ormanGiris: 'Orası orman. ORMAN.',
    agacYakin: 'Gözümü kapattım, geçti mi?',
    ormanKazasiz: 'Tamam, biraz etkileyici.',
    koyGiris: 'Annem arıyor. Ne diyeyim?',
    hayvanYakin: 'Köpek senden hızlı.',
    sehirGiris: 'Işıklar yandı. Saat kaç oldu?',
    sehirGeride: 'İstasyonu görüyorum. Üzgünüm.',
    sehirOnde: 'Kemal Abi, kabini hızlandıramıyor muyuz?',
    hadi: 'HADİ!',
    kaza: ['Yaşıyor musun?', 'Bunu videoya aldım.', 'Dedem görmesin.', 'Karın tadı nasıl?', 'Kızak iyi mi?'],
  },
  sahne: {
    sonKabin: 'Son kabindi bu. Haberin olsun.', yavas: 'Yavaş gidiyor zaten.', sakin: 'Sakın.', asagida: 'Aşağıda görüşürüz.',
    yarinBen: 'Yarın ben biniyorum.', yarinKapali: 'Yarın teleferik kapalı.', yadigarMi: 'Bu, Yadigâr mı?',
    seninki: 'Seninkini içecektim.', bahar: 'Bahar geldi mi?', foto: 'Teleferikten hızlı. 1974.',
  },
};
export type Dil = typeof tr;
export const DILLER: Record<string, Dil> = { tr };
/** Etkin dil */
export const M: Dil = DILLER.tr;
