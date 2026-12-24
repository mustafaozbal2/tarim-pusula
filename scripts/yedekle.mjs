// Canlı veritabanının yedeği (kişisel veri içerir: .yedek/ repoya girmez, kimseyle paylaşılmaz).
//   Yedek al : node scripts/yedekle.mjs
//   Geri yükle: node scripts/yedekle.mjs --geri .yedek/<dosya>.json.gz <hedef postgres adresi>
// Geri yükleme yalnız göçleri uygulanmış BOŞ veritabanına yapılır (users doluysa durur).
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';
import { gunzipSync, gzipSync } from 'node:zlib';

const kok = resolve(import.meta.dirname, '..');
const pg = createRequire(join(kok, 'apps/api/package.json'))('pg');
const ad = (s) => '"' + s.replaceAll('"', '""') + '"';

/** public tabloları ve yazılabilir (üretilmeyen) sütunları. */
const TABLOLAR = `
  SELECT c.relname AS tablo, array_agg(a.attname::text ORDER BY a.attnum) AS sutunlar
  FROM pg_class c JOIN pg_attribute a ON a.attrelid = c.oid AND a.attnum > 0 AND NOT a.attisdropped
  WHERE c.relnamespace = 'public'::regnamespace AND c.relkind = 'r' AND a.attgenerated = ''
    AND NOT EXISTS (SELECT 1 FROM pg_depend d WHERE d.objid = c.oid AND d.deptype = 'e')
  GROUP BY c.relname ORDER BY c.relname`;

async function baglan(adres) {
  const c = new pg.Client({ connectionString: adres, connectionTimeoutMillis: 20_000 });
  await c.connect();
  return c;
}

async function yedekle() {
  const env = readFileSync(join(kok, '.env'), 'utf8');
  const adres = /^NEON_EU_DATABASE_URL=["']?([^"'\r\n]+)/m.exec(env)?.[1];
  if (!adres) throw new Error('.env içinde NEON_EU_DATABASE_URL yok');
  const c = await baglan(adres);
  try {
    // Tek anlık görüntü: yedek sürerken gelen kayıtlar tabloları birbirinden koparmasın.
    await c.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
    const tablolar = [];
    for (const { tablo, sutunlar } of (await c.query(TABLOLAR)).rows) {
      const r = await c.query(`SELECT coalesce(json_agg(t), '[]')::text AS j FROM ${ad(tablo)} t`);
      tablolar.push({ tablo, sutunlar, veri: r.rows[0].j, n: JSON.parse(r.rows[0].j).length });
    }
    await c.query('COMMIT');
    const klasor = join(kok, '.yedek');
    mkdirSync(klasor, { recursive: true });
    const dosya = join(klasor, `${new Date().toISOString().replace(/[:.]/g, '-')}.json.gz`);
    writeFileSync(dosya, gzipSync(JSON.stringify({ surum: 1, tablolar })), { flag: 'wx' });
    const satir = tablolar.reduce((t, x) => t + x.n, 0);
    const kisi = tablolar.find((x) => x.tablo === 'users')?.n ?? 0;
    console.log(`yedek tamam: ${dosya}\n${tablolar.length} tablo, ${satir} satır, ${kisi} kullanıcı`);
  } finally {
    await c.end();
  }
}

async function geriYukle(dosya, adres) {
  const { tablolar } = JSON.parse(gunzipSync(readFileSync(dosya)).toString('utf8'));
  const c = await baglan(adres);
  try {
    await c.query('BEGIN');
    if ((await c.query('SELECT 1 FROM users LIMIT 1')).rowCount)
      throw new Error('Hedefte kullanıcı var; dolu veritabanının üstüne yazılmaz.');
    await c.query('SET LOCAL session_replication_role = replica'); // tetikleyici ve yabancı anahtar sırası beklemesin
    for (const { tablo } of tablolar) await c.query(`DELETE FROM ${ad(tablo)}`);
    for (const { tablo, sutunlar, veri, n } of tablolar) {
      const s = sutunlar.map(ad).join(', ');
      const r = await c.query(
        `INSERT INTO ${ad(tablo)} (${s}) OVERRIDING SYSTEM VALUE
         SELECT ${s} FROM json_populate_recordset(NULL::${ad(tablo)}, $1::json)`,
        [veri],
      );
      if (r.rowCount !== n) throw new Error(`${tablo}: ${n} satır beklenirken ${r.rowCount} yazıldı`);
    }
    // Sayaçlar en büyük numaradan devam etsin.
    const sayac = await c.query(`
      SELECT c.relname AS tablo, a.attname AS sutun, pg_get_serial_sequence(quote_ident(c.relname), a.attname) AS sira
      FROM pg_class c JOIN pg_attribute a ON a.attrelid = c.oid AND a.attnum > 0 AND NOT a.attisdropped
      WHERE c.relnamespace = 'public'::regnamespace AND c.relkind = 'r'
        AND pg_get_serial_sequence(quote_ident(c.relname), a.attname) IS NOT NULL`);
    for (const { tablo, sutun, sira } of sayac.rows)
      await c.query(
        `SELECT setval($1, coalesce(max(${ad(sutun)}), 0) + 1, false) FROM ${ad(tablo)}`,
        [sira],
      );
    await c.query('COMMIT');
    console.log(`geri yüklendi: ${tablolar.length} tablo`);
  } catch (e) {
    await c.query('ROLLBACK').catch(() => {});
    throw e;
  } finally {
    await c.end();
  }
}

const [kip, dosya, adres] = process.argv.slice(2);
if (kip === '--geri') {
  if (!dosya || !adres) throw new Error('Kullanım: --geri <dosya> <hedef adres>');
  await geriYukle(dosya, adres);
} else await yedekle();
