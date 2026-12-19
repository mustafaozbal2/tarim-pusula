import { usePathname } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { UcanNuvia } from '../asistan/UcanNuvia';
import { konus, sustur } from '../asistan/konus';
import { useSettings } from '../settings';
import { api } from '../session';
import { sayfaAnahtari } from './adimlar';
import { SAYFA_OZETI } from './ozet';

/** Bu uygulama oturumunda ses rehberiyle kendiliğinden anlatılmış sayfalar (her sayfa bir kez). */
const anlatilan = new Set<string>();

/**
 * Sayfa sesli tanıtımı: sağ alttaki hoparlör düğmesine dokununca Nuvia uçarak gelir ve sayfayı tek cümleyle
 * sesli anlatır (okuma yazma bilmeyen çiftçi için). Ayarlar'da "ses rehberi" açıksa her sayfayı ilk girişte
 * kendiliğinden anlatır. Konuşurken düğmeye yeniden dokunmak susturur.
 */
export function SayfaSesi({ alt = 96 }: { alt?: number }) {
  const yol = sayfaAnahtari(usePathname());
  const ozet = SAYFA_OZETI[yol];
  const { voiceGuide } = useSettings();
  const { width } = useWindowDimensions();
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

  // Sayfa değişince eski anlatım kesilir; ses rehberi açıksa yeni sayfa bir kez anlatılır.
  useEffect(() => {
    durdur();
    if (!ozet || !voiceGuide || anlatilan.has(yol)) return;
    anlatilan.add(yol);
    const t = setTimeout(() => anlat(ozet), 1200);
    return () => clearTimeout(t);
  }, [yol, ozet, voiceGuide, anlat, durdur]);

  const kapat = useCallback(() => setMetin(null), []);
  if (!ozet) return null;
  const konusuyor = metin !== null && !bitti;
  return (
    <>
      <UcanNuvia metin={metin} bitti={bitti} ekranGenislik={width} alt={alt + 60} onKapat={kapat} />
      <View style={[styles.kap, { bottom: alt }]} pointerEvents="box-none">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={konusuyor ? 'Anlatımı durdur' : 'Bu sayfayı sesli anlat'}
          onPress={() => (konusuyor ? durdur() : anlat(ozet))}
          style={({ pressed }) => [styles.dugme, pressed && { transform: [{ scale: 1.08 }] }]}
          testID="sayfa-sesi"
        >
          <Svg width={26} height={26} viewBox="0 0 24 24">
            <Path d="M4 9v6h4l5 4V5L8 9H4z" fill="#FFFFFF" />
            {konusuyor ? (
              <Path
                d="M17 8l4 8M21 8l-4 8"
                stroke="#FFFFFF"
                strokeWidth={2}
                strokeLinecap="round"
              />
            ) : (
              <>
                <Path
                  d="M16 9a4 4 0 0 1 0 6"
                  stroke="#FFFFFF"
                  strokeWidth={2}
                  fill="none"
                  strokeLinecap="round"
                />
                <Circle cx={19.5} cy={12} r={0.1} fill="#FFFFFF" />
                <Path
                  d="M18.5 6.5a7.5 7.5 0 0 1 0 11"
                  stroke="#FFFFFF"
                  strokeWidth={2}
                  fill="none"
                  strokeLinecap="round"
                />
              </>
            )}
          </Svg>
        </Pressable>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  kap: { position: 'absolute', right: 12, zIndex: 55 },
  dugme: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: '#17A35E',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.9)',
    shadowColor: '#0B6B3A',
    shadowOpacity: 0.5,
    shadowRadius: 7,
    shadowOffset: { width: 0, height: 3 },
    elevation: 7,
  },
});
