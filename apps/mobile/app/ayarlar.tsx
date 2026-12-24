import { tanitimSifirla } from '../src/tanitim/durum';
import { hedefRef } from '../src/tanitim/hedef';
import Constants from 'expo-constants';
import { useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Pressable, Share, StyleSheet, Text, View } from 'react-native';
import { Button, Card, colors, fontFamily, fontSize, SekmeAnahtari } from '@tarim/ui';
import { Anahtar } from '../src/components/Anahtar';
import { Liste, ListeSatiri } from '../src/components/Gorsel';
import { Acilir } from '../src/design/Hareket';
import { Screen } from '../src/components/Screen';
import { YasalBaglantilar } from '../src/components/KuralOnayi';
import { SunucuKarti } from '../src/components/SunucuKarti';
import { tr } from '../src/i18n/tr';
import type { BildirimAyarDto, DavetDto } from '../src/api/client';
import { api, currentApiUrl, setToken } from '../src/session';
import { updateSettings, useSettings } from '../src/settings';
import { nextTap, type TapState } from '../src/settingsCore';
import { cihazSesleri, konus, sesTercihi } from '../src/asistan/konus';
import { expoUpdates, syncUpdate, updateDate, type UpdateResult } from '../src/updates';
import type { TextSize } from '@tarim/ui';

const t = tr.settings;

/** Uygulama sürümü: app.json "version" alanı. */
export const APP_VERSION = Constants.expoConfig?.version ?? '0.1.0';

