import * as Location from 'expo-location';
import { useCallback, useEffect, useState } from 'react';
import type { FieldDto } from '../api/client';
import { withDeadline } from '../load/deadline';
import { expoLocation } from '../location/expoLocation';
import { api } from '../session';

export interface Konum {
  lat: number;
  lon: number;
  /** null: telefonun bulunduğu yer; dolu: seçilen arazi. */
  araziId: string | null;
}

/** Bulunulan yer: 5 dakikadan yeni son konum varsa beklemeden o; yoksa ~100 m doğrulukla yeni ölçüm. */
async function telefonKonumu(ayarSor: boolean) {
  const son = await Location.getLastKnownPositionAsync({
    maxAge: 300_000,
    requiredAccuracy: 500,
  }).catch(() => null);
  const p =
    son ??
    (await withDeadline(
      Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
        // Google'ın uzun "Konum Doğruluğu" penceresi sayfa açılırken çıkmasın; yalnız çiftçi konumunu isteyince.
        mayShowUserSettingsDialog: ayarSor,
      }),
      15_000,
    ));
  return { lat: p.coords.latitude, lon: p.coords.longitude };
}

/**
 * Yakındakiler sayfalarının konumu: önce telefonun şu anki yeri; izin yoksa ya da konum alınamazsa ilk arazi.
 * Konum yalnız bu ekranda tutulur.
 */
export function useYer() {
  const [yer, setYer] = useState<Konum | null>(null);
  const [araziler, setAraziler] = useState<FieldDto[]>([]);
  const [durum, setDurum] = useState<'araniyor' | 'hazir' | 'konumYok'>('araniyor');
  const [uyari, setUyari] = useState<string | null>(null);

  const araziSec = useCallback((f: FieldDto) => {
    setUyari(null);
    setYer({ lat: f.lat!, lon: f.lon!, araziId: f.id });
    setDurum('hazir');
  }, []);

  const buradan = useCallback(async (yedek?: FieldDto, ayarSor = true) => {
    setUyari(null);
    setDurum('araniyor');
    const izin = await expoLocation.requestPermission().catch(() => 'denied' as const);
    const p = izin === 'granted' ? await telefonKonumu(ayarSor).catch(() => null) : null;
    if (p) {
      setYer({ ...p, araziId: null });
      return setDurum('hazir');
    }
    setUyari(
      izin === 'granted'
        ? 'Telefonunun konumu kapalı. Açmak için “Bulunduğum yer”e dokun.'
        : 'Konum izni kapalı. İzin ver ya da bir arazini seç.',
    );
    if (yedek) {
      setYer({ lat: yedek.lat!, lon: yedek.lon!, araziId: yedek.id });
      setDurum('hazir');
    } else setDurum('konumYok');
  }, []);

  useEffect(() => {
    void (async () => {
      const l = (await api.fields().catch(() => [])).filter((f) => f.lat != null && f.lon != null);
      setAraziler(l);
      await buradan(l[0], false);
    })();
  }, [buradan]);

  return { yer, araziler, durum, uyari, buradan, araziSec };
}
