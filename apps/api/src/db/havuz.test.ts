import { createServer, type AddressInfo, type Socket } from 'node:net';
import { expect, it, vi } from 'vitest';
import { PgDb } from './db';

const ileti = (tur: string, govde: string | Buffer) => {
  const b = Buffer.from(govde);
  const uzunluk = Buffer.alloc(4);
  uzunluk.writeInt32BE(b.length + 4);
  return Buffer.concat([Buffer.from(tur), uzunluk, b]);
};
const hazir = ileti('Z', 'I');

it('veritabanı boştaki bağlantıyı koparınca süreç çökmez, işlem ortasında koparsa yalnız o işlem hata verir', async () => {
  const gunluk = vi.spyOn(console, 'error').mockImplementation(() => {});
  const soketler: Socket[] = [];
  const sunucu = createServer((c) => {
    soketler.push(c);
    let ilk = true;
    c.on('error', () => {});
    c.on('data', (d) => {
      if (ilk) {
        ilk = false;
        c.write(Buffer.concat([ileti('R', Buffer.alloc(4)), hazir]));
      } else if (d[0] === 0x51) c.write(Buffer.concat([ileti('C', 'BEGIN\0'), hazir]));
    });
  });
  await new Promise<void>((ok) => sunucu.listen(0, '127.0.0.1', ok));
  const db = new PgDb(`postgres://a:b@127.0.0.1:${(sunucu.address() as AddressInfo).port}/x`);
  try {
    expect(await db.tx(async () => 1)).toBe(1);
    soketler[0]!.end(ileti('E', 'SFATAL\0C57P01\0Mterminating connection\0\0'));
    await vi.waitFor(() => expect(gunluk).toHaveBeenCalled());
    expect(await db.tx(async () => 2)).toBe(2);
    expect(soketler).toHaveLength(2);
    // İşlemin ortasında kopma: işlem hata verir, süreç ayakta kalır.
    await expect(
      db.tx(async (q) => {
        soketler[1]!.destroy();
        await q.query('SELECT 1');
      }),
    ).rejects.toThrow();
    expect(await db.tx(async () => 3)).toBe(3);
  } finally {
    await db.close();
    sunucu.close();
    gunluk.mockRestore();
  }
});
