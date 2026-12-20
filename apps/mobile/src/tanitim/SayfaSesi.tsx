import { usePathname } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { UcanNuvia } from '../asistan/UcanNuvia';
import { konus, sesiOnHazirla, sustur } from '../asistan/konus';
import { useSettings } from '../settings';
import { api } from '../session';
import { sayfaAnahtari } from './adimlar';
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
  const { voiceGuide } = useSettings();
  const [metin, setMetin] = useState<string | null>(null);
  const [bitti, setBitti] = useState(false);
  const sira = useRef(0);

  const anlat = useCallback((m: string) => {
    const benim = ++sira.current;
    setBitti(false);
    setMetin(m);
    void konus(m, api, () => {
      if (sira.current === benim) setBitti(true);
    });
  }, []);
  const durdur = useCallback(() => {
    sira.current++;
    sustur();
    setBitti(true);
  }, []);

  // Sayfa açılınca Nuvia sesi arka planda hazırlanır: düğmeye dokununca bekleme olmaz.
  useEffect(() => {
    if (ozet) sesiOnHazirla(ozet, api);
  }, [ozet]);

  // Sayfa değişince eski anlatım kesilir; ses rehberi açıksa yeni sayfa bir kez anlatılır.
  useEffect(() => {
    durdur();
    if (!ozet || !voiceGuide || anlatilan.has(yol)) return;
    anlatilan.add(yol);
    const t = setTimeout(() => anlat(ozet), 1200);
    return () => clearTimeout(t);
  }, [yol, ozet, voiceGuide, anlat, durdur]);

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
