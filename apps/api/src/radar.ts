import { Controller, Get, Inject, Query } from '@nestjs/common';
import {
  RADAR_ESIK,
  RADAR_KAYNAK,
  RADAR_KATALOGU,
  radarDegerlendir,
  radarSorunu,
  urunGrubu,
  urunSorunlari,
  type RadarSayim,
  type RadarUyari,
} from '@tarim/agro-core';
import { z } from 'zod';
import { Me, parse } from './auth/access';
import { PLACES } from './controllers.g2';
import { DataService } from './data.service';
import type { Principal, Queryable } from './db/db';
import type { Places } from './places';
import { CLOCK } from './weather/tokens';

/**
 * Hastalık ve Zararlı Radarı (G37). Fotoğraflı teşhis kişisiz olarak `teshis_kayitlari`na yazılır; burada ilçe
 * bazında sayılır ve agro-core `radarDegerlendir` eşiğini geçenler uyarı olur. Hiçbir uç kişi, tarla ya da
 * fotoğraf döndürmez; yalnız sayılar. Türkiye görünümünde en az 3 farklı çiftçi olmayan satır gösterilmez.
 */

interface Bolge {
  il: string;
  ilce: string | null;
  cropId: string | null;
}

/** Kullanıcının tarlalarının il/ilçesi (konumdan tamamlanır). Ürün eşleşen tarla öne alınır. */
export async function kullaniciBolgeleri(
  q: Queryable,
  userId: string,
  places: Places | undefined,
): Promise<Bolge[]> {
  const tarlalar = await q.query<{
    province: string | null;
    district: string | null;
    lat: number | null;
    lon: number | null;
    cropId: string | null;
  }>(
    `SELECT province, district, lat, lon, crop_id AS "cropId" FROM fields WHERE owner_id = $1 ORDER BY created_at`,
    [userId],
  );
  const out: Bolge[] = [];
  for (const f of tarlalar) {
    let il = f.province;
    let ilce = f.district;
    if ((!il || !ilce) && f.lat !== null && f.lon !== null && places) {
      const y = places.nearest(f.lat, f.lon);
      if (y) {
        il = il ?? y.province;
        ilce = ilce ?? y.district;
      }
    }
    if (il) out.push({ il, ilce: ilce ?? null, cropId: f.cropId });
  }
  return out;
}

/**
 * Fotoğraflı teşhisi radara yazar. Kod katalogda yoksa, güven eşiğin altındaysa ya da kullanıcının konumu
 * bilinmiyorsa yazmaz. Bölge: ürünü eşleşen tarla, yoksa ilk tarla. Sistem bağlamında çağrılır.
 */
export async function teshisKaydet(
  q: Queryable,
  places: Places | undefined,
  g: { userId: string; kod: string | null | undefined; urun?: string | null; guven: number | null },
): Promise<boolean> {
  const sorun = radarSorunu(g.kod);
  if (!sorun || g.guven === null || g.guven < RADAR_ESIK.enAzGuven) return false;
  const bolgeler = await kullaniciBolgeleri(q, g.userId, places);
  if (!bolgeler.length) return false;
  const grup = urunGrubu(g.urun ?? null);
  const b =
    bolgeler.find((x) => grup && urunGrubu(x.cropId) === grup) ??
    bolgeler.find((x) => sorun.gruplar.includes(urunGrubu(x.cropId) ?? '')) ??
    bolgeler[0]!;
  // Aynı kişinin aynı gün aynı sorun için ikinci fotoğrafı sayımı şişirmesin.
  const var_ = await q.query(
    `SELECT 1 FROM teshis_kayitlari WHERE user_id = $1 AND hastalik = $2 AND created_at > now() - interval '1 day'`,
    [g.userId, sorun.kod],
  );
  if (var_.length) return false;
  await q.query(
    `INSERT INTO teshis_kayitlari(user_id, hastalik, crop_id, province, district, guven) VALUES ($1,$2,$3,$4,$5,$6)`,
    [g.userId, sorun.kod, b.cropId ?? g.urun ?? null, b.il, b.ilce, g.guven],
  );
  return true;
}

