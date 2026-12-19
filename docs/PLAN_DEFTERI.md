# Tarım Pusula — Plan defteri

Mustafa'nın istediği yapılacaklar listesi (uygulama başına ayrı defter). Yeni madde: tarih, madde, durum.

## Yapılacaklar

- [ ] (20.12.2026) **A'dan Z'ye telefon günü.** Telefon uzaktan bağlantıyla bilgisayara bağlanınca bir gün boyunca uygulamanın her sayfası (ana sayfa, tarla ekleme adımları, hava, takvim, pazar, gazete, Nuvia, defter, kiralama, bakan, yetkili paneli dahil) tek tek denenecek; bulunan eksikler aynı gün kapatılacak. Önkoşul: telefon bağlantısı (adb).
- [ ] (20.12.2026) **Gazete gerçek veriyle dolu mu?** Gazetenin ana sayfadaki il ve ilçe tarım verileriyle (resmî kaynaklı haberler) dolduğu telefonda doğrulanacak. Gerçek veriyle video şimdilik gerekmiyor.
- [ ] (19.12.2026) Gazete sayfa çevirme animasyonu (ileri ve geri) telefonda kontrol edilecek. OTA 8bc1193e yayında.

- [x] (20.12.2026, yapıldı, telefonda denenmedi) **Gazete asla boş kalmasın.** İlçe sayfası boşsa il haberleriyle, il de boşsa çevre illerle, o da boşsa Türkiye geneliyle genişleyerek dolsun. Her genişlemede sayfada hangi bölgenin haberi olduğu açıkça yazılır.
- [x] (20.12.2026, yapıldı, telefonda denenmedi) **Gazete paylaşılabilir olsun** (görsel/PDF olarak paylaş; WhatsApp'ta yayılır).
- [x] (20.12.2026, yapıldı, telefonda denenmedi) **Çevrimdışı mod.** İnternet varken uygulama belirli verileri (haber, hava, takvim, fiyat, gazete) kendi önbelleğine indirip güncellesin. İnternet yokken aynı veriler görünsün; ekranın üstünde "Çevrimdışı moddasınız, şimdilik önbellekteki bilgileri görüyorsunuz" notu çıksın.
- [x] (20.12.2026, yapıldı, telefonda denenmedi) **Hastalık ve hava kuralları takvime düşsün.** Hastalık radarı (ilçe bazlı) ile tarla bazlı hava birleşsin; yalnız kaynaklı (literatürü olan) kurallar hatırlatıcı olarak takvime eklensin. Kaynağı olmayan kural önerilmez (CLAUDE.md değişmez kural 1).
- [x] (20.12.2026, yapıldı, telefonda denenmedi) **YÜKSEK ÖNCELİK: Sesli sayfa tanıtımı.** Her sayfanın tanıtım metni sesli okunsun (okuma yazma bilmeyen çiftçi için), sayfayı 10-15 kelimede açıklasın. Nuvia (yeşil robot) animasyonlu görünsün: arkasında yeşil ışıklı alevlerle uçan zırhlı robot gibi, konuşurken. Not: soru-sor ekranında "ses rehberi" ayarı ve sesle dinleme (src/pusula/voice) zaten var; sayfa tanıtım metinleri de var (src/tanitim/adimlar.ts). Eksik olan: metinleri sesli okuyan düğme ve Nuvia animasyonu.

## Üzerine çalışılacaklar

- [~] (20.12.2026, kısmen: Gaziantep hal + 3 TOBB borsası eklendi; diğer şehirler ve market katalogları açık) **Pazar fiyat kaynağı güçlendirilecek.** Şu an yalnız birkaç ilin fiyatı var, hepsi her gün güncellenmiyor (İzmir günlük sanılıyor, gerçekliği doğrulanmadı). Araştırılacak: (1) hal fiyatları nereden alınabilir (belediye hal müdürlükleri, ticaret borsaları, bakanlık kaynakları); (2) market zincirlerinin (A101, BİM, Şok vb.) yayımlanan aktüel/katalog fiyatları tahmini perakende göstergesi olarak kullanılabilir mi; robots ve lisans kuralı (değişmez kural 6) gözetilecek. Not: çiftçi markete satmıyor, alıcı hal fiyatından alıp markete satıyor; market fiyatı yalnız üst sınır göstergesidir, çiftçi fiyatı değildir. Bunun çözülmesi "Ne zaman satayım?" (maliyet defteri başa baş fiyatı + pazar fiyatı) kararının ön koşulu.

## Düşünülecekler

- [ ] (20.12.2026) **ÇKS bağlantısını gerçek yapmak.** Çiftçi ÇKS bilgisini girince arazileri (parsel, ada, ürün) otomatik sisteme eklensin. Şu an entegrasyon sahte sağlayıcıyla çalışıyor. Düşünülecek: resmî erişim yolu ve izin (e-Devlet/ÇKS yetkisi), KVKK veri minimizasyonu, TC kimlik no toplanmaz (değişmez kural 4).

## Zaten var / gerek yok (karar)

- "Bugünkü üç iş" kartı: gerek yok (ana sayfada karar özeti var).
- Güven katmanı (puan, doğrulanmış telefon rozeti, ilan yaşı): Kiralama ve Bakan'da zaten var; eklenmeyecek.

## Ertelenenler

- Jüri için sayısal doğrulama sayfası (formül, kaynak, literatür örneği, sonucumuz). Mustafa: daha sonra.
- Gerçek veriyle yeni özellikler videosu. Mustafa: şimdilik gerekmiyor.

## Fikir havuzu

(Henüz karara bağlanmadı; 20.12.2026 akıl yürütme oturumundan.)
