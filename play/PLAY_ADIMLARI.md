# Play Console: adım adım

Hesap, ödeme, kimlik doğrulama ve şifre adımlarını hesap sahibi yapar.

## Yüklemeden önce

1. Canlı sunucuyu yayınla: `scripts/yayinla.ps1`. Yapılmazsa Mazot ve Benzin ile İlaç ve Gübre sayfaları veri göstermez.
2. Render'da `DEMO_STAFF_KAPALI=1` ayarla. Demo yetkili hesapları açıkken mağazaya çıkılmaz.
3. İletişim e-postasını `site/gizlilik.html` ve `site/hesap-sil.html` içine yaz.

## Hesap ve uygulama

1. https://play.google.com/console adresinden geliştirici hesabı aç, kimliğini doğrula.
2. Uygulama oluştur: ad "Tarım Pusula", dil Türkçe, uygulama, ücretsiz.
3. Mağaza kaydı: metin `MAGAZA_METNI.md`, simge `simge-512.png`, öne çıkan görsel `one-cikan-1024x500.png`, telefon görüntüleri `ekran/` (1080x1920).
4. Uygulama içeriği: gizlilik politikası adresi, veri güvenliği (`../PLAY_VERI_GUVENLIGI.md`), inceleme erişimi (`INCELEME_ERISIMI.md`), içerik derecelendirme anketi, hedef kitle 13 ve üzeri, reklam yok.

## Kapalı test (12 kişi, 14 gün)

Yeni kişisel hesaplarda yayın izni için en az 12 kişinin 14 gün aralıksız testte kalması gerekir
(https://support.google.com/googleplay/android-developer/answer/14151465?hl=tr).

1. Test > Kapalı test > yeni kanal. AAB dosyasını yükle.
2. Testçilerin Google hesaplarını listeye ekle. Biri ayrılırsa sayı düşmesin diye 15 ya da daha çok kişi ekle.
3. Google sürümü onaylayınca katılım bağlantısını testçilere gönder. Her biri bağlantıdan "Testçi ol"a basar ve uygulamayı Play'den kurar. Telefondaki eski APK önce silinir: imza farklı olabilir.
4. 14 gün boyunca testte kalmalarını ve uygulamayı kullanmalarını iste; gelen hataları ve yapılan düzeltmeleri not et. Yayın başvurusunda sorulur.
5. 14 gün dolunca üretim erişimine başvur, onaydan sonra üretim kanalında yayınla.
