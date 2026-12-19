import type { GazeteHaberi, GazeteRenk, GazeteSayfasi } from './model';

const RENK: Record<GazeteRenk, string> = {
  yesil: '#1F6B3A',
  kirmizi: '#B3261E',
  mavi: '#1F4E8C',
  turuncu: '#C2620A',
  turkuaz: '#0F766E',
};

const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function haberHtml(h: GazeteHaberi, buyuk: boolean, renk: string): string {
  const foto =
    h.foto?.uri && /^(https?:|data:image\/)/.test(h.foto.uri)
      ? `<img src="${esc(h.foto.uri)}" style="width:100%;max-height:${buyuk ? 260 : 150}px;object-fit:cover;border:2px solid ${renk}"/>`
      : '';
  return `<div style="margin:0 0 12px;break-inside:avoid">${foto}${
    h.neden
      ? `<div style="color:${renk};font:700 11px Georgia,serif;letter-spacing:1px;margin-top:4px">${esc(h.neden.toLocaleUpperCase('tr-TR'))}</div>`
      : ''
  }<div style="font:900 ${buyuk ? 24 : 15}px Georgia,serif;margin:3px 0">${esc(h.baslik)}</div><div style="font:${buyuk ? 14 : 12}px Georgia,serif;line-height:1.45">${esc(h.ozet)}</div><div style="font:italic 11px Georgia,serif;color:#5F5546;margin-top:3px">${esc(h.kaynak)}</div></div>`;
}

/** Gazetenin tamamı: her sayfa kendi renginde bantlı ayrı bir A4 sayfası (PDF olarak paylaşmak için). */
export function gazeteHtml(
  sayfalar: GazeteSayfasi[],
  kunye: { tarih: string; sayi: number; baski: string },
): string {
  const govde = sayfalar
    .map((p, i) => {
      const renk = RENK[p.renk];
      const bloklar = p.bloklar
        .map((b) => {
          const sol = b.haberler.filter((_, k) => k % 2 === 0);
          const sag = b.haberler.filter((_, k) => k % 2 === 1);
          return `${
            b.etiket
              ? `<div style="background:${renk};color:#fff;display:inline-block;padding:2px 8px;font:800 11px Georgia,serif;letter-spacing:1.5px;margin:6px 0">${esc(b.etiket)}</div>`
              : ''
          }${b.manset ? haberHtml(b.manset, true, renk) : ''}<div style="display:flex;gap:16px"><div style="flex:1">${sol.map((h) => haberHtml(h, false, renk)).join('')}</div><div style="flex:1">${sag.map((h) => haberHtml(h, false, renk)).join('')}</div></div>`;
        })
        .join('');
      const kutular = p.kutular
        .map(
          (k) =>
            `<div style="border:2px solid ${renk};margin:10px 0;break-inside:avoid"><div style="background:${renk};color:#fff;font:800 13px Georgia,serif;padding:4px 8px">${esc(k.baslik)}</div><div style="padding:8px;font:12px Georgia,serif;line-height:1.5">${k.satirlar.map((x) => `&#9642; ${esc(x)}`).join('<br/>')}${k.kaynak ? `<br/><i style="color:#5F5546">Kaynak: ${esc(k.kaynak)}</i>` : ''}</div></div>`,
        )
        .join('');
      return `<section style="page-break-after:always;padding:8px 4px"><div style="border-top:4px solid #1F1A14;border-bottom:2px solid #1F1A14;text-align:center;padding:6px 0"><div style="font:900 30px Georgia,serif">TARIM PUSULA GAZETESİ</div><div style="font:italic 12px Georgia,serif">${esc(kunye.tarih)} · Sayı ${kunye.sayi} · ${esc(kunye.baski)} okuyucusuna özel</div></div><div style="background:${renk};color:#fff;font:800 14px Georgia,serif;letter-spacing:2px;padding:5px 10px;margin:10px 0">${esc(p.bolum.toLocaleUpperCase('tr-TR'))}</div>${bloklar}${kutular}<div style="text-align:center;font:11px Georgia,serif;color:#5F5546;margin-top:8px">${i + 1} / ${sayfalar.length} · Resmî kaynaklardan derlenmiştir</div></section>`;
    })
    .join('');
  return `<html><head><meta charset="utf-8"/></head><body style="background:#F4ECD8;margin:16px">${govde}</body></html>`;
}

/** PDF yapılamazsa (web gibi) paylaşılacak kısa metin: manşetler ve site adresi. */
export function gazeteMetni(
  sayfalar: GazeteSayfasi[],
  kunye: { tarih: string; sayi: number },
  site: string,
): string {
  const mansetler = sayfalar
    .flatMap((p) => p.bloklar.map((b) => b.manset?.baslik))
    .filter((x): x is string => !!x)
    .slice(0, 4);
  return `Tarım Pusula Gazetesi · ${kunye.tarih} · Sayı ${kunye.sayi}\n${mansetler.map((m) => `• ${m}`).join('\n')}\n${site}`;
}
