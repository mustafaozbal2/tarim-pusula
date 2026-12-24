# Google Play yayın rehberi

Tarım Pusula'yı Play'e yüklerken öğrendiklerimiz (24 Aralık 2026). Diğer uygulamalar aynı yolu daha kısa sürede geçsin diye yazıldı. Kişisel bilgi, şifre ve hesap numarası içermez.

İşaretler: **[Google]** Google'ın kendi sayfasından, bağlantısı en altta. **[Yaşadık]** bizzat başımıza geldi. **[Tahmin]** kesin değil.

## 1. Kısa özet

1. Geliştirici hesabı hazır: ücret, kimlik ve telefon doğrulaması bitti. Yeni uygulama için bunlar tekrarlanmaz.
2. Her uygulama için: paket (AAB) + mağaza görselleri + gizlilik sayfası + formlar + kapalı test.
3. **Kapalı testte en az 12 kişi, aralıksız 14 gün** kalmadan herkese açık yayın yok [Google]. Süreyi en çok bu uzatır, bu yüzden kapalı teste erken girilir.
4. Takvim: ilk inceleme en çok 7 gün deniyor, **[Yaşadık]** bizde aynı akşam onaylandı. Test 14 gün, yayın başvurusu genelde 7 gün [Google]. Toplam üç dört hafta.

## 2. Yüklemeden önce hazırlanacaklar

### Paket (AAB)

- [ ] **Paket adı ilk yüklemeden sonra değişmez.** Kod adı ya da kişi adı kalmasın istiyorsan yüklemeden önce karar ver.
- [ ] Hedef Android sürümü **API 36** [Google].
- [ ] Her yüklemede sürüm kodu (`versionCode`) bir öncekinden büyük olmalı.
- [ ] Play paketinde `REQUEST_INSTALL_PACKAGES` izni ve uygulama içi APK güncellemesi **olmamalı**. Siteden dağıtılan APK ayrı derlenir.
- [ ] Kullanılmayan izinleri çıkar. SMS, arama kaydı, arka planda konum, erişilebilirlik ve "tüm dosyalar" gibi izinler ek form ve ek inceleme ister.
- [ ] İmza dosyası (keystore) ve şifresi yedekli. Play imzası açıkken yükleme anahtarı kaybolursa Google'dan sıfırlama istenebilir [Google]; siteden dağıtılan APK için böyle bir yol yok.
- [ ] Derleme hizmeti ücretsizse kotasına bak. **[Yaşadık]** Expo EAS'ın aylık Android hakkı tam yayın günü bitti.
- [ ] Yerel kod (yeni kitaplık, izin) değiştiyse uzaktan güncelleme yetmez, yeni paket gerekir. Uzaktan güncelleme kullanan projede `runtimeVersion` artırılmazsa eski kurulumlar çöker.

### Mağaza sayfası

| Ne                     | Ölçü                                                                      |
| ---------------------- | ------------------------------------------------------------------------- |
| Ad                     | en çok 30 karakter                                                        |
| Kısa açıklama          | en çok 80 karakter                                                        |
| Uzun açıklama          | en çok 4000 karakter                                                      |
| Simge                  | 512x512 PNG, en çok 1 MB                                                  |
| Öne çıkan görsel       | 1024x500, saydamlık yok                                                   |
| Telefon ekran görüntüsü | 2-8 adet; öne çıkarılmak için en az 4 adet, 1080x1920 (9:16) [Google]     |

- Ekran görüntüsünde gerçek kişi, telefon numarası, plaka ve sahte veri olmasın.
- Metinde olmayan özelliği yazma; "en iyi", "1 numara" gibi sözler kullanma.
- **[Yaşadık]** Konsol, görselin yapay zekâ ile üretilip üretilmediğini soruyor. Logonun ve resimlerin kaynağını önceden not et.
- İletişim e-postası mağazada herkese görünür.

### Web sayfaları

- [ ] **Gizlilik politikası**: herkese açık, girişsiz, https, PDF değil [Google]. Uygulamanın gerçekten topladığı her veriyi ve verinin gittiği her hizmeti yaz. Uygulama içinden de bağlantı ver.
- [ ] **Hesap silme**: hesap açılabiliyorsa hem uygulama içinde yol hem web sayfası şart [Google]. Üyelik yoksa gerekmez.
- [ ] **Kullanım kuralları**: kullanıcı yorum, ilan, mesaj ya da fotoğraf ekliyorsa şart. Kullanıcı içerik eklemeden önce kabul etmeli [Google].

