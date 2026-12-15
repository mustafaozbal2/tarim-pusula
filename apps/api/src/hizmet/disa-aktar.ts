import type { Queryable } from '../db/db';

/**
 * KVKK taşınabilirlik: kullanıcının "Arazime Bakan" verisi. Kendi kartı, kendi açtığı iletişim kayıtları,
 * verdiği puanlar ve aldığı puanların değeri (verenin kimliği olmadan).
 */
export async function hizmetDisaAktar(q: Queryable, userId: string) {
  return {
    kart:
      (
        await q.query(
          `SELECT ad, telefon, isler, ekipman, aciklama, lat, lon, il, ilce, koy, yaricap_km AS "yaricapKm",
                  aktif, created_at AS "createdAt", updated_at AS "updatedAt"
             FROM hizmet_kartlari WHERE user_id = $1`,
          [userId],
        )
      )[0] ?? null,
    iletisimlerim: await q.query(
      `SELECT hizmet_user AS "hizmetVeren", field_id AS "fieldId", is_turu AS "is", created_at AS "createdAt"
         FROM hizmet_iletisim WHERE isteyen = $1 ORDER BY created_at`,
      [userId],
    ),
    verdigimPuanlar: await q.query(
      `SELECT hizmet_user AS "hizmetVeren", puan, yorum, updated_at AS "tarih"
         FROM hizmet_puanlari WHERE puanlayan = $1 ORDER BY updated_at`,
      [userId],
    ),
    aldigimPuanlar: await q.query(
      `SELECT puan, yorum, updated_at AS "tarih" FROM hizmet_puanlari WHERE hizmet_user = $1 ORDER BY updated_at`,
      [userId],
    ),
  };
}
