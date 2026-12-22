import { describe, expect, it, vi } from 'vitest';

vi.mock('expo-speech', () => ({
  speak: vi.fn(),
  stop: vi.fn(),
  getAvailableVoicesAsync: vi.fn(async () => []),
}));

import * as Speech from 'expo-speech';
import { konus, okunacakMetin, sustur, turkceSesler } from './konus';

describe('robot sesi', () => {
  it('okunacak metinden işaretler ve bağlantılar temizlenir', () => {
    expect(okunacakMetin('Arazilerin:\n• Bağ (Efeler)\n• Zeytin https://x.com/a')).toBe(
      'Arazilerin: Bağ (Efeler). Zeytin',
    );
    expect(okunacakMetin('  ')).toBe('');
    expect(okunacakMetin('a'.repeat(900)).length).toBe(600);
  });
  it('telefonda kayıtlı Türkçe sesler önce; ağ sesi yalnız başka ses yoksa', () => {
    const v = [
      { identifier: 'en-us-x-1', language: 'en-US', quality: 'Enhanced' },
      { identifier: 'tr-TR-language', language: 'tr-TR', quality: 'Enhanced' },
      { identifier: 'tr-tr-x-a-local', language: 'tr-TR', quality: 'Default' },
      { identifier: 'tr-tr-x-b-network', language: 'tr-TR', quality: 'Enhanced' },
      { identifier: 'tr-tr-x-c-local', language: 'tr-TR', quality: 'Enhanced' },
    ];
    expect(turkceSesler(v)).toEqual(['tr-tr-x-c-local', 'tr-TR-language', 'tr-tr-x-a-local']);
    expect(turkceSesler(v.slice(0, 1))).toEqual([]);
    expect(turkceSesler([v[3]!])).toEqual(['tr-tr-x-b-network']);
  });
  it('sayfa anlatımı Nuvia sesini beklemez: hazır değilse cihaz sesi hemen başlar', async () => {
    const api = { robotSes: () => new Promise<never>(() => undefined) };
    const t = Date.now();
    await konus('Merhaba', api, undefined, 0);
    await vi.waitFor(() => expect(Speech.speak).toHaveBeenCalled());
    expect(Date.now() - t).toBeLessThan(500);
    sustur();
  });
});
