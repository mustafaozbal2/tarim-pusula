import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Text, TextInput } from '../../src/Metin';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { api, type Mesaj, type Sohbet } from '../../src/api';
import { bugunTr, gun, gunTr, kg, puanYazi, sayi, tl, zaman } from '../../src/bicim';
import { Harf } from '../../src/Harf';
import { Ikon } from '../../src/Ikon';
import { useGonderim } from '../../src/kimlik';
import { Klavye } from '../../src/Klavye';
import { OnayliDugme } from '../../src/OnayliDugme';
import { useOturum } from '../../src/oturum';
import { gondermedenUyari } from '../../src/risk';
import { RiskNotu } from '../../src/RiskNotu';
import { Sikayet } from '../../src/Sikayet';
import {
  Alan,
  Dugme,
  Hata,
  Kart,
  Not,
  r,
  Rozet,
  Sayfa,
  useVeri,
  Yanyana,
  yazi,
  Yazi,
  Yukleniyor,
} from '../../src/ui';

/**
 * Sohbet: üstte konu, ortada mesajlar (en yenisi altta), altta sabit yazma kutusu. Teklif: talep ve ürün ilanında
 * TL/kg + kg, ekipman ilanında toplam TL. Yeni mesaj anında gelir (uzun yoklama).
 */
