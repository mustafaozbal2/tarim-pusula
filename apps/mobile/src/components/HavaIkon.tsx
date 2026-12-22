import Svg, { Circle, Defs, G, Line, LinearGradient, Path, Stop } from 'react-native-svg';

export type HavaIkonTuru = 'gunes' | 'bulut' | 'yagmur' | 'kar';

/** Renkli hava ikonu (güneş, bulut, yağmur, kar). Anlam yanındaki yazıyla da verilir. */
export function HavaIkon({ tur, size = 28 }: { tur: HavaIkonTuru; size?: number }) {
  const bulut = 'M9.5 22.5a5 5 0 0 1-.4-9.98A7 7 0 0 1 22.4 11a5.8 5.8 0 0 1 .6 11.5z';
  return (
    <Svg width={size} height={size} viewBox="0 0 32 32">
      <Defs>
        <LinearGradient id="hi-g" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#FFD75E" />
          <Stop offset="1" stopColor="#F5A623" />
        </LinearGradient>
        <LinearGradient id="hi-b" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#C4DAE3" />
          <Stop offset="1" stopColor="#8FB0C0" />
        </LinearGradient>
      </Defs>
      {tur === 'gunes' ? (
        <G>
          <Circle cx={16} cy={16} r={6.5} fill="url(#hi-g)" />
          {Array.from({ length: 8 }, (_, i) => {
            const a = (i * Math.PI) / 4;
            return (
              <Line
                key={i}
                x1={16 + Math.cos(a) * 9.6}
                y1={16 + Math.sin(a) * 9.6}
                x2={16 + Math.cos(a) * 12.6}
                y2={16 + Math.sin(a) * 12.6}
                stroke="#F5A623"
                strokeWidth={2.2}
                strokeLinecap="round"
              />
            );
          })}
        </G>
      ) : (
        <G y={tur === 'bulut' ? 0 : -3}>
          {tur === 'bulut' ? <Circle cx={21} cy={11} r={5.5} fill="url(#hi-g)" /> : null}
          <Path d={bulut} fill="url(#hi-b)" />
          {tur === 'yagmur' ? (
            <Path
              d="M11 26l-1.4 3.4M16.5 26l-1.4 3.4M22 26l-1.4 3.4"
              stroke="#2F8FC4"
              strokeWidth={2.2}
              strokeLinecap="round"
            />
          ) : null}
          {tur === 'kar'
            ? [10.5, 16, 21.5].map((x) => <Circle key={x} cx={x} cy={28} r={1.6} fill="#6FB4DB" />)
            : null}
        </G>
      )}
    </Svg>
  );
}
