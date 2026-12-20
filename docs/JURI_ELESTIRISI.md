# Düşman jüri incelemesi (20.12.2026)

Mustafa'nın isteği: kötülüğümüzü isteyen, açık arayan bir jüri gibi her sayfaya not ver, her sayfada 3-4 kötü şey bul.
Dayanak: 20 Aralık telefon ekran görüntüleri (Redmi Note 13 Pro, canlı sürüm), kod ve veri dosyaları. Notlar öznel (10 üzerinden);
"[koddan]" işaretli maddeler ekranda değil kodda/veride görüldü. Düzeltilenler en sonda "Bu turda kapananlar" başlığında.

## Genel notlar (her sayfayı ilgilendirir)

1. **Boş durumlar çok:** Takvim, Kiralama, Arazime Bakan, Riskler, Maliyet defteri, Haftalık özet ilk açılışta boş ya da "yok" der. Jüri ilk dakikada boş ekran görür.
2. **Örnek/sahte veri çok:** ÇKS bağlantısı sahte, cihazlar "sanal", verim haritası "örnek veri", ikiz tarım örnek pakete düşebilir.
3. **Uzman onayı kapalı (G36):** jüri "bilimsel kontrol kim yapıyor" diye sorar. Cevap: kaynaklı bilgi, kaynağı yazılı. Ama kaynağı olmayan her ekran zayıf noktadır.
4. **Her sayfada ilk girişte tanıtım turu:** 6-12 adımlık modal, içeriği kapatır. Gerçek çiftçi sayfayı görmeden turla karşılaşır; "Geç" küçük.
5. **Sunucu soğuk açılışı:** ücretsiz planda ilk istek ~20 sn. Jüri demosunda ilk ekran iskelet görünür.
6. **Telefonda gerçek kullanıcı denemesi yok:** SUS şablonu var, yapılmış sonuç yok. "Çiftçi kullandı mı?" sorusu açık.
7. **Aşırı yoğun ekranlar:** küçük yazı (12 px alt sınırı), çok kart, çok sekme.

## Sayfa sayfa

### Ana sayfa — 7/10
- Üstte 7 ikon etiketsiz; okuma bilmeyen için ipucu yok (yeni sesli tanıtım bunu kısmen çözüyor).
- Haber şeridi başlıkları "…" ile kesik, ne dediği anlaşılmıyor.
- 6 sekme (Faaliyet Zamanı, Rehberi, Erken Uyarılar, Hibe, Sensör, Hepsi) minik yazı; "Hepsi" listesi karışık.
- Don kartı, seçili arazide don yokken başka arazinin donunu başlıksız gösteriyordu (düzeltildi; alt satırda arazi adı).
- Okunmamış bildirim rozeti "9+" sürekli yanıyor: gürültü.

### Hava durumu — 7/10
- Hissedilen sıcaklık ile gerçek sıcaklık yan yana, hangisine bakılacağı belli değil.
- 7 günlük tahmin yatay kayıyor, son günler yarım görünüyor.
- Kaynak ve saat çiftçi ekranında yok (G23 kararı); jüri "veri nereden" der.
- Saatlik grafik ve don saatleri bu sayfada yok, ana sayfaya bağımlı.

### Tarla takvimi — 4/10
- **Asıl ürün Antep fıstığı için "hazır iş takvimi henüz yüklenmedi"** [koddan: `data/takvim_sablon.csv` boş]. Uygulamanın temel vaadi boş.
- Çözüm olarak "Uzmana sor" düğmesi sunuluyor ama sistemde uzman yok.
- Takvimde yalnız ay ızgarası var, gün seçince içerik yok.
- Kaynaklı takvim verisi için resmî kaynak (TAGEM/il müdürlüğü teknik talimatı) bulunmadığı için uydurma yok; ama jüri için boşluk.

### Pazar — 6/10
- Antep fıstığı için tek satır fiyat: borsa (TOBB) fiyatı, çiftçinin eline geçen değil.
- "Eğilim için yeterli veri yok" ve "Aralık için yeterli günlük fiyat yok" iki kez tekrar ediyor; grafik yok.
- Gaziantep hal fiyatı eklendi ama ekranda henüz görülmedi (toplayıcı ilk çekimi bekliyor); eski kaynak 3 gün önceki fiyatı gösteriyor.
- Yetişmeyen ürünler (Nar, İncir, Patlıcan...) için fiyat yok, sekmeler boş çıkar.

