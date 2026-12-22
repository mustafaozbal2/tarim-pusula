import { LinearGradient } from 'expo-linear-gradient';
import { useState, type ReactNode } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { karolar } from '../location/karo';
import { resolveBasemap } from '../location/mapProvider';

const ALTLIK = resolveBasemap();
export const UYDU_ATIF = `Uydu görüntüsü: ${ALTLIK.attribution}`;

/**
 * Tarlanın kendi uydu görüntüsü (hafif: harita motoru açılmaz, yalnız gereken karolar iner ve önbellekte
 * kalır). İnternet yoksa ya da konum yoksa tarla renginde degrade görünür. Üstüne yazı/öğe konabilir.
 */
export function UyduKare({
  lat,
  lon,
  h,
  z = 16,
  children,
}: {
  lat: number | null;
  lon: number | null;
  h: number;
  z?: number;
  children?: ReactNode;
}) {
  const [w, setW] = useState(0);
  const yakin = Math.min(z, ALTLIK.maxzoom);
  return (
    <View
      style={{ height: h, overflow: 'hidden' }}
      onLayout={(e) => setW(e.nativeEvent.layout.width)}
    >
      <LinearGradient colors={['#7FB98A', '#2E6B57']} style={StyleSheet.absoluteFill} />
      {w > 0 && lat !== null && lon !== null
        ? karolar(lat, lon, yakin, w, h).map((k) => (
            <Animated.View
              key={`${k.x}-${k.y}`}
              entering={FadeIn.duration(500)}
              style={[styles.karo, { left: k.sol, top: k.ust }]}
            >
              <Image
                source={{
                  uri: ALTLIK.tileUrl
                    .replace('{z}', String(yakin))
                    .replace('{x}', String(k.x))
                    .replace('{y}', String(k.y)),
                }}
                style={styles.karo}
                fadeDuration={0}
                accessibilityIgnoresInvertColors
              />
            </Animated.View>
          ))
        : null}
      <LinearGradient
        colors={['rgba(6,34,30,0)', 'rgba(6,34,30,0.25)', 'rgba(6,34,30,0.86)']}
        locations={[0, 0.4, 1]}
        style={StyleSheet.absoluteFill}
        pointerEvents="none"
      />
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  // 0,5 px bindirme: karolar arasında çizgi görünmesin.
  karo: { position: 'absolute', width: 256.5, height: 256.5 },
});
