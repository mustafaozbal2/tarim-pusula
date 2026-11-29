# Üretim planlaması için veri kaynakları araştırması (29.11.2026)

Amaç: "Hangi bölgede hangi ürün ne kadar ekili, nerede açık var, nerede fazla var" sorusunu %100 gerçek ve doğrulanabilir veriyle cevaplamak. Mustafa'nın ilkesi: uydu tahmini sistemin gerçekliğini bozmamalı.

## 1. TÜİK Bitkisel Üretim İstatistikleri — ANA KAYNAK

- **İçerik:**
  - ekilen ve hasat edilen alan,
  - üretim (ton), verim,
  - **meyve veren ve meyve vermeyen ağaç sayısı**,
  - toplu meyvelik alanı, nadas.
- **Kapsam:** tahıllar, sebzeler, meyveler, örtü altı.
- **Coğrafi düzey:** **ilçe**. 1991'den bugüne ilçe verisi TÜİK tarım veri tabanında var.
- **Sıklık:** yılda 3 açıklama: Mayıs 1. tahmin, Ekim 2. tahmin, Aralık nihai. 2025 nihai sonuçları 30.12.2025'te yayımlandı. Toplam bitkisel üretim 121,0 milyon ton (−%11,6).
- **Yöntem (önemli):**
  - TÜİK kendisi "yayımlanan veriler **tahmin** verileridir" diyor.
  - Veriyi Tarım ve Orman Bakanlığı il ve ilçe müdürlükleri İstatistik Bilgi Sistemi'ne (İBS) girer.
  - Dayanakları: ÇKS, havza sistemi ve STATİP gibi idari kayıtlar ile tarım teknisyenlerinin bölge izlenimleri.
  - Yayımdan önce Tahmin Komitesi'nden geçer.
- **Değerlendirme:** Türkiye'de ilçe düzeyinde **resmî** tek tutarlı kaynak budur. Uygulamada "resmî tahmin (TÜİK, yıl)" etiketiyle gösterilmeli; ölçülmüş veri gibi sunulmamalı.
- **Erişim:**
  - Bakanlık bülten sayfasında Excel tablosu var (Tablo-1).
  - İlçe kırılımı TÜİK veri tabanında (MEDAS / data.tuik.gov.tr). Toplu ve makineyle okunur erişim için TÜİK SDMX servisi başvurusu gerekiyor; bu başvuru SOHBET_DEVAM'da Mustafa'dan bekleniyor.
- **Sonraki adım:**
  1. Bakanlık Excel'inin hangi düzeyde olduğunu indirip doğrula (il mi, ilçe mi).
  2. MEDAS'tan ilçe tablosunun indirilebilirliğini dene.
  3. Bu olmazsa SDMX başvurusunu yap.

Kaynaklar:
- [TÜİK metaveri](https://tuikweb.tuik.gov.tr/VeriBilgi.do?alt_id=1001)
- [Bitkisel Üretim İstatistikleri 2025](https://istatistik.tarimorman.gov.tr/Sayfa/Detay/2197)
- [Bitkisel Üretim I. Tahmini 2026](https://istatistik.tarimorman.gov.tr/Sayfa/Detay/2347)
- [TÜİK veri portalı, tarım](https://data.tuik.gov.tr/Kategori/GetKategori?p=tarim-111)

## 2. TÜİK Bitkisel Ürün Denge Tabloları — AÇIK / FAZLA

- **İçerik:** üretim, ithalat, ihracat, tüketim ve **yeterlilik derecesi (%)**.
- **Düzey:** Türkiye geneli; yıllık.
- **Kullanım:** "Bu ürünün ülke genelinde açığı var mı?" sorusuna cevap verir.
- **Durum:** `data/denge_tuik.csv` olarak zaten uygulamada (Ne Eksem?).

## 3. Uydu verisi (Sentinel-2) — tür ve alan tahmini için KULLANILMAMALI

- **Türkiye geneli ürün türü haritası yok.** Bulunan çalışmaların hepsi bölgesel:
  - **İzmir, zeytin:** Sentinel-1 + 2 ile genel doğruluk %98, zeytin için üretici doğruluğu %93.
    - Ancak ilçe zeytin alanının TÜİK ile ilişkisi yalnız R² = 0,60.
    - Yani ilçe toplamında sapma büyük.
  - **Sakarya ve Karadeniz, fındık:** doğruluk yaklaşık %90, saha örnekleriyle eğitilmiş.
  - **Çukurova:** tarla ürünü sınıflandırma, tek yıl.
- **Sonuç:**
  - Uydudan "Türkiye'de kaç dekar zeytin var" hesaplamak, her il için ayrı saha verisi ve model gerektirir.
  - Hata payı ilçe toplamında kabul edilemez düzeyde.
  - Mustafa'nın kararı doğru: alan ve tür için resmî veri kullanılmalı.
- **Uydunun doğru kullanımı:** tarla bazında bitki gücü (NDVI) izleme ve bu yıl ile önceki yılların karşılaştırması. Bu özellik uygulamada zaten var (`ndvi`).

Kaynaklar:
- [İzmir zeytin haritası (IJRS 2023)](https://www.tandfonline.com/doi/abs/10.1080/01431161.2023.2282404)
- [Bayındır–Tire zeytin](https://www.researchgate.net/publication/351773841_Sentinel-1_and_-2_time-series_data-fusion_for_olive_tree_identification_in_heterogeneous_land_surfaces_using_Google_Earth_Engine)
- [Fındık haritalama](https://www.researchgate.net/publication/414306466_Machine_learning-based_LULC_mapping_with_AlphaEarth_foundation_embeddings_and_Sentinel-2_multitemporal_features_a_comparative_study_focusing_on_hazelnut_Corylus_avellana_L_orchards)
- [Çukurova (İTÜ)](https://research.itu.edu.tr/en/publications/the-use-of-spectral-and-textural-features-in-crop-type-mapping-us/)

## 4. Önerilen sistem (araştırma sonrası kurulacak)

1. **İlçe ürün deseni (resmî):**
   - TÜİK ilçe verisi: ürün başına alan, üretim, ağaç sayısı ve son 5 yılın eğilimi.
   - Ekranda kaynak ve yıl yazılır, "resmî tahmin" etiketi bulunur.
2. **Ülke açığı/fazlası:** Denge tabloları (yeterlilik %).
3. **Fiyat sinyali:** hal fiyatlarının geçen yıllarla karşılaştırması.
   - Uygulamadaki hal fiyatları İzmir bültenine dayanıyor.
   - Ürün kapsamı genişletilmeli: ticaret borsası.
4. **Çiftçi beyanı:** Ne Eksem? ekim niyetleri. Kişisiz bölge toplamı olarak kullanılır.
5. **Öneri kuralı:**
   - "Bu ilçede X ürünü alanı 5 yılda %Y arttı" ve "ülke yeterliliği %Z" bilgisi birlikte gösterilir.
   - Kesin "şunu ek" denmez; kaynaklı göstergeler sunulur.
   - Bu, CLAUDE.md kural 1'e uygun: kaynaksız öneri yok.

## 5. Açık sorular

- Bakanlık Excel'i ilçe düzeyinde mi? İndirip doğrulanacak.
- TÜİK SDMX başvurusu yapıldı mı? Mustafa'ya sorulacak.
- Ticaret borsası fiyatları (buğday, arpa, pamuk, zeytin, fıstık) için açık ve lisanslı bir kaynak bulunmalı (TOBB/TMO bültenleri).
