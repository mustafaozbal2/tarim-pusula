import { Controller, Get, Inject } from '@nestjs/common';
import { parseCsv, planDegerlendir, SINYAL_SIRASI, type PlanSinyali } from '@tarim/agro-core';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Me } from './auth/access';
import { PLACES } from './controllers.g2';
import { DataService } from './data.service';
import type { Principal } from './db/db';
import { NE_EKSEM_DATA } from './neeksem/neeksem.controller';
import type { NeEksemData } from './neeksem/data';
import { DEFAULT_DATA_DIR } from './places';
import type { Places } from './places';
import { kullaniciBolgeleri } from './radar';

/**
 * Üretim planlaması (G38). Ürün başına:
 *  - resmî üretim 2024 → 2025 (Tarım ve Orman Bakanlığı, Bitkisel Üretim İstatistikleri 2025, nihai),
 *  - kendine yeterlilik derecesi (TÜİK Bitkisel Ürün Denge Tabloları),
 *  - kullanıcının ilçesinin resmî ürün deseninde (havza) olup olmadığı.
 * Uydu tahmini kullanılmaz. Tarla bazında karar Ne Eksem? ekranındadır.
 */

export interface UretimKaydi {
  cropId: string;
  urunTuik: string;
  uretim2024: number;
  uretim2025: number;
  degisimPct: number;
  kaynak: string;
  kaynakTarih: string;
  kaynakUrl: string;
  not: string;
}

export function uretimOku(dataDir = DEFAULT_DATA_DIR): UretimKaydi[] {
  const [, ...r] = parseCsv(readFileSync(join(dataDir, 'uretim_tuik.csv'), 'utf8'));
  return r
    .filter((x) => x[0])
    .map((x) => ({
      cropId: x[0]!,
      urunTuik: x[1] ?? '',
      uretim2024: Number(x[2]),
      uretim2025: Number(x[3]),
      degisimPct: Number(x[4]),
      kaynak: x[5] ?? '',
      kaynakTarih: x[6] ?? '',
      kaynakUrl: x[7] ?? '',
      not: x[8] ?? '',
    }));
}

let onbellek: UretimKaydi[] | null = null;

export interface PlanUrunu {
  /** Aynı resmî kalemi paylaşan uygulama ürünleri (ör. üç buğday türü) tek satırda. */
  cropIds: string[];
  ad: string;
  urunTuik: string;
  uretim2024: number;
  uretim2025: number;
  degisimPct: number;
  yeterlilikPct: number | null;
  yeterlilikDonem: string | null;
  sinyal: PlanSinyali;
  aciklama: string;
  /** Kullanıcının ilçesinin resmî ürün deseninde mi (bölge bilinmiyorsa null). */
  bolgemde: boolean | null;
  not: string;
}

@Controller('uretim-planlama')
export class PlanlamaController {
  constructor(
    @Inject(DataService) private readonly data: DataService,
    @Inject(PLACES) private readonly places: Places,
    @Inject(NE_EKSEM_DATA) private readonly ne: NeEksemData,
  ) {}

  @Get()
  async planla(@Me() me: Principal) {
    onbellek ??= uretimOku();
    const bolgeler = await this.data.system((q) => kullaniciBolgeleri(q, me.userId, this.places));
    const adlar = new Map(
      (
        await this.data.system((q) =>
          q.query<{ id: string; ad: string }>(`SELECT id, name_tr AS ad FROM crops`),
        )
      ).map((c) => [c.id, c.ad]),
    );
    const b = bolgeler[0] ?? null;
    const desen = b ? this.ne.planFor(b.il, b.ilce) : null;
    const havza = desen?.district?.crops ?? null;

    // Aynı resmî kalem (urunTuik + not) tek satır; uygulama ürünlerini birleştir.
    const gruplar = new Map<string, UretimKaydi[]>();
    for (const k of onbellek) gruplar.set(k.urunTuik, [...(gruplar.get(k.urunTuik) ?? []), k]);
    const urunler: PlanUrunu[] = [...gruplar.values()]
      .map((g) => {
        const k = g[0]!;
        const denge = g.map((x) => this.ne.balance.get(x.cropId)).find(Boolean) ?? null;
        const y = denge && Number.isFinite(denge.yeterlilikPct) ? denge.yeterlilikPct : null;
        const d = planDegerlendir({ yeterlilikPct: y, degisimPct: k.degisimPct });
        const ad = adlar.get(k.cropId)?.split(/[(,]/)[0]!.trim() ?? k.urunTuik;
        return {
          cropIds: g.map((x) => x.cropId),
          ad: g.length > 1 && k.not ? `${ad} (${k.not})` : ad,
          urunTuik: k.urunTuik,
          uretim2024: k.uretim2024,
          uretim2025: k.uretim2025,
          degisimPct: k.degisimPct,
          yeterlilikPct: y,
          yeterlilikDonem: denge?.period ?? null,
          sinyal: d.sinyal,
          aciklama: d.aciklama,
          bolgemde: havza ? g.some((x) => havza.includes(x.cropId)) : null,
          not: k.not,
          _puan: d.puan,
        } as PlanUrunu & { _puan: number };
      })
      .sort(
        (a, b) =>
          SINYAL_SIRASI[a.sinyal] - SINYAL_SIRASI[b.sinyal] ||
          (b as PlanUrunu & { _puan: number })._puan - (a as PlanUrunu & { _puan: number })._puan,
      )
      .map(({ _puan, ...u }: PlanUrunu & { _puan?: number }) => (void _puan, u));

    const ilk = onbellek[0];
    return {
      bolge: b
        ? {
            il: b.il,
            ilce: b.ilce,
            havzaUrunleri: (havza ?? []).map((id) => ({ id, ad: adlar.get(id) ?? id })),
            havzaKaynak: desen?.district?.source ?? null,
            havzaNot: desen?.district?.note ?? null,
          }
        : null,
      urunler,
      kaynaklar: [
        {
          ad: ilk?.kaynak ?? '',
          tarih: ilk?.kaynakTarih ?? '',
          url: ilk?.kaynakUrl ?? '',
          ne: 'Ürün başına 2024 ve 2025 üretimi (ton), nihai sonuç',
        },
        {
          ad: 'TÜİK Bitkisel Ürün Denge Tabloları',
          tarih: [...this.ne.balance.values()][0]?.date ?? '',
          url: 'https://data.tuik.gov.tr',
          ne: 'Kendine yeterlilik derecesi (%)',
        },
        {
          ad: '8859 sayılı Cumhurbaşkanı Kararı, Havza Ürün Deseni (RG 29.08.2024)',
          tarih: '2024-08-29',
          url: 'https://www.resmigazete.gov.tr',
          ne: 'İlçede desteklenen ürünler',
        },
      ],
      not: b ? null : 'Bölgenizin ürün desenini görmek için konumlu bir arazi ekleyin.',
    };
  }
}
