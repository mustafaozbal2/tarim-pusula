import { describe, expect, it } from 'vitest';
import { hizSiniri } from './hiz-siniri';

function cagir(mw: ReturnType<typeof hizSiniri>, path: string, ip = '1.1.1.1', cf?: string) {
  let durum = 200;
  type Mw = Parameters<typeof mw>;
  const res = {
    setHeader() {},
    status(s: number) {
      durum = s;
      return { json() {} };
    },
  } as unknown as Mw[1];
  let gecti = false;
  mw({ path, ip, headers: { 'cf-connecting-ip': cf } } as unknown as Mw[0], res, () => {
    gecti = true;
  });
  return gecti ? 200 : durum;
}

describe('hız sınırı', () => {
  it('genel uçta sınırdan sonra 429, pencere bitince açılır', () => {
    let t = 0;
    const mw = hizSiniri({ genel: 3, yz: 1, simdi: () => t });
    expect([1, 2, 3, 4].map(() => cagir(mw, '/weather'))).toEqual([200, 200, 200, 429]);
    t = 61_000;
    expect(cagir(mw, '/weather')).toBe(200);
  });
  it('yapay zekâ ucu ayrı ve daha sıkı; IP başına ayrı sayılır', () => {
    const mw = hizSiniri({ genel: 100, yz: 1, simdi: () => 0 });
    expect(cagir(mw, '/pusula/ask')).toBe(200);
    expect(cagir(mw, '/pusula/ask')).toBe(429);
    expect(cagir(mw, '/pusula/ask', '2.2.2.2')).toBe(200);
    expect(cagir(mw, '/weather')).toBe(200);
  });
  it('büyük harfli yol yazımıyla yapay zekâ sınırı atlatılamaz (Express harfe duyarsız eşler)', () => {
    const mw = hizSiniri({ genel: 100, yz: 1, simdi: () => 0 });
    expect(cagir(mw, '/robot/foto')).toBe(200);
    expect(cagir(mw, '/Robot/FOTO')).toBe(429);
    expect(cagir(mw, '/PUSULA/ASK', '3.3.3.3')).toBe(200);
    expect(cagir(mw, '/pusula/ask', '3.3.3.3')).toBe(429);
  });
  it('Cloudflare arkasında kenar IP değişse de aynı istemci tek sayılır; farklı istemciler ayrı', () => {
    const mw = hizSiniri({ genel: 1, yz: 1, simdi: () => 0 });
    expect(cagir(mw, '/weather', '172.70.0.1', '5.5.5.5')).toBe(200);
    expect(cagir(mw, '/weather', '172.70.0.2', '5.5.5.5')).toBe(429);
    expect(cagir(mw, '/weather', '172.70.0.1', '6.6.6.6')).toBe(200);
  });
  it('ilan fotoğrafı okuma yapay zekâ sınırına girmez', () => {
    const mw = hizSiniri({ genel: 100, yz: 1, simdi: () => 0 });
    for (let i = 0; i < 5; i++) expect(cagir(mw, '/pazar/ilanlar/x/fotolar/0')).toBe(200);
  });
});
