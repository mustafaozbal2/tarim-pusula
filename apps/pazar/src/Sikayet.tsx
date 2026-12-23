import { MIN_TOUCH_TARGET } from '@tarim/ui';
import { useState } from 'react';
import { Pressable } from 'react-native';
import { Text } from './Metin';
import { api, SIKAYET_NEDENLERI, type SikayetNeden } from './api';
import { Ikon } from './Ikon';
import { Alan, Dugme, Kart, Not, r, Secim, Yanyana, Yazi, yazi } from './ui';

/** Şikâyet: ilan, talep ve sohbette aynı düğme ve form. */
export function Sikayet({
  hedefTur,
  hedefId,
}: {
  hedefTur: 'ilan' | 'talep' | 'sohbet';
  hedefId: string;
}) {
  const [durum, setDurum] = useState<'kapali' | 'acik' | 'gitti'>('kapali');
  const [neden, setNeden] = useState<SikayetNeden | null>(null);
  const [aciklama, setAciklama] = useState('');
  const [mesgul, setMesgul] = useState(false);
  const [hata, setHata] = useState<string | null>(null);

  if (durum === 'gitti') return <Not ton="bilgi">Şikâyetiniz alındı. Yöneticiler inceleyecek.</Not>;
  if (durum === 'kapali')
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Şikâyet et"
        onPress={() => setDurum('acik')}
        style={{
          alignSelf: 'flex-end',
          flexDirection: 'row',
          alignItems: 'center',
          gap: 5,
          minHeight: MIN_TOUCH_TARGET,
          paddingHorizontal: 6,
        }}
      >
        <Ikon ad="bayrak" boy={14} renk={r.textMuted} />
        <Text style={{ fontFamily: yazi.semibold, fontSize: 13, color: r.textMuted }}>
          Şikâyet et
        </Text>
      </Pressable>
    );
  return (
    <Kart>
      <Yazi kalin>Neden şikâyet ediyorsunuz?</Yazi>
      <Secim secenekler={SIKAYET_NEDENLERI} deger={neden} sec={setNeden} />
      <Alan
        etiket="Açıklama (isteğe bağlı)"
        value={aciklama}
        onChangeText={setAciklama}
        multiline
        maxLength={500}
      />
      {hata ? <Not>{hata}</Not> : null}
      <Yanyana>
        {[
          <Dugme key="v" etiket="Vazgeç" tur="ikinci" onPress={() => setDurum('kapali')} />,
          <Dugme
            key="g"
            etiket="Şikâyeti gönder"
            tur="tehlike"
            mesgul={mesgul}
            devreDisi={!neden}
            onPress={() => {
              setMesgul(true);
              setHata(null);
              void api
                .sikayet({
                  hedefTur,
                  hedefId,
                  neden: neden!,
                  ...(aciklama.trim() ? { aciklama: aciklama.trim() } : {}),
                })
                .then(() => setDurum('gitti'))
                .catch((e: Error) => setHata(e.message))
                .finally(() => setMesgul(false));
            }}
          />,
        ]}
      </Yanyana>
    </Kart>
  );
}
