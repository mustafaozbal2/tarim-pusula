// app.json üzerine: Firebase (Android telefon bildirimi, FCM) dosyası varsa derlemeye eklenir.
// EAS derlemesinde dosya ortam değişkeninden (GOOGLE_SERVICES_JSON, dosya türü) gelir; yerelde
// apps/pazar/google-services.json. Dosya repoya girmez (.gitignore).
const { existsSync, readFileSync } = require('node:fs');
const { isAbsolute, join } = require('node:path');

module.exports = ({ config }) => {
  const file =
    process.env.GOOGLE_SERVICES_JSON ||
    (existsSync(join(__dirname, 'google-services.json')) ? './google-services.json' : undefined);
  if (!file) {
    // Telefona kurulacak paket bildirimsiz çıkmasın: EAS derlemesi burada durur.
    if (process.env.EAS_BUILD === 'true')
      throw new Error(
        'Pusula Pazar: google-services.json yok; EAS ortam değişkeni GOOGLE_SERVICES_JSON gerekli.',
      );
    return config;
  }
  const paket = config.android.package;
  const tam = isAbsolute(file) ? file : join(__dirname, file);
  if (!readFileSync(tam, 'utf8').includes(`"${paket}"`))
    throw new Error(`Pusula Pazar: google-services.json içinde ${paket} uygulaması yok.`);
  return { ...config, android: { ...config.android, googleServicesFile: file } };
};
