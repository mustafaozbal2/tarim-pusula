/* eslint-disable */
// expo-gl'in GLView sınıfı TextureView'dan türer; expo-modules-core'un R8 koruma kuralı yalnız ExpoView'ları
// kapsadığı için kurucusu silinir ve Hava sayfası açılınca bütün uygulama boş ekrana düşer ("Didn't find a
// correct constructor for class ..."). Kural burada eklenir.
const { withDangerousMod } = require('expo/config-plugins');
const fs = require('fs');
const path = require('path');

const KURAL = `
# with-gl-koruma
-keep class expo.modules.gl.** { *; }
`;

module.exports = function withGlKoruma(config) {
  return withDangerousMod(config, [
    'android',
    (cfg) => {
      const dosya = path.join(cfg.modRequest.platformProjectRoot, 'app', 'proguard-rules.pro');
      const eski = fs.existsSync(dosya) ? fs.readFileSync(dosya, 'utf8') : '';
      if (!eski.includes('with-gl-koruma')) fs.writeFileSync(dosya, eski + KURAL);
      return cfg;
    },
  ]);
};
