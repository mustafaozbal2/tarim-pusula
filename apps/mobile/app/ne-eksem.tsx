import { LinearGradient } from 'expo-linear-gradient';
import { hedefRef } from '../src/tanitim/hedef';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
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
  Yayli,
} from '@tarim/ui';
import type { FieldDto, NeEksemDto, NeEksemRankedDto } from '../src/api/client';
import { NetworkError } from '../src/api/client';
import { FlowHeader, FlowScreen, Notice } from '../src/components/FlowParts';
import { Bolum, Liste, ListeSatiri } from '../src/components/Gorsel';
import { Iskelet, YuklemeHatasi } from '../src/components/Yukleme';
import { Acilir, AcilirGovde, Ok } from '../src/design/Hareket';
import { withDeadline } from '../src/load/deadline';
import {
  agacSatiri,
  bantRengi,
  bolgeBasligi,
  dengeCumlesi,
  fiyatSatiri,
  guvenMetni,
  niyetDogrula,
  niyetSatiri,
} from '../src/neeksem/model';
import { kv } from '../src/offline/kvStore';
import { api } from '../src/session';
import { FIELDS_CACHE, SELECTED } from '../src/today/load';

/** Çok yıllık (ağaç/asma) ürünler: ekim sıralaması bunlara uygulanmaz. */
const COK_YILLIK = new Set([
  'antep-fistigi',
  'zeytin',
  'badem',
  'ceviz',
  'incir',
  'nar',
  'findik',
  'uzum',
  'elma',
  'kayisi',
  'seftali',
  'visne',
  'kiraz',
  'portakal',
  'mandalina',
  'limon',
  'hurma',
]);

const ALTIN = '#F2B84B';
const YESIL = '#5FD394';
const CACHE = (id: string) => `cache.neeksem.v1.${id}`;
const RENK: Record<ReturnType<typeof bantRengi>, string> = {
  yesil: YESIL,
  altin: ALTIN,
  kiremit: colors.brick,
  gri: '#9FB3B1',
};

/** Açık / denge / fazla çubuğu: ortada denge çizgisi; sağa doğru açık (fırsat), sola fazla. */
function DengeCubugu({ r }: { r: Pick<NeEksemRankedDto, 'bar' | 'band'> }) {
  const renk = RENK[bantRengi(r.band)];
  const yer = Math.round(r.bar * 100);
  return (
    <View accessibilityLabel={`Denge çubuğu ${yer} / 100`}>
      <View style={styles.cubuk}>
        <View
          style={[
            styles.cubukDolu,
            {
              backgroundColor: renk,
              left: `${Math.min(50, yer)}%`,
              width: `${Math.abs(yer - 50)}%`,
            },
          ]}
        />
        <View style={styles.cubukOrta} />
      </View>
      <View style={styles.cubukUc}>
        <Text style={styles.cubukYazi}>fazla</Text>
        <Text style={styles.cubukYazi}>açık</Text>
      </View>
    </View>
  );
}

