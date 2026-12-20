import type { FieldCreate } from '@tarim/schemas';
import type { Api, FieldDto } from '../api/client';
import { locateOnce, type LocationProvider } from '../location/gps';
import type { KV } from '../offline/kv';
import type { OfflineQueue } from '../offline/queue';
import { exportableEvents } from '../calendar/export';
import { rangeText } from '../calendar/model';
import { FIELDS_CACHE, SELECTED } from '../today/load';
import { weatherText } from '../today/model';
import type { EylemKey } from './niyet';
import type { Ortam } from './sohbet';

const uuid = () =>
  globalThis.crypto?.randomUUID?.() ??
  'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === 'x' ? r : (r & 3) | 8).toString(16);
  });

/**
 * Sohbet motorunun gerçek ortamı: API, çevrimdışı kuyruk, konum ve seçili tarla. Çiftçi bunların hiçbirini
 * görmez; ekranda yalnız sohbet kartı vardır. Yeni araziyi kaydedince seçili tarla o olur.
 */
export function gercekOrtam(d: {
  api: Pick<
    Api,
    | 'provinces'
    | 'districts'
    | 'villages'
    | 'crops'
    | 'fields'
    | 'today'
    | 'calendar'
    | 'pusulaAsk'
    | 'robotSohbet'
  >;
  kv: KV;
  queue: Pick<OfflineQueue, 'enqueue' | 'flush'>;
  konum: LocationProvider;
}): Ortam {
  const secili = async (): Promise<FieldDto | null> => {
    let alanlar: FieldDto[];
    try {
      alanlar = await d.api.fields();
      await d.kv.set(
        FIELDS_CACHE,
        JSON.stringify({ at: new Date().toISOString(), fields: alanlar }),
      );
    } catch {
      const raw = await d.kv.get(FIELDS_CACHE);
      alanlar = raw ? (JSON.parse(raw) as { fields: FieldDto[] }).fields : [];
    }
    const id = await d.kv.get(SELECTED);
    return alanlar.find((f) => f.id === id) ?? alanlar[0] ?? null;
  };
  return {
    async konumAl() {
      const r = await locateOnce(d.konum);
      return r.ok ? { lat: r.lat, lon: r.lon } : null;
    },
    iller: () => d.api.provinces(),
    ilceler: (il) => d.api.districts(il),
    koyler: (il, ilce, ara) => d.api.villages(il, ilce, ara),
    urunler: () => d.api.crops(),
    async kaydet(p: FieldCreate) {
      const id = uuid();
      await d.queue.enqueue({
        id,
        kind: 'field',
        payload: { ...p, clientId: id },
        queuedAt: new Date().toISOString(),
      });
      const out = await d.queue.flush();
      const mine = out.find((o) => o.id === id);
      if (mine?.result === 'rejected') return { durum: 'reddedildi', mesaj: mine.message };
      if (mine?.result === 'sent') {
        // Yeni arazi seçili olsun: ana sayfa ve diğer ekranlar onu göstersin.
        try {
          const yeni = (await d.api.fields()).find((f) => f.name === p.name && f.lat === p.lat);
          if (yeni) await d.kv.set(SELECTED, yeni.id);
        } catch {
          // Seçim sonra yapılır; arazi zaten kayıtlı.
        }
        return { durum: 'gonderildi', id };
      }
      return { durum: 'sirada', id };
    },
    async tarlalar() {
      let alanlar: FieldDto[];
      try {
        alanlar = await d.api.fields();
      } catch {
        const raw = await d.kv.get(FIELDS_CACHE);
        alanlar = raw ? (JSON.parse(raw) as { fields: FieldDto[] }).fields : [];
      }
      return alanlar.map((f) => ({ id: f.id, name: f.name, il: f.province, ilce: f.district }));
    },
    async bugun() {
      const f = await secili();
      if (!f) return null;
      const t = await d.api.today(f.id);
      const w = t.weather;
      const now = w.current ? `${Math.round(w.current.tempC)}°` : null;
      const ozet = `${f.name}: ${weatherText(w.current?.weatherCode).toLowerCase()}${now ? `, şu an ${now}` : ''}. Bugün en düşük ${Math.round(w.today.tMinC)}°, en yüksek ${Math.round(w.today.tMaxC)}°.`;
      return `${ozet} ${donCumlesi(t.gece ?? null, t.frost.outlook)}`;
    },
    async hafta() {
      const f = await secili();
      if (!f) return null;
      const t = await d.api.today(f.id);
      return haftaCumlesi(f.name, t.weather.days ?? [t.weather.today]);
    },
    async takvim() {
      const f = await secili();
      if (!f) return [];
      const c = await d.api.calendar(f.id, 60);
      return exportableEvents(c.events)
        .slice(0, 4)
        .map((e) => `${e.title} (${rangeText(e)})`);
    },
    async sor(soru) {
      const f = await secili();
      const r = await d.api.pusulaAsk({ question: soru, ...(f ? { fieldId: f.id } : {}) });
      return r.card;
    },
    async robot(soru, onceki) {
      const f = await secili().catch(() => null);
      const r = await d.api.robotSohbet({
        soru,
        ...(f?.province ? { il: f.province } : {}),
        ...(onceki ? { gecmis: [`Çiftçi: ${onceki}`] } : {}),
      });
      if (r.kaynak !== 'nuvia') return null;
      const y = r.yonlendir;
      const harita: Record<string, EylemKey> = {
        bugun: 'hava',
        takvim: 'takvim',
        sulama: 'sulama',
        'uzmana-sor': 'uzmana-sor',
        haberler: 'pazar',
        ayarlar: 'ayarlar',
      };
      return { cevap: r.cevap, yonlendir: y ? (harita[y] ?? null) : null };
    },
    async urunKimligi() {
      return (await secili())?.cropId ?? null;
    },
  };
}

