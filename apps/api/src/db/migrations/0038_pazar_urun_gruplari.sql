-- Pusula Pazar (G56). 0.2.0 uygulaması ürün listesini sulama katalogundan alır; oradaki bazı kayıtlar birden çok ürünü
-- anlatır ("Kavun ve karpuz"). Böyle bir talep tek ürüne çevrilirse esnaf yanlış ürüne teklif alır: adı olduğu gibi
-- korunur, eşleşme grubun bütün çeşitlerine yapılır. Yeni uygulamanın seçim listesinde çıkmaz (gizli).
INSERT INTO pazar_urunler(id, ad, cropler, sira, gizli)
SELECT x, g.ad, g.cropler, 900, true
FROM (VALUES
  ('Kavun ve karpuz', ARRAY['kavun-karpuz']),
  ('Elma, kiraz, armut', ARRAY['elma-kiraz-armut-olduren-don', 'elma-kiraz-armut',
    'elma-kiraz-armut-ortulu-olduren-don', 'elma-kiraz-armut-ortulu']),
  ('Kayısı, şeftali', ARRAY['kayisi-seftali-olduren-don', 'kayisi-seftali',
    'kayisi-seftali-ortulu-olduren-don', 'kayisi-seftali-ortulu']),
  ('Narenciye', ARRAY['narenciye-yuzde70', 'narenciye-yuzde50', 'narenciye-yuzde20', 'narenciye-ortulu-yuzde70',
    'narenciye-ortulu-yuzde50', 'narenciye-ortulu-yuzde20'])
) g(ad, cropler), unnest(g.cropler) x
ON CONFLICT (id) DO UPDATE SET ad = EXCLUDED.ad, cropler = EXCLUDED.cropler;