export default function SohbetEkrani() {
  const { id, teklif } = useLocalSearchParams<{ id: string; teklif?: string }>();
  const router = useRouter();
  const { bottom } = useSafeAreaInsets();
  const { okunmamisYenile } = useOturum();
  const { veri: s, hata, yenile } = useVeri(() => api.sohbet(id), [id]);
  const [metin, setMetin] = useState('');
  const [teklifAcik, setTeklifAcik] = useState(teklif === '1');
  const [fiyat, setFiyat] = useState('');
  const [miktar, setMiktar] = useState('');
  const [mesgul, setMesgul] = useState(false);
  const [islemHata, setIslemHata] = useState<string | null>(null);
  const [ayrinti, setAyrinti] = useState(false);
  const liste = useRef<ComponentRef<typeof ScrollView>>(null);
  const gonderim = useGonderim();

  const sonMesaj = s?.mesajlar.at(-1)?.id ?? 0;
  const hazir = !!s;

  useEffect(() => {
    if (hazir) void okunmamisYenile();
  }, [hazir, sonMesaj, okunmamisYenile]);

  useEffect(() => {
    // Uzun yoklama: sunucu yeni mesaj gelene (ya da ~25 sn) kadar yanıtı tutar; gelince sohbet yenilenir.
    // Ağ koparsa 5 sn beklenip tekrar denenir; ekrandan çıkınca durur.
    if (!hazir) return;
    let dur = false;
    void (async () => {
      while (!dur) {
        try {
          const x = await api.bekle(id, sonMesaj);
          if (dur) return;
          // sonMesaj değişince efekt yeniden kurulur; yenileme düşerse döngü sürer ve tekrar dener.
          if (x.yeni) {
            await yenile();
            await new Promise((ok) => setTimeout(ok, 1_000));
          }
        } catch {
          if (dur) return;
          await new Promise((ok) => setTimeout(ok, 5_000));
        }
      }
    })();
    return () => {
      dur = true;
    };
  }, [id, sonMesaj, yenile, hazir]);

  if (hata && !s)
    return (
      <Sayfa>
        <Hata metin={hata} yenile={yenile} />
      </Sayfa>
    );
  if (!s)
    return (
      <Sayfa>
        <Yukleniyor />
      </Sayfa>
    );
  // Kilo üzerinden pazarlık: esnaf talebi ve ürün ilanı.
  const kilo = s.konu.tur === 'talep' || s.konu.miktarKg !== null;

  const calistir = async (fn: () => Promise<unknown>) => {
    setMesgul(true);
    setIslemHata(null);
    try {
      await fn();
    } catch (e) {
      setIslemHata((e as Error).message);
    } finally {
      // Yanıt yolda kaybolmuş olabilir: hata olsa da sunucudaki son durum gösterilir.
      await yenile();
      setMesgul(false);
    }
  };

  const f = sayi(fiyat);
  const m = sayi(miktar);
  const gonder = () =>
    calistir(async () => {
      if (teklifAcik) {
        if (!f) throw new Error(kilo ? 'Kilo fiyatını yazın' : 'Fiyatı yazın');
        if (kilo && !m) throw new Error('Miktarı kg olarak yazın');
        const b = {
          metin: metin.trim() || (kilo ? `Teklifim: ${tl(f)}/kg, ${kg(m!)}` : `Teklifim: ${tl(f)}`),
          teklifFiyat: f,
          ...(kilo ? { teklifMiktar: m! } : {}),
        };
        await api.mesaj(s.id, { ...b, istemciNo: gonderim.al(b) });
      } else {
        const b = { metin: metin.trim() };
        if (!b.metin) return;
        await api.mesaj(s.id, { ...b, istemciNo: gonderim.al(b) });
      }
      gonderim.bitti();
      setMetin('');
      setFiyat('');
      setMiktar('');
      setTeklifAcik(false);
    });

  // Kabul edilebilecek teklif: karşı tarafın en son teklifi.
  const sonKarsiTeklif =
    s.anlasma || s.kapali
      ? undefined
      : [...s.mesajlar].reverse().find((x) => !x.benim && x.teklifFiyat);
  const teklifYazisi = (x: { teklifFiyat: number | null; teklifMiktar: number | null }) =>
    `${tl(x.teklifFiyat)}${kilo ? '/kg' : ''}${x.teklifMiktar ? `, ${kg(x.teklifMiktar)}` : ''}`;

  return (
    <Klavye>
      <View style={{ flex: 1, backgroundColor: r.background }}>
        <Konu
          s={s}
          acik={ayrinti}
          onPress={() => {
            if (s.konu.tur === 'ilan') router.push(`/ilan/${s.konu.id}`);
            else setAyrinti(!ayrinti);
          }}
        />
        <ScrollView
          ref={liste}
          style={{ flex: 1 }}
          contentContainerStyle={{ padding: 14, gap: 8 }}
          keyboardShouldPersistTaps="handled"
          onContentSizeChange={() => liste.current?.scrollToEnd({ animated: false })}
        >
          {s.eskiVar ? <Text style={st.gun}>Yalnız en yeni mesajlar gösteriliyor</Text> : null}
          {!s.mesajlar.length ? (
            <Text style={st.gun}>
              {s.benimRolum === 'satici'
                ? 'Fiyatınızı ve miktarı yazın; alıcıya hemen haber gider.'
                : 'Merak ettiğinizi yazın; karşı tarafa hemen haber gider.'}
            </Text>
          ) : null}
          {s.mesajlar.map((x, n) => {
            const g = gunTr(x.createdAt);
            return (
              <View key={x.id} style={{ gap: 8 }}>
                {n === 0 || gunTr(s.mesajlar[n - 1]!.createdAt) !== g ? (
                  <Text style={st.gun}>{g}</Text>
                ) : null}
                <Balon m={x} teklif={x.teklifFiyat ? teklifYazisi(x) : null} />
                {!x.benim ? <RiskNotu metin={x.metin} /> : null}
              </View>
            );
          })}
          {sonKarsiTeklif ? (
            <OnayliDugme
              etiket={`Teklifi kabul et: ${teklifYazisi(sonKarsiTeklif)}`}
              ikon="tamam"
              tur="ana"
              soru={`${teklifYazisi(sonKarsiTeklif)} ile anlaşılsın mı? Geri alınamaz.`}
              evet="Kabul et"
              mesgul={mesgul}
              onPress={() => void calistir(() => api.kabul(s.id, sonKarsiTeklif.id))}
            />
          ) : null}
          {s.anlasma ? (
            <Kart>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Ikon ad="tamam" renk={r.forest} kalinlik={3} />
                <Yazi kalin>
                  Anlaştınız:{' '}
                  {teklifYazisi({ teklifFiyat: s.anlasma.fiyat, teklifMiktar: s.anlasma.miktar })}
                </Yazi>
              </View>
              {s.anlasma.miktar ? (
                <Yazi>Toplam {tl(s.anlasma.fiyat * s.anlasma.miktar)}</Yazi>
              ) : null}
              <Yazi soluk>
                Teslimat ve ödemeyi mesajla kararlaştırın. Pusula Pazar ödemeye aracılık etmez.
              </Yazi>
              <Yazi>
                {s.benimPuanim ? 'Verdiğiniz puan:' : `${s.karsi.ad} ile alışverişinizi puanlayın:`}
              </Yazi>
              <View style={{ flexDirection: 'row', gap: 4 }}>
                {[1, 2, 3, 4, 5].map((p) => (
                  <Pressable
                    key={p}
                    accessibilityRole="button"
                    accessibilityLabel={`${p} puan ver`}
                    accessibilityState={{ selected: s.benimPuanim === p }}
                    disabled={mesgul}
                    onPress={() => void calistir(() => api.puan(s.id, p))}
                    style={st.yildiz}
                  >
                    <Ikon
                      ad="yildiz"
                      boy={30}
                      renk={(s.benimPuanim ?? 0) >= p ? '#C98A00' : '#B9C6C5'}
                      kalinlik={(s.benimPuanim ?? 0) >= p ? 3 : 1.8}
                    />
                  </Pressable>
                ))}
              </View>
            </Kart>
          ) : null}
          <Sikayet hedefTur="sohbet" hedefId={s.id} />
          {!s.engelledim ? (
            <OnayliDugme
              etiket="Bu kişiyi engelle"
              tur="yazi"
              soru="Engellerseniz birbirinize yazamaz, ilan ve taleplerinizi göremezsiniz."
              evet="Engelle"
              mesgul={mesgul}
              onPress={() => void calistir(() => api.engelle(s.id))}
            />
          ) : null}
        </ScrollView>

        <View style={[st.yaz, { paddingBottom: 10 + bottom }]}>
          {islemHata ? <Not>{islemHata}</Not> : null}
          {s.kapali ? (
            <>
              <Not ton="bilgi">
                {s.engelledim
                  ? 'Bu kişiyi engellediniz.'
                  : 'Bu görüşme kapalı; mesaj gönderilemez.'}
              </Not>
              {s.engelledim ? (
                <Dugme
                  etiket="Engeli kaldır"
                  tur="ikinci"
                  mesgul={mesgul}
                  onPress={() => void calistir(() => api.engelKaldir(s.id))}
                />
              ) : null}
            </>
          ) : (
            <>
              {teklifAcik && !s.anlasma ? (
                <View style={{ gap: 6 }}>
                  <Yanyana>
                    {[
                      <Alan
                        key="f"
                        etiket={kilo ? 'Kilo fiyatı' : 'Teklifiniz'}
                        ek="TL"
                        value={fiyat}
                        onChangeText={setFiyat}
                        keyboardType="decimal-pad"
                      />,
                      kilo ? (
                        <Alan
                          key="m"
                          etiket="Miktar"
                          ek="kg"
                          value={miktar}
                          onChangeText={setMiktar}
                          keyboardType="decimal-pad"
                        />
                      ) : null,
                    ]}
                  </Yanyana>
                  {kilo && f && m ? <Yazi soluk>Toplam {tl(f * m)}</Yazi> : null}
                </View>
              ) : null}
              {gondermedenUyari(metin) ? <Not ton="bilgi">{gondermedenUyari(metin)}</Not> : null}
              <View style={{ flexDirection: 'row', gap: 8, alignItems: 'flex-end' }}>
                {!s.anlasma ? (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={teklifAcik ? 'Tekliften vazgeç' : 'Teklif ver'}
                    accessibilityState={{ expanded: teklifAcik }}
                    onPress={() => setTeklifAcik(!teklifAcik)}
                    style={[st.teklif, teklifAcik && { backgroundColor: r.wheat }]}
                  >
                    <Ikon ad={teklifAcik ? 'kapat' : 'tl'} boy={19} renk={r.ink} />
                    {teklifAcik ? null : <Text style={st.teklifYazi}>Teklif</Text>}
                  </Pressable>
                ) : null}
                <TextInput
                  accessibilityLabel="Mesaj"
                  value={metin}
                  onChangeText={setMetin}
                  multiline
                  rows={1}
                  maxLength={1000}
                  placeholder={teklifAcik ? 'Not (isteğe bağlı)' : 'Mesaj yazın'}
                  placeholderTextColor="#6F8180"
                  style={st.kutu}
                />
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Gönder"
                  disabled={mesgul || (!teklifAcik && !metin.trim())}
                  onPress={() => void gonder()}
                  style={[
                    st.gonder,
                    (mesgul || (!teklifAcik && !metin.trim())) && { opacity: 0.45 },
                  ]}
                >
                  {mesgul ? (
                    <ActivityIndicator color="#FFFFFF" />
                  ) : (
                    <Ikon ad="gonder" boy={21} renk="#FFFFFF" />
                  )}
                </Pressable>
              </View>
            </>
          )}
        </View>
      </View>
    </Klavye>
  );
}

