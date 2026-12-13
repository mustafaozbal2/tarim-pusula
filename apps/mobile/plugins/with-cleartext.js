/* eslint-disable */
// Android 9+ varsayılan olarak http:// trafiğini engeller. Demo sunucusu yerel ağda http ile çalıştığından
// manifest'e usesCleartextTraffic=true yazılır. Yalnız derleme adresi http:// ise açılır; https derlemelerinde kapalıdır.
const { withAndroidManifest } = require('expo/config-plugins');

module.exports = function withCleartext(config) {
  if (process.env.EXPO_PUBLIC_PLAY === '1') return config; // Play sürümü: with-play.js https zorlar
  const http = (process.env.EXPO_PUBLIC_API_URL ?? '').startsWith('http://');
  return withAndroidManifest(config, (cfg) => {
    const app = cfg.modResults.manifest.application?.[0];
    if (app) app.$['android:usesCleartextTraffic'] = String(http);
    return cfg;
  });
};
