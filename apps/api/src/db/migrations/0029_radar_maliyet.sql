-- G37: Hastalık ve Zararlı Radarı + Çiftçi Maliyet Defteri.

-- 1) Radar: fotoğraflı teşhisin kişisiz özeti. Görsel ve soru metni SAKLANMAZ; yalnız katalog kodu, ürün,
--    il/ilçe, model güveni ve tarih. user_id yalnız "farklı çiftçi" sayımı içindir; hiçbir uçta dışarı verilmez.
--    Yalnız sistem bağlamı okur/yazar (tp_app'e yetki yok). Hesap silmede CASCADE. Dışa aktarımda yok (kişisiz sayaç; wallet.ts gerekçesi).
CREATE TABLE teshis_kayitlari (
  id          bigserial PRIMARY KEY,
  user_id     uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  hastalik    text NOT NULL CHECK (hastalik ~ '^[a-z0-9-]{2,60}$'),
  crop_id     text,
  province    text NOT NULL,
  district    text,
  guven       integer NOT NULL CHECK (guven BETWEEN 0 AND 100),
  created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX teshis_kayitlari_bolge_idx ON teshis_kayitlari(created_at, province, district, hastalik);
ALTER TABLE teshis_kayitlari ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON teshis_kayitlari FROM tp_app;

-- 2) Maliyet defteri: çiftçinin kendi gider/gelir kayıtları. Yalnız sahibi görür ve değiştirir.
CREATE TABLE maliyet_kayitlari (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  field_id    uuid REFERENCES fields(id) ON DELETE CASCADE,
  sezon       text NOT NULL CHECK (sezon ~ '^[0-9]{4}$'),
  tur         text NOT NULL CHECK (tur IN ('gider', 'gelir')),
  kategori    text NOT NULL CHECK (kategori ~ '^[a-z-]{2,30}$'),
  tutar       numeric(12, 2) NOT NULL CHECK (tutar > 0 AND tutar < 100000000),
  miktar      double precision CHECK (miktar IS NULL OR (miktar > 0 AND miktar < 100000000)),
  birim       text CHECK (birim IS NULL OR birim IN ('kg', 'ton')),
  aciklama    text CHECK (aciklama IS NULL OR length(aciklama) <= 200),
  tarih       date NOT NULL,
  created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX maliyet_kayitlari_sahip_idx ON maliyet_kayitlari(user_id, sezon, field_id);
ALTER TABLE maliyet_kayitlari ENABLE ROW LEVEL SECURITY;
CREATE POLICY maliyet_select ON maliyet_kayitlari FOR SELECT TO tp_app USING (user_id = app_user_id());
CREATE POLICY maliyet_insert ON maliyet_kayitlari FOR INSERT TO tp_app
  WITH CHECK (user_id = app_user_id() AND (field_id IS NULL OR can_access_field(field_id, 'write')));
CREATE POLICY maliyet_update ON maliyet_kayitlari FOR UPDATE TO tp_app USING (user_id = app_user_id())
  WITH CHECK (user_id = app_user_id() AND (field_id IS NULL OR can_access_field(field_id, 'write')));
CREATE POLICY maliyet_delete ON maliyet_kayitlari FOR DELETE TO tp_app USING (user_id = app_user_id());
REVOKE ALL ON maliyet_kayitlari FROM tp_app;
GRANT SELECT, INSERT, DELETE ON maliyet_kayitlari TO tp_app;
GRANT UPDATE (field_id, sezon, tur, kategori, tutar, miktar, birim, aciklama, tarih) ON maliyet_kayitlari TO tp_app;

-- 3) Sezonun beklenen verimi (hasat önce kilo maliyeti için; satış girilince gerçek kilo geçer).
CREATE TABLE maliyet_verim (
  user_id     uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  field_id    uuid NOT NULL REFERENCES fields(id) ON DELETE CASCADE,
  sezon       text NOT NULL CHECK (sezon ~ '^[0-9]{4}$'),
  verim_kg    double precision NOT NULL CHECK (verim_kg > 0 AND verim_kg < 100000000),
  PRIMARY KEY (field_id, sezon)
);
ALTER TABLE maliyet_verim ENABLE ROW LEVEL SECURITY;
CREATE POLICY maliyet_verim_all ON maliyet_verim FOR ALL TO tp_app
  USING (user_id = app_user_id())
  WITH CHECK (user_id = app_user_id() AND can_access_field(field_id, 'write'));
REVOKE ALL ON maliyet_verim FROM tp_app;
GRANT SELECT, INSERT, UPDATE (verim_kg), DELETE ON maliyet_verim TO tp_app;