### Pusula Gazete — 7/10
- Ön sayfada başka ilin haberi çıkıyordu (düzeltildi: yerel öne alınıyor).
- "Haftalık gazete" deniyor ama her gün yeni sayı numarası veriyor: tutarsız.
- Haber metninde "Yayın tarihi kaynakta bulunamadı; alındığı gün gösteriliyor" cümlesi gövdeye sızıyor.
- Yazılar küçük ve sık; dört sayfaya sığdırınca okunaklılık düştü. PDF dosya adı rastgele (uuid).

### İlçe Tarım Müdürlüğüm — 5/10
- Şehitkamil ve Nizip için "iletişim bilgisi listemizde yok", yalnız il müdürlüğü telefonu: uygulamanın ana ilindeki ilçeler boş.
- Aynı il telefonu her ilçe kartında tekrarlanıyor, sayfa uzuyor.
- Veri 41 ilde var, 38 ilde yok.
- Tarih ve kaynak küçük yazıda; telefon numarası kontrolü yapılmamış (eski olabilir).

### Arazi Kiralama — 5/10
- Cold start: "Bu süzgeçte kiralık arazi yok", hiç ilan yok. Pazar yeri boş olduğu sürece değer üretmiyor.
- "Nereden başlayalım?" üç sıra çip + süzgeç düğmesi: ilk ekranda karar yükü.
- İlan doğrulaması yok (yalnız telefon rozeti); dolandırıcılık riski "güvenli alışveriş" notuna bırakılmış.
- Fiyat/dekar karşılaştırması için yakın ilan yok, kıyas yapılamıyor.

### Arazime Bakan — 5/10
- Aynı cold start: çevrede hizmet veren yok.
- "Bakan Bul / Ben Bakarım" adlandırması ilk bakışta anlaşılmıyor.
- İş türü çipleri uzun ("Çapalama, ot temizliği") ekrana sığmıyor.
- Hizmet verenin güvenilirliği için yalnız puan var; ödeme ve sözleşme tamamen dışarıda.

### İkiz Tarım — 6/10
- Jargon: "Belirsizlik ±9 mm", "Derece-gün (10°)", "Kökün tuttuğu su", "Rahat sınır". Çiftçi dili değil.
- "Bitki suyunu rahat alıyor" yeşil güven veriyor, ama model parametreleri (toprak, kök) varsayılan; doğrulama yok.
- Grafik alta kesik, kaydırmadan sonuç görünmüyor.
- Gerçek sensör olmadan "ikiz" iddiası abartılı görünebilir.

### Ne Eksem? — 5/10
- Bölge istatistiği (TÜİK) temelli: "Ayçiçeği %40" tek bir çiftçinin kârıyla ilgili değil. Gelir/maliyet hesabı yok.
- Antep fıstığı yetiştiren arazi için "ne ekeyim" önerisi (ayçiçeği, mısır, arpa) gerçekçi değil; çok yıllık ağaç var.
- "Güven: temel" rozeti jüri için "neden temel?" sorusu doğurur.
- Maliyet defteriyle bağlantı yok.

### Nuvia (yapay zekâ) — 7/10
- Kural tabanlı niyet yakalama + sunucu sohbeti: serbest soruda kalıp dışına çıkınca "alamadım" der.
- Cevaplarda kaynak satırı yok (jüri "atıfsız iddia" diye bastırır).
- Haftalık hava cevabı yeni eklendi; "hafta" 5 günlük veriyle sınırlı, adı yanıltıcı.
- Fotoğrafla teşhis kesin değil; ilaç/doz verilmiyor (doğru) ama "ne yapmalıyım" sorusunda boş kalıyor.

### Soru sor / Uzmana sor — 4/10
- Sistemde görevli uzman yok; soru "bölgendeki uzmana listelendi" der, cevap gelmiyor.
- Sorularım'da 16.11 tarihli soru bir aydır "Nuvia geçici cevabı"nda duruyor.
- Geçici cevap çok uzun (adım adım liste), mobilde okumak zor.
- Vaat ile gerçek farkı en çok burada görünür.

