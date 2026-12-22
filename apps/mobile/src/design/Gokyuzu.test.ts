import { describe, expect, it, vi } from 'vitest';

vi.mock('expo-gl', () => ({ GLView: () => null }));
vi.mock('expo-linear-gradient', () => ({ LinearGradient: () => null }));
vi.mock('expo-router', () => ({ useFocusEffect: () => undefined }));
vi.mock('react-native', () => ({
  AppState: {},
  PixelRatio: { get: () => 1 },
  StyleSheet: { create: (s: unknown) => s },
  View: () => null,
}));
vi.mock('./Gecis', () => ({ useAzHareket: () => false }));

import { gokOlculeri, gunesYeri } from './Gokyuzu';

describe('gökyüzü ölçüleri', () => {
  it('gece ve gündüz ayrılır, değerler 0-1 arasında kalır', () => {
    const gunduz = gokOlculeri('gunes', 12);
    const gece = gokOlculeri('gunes', 1);
    expect(gece.gece).toBeGreaterThan(gunduz.gece);
    for (const v of Object.values(gokOlculeri('yagmur', 15))) {
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThanOrEqual(1);
    }
  });
  it('güneş öğlen sabahtan yüksektedir', () => {
    expect(gunesYeri(12.5)[1]).toBeGreaterThan(gunesYeri(7.5)[1]);
  });
});
