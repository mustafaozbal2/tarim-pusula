import { describe, expect, it } from 'vitest';
import { baglantiBildir, cevrimdisiMi } from './baglanti';
import { createApi, NetworkError } from '../api/client';

describe('bağlantı durumu', () => {
  it('ağ hatası çevrimdışı, yanıt gelince çevrimiçi yapar', async () => {
    let fail = true;
    const api = createApi({
      baseUrl: 'http://x',
      getToken: () => null,
      onBaglanti: baglantiBildir,
      fetchImpl: (async () => {
        if (fail) throw new Error('ağ yok');
        return new Response('{}', { status: 200 });
      }) as typeof fetch,
    });
    await expect(api.health()).rejects.toBeInstanceOf(NetworkError);
    expect(cevrimdisiMi()).toBe(true);
    fail = false;
    await api.health();
    expect(cevrimdisiMi()).toBe(false);
  });
  it('sunucu hata kodu (500) döndürse de bağlantı vardır', async () => {
    baglantiBildir(false);
    const api = createApi({
      baseUrl: 'http://x',
      getToken: () => null,
      onBaglanti: baglantiBildir,
      fetchImpl: (async () => new Response('{"message":"x"}', { status: 500 })) as typeof fetch,
    });
    await api.health().catch(() => undefined);
    expect(cevrimdisiMi()).toBe(false);
  });
});
