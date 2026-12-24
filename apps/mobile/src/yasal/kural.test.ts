import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { kuralKabulEdildi, KURAL_AMAC, KURAL_SURUMU } from './kural';

const kayit = (granted: boolean, policyVersion = KURAL_SURUMU, purpose = KURAL_AMAC) => ({
  purpose,
  granted,
  policyVersion,
});

describe('kullanım kuralları onayı', () => {
  it('yalnız bu metnin son kaydı geçerli', () => {
    expect(kuralKabulEdildi([])).toBe(false);
    expect(kuralKabulEdildi([kayit(true)])).toBe(true);
    expect(kuralKabulEdildi([kayit(true), kayit(false)])).toBe(false);
    expect(kuralKabulEdildi([kayit(true, 'eski')])).toBe(false);
    expect(kuralKabulEdildi([kayit(true, KURAL_SURUMU, 'bildirim')])).toBe(false);
  });

  it('sürüm, sitedeki metnin tarihiyle aynı', () => {
    const html = readFileSync(resolve(__dirname, '../../../../site/kurallar.html'), 'utf8');
    const [, y, a, g] = /(\d{4})-(\d{2})-(\d{2})$/.exec(KURAL_SURUMU)!;
    const ay = new Date(`${y}-${a}-${g}T12:00:00Z`).toLocaleDateString('tr-TR', { month: 'long' });
    expect(html).toContain(`Son güncelleme: ${Number(g)} ${ay} ${y}`);
  });
});
