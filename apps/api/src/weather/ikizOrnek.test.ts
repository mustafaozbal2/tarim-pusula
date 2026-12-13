import { afterEach, describe, expect, it, vi } from 'vitest';
import { demoWeather } from '../demo-server';

describe('canlı (ORNEK_TOHUM=0): İkiz Tarım prototip örneği', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('gerçek kaynak yokken ikiz etiketli örnekle döner; anlık hava örnek vermez', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('yok', { status: 429 })),
    );
    const w = demoWeather({ ORNEK_TOHUM: '0' } as NodeJS.ProcessEnv);
    const t = await w.twin!(37.1, 37.3, '2026-03-01');
    expect(t.sample).toBe(true);
    expect(t.source).toMatch(/Örnek veri/);
    await expect(w.get(37.1, 37.3)).rejects.toThrow();
  });
});
