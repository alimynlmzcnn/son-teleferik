# Oynatma takımı

Gerçek girdi olaylarıyla oynar. Karar için `OYUN.sim.d` okunur; eylem hep tuş, dokunma ya da taklit oyun koludur.

```
bash tools/suru/sira.sh gpu node tools/suru/oyna.mjs goruntu/<no> --senaryo tekrar,turbo --bolum orman
```

Sıra betiği `PORT` verir. İşi 240 saniyede keser; bir çağrıya en çok 3 senaryo koy (yüklü makinede yükleme 25 saniyeyi buluyor). Bash'i `run_in_background: true` ile çalıştır.

## Seçenekler

| Seçenek | Varsayılan | Anlamı |
|---|---|---|
| `--senaryo a,b` | `ilk-kosu` | Virgülle birden çok; `hepsi` de olur (240 sn sınırına sığmaz) |
| `--cihaz klavye\|dokun\|kol` | `klavye` | `dokun`: CDP çok parmak dokunma, dokunmatik tarayıcı. `kol`: `navigator.getGamepads` taklidi |
| `--ekran 1280x720` | dokunda `844x390` | Görünüm boyu |
| `--bolum zirve\|orman\|koy\|sehir\|tam` | `orman` | Günün inişi kendi bölümünü açar |
| `--k dusuk\|orta\|yuksek\|sinematik` | `orta` | Kalite |
| `--gl` | | WebGL2 |
| `--kayit '<json>'` ya da dosya | | İlk açılışta `localStorage`: `{"atolye":{"jeton":500}}` (önek araçta eklenir) |
| `--kisa <m>` | 45 | Bitiş kestirmesinde kalan metre |
| `--tam-kos` | | Kestirmesiz, bütün bölümü sür (`--sinir` de büyüt) |
| `--sinir <sn>` | 58 | Senaryo başına süre sınırı, yükleme hariç |

## Senaryolar

| Ad | Ne denetler |
|---|---|
| `ilk-kosu` | Boş kayıt, menü, ilk hareket, bitiş, rekor kaydı |
| `tekrar` | R (ya da cihazın karşılığı) ile üç koşu, yeniden başlatma süresi |
| `turbo` | Kayarak şarj, bırakınca turbo |
| `numara` | Havada kayla dönüş; rampa varsa rampa öncesine taşır |
| `jeton` | Jeton dizisini izleyip toplama |
| `kaza-don` | Yoldan çıkma, kazadan dönüş süresi |
| `duraklat` | Duraklat, devam, baştan, bölüm seç |
| `atolye-al` | Nane boyayı alma, yeniden yüklemede kalıcılık |
| `gunluk` | Günün inişi, R ile türün korunması, günlük kayıt |
| `meydan` | Bağlantı üretme, yeni sayfada açma, hayalet |
| `sonuc-tuslari` | Sonuç ekranındaki her düğme |
| `yeniden-yukle` | Rekor, jeton, XP ve hayaletin kalıcılığı |
| `bozuk-kayit` | Bozuk kayıt ve bozuk `#m=` ile açılış ve koşu |

## Çıktı

Senaryo başına tek satır JSON: `gecti`, `nedenler`, `sureSn`, `sureler` (ms; `kareMs` ortanca kare süresi, üç iş birden koşarken şişer), `olcum`, `kestirme`, `notlar`, `konsol`, `uyarilar`, `goruntuler`. Görüntüler: `<çıktı>/<senaryo>-<cihaz>-NN-<an>.png`. Biri kalırsa çıkış kodu 1.

`sureler` içindeki girdi süreleri Node ile tarayıcı arasındaki gidiş gelişi de içerir; `donusHazirlik` oyunun kendi ölçümüdür.

## Kestirmeler

Her kullanılan kestirme JSON'da `kestirme` alanında yazar.

- Bitiş, turbo, numara ve jeton için kızak parkurda ileri taşınır (`OYUN.hazirla` + `puan.konum`). Taşımadan sonraki sürüş gerçek girdiyledir. Yarış saati, o noktada kabinden biraz önde olacak biçimde yazılır. Bu yüzden süre, rekor, madalya ve hayalet gerçek bir koşunun değeri değildir; denge için `--tam-kos` kullan.
- `atolye-al` kayda 2000 jeton yazar (`--kayit` verilirse yazmaz).
- `sonuc-tuslari` bir düğme çalışmazsa ya da sıradaki bölümü açtıktan sonra menüye koddan döner.

## Kendi senaryon

`oyna.mjs` içindeki `S` nesnesine bir işlev ekle. Elindekiler: `o.ac`, `o.basla`, `o.kalkis`, `o.sur(sn, { kip, bit })`, `o.tasi`, `o.bitir`, `o.cek`, `o.C.eylem`, `o.C.dugme`, `o.kosul`, `kal(neden)`. Dosya sende değilse kopyasını kendi klasörüne al.

## Bilinen kalışlar (araç değil oyun)

- `numara`: `RAMPALAR` boş olduğu sürece kalır.
- Menüde oyun koluyla yalnız "Kay" ve bölümler kullanılır; `--cihaz kol` ile menü düğmesi isteyen senaryolar (`atolye-al`, `gunluk`, `bozuk-kayit`) kalır.

Açıklanamayan "sınır aşıldı" görürsen bir kez daha koş: makine uyuduğunda duvar saati ilerliyor.
