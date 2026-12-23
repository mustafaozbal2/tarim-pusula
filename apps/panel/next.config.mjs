const securityHeaders = [
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Referrer-Policy', value: 'no-referrer' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
  { key: 'Strict-Transport-Security', value: 'max-age=31536000; includeSubDomains' },
];

/* global process */
// Ücretsiz statik barındırma: PANEL_STATIK=1 ile sunucusuz dosya çıktısı (apps/panel/out). Başlıkları barındırıcı verir
// (docs/PANEL_YAYIN.md), çünkü statik çıktıda headers() çalışmaz.
const statik = process.env.PANEL_STATIK === '1';
/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Demo derlemesi ayrı klasöre yazılır (test derlemesini bozmaz).
  distDir: process.env.NEXT_DIST_DIR || '.next',
  poweredByHeader: false,
  transpilePackages: ['@tarim/schemas'],
  ...(statik
    ? { output: 'export', trailingSlash: true }
    : {
        async headers() {
          return [{ source: '/:path*', headers: securityHeaders }];
        },
      }),
};
export default nextConfig;
