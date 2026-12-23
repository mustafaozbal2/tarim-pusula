-- Pusula Pazar (G57): arama alarmı. Kullanıcı aramasını kaydeder; uygun yeni ilan uygulamada görünür, isterse telefona
-- bildirim gider. Eşleşme saklanmaz: ilan listesiyle aynı koşullar okunurken uygulanır, "yeni" sayısı `son_ilan_no`'dan
-- büyük ilan numaralarıdır. Yalnız ekleme yapar.
CREATE TABLE pazar_aramalar (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id      uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kategori     text,
  -- Kullanıcının yazdığı kelime; karşılaştırmada harf farkı katlanır.
  kelime       text CHECK (kelime IS NULL OR length(kelime) BETWEEN 2 AND 60),
  il           text,
  ilce         text,
  durum_urun   text CHECK (durum_urun IS NULL OR durum_urun IN ('sifir', 'ikinci-el')),
  fiyat_min    numeric(12, 2),
  fiyat_max    numeric(12, 2),
  bildirim     boolean NOT NULL DEFAULT true,
  son_ilan_no  bigint NOT NULL,
  created_at   timestamptz NOT NULL DEFAULT now(),
  -- Yalnız il ya da fiyatla kurulan alarm her ilana çalar.
  CHECK (kategori IS NOT NULL OR kelime IS NOT NULL)
);
CREATE INDEX pazar_aramalar_user_idx ON pazar_aramalar(user_id);

-- Kişi başına günlük bildirim sayacı (günlük sınır).
CREATE TABLE pazar_arama_bildirim (
  user_id  uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  gun      date NOT NULL,
  sayi     integer NOT NULL,
  PRIMARY KEY (user_id, gun)
);

DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['pazar_aramalar', 'pazar_arama_bildirim'] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('REVOKE ALL ON %I FROM tp_app', t);
  END LOOP;
END $$;
