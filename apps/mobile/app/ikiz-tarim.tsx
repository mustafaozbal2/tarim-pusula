import { hedefRef } from '../src/tanitim/hedef';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { StyleSheet, Text, TextInput, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Line, Path, Polyline, Rect, Text as SvgText } from 'react-native-svg';
import {
  Badge,
  Button,
  Card,
  Chip,
  colors,
  elevation,
  fontFamily,
  fontSize,
  radius,
  SekmeAnahtari,
  Yayli,
} from '@tarim/ui';
import type { FieldDto, SoilRowDto, TwinDto, TwinScenarioDto } from '../src/api/client';
import { ApiError } from '../src/api/client';
import { FlowHeader, FlowScreen, Notice } from '../src/components/FlowParts';
import { Bolum } from '../src/components/Gorsel';
import { Icon } from '../src/components/Icon';
import { TarlaSecici } from '../src/components/TarlaSecici';
import { Iskelet, YuklemeHatasi } from '../src/components/Yukleme';
import { AcilirGovde, Ok, Sayi } from '../src/design/Hareket';
import { ToprakKesiti } from '../src/design/Su';
import {
  durumKarti,
  grafikSerisi,
  karneMetni,
  kisaTarih,
  mm,
  oneriCumlesi,
  senaryoOzeti,
  siralaSenaryolar,
  type GrafikNoktasi,
} from '../src/ikiz/model';
import { withDeadline } from '../src/load/deadline';
import { kv } from '../src/offline/kvStore';
import { api } from '../src/session';
import { FIELDS_CACHE, SELECTED } from '../src/today/load';

const SAHNE = 450;
const UFUK = 212;
const ALTIN = '#F2B84B';
const CACHE = (id: string) => `cache.ikiz.v2.${id}`;

/** Zaman çubuğu: kökteki su doluluğu; geçmiş düz çizgi, gelecek kesikli + belirsizlik bandı. */
function ZamanCubugu({ seri, w, today }: { seri: GrafikNoktasi[]; w: number; today: string }) {
  const h = 150;
  const pad = { l: 30, r: 8, t: 12, b: 26 };
  if (seri.length < 2 || w <= 0) return null;
  const x = (i: number) => pad.l + (i * (w - pad.l - pad.r)) / (seri.length - 1);
  const y = (v: number) => pad.t + (1 - v) * (h - pad.t - pad.b);
  const bugunI = seri.findIndex((p) => !p.gecmis);
  const gecmis = seri.filter((p) => p.gecmis);
  const gelecek = seri.slice(Math.max(0, bugunI - 1));
  const band =
    gelecek.map((p, k) => `${k === 0 ? 'M' : 'L'}${x(seri.indexOf(p))},${y(p.p90)}`).join(' ') +
    ' ' +
    [...gelecek]
      .reverse()
      .map((p) => `L${x(seri.indexOf(p))},${y(p.p10)}`)
      .join(' ') +
    ' Z';
  const etiketler = seri
    .map((p, i) => ({ p, i }))
    .filter(({ i }) => i === 0 || i === bugunI || i === seri.length - 1 || i === bugunI + 7);
  return (
    <Svg width={w} height={h} accessibilityLabel="Kökteki su doluluğu zaman çizgisi">
      {[0.25, 0.5, 0.75, 1].map((v) => (
        <Line
          key={v}
          x1={pad.l}
          x2={w - pad.r}
          y1={y(v)}
          y2={y(v)}
          stroke="#D3E6E3"
          strokeWidth={1}
        />
      ))}
      {[0, 0.5, 1].map((v) => (
        <SvgText
          key={v}
          x={2}
          y={y(v) + 4}
          fill={colors.textMuted}
          fontSize={12}
          fontFamily={fontFamily.semibold}
        >
          {`%${v * 100}`}
        </SvgText>
      ))}
      {bugunI > 0 ? (
        <Rect x={x(bugunI) - 0.5} y={pad.t} width={1.5} height={h - pad.t - pad.b} fill={ALTIN} />
      ) : null}
      <Path d={band} fill={colors.water} fillOpacity={0.18} />
      <Polyline
        points={gecmis.map((p, i) => `${x(i)},${y(p.p50)}`).join(' ')}
        fill="none"
        stroke={colors.forest}
        strokeWidth={2.4}
        strokeLinejoin="round"
      />
      <Polyline
        points={gelecek.map((p) => `${x(seri.indexOf(p))},${y(p.p50)}`).join(' ')}
        fill="none"
        stroke={colors.water}
        strokeWidth={2.4}
        strokeDasharray="5 4"
        strokeLinejoin="round"
      />
      {seri.map((p, i) =>
        p.sulama ? (
          <Circle
            key={`s${i}`}
            cx={x(i)}
            cy={y(p.p50)}
            r={4}
            fill={colors.water}
            stroke="#fff"
            strokeWidth={1.5}
          />
        ) : p.yagis ? (
          <Circle key={`y${i}`} cx={x(i)} cy={y(p.p50)} r={3} fill="#7FB3D5" />
        ) : null,
      )}
      {etiketler.map(({ p, i }) => (
        <SvgText
          key={i}
          x={x(i)}
          y={h - 8}
          fill={colors.textMuted}
          fontSize={12}
          fontFamily={fontFamily.semibold}
          textAnchor={i === 0 ? 'start' : i === seri.length - 1 ? 'end' : 'middle'}
        >
          {p.date === today ? 'bugün' : kisaTarih(p.date)}
        </SvgText>
      ))}
    </Svg>
  );
}

