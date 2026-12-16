-- GeoNames kaydında Cihanbeyli ilçesi İngilizce ekle ("Cihanbeyli District") gelmişti; data/yerlesim.csv
-- düzeltildi, kayıtlı arazi, hizmet kartı ve kiralık arazi satırları da düzeltilir.
UPDATE fields SET district = 'Cihanbeyli' WHERE district = 'Cihanbeyli District';
UPDATE hizmet_kartlari SET ilce = 'Cihanbeyli' WHERE ilce = 'Cihanbeyli District';
UPDATE arazi_kiralik SET ilce = 'Cihanbeyli' WHERE ilce = 'Cihanbeyli District';
