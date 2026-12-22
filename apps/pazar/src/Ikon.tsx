import type { ReactNode } from 'react';
import type { ColorValue } from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

export type IkonAdi =
  | 'sepet'
  | 'etiket'
  | 'mesaj'
  | 'kisi'
  | 'ara'
  | 'suzgec'
  | 'arti'
  | 'kalp'
  | 'kalp-dolu'
  | 'paylas'
  | 'telefon'
  | 'konum'
  | 'sag'
  | 'kapat'
  | 'tamam'
  | 'uyari'
  | 'bayrak'
  | 'goz'
  | 'zil'
  | 'kalkan'
  | 'cikis'
  | 'kalem'
  | 'cop'
  | 'kamera'
  | 'gonder'
  | 'yildiz'
  | 'takvim'
  | 'terazi'
  | 'tl'
  | 'magaza'
  | 'mahsul'
  | 'traktor'
  | 'ekipman'
  | 'sulama'
  | 'yedek-parca'
  | 'tohum-fide'
  | 'diger';

/** Çizgi simgeler (24x24). Süs amaçlıdır; anlam her zaman yazıyla ya da düğme etiketiyle de verilir. */
export function Ikon({
  ad,
  boy = 22,
  renk,
  kalinlik = 2,
}: {
  ad: IkonAdi;
  boy?: number;
  renk: ColorValue;
  kalinlik?: number;
}) {
  return (
    <Svg
      width={boy}
      height={boy}
      viewBox="0 0 24 24"
      fill="none"
      stroke={renk}
      strokeWidth={kalinlik}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {ad === 'kalp-dolu' ? <Path d={KALP} fill={renk} /> : SEKIL[ad]}
    </Svg>
  );
}

const KALP =
  'M12 20.5S3.5 15.4 3.5 9.3A4.8 4.8 0 0 1 12 6.4a4.8 4.8 0 0 1 8.5 2.9c0 6.1-8.5 11.2-8.5 11.2Z';

