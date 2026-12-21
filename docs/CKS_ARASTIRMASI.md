# ÇKS bağlantısı: gerçek ÇKS'de ne var, biz ne çekebiliriz (21.12.2026)

## ÇKS belgesinde (e-Devlet "ÇKS Belgesi Sorgulama" ya da TarımCebimde) bulunan veriler
Kaynaklar: Çiftçi Kayıt Sistemi Yönetmeliği ve Ekleri (EK-1 Çiftçi Kayıt Formu), Tarım ve Orman Bakanlığı il müdürlüğü yayınları, e-Devlet belge örnekleri.

Çiftçi (kişisel): T.C. kimlik/vergi no, ad-soyad, baba adı, doğum tarihi. **Bunları toplamıyoruz** (değişmez kural 4).

Arazi tablosu (her parsel için):
- il, ilçe, köy/mahalle
- ada / parsel numarası
- belge türü (tapu vb.), tapu alanı, tasarruf alanı, kullanılan alan
- kullanım şekli (ürün/ekim türü), ekim-dikim ve hasat tarihi
- sulu / kuru durumu
- mülkiyet / tasarruf şekli (kendi malı, kira, tahsis)
- bitkisel üretim planlamasına uygunluk (uygun olmayan parsel ve ürün listesi)
- ilçe ortalama verimine göre tahmini üretim miktarı (verimi olmayan üründe boş)

## Erişim yolları
| Yol | Durum | Not |
|---|---|---|
| Bakanlık ÇKS web servisi (kurum-kurum) | Herkese açık API **yok**. ÇKS verisi, Bakanlığın belirlediği usulle kurumlara paylaşılır. | Resmî protokol/izin başvurusu gerekir (Bilgi Teknolojileri GM / Tarım Reformu GM). Süre uzun. |
| TKGM parsel sorgu servisleri | Kullanım koşulları TKGM izni olmadan servislere doğrudan/dolaylı erişimi yasaklıyor. | **Kullanmayacağız.** |
| e-Devlet "ÇKS Belgesi Sorgulama" PDF'i, çiftçinin kendi indirmesi | Çiftçi kendi hesabından ücretsiz indirir. İzin gerekmez. | **Önerilen yol.** |
| TarımCebimde uygulaması | Son kullanıcı kanalı, API değil. | PDF buradan da alınabilir. |

## Önerilen tasarım: "ÇKS belgemi yükle"
1. Çiftçi e-Devlet/TarımCebimde'den ÇKS belgesi PDF'ini indirir (uygulama adım adım gösterir).
2. Uygulama PDF'i seçtirir ve **sunucuya göndermeden önce** değil, sunucuda geçici işlenip hemen silinir (ya da cihazda ayrıştırılır).
3. Ayrıştırıcı arazi tablosunu okur: il, ilçe, köy, ada, parsel, alan (dönüm), sulu/kuru, ürün. T.C. kimlik no, ad-soyad ve baba adı **okunmaz, saklanmaz**.
4. Çiftçiye "6 parsel bulundu" listesi gösterilir; işaretlediği parseller `fields` kaydı olur (ürün eşlemesi `crops_tr.csv` ile; eşleşmeyen ürün çiftçiye sorulur).
5. Koordinat yok: köy merkezi ile başlanır, çiftçi haritada parseli işaretler (ya da "tarlandayım" ile).
6. Kaynak ve tarih saklanır (kural 6): "ÇKS belgesi, düzenlenme tarihi gg.aa.yyyy".

Riskler: belge biçimi yıl yıl değişebilir (ayrıştırıcı testi örnek PDF ister); PDF'te kimlik verisi var (KVKK: işleme anında bellekte, saklama yok, açık rıza metni); belgeyi başkasının yüklemesi (doğrulama yok, çiftçi kendi beyanı olarak etiketlenir).

## Ne çekebiliriz / çekemeyiz
- Çekebiliriz: parsel listesi, alan, ürün, sulu/kuru, il-ilçe-köy, tasarruf şekli.
- Çekemeyiz: parsel sınırı/koordinatı (belgede yok; TKGM izni olmadan alınamaz). Bu yüzden bitki yeşilliği (NDVI) için sınırı çiftçi çizer.
- Resmî protokol için önerilen başvuru: TÜBİTAK/Teknofest jüri mektubuyla Bakanlık BTGM'ye (veri paylaşım talebi). Bu yazışma kod işi değildir.

## Sonraki adım (karar bekliyor)
"ÇKS belgemi yükle" ekranı ve sunucu ayrıştırıcısı yapılabilir; ayrıştırıcıyı doğrulamak için **gerçek bir ÇKS belgesi PDF örneği** (kimlik bilgileri karartılmış) gerekir.
