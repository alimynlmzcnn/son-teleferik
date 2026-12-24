/** Dedenin zarfları: parkur sırasıyla okununca 1974'ten 1999'a tek hikâye. Yerleri sim/ani.ts belirler. */
export interface AniMetni { yil: string; baslik: string; metin: string; ipucu: string }

export const ANI_METINLERI: readonly AniMetni[] = [
  { yil: '1974', baslik: 'İlk direk', ipucu: 'Zirvede, direklerden birinin dibinde.',
    metin: 'Bugün ilk direği diktik. Müdür kabinle zirveden istasyona yirmi dakikada inileceğini söylüyor. Güldüm. Atölyedeki dişbudak tahtaları aklıma geldi. Bir kızak yaparsam o kabini geçerim. Bu zarfı da buraya saklıyorum.' },
  { yil: '1974', baslik: 'Yadigâr', ipucu: 'Dağ evine bakan kenarda, duvarın gölgesine doğru.',
    metin: 'Kızak bitti. Altına demir şerit çaktım, oturağına nenenin eski kiliminden bir parça serdim. Adını Yadigâr koydum. Nene güldü, daha kimseye yadigâr kalmadı dedi. Kalacak dedim. Arka çıtaya yılı bıçakla kazıdım.' },
  { yil: '1974', baslik: 'Yarış', ipucu: 'Kaya boğazının çıkışında, kayaların dibine yakın.',
    metin: 'İlk sefer günü kabinle yarıştım. Kayaların arasında gözümü kapattım, itiraf ediyorum. İstasyona kabinden önce vardım. Biri fotoğrafımı çekti. Arkasına yazdım: Teleferikten hızlı. O fotoğrafı kilimin altında saklıyorum.' },
  { yil: '1978', baslik: 'Kestirme', ipucu: 'Ormanda, virajın dışında, çamların dibinde.',
    metin: 'Herkes virajın içinden gider. Ben dışından gidip çamların dibine bakarım. Orman acele edeni sevmez, bakanı sever. Kabin tepeden geçerken altındaki yolu kimse görmez. Sen görüyorsan doğru yerden gidiyorsun.' },
  { yil: '1981', baslik: 'Devrilen çam', ipucu: 'Devrik kütüğün altından geçen yol.',
    metin: 'Fırtına koca bir çamı yolun üstüne yatırdı. Kesecektim, kıyamadım. Altından geçilebiliyor, yalnız başını eğmen gerek. Teleferik iki gün durdu, ben durmadım. Kasabaya ekmeği ve ilacı Yadigâr ile ben indirdim.' },
  { yil: '1984', baslik: 'Kızağın huyu', ipucu: 'Orman bitmeden, virajın dış kenarında.',
    metin: 'Yadigâr inatçıdır. Virajda direnirsen savrulur, yükünü verirsen seni taşır. İnsan da öyle galiba. Babanla bu yolda ilk kez indik bugün. Korktu, ağladı, aşağıda bir daha dedi. O sözü hiç unutmadım.' },
  { yil: '1987', baslik: 'Odun parası', ipucu: 'Köyde, odun yığınının yanında.',
    metin: 'Köyde herkes yarışımı soruyor. Muhtar bir teneke odununa bahse girdi, kabini yine geçersin diye. Geçtim. Odunu dul Hatice teyzenin kapısına yığdık. Kazandığın şeyi paylaşmazsan yokuşu boşuna inmiş olursun.' },
  { yil: '1990', baslik: 'Çeşme başı', ipucu: 'Köy çeşmesinin yanından geç.',
    metin: 'Dizim artık eskisi gibi değil. Çeşmenin başında durup su içtim, kabin üstümden geçti gitti. İlk kez yetişmeye çalışmadım. Camdan bir çocuk el salladı. Ben de salladım. Meğer bu da güzelmiş.' },
  { yil: '1993', baslik: 'Kırmızı kabin', ipucu: 'Meydanda, asılı bezlerin altında, kenara yakın.',
    metin: 'Kabinleri yeniden boyadık. Kırmızıyı ben seçtim, karda uzaktan görünsün diye. İçinde oturan, aşağıda kayanı bulabilmeli. Kayan da başını kaldırınca kime el salladığını bilmeli. Yarışın tadı o camdaki yüzdedir.' },
  { yil: '1996', baslik: 'Çırak', ipucu: 'Şehrin keskin dönüşünde, dış tarafta.',
    metin: 'İstasyona yeni bir çırak geldi, adı Kemal. Az konuşuyor, halatı iyi dinliyor. Son seferden sonra kapıyı kilitlemeden önce yokuşa bakmasını öğrettim. Belki hâlâ inen biri vardır. Lambayı erken söndürme dedim.' },
  { yil: '1998', baslik: 'Pazar yeri', ipucu: 'Pazarda, tezgâhların dibinde.',
    metin: 'Yadigâr artık duvarda duruyor. Kemal her hafta demirini yağlıyor, ben pazardan ona simit götürüyorum. Kızak kimin olacak diye sordu. Onu ilk kez gerçekten isteyenin dedim. Sen tanırsın, gördüğünde bana sormazsın.' },
  { yil: '1999', baslik: 'Merdiven', ipucu: 'Son lambaların orada, istasyona varmadan.',
    metin: 'Torunlarımdan biri kabine binsin, biri Yadigâr ile insin. Ece camdan el sallasın, gözü hep yolda olsun. Kemal ikisini istasyonda beklesin. Yarışı kim kazanırsa kazansın, sonunda aynı merdivene otursunlar.' },
];
