-- Pusula Pazar yenileme (G55, 22.12.2026). Yalnız ekleme yapar; var olan satırlar değişmez.
--  1) istemci_no: aynı gönderim zayıf internette yeniden gelirse ikinci kayıt açılmaz.
--  2) "mahsul" ilanı: çiftçi elindeki ürünü (kg) TL/kg fiyatla satışa koyar.

ALTER TABLE pazar_mesajlar ADD COLUMN istemci_no uuid;
ALTER TABLE pazar_talepler ADD COLUMN istemci_no uuid;
ALTER TABLE pazar_ilanlar ADD COLUMN istemci_no uuid;
CREATE UNIQUE INDEX pazar_mesajlar_istemci_idx ON pazar_mesajlar(gonderen_id, istemci_no);
CREATE UNIQUE INDEX pazar_talepler_istemci_idx ON pazar_talepler(esnaf_id, istemci_no);
CREATE UNIQUE INDEX pazar_ilanlar_istemci_idx ON pazar_ilanlar(sahip_id, istemci_no);

ALTER TABLE pazar_ilanlar DROP CONSTRAINT pazar_ilanlar_kategori_check;
ALTER TABLE pazar_ilanlar ADD CONSTRAINT pazar_ilanlar_kategori_check
  CHECK (kategori IN ('mahsul', 'traktor', 'ekipman', 'sulama', 'yedek-parca', 'tohum-fide', 'diger'));
ALTER TABLE pazar_ilanlar
  ADD COLUMN crop_id text,
  ADD COLUMN miktar_kg double precision CHECK (miktar_kg IS NULL OR (miktar_kg > 0 AND miktar_kg <= 1000000)),
  ADD CONSTRAINT pazar_ilanlar_mahsul_check
    CHECK ((kategori = 'mahsul') = (crop_id IS NOT NULL AND miktar_kg IS NOT NULL));

