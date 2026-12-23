/** Saf biçim yardımcıları (birim testli). */

/** Aramada Türkçe harf ve büyük/küçük ayrımı yapılmaz: "Iğdır", "IGDIR", "igdir" aynı. */
export function katla(s: string): string {
  const A = 'İIıÇçĞğÖöŞşÜü';
  const B = 'iiiccggoossuu';
  return [...s.trim()]
    .map((h) => B[A.indexOf(h)] ?? h)
    .join('')
    .toLowerCase();
}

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

/**
 * Kullanıcının yazdığı sayıyı okur; boş ya da geçersizse null. Virgül ondalıktır ("18,5"). Nokta, ardında tam üç
 * hane varsa binlik ayırıcıdır ("1.500" = 1500), yoksa ondalıktır ("18.5" = 18,5; bazı telefon klavyelerinde yalnız
 * nokta tuşu var).
 */
export function sayi(raw: string): number | null {
  const t = raw.replace(/\s|TL/gi, '');
  if (!t) return null;
  let d: string;
  if (/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(t)) d = t.replace(/\./g, '').replace(',', '.');
  else if (/^\d+([.,]\d+)?$/.test(t)) d = t.replace(',', '.');
  else return null;
  const n = Number(d);
  return Number.isFinite(n) && n > 0 ? n : null;
}

/** Mesaj listesi zamanı: bugünse saat, bu yılın başka günüyse gün adı. */
export function zaman(iso: string, simdi = new Date()): string {
  const tr = new Date(Date.parse(iso) + 3 * 3_600_000).toISOString();
  const bugun = bugunTr(simdi);
  if (tr.slice(0, 10) === bugun) return tr.slice(11, 16);
  if (tr.slice(0, 10) === gunEkle(bugun, -1)) return 'dün';
  return gun(tr, bugun);
}

/** Sunucunun UTC anını Türkiye gününe göre yazar ("bugün", "dün", "5 Aralık"). */
export function gunTr(iso: string, simdi = new Date()): string {
  const g = new Date(Date.parse(iso) + 3 * 3_600_000).toISOString();
  const bugun = bugunTr(simdi);
  return g.slice(0, 10) === gunEkle(bugun, -1) ? 'dün' : gun(g, bugun);
}

export function puanYazi(p: { ortalama: number | null; sayi: number }): string {
  return p.sayi ? `${p.ortalama?.toLocaleString('tr-TR')} / 5 (${p.sayi})` : 'Henüz puan yok';
}
