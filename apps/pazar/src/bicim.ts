/** Saf biçim yardımcıları (birim testli). */

/** "0532 123 45 67", "5321234567", "+90 532..." → "+905321234567"; geçersizse null. */
export function telefon(raw: string): string | null {
  let d = raw.replace(/\D/g, '');
  if (d.startsWith('90')) d = d.slice(2);
  if (d.startsWith('0')) d = d.slice(1);
  return /^5\d{9}$/.test(d) ? `+90${d}` : null;
}

export function tl(n: number | null | undefined): string {
  if (n === null || n === undefined) return '-';
  return n.toLocaleString('tr-TR', { minimumFractionDigits: 0, maximumFractionDigits: 2 }) + ' TL';
}

export function kg(n: number): string {
  return n >= 1000
    ? `${(n / 1000).toLocaleString('tr-TR', { maximumFractionDigits: 2 })} ton`
    : `${n.toLocaleString('tr-TR', { maximumFractionDigits: 1 })} kg`;
}

/** "2026-12-05" → "5 Aralık"; bugün/yarın kısaltması. */
export function gun(iso: string, bugun: string): string {
  const fark = Math.round((Date.parse(iso.slice(0, 10)) - Date.parse(bugun)) / 86_400_000);
  if (fark === 0) return 'bugün';
  if (fark === 1) return 'yarın';
  const AY = [
    'Ocak',
    'Şubat',
    'Mart',
    'Nisan',
    'Mayıs',
    'Haziran',
    'Temmuz',
    'Ağustos',
    'Eylül',
    'Ekim',
    'Kasım',
    'Aralık',
  ];
  const [, a, g] = iso.slice(0, 10).split('-').map(Number);
  return `${g} ${AY[(a ?? 1) - 1]}`;
}

export function bugunTr(now = new Date()): string {
  return new Date(now.getTime() + 3 * 3_600_000).toISOString().slice(0, 10);
}

export function gunEkle(iso: string, n: number): string {
  return new Date(Date.parse(iso) + n * 86_400_000).toISOString().slice(0, 10);
}

/** Kullanıcının yazdığı "18,5" gibi sayıyı okur; boş ya da geçersizse null. */
export function sayi(raw: string): number | null {
  const t = raw.trim().replace(/\./g, '').replace(',', '.');
  if (!t) return null;
  const n = Number(t);
  return Number.isFinite(n) && n > 0 ? n : null;
}

export function puanYazi(p: { ortalama: number | null; sayi: number }): string {
  return p.sayi ? `${p.ortalama?.toLocaleString('tr-TR')} / 5 (${p.sayi})` : 'Henüz puan yok';
}
