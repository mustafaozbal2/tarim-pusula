-- Cihaz konumu (drone, traktör, kendi yapılan cihaz): enlem/boylam da ölçüm olarak yazılır.
ALTER TABLE device_readings DROP CONSTRAINT device_readings_metric_check;
ALTER TABLE device_readings ADD CONSTRAINT device_readings_metric_check
  CHECK (metric IN ('soil-moisture', 'soil-temp', 'air-temp', 'rain', 'flow-m3', 'lat', 'lon'));
ALTER TABLE device_readings DROP CONSTRAINT device_readings_unit_check;
ALTER TABLE device_readings ADD CONSTRAINT device_readings_unit_check
  CHECK (unit IN ('m3/m3', 'C', 'mm', 'm3', 'deg'));

-- Çizim motoru önbelleği: her içeriğin resmi bir kez çizilir. Yalnız sunucu (sistem bağlamı) okur/yazar.
CREATE TABLE cizimler (
  anahtar    text PRIMARY KEY,
  jpg        bytea NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE cizimler ENABLE ROW LEVEL SECURITY;
