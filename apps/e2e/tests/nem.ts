import type { Page } from '@playwright/test';

/** Tarlaya nem sensörü ekler ve gerçek cihaz yolundan (x-kod) bir ölçüm gönderir. */
export async function nemOlcumu(page: Page, u: { api: string; token: string }, fieldId: string) {
  const h = { authorization: `Bearer ${u.token}` };
  const d = await page.request.post(`${u.api}/devices`, {
    headers: h,
    data: { fieldId, name: 'Nem sensörü', kind: 'nem-sensoru', method: 'csv-elle' },
  });
  const { id } = (await d.json()) as { id: string };
  const p = await page.request.post(`${u.api}/devices/${id}/provision`, { headers: h });
  const { olcumKodu } = (await p.json()) as { olcumKodu: string };
  const r = await page.request.post(`${u.api}/iot/olcum`, {
    headers: { 'x-cihaz': id, 'x-kod': olcumKodu },
    data: { olcumler: [{ metric: 'soil-moisture', value: 24 }] },
  });
  if (r.status() !== 201) throw new Error(`ölçüm: ${r.status()}`);
}
