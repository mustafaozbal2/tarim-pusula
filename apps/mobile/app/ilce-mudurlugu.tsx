import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Button, Card, colors, Durum, fontFamily, fontSize } from '@tarim/ui';
import type { IlceMudurluguDto } from '../src/api/client';
import { Screen } from '../src/components/Screen';
import { Iskelet, YuklemeHatasi } from '../src/components/Yukleme';
import { withDeadline } from '../src/load/deadline';
import { adresAc } from '../src/paylas/paylas';
import { api } from '../src/session';

interface Bolge {
  il: string;
  ilce: string | null;
  araziler: string[];
}

/** Arazilerin bulunduğu (il, ilçe) çiftleri; aynı ilçedeki araziler tek kartta toplanır. */
export function bolgeler(
  araziler: { name: string; province: string | null; district: string | null }[],
): Bolge[] {
  const m = new Map<string, Bolge>();
  for (const a of araziler) {
    if (!a.province) continue;
    const k = `${a.province}|${a.district ?? ''}`;
    const b = m.get(k) ?? { il: a.province, ilce: a.district, araziler: [] };
    b.araziler.push(a.name);
    m.set(k, b);
  }
  return [...m.values()];
}

function MudurlukKarti({ b, ilGoster }: { b: Bolge; ilGoster: boolean }) {
  const [v, setV] = useState<IlceMudurluguDto | null | 'hata'>(null);
  const yukle = useCallback(async () => {
    setV(null);
    try {
      setV(await withDeadline(api.ilceMudurlugu(b.il, b.ilce)));
    } catch {
      setV('hata');
    }
  }, [b.il, b.ilce]);
  useFocusEffect(
    useCallback(() => {
      void yukle();
    }, [yukle]),
  );
  if (v === null) return <Iskelet rows={1} />;
  if (v === 'hata') return <YuklemeHatasi onRetry={() => void yukle()} />;
  const m = v.mudurluk;
  return (
    <Card style={s.kart} testID="ilce-mudurlugu">
      <Text style={s.baslik}>
        {m ? `${m.ilce} İlçe Tarım ve Orman Müdürlüğü` : `${b.ilce ?? b.il} için iletişim`}
      </Text>
      <Text style={s.kucuk}>Arazilerin: {b.araziler.join(', ')}</Text>
      {m ? (
        <>
          {m.adres ? <Text style={s.govde}>{m.adres}</Text> : null}
          {m.telefon ? (
            <Button
              label={`Ara · ${m.telefon}`}
              onPress={() => adresAc(`tel:${m.telefon.replace(/\s/g, '')}`)}
            />
          ) : null}
          {m.eposta ? (
            <Button
              label={`E-posta · ${m.eposta}`}
              variant="secondary"
              onPress={() => adresAc(`mailto:${m.eposta}`)}
            />
          ) : null}
          <Text style={s.kaynak}>
            Kaynak: {m.kaynak.replace(/^https?:\/\//, '').split('/')[0]} (
            {m.tarih.split('-').reverse().join('.')})
          </Text>
        </>
      ) : (
        <Text style={s.govde}>
          Bu ilçenin iletişim bilgisi listemizde yok. İl müdürlüğünün sitesinde ilçe müdürlükleri
          sayfası bulunur.
        </Text>
      )}
      {v.ilMudurlugu && (ilGoster || !m) ? (
        <>
          <Text style={s.alt}>{v.ilMudurlugu.ad}</Text>
          {!m && v.ilMudurlugu.adres ? <Text style={s.govde}>{v.ilMudurlugu.adres}</Text> : null}
          {v.ilMudurlugu.telefon ? (
            <Button
              label={`İl müdürlüğünü ara · ${v.ilMudurlugu.telefon}`}
              variant={m ? 'secondary' : 'primary'}
              onPress={() => adresAc(`tel:${v.ilMudurlugu!.telefon!.replace(/\s/g, '')}`)}
            />
          ) : null}
          <Button
            label="İl müdürlüğünün sitesi"
            variant="secondary"
            onPress={() => adresAc(v.ilMudurlugu!.site)}
          />
        </>
      ) : null}
      <Button
        label={`${v.alo.ad} · ${v.alo.numara}`}
        variant="secondary"
        onPress={() => adresAc(`tel:${v.alo.numara}`)}
      />
      <Text style={s.kaynak}>
        {v.alo.numara} kaynağı: {v.alo.kaynak}
      </Text>
    </Card>
  );
}

/**
 * İlçe Tarım Müdürlüğüm (G44): arazilerin bulunduğu ilçelerin Tarım ve Orman Müdürlüğü telefonu, e-postası
 * ve adresi. Veri il müdürlüklerinin resmî sitelerinden derlenir (data/ilce_mudurlukleri.csv, kaynak + tarih).
 */
export default function IlceMudurlugu() {
  const router = useRouter();
  const [liste, setListe] = useState<Bolge[] | null>(null);
  useFocusEffect(
    useCallback(() => {
      void api.fields().then(
        (f) => setListe(bolgeler(f)),
        () => setListe([]),
      );
    }, []),
  );
  return (
    <Screen title="İlçe Tarım Müdürlüğüm">
      <Text style={s.not}>
        Destek başvurusu, ÇKS kaydı, hastalık ve zararlı ihbarı için ilçe müdürlüğünü ara.
      </Text>
      {liste === null ? <Iskelet rows={2} /> : null}
      {liste?.length === 0 ? (
        <Durum
          kind="bos"
          text="Arazini eklediğinde ilçenin müdürlüğü burada görünür."
          action={{ label: 'Arazi ekle', onPress: () => router.push('/tarla-ekle') }}
        />
      ) : null}
      <View style={{ gap: 10 }}>
        {liste?.map((b, i) => (
          <MudurlukKarti
            key={`${b.il}|${b.ilce}`}
            b={b}
            ilGoster={liste.findIndex((x) => x.il === b.il) === i}
          />
        ))}
      </View>
    </Screen>
  );
}

const s = StyleSheet.create({
  kart: { gap: 8 },
  baslik: { fontFamily: fontFamily.extrabold, fontSize: fontSize.row, color: colors.forest },
  govde: { fontFamily: fontFamily.semibold, fontSize: fontSize.body, color: colors.forest },
  kucuk: { fontFamily: fontFamily.medium, fontSize: fontSize.small, color: colors.textMuted },
  kaynak: { fontFamily: fontFamily.medium, fontSize: 12, color: colors.textMuted },
  alt: {
    fontFamily: fontFamily.bold,
    fontSize: fontSize.small,
    color: colors.forest,
    marginTop: 4,
  },
  not: { fontFamily: fontFamily.medium, fontSize: fontSize.small, color: colors.textMuted },
});
