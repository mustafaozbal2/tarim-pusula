import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { randomBytes } from 'node:crypto';
import {
  Body,
  Controller,
  Get,
  Header,
  HttpCode,
  HttpException,
  HttpStatus,
  Inject,
  NotFoundException,
  Param,
  Post,
  Query,
  StreamableFile,
} from '@nestjs/common';
import { parseCsv } from '@tarim/agro-core';
import { z } from 'zod';
import { Me, parse, Public } from '../auth/access';
import { DataService } from '../data.service';
import type { Principal } from '../db/db';
import { DEFAULT_DATA_DIR } from '../places';

/** Statik tanıtım sitesi: indirme bağlantıları ve paylaşım kartı görselleri buradadır. */
export const SITE_URL = (process.env['SITE_URL'] ?? 'https://tarimpusula.onrender.com').replace(
  /\/+$/,
  '',
);
/** Paylaşım bağlantısının kökü (bu API). */
export const PAYLAS_URL = (
  process.env['PUBLIC_API_URL'] ?? 'https://tarim-pusula-api.onrender.com'
).replace(/\/+$/, '');
/** Kişi başına günlük paylaşım kartı sınırı (kötüye kullanım olmasın). */
export const PAYLAS_GUNLUK = 60;

const paylasSema = z.discriminatedUnion('tur', [
  z.object({ tur: z.literal('ilan'), id: z.string().uuid() }),
  z.object({ tur: z.literal('kiralik'), id: z.string().uuid() }),
  z.object({ tur: z.literal('duyuru'), id: z.string().uuid() }),
  z.object({
    tur: z.literal('uyari'),
    baslik: z.string().trim().min(2).max(120),
    metin: z.string().trim().max(600),
    kaynak: z.string().trim().max(200).nullish(),
  }),
]);

const tl = (n: number) => `${Math.round(n).toLocaleString('tr-TR')} TL`;
const kac = (s: string) =>
  s.replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!,
  );

interface Kart {
  tur: 'ilan' | 'kiralik' | 'duyuru' | 'uyari';
  hedef: string | null;
  baslik: string;
  metin: string;
  kaynak: string | null;
}

/** Hangi uygulamanın adıyla paylaşılır: ilan Pusula Pazar, diğerleri Tarım Pusula. */
export function marka(tur: Kart['tur']) {
  return tur === 'ilan'
    ? {
        ad: 'Pusula Pazar',
        gorsel: `${SITE_URL}/img/og-pazar.jpg`,
        apk: `${SITE_URL}/pusula-pazar.apk`,
      }
    : tur === 'uyari'
      ? {
          ad: 'Tarım Pusula',
          gorsel: `${SITE_URL}/img/og-uyari.jpg`,
          apk: `${SITE_URL}/tarim-pusula.apk`,
        }
      : {
          ad: 'Tarım Pusula',
          gorsel: `${SITE_URL}/img/og.jpg`,
          apk: `${SITE_URL}/tarim-pusula.apk`,
        };
}

/**
 * WhatsApp ve benzeri uygulamalar için hazır mesaj: kalın başlık (*...*), içerik, kaynak ve bağlantı.
 * Bağlantı önizlemesinde uygulamanın adı ve görseli çıkar (sayfadaki Open Graph etiketleri).
 */
export function paylasimMesaji(k: Kart, url: string): string {
  const m = marka(k.tur);
  return [
    `*${k.baslik}*`,
    k.metin,
    k.kaynak ? `Kaynak: ${k.kaynak}` : null,
    '',
    `${m.ad} ile paylaşıldı: ${url}`,
  ]
    .filter((x) => x !== null)
    .join('\n');
}

