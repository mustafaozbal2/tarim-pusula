/**
 * Buğday verimi karşılaştırması (kg/hektar). Kaynak: TÜİK (2022), "Türkiye Tarımsal Üretim
 * İstatistikleri" (eski proje arşivi, Üretim İstatistikleri). Rakamlar kaynakta yazdığı gibidir.
 */
export const WHEAT_YIELD = {
  source: 'TÜİK (2022), Türkiye Tarımsal Üretim İstatistikleri',
  rows: [
    { label: 'Fransa', kgPerHa: 7599.2 },
    { label: 'Almanya', kgPerHa: 7328.3 },
    { label: 'AB ortalaması', kgPerHa: 5342.4 },
    { label: 'Türkiye', kgPerHa: 2669.5 },
  ],
} as const;

/** kg/hektar -> kg/dekar (1 hektar = 10 dekar). */
export const perDecare = (kgPerHa: number) => kgPerHa / 10;