function Konu({ s, acik, onPress }: { s: Sohbet; acik: boolean; onPress: () => void }) {
  const k = s.konu;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${s.karsi.ad}, ${k.baslik}`}
      onPress={onPress}
      style={st.konu}
    >
      <Harf ad={s.karsi.ad} boy={42} />
      <View style={{ flex: 1, gap: 1 }}>
        <Text style={st.ad} numberOfLines={1}>
          {s.karsi.ad}
        </Text>
        <Text style={st.konuYazi} numberOfLines={acik ? 4 : 1}>
          {k.tur === 'talep'
            ? `${kg(k.miktarKg)} ${k.baslik} arıyor · ${gun(k.sonTarih, bugunTr())}${k.fiyatTlKg ? ` · beklenen ${tl(k.fiyatTlKg)}/kg` : ''}`
            : `${k.baslik} · ${tl(k.fiyatTl)}${k.miktarKg ? `/kg · ${kg(k.miktarKg)}` : ''}`}
        </Text>
        <Text style={st.puan}>{puanYazi(s.karsi.puan)}</Text>
      </View>
      {k.tur === 'ilan' && (k.satildi || !k.aktif) ? (
        <Rozet ton="gri">{k.satildi ? 'Satıldı' : 'Kaldırıldı'}</Rozet>
      ) : k.tur === 'ilan' ? (
        <Ikon ad="sag" boy={16} renk={r.textMuted} />
      ) : null}
    </Pressable>
  );
}

function Balon({ m, teklif }: { m: Mesaj; teklif: string | null }) {
  const renk = m.benim ? '#FFFFFF' : r.ink;
  return (
    <View
      style={[
        st.balon,
        m.benim
          ? { alignSelf: 'flex-end', backgroundColor: r.forest, borderBottomRightRadius: 6 }
          : { alignSelf: 'flex-start', backgroundColor: r.surface, borderBottomLeftRadius: 6 },
      ]}
    >
      {teklif ? (
        <View style={[st.teklifKutu, { backgroundColor: m.benim ? '#175655' : r.amberSoft }]}>
          <Ikon ad="tl" boy={15} renk={m.benim ? '#FFE3A6' : r.amberText} />
          <Text
            style={{
              fontFamily: yazi.extrabold,
              fontSize: 15,
              color: m.benim ? '#FFE3A6' : r.amberText,
            }}
          >
            {teklif}
          </Text>
        </View>
      ) : null}
      <Text style={{ color: renk, fontFamily: yazi.medium, fontSize: 15, lineHeight: 21 }}>
        {m.metin}
      </Text>
      <Text style={[st.saat, { color: m.benim ? '#D5ECEA' : r.textMuted }]}>
        {zaman(m.createdAt, new Date(m.createdAt))}
      </Text>
    </View>
  );
}

const st = StyleSheet.create({
  konu: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: r.surface,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: r.border,
  },
  ad: { fontFamily: yazi.extrabold, fontSize: 16, color: r.ink },
  konuYazi: { fontFamily: yazi.semibold, fontSize: 13, color: r.forest },
  puan: { fontFamily: yazi.medium, fontSize: 12, color: r.textMuted },
  gun: {
    alignSelf: 'center',
    textAlign: 'center',
    fontFamily: yazi.semibold,
    fontSize: 12,
    color: r.textMuted,
    paddingVertical: 4,
  },
  balon: { maxWidth: '82%', borderRadius: 18, paddingHorizontal: 13, paddingVertical: 9, gap: 4 },
  teklifKutu: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 6,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 10,
  },
  saat: { alignSelf: 'flex-end', fontFamily: yazi.medium, fontSize: 11 },
  yildiz: { width: 46, height: 46, alignItems: 'center', justifyContent: 'center' },
  yaz: {
    paddingHorizontal: 12,
    paddingTop: 10,
    gap: 10,
    backgroundColor: r.surface,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: r.border,
  },
  teklif: {
    height: 48,
    minWidth: 48,
    paddingHorizontal: 11,
    borderRadius: 16,
    backgroundColor: r.amberSoft,
    flexDirection: 'row',
    gap: 5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  teklifYazi: { fontFamily: yazi.bold, fontSize: 14, color: r.ink },
  kutu: {
    flex: 1,
    minWidth: 0,
    minHeight: 48,
    maxHeight: 120,
    borderRadius: 16,
    backgroundColor: '#F0F4F4',
    paddingHorizontal: 14,
    paddingVertical: 13,
    fontFamily: yazi.medium,
    fontSize: 15,
    color: r.ink,
  },
  gonder: {
    width: 48,
    height: 48,
    borderRadius: 16,
    backgroundColor: r.forest,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
