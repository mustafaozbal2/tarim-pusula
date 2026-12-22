import { hedefRef } from '../src/tanitim/hedef';
import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Linking, View } from 'react-native';
import { Durum } from '@tarim/ui';
import type { ResmiKaynakDto } from '../src/api/client';
import { BilgiKarti } from '../src/components/BilgiKarti';
import { Liste, ListeSatiri } from '../src/components/Gorsel';
import { Screen } from '../src/components/Screen';
import { Iskelet, YuklemeHatasi } from '../src/components/Yukleme';
import { tr } from '../src/i18n/tr';
import { withDeadline } from '../src/load/deadline';
import { api } from '../src/session';
import { shortDate } from '../src/staff/useYukle';

const t = tr.resmiKaynak;

/** Hangi resmi sitelerin taranıp duyuru olarak getirildiği (şeffaflık). */
export default function ResmiKaynaklar() {
  const [items, setItems] = useState<ResmiKaynakDto[] | null>(null);
  const [failed, setFailed] = useState(false);
  const load = useCallback(async () => {
    setFailed(false);
    try {
      setItems((await withDeadline(api.resmiKaynaklar())).sources);
    } catch {
      setFailed(true);
    }
  }, []);
  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );
  return (
    <Screen title={t.title}>
      {items === null && !failed ? <Iskelet /> : null}
      {failed ? <YuklemeHatasi onRetry={() => void load()} /> : null}
      {items?.length === 0 ? <Durum kind="bos" text={t.empty} /> : null}
      <View style={{ gap: 10 }} ref={hedefRef('kaynak.liste')} testID="resmi-kaynak-listesi">
        {items && items.length > 0 ? (
          <Liste ikonsuz>
            {items.map((s) => (
              <ListeSatiri
                key={s.id}
                title={s.name}
                alt={`${t.lastCheck}: ${s.lastCheckedAt ? shortDate(s.lastCheckedAt) : t.never}`}
                onPress={
                  s.url.startsWith('https://') ? () => void Linking.openURL(s.url) : undefined
                }
              />
            ))}
          </Liste>
        ) : null}
      </View>
      <BilgiKarti title="Bu kaynaklar nasıl kullanılır?" lines={[t.intro, t.note]} />
    </Screen>
  );
}
