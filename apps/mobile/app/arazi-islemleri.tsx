import { hedefRef } from '../src/tanitim/hedef';
import { capabilitiesFor } from '@tarim/schemas';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { colors, Durum, fontFamily, radius } from '@tarim/ui';
import type { DeviceDto } from '../src/api/client';
import { IkonKart, KartIzgara, Liste, ListeSatiri } from '../src/components/Gorsel';
import { UyduKare } from '../src/components/UyduKare';
import { Icon } from '../src/components/Icon';
import { Screen } from '../src/components/Screen';
import { Iskelet, YuklemeHatasi } from '../src/components/Yukleme';
import { SunucuKarti } from '../src/components/SunucuKarti';
import { useToday } from '../src/hooks/useToday';
import { hubCards } from '../src/hub/model';
import { tr } from '../src/i18n/tr';
import { api } from '../src/session';
import { frostCardModel, waterNeedText } from '../src/today/model';

const t = tr.hub;

/**
 * Arazi İşlemleri: ana sayfadan çıkan don/su bilgisi + işlem kartları. Cihaz kartları kendiliğinden
 * gelir (sulama cihazı > Sulama, sensör > Nem, drone > görev); mod seçimi yoktur.
 */
export default function HubScreen() {
  const router = useRouter();
  const { data, state, reload } = useToday();
  const [devices, setDevices] = useState<DeviceDto[]>([]);
  useFocusEffect(
    useCallback(() => {
      void api
        .devices()
        .then(setDevices)
        .catch(() => setDevices([]));
    }, []),
  );
  const fieldId = data?.field.id;
  const caps = useMemo(
    () => capabilitiesFor(devices.filter((d) => d.fieldId === fieldId).map((d) => d.kind)),
    [devices, fieldId],
  );
  const cards = hubCards(caps);

  if (state !== 'ready' || !data) {
    return (
      <Screen title={t.title}>
        {state === 'loading' ? <Iskelet /> : null}
        {state === 'error' ? (
          <>
            <YuklemeHatasi onRetry={() => void reload()} />
            <SunucuKarti onRetry={() => void reload()} />
          </>
        ) : null}
        {state === 'empty' ? (
          <Durum
            kind="bos"
            text={`${tr.today.noField} ${tr.today.noFieldHint}`}
            action={{ label: tr.today.addField, onPress: () => router.push('/tarla-ekle') }}
          />
        ) : null}
      </Screen>
    );
  }
  const frost = frostCardModel(data.today.frost);
  const warn = frost.kind === 'warning' || frost.kind === 'watch';
  const showFrost = warn || frost.kind === 'quiet';
  const water = waterNeedText(data.today.waterNeed);

  return (
    <Screen title={t.title}>
      <View style={styles.kart}>
        <UyduKare lat={data.field.lat} lon={data.field.lon} h={150}>
          <View style={styles.yazi}>
            <Text style={styles.field} ref={hedefRef('hub.arazi')} testID="hub-arazi">
              {data.field.name}
            </Text>
            {water ? (
              <Text style={styles.su} testID="bugun-su">
                {tr.today.waterTitle}: {water}
              </Text>
            ) : null}
          </View>
        </UyduKare>
      </View>
      {showFrost ? (
        <View style={[styles.band, warn && styles.bandWarn]} testID="bugun-don-karti">
          <Icon name="warning" size={20} color={warn ? colors.amberText : colors.forest} />
          <Text style={styles.bandTitle} testID="bugun-don-baslik">
            {frost.title}
          </Text>
        </View>
      ) : null}
      <KartIzgara ref={hedefRef('hub.araclar')} testID="hub-kartlar">
        {cards.map((c) => (
          <IkonKart
            key={c.key}
            title={c.title}
            hint={c.hint}
            image={c.image}
            icon={c.icon}
            testID={`hub-${c.key}`}
            onPress={() => router.push({ pathname: c.route as never, params: { fieldId } })}
          />
        ))}
      </KartIzgara>
      <Liste>
        <ListeSatiri
          image="ikon_ekle.png"
          title={t.add}
          ref={hedefRef('hub.ekle')}
          testID="hub-ekle"
          onPress={() => router.push('/tarla-ekle')}
        />
        <ListeSatiri
          image="ikon_arazi_ekle.png"
          title={t.edit}
          ref={hedefRef('hub.guncelle')}
          testID="hub-guncelle"
          onPress={() => router.push({ pathname: '/arazi-duzenle', params: { fieldId } })}
        />
        <ListeSatiri
          icon="warning"
          tone="danger"
          title={t.remove}
          ref={hedefRef('hub.sil')}
          testID="hub-sil"
          onPress={() => router.push({ pathname: '/arazi-duzenle', params: { fieldId, sil: '1' } })}
        />
      </Liste>
    </Screen>
  );
}

const styles = StyleSheet.create({
  kart: { borderRadius: radius.card, overflow: 'hidden' },
  yazi: { flex: 1, justifyContent: 'flex-end', padding: 16, gap: 1 },
  field: { fontFamily: fontFamily.extrabold, fontSize: 22, letterSpacing: -0.4, color: '#FFFFFF' },
  su: { fontFamily: fontFamily.semibold, fontSize: 14, color: 'rgba(255,255,255,0.92)' },
  band: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 52,
    backgroundColor: colors.pistachio,
    borderRadius: radius.card,
    paddingHorizontal: 16,
  },
  bandWarn: { backgroundColor: colors.amberSoft },
  bandTitle: { flex: 1, fontFamily: fontFamily.bold, fontSize: 15, color: colors.ink },
});