/** Pencere içi ilçe + sorun sayımları (ve bir önceki pencere). `il` verilirse yalnız o il. */
export async function radarSayimlari(
  q: Queryable,
  now: Date,
  gun: number = RADAR_ESIK.pencereGun,
  il?: string | null,
): Promise<RadarSayim[]> {
  const rows = await q.query<{
    il: string;
    ilce: string | null;
    kod: string;
    kayit: number;
    ciftci: number;
    onceki: number;
    son: string;
  }>(
    `SELECT province AS il, district AS ilce, hastalik AS kod,
       count(*) FILTER (WHERE created_at > $1::timestamptz - make_interval(days => $2))::int AS kayit,
       count(DISTINCT user_id) FILTER (WHERE created_at > $1::timestamptz - make_interval(days => $2))::int AS ciftci,
       count(*) FILTER (WHERE created_at <= $1::timestamptz - make_interval(days => $2))::int AS onceki,
       max(created_at)::date::text AS son
     FROM teshis_kayitlari
     WHERE created_at > $1::timestamptz - make_interval(days => $2 * 2) AND created_at <= $1::timestamptz
       AND guven >= $3 AND ($4::text IS NULL OR lower(province) = lower($4::text))
     GROUP BY province, district, hastalik`,
    [now, gun, RADAR_ESIK.enAzGuven, il ?? null],
  );
  return rows
    .filter((r) => r.kayit > 0)
    .map((r) => ({
      il: r.il,
      ilce: r.ilce,
      kod: r.kod,
      kayit: r.kayit,
      ciftci: r.ciftci,
      oncekiKayit: r.onceki,
      sonTarih: r.son,
    }));
}

export interface RadarSatiri {
  il: string;
  ilce: string | null;
  kod: string;
  ad: string;
  bilimsel: string;
  tur: string;
  seviye: 'yuksek' | 'dikkat' | 'izleniyor';
  artiyor: boolean;
  kayit: number;
  ciftci: number;
  sonTarih: string;
  belirtiler: readonly string[];
  onlemler: readonly string[];
  /** Kullanıcının tarlasıyla aynı ilçe mi (bölge görünümü). */
  yakin: boolean;
  /** Kullanıcının ürünlerinden birini etkiliyor mu. */
  urunumu: boolean;
}

function satir(
  u: RadarUyari | (RadarSayim & { seviye: 'izleniyor' }),
  bolgeler: Bolge[],
): RadarSatiri {
  const s = radarSorunu(u.kod)!;
  const gruplar = new Set(bolgeler.map((b) => urunGrubu(b.cropId)).filter(Boolean));
  return {
    il: u.il,
    ilce: u.ilce,
    kod: u.kod,
    ad: s.ad,
    bilimsel: s.bilimsel,
    tur: s.tur,
    seviye: u.seviye,
    artiyor: 'artiyor' in u ? u.artiyor : u.kayit > u.oncekiKayit,
    kayit: u.kayit,
    ciftci: u.ciftci,
    sonTarih: u.sonTarih,
    belirtiler: s.belirtiler,
    onlemler: s.onlemler,
    yakin: bolgeler.some(
      (b) =>
        b.il.toLocaleLowerCase('tr') === u.il.toLocaleLowerCase('tr') &&
        !!b.ilce &&
        b.ilce.toLocaleLowerCase('tr') === (u.ilce ?? '').toLocaleLowerCase('tr'),
    ),
    urunumu: s.gruplar.some((g) => gruplar.has(g)),
  };
}

const sorguSema = z.object({ kapsam: z.enum(['bolge', 'turkiye']).default('bolge') });

@Controller('radar')
export class RadarController {
  constructor(
    @Inject(DataService) private readonly data: DataService,
    @Inject(PLACES) private readonly places: Places,
    @Inject(CLOCK) private readonly now: () => Date,
  ) {}

  /** Katalog: sorunlar, belirtiler, önlemler ve kaynak (ürün verilirse süzülür). */
  @Get('katalog')
  katalog(@Query('urun') urun?: string) {
    return {
      kaynak: RADAR_KAYNAK,
      sorunlar: urun ? urunSorunlari(urun) : RADAR_KATALOGU,
    };
  }

