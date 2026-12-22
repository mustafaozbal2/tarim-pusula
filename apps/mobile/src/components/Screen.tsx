import type { ReactNode } from 'react';
import { colors, fontFamily, fontSize } from '@tarim/ui';
import { Kabuk, type Kahraman } from './Kabuk';

/** Başlıklı sıradan sayfa. */
export function Screen({
  title,
  children,
  footer,
  kahraman,
}: {
  title?: string;
  children: ReactNode;
  /** Kaydırmadan bağımsız, alt menünün üstünde sabit duran ana eylem. */
  footer?: ReactNode;
  kahraman?: Kahraman;
}) {
  return (
    <Kabuk bant={title ? { title } : undefined} footer={footer} kahraman={kahraman}>
      {children}
    </Kabuk>
  );
}

export const bodyText = {
  fontFamily: fontFamily.semibold,
  fontSize: fontSize.body,
  color: colors.ink,
} as const;