const GUN_ADI = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];

/** Önümüzdeki günlerin tahmini (tek paragraf): en düşük/en yüksek sıcaklık, yağışlı ve donlu günler. */
export function haftaCumlesi(
  ad: string,
  gunler: { date: string; tMinC: number; tMaxC: number; precipMm: number | null }[],
): string {
  if (gunler.length === 0) return `${ad}: tahmin şu an alınamadı.`;
  const min = Math.min(...gunler.map((g) => g.tMinC));
  const max = Math.max(...gunler.map((g) => g.tMaxC));
  const gun = (g: { date: string }) => GUN_ADI[new Date(`${g.date}T12:00:00Z`).getUTCDay()]!;
  const yagisli = gunler.filter((g) => (g.precipMm ?? 0) >= 1);
  const donlu = gunler.filter((g) => g.tMinC <= 0);
  const yagis = yagisli.length
    ? `Yağış beklenen günler: ${yagisli.map((g) => `${gun(g)} (${Math.round(g.precipMm ?? 0)} mm)`).join(', ')}.`
    : 'Önemli yağış beklenmiyor.';
  const don = donlu.length
    ? `Don riski olan günler: ${donlu.map(gun).join(', ')}.`
    : 'Don beklenmiyor.';
  return `${ad}: önümüzdeki ${gunler.length} gün en düşük ${Math.round(min)}°, en yüksek ${Math.round(max)}°. ${yagis} ${don}`;
}

/**
 * Asistanın don cümlesi: önce bu gecenin hava donu (saatlik tahmin), yoksa önümüzdeki günlerin don uyarısı,
 * o da yoksa açıkça "don beklenmiyor" (soru "Bu gece don var mı?" ise cevapsız kalmasın).
 */
export function donCumlesi(
  gece: {
    var: boolean;
    baslangic: string | null;
    bitis: string | null;
    enDusukC: number | null;
  } | null,
  outlook: { level: string | null; dayOffset: number }[] | undefined,
): string {
  if (gece?.var)
    return `Dikkat: bu gece don var${gece.baslangic && gece.bitis ? `, ${gece.baslangic} - ${gece.bitis} arası` : ''}${gece.enDusukC !== null ? `, en düşük ${Math.round(gece.enDusukC)}°` : ''}.`;
  const don = outlook?.find((x) => x.level === 'warning');
  if (don)
    return `Bu gece don beklenmiyor; ${don.dayOffset <= 1 ? 'yarın sabah' : `${don.dayOffset} gün sonra`} don bekleniyor.`;
  return 'Bu gece don beklenmiyor.';
}