  /**
   * Bölge görünümü: kullanıcının tarlalarının illerindeki uyarılar (yakın = aynı ilçe) ve eşiğin altında olup
   * izlenen artışlar. Türkiye görünümü: tüm uyarılar + il bazında son 30 günün en sık sorunları.
   */
  @Get()
  async radar(@Me() me: Principal, @Query() sorgu: unknown) {
    const { kapsam } = parse(sorguSema, sorgu);
    const now = this.now();
    const bolgeler = await this.data.system((q) => kullaniciBolgeleri(q, me.userId, this.places));
    const ortak = {
      kapsam,
      guncel: now.toISOString(),
      kaynak: RADAR_KAYNAK,
      esik: {
        gun: RADAR_ESIK.pencereGun,
        kayit: RADAR_ESIK.enAzKayit,
        ciftci: RADAR_ESIK.enAzCiftci,
        guven: RADAR_ESIK.enAzGuven,
      },
      bolgeler: [
        ...new Map(bolgeler.map((b) => [`${b.il}|${b.ilce}`, { il: b.il, ilce: b.ilce }])).values(),
      ],
    };

    if (kapsam === 'bolge') {
      const iller = [...new Set(bolgeler.map((b) => b.il))];
      const sayimlar = (
        await Promise.all(
          iller.map((il) => this.data.system((q) => radarSayimlari(q, now, undefined, il))),
        )
      ).flat();
      const uyarilar = radarDegerlendir(sayimlar).map((u) => satir(u, bolgeler));
      const uyariAnahtar = new Set(uyarilar.map((u) => `${u.il}|${u.ilce}|${u.kod}`));
      // Eşik altı ama en az 2 farklı çiftçi: "izleniyor" (uyarı değil, bilgi). Tek kişilik kayıt gösterilmez.
      const izlenen = sayimlar
        .filter(
          (s) =>
            !uyariAnahtar.has(`${s.il}|${s.ilce}|${s.kod}`) && s.ciftci >= 2 && radarSorunu(s.kod),
        )
        .map((s) => satir({ ...s, seviye: 'izleniyor' as const }, bolgeler))
        .sort((a, b) => Number(b.yakin) - Number(a.yakin) || b.ciftci - a.ciftci);
      return {
        ...ortak,
        uyarilar: uyarilar.sort((a, b) => Number(b.yakin) - Number(a.yakin)),
        izlenen,
        not: bolgeler.length
          ? null
          : 'Bölgenizdeki riskleri görmek için konumlu bir arazi ekleyin.',
      };
    }

    const tum = await this.data.system((q) => radarSayimlari(q, now));
    const uyarilar = radarDegerlendir(tum).map((u) => satir(u, bolgeler));
    // İl özeti: son 30 gün, sorun başına; gizlilik için en az 3 farklı çiftçi.
    const ay = await this.data.system((q) => radarSayimlari(q, now, 30));
    const ilMap = new Map<
      string,
      { il: string; sorunlar: Map<string, { kayit: number; ciftci: number }> }
    >();
    for (const s of ay) {
      if (!radarSorunu(s.kod)) continue;
      const k = s.il.toLocaleLowerCase('tr');
      const e = ilMap.get(k) ?? { il: s.il, sorunlar: new Map() };
      const v = e.sorunlar.get(s.kod) ?? { kayit: 0, ciftci: 0 };
      // İlçe sayımları toplanır; farklı ilçelerdeki çiftçiler farklı kişilerdir (tarla başına tek ilçe).
      e.sorunlar.set(s.kod, { kayit: v.kayit + s.kayit, ciftci: v.ciftci + s.ciftci });
      ilMap.set(k, e);
    }
    const iller = [...ilMap.values()]
      .map((e) => ({
        il: e.il,
        sorunlar: [...e.sorunlar.entries()]
          .filter(([, v]) => v.ciftci >= RADAR_ESIK.gizlilikCiftci)
          .map(([kod, v]) => ({ kod, ad: radarSorunu(kod)!.ad, ...v }))
          .sort((a, b) => b.ciftci - a.ciftci)
          .slice(0, 5),
      }))
      .filter((e) => e.sorunlar.length)
      .sort((a, b) => b.sorunlar[0]!.ciftci - a.sorunlar[0]!.ciftci);
    return { ...ortak, uyarilar, iller, izlenen: [], not: null };
  }
}

/**
 * Bildirim hedefleri: uyarı ilindeki, etkilenen ürün grubundan tarlası olan ve telefonu kayıtlı çiftçiler.
 * Aynı ilçe önce gelir; bildirim metni yakın/uzak ayrımı yapmaz (il geneli uyarı).
 */
export async function radarHedefleri(
  q: Queryable,
  u: RadarUyari,
  anahtar: string,
): Promise<string[]> {
  // Bu hafta bu uyarıyı almış olan atlanır (her taramada kuyruğa yeniden yazılmasın).
  const rows = await q.query<{ u: string; crop: string | null }>(
    `SELECT DISTINCT f.owner_id AS u, f.crop_id AS crop FROM fields f
     WHERE lower(f.province) = lower($1)
       AND EXISTS (SELECT 1 FROM push_tokens t WHERE t.user_id = f.owner_id)
       AND NOT EXISTS (SELECT 1 FROM notification_log n WHERE n.user_id = f.owner_id AND n.dedupe_key = $2)`,
    [u.il, anahtar],
  );
  return [
    ...new Set(
      rows.filter((r) => u.sorun.gruplar.includes(urunGrubu(r.crop) ?? '')).map((r) => r.u),
    ),
  ];
}
