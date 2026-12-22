import { useState } from 'react';
import type { IkonAdi } from './Ikon';
import { Dugme, Kart, Yanyana, Yazi } from './ui';

/** Geri alınamayan işlem: ilk dokunuş sorar, ikincisi yapar. */
export function OnayliDugme({
  etiket,
  soru,
  evet,
  tur = 'ikinci',
  ikon,
  mesgul,
  onPress,
}: {
  etiket: string;
  soru: string;
  evet: string;
  tur?: 'ana' | 'ikinci' | 'tehlike' | 'yazi';
  ikon?: IkonAdi;
  mesgul?: boolean;
  onPress: () => void;
}) {
  const [sor, setSor] = useState(false);
  if (!sor)
    return (
      <Dugme etiket={etiket} tur={tur} ikon={ikon} mesgul={mesgul} onPress={() => setSor(true)} />
    );
  return (
    <Kart>
      <Yazi kalin>{soru}</Yazi>
      <Yanyana>
        {[
          <Dugme key="v" etiket="Vazgeç" tur="ikinci" onPress={() => setSor(false)} />,
          <Dugme
            key="e"
            etiket={evet}
            tur={tur === 'tehlike' ? 'tehlike' : 'ana'}
            mesgul={mesgul}
            onPress={() => {
              setSor(false);
              onPress();
            }}
          />,
        ]}
      </Yanyana>
    </Kart>
  );
}
