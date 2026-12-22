import { usePathname } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { UcanNuvia } from '../asistan/UcanNuvia';
import { cihazSesleri, konus, sesiOnHazirla, sesTercihi, sustur } from '../asistan/konus';
import { useSettings } from '../settings';
import { api } from '../session';
import { sayfaAdimlari, sayfaAnahtari } from './adimlar';
import { useTanitim } from './durum';
import { sesKonusuyor, useSesIstegi } from './sesDurum';
import { SAYFA_OZETI } from './ozet';

/** Bu uygulama oturumunda ses rehberiyle kendiliğinden anlatılmış sayfalar (her sayfa bir kez). */
const anlatilan = new Set<string>();

/**
 * Sayfa sesli tanıtımı: üst banttaki hoparlör düğmesine (YardimDugmesi'nin yanında) dokununca Nuvia uçarak gelir ve sayfayı tek cümleyle
 * sesli anlatır (okuma yazma bilmeyen çiftçi için). Ayarlar'da "ses rehberi" açıksa her sayfayı ilk girişte
 * kendiliğinden anlatır. Konuşurken düğmeye yeniden dokunmak susturur.
 */
export function SayfaSesi() {
  const yol = sayfaAnahtari(usePathname());
  const ozet = SAYFA_OZETI[yol];
  const { voiceGuide, ses } = useSettings();
  const [metin, setMetin] = useState<string | null>(null);
  const [bitti, setBitti] = useState(false);
  const sira = useRef(0);

  const anlat = useCallback((m: string) => {
    const benim = ++sira.current;
    setBitti(false);
    setMetin(m);
    void konus(
      m,
      api,
      () => {
        if (sira.current === benim) setBitti(true);
      },
      0,
    );
  }, []);
  const durdur = useCallback(() => {
    sira.current++;
    sustur();
    setBitti(true);
  }, []);

  // Ses motoru uygulama açılınca başlar; ilk dokunuşta beklenmez.
  useEffect(() => void cihazSesleri(), []);
  useEffect(() => sesTercihi(ses), [ses]);

  // Sayfa açılınca Nuvia sesi arka planda hazırlanır: düğmeye dokununca bekleme olmaz.
  useEffect(() => {
    if (ozet) sesiOnHazirla(ozet, api);
  }, [ozet]);

  // Sıra (karışmasın): karşılama kartı > sayfa turu > sesli özet. Tur açıkken ya da açılmak üzereyken Nuvia
  // susar; tur kapanınca (ya da bu sayfanın turu yoksa) ses rehberi açıksa sayfa bir kez anlatılır.
  const t = useTanitim();
  const turMesgul =
    !t.hazir ||
    t.karsilamaAcik ||
    !!t.acik ||
    !t.karsilamaGoruldu ||
    (sayfaAdimlari(yol).length > 0 && !t.gorulenSayfalar.includes(yol));
  useEffect(() => {
    durdur();
    if (turMesgul || !ozet || !voiceGuide || anlatilan.has(yol)) return;
    anlatilan.add(yol);
    const gecikme = setTimeout(() => anlat(ozet), 1200);
    return () => clearTimeout(gecikme);
  }, [yol, ozet, voiceGuide, turMesgul, anlat, durdur]);

  const kapat = useCallback(() => setMetin(null), []);
  const konusuyor = metin !== null && !bitti;
  useEffect(() => sesKonusuyor(konusuyor), [konusuyor]);

  // Üst banttaki hoparlör düğmesi: konuşuyorsa durdurur, değilse bu sayfayı anlatır.
  const istek = useSesIstegi();
  const sonIstek = useRef(istek);
  useEffect(() => {
    if (istek === sonIstek.current) return;
    sonIstek.current = istek;
    if (!ozet) return;
    if (konusuyor) durdur();
    else anlat(ozet);
  }, [istek, ozet, konusuyor, anlat, durdur]);

  if (!ozet) return null;
  return <UcanNuvia metin={metin} bitti={bitti} onKapat={kapat} />;
}
