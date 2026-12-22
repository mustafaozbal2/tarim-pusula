import { hedefRef } from '../src/tanitim/hedef';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, Text } from 'react-native';
import {
  Button,
  Card,
  colors,
  Durum,
  FormAlani,
  elevation,
  fontFamily,
  fontSize,
  radius,
  Yayli,
} from '@tarim/ui';
import type { DeviceKind } from '@tarim/schemas';
import type { FieldDto } from '../src/api/client';
import { KartIzgara } from '../src/components/Gorsel';
import { Icon, type IconName } from '../src/components/Icon';
import { Screen } from '../src/components/Screen';
import { Iskelet } from '../src/components/Yukleme';
import { buildRegisterBody, DEVICE_KIND_LABELS, DEVICE_KINDS } from '../src/devices/model';
import { BaglantiPaneli } from '../src/iot/BaglantiPaneli';
import { tr } from '../src/i18n/tr';
import { kv } from '../src/offline/kvStore';
import { ApiError } from '../src/api/client';
import { api } from '../src/session';
import { FIELDS_CACHE, SELECTED } from '../src/today/load';

const t = tr.deviceAdd;
const TUR_IKON: Partial<Record<DeviceKind, IconName>> = {
  sulama: 'drop',
  'nem-sensoru': 'leaf',
  'hava-istasyonu': 'sun',
  drone: 'target',
  ilaclama: 'spark',
};

/**
 * Cihaz ekle (arazi başına): tür > ad ve künye > kaydet. Kayıttan sonra cihaza özel kimlik ve anahtar verilir;
 * internete bağlanabilen her cihaz (kendi yapılan kart, GPS takip cihazı, açık yazılımlı drone) bu anahtarla
 * ölçüm ve konum gönderir (POST /iot/olcum). Anahtar yalnız bir kez gösterilir. Sahiplik sunucuda doğrulanır.
 */