### Tarlalarım — 7/10
- 6 arazide birden fazla "(sanal cihaz)" vana; gerçek cihaz yok.
- Liste uzun, arama kutusu var ama harita sekmesi hakkında ipucu yok.
- Her kartta 3-4 düğme (Bitki yeşilliği, Takvim, Güncelle, Vana): kalabalık.
- Toplam dönüm (65) sayısı kaynağını söylemiyor (elle girilmiş).

### Arazi işlemleri — 6/10
- "Bu ürün için don bilgisi yok" (Antep fıstığı): ana ürün için don eşiği tanımlı değil.
- "Bitkinin bugünkü su ihtiyacı: 0,9 mm" tek satır, ne yapacağı söylenmiyor.
- İşlem listesi uzun; "Arazini sil" öne çıkmış, yanlışlıkla dokunma riski.
- Cihaz kartları gerçek cihaz yokken gösteriliyor.

### Bildirimler — 6/10
- "Bitkinin bugünkü su ihtiyacı 0,9 mm" her gün bildirim: değersiz, önemli uyarılar arasında kaybolur.
- 18 okunmuş bildirim sayacı; filtre/kategori yok.
- Aynı konuda tekrar eden bildirim (don, hava kapalı).
- Bildirim ayarına (hangi tür) bu sayfadan gidilemiyor.

### Sulama — 5/10
- Vana "bağlantı yok", sanal cihaz; demo dışında test edilemiyor.
- "Pusula önerisi: 0,9 mm" süreye çevrilmemiş; "Sulamayı başlat" kaç dakika?
- Manuel/Otomatik farkı açıklanmıyor.
- Güvenlik notu (30 dk sınırı) küçük yazıda altta.

### Sorularım — 5/10
- Cevap bekleyen sorular ayrı gösterilmiyor.
- Nuvia cevabı çok uzun, başlık/özet yok.
- Tarih biçimi "16.11.2026 20:08" tek satırda, sıralama belli değil.
- Silme/yeniden sorma yok.

### Ayarlar — 7/10
- 12 adımlık tanıtım turu en uzun tur.
- "Verilerim", "Bilgi listeleri", "Ses rehberi" aynı sayfada karışık gruplar.
- Geliştirici modu gizli; sunucu adresi karmaşası canlı kullanıcıda risk.
- Dil seçeneği yok (yalnız Türkçe).

### Bitki yeşilliği (NDVI) — 4/10
- **Arazi kaydında sınır olmadığı için sonuç göstermiyor**: sayfa "Bu arazi kaydında sınır bilgisi yok" der, yani özellik demoda çalışmıyor.
- Ekran açıklama metinleriyle dolu, grafik yok.
- Sentinel-2 5 günde bir geçiyor, bulut kuralı uzun metinde gömülü.
- "Başka tarla seç" düğmesi içeriği örtüyor.

### Tasarruf ve verim raporu — 5/10
- Çiftçinin elle "kaç günde bir suluyorsun" girmesini istiyor; veri girilmeden anlamsız.
- "Kök derinliği ve tükenme oranı" jargon.
- Tasarruf rakamı kendi hesabımıza dayanıyor; bağımsız doğrulama yok.
- 30/60/90 gün seçimi açıklanmamış.

### Verim haritası — 4/10
- Etiket "Örnek veri": gerçek il verimi değil.
- Buğdayda Fransa/Almanya karşılaştırması Antep fıstığı çiftçisi için ilgisiz.
- "Bölgen: Güneydoğu Anadolu Bölgesi" bölge düzeyi, ilçe değil.
- Harita adı taşıyor ama harita yok (liste).

### Üretim planlaması — 5/10
- Ülke geneli "açık/fazla" listesi (Badem, Ceviz) tek bir çiftçinin kararına bağlanmıyor.
- "Resmî ürün deseni: Arpa, Buğday, Mercimek, Nohut..." — Antep fıstığı listede yok; çelişki gibi görünür.
- Sıralama kriteri ("yeterlilik %70,6") sade anlatılmamış.
- Filtre çipleri 3 satır.

