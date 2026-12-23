import type { Queryable } from '../db/db';

/**
 * KVKK taşınabilirlik: kullanıcının Pusula Pazar verisi (sistem bağlamında, yalnız kendi kayıtları).
 * Sohbetlerde karşı tarafın kimliği ve mesajları verilmez; yalnız kendi gönderdiği mesajlar ve aldığı puanların
 * değeri (verenin kimliği olmadan) aktarılır.
 */
export async function pazarDisaAktar(q: Queryable, userId: string) {
  return {
    profil:
      (
        await q.query(
          `SELECT rol, isletme_adi AS "isletmeAdi", vergi_no AS "vergiNo", province, district, durum,
                kvkk_at AS "kvkkAt", created_at AS "createdAt" FROM pazar_profiller WHERE user_id = $1`,
          [userId],
        )
      )[0] ?? null,
    talepler: await q.query(
      `SELECT id, crop_id AS "cropId", miktar_kg AS "miktarKg", son_tarih::text AS "sonTarih",
              fiyat_tl_kg::float8 AS "fiyatTlKg", aciklama, province, district, durum, created_at AS "createdAt"
       FROM pazar_talepler WHERE esnaf_id = $1 ORDER BY created_at`,
      [userId],
    ),
    ilanlar: await q.query(
      `SELECT id, kategori, baslik, aciklama, fiyat_tl::float8 AS "fiyatTl", durum_urun AS "durumUrun",
              province, district, aktif, created_at AS "createdAt", ilan_no::int AS "ilanNo", telefon,
              satildi_at AS "satildiAt", goruntulenme, crop_id AS "cropId", miktar_kg AS "miktarKg"
       FROM pazar_ilanlar WHERE sahip_id = $1 ORDER BY created_at`,
      [userId],
    ),
    favorilerim: await q.query(
      `SELECT ilan_id AS "ilanId", created_at AS "createdAt" FROM pazar_favoriler WHERE user_id = $1
       ORDER BY created_at`,
      [userId],
    ),
    kayitliAramalar: await q.query(
      `SELECT kategori, kelime, il, ilce, durum_urun AS "durumUrun", fiyat_min::float8 AS "fiyatMin",
              fiyat_max::float8 AS "fiyatMax", bildirim, created_at AS "createdAt"
       FROM pazar_aramalar WHERE user_id = $1 ORDER BY created_at`,
      [userId],
    ),
    // Engellenen kişinin kimliği değil, yalnız engelleme zamanı (üçüncü kişinin verisi).
    engellemelerim: await q.query(
      `SELECT created_at AS "createdAt" FROM pazar_engeller WHERE engelleyen = $1 ORDER BY created_at`,
      [userId],
    ),
    sohbetler: await q.query(
      `SELECT id, talep_id AS "talepId", ilan_id AS "ilanId",
              CASE WHEN alici_id = $1 THEN 'alici' ELSE 'satici' END AS "rolum",
              anlasma_fiyat::float8 AS "anlasmaFiyat", anlasma_miktar AS "anlasmaMiktar",
              anlasma_at AS "anlasmaAt", created_at AS "createdAt"
       FROM pazar_sohbetler WHERE $1 IN (alici_id, satici_id) ORDER BY created_at`,
      [userId],
    ),
    gonderdigimMesajlar: await q.query(
      `SELECT sohbet_id AS "sohbetId", metin, teklif_fiyat::float8 AS "teklifFiyat",
              teklif_miktar AS "teklifMiktar", created_at AS "createdAt"
       FROM pazar_mesajlar WHERE gonderen_id = $1 ORDER BY id`,
      [userId],
    ),
    verdigimPuanlar: await q.query(
      `SELECT sohbet_id AS "sohbetId", puan, yorum, created_at AS "createdAt"
       FROM pazar_puanlar WHERE veren_id = $1 ORDER BY created_at`,
      [userId],
    ),
    verdigimSikayetler: await q.query(
      `SELECT hedef_tur AS "hedefTur", hedef_id AS "hedefId", neden, aciklama, durum, created_at AS "createdAt"
       FROM pazar_sikayetler WHERE sikayet_eden = $1 ORDER BY created_at`,
      [userId],
    ),
    aldigimPuanlar: await q.query(
      `SELECT puan, yorum, created_at AS "createdAt" FROM pazar_puanlar WHERE alan_id = $1 ORDER BY created_at`,
      [userId],
    ),
  };
}