export default function AddDeviceScreen() {
  const router = useRouter();
  const { fieldId: fieldParam } = useLocalSearchParams<{ fieldId?: string }>();
  const [field, setField] = useState<FieldDto | null | undefined>(undefined);
  const [kind, setKind] = useState<DeviceKind | null>(null);
  const [name, setName] = useState('');
  const [manufacturer, setManufacturer] = useState('');
  const [model, setModel] = useState('');
  const [hata, setHata] = useState<string | null>(null);
  const [eklenen, setEklenen] = useState<{ id: string; secret: string | null } | null>(null);
  const [busy, setBusy] = useState(false);

  useFocusEffect(
    useCallback(() => {
      void (async () => {
        const raw = await kv.get(FIELDS_CACHE);
        const fields = raw ? (JSON.parse(raw) as { fields: FieldDto[] }).fields : [];
        const chosen = fieldParam ?? (await kv.get(SELECTED));
        setField(fields.find((f) => f.id === chosen) ?? fields[0] ?? null);
      })();
    }, [fieldParam]),
  );

  const submit = async () => {
    const r = buildRegisterBody({
      fieldId: field?.id,
      name,
      kind,
      method: 'csv-elle',
      manufacturer,
      model,
      pairingCode: '',
    });
    if (!r.ok) return setHata(r.message);
    setBusy(true);
    setHata(null);
    try {
      const res = await api.registerDevice(r.body);
      const anahtar = await api.cihazAnahtari(res.id).catch(() => null);
      setEklenen({ id: res.id, secret: anahtar?.secret ?? null });
    } catch (e) {
      setHata(
        e instanceof ApiError && e.status === 403
          ? t.forbidden
          : e instanceof ApiError
            ? e.message
            : t.offline,
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen title={t.title}>
      {field === undefined ? <Iskelet rows={2} /> : null}
      {field === null ? (
        <Durum
          kind="bos"
          text={t.noField}
          action={{ label: tr.today.addField, onPress: () => router.push('/tarla-ekle') }}
        />
      ) : null}
      {field && !eklenen ? (
        <>
          <Text style={styles.field} ref={hedefRef('cihazekle.arazi')} testID="cihaz-ekle-arazi">
            {field.name}
          </Text>
          <Text style={styles.label}>{t.kindTitle}</Text>
          <KartIzgara>
            {DEVICE_KINDS.map((k) => (
              <Yayli
                key={k}
                olcek={0.95}
                accessibilityRole="button"
                accessibilityState={{ selected: kind === k }}
                accessibilityLabel={DEVICE_KIND_LABELS[k]}
                onPress={() => {
                  setKind(k);
                  setHata(null);
                }}
                style={[styles.tur, kind === k && styles.turSecili]}
              >
                <Icon
                  name={TUR_IKON[k] ?? 'chip'}
                  size={28}
                  color={kind === k ? '#FFFFFF' : colors.forest}
                />
                <Text style={[styles.turAd, kind === k && { color: '#FFFFFF' }]}>
                  {DEVICE_KIND_LABELS[k]}
                </Text>
              </Yayli>
            ))}
          </KartIzgara>
          {kind ? (
            <Card style={styles.form}>
              {kind === 'drone' ? <Text style={styles.hint}>{t.droneHint}</Text> : null}
              <FormAlani
                label={t.name}
                value={name}
                onChangeText={setName}
                ref={hedefRef('cihazekle.ad')}
                testID="cihaz-ad"
              />
              <FormAlani
                label={t.manufacturer}
                value={manufacturer}
                onChangeText={setManufacturer}
                testID="cihaz-uretici"
              />
              <FormAlani
                label={t.model}
                value={model}
                onChangeText={setModel}
                testID="cihaz-model"
              />
              <Text style={styles.hint}>{t.provenance}</Text>
            </Card>
          ) : null}
          {hata ? (
            <Text style={styles.hata} testID="cihaz-ekle-mesaj">
              {hata}
            </Text>
          ) : null}
          <Button
            label={busy ? t.saving : t.save}
            ref={hedefRef('cihazekle.kaydet')}
            testID="cihaz-kaydet"
            onPress={() => void submit()}
          />
        </>
      ) : null}
      {eklenen ? (
        <>
          <Card style={styles.form} testID="cihaz-baglanti">
            <Text style={styles.label}>{t.added}</Text>
            {eklenen.secret ? (
              <>
                <Text style={styles.hint}>{t.keyOnce}</Text>
                <Text style={styles.kod} selectable>
                  {t.deviceId}: {eklenen.id}
                </Text>
                <Text style={styles.kod} selectable>
                  {t.deviceKey}: {eklenen.secret}
                </Text>
                <Text style={styles.hint}>{t.howTo}</Text>
              </>
            ) : (
              <Text style={styles.hint}>{t.keyLater}</Text>
            )}
          </Card>
          {eklenen.secret && field ? (
            <BaglantiPaneli fieldId={field.id} cihazId={eklenen.id} anahtar={eklenen.secret} />
          ) : null}
          <Button label={tr.devices.title} onPress={() => router.replace('/cihazlar')} />
        </>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  tur: {
    flexBasis: '46%',
    flexGrow: 1,
    maxWidth: '49%',
    minHeight: 104,
    justifyContent: 'space-between',
    padding: 16,
    gap: 12,
    borderRadius: radius.card,
    backgroundColor: colors.surface,
    ...elevation.card,
  },
  turSecili: { backgroundColor: colors.forest },
  turAd: { fontFamily: fontFamily.extrabold, fontSize: 15, color: colors.ink },
  field: { fontFamily: fontFamily.extrabold, fontSize: fontSize.title, color: colors.ink },
  label: {
    fontFamily: fontFamily.extrabold,
    fontSize: fontSize.row,
    color: colors.ink,
    marginTop: 4,
  },
  form: { gap: 8 },
  hint: { fontFamily: fontFamily.medium, fontSize: fontSize.small, color: colors.textMuted },
  kod: { fontFamily: fontFamily.bold, fontSize: fontSize.body, color: colors.forest },
  hata: { fontFamily: fontFamily.bold, fontSize: fontSize.body, color: colors.brick },
});