const SEKIL: Record<Exclude<IkonAdi, 'kalp-dolu'>, ReactNode> = {
  sepet: (
    <>
      <Path d="M4 10h16l-1.6 8.6a2 2 0 0 1-2 1.6H7.6a2 2 0 0 1-2-1.6L4 10Z" />
      <Path d="m8 10 3-6M16 10l-3-6M9.5 13.5v3.5M14.5 13.5v3.5" />
    </>
  ),
  etiket: (
    <>
      <Path d="M3.5 11.2V5a1.5 1.5 0 0 1 1.5-1.5h6.2a2 2 0 0 1 1.4.6l7.3 7.3a2 2 0 0 1 0 2.8l-5.7 5.7a2 2 0 0 1-2.8 0l-7.3-7.3a2 2 0 0 1-.6-1.4Z" />
      <Circle cx="8" cy="8" r="1.2" />
    </>
  ),
  mesaj: (
    <Path d="M4 5.5h16a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1h-8l-5 4v-4H4a1 1 0 0 1-1-1v-9a1 1 0 0 1 1-1Z" />
  ),
  kisi: (
    <>
      <Circle cx="12" cy="8" r="4" />
      <Path d="M4.5 20.5c.8-4 3.8-6 7.5-6s6.7 2 7.5 6" />
    </>
  ),
  ara: (
    <>
      <Circle cx="11" cy="11" r="6.5" />
      <Path d="m16 16 4.5 4.5" />
    </>
  ),
  suzgec: <Path d="M4 7h9M17 7h3M4 17h3M11 17h9M15 4.800v4.400M9 14.800v4.4" />,
  arti: <Path d="M12 5v14M5 12h14" />,
  kalp: <Path d={KALP} />,
  paylas: (
    <>
      <Circle cx="6" cy="12" r="2.5" />
      <Circle cx="17.5" cy="5.5" r="2.5" />
      <Circle cx="17.5" cy="18.5" r="2.5" />
      <Path d="m8.3 10.8 7-4M8.3 13.200l7 4" />
    </>
  ),
  telefon: (
    <Path d="M5 4h3.500l1.7 4.3-2.2 1.500a11 11 0 0 0 6.2 6.200l1.5-2.200L20 15.500V19a1.5 1.5 0 0 1-1.6 1.500C10.5 20 4 13.5 3.5 5.600A1.5 1.5 0 0 1 5 4Z" />
  ),
  konum: (
    <>
      <Path d="M12 21s-7-6-7-11.500a7 7 0 0 1 14 0C19 15 12 21 12 21Z" />
      <Circle cx="12" cy="9.5" r="2.5" />
    </>
  ),
  sag: <Path d="m9 5 7 7-7 7" />,
  kapat: <Path d="M6 6l12 12M18 6 6 18" />,
  tamam: <Path d="m5 12.5 4.5 4.500L19 7.5" />,
  uyari: <Path d="M12 4 2.8 19.500h18.400L12 4ZM12 10v4M12 17v.1" />,
  bayrak: <Path d="M5 21V4M5 4.500h12.500l-2.5 4 2.5 4H5" />,
  goz: (
    <>
      <Path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z" />
      <Circle cx="12" cy="12" r="2.8" />
    </>
  ),
  zil: <Path d="M6 16.500V11a6 6 0 0 1 12 0v5.500l1.5 2h-15l1.5-2ZM10 21h4" />,
  kalkan: (
    <Path d="M12 3 4.5 6v5.500c0 4.7 3.2 7.9 7.5 9.5 4.3-1.6 7.5-4.8 7.5-9.500V6L12 3ZM8.7 12l2.3 2.3 4.3-4.6" />
  ),
  cikis: (
    <Path d="M14 4H6a1.5 1.5 0 0 0-1.5 1.500v13A1.5 1.5 0 0 0 6 20h8M10 12h10.500M17 8.500l3.5 3.5-3.5 3.5" />
  ),
  kalem: (
    <Path d="m4 20 1-4.500L16.5 4a1.7 1.7 0 0 1 2.4 0L20 5.100a1.7 1.7 0 0 1 0 2.400L8.5 19 4 20ZM14.5 6l3.5 3.5" />
  ),
  cop: <Path d="M4 7h16M9 7V4.500h6V7M6 7l1 13h10l1-13M10 11v5.500M14 11v5.5" />,
  kamera: (
    <>
      <Path d="M4.5 7.500h3L9 5h6l1.5 2.500h3A1.5 1.5 0 0 1 21 9v9a1.5 1.5 0 0 1-1.5 1.500h-15A1.5 1.5 0 0 1 3 18V9a1.5 1.5 0 0 1 1.5-1.500Z" />
      <Circle cx="12" cy="13" r="3.5" />
    </>
  ),
  gonder: <Path d="M20.5 3.5 10 14M20.5 3.5 14 20.5 10 14 3.5 10l17-6.500Z" />,
  yildiz: (
    <Path d="m12 3.5 2.6 5.4 5.9.8-4.3 4.1 1 5.900L12 16.900l-5.2 2.8 1-5.900L3.5 9.700l5.9-.8L12 3.500Z" />
  ),
  takvim: (
    <>
      <Rect x="4" y="5.5" width="16" height="15" rx="2" />
      <Path d="M4 10h16M8.5 3v4M15.5 3v4" />
    </>
  ),
  terazi: (
    <Path d="M12 4v16M7.5 20h9M5 7h14M5 7l-2.5 6.500a2.7 2.7 0 0 0 5 0L5 7ZM19 7l-2.5 6.500a2.7 2.7 0 0 0 5 0L19 7Z" />
  ),
  tl: <Path d="M9 4v15c5 0 9-2.5 9-7.500M5.5 11.5 14 7M5.5 15.5 14 11" />,
  magaza: (
    <Path d="M4 10v10h16V10M3 10l2-6h14l2 6a3 3 0 0 1-6 0 3 3 0 0 1-6 0 3 3 0 0 1-6 0ZM9.5 20v-5h5v5" />
  ),
  mahsul: (
    <>
      <Path d="M12 8.500c-2-1.7-7.5-1.3-7.5 4.5 0 4.5 3 7.5 5.3 7.5 1 0 1.4-.5 2.2-.5s1.2.5 2.2.5c2.3 0 5.3-3 5.3-7.5 0-5.8-5.5-6.2-7.5-4.500Z" />
      <Path d="M12 8.500V5.500M12 6c.3-2 2-3 4-3-.2 2-1.7 3.2-4 3Z" />
    </>
  ),
  traktor: (
    <>
      <Circle cx="7.5" cy="16" r="4.5" />
      <Circle cx="7.5" cy="16" r="1.2" />
      <Circle cx="18.5" cy="17.8" r="2.7" />
      <Path d="M6 11.500V4.500h6.500l1.5 6.500h5.500a1.5 1.5 0 0 1 1.5 1.500v3M12 16.500h3.800M17 11V7" />
    </>
  ),
  ekipman: (
    <Path d="M3 7h18M6 7v5.500c0 3 1.5 5 3 6M12 7v5.500c0 3 1.5 5 3 6M18 7v5.500c0 3 1 4.5 2.5 5.500M12 7V3.5" />
  ),
  sulama: (
    <Path d="M12 3.500s6 6.3 6 10.700a6 6 0 0 1-12 0C6 9.8 12 3.5 12 3.500ZM9.3 14.500a2.7 2.7 0 0 0 2.4 2.7" />
  ),
  'yedek-parca': (
    <>
      <Circle cx="12" cy="12" r="3" />
      <Path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.600l2.2 2.200M16.2 16.200l2.2 2.200M18.4 5.600l-2.2 2.200M7.8 16.200l-2.2 2.2" />
      <Circle cx="12" cy="12" r="6.5" />
    </>
  ),
  'tohum-fide': (
    <Path d="M12 20.500V11M12 13c0-4-2.5-6.5-7.5-6.500C4.5 11 7 13 12 13ZM12 11c0-3.5 2.5-6 7.5-6 0 4.5-2.5 6-7.5 6ZM7 20.500h10" />
  ),
  diger: (
    <>
      <Rect x="4" y="4" width="6.5" height="6.5" rx="1.5" />
      <Rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5" />
      <Rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5" />
      <Rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.5" />
    </>
  ),
};
