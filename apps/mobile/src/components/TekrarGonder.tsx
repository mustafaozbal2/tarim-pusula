import { useEffect, useState } from 'react';
import { tr } from '../i18n/tr';
import { GirisDugme } from './Giris';

const BEKLEME_SN = 60;

/** "Kod gelmedi, tekrar gönder": her gönderimden sonra 60 sn bekletir (sunucu 10 dakikada 5 kod verir). */
export function TekrarGonder({ onPress, busy }: { onPress: () => Promise<void>; busy: boolean }) {
  const [kalan, setKalan] = useState(BEKLEME_SN);
  useEffect(() => {
    if (kalan <= 0) return;
    const t = setTimeout(() => setKalan((k) => k - 1), 1000);
    return () => clearTimeout(t);
  }, [kalan]);
  const bekliyor = kalan > 0;
  return (
    <GirisDugme
      tone="yazi"
      testID="kod-tekrar"
      busy={busy}
      disabled={bekliyor}
      label={bekliyor ? tr.auth.resendWait.replace('{{n}}', String(kalan)) : tr.auth.resend}
      onPress={() => void onPress().then(() => setKalan(BEKLEME_SN))}
    />
  );
}