--  3) Pazar ürün listesi: esnafın kullandığı adlar. `cropler` sulama (Kc) katalogundaki karşılıklarıdır; katalogda
--     bir ürünün birden çok sulama çeşidi olabilir (ör. elma: örtülü/örtüsüz bahçe). Boşsa katalogda karşılığı yoktur.
CREATE TABLE pazar_urunler (
  id      text PRIMARY KEY,
  ad      text NOT NULL,
  cropler text[] NOT NULL DEFAULT '{}',
  sira    integer NOT NULL,
  -- Eski taleplerde kalan katalog adı: seçim listesinde çıkmaz.
  gizli   boolean NOT NULL DEFAULT false
);
INSERT INTO pazar_urunler(id, ad, cropler, sira) VALUES
  ('domates', 'Domates', '{domates}', 1),
  ('biber', 'Biber', '{biber}', 2),
  ('patlican', 'Patlıcan', '{patlican}', 3),
  ('salatalik', 'Salatalık', '{salatalik}', 4),
  ('patates', 'Patates', '{patates}', 5),
  ('sogan', 'Kuru soğan', '{sogan}', 6),
  ('elma', 'Elma', '{elma-kiraz-armut-olduren-don,elma-kiraz-armut,elma-kiraz-armut-ortulu-olduren-don,elma-kiraz-armut-ortulu}', 7),
  ('portakal', 'Portakal', '{narenciye-yuzde70,narenciye-yuzde50,narenciye-yuzde20,narenciye-ortulu-yuzde70,narenciye-ortulu-yuzde50,narenciye-ortulu-yuzde20}', 8),
  ('mandalina', 'Mandalina', '{narenciye-yuzde70,narenciye-yuzde50,narenciye-yuzde20,narenciye-ortulu-yuzde70,narenciye-ortulu-yuzde50,narenciye-ortulu-yuzde20}', 9),
  ('limon', 'Limon', '{narenciye-yuzde70,narenciye-yuzde50,narenciye-yuzde20,narenciye-ortulu-yuzde70,narenciye-ortulu-yuzde50,narenciye-ortulu-yuzde20}', 10),
  ('zeytin', 'Zeytin', '{zeytin}', 11),
  ('antep-fistigi', 'Antep fıstığı', '{antep-fistigi}', 12),
  ('uzum', 'Üzüm', '{uzum-sofralik,uzum-sarap}', 13),
  ('nar', 'Nar', '{nar}', 14),
  ('incir', 'İncir', '{incir}', 15),
  ('cilek', 'Çilek', '{cilek}', 16),
  ('karpuz', 'Karpuz', '{kavun-karpuz}', 17),
  ('kavun', 'Kavun', '{kavun-karpuz}', 18),
  ('kiraz', 'Kiraz', '{elma-kiraz-armut-olduren-don,elma-kiraz-armut,elma-kiraz-armut-ortulu-olduren-don,elma-kiraz-armut-ortulu}', 19),
  ('armut', 'Armut', '{elma-kiraz-armut-olduren-don,elma-kiraz-armut,elma-kiraz-armut-ortulu-olduren-don,elma-kiraz-armut-ortulu}', 20),
  ('kayisi', 'Kayısı', '{kayisi-seftali-olduren-don,kayisi-seftali,kayisi-seftali-ortulu-olduren-don,kayisi-seftali-ortulu}', 21),
  ('seftali', 'Şeftali', '{kayisi-seftali-olduren-don,kayisi-seftali,kayisi-seftali-ortulu-olduren-don,kayisi-seftali-ortulu}', 22),
  ('erik', 'Erik', '{kayisi-seftali-olduren-don,kayisi-seftali,kayisi-seftali-ortulu-olduren-don,kayisi-seftali-ortulu}', 23),
  ('fasulye', 'Fasulye', '{fasulye}', 24),
  ('kabak', 'Kabak', '{}', 25),
  ('havuc', 'Havuç', '{}', 26),
  ('marul', 'Marul', '{}', 27),
  ('ispanak', 'Ispanak', '{}', 28),
  ('pirasa', 'Pırasa', '{}', 29),
  ('lahana', 'Lahana', '{}', 30),
  ('karnabahar', 'Karnabahar', '{}', 31),
  ('brokoli', 'Brokoli', '{}', 32),
  ('maydanoz', 'Maydanoz', '{}', 33),
  ('roka', 'Roka', '{}', 34),
  ('sarimsak', 'Sarımsak', '{}', 35),
  ('bezelye', 'Bezelye', '{}', 36),
  ('bamya', 'Bamya', '{}', 37),
  ('turp', 'Turp', '{}', 38),
  ('ayva', 'Ayva', '{}', 39),
  ('kivi', 'Kivi', '{}', 40),
  ('muz', 'Muz', '{}', 41),
  ('ceviz', 'Ceviz', '{ceviz}', 42),
  ('badem', 'Badem', '{badem}', 43),
  ('findik', 'Fındık', '{findik}', 44),
  ('nohut', 'Nohut', '{nohut}', 45),
  ('mercimek', 'Mercimek', '{mercimek}', 46),
  ('bugday', 'Buğday', '{bugday,bugday-donan-toprak,bugday-yazlik}', 47),
  ('arpa', 'Arpa', '{arpa}', 48),
  ('misir', 'Mısır', '{misir-tane,misir-tatli}', 49),
  ('aycicegi', 'Ayçiçeği', '{aycicegi}', 50),
  ('pamuk', 'Pamuk', '{pamuk}', 51),
  ('seker-pancari', 'Şeker pancarı', '{seker-pancari}', 52),
  ('yonca', 'Yonca', '{yonca}', 53),
  ('cay', 'Çay', '{cay}', 54);
INSERT INTO pazar_urunler(id, ad, cropler, sira, gizli)
  SELECT DISTINCT c.id, split_part(c.name_tr, ' (', 1), ARRAY[c.id], 999, true
  FROM pazar_talepler t JOIN crops c ON c.id = t.crop_id
  ON CONFLICT (id) DO NOTHING;
ALTER TABLE pazar_urunler ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON pazar_urunler FROM tp_app;

--  4) Engelleme: engellenen ile engelleyen birbirine yazamaz, birbirinin ilan ve talebini görmez.
CREATE TABLE pazar_engeller (
  engelleyen  uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  engellenen  uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at  timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (engelleyen, engellenen),
  CHECK (engelleyen <> engellenen)
);
CREATE INDEX pazar_engeller_ters_idx ON pazar_engeller(engellenen);
ALTER TABLE pazar_engeller ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON pazar_engeller FROM tp_app;
