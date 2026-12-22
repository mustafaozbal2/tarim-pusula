import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { Button, Chip, colors, fontFamily, fontSize } from '@tarim/ui';
import type { YakinKunyeDto, YakinYerDto } from '../api/client';
import { Acilir } from '../design/Hareket';
import { hedefRef } from '../tanitim/hedef';
import { sabitTelefon } from './model';
import type { useYer } from './useYer';

/** Nereye göre aranıyor: telefonun yeri ya da arazilerden biri. */
export function YerSecici({ y }: { y: ReturnType<typeof useYer> }) {
  return (
    <View ref={hedefRef('yakin.yer')} style={{ gap: 6 }}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.serit}>
        <Chip
          label="Bulunduğum yer"
          selected={!!y.yer && y.yer.araziId === null}
          onPress={() => void y.buradan(y.araziler[0])}
          testID="yakin-buradan"
        />
        {y.araziler.map((f) => (
          <Chip
            key={f.id}
            label={f.name}
            selected={y.yer?.araziId === f.id}
            onPress={() => y.araziSec(f)}
            testID={`yakin-arazi-${f.id}`}
          />
        ))}
      </ScrollView>
      {y.uyari ? (
        <Text style={s.uyari} testID="yakin-uyari">
          {y.uyari}
        </Text>
      ) : null}
    </View>
  );
}

/** Radarın altındaki iki satır: ne bulundu, neye göre. */
export function SahneYazisi({ ust, alt, testID }: { ust: string; alt: string; testID: string }) {
  return (
    <View style={s.sahne} testID={testID}>
      <Text style={s.sahneUst}>{ust}</Text>
      <Text style={s.sahneAlt}>{alt}</Text>
    </View>
  );
}

export const adresSatiri = (y: YakinYerDto) => [y.adres, y.ilce, y.il].filter(Boolean).join(', ');

export function GitAra({
  yer,
  git,
  ara,
  testID,
}: {
  yer: YakinYerDto;
  git: () => void;
  ara: (telefon: string) => void;
  testID: string;
}) {
  return (
    <View style={{ gap: 8 }}>
      <Button label="Konuma git" onPress={git} testID={`${testID}-git`} />
      {yer.telefon ? (
        <Button
          label={`Ara · ${sabitTelefon(yer.telefon)}`}
          variant="secondary"
          onPress={() => ara(yer.telefon!)}
          testID={`${testID}-ara`}
        />
      ) : null}
    </View>
  );
}

export function Kaynak({ kunye, children }: { kunye: YakinKunyeDto; children?: ReactNode }) {
  return (
    <Acilir baslik="Bilgi nereden geliyor?" testID="yakin-kaynak">
      {children}
      <Text style={s.not}>
        Yerler: © OpenStreetMap katkıcıları, Overture Maps, AllThePlaces (
        {kunye.tarih.split('-').reverse().join('.')}). Lisans: {kunye.lisans}. Listede olmayan
        yerler olabilir; haritada ara düğmesi onları da gösterir.
      </Text>
      <Text style={s.not}>Konumun yalnız bu aramada kullanılır, kaydedilmez.</Text>
    </Acilir>
  );
}

const s = StyleSheet.create({
  serit: { gap: 8, paddingRight: 6 },
  uyari: { fontFamily: fontFamily.bold, fontSize: fontSize.small, color: colors.brick },
  sahne: { position: 'absolute', left: 20, right: 20, bottom: 44, alignItems: 'center', gap: 2 },
  sahneUst: {
    fontFamily: fontFamily.extrabold,
    fontSize: 22,
    letterSpacing: -0.4,
    color: '#FFFFFF',
    textAlign: 'center',
  },
  sahneAlt: {
    fontFamily: fontFamily.semibold,
    fontSize: 14,
    color: '#D6F5EF',
    textAlign: 'center',
  },
  not: { fontFamily: fontFamily.medium, fontSize: fontSize.small, color: colors.textMuted },
});
