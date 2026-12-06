// Sahte IoT cihazı: gerçek ESP32 yokken uçtan uca deneme. Toprak nemi, toprak ve hava sıcaklığı üretir,
// cihaza özel sırla HMAC-SHA256 imzalayıp POST /iot/olcum'a gönderir.
//
// Kullanım (sır yalnız ortam değişkeninden okunur, ekrana yazılmaz):
//   $env:IOT_API="https://tarim-pusula-api.onrender.com"; $env:IOT_CIHAZ="<cihaz kimliği>"; $env:IOT_SIR="<sır>"
//   node scripts/iot-sahte-cihaz.mjs [--kez 10] [--aralik 60] [--nem 0.22]
// Cihaz kimliği ve sır: uygulamada Cihazlar > nem sensörü > "Cihaz anahtarı oluştur" (bir kez gösterilir).
import { createHmac } from 'node:crypto';

const arg = (ad, varsayilan) => {
  const i = process.argv.indexOf(`--${ad}`);
  return i > 0 ? Number(process.argv[i + 1]) : varsayilan;
};
const API = (process.env.IOT_API ?? 'http://127.0.0.1:8210').replace(/\/$/, '');
const CIHAZ = process.env.IOT_CIHAZ;
const SIR = process.env.IOT_SIR;
if (!CIHAZ || !SIR) {
  console.error('IOT_CIHAZ ve IOT_SIR ortam değişkenleri gerekli.');
  process.exit(1);
}
const KEZ = arg('kez', 1);
const ARALIK = arg('aralik', 60);
let nem = arg('nem', 0.24);

// Sunucudaki imzaMetni ile birebir aynı (apps/api/src/iot.ts).
const imzaMetni = (cihaz, zaman, olcumler) =>
  [cihaz, String(zaman), ...olcumler.map((o) => `${o.at}|${o.metric}|${String(o.value)}`)].join('\n');

for (let i = 0; i < KEZ; i++) {
  const simdi = new Date();
  const saat = simdi.getUTCHours() + 3;
  const hava = Math.round((14 + 8 * Math.sin(((saat - 9) / 24) * 2 * Math.PI)) * 10) / 10;
  nem = Math.max(0.05, Math.round((nem - 0.002 + (Math.random() - 0.5) * 0.002) * 1000) / 1000);
  const at = simdi.toISOString();
  const olcumler = [
    { at, metric: 'soil-moisture', value: nem },
    { at, metric: 'soil-temp', value: Math.round((hava - 2) * 10) / 10 },
    { at, metric: 'air-temp', value: hava },
  ];
  const zaman = Date.now();
  const imza = createHmac('sha256', SIR).update(imzaMetni(CIHAZ, zaman, olcumler)).digest('hex');
  const r = await fetch(`${API}/iot/olcum`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-cihaz': CIHAZ,
      'x-zaman': String(zaman),
      'x-imza': imza,
    },
    body: JSON.stringify({ olcumler }),
  });
  console.log(`${at} nem=${nem} hava=${hava}°C -> ${r.status} ${await r.text()}`);
  if (i < KEZ - 1) await new Promise((ok) => setTimeout(ok, ARALIK * 1000));
}