### Kullanıcı içeriği varsa (yorum, ilan, sohbet, profil)

- [ ] "Bildir" düğmesi [Google].
- [ ] "Kişiyi engelle" düğmesi [Google]. **[Yaşadık]** Bizde eksikti, sonradan ekledik.
- [ ] Bildirilenlere düzenli bakan biri ve silme yolu.
- [ ] Yapay zekâ cevabı veriyorsa her cevabın altında "Cevabı bildir".

## 3. Play Console'da sıra

1. **Uygulama oluştur**: ad, dil Türkçe, uygulama ya da oyun, ücretsiz. Beyanları hesap sahibi okuyup onaylar.
2. **Uygulama içeriği formları:**
   - Gizlilik politikası adresi.
   - **Uygulama erişimi**: giriş varsa incelemeciye çalışan hesap ver. SMS kodu gerekiyorsa sabit ve gizli bir inceleme kodu hazırla. Hesap gerçek kullanıcı verisi görmemeli. Yetkili ekranı varsa ona da erişim ister.
   - Reklam var mı, reklam kimliği kullanılıyor mu.
   - **İçerik derecelendirmesi**: IARC anketi. Şartları hesap sahibi onaylar.
   - **Hedef kitle**: 13 yaş altı seçilirse Aile Politikası'nın ek şartları gelir. 13 ve üzeri çoğu uygulamaya yeter.
   - **Veri güvenliği**: tablo (CSV) olarak yüklenebilir. **[Yaşadık]** Elle doldurmaktan çok hızlı: önce boş tabloyu indir, doldur, geri yükle. Gizlilik sayfasıyla aynı şeyi söylemeli.
   - Resmî kurum, finans, sağlık beyanları.
3. **Mağaza ayarları**: kategori, iletişim e-postası, web adresi. Sonra mağaza metni ve görseller.
4. **Test > Kapalı test**: ülke (Türkiye), testçi listesi, geri bildirim adresi, AAB yükle, sürüm notu yaz.
5. **Yayın özeti > incelemeye gönder.** Önce 5-10 dakikalık otomatik kontrol, ardından asıl inceleme gelir. "Değişiklikleri kaldır" düğmesi incelemeyi geri çeker.

## 4. Testçiler

- 12 kişi alt sınır. Biri çıkarsa sayı düşmesin diye **15-20 kişi** topla.
- **Süre onaydan sonra, 12. kişi katılınca başlar.** Listeye eklemek yetmez: kişi bağlantıyı listedeki Gmail hesabıyla açıp katılmalı ve uygulamayı Play'den kurmalı.
- Onaydan sonra bağlantı: `https://play.google.com/apps/testing/<paket adı>`. Onaydan önce çalışmaz.
- Testten çıkıp dönen kişi için aralıksız 14 gün baştan sayılır [Google].
- Yalnız kurup bırakmak riskli: Google testçilerin uygulamayı kullanıp kullanmadığına bakıyor, yetersizse testi uzatabiliyor [Google].
- Testçi e-posta listesi hesaptaki **bütün uygulamalarda** kullanılabilir. Aynı kişiler her uygulamaya kendi bağlantısından ayrıca katılır.
- Telefonda siteden kurulmuş eski APK varsa önce silinmeli; imzası farklı.
- Yayın başvurusunda sorulanlar [Google]: testçi bulmak kolay mıydı, özellikleri kullandılar mı, ne dediler, testten sonra ne değişti, hedef kitle ve beklenen indirme. **Test boyunca gelen her görüşü ve düzeltmeyi tarihle not et.**

## 5. Google ile giriş varsa