### Cihazlarım / Cihaz ekle / Sensör — 4/10
- Gerçek donanım yok, "sanal cihaz" etiketi her yerde.
- Cihaz anahtarı oluşturma adımı teknik ("eşleştirme kodu / QR, MQTT").
- Sensör verisi gelmeden "Henüz ölçüm yok" ekranı.
- Cihaz türü listesi (Drone, Pülverizatör) olmayan entegrasyonları vaat ediyor.

### Hatırlatıcılar — 5/10
- "Nem eşiği (yüzde, boş: otomatik)": çiftçi ne yazacağını bilmez.
- Saat alanları serbest metin (22, 7); biçim kontrolü görünmüyor.
- "Şimdi kontrol et" ne yaptığını söylemiyor.
- Sulama dışında hatırlatıcı türü yok.

### Veri cüzdanı — 6/10
- Çoğu satır "0 kayıt": boş görünüyor.
- "Verdiğim izinler / Benimle paylaşılanlar" kavramı çiftçiye uzak.
- "Verilerimi indir" biçimi söylenmiyor.
- KVKK vurgusu iyi ama ekran gereğinden uzun.

### Bitkinin su ihtiyacı (Kc) ve Toprak türleri — 5/10
- "Tarla kapasitesi 0,15 · Solma noktası 0,065 · Faydalı su (mm/m)" ham FAO terimleri.
- Antep fıstığı Kc kartı zayıf (kaynak "FAO-56" etiketi var ama ürüne özel açıklama yok).
- Toprak türleri "elinde sık" ipuçları iyi ama fotoğraf yok.
- İki sayfa ana akıştan uzak, nereden bulunacağı belli değil.

### Haftalık özet — 5/10
- "Şu an size uyan açık başvuru yok" ve "kritik tarih yok": ilk bakışta boş.
- "Geçen haftanın uyarıları" 10+ tekrarlayan "Don" satırı, hepsi aynı görünüyor.
- Gazete düğmesi en üstte, özetin kendisi aşağıda.
- Fiyat değişimi bölümü ürün yoksa hiç görünmüyor.

### Bölgemdeki riskler — 4/10
- "Bölgenizde şu an uyarı yok": radar eşik (3 çiftçi) nedeniyle hep boş.
- Katalog genel; ürüne özel risk ekranda yok.
- Türkiye sekmesinin içeriği görülmedi (3 çiftçi eşiği).
- Uyarı doğruluğu fotoğraf teşhisine bağlı, teşhis kesin değil.

### Maliyet defteri — 5/10
- Açılışta "Kâr 0 TL", "Gider 0": boş; örnek kayıt gösterilmiyor.
- Kategori seçimi ve birim maliyet (dekar/kg) ekranın altında.
- Pazar fiyatıyla bağlantı yok (başa baş fiyatı pazar fiyatıyla karşılaştırılmıyor).
- PDF rapor dışında dışa aktarma yok.

### Resmî kaynaklar — 5/10
- Antep fıstığı çiftçisine Arıcılık, Bahçe Kültürleri, Batı Akdeniz araştırma enstitüleri listeleniyor: filtre yok.
- "Son kontrol" saatleri aynı gün 06:04-06:09 görünüyor, zaman damgası gerçek değil izlenimi veriyor.
- Her kartta tek "Siteyi aç" düğmesi, sayfa uzun.
- Robots.txt uyumu anlatılıyor ama kanıt gösterilmiyor.

### ÇKS bağlantısı — 3/10
- **Sahte sağlayıcı**: "Resmi bağlantı onaylandığında açılır"; gerçek erişim yok.
- Ekranın yarısı "ÇKS nedir" açıklaması.
- Parsel listesi boş.
- Jüri bunu "çalışmayan özellik" olarak not eder.

### Görsel kaynakları — 5/10
- Dosya adları İngilizce ("Dairy cows on pasture in Ireland.jpg"), arayüz Türkçe.
- İrlanda ineği, arı kovanı: ürün odağıyla ilgisiz görseller.
- Lisans bilgisi doğru ama sayfa uzun, özetlenmemiş.
- Çiftçi için işlevsiz; ayarlar altında gömülü.

