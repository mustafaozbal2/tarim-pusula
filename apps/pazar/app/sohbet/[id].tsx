import { colors, radius } from '@tarim/ui';
import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, Text, View } from 'react-native';
import { api, SIKAYET_NEDENLERI, type Mesaj, type SikayetNeden, type Sohbet } from '../../src/api';
import { bugunTr, gun, kg, puanYazi, sayi, tl } from '../../src/bicim';
import { Alan, Dugme, Kart, Not, Sayfa, Secim, useVeri, Yazi, Yukleniyor } from '../../src/ui';

/** Sohbet: mesaj, teklif (talepte TL/kg + kg, ilanda toplam TL), kabul, puan ve şikâyet. Yeni mesaj anında gelir (uzun yoklama). */
export default function SohbetEkrani() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { veri: s, hata, yenile } = useVeri(() => api.sohbet(id), [id]);
  const [metin, setMetin] = useState('');
  const [teklifAcik, setTeklifAcik] = useState(false);
  const [fiyat, setFiyat] = useState('');
  const [miktar, setMiktar] = useState('');
  const [mesgul, setMesgul] = useState(false);
  const [islemHata, setIslemHata] = useState<string | null>(null);

  const [sikayetAcik, setSikayetAcik] = useState(false);
  const [sikayetNeden, setSikayetNeden] = useState<SikayetNeden | null>(null);
  const [sikayetSonuc, setSikayetSonuc] = useState<string | null>(null);
  const sonMesaj = s?.mesajlar.at(-1)?.id ?? 0;
  const hazir = !!s;

  useEffect(() => {
    // Uzun yoklama: sunucu yeni mesaj gelene (ya da ~25 sn) kadar yanıtı tutar; gelince sohbet yenilenir.
    // Ağ koparsa 5 sn beklenip tekrar denenir; ekrandan çıkınca durur.
    if (!hazir) return;
    let dur = false;
    void (async () => {
      while (!dur) {
        try {
          const r = await api.bekle(id, sonMesaj);
          if (dur) return;
          if (r.yeni) {
            await yenile();
            return; // sonMesaj değişince efekt yeniden kurulur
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
        <Not>{hata}</Not>
      </Sayfa>
    );
  if (!s) return <Yukleniyor />;
  const talep = s.konu.tur === 'talep';

  const calistir = async (fn: () => Promise<unknown>) => {
    setMesgul(true);
    setIslemHata(null);
    try {
      await fn();
      await yenile();
    } catch (e) {
      setIslemHata((e as Error).message);
    } finally {
      setMesgul(false);
    }
  };

  const gonder = () =>
    calistir(async () => {
      if (teklifAcik) {
        const f = sayi(fiyat);
        const m = talep ? sayi(miktar) : null;
        if (!f) throw new Error(talep ? 'Kilo fiyatını yazın' : 'Fiyatı yazın');
        if (talep && !m) throw new Error('Miktarı kg olarak yazın');
        const yazi =
          metin.trim() || (talep ? `Teklifim: ${tl(f)}/kg, ${kg(m!)}` : `Teklifim: ${tl(f)}`);
        await api.mesaj(s.id, { metin: yazi, teklifFiyat: f, ...(m ? { teklifMiktar: m } : {}) });
      } else {
        if (!metin.trim()) return;
        await api.mesaj(s.id, { metin: metin.trim() });
      }
      setMetin('');
      setFiyat('');
      setMiktar('');
      setTeklifAcik(false);
    });

  // Kabul edilebilecek teklif: karşı tarafın en son teklifi.
  const sonKarsiTeklif = [...s.mesajlar].reverse().find((m) => !m.benim && m.teklifFiyat);

  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <Sayfa>
        <Konu s={s} />
        {s.mesajlar.map((m) => (
          <Balon key={m.id} m={m} talep={talep} />
        ))}
        {s.anlasma ? (
          <Kart>
            <Yazi kalin>
              Anlaşma:{' '}
              {talep
                ? `${tl(s.anlasma.fiyat)}/kg${s.anlasma.miktar ? `, ${kg(s.anlasma.miktar)}` : ''}`
                : tl(s.anlasma.fiyat)}
            </Yazi>
            <Yazi soluk>
              Teslimat ve ödemeyi mesajla kararlaştırın. Pusula Pazar ödemeye aracılık etmez.
            </Yazi>
            {s.benimPuanim ? (
              <Yazi>Verdiğiniz puan: {s.benimPuanim} / 5</Yazi>
            ) : (
              <>
                <Yazi>{s.karsi.ad} ile alışverişinizi puanlayın:</Yazi>
                <Secim
                  secenekler={(['1', '2', '3', '4', '5'] as const).map((p) => [p, p] as const)}
                  deger={null}
                  sec={(p) => void calistir(() => api.puan(s.id, Number(p)))}
                />
              </>
            )}
          </Kart>
        ) : sonKarsiTeklif ? (
          <Dugme
            etiket={`Teklifi kabul et (${tl(sonKarsiTeklif.teklifFiyat)}${talep ? '/kg' : ''})`}
            mesgul={mesgul}
            onPress={() => void calistir(() => api.kabul(s.id, sonKarsiTeklif.id))}
          />
        ) : null}
        {islemHata ? <Not>{islemHata}</Not> : null}
        {sikayetSonuc ? <Not ton="bilgi">{sikayetSonuc}</Not> : null}
        {sikayetAcik ? (
          <Kart>
            <Yazi kalin>Neden şikâyet ediyorsunuz?</Yazi>
            <Secim secenekler={SIKAYET_NEDENLERI} deger={sikayetNeden} sec={setSikayetNeden} />
            <Dugme
              etiket="Şikâyeti gönder"
              tur="tehlike"
              mesgul={mesgul}
              devreDisi={!sikayetNeden}
              onPress={() =>
                void calistir(async () => {
                  await api.sikayet({ hedefTur: 'sohbet', hedefId: s.id, neden: sikayetNeden! });
                  setSikayetAcik(false);
                  setSikayetSonuc('Şikâyetiniz alındı. Yöneticiler inceleyecek.');
                })
              }
            />
          </Kart>
        ) : (
          <Dugme etiket="Şikâyet et" tur="ikinci" onPress={() => setSikayetAcik(true)} />
        )}
        <Kart>
          {teklifAcik ? (
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <View style={{ flex: 1 }}>
                <Alan
                  etiket={talep ? 'Fiyat (TL/kg)' : 'Fiyat (TL)'}
                  value={fiyat}
                  onChangeText={setFiyat}
                  keyboardType="decimal-pad"
                />
              </View>
              {talep ? (
                <View style={{ flex: 1 }}>
                  <Alan
                    etiket="Miktar (kg)"
                    value={miktar}
                    onChangeText={setMiktar}
                    keyboardType="decimal-pad"
                  />
                </View>
              ) : null}
            </View>
          ) : null}
          <Alan etiket="Mesaj" value={metin} onChangeText={setMetin} multiline maxLength={1000} />
          <View style={{ flexDirection: 'row', gap: 8 }}>
            {!s.anlasma ? (
              <View style={{ flex: 1 }}>
                <Dugme
                  etiket={teklifAcik ? 'Teklifsiz' : 'Teklif ekle'}
                  tur="ikinci"
                  onPress={() => setTeklifAcik((v) => !v)}
                />
              </View>
            ) : null}
            <View style={{ flex: 1 }}>
              <Dugme etiket="Gönder" mesgul={mesgul} onPress={() => void gonder()} />
            </View>
          </View>
        </Kart>
      </Sayfa>
    </KeyboardAvoidingView>
  );
}

function Konu({ s }: { s: Sohbet }) {
  const k = s.konu;
  return (
    <Kart>
      <Yazi kalin>{s.karsi.ad}</Yazi>
      <Yazi soluk>{puanYazi(s.karsi.puan)}</Yazi>
      {k.tur === 'talep' ? (
        <Yazi>
          Talep: {kg(k.miktarKg)} {k.baslik} · son tarih {gun(k.sonTarih, bugunTr())}
          {k.fiyatTlKg ? ` · beklenen ${tl(k.fiyatTlKg)}/kg` : ''}
        </Yazi>
      ) : (
        <Yazi>
          İlan: {k.baslik} · {tl(k.fiyatTl)}
          {k.aktif ? '' : ' (kaldırıldı)'}
        </Yazi>
      )}
    </Kart>
  );
}

function Balon({ m, talep }: { m: Mesaj; talep: boolean }) {
  return (
    <View
      style={{
        alignSelf: m.benim ? 'flex-end' : 'flex-start',
        maxWidth: '85%',
        backgroundColor: m.benim ? colors.forest : colors.surface,
        borderRadius: radius.card,
        padding: 12,
        gap: 4,
      }}
    >
      {m.teklifFiyat ? (
        <Text style={{ fontWeight: '800', color: m.benim ? colors.onForest : colors.forest }}>
          Teklif: {tl(m.teklifFiyat)}
          {talep ? '/kg' : ''}
          {m.teklifMiktar ? ` · ${kg(m.teklifMiktar)}` : ''}
        </Text>
      ) : null}
      <Text style={{ color: m.benim ? colors.onForest : '#1E2B2A', fontSize: 15 }}>{m.metin}</Text>
      <Text style={{ color: m.benim ? '#CFE7E5' : colors.textMuted, fontSize: 12 }}>
        {new Date(m.createdAt).toLocaleString('tr-TR', {
          day: 'numeric',
          month: 'short',
          hour: '2-digit',
          minute: '2-digit',
        })}
      </Text>
    </View>
  );
}
