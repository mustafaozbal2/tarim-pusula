import type { IotOneriDto } from '../api/client';

const n = (x: number) => x.toLocaleString('tr-TR');

/** Sunucunun nem önerisini çiftçi diline çevirir (ekran ve test aynı işlevi kullanır). */
export function oneriYazi(o: IotOneriDto): {
  baslik: string;
  govde: string;
  ton: 'uyari' | 'iyi' | 'bilgi';
} {
  switch (o.durum) {
    case 'cihaz-yok':
      return {
        baslik: 'Sensör yok',
        govde: 'Bu tarlaya bağlı nem sensörü yok. Cihaz ekleyin.',
        ton: 'bilgi',
      };
    case 'olcum-yok':
      return {
        baslik: 'Henüz ölçüm yok',
        govde: 'Sensör veri göndermeye başlayınca öneri burada görünür.',
        ton: 'bilgi',
      };
    case 'toprak-sec':
      return {
        baslik: 'Toprak türünü seçin',
        govde: 'Öneri için tarlanızın toprak türü gerekir.',
        ton: 'bilgi',
      };
    case 'urun-verisi-yok':
      return {
        baslik: 'Ürün verisi yok',
        govde: 'Tarlanın ürünü için kök derinliği kaydı bulunamadı.',
        ton: 'bilgi',
      };
    case 'veri-eski':
      return {
        baslik: 'Ölçüm eski',
        govde: 'Son ölçüm 6 saatten eski; sensörün çalıştığını kontrol edin.',
        ton: 'uyari',
      };
    case 'gecersiz':
      return {
        baslik: 'Ölçüm anlaşılamadı',
        govde: 'Sensör değeri makul aralıkta değil.',
        ton: 'uyari',
      };
    case 'sulayin':
      return {
        baslik: o.acil ? 'Acil: toprak solma noktasında' : 'Sulama zamanı',
        govde: `Kök bölgesinde ${n(o.drMm)} mm su eksik (stres eşiği ${n(o.rawMm)} mm). Tarla kapasitesine çıkarmak için yaklaşık ${n(o.netMm)} mm${o.hacimM3 ? `, tarlanız için ${n(o.hacimM3)} m³` : ''} su verin.`,
        ton: 'uyari',
      };
    default:
      return {
        baslik: 'Şimdilik sulamaya gerek yok',
        govde: `Eksik su ${n(o.drMm)} mm; stres eşiğine ${n(o.kalanMm)} mm var.`,
        ton: 'iyi',
      };
  }
}

/** Sensöre ya da ağ geçidine yazılacak bağlantı bilgisi (sunucu: apps/api/src/iot.ts, x-kod yolu). */
export function kurulumMetni(adres: string, cihazId: string, kod: string): string {
  return [
    `Adres (POST): ${adres}`,
    'Başlık content-type: application/json',
    `Başlık x-cihaz: ${cihazId}`,
    `Başlık x-kod: ${kod}`,
    'Gövde: {"olcumler":[{"metric":"soil-moisture","value":24}]}',
    'Toprak nemi yüzde ya da 0-1 arası yazılır. Diğer ölçümler: soil-temp, air-temp (°C), rain (mm).',
  ].join('\n');
}

export const METRIK: Record<string, string> = {
  'soil-moisture': 'Toprak nemi',
  'soil-temp': 'Toprak sıcaklığı',
  'air-temp': 'Hava sıcaklığı',
  rain: 'Yağış',
};

export function olcumDegeri(m: string, v: number): string {
  if (m === 'soil-moisture')
    return `%${(v * 100).toLocaleString('tr-TR', { maximumFractionDigits: 1 })}`;
  if (m === 'rain') return `${v.toLocaleString('tr-TR')} mm`;
  return `${v.toLocaleString('tr-TR')} °C`;
}

export function olcumYasi(iso: string, simdi = Date.now()): string {
  const dk = Math.max(0, Math.round((simdi - Date.parse(iso)) / 60_000));
  if (dk < 60) return `${dk} dk önce`;
  return dk < 1440 ? `${Math.round(dk / 60)} saat önce` : `${Math.round(dk / 1440)} gün önce`;
}

/** Cihazın son konumu (enlem ve boylam birlikte geldiyse) ve harita bağlantısı. */
export function sonKonum(son: Record<string, { value: number; at: string }>) {
  const { lat, lon } = son;
  if (!lat || !lon) return null;
  return {
    at: lat.at,
    yazi: `${lat.value.toFixed(5)}, ${lon.value.toFixed(5)}`,
    harita: `https://www.google.com/maps/search/?api=1&query=${lat.value},${lon.value}`,
  };
}