- Google Cloud'da bir **web** istemcisi (sunucu doğrular) ve her imza için bir **Android** istemcisi gerekir.
- Play uygulamayı kendi anahtarıyla yeniden imzalar. Yalnız yükleme anahtarını kaydedersen Play'den kurulan uygulamada giriş çalışmaz.
- Yeni uygulamalarda Play **üç** imza gösterir: yeni klasik, kuantuma dayanıklı ve eski Android'ler için klasik. Google üçünün de kaydedilmesini istiyor [Google]. Parmak izleri: Play Console > Uygulama imzalama.
- İzin ekranı "Test" değil "Yayında" durumunda olmalı; yoksa yalnız listedeki kişiler girebilir.
- Kaydın etkisi 5 dakika ile birkaç saat arasında görülür.
- Aynı kural harita anahtarı, Firebase ve `assetlinks.json` için de geçerli.

## 6. Başımıza gelen hatalar

- **Kimlik belgesi reddedildi:** belgede açık adres yoktu. Hesaptaki adresle aynı adresi ve adı gösteren fatura gerekti.
- **Belge üzerinde oynama yapılmaz.** Adresi olmayan belgeye adres eklemek sahteciliktir; doğru belge bulunur.
- **Kaydetmeden sayfadan çıkıldı:** telefon doğrulaması boşa gitti. Her sayfada "Kaydet"e basıldığını gör.
- **İnceleme formuna yanlış şifre yazıldı.** Kişisel şifre asla yazılmaz; incelemeye özel şifre üretilir.
- **Sürekli yeni sürüm göndermek** incelemeyi uzatabilir [Tahmin]. Yalnız ekran değiştiyse web ya da uzaktan güncelleme yeter.

## 7. Güvenlik

- Şifre, kart, kimlik numarası ve doğrulama kodunu yalnız hesap sahibi girer; Claude girmez.
- Şartları, beyanları ve "incelemeye gönder" düğmesini hesap sahibi açıkça onaylar.
- İnceleme şifresi ve kodu yalnız `.env` içinde ya da sunucu ayarında durur, depoya yazılmaz.
- İnceleme bitince inceleme hesabı kapatılır.

## 8. Şuracık için özel notlar

23 Aralık tarihli `play/MAGAZA.md` dosyasına göre paket, simge, görseller, metin ve form cevapları hazır. Yüklemeden önce bakılacaklar:

- [ ] Paket adı `com.mustafa.suracik` kişi adı içeriyor ve sonradan değişmez. Değişirse siteden kuranlar yeni uygulama olarak kurar. Mustafa karar verir.
- [ ] Ekran görüntüleri 1080x2160. Yüklenebilir, ama Google'ın öne çıkarma ölçüsü 1080x1920. O boyda da üretmek iyi olur.
- [ ] Yorum yazmadan önce kullanım kurallarının kabul edildiğinden emin ol. Şikâyet ve engelleme zaten var.
- [ ] Uygulama siteyi gösteren bir kabuk. Google, yalnız bir siteyi açan uygulamaları reddedebilir. Mağaza metninde telefonda arama, konum ve internetsiz çalışma gibi gerçek katkıları öne çıkar; siteye ulaşılamayınca boş ekran kalmasın.
- [ ] Konum: iznin neden istendiği, izin penceresinden önce ekranda yazsın. Arka planda konum yok.
- [ ] Veri güvenliği formunda "kesin konum toplanmıyor" demek için kesin konumun hiçbir isteğe eklenmediğini ağ kaydından doğrula (harita ve yol tarifi dahil).
- [ ] Nöbetçi eczane ve hastane bilgisi yüzünden "resmî kurum değildir" cümlesi ve kaynak bağlantısı mağaza metninde kalsın.
- [ ] Giriş yok: uygulama erişiminde "tüm işlevler girişsiz" seçilir, hesap silme sayfası gerekmez.

## Kaynaklar (24 Aralık 2026'da okundu)

- 12 kişi, 14 gün ve yayın başvurusu: https://support.google.com/googleplay/android-developer/answer/14151465
- Hedef API: https://support.google.com/googleplay/android-developer/answer/11926878
- Kullanıcı içeriği: https://support.google.com/googleplay/android-developer/answer/9876937
- Uygulama içeriği formları: https://support.google.com/googleplay/android-developer/answer/9859455
- Hesap silme: https://support.google.com/googleplay/android-developer/answer/13327111
- Görsel ölçüleri: https://support.google.com/googleplay/android-developer/answer/9866151
- Uygulama imzası: https://support.google.com/googleplay/android-developer/answer/9842756