/** Herkese açık paylaşım sayfası (Open Graph etiketli; telefon numarası, ad ya da konum içermez). */
export function paylasimSayfasi(k: Kart, url: string, gorsel: string): string {
  const m = marka(k.tur);
  const aciklama = k.metin.length > 190 ? k.metin.slice(0, 187) + '...' : k.metin;
  return `<!DOCTYPE html>
<html lang="tr"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${kac(k.baslik)} | ${m.ad}</title>
<meta property="og:site_name" content="${m.ad}">
<meta property="og:type" content="website">
<meta property="og:title" content="${kac(k.baslik)}">
<meta property="og:description" content="${kac(aciklama)}">
<meta property="og:image" content="${kac(gorsel)}">
<meta property="og:url" content="${kac(url)}">
<meta name="twitter:card" content="summary_large_image">
<meta name="robots" content="noindex">
<style>
body{margin:0;font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;background:#F3F6F4;color:#134F4A}
.ust{background:#134F4A;color:#fff;padding:14px 18px;font-weight:800;font-size:18px;letter-spacing:.2px}
.ust span{color:#E0A21A}
.kart{max-width:560px;margin:18px auto;background:#fff;border-radius:16px;padding:18px;box-shadow:0 4px 14px rgba(11,59,60,.12)}
h1{font-size:22px;margin:0 0 10px}
p{font-size:16px;line-height:1.5;white-space:pre-line;margin:0 0 10px;color:#24423F}
.kaynak{font-size:13px;color:#5B6B69}
img{width:100%;border-radius:12px;margin-bottom:12px}
a.dugme{display:block;text-align:center;background:#134F4A;color:#fff;text-decoration:none;padding:14px;border-radius:12px;font-weight:700;margin-top:14px}
a.ikinci{background:#fff;color:#134F4A;border:1.5px solid #134F4A}
.not{font-size:12px;color:#5B6B69;margin-top:12px}
</style></head><body>
<div class="ust">${m.ad === 'Pusula Pazar' ? 'Pusula <span>Pazar</span>' : 'Tarım <span>Pusula</span>'}</div>
<div class="kart">
${k.tur === 'ilan' ? `<img src="${kac(gorsel)}" alt="">` : ''}
<h1>${kac(k.baslik)}</h1>
<p>${kac(k.metin)}</p>
${k.kaynak ? `<div class="kaynak">Kaynak: ${kac(k.kaynak)}</div>` : ''}
<a class="dugme" href="${kac(m.apk)}">${m.ad} uygulamasını indir</a>
<a class="dugme ikinci" href="${kac(SITE_URL)}">Tarım Pusula'yı tanı</a>
${k.tur === 'ilan' || k.tur === 'kiralik' ? '<div class="not">Güvenli alışveriş: kapora göndermeyin, ürünü ya da araziyi yerinde görün, şüpheli ilanı uygulamadan bildirin.</div>' : ''}
</div></body></html>`;
}

interface Mudurluk {
  il: string;
  ilce: string;
  telefon: string;
  eposta: string;
  adres: string;
  kaynak: string;
  tarih: string;
}

const anahtar = (s: string) =>
  s.toLocaleLowerCase('tr').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/ı/g, 'i');

const csvOku = (dosya: string): Mudurluk[] => {
  if (!existsSync(dosya)) return [];
  const [, ...rows] = parseCsv(readFileSync(dosya, 'utf8'));
  return rows
    .filter((r) => r.length >= 7)
    .map(([il, ilce, telefon, eposta, adres, kaynak, tarih]) => ({
      il: il!,
      ilce: ilce!,
      telefon: telefon!,
      eposta: eposta!,
      adres: adres!,
      kaynak: kaynak!,
      tarih: tarih!,
    }));
};
let mudurlukler: { ilce: Mudurluk[]; il: Mudurluk[] } | null = null;
/**
 * data/ilce_mudurlukleri.csv ve data/il_mudurlukleri.csv (kaynak: il müdürlüklerinin resmî siteleri;
 * scripts/ilce_mudurlukleri.py). İlçe verilmezse ya da listede yoksa null.
 */
export function mudurlukBul(il: string, ilce: string | null, dataDir = DEFAULT_DATA_DIR) {
  mudurlukler ??= {
    ilce: csvOku(join(dataDir, 'ilce_mudurlukleri.csv')),
    il: csvOku(join(dataDir, 'il_mudurlukleri.csv')),
  };
  const i = anahtar(il);
  const c = ilce ? anahtar(ilce) : null;
  return (
    mudurlukler.ilce.find((m) => anahtar(m.il) === i && c !== null && anahtar(m.ilce) === c) ?? null
  );
}
/** İl müdürlüğünün kendi iletişimi (sitesinin alt bilgisinden). */
export function ilIletisim(il: string, dataDir = DEFAULT_DATA_DIR) {
  mudurlukBul(il, null, dataDir);
  return mudurlukler!.il.find((m) => anahtar(m.il) === anahtar(il)) ?? null;
}

let ilSiteleri: Map<string, { ad: string; site: string }> | null = null;
/** İl müdürlüğü resmî sitesi (data/resmi_kaynaklar.csv). */
export function ilMudurlugu(il: string, dataDir = DEFAULT_DATA_DIR) {
  if (!ilSiteleri) {
    const [, ...rows] = parseCsv(readFileSync(join(dataDir, 'resmi_kaynaklar.csv'), 'utf8'));
    ilSiteleri = new Map(
      rows
        .filter((r) => r[1] === 'il_mudurlugu' && r[2] && r[4])
        .map((r) => [anahtar(r[2]!), { ad: r[0]!, site: r[4]! }]),
    );
  }
  return ilSiteleri.get(anahtar(il)) ?? null;
}