export default function IkizTarimScreen() {
  const params = useLocalSearchParams<{ fieldId?: string }>();
  const router = useRouter();
  const [fields, setFields] = useState<FieldDto[]>([]);
  const [field, setField] = useState<FieldDto | null>(null);
  const [dto, setDto] = useState<TwinDto | null>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'error' | 'nofield' | 'sensoryok'>(
    'loading',
  );
  const [offline, setOffline] = useState(false);
  const [sensorMesaj, setSensorMesaj] = useState('');
  const [soils, setSoils] = useState<SoilRowDto[]>([]);
  const [soil, setSoil] = useState('tinli');
  const [secili, setSecili] = useState(0);
  const [w, setW] = useState(0);
  const [kayitAcik, setKayitAcik] = useState(false);
  const [kayitMm, setKayitMm] = useState('');
  const [kayitTur, setKayitTur] = useState<'sulama' | 'yagis'>('sulama');
  const [kayitGun, setKayitGun] = useState<'bugun' | 'dun'>('bugun');
  const [kayitHata, setKayitHata] = useState<string | null>(null);
  const [neden, setNeden] = useState(false);
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();

  const load = useCallback(
    async (pick?: string, soilKey = soil) => {
      setState('loading');
      let all: FieldDto[];
      try {
        all = await api.fields();
        await kv.set(FIELDS_CACHE, JSON.stringify({ at: new Date().toISOString(), fields: all }));
      } catch {
        const raw = await kv.get(FIELDS_CACHE);
        all = raw ? (JSON.parse(raw) as { fields: FieldDto[] }).fields : [];
      }
      const konumlu = all.filter((f) => f.lat !== null && f.lon !== null);
      setFields(konumlu);
      if (konumlu.length === 0) return setState('nofield');
      const id = pick ?? params.fieldId ?? (await kv.get(SELECTED));
      const f = konumlu.find((x) => x.id === id) ?? konumlu[0]!;
      setField(f);
      await kv.set(SELECTED, f.id);
      try {
        const d = await withDeadline(api.twin(f.id, `soil=${encodeURIComponent(soilKey)}`));
        setDto(d);
        setOffline(false);
        await kv.set(CACHE(f.id), JSON.stringify(d));
        setState('ready');
      } catch (e) {
        // 409: tarlada güncel toprak nemi ölçümü yok. Eski hesap da gösterilmez.
        if (e instanceof ApiError && e.status === 409) {
          await kv.set(CACHE(f.id), '');
          setSensorMesaj(e.message);
          return setState('sensoryok');
        }
        const raw = await kv.get(CACHE(f.id));
        if (raw) {
          setDto(JSON.parse(raw) as TwinDto);
          setOffline(true);
          setState('ready');
        } else setState('error');
      }
    },
    [params.fieldId, soil],
  );

  useFocusEffect(
    useCallback(() => {
      void api.soils().then(setSoils, () => setSoils([]));
      void load();
    }, [load]),
  );

  const siralanmis = useMemo(() => (dto ? siralaSenaryolar(dto.scenarios) : []), [dto]);
  const sec: TwinScenarioDto | undefined = siralanmis[secili] ?? siralanmis[0];
  const seri = useMemo(() => (dto && sec ? grafikSerisi(dto, sec) : []), [dto, sec]);

  const kaydet = async () => {
    if (!field) return;
    const v = Number(kayitMm.replace(',', '.'));
    if (!Number.isFinite(v) || v <= 0 || v > 500)
      return setKayitHata('0 ile 500 mm arasında bir sayı yaz.');
    const d = new Date(Date.now() + 3 * 3_600_000 - (kayitGun === 'dun' ? 86_400_000 : 0));
    try {
      await api.twinAddEvent(field.id, {
        onDate: d.toISOString().slice(0, 10),
        kind: kayitTur,
        mm: v,
      });
      setKayitAcik(false);
      setKayitMm('');
      setKayitHata(null);
      await load(field.id);
    } catch {
      setKayitHata('Kayıt gönderilemedi. Bağlantını kontrol et.');
    }
  };

  const header = <FlowHeader title="İkiz Tarım" />;
  if (state === 'loading') {
    return (
      <FlowScreen>
        {header}
        <Iskelet rows={3} />
      </FlowScreen>
    );
  }
  if (state === 'nofield') {
    return (
      <FlowScreen>
        {header}
        <Card style={styles.kayit} testID="ikiz-tarla-yok">
          <Text style={styles.sonuc}>Tarlanı ekle, ikizini kuralım.</Text>
          <Button label="Arazi ekle" onPress={() => router.push('/tarla-ekle')} />
        </Card>
      </FlowScreen>
    );
  }
  if (state === 'sensoryok' && field) {
    return (
      <FlowScreen>
        {header}
        <TarlaSecici tarlalar={fields} secili={field.id} sec={(id) => void load(id)} />
        <Card style={styles.kayit} testID="ikiz-sensor-yok">
          <Icon name="drop" size={28} color={colors.water} />
          <Text style={styles.sonuc}>İkiz Tarım gerçek sensörle çalışır</Text>
          <Text style={styles.body}>{sensorMesaj}</Text>
          <Text style={styles.small}>
            Toprak nemi sensörünü bağla. İlk ölçüm gelince tarlanın ikizi burada açılır.
          </Text>
          <Button
            label="Sensör ekle"
            testID="ikiz-sensor-ekle"
            onPress={() => router.push({ pathname: '/cihaz-ekle', params: { fieldId: field.id } })}
          />
          <Button
            label="Sensörlerim ve bağlama anlatımı"
            variant="secondary"
            onPress={() => router.push('/iot-sulama')}
          />
        </Card>
      </FlowScreen>
    );
  }
  if (state === 'error' || !dto || !field || !sec) {
    return (
      <FlowScreen>
        {header}
        <YuklemeHatasi onRetry={() => void load()} />
      </FlowScreen>
    );
  }

  const durum = durumKarti(dto);
  const bilgi = dto.mode === 'bilgi';
  const secOzet = senaryoOzeti(sec, field.areaDecare);
  const sahneBoyu = SAHNE + insets.top;
  return (
    <FlowScreen
      kahraman={{
        yukseklik: sahneBoyu,
        zemin: (
          <ToprakKesiti
            w={Math.min(width, 430)}
            h={sahneBoyu}
            ufuk={UFUK + insets.top}
            oran={durum.doluluk}
          />
        ),
        on: (
          <View ref={hedefRef('ikiz.durum')} style={styles.sahne} testID="ikiz-durum">
            <View style={[styles.sahneUst, { top: insets.top + 66 }]} ref={hedefRef('ikiz.tarla')}>
              <Text style={styles.tarlaAdi} numberOfLines={1} testID="ikiz-tarla">
                {field.name}
              </Text>
              {dto.badge ? <Badge label="Bilgi notu" /> : null}
            </View>
            <View style={styles.sahneAlt}>
              <Text style={styles.sahneEtiket}>Kökteki su</Text>
              <Sayi
                deger={durum.doluluk * 100}
                bicim={(n) => `%${Math.round(n)}`}
                style={styles.sahneSayi}
              />
              <Text style={styles.sahneDurum}>{durum.baslik}</Text>
            </View>
          </View>
        ),
      }}
    >
      {header}
      <TarlaSecici
        ref={hedefRef('ikiz.arazi-sec')}
        tarlalar={fields}
        secili={field.id}
        sec={(id) => void load(id)}
      />
      {offline ? <Notice tone="warn">Sunucuya ulaşılamadı; son hesap gösteriliyor.</Notice> : null}

      <Card style={styles.oneri}>
        <Icon name="drop" size={24} color={colors.water} />
        <Text style={styles.oneriYazi} testID="ikiz-oneri">
          {oneriCumlesi(dto)}
        </Text>
      </Card>

      {/* Senaryolar: seçince çizgi ve sonuç satırı değişir. */}
      <Bolum ref={hedefRef('ikiz.senaryo')} title="Ya şunu yaparsam?">
        <View style={styles.izgara}>
          {siralanmis.map((s, i) => {
            const o = senaryoOzeti(s, field.areaDecare);
            const aktif = i === secili;
            return (
              <Yayli
                key={s.label}
                olcek={0.955}
                testID={`ikiz-senaryo-${s.plan.kind}`}
                accessibilityRole="button"
                accessibilityState={{ selected: aktif }}
                accessibilityLabel={`${o.label}. ${o.su}. ${o.stres}. ${o.verim}`}
                onPress={() => setSecili(i)}
                style={[styles.senaryo, aktif && styles.senaryoAktif]}
              >
                <View style={[styles.nokta, styles[o.tone]]} />
                <Text style={[styles.senaryoBaslik, aktif && { color: '#FFFFFF' }]}>{o.label}</Text>
                <Text style={[styles.senaryoSatir, aktif && { color: '#DDF1EE' }]}>
                  {s.waterMm.p50 === 0 ? 'Su yok' : mm(s.waterMm.p50)}
                </Text>
              </Yayli>
            );
          })}
        </View>
        <Card ref={hedefRef('ikiz.zaman')} style={styles.card}>
          <Text style={styles.sonuc}>{secOzet.sikinti}</Text>
          <Text style={styles.small}>
            {secOzet.stres} · {secOzet.verim}
          </Text>
          <View onLayout={(e) => setW(e.nativeEvent.layout.width)}>
            <ZamanCubugu seri={seri} w={w} today={dto.today} />
          </View>
          <View style={styles.isaretler}>
            <Isaret renk={colors.forest} ad="Geçen" />
            <Isaret renk={colors.water} ad="Tahmin" />
            <Isaret renk={ALTIN} ad="Bugün" />
            <Isaret renk="#7FB3D5" ad="Yağış" />
          </View>
        </Card>
      </Bolum>

      {/* Kayıt */}
      <Bolum ref={hedefRef('ikiz.kayit')} title="Kayıt ekle">
        {kayitAcik ? (
          <Card style={styles.kayit}>
            <SekmeAnahtari
              options={[
                { key: 'sulama', label: 'Suladım' },
                { key: 'yagis', label: 'Yağış ölçtüm' },
              ]}
              value={kayitTur}
              onChange={setKayitTur}
            />
            <SekmeAnahtari
              options={[
                { key: 'bugun', label: 'Bugün' },
                { key: 'dun', label: 'Dün' },
              ]}
              value={kayitGun}
              onChange={setKayitGun}
            />
            <View style={styles.mmSatir}>
              <TextInput
                testID="ikiz-kayit-mm"
                value={kayitMm}
                onChangeText={setKayitMm}
                keyboardType="numeric"
                placeholder="30"
                placeholderTextColor="#9DB3B1"
                style={styles.giris}
                accessibilityLabel="Miktar, milimetre"
              />
              <Text style={styles.mmYazi}>mm{'\n'}1 mm = dönüme 1 ton su</Text>
            </View>
            {kayitHata ? <Notice tone="warn">{kayitHata}</Notice> : null}
            <View style={styles.ikili}>
              <Button
                label="Vazgeç"
                variant="secondary"
                style={{ flex: 1 }}
                onPress={() => setKayitAcik(false)}
              />
              <Button
                testID="ikiz-kayit-gonder"
                label="Kaydet"
                style={{ flex: 1 }}
                onPress={() => void kaydet()}
              />
            </View>
          </Card>
        ) : (
          <Button
            testID="ikiz-kayit-ac"
            label="Suladım ya da yağmur yağdı"
            onPress={() => setKayitAcik(true)}
          />
        )}
        {dto.events.length > 0 ? (
          <Card>
            {dto.events
              .slice(-6)
              .reverse()
              .map((e) => (
                <View key={e.id} style={styles.rowBetween}>
                  <Text style={styles.body}>
                    {kisaTarih(e.date)} · {e.kind === 'sulama' ? 'Sulama' : 'Yağış'} {mm(e.mm)}
                  </Text>
                  <Yayli
                    accessibilityRole="button"
                    accessibilityLabel="Kaydı sil"
                    onPress={() =>
                      void api.twinRemoveEvent(field.id, e.id).then(() => load(field.id))
                    }
                    style={styles.sil}
                  >
                    <Text style={styles.silYazi}>Sil</Text>
                  </Yayli>
                </View>
              ))}
          </Card>
        ) : null}
      </Bolum>

      {/* Toprak */}
      {soils.length > 0 ? (
        <Bolum ref={hedefRef('ikiz.toprak')} title="Toprağın hangisi?">
          <View style={styles.secRow}>
            {soils.map((s) => (
              <Chip
                key={s.key}
                label={s.nameTr}
                selected={soil === s.key}
                onPress={() => {
                  setSoil(s.key);
                  void load(field.id, s.key);
                }}
              />
            ))}
          </View>
        </Bolum>
      ) : null}

      {/* Karne ve kaynaklar */}
      <View ref={hedefRef('ikiz.karne')} testID="ikiz-karne" style={styles.karne}>
        <Text style={styles.body}>Tahmin karnesi</Text>
        <Text style={styles.small}>{karneMetni(dto.scorecard)}</Text>
      </View>
      <View style={styles.neden}>
        <Yayli
          ref={hedefRef('ikiz.neden')}
          olcek={0.985}
          accessibilityRole="button"
          accessibilityState={{ expanded: neden }}
          onPress={() => setNeden((v) => !v)}
          style={styles.nedenBas}
          testID="ikiz-neden"
        >
          <Text style={styles.nedenYazi}>Hesap ve kaynaklar</Text>
          <Ok acik={neden} />
        </Yayli>
        <AcilirGovde acik={neden}>
          <View style={styles.nedenGovde}>
            {[
              durum.altBaslik,
              durum.belirsizlik,
              `Toprakta bitkinin alabileceği su: ${mm(dto.state.end.taw)}. Sulama sınırı: ${mm(dto.state.end.raw)}`,
              ...(dto.gdd
                ? [
                    `Isı birikimi: ${Math.round(dto.gdd.sum)} derece-gün (taban ${dto.gdd.baseC}°). ${dto.gdd.source}`,
                  ]
                : []),
              'Grafikteki gölge, tahminin alt ve üst sınırıdır (p10–p90).',
              bilgi
                ? 'Bu hesapta kesinleşmemiş bir girdi var; sonuçlar bilgi notudur, sulama kararı senindir.'
                : 'Vana kendiliğinden açılmaz; sulama kararı ve komutu senindir.',
              dto.sources.method,
              `Kc: ${dto.sources.kc ?? 'yok'}`,
              `Toprak: ${dto.sources.soil ?? 'yok'}`,
              `Kök derinliği ve tükenme oranı: ${dto.sources.waterParams}`,
              `Verim-su: ${dto.sources.yield}`,
              `Hava: ${dto.weather.source} (${dto.weather.version})`,
              ...dto.assumptions,
              sec.yieldLoss.caveat,
            ].map((l) => (
              <Text key={l} style={styles.small}>
                {l}
              </Text>
            ))}
          </View>
        </AcilirGovde>
      </View>
    </FlowScreen>
  );
}

