/**
 * Alt yazı: metni cümlelere böler, konuşmanın geldiği harfe göre o anki cümleyi ve o cümlede okunan son
 * kelimeyi verir. Uzun cümle iki satırı aşmasın diye virgülden de bölünür.
 */
export function altYazi(
  metin: string,
  harf: number,
): { kelimeler: string[]; okunan: number; sira: number } {
  const parcalar = metin.match(/[^.!?:;]+[.!?:;]*\s*/g)?.flatMap(kisalt) ?? [metin];
  let bas = 0;
  let sira = 0;
  while (sira < parcalar.length - 1 && harf >= bas + parcalar[sira]!.length)
    bas += parcalar[sira++]!.length;
  const kelimeler = parcalar[sira]!.trim().split(/\s+/);
  let son = bas;
  let okunan = -1;
  for (const w of kelimeler) {
    if (harf < son) break;
    okunan++;
    son += w.length + 1;
  }
  return { kelimeler, okunan, sira };
}

const EN_UZUN = 80;
function kisalt(c: string): string[] {
  if (c.length <= EN_UZUN) return [c];
  const i = c.lastIndexOf(', ', EN_UZUN);
  return i < 15 ? [c] : [c.slice(0, i + 2), ...kisalt(c.slice(i + 2))];
}