export default function NeEksemScreen() {
  const params = useLocalSearchParams<{ fieldId?: string }>();
  const router = useRouter();
  const [fields, setFields] = useState<FieldDto[]>([]);
  const [field, setField] = useState<FieldDto | null>(null);
  const [dto, setDto] = useState<NeEksemDto | null>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'error' | 'nofield'>('loading');
  const [offline, setOffline] = useState(false);
  const [acik, setAcik] = useState<string | null>(null);
  const [tumu, setTumu] = useState(false);
  const [niyetUrun, setNiyetUrun] = useState<string | null>(null);
  const [niyetDekar, setNiyetDekar] = useState('');
  const [niyetHata, setNiyetHata] = useState<string | null>(null);
  const [niyetMesaj, setNiyetMesaj] = useState<string | null>(null);
  const [neden, setNeden] = useState(false);

  const load = useCallback(
    async (pick?: string) => {
      setState('loading');
      let all: FieldDto[];
      try {
        all = await api.fields();
        await kv.set(FIELDS_CACHE, JSON.stringify({ at: new Date().toISOString(), fields: all }));
      } catch {
        const raw = await kv.get(FIELDS_CACHE);
        all = raw ? (JSON.parse(raw) as { fields: FieldDto[] }).fields : [];
      }
      setFields(all);
      if (all.length === 0) return setState('nofield');
      const id = pick ?? params.fieldId ?? (await kv.get(SELECTED));
      const f = all.find((x) => x.id === id) ?? all[0]!;
      setField(f);
      await kv.set(SELECTED, f.id);
      try {
        const d = await withDeadline(api.neEksem(f.id));
        setDto(d);
        setOffline(false);
        await kv.set(CACHE(f.id), JSON.stringify(d));
        setState('ready');
      } catch (e) {
        const raw = await kv.get(CACHE(f.id));
        if (raw) {
          setDto(JSON.parse(raw) as NeEksemDto);
          setOffline(e instanceof NetworkError || true);
          setState('ready');
        } else setState('error');
      }
    },
    [params.fieldId],
  );

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const beyanEt = async () => {
    if (!field || !niyetUrun) return;
    const v = niyetDogrula(niyetDekar, field.areaDecare);
    if (!v.ok) return setNiyetHata(v.hata);
    try {
      await api.neEksemNiyet(field.id, { cropId: niyetUrun, dekar: v.dekar });
      setNiyetUrun(null);
      setNiyetDekar('');
      setNiyetHata(null);
      setNiyetMesaj('Niyetin kaydedildi. Bölge toplamına kişisiz (yalnız dönüm) olarak girer.');
      await load(field.id);
    } catch {
      setNiyetHata('Kayıt gönderilemedi. Bağlantını kontrol et.');
    }
  };
  const niyetSil = async (id: string) => {
    if (!field) return;
    try {
      await api.neEksemNiyetSil(field.id, id);
      await load(field.id);
    } catch {
      setNiyetHata('Silinemedi. Bağlantını kontrol et.');
    }
  };

  const header = <FlowHeader title="Ne Eksem?" />;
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
        <Card style={styles.card} testID="neeksem-tarla-yok">
          <Text style={styles.urunAd}>Tarlanı ekle, ilçene göre sıralayalım.</Text>
          <Button label="Arazi ekle" onPress={() => router.push('/tarla-ekle')} />
        </Card>
      </FlowScreen>
    );
  }
  if (state === 'error' || !dto || !field) {
    return (
      <FlowScreen>
        {header}
        <YuklemeHatasi onRetry={() => void load()} />
      </FlowScreen>
    );
  }

  const ilkUc = dto.ranked.slice(0, 3);
  const kalan = dto.ranked.slice(3);
  const birinci = ilkUc[0];
  const kart = (r: NeEksemRankedDto, i: number) => {
    const acikMi = acik === r.cropId;
    const agac = agacSatiri(r);
    const fiyat = fiyatSatiri(r.priceTrend);
    return (
      <View key={r.cropId} style={styles.urun}>
        <Yayli
          olcek={0.985}
          testID={`neeksem-urun-${r.cropId}`}
          accessibilityRole="button"
          accessibilityState={{ expanded: acikMi }}
          ref={i === 0 ? hedefRef('neeksem.urun') : undefined}
          onPress={() => setAcik(acikMi ? null : r.cropId)}
          style={styles.urunBas}
        >
          <View style={styles.rowBetween}>
            <View style={[styles.sira, i === 0 && styles.siraIlk]}>
              <Text style={[styles.siraYazi, i === 0 && { color: colors.ink }]}>{i + 1}</Text>
            </View>
            <Text style={styles.urunAd} numberOfLines={1}>
              {r.name}
            </Text>
            <Ok acik={acikMi} />
          </View>
          <Text style={styles.urunDenge}>{dengeCumlesi(r)}</Text>
          <DengeCubugu r={r} />
          {r.inDistrictPlan ? (
            <Text style={styles.plan}>Resmî planda</Text>
          ) : r.inProvincePlan ? (
            <Text style={styles.plan}>İl planında</Text>
          ) : null}
          {r.mine !== null ? <Text style={styles.plan}>senin beyanın {r.mine} dönüm</Text> : null}
        </Yayli>
        <AcilirGovde acik={acikMi}>
          <View style={styles.neden}>
            <Text style={styles.etiket}>Neden bu sırada?</Text>
            {[
              ...r.reasons,
              ...(fiyat ? [fiyat] : []),
              ...(agac ? [agac] : []),
              niyetSatiri(r),
              ...(r.balanceSource
                ? [`Kaynak: ${r.balanceSource.source} (${r.balanceSource.period})`]
                : []),
            ].map((x) => (
              <Text key={x} style={styles.small}>
                {x}
              </Text>
            ))}
            {niyetUrun === r.cropId ? (
              <View
                style={styles.niyet}
                ref={hedefRef('neeksem.niyet')}
                testID="neeksem-niyet-kart"
              >
                <Text style={styles.etiket}>Kaç dönüm ekeceksin?</Text>
                <View style={styles.niyetSatir}>
                  <TextInput
                    testID="neeksem-niyet-dekar"
                    value={niyetDekar}
                    onChangeText={setNiyetDekar}
                    keyboardType="numeric"
                    placeholder={field.areaDecare ? String(Math.round(field.areaDecare)) : '10'}
                    placeholderTextColor="#9DB3B1"
                    style={styles.giris}
                    accessibilityLabel="Dekar"
                  />
                  <Button
                    testID="neeksem-niyet-gonder"
                    label="Bildir"
                    style={{ flex: 1, minHeight: 56 }}
                    onPress={() => void beyanEt()}
                  />
                </View>
                {niyetHata ? <Notice tone="warn">{niyetHata}</Notice> : null}
                <Text style={styles.small}>Adın görünmez; yalnız bölge toplamı gösterilir.</Text>
              </View>
            ) : (
              <Button
                testID={`neeksem-niyet-${r.cropId}`}
                label={r.mine !== null ? 'Dönümümü değiştir' : 'Bunu ekeceğim'}
                onPress={() => {
                  setNiyetUrun(r.cropId);
                  setNiyetDekar(r.mine !== null ? String(r.mine) : '');
                  setNiyetHata(null);
                  setNiyetMesaj(null);
                }}
              />
            )}
          </View>
        </AcilirGovde>
      </View>
    );
  };

  return (
    <FlowScreen>
      {header}

      {/* Tarla seçici */}
      <ScrollView
        ref={hedefRef('neeksem.tarla')}
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.secTas}
        contentContainerStyle={styles.secRow}
      >
        {fields.map((f) => (
          <Chip
            key={f.id}
            testID={`neeksem-tarla-${f.id}`}
            label={f.name}
            selected={f.id === field.id}
            onPress={() => (f.id === field.id ? undefined : void load(f.id))}
          />
        ))}
      </ScrollView>
      {offline ? <Notice tone="warn">Sunucuya ulaşılamadı; son hesap gösteriliyor.</Notice> : null}

      <LinearGradient
        colors={['#1F6E6D', '#0E3B37']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.koyu}
      >
        <View ref={hedefRef('neeksem.ozet')} testID="neeksem-ozet" style={{ gap: 4 }}>
          <Text style={styles.koyuUst}>{dto.season} sezonunda açığı en yüksek ürün</Text>
          <Text style={styles.koyuBaslik}>{birinci ? birinci.name : 'Ürün verisi yok'}</Text>
          <Text style={styles.koyuAlt}>Bilgi notudur; karar senin.</Text>
        </View>
        <View style={styles.rowBetween}>
          <View style={{ flex: 1 }}>
            <Text style={styles.koyuYer} testID="neeksem-tarla">
              {field.name}
            </Text>
            <Text style={styles.koyuAlt} testID="neeksem-bolge">
              {[dto.province, dto.district].filter(Boolean).join(' · ') || 'Konum bilinmiyor'}
              {field.areaDecare ? ` · ${Math.round(field.areaDecare)} dönüm` : ''}
            </Text>
          </View>
          {dto.badge ? <Badge label="Bilgi notu" /> : null}
        </View>
      </LinearGradient>

      {field.cropId && COK_YILLIK.has(field.cropId) ? (
        <Notice tone="info">
          Bu tarlada ağaç var. Sıralama, boş tarlaya ekilecek ürünler içindir.
        </Notice>
      ) : null}

      {/* İlk üç */}
      <Bolum title="İlk 3 ürün">{ilkUc.map(kart)}</Bolum>
      {niyetMesaj ? <Notice tone="info">{niyetMesaj}</Notice> : null}

      {/* Benim niyetlerim */}
      {dto.myIntents.length > 0 ? (
        <Bolum title="Ekeceklerim">
          <Liste>
            {dto.myIntents.map((n) => (
              <ListeSatiri
                key={n.id}
                testID={`neeksem-niyetim-${n.cropId}`}
                icon="leaf"
                title={`${n.name}: ${n.dekar} dönüm`}
                sag={
                  <Yayli
                    accessibilityRole="button"
                    accessibilityLabel={`${n.name} niyetini sil`}
                    onPress={() => void niyetSil(n.id)}
                    style={styles.sil}
                  >
                    <Text style={styles.silYazi}>Sil</Text>
                  </Yayli>
                }
              />
            ))}
          </Liste>
        </Bolum>
      ) : null}

      {/* Sıralamanın devamı */}
      {kalan.length > 0 ? (
        <Bolum title="Diğer ürünler">
          <Card ref={hedefRef('neeksem.tablo')} testID="neeksem-tablo">
            {(tumu ? kalan : kalan.slice(0, 3)).map((r, i) => (
              <View key={r.cropId} style={styles.satir}>
                <Text style={styles.satirSira}>{i + 4}</Text>
                <Text style={styles.satirAd} numberOfLines={1}>
                  {r.name}
                </Text>
                <View style={[styles.nokta, { backgroundColor: RENK[bantRengi(r.band)] }]} />
                <Text style={styles.satirBant}>{r.bandLabel ?? ''}</Text>
              </View>
            ))}
            {kalan.length > 3 ? (
              <Button
                label={tumu ? 'Daha az göster' : `Hepsini göster (${kalan.length})`}
                variant="secondary"
                onPress={() => setTumu((v) => !v)}
              />
            ) : null}
          </Card>
        </Bolum>
      ) : null}

      {/* Kısıtlı ürünler: adları açıkta, kural metni dokununca. */}
      {dto.restricted.length > 0 ? (
        <Card ref={hedefRef('neeksem.kisitli')} style={styles.kisitli} testID="neeksem-kisitli">
          <Text style={styles.kisitliBas}>Dikmeden önce izin gerekenler</Text>
          <Text style={styles.kisitliAd}>
            {[...new Set(dto.restricted.map((r) => r.name.replace(/\s*\(.*/, '')))].join(', ')}
          </Text>
          <Acilir baslik="Kuralı gör" style={{ backgroundColor: 'rgba(90,61,0,0.07)' }}>
            {dto.restricted.map((r) => (
              <Text key={r.cropId} style={styles.small}>
                {r.name}: {r.bandLabel ?? 'denge verisi yok'}; {r.restricted?.rule}
              </Text>
            ))}
          </Acilir>
        </Card>
      ) : null}

      {/* Kaynaklar */}
      <View style={styles.kaynak}>
        <Yayli
          ref={hedefRef('neeksem.neden')}
          olcek={0.985}
          accessibilityRole="button"
          accessibilityState={{ expanded: neden }}
          onPress={() => setNeden((v) => !v)}
          style={styles.kaynakBas}
          testID="neeksem-neden"
        >
          <Text style={styles.kaynakYazi}>Hesap ve kaynaklar</Text>
          <Ok acik={neden} />
        </Yayli>
        <AcilirGovde acik={neden}>
          <View style={styles.kaynakGovde}>
            {[
              'Açık oranı = 1 − yeterlilik/100 (TÜİK bitkisel ürün denge tabloları). Sıralama puanı = açık + resmî plan + fiyat eğilimi; ağırlıklar uygulamanın seçimidir.',
              bolgeBasligi(dto),
              ...dto.sources.balance.map((x) => `Denge: ${x}`),
              dto.sources.plan
                ? `Resmî ürün deseni: ${dto.sources.plan}`
                : 'Resmî ürün deseni: yok',
              dto.sources.restriction
                ? `Bahçe kısıtı: ${dto.sources.restriction}`
                : 'Bahçe kısıtı: yok',
              `Fiyat: ${dto.sources.prices}`,
              `Güven düzeyi: ${guvenMetni(dto.confidence)}. ${dto.confidenceLabel}`,
              ...dto.assumptions,
              ...(dto.noData.length > 0
                ? [`Denge verisi olmayan ürünler: ${dto.noData.map((n) => n.name).join(', ')}`]
                : []),
              'Uydu sınıflandırması (Olofsson vd. 2014) ÇKS etiketleri bağlanınca hesaba katılır.',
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

const styles = StyleSheet.create({
  card: { gap: 12 },
  small: {
    fontFamily: fontFamily.medium,
    fontSize: 14,
    color: colors.textMuted,
    lineHeight: 20,
  },
  etiket: { fontFamily: fontFamily.extrabold, fontSize: fontSize.body, color: colors.ink },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 10,
  },
  koyu: { borderRadius: 26, padding: 20, gap: 18, ...elevation.raised },
  koyuUst: { fontFamily: fontFamily.semibold, fontSize: 14, color: '#CFE7E2' },
  koyuBaslik: {
    fontFamily: fontFamily.extrabold,
    fontSize: 38,
    lineHeight: 46,
    letterSpacing: -1.2,
    color: '#FFFFFF',
  },
  koyuYer: { fontFamily: fontFamily.bold, fontSize: 16, color: '#FFFFFF' },
  koyuAlt: { fontFamily: fontFamily.semibold, fontSize: 13, color: '#CFE7E2' },
  urun: { backgroundColor: colors.surface, borderRadius: radius.card, ...elevation.card },
  urunBas: { padding: 16, gap: 8 },
  sira: {
    width: 34,
    height: 34,
    borderRadius: 12,
    backgroundColor: colors.pistachio,
    alignItems: 'center',
    justifyContent: 'center',
  },
  siraIlk: { backgroundColor: ALTIN },
  siraYazi: { fontFamily: fontFamily.extrabold, fontSize: 16, color: colors.forest },
  urunAd: {
    flex: 1,
    fontFamily: fontFamily.extrabold,
    fontSize: 20,
    letterSpacing: -0.3,
    color: colors.ink,
  },
  urunDenge: {
    fontFamily: fontFamily.semibold,
    fontSize: 14,
    lineHeight: 20,
    color: colors.textMuted,
  },
  plan: { fontFamily: fontFamily.bold, fontSize: 13, color: colors.forest },
  cubuk: { height: 10, borderRadius: 5, backgroundColor: '#E3ECEB', overflow: 'hidden' },
  cubukDolu: { position: 'absolute', top: 0, bottom: 0 },
  cubukOrta: {
    position: 'absolute',
    left: '50%',
    marginLeft: -1,
    top: 0,
    bottom: 0,
    width: 2,
    backgroundColor: colors.ink,
  },
  cubukUc: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 3 },
  cubukYazi: { fontFamily: fontFamily.semibold, fontSize: 12, color: colors.textMuted },
  neden: { gap: 8, paddingHorizontal: 16, paddingBottom: 16 },
  niyet: { gap: 10, marginTop: 4 },
  niyetSatir: { flexDirection: 'row', gap: 10 },
  giris: {
    width: 112,
    minHeight: 56,
    borderRadius: radius.pill,
    textAlign: 'center',
    fontFamily: fontFamily.extrabold,
    fontSize: 26,
    color: colors.ink,
    backgroundColor: colors.card,
  },
  satir: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 46 },
  satirSira: { width: 24, fontFamily: fontFamily.bold, fontSize: 14, color: colors.textMuted },
  satirAd: { flex: 1, fontFamily: fontFamily.bold, fontSize: fontSize.row, color: colors.ink },
  satirBant: { fontFamily: fontFamily.semibold, fontSize: 13, color: colors.textMuted },
  nokta: { width: 9, height: 9, borderRadius: 5 },
  secTas: { marginHorizontal: -16, flexGrow: 0 },
  secRow: { gap: 8, paddingVertical: 4, paddingHorizontal: 16 },
  sil: { minHeight: 44, minWidth: 44, justifyContent: 'center', alignItems: 'center' },
  silYazi: { fontFamily: fontFamily.bold, fontSize: fontSize.small, color: colors.brick },
  kisitli: { gap: 8, backgroundColor: colors.amberSoft },
  kisitliBas: { fontFamily: fontFamily.extrabold, fontSize: 16, color: colors.amberText },
  kisitliAd: { fontFamily: fontFamily.semibold, fontSize: 14, color: colors.amberText },
  kaynak: { backgroundColor: 'rgba(31,110,109,0.07)', borderRadius: radius.card },
  kaynakBas: { minHeight: 52, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16 },
  kaynakYazi: {
    flex: 1,
    fontFamily: fontFamily.bold,
    fontSize: fontSize.body,
    color: colors.forest,
  },
  kaynakGovde: { gap: 10, paddingHorizontal: 16, paddingBottom: 16 },
});