const mudurlukSema = z.object({
  il: z.string().trim().min(2).max(40),
  ilce: z.string().trim().min(2).max(40).optional(),
});

/**
 * Paylaş düğmesi (G44): ilan, kiralık arazi, kurum duyurusu (destek, hibe) ya da uyarı (don, fırtına) için
 * kısa bağlantılı kart. İçerik sunucuda kaynağından okunur (ilan, kiralık, duyuru); uyarıda istemcinin
 * gösterdiği metin, kaynağıyla birlikte dondurulur. Sayfada kişisel veri yoktur.
 */
@Controller()
export class PaylasController {
  constructor(@Inject(DataService) private readonly data: DataService) {}

  @Post('paylas')
  @HttpCode(201)
  async olustur(@Me() me: Principal, @Body() body: unknown) {
    const b = parse(paylasSema, body);
    return this.data.system(async (q) => {
      let kart: Kart;
      if (b.tur === 'ilan') {
        const [i] = await q.query<{
          baslik: string;
          fiyat: number;
          il: string;
          ilce: string | null;
          no: number;
          durum: string;
          miktar: number | null;
        }>(
          `SELECT baslik, fiyat_tl::float8 AS fiyat, province AS il, district AS ilce, ilan_no::int AS no,
                  durum_urun AS durum, miktar_kg AS miktar
           FROM pazar_ilanlar WHERE id = $1 AND aktif AND satildi_at IS NULL`,
          [b.id],
        );
        if (!i) throw new NotFoundException('İlan bulunamadı');
        kart = {
          tur: 'ilan',
          hedef: b.id,
          baslik: i.baslik,
          metin: `${i.miktar ? `${tl(i.fiyat)}/kg · ${i.miktar.toLocaleString('tr-TR')} kg` : `${tl(i.fiyat)} · ${i.durum === 'sifir' ? 'Sıfır' : 'İkinci el'}`} · ${[i.ilce, i.il].filter(Boolean).join(', ')}\nİlan no: ${i.no}`,
          kaynak: null,
        };
      } else if (b.tur === 'kiralik') {
        const [k] = await q.query<{
          tur: string;
          dekar: number;
          fiyat: number | null;
          pay: number | null;
          il: string | null;
          ilce: string | null;
          koy: string | null;
          sure: number;
          no: number;
        }>(
          `SELECT tur, dekar, fiyat_tl_yil::float8 AS fiyat, sahip_pay AS pay, il, ilce, koy, sure_yil AS sure,
                  ilan_no::int AS no
           FROM arazi_kiralik WHERE id = $1 AND aktif`,
          [b.id],
        );
        if (!k) throw new NotFoundException('İlan bulunamadı');
        const yer = [k.koy, k.ilce, k.il].filter(Boolean).join(', ');
        kart = {
          tur: 'kiralik',
          hedef: b.id,
          baslik:
            `${k.tur === 'kira' ? 'Kiralık arazi' : 'Ortakçılığa arazi'}: ${k.dekar.toLocaleString('tr-TR')} dekar, ${k.ilce ?? k.il ?? ''}`.trim(),
          metin: `${k.tur === 'kira' ? `Yıllık ${tl(k.fiyat!)}` : `Ürünün %${k.pay} payı arazi sahibine`} · ${k.sure} yıl\n${yer}\nİlan no: ${k.no}`,
          kaynak: null,
        };
      } else if (b.tur === 'duyuru') {
        const [a] = await q.query<{ title: string; body: string; org: string; url: string | null }>(
          `SELECT title, body, source_org AS org, source_url AS url FROM announcements
           WHERE id = $1 AND (expires_at IS NULL OR expires_at > now())`,
          [b.id],
        );
        if (!a) throw new NotFoundException('Duyuru bulunamadı');
        kart = {
          tur: 'duyuru',
          hedef: b.id,
          baslik: a.title.slice(0, 120),
          metin: a.body.length > 400 ? a.body.slice(0, 397) + '...' : a.body,
          kaynak: [a.org, a.url].filter(Boolean).join(' · ').slice(0, 200),
        };
      } else {
        kart = {
          tur: 'uyari',
          hedef: null,
          baslik: b.baslik,
          metin: b.metin,
          kaynak: b.kaynak ?? null,
        };
      }
      // Aynı kişi aynı şeyi yeniden paylaşırsa aynı bağlantı (uyarıda metin aynıysa).
      const [eski] = await q.query<{ kod: string }>(
        `SELECT kod FROM paylasimlar WHERE user_id = $1 AND tur = $2 AND hedef_id IS NOT DISTINCT FROM $3
           AND baslik = $4 AND metin = $5 ORDER BY created_at DESC LIMIT 1`,
        [me.userId, kart.tur, kart.hedef, kart.baslik, kart.metin],
      );
      let kod = eski?.kod;
      if (!kod) {
        const [n] = await q.query<{ n: number }>(
          `SELECT count(*)::int AS n FROM paylasimlar WHERE user_id = $1 AND created_at > now() - interval '1 day'`,
          [me.userId],
        );
        if ((n?.n ?? 0) >= PAYLAS_GUNLUK)
          throw new HttpException(
            'Bugün çok fazla paylaşım yaptınız; yarın yeniden deneyin.',
            HttpStatus.TOO_MANY_REQUESTS,
          );
        kod = randomBytes(6).toString('base64url').replace(/[-_]/g, 'x').slice(0, 8);
        await q.query(
          `INSERT INTO paylasimlar(kod, user_id, tur, hedef_id, baslik, metin, kaynak) VALUES ($1,$2,$3,$4,$5,$6,$7)`,
          [kod, me.userId, kart.tur, kart.hedef, kart.baslik, kart.metin, kart.kaynak],
        );
      }
      const url = `${PAYLAS_URL}/p/${kod}`;
      return { kod, url, mesaj: paylasimMesaji(kart, url), baslik: kart.baslik };
    });
  }

