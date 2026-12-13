import type { TodayDto } from '../api/client';
import { frostCardModel, waterNeedText, weatherText } from './model';

export interface NotificationRow {
  id: string;
  /** ISO tarih (satırdaki gg/aa/yyyy kutusu). */
  date: string;
  title: string;
  tone: 'normal' | 'warning';
}

/**
 * Bildirimler sekmesi satırları. Yalnız sunucunun ürettiği olgulardan türetilir; uzman onayı olmayan
 * veri uyarı satırı üretmez (değişmez kural 1) ve satır olarak da gösterilmez.
 */
export function buildNotifications(today: TodayDto): NotificationRow[] {
  const date = today.generatedAt;
  const rows: NotificationRow[] = [];
  const frost = frostCardModel(today.frost);
  // Bildirim yalnız işe yarayan olgudan çıkar: don yalnız uyarı/izleme düzeyindeyse (sakin "bilgi yok" satırı
  // bildirim değildir), su ihtiyacı, yağış ve günün tek satırlık hava özeti (13.12, Mustafa: "çocuk işi gibi").
  if (frost.kind === 'warning' || frost.kind === 'watch') {
    rows.push({ id: 'don', date, title: frost.title, tone: 'warning' });
  }
  const water = waterNeedText(today.waterNeed);
  if (water) {
    rows.push({ id: 'su', date, title: `Bitkinin bugünkü su ihtiyacı ${water}`, tone: 'normal' });
  }
  const d = today.weather.today;
  rows.push({
    id: 'hava',
    date,
    title: `${weatherText(today.weather.current?.weatherCode)}. En düşük ${Math.round(d.tMinC)}°, en yüksek ${Math.round(d.tMaxC)}°`,
    tone: 'normal',
  });
  if (d.precipMm !== null && d.precipMm > 0) {
    rows.push({
      id: 'yagis',
      date,
      title: `Tarlanın olduğu yerde yağış var (${d.precipMm.toLocaleString('tr-TR', {
        maximumFractionDigits: 1,
      })} mm)`,
      tone: 'normal',
    });
  }
  return rows;
}