### Haber/Duyuru detayı — 6/10
- Özgün metni değil özetleyip kısaltıyor; "Kaynağı aç" ile siteye atıyor.
- Resim yoksa kütüphane fotoğrafı gösteriyor: haberle ilgisiz görünebilir (ör. Eskişehir buğday haberine rastgele tarla).
- Silinen duyuru "Bu duyuru artık yok." tek satır, geri yönlendirme yok.
- Paylaş düğmesi var ama gazete/haber arasında tutarsız.

### Tarla ekle (GPS / Köy / Harita / Ürün) — 6/10
- Dört yol sunuyor; "Yakınım" ve "Kod" yolları bilgisiz kullanıcı için kafa karıştırıcı.
- İlk adımdaki tanıtım turu akışı yarıda kesiyor.
- Ürün seçimi uzun liste, arama zayıf.
- Çevrimdışı kaydet var ama durum (sırada) belirgin değil.

### Giriş / Kayıt / Yetkili paneli — notlanmadı
Bu turda ekran görüntüsü alınmadı (telefon oturumu açık). Yetkili paneli ayrıca incelenmeli.

## Emülatör turu (Android Studio, Pixel 7 / Android 36, x86_64)
- **APK emülatörde açılmıyor:** `Tarim_Pusula.apk` yalnız `arm64-v8a` ve `armeabi-v7a` içeriyor; x86_64 emülatörde "Tarım Pusula keeps stopping" (`libreactnative.so` bulunamadı). Jüri üyesi uygulamayı Android Studio emülatöründe denerse uygulama çöker. Çözüm: x86_64 içeren bir APK (ya da evrensel APK) de üretmek.
- Bu yüzden emülatörde uygulamanın web paketi (aynı kod) Chrome'da, test sunucusuyla açıldı; 38 sayfa tek tek gezildi. Native özellikler (sesli okuma, kamera, bildirim) bu turda emülatörde denenemedi.
- Emülatör (yazılım grafiği) çok yavaş: "System UI isn't responding" uyarısı çıktı. Ağır animasyonlu sayfalar (gazete, uçan Nuvia) düşük donanımda takılabilir; jüri bilgisayarı güçlü olmayabilir.
- İlk açılışta üç katman karşılama: "Tarım Pusula nedir?" kartı (4 adım) + sayfa turları + ses rehberi. Jüri ilk dakikada içeriğe ulaşmadan tur görür.
- İkiz Tarım ve Ne Eksem sayfalarında "Bilgi notu" rozeti, İkiz'de ayrıca "Örnek tarla gösteriliyor, örnek havayla" uyarısı: sensör yokken ekran örnek veriyle çalışıyor, bunu açıkça söylüyor (dürüst ama zayıf izlenim).
- Ne Eksem, 3 arazi içeren hesapta ilk sıra olarak "Ayçiçeği" öneriyor (Antep fıstığı ve zeytin arazileri için anlamsız).
- İlçe müdürlüğü sayfası: Şehitkamil, Şahinbey için "iletişim bilgisi listemizde yok" (yalnız il müdürlüğü).
- Web paketi Chrome'da "Güvenli değil" (http) uyarısı gösteriyor; canlı sürüm https olduğundan yalnız test ortamına özgü.

## Bu turda kapananlar
- Gazete ön sayfası artık başka ilin haberini yerel haberin önüne koymuyor.
- Don kartı hangi arazi için uyardığını yazıyor.
- Nuvia "bu hafta hava" sorusuna 5 günlük özet veriyor.
- Gazete paylaşımı, çevrimdışı şerit, hastalık-hava hatırlatıcısı, sayfa sesi eklendi.

## Öncelik sırası (jüri açısından en çok puan kaybettiren)
1. Takvim boş (ana ürün için kaynaklı iş takvimi) — resmî kaynak bulunmalı.
2. ÇKS sahte — erişim izni yolu ya da net "yol haritası" metni.
3. Uzman yok / sorular cevapsız — demo için dürüst çerçeve ve "yakında" mesajı.
4. Boş ekranlar (kiralama, bakan, risk, defter) — örnek/rehber içerik.
5. Jargon (ikiz tarım, Kc, tasarruf) — çiftçi dili.