  @Public()
  @Get('p/:kod')
  @Header('content-type', 'text/html; charset=utf-8')
  @Header('cache-control', 'public, max-age=300')
  async sayfa(@Param('kod') kod: string) {
    if (!/^[A-Za-z0-9]{8}$/.test(kod)) throw new NotFoundException();
    const [k] = await this.data.system((q) =>
      q.query<Kart & { kapak: boolean }>(
        `SELECT p.tur, p.hedef_id AS hedef, p.baslik, p.metin, p.kaynak,
                (p.tur = 'ilan' AND EXISTS (SELECT 1 FROM pazar_ilan_fotolar f JOIN pazar_ilanlar i ON i.id = f.ilan_id
                   WHERE f.ilan_id::text = p.hedef_id AND i.aktif)) AS kapak
         FROM paylasimlar p WHERE p.kod = $1`,
        [kod],
      ),
    );
    if (!k) throw new NotFoundException('Paylaşım bulunamadı');
    const url = `${PAYLAS_URL}/p/${kod}`;
    return paylasimSayfasi(k, url, k.kapak ? `${url}/gorsel` : marka(k.tur).gorsel);
  }

  /** İlan paylaşımının önizleme görseli: ilanın ilk fotoğrafı (ilan yayında ise). */
  @Public()
  @Get('p/:kod/gorsel')
  async gorsel(@Param('kod') kod: string) {
    if (!/^[A-Za-z0-9]{8}$/.test(kod)) throw new NotFoundException();
    const [f] = await this.data.system((q) =>
      q.query<{ mime: string; veri: Buffer | Uint8Array }>(
        `SELECT f.mime, f.veri FROM paylasimlar p
         JOIN pazar_ilanlar i ON i.id::text = p.hedef_id AND i.aktif
         JOIN pazar_ilan_fotolar f ON f.ilan_id = i.id
         WHERE p.kod = $1 AND p.tur = 'ilan' ORDER BY f.sira LIMIT 1`,
        [kod],
      ),
    );
    if (!f) throw new NotFoundException();
    return new StreamableFile(Buffer.from(f.veri), { type: f.mime, disposition: 'inline' });
  }

  /** İlçe Tarım ve Orman Müdürlüğü iletişimi; her zaman il müdürlüğünün resmî sitesi de döner. */
  @Get('ilce-mudurlugu')
  ilceMudurlugu(@Query() query: unknown) {
    const { il, ilce } = parse(mudurlukSema, query);
    const site = ilMudurlugu(il);
    const ic = ilIletisim(il);
    return {
      mudurluk: ilce ? mudurlukBul(il, ilce) : null,
      ilMudurlugu: site
        ? {
            ...site,
            telefon: ic?.telefon || null,
            eposta: ic?.eposta || null,
            adres: ic?.adres || null,
          }
        : null,
      // Bakanlık sitesinin her sayfasındaki "Acil numaralar" bölümünden.
      alo: {
        numara: '180',
        ad: 'Tarım İletişim Merkezi',
        kaynak: 'tarimorman.gov.tr, Acil numaralar',
      },
    };
  }
}
