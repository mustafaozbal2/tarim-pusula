import type { MaliyetDefteriDto } from '../api/client';

/** 12500 -> "12.500 TL"; kuruş varsa iki hane. */
export function tl(n: number): string {
  const kurusVar = Math.round(n * 100) % 100 !== 0;
  return `${n.toLocaleString('tr-TR', {
    minimumFractionDigits: kurusVar ? 2 : 0,
    maximumFractionDigits: 2,
  })} TL`;
}

/** Ekrana yazılan tutarı sayıya çevirir: "4.200", "4200", "4.200,50", "12,5". Geçersizse null. */
export function tutarOku(s: string): number | null {
  const t = s.trim().replace(/\s|TL|₺/gi, '');
  if (!t) return null;
  const n = /^\d{1,3}(\.\d{3})+(,\d{1,2})?$/.test(t)
    ? Number(t.replace(/\./g, '').replace(',', '.'))
    : /^\d+(,\d{1,2})?$/.test(t)
      ? Number(t.replace(',', '.'))
      : /^\d+\.\d{1,2}$/.test(t)
        ? Number(t)
        : NaN;
  return Number.isFinite(n) && n > 0 ? n : null;
}

const HAL_DURUM = {
  kar: 'kâr ediyorsunuz',
  zarar: 'zarar ediyorsunuz',
  basabas: 'başa baştasınız',
};

/** Hal karşılaştırma cümlesi; karşılaştırma yoksa null. */
export function halCumlesi(d: MaliyetDefteriDto): string | null {
  const h = d.hal;
  if (!h?.karsilastirma || d.ozet.kiloMaliyeti === null) return null;
  const k = h.karsilastirma;
  return `Bugünkü hal fiyatında (${tl(h.fiyat)}/kg, ${h.yer}) ${HAL_DURUM[k.durum]}: kilo başına ${tl(Math.abs(k.farkKg))} ${k.farkKg >= 0 ? 'fark' : 'açık'}.`;
}

const kacis = (s: string) =>
  s.replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!,
  );

/** Sezon raporu (PDF'e basılacak HTML). Kategori adları sunucudan gelir; kullanıcı metni kaçışlanır. */
export function raporHtml(
  d: MaliyetDefteriDto,
  kategoriAdi: (kod: string) => string,
  bugun: string,
): string {
  const o = d.ozet;
  const baslik = d.tarla
    ? `${kacis(d.tarla.name)}${d.tarla.cropName ? ` · ${kacis(d.tarla.cropName)}` : ''}${d.tarla.area ? ` · ${d.tarla.area} dekar` : ''}`
    : 'Tüm kayıtlar';
  const satir = (a: string, b: string) => `<tr><td>${a}</td><td class="r">${b}</td></tr>`;
  const kartlar = [
    satir('Toplam gider', tl(o.toplamGider)),
    satir('Toplam gelir', tl(o.toplamGelir)),
    satir(o.net >= 0 ? 'Kâr' : 'Zarar', tl(Math.abs(o.net))),
    o.dekarBasiGider !== null ? satir('Dekar başına gider', tl(o.dekarBasiGider)) : '',
    o.kiloMaliyeti !== null
      ? satir(
          `Kilo maliyeti (başa baş fiyatı)${o.verimKaynagi === 'tahmin' ? ', beklenen verime göre' : ''}`,
          `${tl(o.kiloMaliyeti)}/kg`,
        )
      : '',
    o.ortalamaSatisFiyati !== null
      ? satir('Ortalama satış fiyatı', `${tl(o.ortalamaSatisFiyati)}/kg`)
      : '',
  ].join('');
  const kategoriler = o.kategoriler
    .map((k) =>
      satir(
        `${k.tur === 'gider' ? 'Gider' : 'Gelir'}: ${kacis(k.ad)}`,
        `${tl(k.tutar)} (%${k.pay})`,
      ),
    )
    .join('');
  const kayitlar = d.kayitlar
    .map(
      (k) =>
        `<tr><td>${k.tarih}</td><td>${kacis(kategoriAdi(k.kategori))}</td><td>${kacis(k.aciklama ?? '')}</td><td class="r">${k.tur === 'gider' ? '-' : '+'}${tl(k.tutar)}</td></tr>`,
    )
    .join('');
  const hal = halCumlesi(d);
  return `<!doctype html><html lang="tr"><head><meta charset="utf-8"><style>
body{font-family:sans-serif;color:#123;margin:28px}h1{color:#1F6E6D;font-size:22px;margin:0}
h2{color:#1F6E6D;font-size:15px;margin:22px 0 6px}p{font-size:12px;color:#4A5F5E}
table{width:100%;border-collapse:collapse;font-size:12px}td{border-bottom:1px solid #D3E6E3;padding:6px 4px}
.r{text-align:right;white-space:nowrap}</style></head><body>
<h1>Maliyet Defteri · ${d.sezon} sezonu</h1><p>${baslik} · Rapor tarihi: ${bugun}</p>
<h2>Özet</h2><table>${kartlar}</table>
${hal ? `<p>${kacis(hal)} Kaynak: ${kacis(d.hal!.kaynak)}, ${d.hal!.tarih}.</p>` : ''}
<h2>Kategoriler</h2><table>${kategoriler || '<tr><td>Kayıt yok</td></tr>'}</table>
<h2>Kayıtlar</h2><table>${kayitlar || '<tr><td>Kayıt yok</td></tr>'}</table>
<p>Tarım Pusula · Bu rapor çiftçinin kendi girdiği kayıtlardan hazırlanmıştır.</p></body></html>`;
}

/** Çiftçinin yazdığı verimi toplam kiloya çevirir: "ton" → ×1000; "dönüm başına kilo" → × dönüm. */
export function verimKilo(
  deger: number | null,
  birim: 'ton' | 'donum',
  donum: number | null,
): number | null {
  if (!deger || deger <= 0) return null;
  if (birim === 'ton' || !donum) return Math.round(deger * 1000);
  return Math.round(deger * donum);
}
