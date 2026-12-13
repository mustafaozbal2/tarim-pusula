import { describe, expect, it, vi } from 'vitest';
import type { CalendarDto, FieldDto } from '../api/client';
import { MemoryKV } from '../offline/kv';
import { FIELDS_CACHE, SELECTED } from '../today/load';
import { loadCalendar, onbellekTakvim } from './load';

const f = (id: string) => ({ id, name: id }) as FieldDto;
const cal = (id: string) => ({ fieldId: id, events: [] }) as unknown as CalendarDto;

describe('takvim yükleme hızı', () => {
  it('seçili arazi biliniyorsa takvim arazi listesini beklemeden istenir (tek istek)', async () => {
    const kv = new MemoryKV();
    await kv.set(SELECTED, 'b');
    const sira: string[] = [];
    const api = {
      fields: vi.fn(async () => {
        sira.push('fields');
        return [f('a'), f('b')];
      }),
      calendar: vi.fn(async (id: string) => {
        sira.push(`cal:${id}`);
        return cal(id);
      }),
    };
    const r = await loadCalendar(api, kv);
    expect(r?.field.id).toBe('b');
    expect(api.calendar).toHaveBeenCalledTimes(1);
    expect(sira[0]).toBe('cal:b');
    // İkinci açılışta önbellek ağ beklemeden döner.
    const h = await onbellekTakvim(kv);
    expect(h?.data).toEqual(cal('b'));
  });

  it('önbellekteki arazi artık yoksa doğru araziyle yeniden istenir', async () => {
    const kv = new MemoryKV();
    await kv.set(SELECTED, 'silindi');
    await kv.set(FIELDS_CACHE, JSON.stringify({ fields: [f('silindi')] }));
    const api = {
      fields: vi.fn(async () => [f('a')]),
      calendar: vi.fn(async (id: string) => cal(id)),
    };
    const r = await loadCalendar(api, kv);
    expect(r?.field.id).toBe('a');
    expect(r?.data).toEqual(cal('a'));
  });
});