export default function SettingsScreen() {
  const router = useRouter();
  const s = useSettings();
  const [server, setServer] = useState<string | null | undefined>(undefined);
  const taps = useRef<TapState>({ count: 0, last: 0 });
  const [devNote, setDevNote] = useState<string | null>(null);
  const [update, setUpdate] = useState<UpdateResult | 'bekliyor' | null>(null);
  const updated = updateDate();
  const [acil, setAcil] = useState<BildirimAyarDto | null | undefined>(undefined);
  const [davet, setDavet] = useState<DavetDto | null | undefined>(undefined);
  const [sesler, setSesler] = useState<string[]>([]);
  useEffect(() => void cihazSesleri().then(setSesler), []);
  const sesSirasi = Math.max(0, sesler.indexOf(s.ses ?? ''));
  const checkUpdate = () => {
    setUpdate('bekliyor');
    void syncUpdate(expoUpdates).then(setUpdate);
  };
  // Sürüm numarasına 7 dokunuş geliştirici modunu açar (sunucu adresi kartı yalnız onda görünür).
  const onVersionTap = () => {
    const r = nextTap(taps.current, Date.now());
    taps.current = r.state;
    if (r.unlocked) {
      void updateSettings({ devMode: !s.devMode });
      setDevNote(s.devMode ? t.devOff : t.devOn);
    }
  };
  useEffect(() => {
    void currentApiUrl().then(setServer);
    void api
      .davet()
      .then(setDavet)
      .catch(() => setDavet(null));
    void api
      .bildirimAyar()
      .then(setAcil)
      .catch(() => setAcil(null));
  }, []);
  const acilDegistir = (alan: 'sms' | 'whatsapp', acik: boolean) => {
    if (!acil) return;
    const once = acil;
    setAcil({ ...acil, [alan]: acik });
    void api
      .bildirimAyarKaydet({ [alan]: acik })
      .then(setAcil)
      .catch(() => setAcil(once));
  };

  return (
    <Screen title={t.title}>
      <Liste>
        <ListeSatiri
          icon="book"
          title={tr.wallet.open}
          ref={hedefRef('ayar.cuzdan')}
          testID="ayar-veri-cuzdani"
          onPress={() => router.push('/veri-cuzdani')}
        />
        <ListeSatiri
          icon="chip"
          title={tr.cks.open}
          ref={hedefRef('ayar.cks')}
          testID="ayar-cks"
          onPress={() => router.push('/entegrasyonlar')}
        />
        <ListeSatiri
          icon="bell"
          title={tr.reminders.open}
          ref={hedefRef('ayar.hatirlatici')}
          testID="ayar-hatirlatici"
          onPress={() => router.push('/hatirlaticilar')}
        />
        <ListeSatiri
          icon="people"
          title="Engellediğim kişiler"
          testID="ayar-engellenenler"
          onPress={() => router.push('/engellenenler')}
        />
      </Liste>

      <Card style={styles.card}>
        <Text style={styles.label}>{t.textSize}</Text>
        <SekmeAnahtari<TextSize>
          ref={hedefRef('ayar.yazi')}
          testID="ayar-yazi-boyutu"
          value={s.textSize}
          onChange={(v) => void updateSettings({ textSize: v })}
          options={[
            { key: 'normal', label: t.normal },
            { key: 'large', label: t.large },
          ]}
        />
      </Card>

      <Liste testID="ayar-acil">
        <ListeSatiri
          icon="mic"
          title={t.voice}
          alt="Nuvia sayfaları sesli anlatır"
          ref={hedefRef('ayar.ses')}
          testID="ayar-ses"
          sag={
            <Anahtar
              ad={t.voice}
              acik={s.voiceGuide}
              degistir={(v) => void updateSettings({ voiceGuide: v })}
            />
          }
        />
        <ListeSatiri
          icon="spark"
          title="Canlı hareketler"
          alt="Nuvia uçar, radar döner"
          testID="ayar-hareket"
          sag={
            <Anahtar
              ad="Canlı hareketler"
              acik={s.hareket}
              degistir={(v) => void updateSettings({ hareket: v })}
            />
          }
        />
        {sesler.length > 1 ? (
          <ListeSatiri
            icon="people"
            title="Nuvia'nın sesi"
            alt="Dokun, sıradaki sesi dinle"
            deger={`Ses ${sesSirasi + 1}`}
            testID="ayar-nuvia-sesi"
            onPress={() => {
              const yeni = sesler[(sesSirasi + 1) % sesler.length]!;
              void updateSettings({ ses: yeni });
              sesTercihi(yeni);
              void konus('Merhaba, ben Nuvia. Tarlan için buradayım.', api, undefined, 0);
            }}
          />
        ) : null}
        {acil ? (
          <ListeSatiri
            icon="warning"
            title="Acil uyarı SMS'i"
            alt="Don ve kuvvetli yağışta"
            testID="ayar-acil-sms"
            sag={
              <Anahtar ad={t.acilSms} acik={acil.sms} degistir={(v) => acilDegistir('sms', v)} />
            }
          />
        ) : null}
        {acil?.whatsappHazir ? (
          <ListeSatiri
            icon="warning"
            title="Acil uyarı WhatsApp'ı"
            testID="ayar-acil-whatsapp"
            sag={
              <Anahtar
                ad={t.acilWhatsapp}
                acik={acil.whatsapp}
                degistir={(v) => acilDegistir('whatsapp', v)}
              />
            }
          />
        ) : null}
        {acil === null ? <ListeSatiri icon="warning" title={t.acil} alt={t.acilHata} /> : null}
      </Liste>

      <Liste>
        <ListeSatiri icon="drop" title={tr.lists.open} onPress={() => router.push('/kc-listesi')} />
        <ListeSatiri
          image="ikon_toprak.png"
          title={tr.lists.openSoil}
          onPress={() => router.push('/toprak-turleri')}
        />
        <ListeSatiri
          icon="book"
          title={tr.resmiKaynak.open}
          ref={hedefRef('ayar.kaynak')}
          testID="ayar-resmi-kaynaklar"
          onPress={() => router.push('/resmi-kaynaklar')}
        />
      </Liste>

      {davet?.kod ? (
        <Card style={styles.davet} testID="ayar-davet">
          <Text style={styles.label}>{t.davet}</Text>
          <Text style={styles.kod} testID="ayar-davet-kod" selectable>
            {davet.kod}
          </Text>
          <Text style={styles.hint} testID="ayar-davet-sayi">
            {t.davetKatilan.replace('{{n}}', String(davet.katilan))}
          </Text>
          <Button
            label={t.davetPaylas}
            testID="ayar-davet-paylas"
            style={{ alignSelf: 'stretch' }}
            onPress={() => void Share.share({ message: davet.metin ?? davet.kod ?? '' })}
          />
        </Card>
      ) : null}

      <View ref={hedefRef('ayar.hakkinda')}>
        <Liste testID="ayar-hakkinda">
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${t.version} ${APP_VERSION}`}
            testID="ayar-surum-dugme"
            onPress={onVersionTap}
            style={styles.tapRow}
          >
            <Text style={styles.satirAd}>{t.version}</Text>
            <Text style={styles.value} testID="ayar-surum">
              {APP_VERSION}
            </Text>
          </Pressable>
          {updated ? (
            <View style={styles.tapRow}>
              <Text style={styles.satirAd}>{t.updatedAt}</Text>
              <Text style={styles.value}>{updated.toLocaleDateString('tr-TR')}</Text>
            </View>
          ) : null}
          <ListeSatiri
            title={t.updateCheck}
            deger={update ? t.updateStates[update] : undefined}
            ref={hedefRef('ayar.guncelle')}
            testID="ayar-guncelle"
            onPress={() => (update === 'bekliyor' ? undefined : checkUpdate())}
          />
          <ListeSatiri
            title="Tanıtımı baştan göster"
            ref={hedefRef('ayar.tanitim')}
            testID="ayar-tanitim"
            onPress={() => void tanitimSifirla().then(() => router.replace('/'))}
          />
        </Liste>
      </View>
      {devNote ? <Text style={styles.hint}>{devNote}</Text> : null}
      {s.devMode ? (
        <>
          <Text style={styles.hint} testID="ayar-sunucu">
            {t.server}: {server ?? t.serverNone}
          </Text>
          <SunucuKarti variant="settings" />
        </>
      ) : null}
      <Acilir baslik={t.sources} testID="ayar-kaynaklar">
        {t.sourceList.map((x) => (
          <Text key={x} style={styles.hint}>
            {x}
          </Text>
        ))}
      </Acilir>

      <Liste>
        <ListeSatiri
          ref={hedefRef('ayar.cikis')}
          title={t.logout}
          tone="danger"
          onPress={() => void setToken(null).then(() => router.replace('/giris'))}
        />
      </Liste>
      <YasalBaglantilar />
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: { gap: 12 },
  davet: { gap: 6, alignItems: 'center' },
  kod: {
    fontFamily: fontFamily.extrabold,
    fontSize: 30,
    letterSpacing: 4,
    color: colors.forest,
  },
  label: { fontFamily: fontFamily.extrabold, fontSize: 17, color: colors.ink },
  hint: { fontFamily: fontFamily.medium, fontSize: fontSize.small, color: colors.textMuted },
  value: { fontFamily: fontFamily.semibold, fontSize: 14, color: colors.textMuted },
  satirAd: { fontFamily: fontFamily.bold, fontSize: fontSize.row, color: colors.ink },
  tapRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    height: 54,
    paddingHorizontal: 16,
  },
});
