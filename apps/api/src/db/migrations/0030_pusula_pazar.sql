-- G39: Pusula Pazar (ayrı uygulama, aynı hesap). İki özellik:
--  1) Yerel Ürün Köprüsü: esnaf ürün talebi açar, o ürünü yetiştiren bölge çiftçisi görür, uygulama içi
--     mesaj ve teklifle anlaşır, iki taraf birbirini puanlar.
--  2) İlan Pazarı: bayi ve çiftçi ilanı (ikinci el / sıfır ekipman, traktör, sulama, yedek parça).
-- Bu tablolara tp_app hiç erişemez; okuma/yazma yalnız sistem bağlamında ve yetki kontrolü pazar/ kodundadır
-- (teshis_kayitlari ile aynı desen; karşı tarafın işletme adı gibi alanlar kişiler arası gösterildiği için
-- satır politikası yerine uçta açıkça süzülür). Telefon numarası hiçbir uçta karşı tarafa verilmez (KVKK).
-- Hesap silmede CASCADE.

CREATE TABLE pazar_profiller (
  user_id      uuid PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  rol          text NOT NULL CHECK (rol IN ('ciftci', 'esnaf', 'bayi')),
  isletme_adi  text CHECK (isletme_adi IS NULL OR length(isletme_adi) BETWEEN 2 AND 80),
  vergi_no     text CHECK (vergi_no IS NULL OR vergi_no ~ '^[0-9]{10}$'),
  province     text NOT NULL,
  district     text,
  -- Çiftçi kendiliğinden onaylıdır; esnaf ve bayi yönetici onayı bekler.
  durum        text NOT NULL CHECK (durum IN ('onay-bekliyor', 'onayli', 'askida')),
  kvkk_at      timestamptz NOT NULL,
  created_at   timestamptz NOT NULL DEFAULT now(),
  CHECK (rol = 'ciftci' OR (isletme_adi IS NOT NULL AND vergi_no IS NOT NULL))
);

CREATE TABLE pazar_talepler (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  esnaf_id      uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  crop_id       text NOT NULL,
  miktar_kg     double precision NOT NULL CHECK (miktar_kg > 0 AND miktar_kg <= 1000000),
  son_tarih     date NOT NULL,
  fiyat_tl_kg   numeric(10, 2) CHECK (fiyat_tl_kg IS NULL OR (fiyat_tl_kg > 0 AND fiyat_tl_kg < 100000)),
  aciklama      text CHECK (aciklama IS NULL OR length(aciklama) <= 300),
  province      text NOT NULL,
  district      text,
  durum         text NOT NULL DEFAULT 'acik' CHECK (durum IN ('acik', 'anlasildi', 'kapandi')),
  created_at    timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX pazar_talepler_bolge_idx ON pazar_talepler(durum, province, crop_id);
CREATE INDEX pazar_talepler_esnaf_idx ON pazar_talepler(esnaf_id, created_at);

CREATE TABLE pazar_ilanlar (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sahip_id     uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kategori     text NOT NULL CHECK (kategori IN ('traktor', 'ekipman', 'sulama', 'yedek-parca', 'tohum-fide', 'diger')),
  baslik       text NOT NULL CHECK (length(baslik) BETWEEN 3 AND 80),
  aciklama     text NOT NULL CHECK (length(aciklama) BETWEEN 3 AND 2000),
  fiyat_tl     numeric(12, 2) NOT NULL CHECK (fiyat_tl > 0 AND fiyat_tl < 1000000000),
  durum_urun   text NOT NULL CHECK (durum_urun IN ('sifir', 'ikinci-el')),
  province     text NOT NULL,
  district     text,
  aktif        boolean NOT NULL DEFAULT true,
  created_at   timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX pazar_ilanlar_liste_idx ON pazar_ilanlar(aktif, kategori, province, created_at DESC);

-- Sohbet: ya bir talebe (satıcı = çiftçi, alıcı = esnaf) ya da bir ilana (satıcı = ilan sahibi) bağlıdır.
CREATE TABLE pazar_sohbetler (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  talep_id    uuid REFERENCES pazar_talepler(id) ON DELETE CASCADE,
  ilan_id     uuid REFERENCES pazar_ilanlar(id) ON DELETE CASCADE,
  alici_id    uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  satici_id   uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  -- Anlaşma: son teklifi karşı taraf kabul edince yazılır.
  anlasma_fiyat  numeric(12, 2),
  anlasma_miktar double precision,
  anlasma_at     timestamptz,
  son_mesaj_at   timestamptz NOT NULL DEFAULT now(),
  created_at     timestamptz NOT NULL DEFAULT now(),
  CHECK ((talep_id IS NULL) <> (ilan_id IS NULL)),
  CHECK (alici_id <> satici_id),
  UNIQUE (talep_id, satici_id),
  UNIQUE (ilan_id, alici_id)
);
CREATE INDEX pazar_sohbetler_alici_idx ON pazar_sohbetler(alici_id, son_mesaj_at DESC);
CREATE INDEX pazar_sohbetler_satici_idx ON pazar_sohbetler(satici_id, son_mesaj_at DESC);

CREATE TABLE pazar_mesajlar (
  id             bigserial PRIMARY KEY,
  sohbet_id      uuid NOT NULL REFERENCES pazar_sohbetler(id) ON DELETE CASCADE,
  gonderen_id    uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  metin          text NOT NULL CHECK (length(metin) BETWEEN 1 AND 1000),
  -- Teklif (isteğe bağlı): talep sohbetinde TL/kg + kg; ilan sohbetinde toplam TL.
  teklif_fiyat   numeric(12, 2) CHECK (teklif_fiyat IS NULL OR (teklif_fiyat > 0 AND teklif_fiyat < 1000000000)),
  teklif_miktar  double precision CHECK (teklif_miktar IS NULL OR (teklif_miktar > 0 AND teklif_miktar <= 1000000)),
  okundu         boolean NOT NULL DEFAULT false,
  created_at     timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX pazar_mesajlar_sohbet_idx ON pazar_mesajlar(sohbet_id, id);

CREATE TABLE pazar_puanlar (
  sohbet_id   uuid NOT NULL REFERENCES pazar_sohbetler(id) ON DELETE CASCADE,
  veren_id    uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  alan_id     uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  puan        integer NOT NULL CHECK (puan BETWEEN 1 AND 5),
  yorum       text CHECK (yorum IS NULL OR length(yorum) <= 300),
  created_at  timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (sohbet_id, veren_id)
);
CREATE INDEX pazar_puanlar_alan_idx ON pazar_puanlar(alan_id);

DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['pazar_profiller', 'pazar_talepler', 'pazar_ilanlar', 'pazar_sohbetler',
                           'pazar_mesajlar', 'pazar_puanlar'] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('REVOKE ALL ON %I FROM tp_app', t);
  END LOOP;
END $$;
