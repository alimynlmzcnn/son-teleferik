# Son Teleferik

Deniz son teleferiği kaçırdı. Ece kabinde. Dedesinin 1974 yapımı kızağı ise zirvede duruyor.
Tarayıcıda çalışan 3B kızak oyunu: dört bölüm, tek parça iniş ve kabine karşı adil bir yarış.

**Hemen oyna:** https://alimynlmzcnn.github.io/son-teleferik/

| | |
|---|---|
| ![Zirve](gorseller/1-zirve.jpg) | ![Orman](gorseller/2-orman.jpg) |
| ![Köy Yolu](gorseller/3-koy.jpg) | ![Şehir](gorseller/4-sehir.jpg) |

## Bilgisayarında çalıştırma

```bash
npm install
npm run dev
```

Adres: http://localhost:5199. Üretim derlemesi:

```bash
npm run build
npm run preview
```

Adres: http://localhost:5200. Güncel Chrome, Edge ya da Safari gerekir. WebGPU yoksa oyun WebGL2 ile açılmayı dener.

## Tuşlar

Tuşlar Ayarlar ekranından değiştirilebilir. Ekrandaki ipuçları seçili tuşları gösterir.

| Eylem | Tuş |
|---|---|
| Yön | A / D ya da ← / → |
| Kapan (hızlan) | W ya da ↑ |
| Fren | S ya da ↓ |
| Başla, virajda kay, kazadan dön | Boşluk |
| Yeniden başla | R |
| Bölüm seç | N |
| Klip kaydını başlat / bitir | C |
| Arayüzü gizle | H |
| Duraklat | Esc |

## Adres seçenekleri (geliştirme)

`?bolum=orman&metre=420&hud=0` bir noktada durdurur. `&oynat=1` oradan sürdürür. `&oto=usta` otomatik sürücüyü açar.
`&k=dusuk|orta|yuksek|sinematik` kaliteyi, `&gl=1` WebGL2'yi zorlar. `&sonsahne=kazandi|kilPayi|acikFark|gizli` son sahneleri gösterir (`bolum=sehir&metre=798` ile).

## Uygulama (arkadaşlara göndermek için)

```bash
tools/paketle.sh
```

Mac (Apple M ve Intel) ile Windows sürümlerini `teslim/` içine zip olarak yazar. Kabuk `uygulama/ana.cjs` içindedir (Electron). Uygulamalar Apple ya da Microsoft sertifikasıyla imzalı değildir; ilk açılışta sistem uyarı verir.

## Testler

```bash
npm test
```

`tools/surus.mjs` oyunu menüden sona kadar sürer, `tools/hiz.mjs` kare süresini ölçer, `tools/cek.mjs` görüntü alır.

## Klasörler

- `src/track`, `src/sim`: parkur, arazi, kızak fiziği, kabin
- `src/render`: atmosfer, kar, gökyüzü, son işlem
- `src/bitki`, `src/yapi`, `src/karakter`, `src/efekt`: dünya ve karakterler
- `src/audio`: tamamı kodla üretilen ses ve müzik
- `src/oyun`, `src/ui`, `src/hikaye`: akış, arayüz, senaryo
- `docs/LISANSLAR.md`: kullanılan paketlerin lisansları