function Isaret({ renk, ad }: { renk: string; ad: string }) {
  return (
    <View style={styles.isaret}>
      <View style={[styles.isaretNokta, { backgroundColor: renk }]} />
      <Text style={styles.isaretYazi}>{ad}</Text>
    </View>
  );
}

const GOLGE = {
  textShadowColor: 'rgba(5,25,30,0.45)',
  textShadowOffset: { width: 0, height: 1 },
  textShadowRadius: 10,
} as const;

const styles = StyleSheet.create({
  card: { gap: 8 },
  body: { fontFamily: fontFamily.bold, fontSize: fontSize.row, color: colors.ink },
  small: {
    fontFamily: fontFamily.medium,
    fontSize: fontSize.small,
    color: colors.textMuted,
    lineHeight: 19,
  },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  sahne: { flex: 1 },
  sahneUst: {
    position: 'absolute',
    left: 20,
    right: 20,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  tarlaAdi: {
    flexShrink: 1,
    fontFamily: fontFamily.extrabold,
    fontSize: 22,
    letterSpacing: -0.4,
    color: '#FFFFFF',
    ...GOLGE,
  },
  sahneAlt: { position: 'absolute', left: 20, bottom: 48, right: 20 },
  sahneEtiket: { fontFamily: fontFamily.bold, fontSize: 15, color: '#FFFFFF', ...GOLGE },
  sahneSayi: {
    fontFamily: fontFamily.extrabold,
    fontSize: 76,
    lineHeight: 86,
    letterSpacing: -4,
    color: '#FFFFFF',
    fontVariant: ['tabular-nums'],
    ...GOLGE,
  },
  sahneDurum: { fontFamily: fontFamily.extrabold, fontSize: 19, color: '#FFFFFF', ...GOLGE },
  oneri: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  oneriYazi: {
    flex: 1,
    fontFamily: fontFamily.bold,
    fontSize: 16,
    lineHeight: 22,
    color: colors.ink,
  },
  izgara: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  senaryo: {
    flexBasis: '46%',
    flexGrow: 1,
    minHeight: 92,
    backgroundColor: colors.surface,
    borderRadius: radius.card,
    padding: 14,
    gap: 4,
    ...elevation.card,
  },
  senaryoAktif: { backgroundColor: colors.forest, ...elevation.raised },
  senaryoBaslik: {
    flex: 1,
    paddingRight: 16,
    fontFamily: fontFamily.extrabold,
    fontSize: fontSize.row,
    lineHeight: 20,
    color: colors.ink,
  },
  senaryoSatir: { fontFamily: fontFamily.semibold, fontSize: 14, color: colors.textMuted },
  nokta: { position: 'absolute', top: 16, right: 14, width: 10, height: 10, borderRadius: 5 },
  iyi: { backgroundColor: '#5FD394' },
  orta: { backgroundColor: ALTIN },
  kotu: { backgroundColor: '#E0567C' },
  sonuc: {
    fontFamily: fontFamily.extrabold,
    fontSize: 18,
    lineHeight: 24,
    letterSpacing: -0.3,
    color: colors.ink,
  },
  isaretler: { flexDirection: 'row', flexWrap: 'wrap', gap: 14 },
  isaret: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  isaretNokta: { width: 9, height: 9, borderRadius: 5 },
  isaretYazi: { fontFamily: fontFamily.semibold, fontSize: 12, color: colors.textMuted },
  kayit: { gap: 12 },
  mmSatir: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  mmYazi: {
    flex: 1,
    fontFamily: fontFamily.semibold,
    fontSize: 14,
    lineHeight: 20,
    color: colors.textMuted,
  },
  giris: {
    width: 128,
    minHeight: 64,
    borderRadius: radius.pill,
    textAlign: 'center',
    fontFamily: fontFamily.extrabold,
    fontSize: 32,
    color: colors.ink,
    backgroundColor: colors.card,
  },
  ikili: { flexDirection: 'row', gap: 10 },
  secRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  sil: { minHeight: 44, minWidth: 44, justifyContent: 'center', alignItems: 'center' },
  silYazi: { fontFamily: fontFamily.bold, fontSize: fontSize.small, color: colors.brick },
  karne: { gap: 2, paddingHorizontal: 4 },
  neden: { backgroundColor: 'rgba(31,110,109,0.07)', borderRadius: radius.card },
  nedenBas: { minHeight: 52, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16 },
  nedenYazi: {
    flex: 1,
    fontFamily: fontFamily.bold,
    fontSize: fontSize.body,
    color: colors.forest,
  },
  nedenGovde: { gap: 10, paddingHorizontal: 16, paddingBottom: 16 },
});
