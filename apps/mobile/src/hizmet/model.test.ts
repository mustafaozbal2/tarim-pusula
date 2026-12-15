import { describe, expect, it } from 'vitest';
import {
  bosForm,
  degistir,
  ekipmanSatiri,
  formuGonder,
  puanYazisi,
  telefonGoster,
  yerSatiri,
} from './model';

describe('Arazime Bakan görünüm modeli', () => {
  it('ekipman, puan, yer ve telefon çiftçi dilinde yazılır', () => {
    expect(
      ekipmanSatiri({
        traktorMarka: 'New Holland',
        traktorModel: 'TD75',
        beygir: 75,
        aletler: ['pulluk', 'romork'],
      }),
    ).toBe('New Holland TD75 traktör · 75 beygir · Pulluk, Römork');
    expect(ekipmanSatiri({ aletler: [] })).toBe('');
    expect(puanYazisi({ ortalama: null, sayi: 0 })).toBe('Henüz puan yok');
    expect(puanYazisi({ ortalama: 4.3, sayi: 12 })).toBe('4,3 (12 puan)');
    expect(yerSatiri('Burç, Şehitkamil', 3.25)).toBe('Burç, Şehitkamil · 3,3 km');
    expect(telefonGoster('+905321112233')).toBe('0532 111 22 33');
  });

  it('form doğrulaması: eksikleri sırayla söyler, doğru formu gövdeye çevirir', () => {
    const f = bosForm();
    expect(formuGonder(f)).toEqual({ ok: false, hata: 'Adını yaz.' });
    f.ad = 'Ahmet';
    f.telefon = '0212 000 00 00';
    expect(formuGonder(f)).toMatchObject({
      ok: false,
      hata: expect.stringContaining('Cep telefonunu'),
    });
    f.telefon = '0532 111 22 33';
    expect(formuGonder(f)).toMatchObject({
      ok: false,
      hata: expect.stringContaining('en az bir işi'),
    });
    f.isler = degistir(f.isler, 'surme');
    expect(formuGonder(f)).toMatchObject({ ok: false, hata: expect.stringContaining('yeri seç') });
    f.konum = { lat: 37.1, lon: 37.4, ad: 'Burç' };
    f.beygir = '5';
    expect(formuGonder(f)).toMatchObject({ ok: false, hata: expect.stringContaining('Beygir') });
    f.beygir = '75';
    const r = formuGonder(f);
    expect(r).toMatchObject({
      ok: true,
      govde: {
        telefon: '+905321112233',
        isler: ['surme'],
        ekipman: { beygir: 75, traktorMarka: null },
      },
    });
    expect(degistir(['a', 'b'], 'a')).toEqual(['b']);
  });
});
