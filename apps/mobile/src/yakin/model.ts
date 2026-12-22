import type { BayiDto, IstasyonDto, SatisDto } from '../api/client';

/** "En uygun" karşılaştırması 50 litrelik alım ve 100 km'de 8 litre yakan araçla yapılır; sayfada böyle yazar. */
export const ALIM_LITRE = 50;
export const TUKETIM = 8;
/** Yol, kuş uçuşu uzaklığın ortalama 1,417 katıdır (Boscoe vd., 2012, The Professional Geographer 64(2)). */
export const YOL_KATSAYISI = 1.417;

export const MARKALAR: Record<string, { ad: string; renk: string; yazi: string }> = {
  opet: { ad: 'Opet', renk: '#00449E', yazi: '#FFFFFF' },
  po: { ad: 'Petrol Ofisi', renk: '#C8102E', yazi: '#FFFFFF' },
  shell: { ad: 'Shell', renk: '#FBCE07', yazi: '#7A1010' },
  bp: { ad: 'BP', renk: '#00703C', yazi: '#FFFFFF' },
  lukoil: { ad: 'Lukoil', renk: '#C4122F', yazi: '#FFFFFF' },
  aytemiz: { ad: 'Aytemiz', renk: '#B30000', yazi: '#FFFFFF' },
  total: { ad: 'TotalEnergies', renk: '#C8102E', yazi: '#FFFFFF' },
  sunpet: { ad: 'Sunpet', renk: '#F28C00', yazi: '#3A2100' },
  tp: { ad: 'Türkiye Petrolleri', renk: '#B5121B', yazi: '#FFFFFF' },
  alpet: { ad: 'Alpet', renk: '#005BAA', yazi: '#FFFFFF' },
  kadoil: { ad: 'Kadoil', renk: '#1E3A8A', yazi: '#FFFFFF' },
  termo: { ad: 'Termo', renk: '#B45309', yazi: '#FFFFFF' },
  moil: { ad: 'Moil', renk: '#1F6E6D', yazi: '#FFFFFF' },
  soil: { ad: 'Soil', renk: '#1F6E6D', yazi: '#FFFFFF' },
  bpet: { ad: 'Bpet', renk: '#1F6E6D', yazi: '#FFFFFF' },
  teco: { ad: 'Teco', renk: '#1F6E6D', yazi: '#FFFFFF' },
  go: { ad: 'GO', renk: '#1F6E6D', yazi: '#FFFFFF' },
  petline: { ad: 'Petline', renk: '#1F6E6D', yazi: '#FFFFFF' },
};
export const markaBilgisi = (m: string | null) =>
  (m && MARKALAR[m]) || { ad: 'Akaryakıt istasyonu', renk: '#4A5F5E', yazi: '#FFFFFF' };

const iki = (n: number) =>
  n.toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const tlLitre = (n: number) => `${iki(n)} TL`;
export const kmYazisi = (km: number) =>
  km < 1 ? `${Math.max(100, Math.round(km * 10) * 100)} m` : `${km.toLocaleString('tr-TR')} km`;

/** "2122345678" > "0212 234 56 78"; 444'lü hat olduğu gibi gruplanır. */
export function sabitTelefon(t: string): string {
  if (t.length === 7) return `${t.slice(0, 3)} ${t.slice(3, 4)} ${t.slice(4)}`;
  return `0${t.slice(0, 3)} ${t.slice(3, 6)} ${t.slice(6, 8)} ${t.slice(8)}`;
}
export const telefonAdresi = (t: string) => `tel:${t.length === 7 ? t : `0${t}`}`;

/**
 * İstasyonları uygunluğa göre sıralar. Karşılaştırılan bedel = mazot fiyatı x (alınan litre + gidiş dönüş yolunda
 * yakılan litre): 20 km ötedeki birkaç kuruş ucuz istasyon yakındakinin önüne geçmez. Mazot fiyatı yoksa benzin
 * fiyatı; ikisi de yoksa istasyon sonda, uzaklık sırasında durur.
 */
export function uygunlukSirasi(liste: IstasyonDto[]): IstasyonDto[] {
  const bedel = (i: IstasyonDto) => {
    const f = i.fiyat?.motorin ?? i.fiyat?.benzin;
    return f == null
      ? Infinity
      : f * (ALIM_LITRE + (2 * i.mesafeKm * YOL_KATSAYISI * TUKETIM) / 100);
  };
  return liste
    .map((i) => ({ i, b: bedel(i) }))
    .sort((x, y) => (x.b === y.b ? x.i.mesafeKm - y.i.mesafeKm : x.b - y.b))
    .map((x) => x.i);
}

/** Kartın geçtiğini söyleyen, geçmedi diyenden çoksa istasyon "kart geçiyor" sayılır. */
export const kartGeciyor = (i: Pick<IstasyonDto, 'kart'>) => i.kart.gecti > i.kart.gecmedi;

export function kartYazisi(k: IstasyonDto['kart']): string {
  if (k.gecti + k.gecmedi === 0) return 'Kartını burada kullanan olmamış. İlk bildiren sen ol.';
  return `${k.gecti} çiftçi "geçti", ${k.gecmedi} çiftçi "geçmedi" dedi.`;
}

export const SATIS_ADI: Record<SatisDto, string> = {
  ilac: 'İlaç',
  gubre: 'Gübre',
  tohum: 'Tohum',
};
export const satisYazisi = (b: Pick<BayiDto, 'satis'>) =>
  b.satis.length > 0 ? b.satis.map((s) => SATIS_ADI[s]).join(', ') : 'Ne sattığını arayıp sor';

/** Telefonun harita uygulamasında çevredeki arama (listemizde olmayan yerler için). */
export function haritaAra(platform: string, lat: number, lon: number, ne: string): string {
  const s = encodeURIComponent(ne);
  if (platform === 'android') return `geo:${lat},${lon}?q=${s}`;
  if (platform === 'ios') return `http://maps.apple.com/?q=${s}&sll=${lat},${lon}`;
  return `https://www.google.com/maps/search/${s}/@${lat},${lon},13z`;
}

/**
 * Radardaki nokta: gerçek yön (kuzey yukarı) ve karekök ölçekli uzaklık (yakındakiler üst üste binmesin).
 * Dönen değerler merkezden -1..1.
 */
export function radarNoktasi(
  merkez: { lat: number; lon: number },
  yer: { lat: number; lon: number; mesafeKm: number },
  azamiKm: number,
): { x: number; y: number } {
  const dx = (yer.lon - merkez.lon) * Math.cos((merkez.lat * Math.PI) / 180);
  const dy = yer.lat - merkez.lat;
  const boy = Math.hypot(dx, dy);
  if (boy === 0 || azamiKm <= 0) return { x: 0, y: 0 };
  const r = Math.sqrt(Math.min(1, yer.mesafeKm / azamiKm));
  return { x: (dx / boy) * r, y: -(dy / boy) * r };
}
