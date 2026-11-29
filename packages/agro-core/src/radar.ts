/**
 * Hastalık ve Zararlı Radarı: fotoğraflı teşhislerin kişisiz, ilçe bazlı özetinden bölgesel erken uyarı.
 *
 * Teşhis kesin değildir (yapay zekâ "olabilir" der). Bu yüzden uyarı tek bir fotoğrafa değil bir örüntüye dayanır:
 * aynı ilçede kısa sürede, birbirinden bağımsız birkaç çiftçinin, yeterli güvenle aynı sorunu bildirmesi gerekir.
 * Yanlış alarm güveni öldürür; eşikler bu yüzden temkinlidir (KARARLAR G37).
 *
 * Katalog: belirtiler ve genel önlemler Tarım ve Orman Bakanlığı Zirai Mücadele Teknik Talimatları'ndan özetlenmiştir.
 * İlaç adı, doz ve karışım oranı YOKTUR (kural 2); çiftçi BKÜ'ye ve il/ilçe müdürlüğüne yönlendirilir.
 */

export type RadarTuru = 'hastalik' | 'zararli';

export interface RadarSorunu {
  kod: string;
  ad: string;
  /** Bilimsel ad (jüri ve uzman için). */
  bilimsel: string;
  tur: RadarTuru;
  /** Ürün grupları (urunGrubu() çıktısı). */
  gruplar: readonly string[];
  belirtiler: readonly string[];
  /** Genel, dozsuz önlemler. */
  onlemler: readonly string[];
}

export const RADAR_KAYNAK =
  'T.C. Tarım ve Orman Bakanlığı, Gıda ve Kontrol Genel Müdürlüğü — Zirai Mücadele Teknik Talimatları';

const ILAC_NOTU =
  'İlaçlama gerekiyorsa ruhsatlı ilaç ve doz için Bitki Koruma Ürünleri (BKÜ) veri tabanına ve ilçe tarım müdürlüğüne danışın.';

/** Ürün kimliğini (crops.id) katalog grubuna indirger: "elma-kiraz-armut-ortulu" -> "elma-kiraz-armut". */
export function urunGrubu(cropId: string | null | undefined): string | null {
  if (!cropId) return null;
  const on: [string, string][] = [
    ['bugday', 'bugday'],
    ['misir', 'misir'],
    ['elma-kiraz-armut', 'elma-kiraz-armut'],
    ['kayisi-seftali', 'kayisi-seftali'],
    ['narenciye', 'narenciye'],
    ['uzum', 'uzum'],
  ];
  for (const [o, g] of on) if (cropId === o || cropId.startsWith(`${o}-`)) return g;
  return cropId;
}

export const RADAR_KATALOGU: readonly RadarSorunu[] = [
  {
    kod: 'mildiyo-domates-patates',
    ad: 'Mildiyö (geç yanıklık)',
    bilimsel: 'Phytophthora infestans',
    tur: 'hastalik',
    gruplar: ['domates', 'patates'],
    belirtiler: [
      'Yapraklarda yağlı görünümlü, hızla büyüyen kahverengi lekeler',
      'Nemli havada yaprak altında beyaz küf',
      'Meyve veya yumruda kahverengi, sert çürüklük',
    ],
    onlemler: [
      'Hastalıklı yaprak ve meyveleri toplayıp tarladan uzaklaştırın',
      'Yaprakları ıslatan yağmurlama sulamadan kaçının, bitkiler arasında hava dolaşımı sağlayın',
      ILAC_NOTU,
    ],
  },
  {
    kod: 'erken-yaniklik',
    ad: 'Erken yanıklık (Alternaria)',
    bilimsel: 'Alternaria solani',
    tur: 'hastalik',
    gruplar: ['domates', 'patates'],
    belirtiler: [
      'Önce yaşlı alt yapraklarda iç içe halkalı (hedef tahtası gibi) kahverengi lekeler',
      'Lekelerin çevresinde sararma, yaprak dökümü',
    ],
    onlemler: [
      'Alt yaprakları toplayın, bitki artıklarını tarlada bırakmayın',
      'Aynı tarlaya üst üste domates veya patates ekmeyin (münavebe)',
      ILAC_NOTU,
    ],
  },
  {
    kod: 'domates-guvesi',
    ad: 'Domates güvesi',
    bilimsel: 'Tuta absoluta',
    tur: 'zararli',
    gruplar: ['domates'],
    belirtiler: [
      'Yapraklarda şeffaf, düzensiz galeriler (tüneller)',
      'Meyvede, özellikle sap dibinde küçük delikler ve tırtıl dışkısı',
    ],
    onlemler: [
      'Feromon tuzaklarıyla takip edin',
      'Zarar görmüş yaprak ve meyveleri kapalı torbada imha edin',
      ILAC_NOTU,
    ],
  },
  {
    kod: 'patates-bocegi',
    ad: 'Patates böceği',
    bilimsel: 'Leptinotarsa decemlineata',
    tur: 'zararli',
    gruplar: ['patates', 'patlican'],
    belirtiler: [
      'Kanatlarında sarı-siyah çizgiler olan böcekler',
      'Kırmızımsı, kambur larvaların yaprakları yiyerek damarları bırakması',
    ],
    onlemler: [
      'Küçük alanda böcek, larva ve yumurta paketlerini elle toplayın',
      'Münavebe uygulayın',
      ILAC_NOTU,
    ],
  },
  {
    kod: 'kulleme-kabakgil',
    ad: 'Külleme (kabakgiller)',
    bilimsel: 'Podosphaera xanthii',
    tur: 'hastalik',
    gruplar: ['salatalik', 'kavun-karpuz'],
    belirtiler: [
      'Yaprak üstünde beyaz, unlu bir tabaka',
      'İlerleyince yaprakların sararıp kuruması',
    ],
    onlemler: [
      'Sık ekimden kaçının, serada havalandırmayı artırın',
      'Hastalıklı yaprakları uzaklaştırın',
      ILAC_NOTU,
    ],
  },
  {
    kod: 'mildiyo-kabakgil',
    ad: 'Mildiyö (kabakgiller)',
    bilimsel: 'Pseudoperonospora cubensis',
    tur: 'hastalik',
    gruplar: ['salatalik', 'kavun-karpuz'],
    belirtiler: [
      'Yaprak üstünde damarlarla sınırlı, köşeli sarı lekeler',
      'Yaprak altında gri-mor küf',
    ],
    onlemler: [
      'Yaprakları ıslatmadan sulayın, serada nemi düşürün',
      'Bitki artıklarını temizleyin',
      ILAC_NOTU,
    ],
  },
  {
    kod: 'kursuni-kuf',
    ad: 'Kurşuni küf',
    bilimsel: 'Botrytis cinerea',
    tur: 'hastalik',
    gruplar: ['cilek', 'domates', 'uzum', 'biber', 'patlican'],
    belirtiler: ['Meyve, çiçek veya gövdede gri, tozlu küf', 'Meyvede yumuşak, sulu çürüklük'],
    onlemler: [
      'Çürük meyveleri toplayın, nemli havada hasadı geciktirmeyin',
      'Serada havalandırma yapın, sık dikimden kaçının',
      ILAC_NOTU,
    ],
  },
  {
    kod: 'yaprak-biti',
    ad: 'Yaprak biti',
    bilimsel: 'Aphididae',
    tur: 'zararli',
    gruplar: [
      'domates',
      'biber',
      'patlican',
      'salatalik',
      'kavun-karpuz',
      'patates',
      'pamuk',
      'elma-kiraz-armut',
      'kayisi-seftali',
      'narenciye',
      'fasulye',
      'bugday',
      'arpa',
    ],
    belirtiler: [
      'Taze sürgün ve yaprak altlarında küçük, yeşil veya siyah böcek kolonileri',
      'Yapraklarda kıvrılma, üzerinde yapışkan bal özü ve siyah fumajin',
    ],
    onlemler: [
      'Doğal düşmanları (uğur böceği gibi) korumak için gereksiz ilaçlamadan kaçının',
      'Aşırı azotlu gübrelemeden kaçının',
      ILAC_NOTU,
    ],
  },
  {
    kod: 'kirmizi-orumcek',
    ad: 'Kırmızı örümcek',
    bilimsel: 'Tetranychus urticae',
    tur: 'zararli',
    gruplar: [
      'domates',
      'biber',
      'patlican',
      'salatalik',
      'kavun-karpuz',
      'fasulye',
      'pamuk',
      'cilek',
      'elma-kiraz-armut',
    ],
    belirtiler: [
      'Yaprak üstünde sarımtırak, iğne ucu gibi benekler',
      'Yaprak altında çok küçük akarlar ve ince ağ',
    ],
    onlemler: [
      'Sıcak ve kuru havada sık kontrol edin, bitkiyi susuz bırakmayın',
      'Yabancı otları temizleyin',
      ILAC_NOTU,
    ],
  },
  {
    kod: 'beyaz-sinek',
    ad: 'Beyaz sinek',
    bilimsel: 'Bemisia tabaci / Trialeurodes vaporariorum',
    tur: 'zararli',
    gruplar: ['domates', 'biber', 'patlican', 'salatalik', 'kavun-karpuz', 'pamuk', 'fasulye'],
    belirtiler: [
      'Yaprak altında, dokununca uçuşan küçük beyaz sinekler',
      'Yapraklarda bal özü, siyah fumajin ve sararma',
    ],
    onlemler: [
      'Sarı yapışkan tuzaklarla takip edin',
      'Serada giriş ve havalandırmalara tül kullanın',
      ILAC_NOTU,
    ],
  },
  {
    kod: 'zeytin-halkali-leke',
    ad: 'Zeytin halkalı leke',
    bilimsel: 'Fusicladium oleagineum',
    tur: 'hastalik',
    gruplar: ['zeytin'],
    belirtiler: [
      'Yaprak üstünde koyu renkli, çevresi sarı halkalı yuvarlak lekeler',
      'Şiddetli yaprak dökümü',
    ],
    onlemler: [
      'Ağacın içini havalandıracak budama yapın',
      'Dökülen yaprakları toplayın',
      ILAC_NOTU,
    ],
  },
  {
    kod: 'zeytin-sinegi',
    ad: 'Zeytin sineği',
    bilimsel: 'Bactrocera oleae',
    tur: 'zararli',
    gruplar: ['zeytin'],
    belirtiler: [
      'Danelerde küçük yumurta delikleri ve çevresinde çökme',
      'Danenin içinde kurt galerisi, erken dökülme',
    ],
    onlemler: [
      'Tuzaklarla ergin takibi yapın',
      'Kurtlu ve dökülen daneleri toplayıp imha edin',
      ILAC_NOTU,
    ],
  },
  {
    kod: 'zeytin-dal-kanseri',
    ad: 'Zeytin dal kanseri',
    bilimsel: 'Pseudomonas savastanoi pv. savastanoi',
    tur: 'hastalik',
    gruplar: ['zeytin'],
    belirtiler: ['Dal, sürgün ve gövdede sert, pürüzlü urlar (tümörler)'],
    onlemler: [
      'Urlu dalları kesip tarladan uzaklaştırın, budama aletlerini dezenfekte edin',
      'Dolu ve hasat yaralanmalarından sonra dikkatli olun',
      ILAC_NOTU,
    ],
  },
  {
    kod: 'elma-karaleke',
    ad: 'Elma karalekesi',
    bilimsel: 'Venturia inaequalis',
    tur: 'hastalik',
    gruplar: ['elma-kiraz-armut'],
    belirtiler: [
      'Yaprak ve meyvede zeytin yeşili-kahverengi, kadifemsi lekeler',
      'Meyvede şekil bozukluğu ve çatlama',
    ],
    onlemler: [
      'Dökülen yaprakları sonbaharda toplayın veya gömün',
      'Ağacın içini havalandıracak budama yapın',
      ILAC_NOTU,
    ],
  },
  {
    kod: 'elma-ic-kurdu',
    ad: 'Elma iç kurdu',
    bilimsel: 'Cydia pomonella',
    tur: 'zararli',
    gruplar: ['elma-kiraz-armut', 'ceviz'],
    belirtiler: [
      'Meyvede giriş deliği ve çevresinde talaşa benzer kurt dışkısı',
      'Çekirdek evinde tırtıl, kurtlu meyvelerin dökülmesi',
    ],
    onlemler: [
      'Feromon tuzaklarıyla takip edin',
      'Kurtlu ve dökülen meyveleri toplayın',
      ILAC_NOTU,
    ],
  },
  {
    kod: 'ates-yanikligi',
    ad: 'Ateş yanıklığı',
    bilimsel: 'Erwinia amylovora',
    tur: 'hastalik',
    gruplar: ['elma-kiraz-armut'],
    belirtiler: [
      'Çiçek ve sürgünlerin yanmış gibi kararması',
      'Sürgün ucunun çoban değneği gibi bükülmesi',
    ],
    onlemler: [
      'Hastalıklı dalları sağlam kısmın altından kesin, aletleri her kesimde dezenfekte edin',
      'Aşırı azotlu gübrelemeden kaçının',
      'Şüphede ilçe tarım müdürlüğüne haber verin',
    ],
  },
  {
    kod: 'yaprak-kivirciklik',
    ad: 'Şeftali yaprak kıvırcıklığı',
    bilimsel: 'Taphrina deformans',
    tur: 'hastalik',
    gruplar: ['kayisi-seftali'],
    belirtiler: [
      'İlkbaharda yaprakların kabarıp kırmızımsı renkte kıvrılması',
      'Erken yaprak dökümü',
    ],
    onlemler: [
      'Hastalıklı yaprak ve sürgünleri toplayın',
      'Koruyucu uygulama zamanı için ilçe müdürlüğünün uyarılarını takip edin',
      ILAC_NOTU,
    ],
  },
  {
    kod: 'cil-hastaligi',
    ad: 'Çil (saçma deliği) hastalığı',
    bilimsel: 'Wilsonomyces carpophilus',
    tur: 'hastalik',
    gruplar: ['kayisi-seftali', 'elma-kiraz-armut'],
    belirtiler: [
      'Yapraklarda küçük, kırmızı-kahverengi lekeler',
      'Lekelerin düşüp yaprağın delik delik görünmesi',
    ],
    onlemler: ['Hastalıklı sürgünleri budayın', 'Ağacın içini havalandırın', ILAC_NOTU],
  },
  {
    kod: 'sari-pas',
    ad: 'Sarı pas',
    bilimsel: 'Puccinia striiformis',
    tur: 'hastalik',
    gruplar: ['bugday', 'arpa'],
    belirtiler: [
      'Yapraklarda damarlar boyunca çizgi hâlinde sarı-turuncu toz kabarcıkları',
      'Elle sürtünce sarı toz bırakması',
    ],
    onlemler: [
      'Dayanıklı çeşit tercih edin',
      'Erken fark etmek için tarlayı düzenli gezin',
      ILAC_NOTU,
    ],
  },
  {
    kod: 'sune',
    ad: 'Süne',
    bilimsel: 'Eurygaster integriceps',
    tur: 'zararli',
    gruplar: ['bugday', 'arpa'],
    belirtiler: [
      'Sapta ve başakta emgi, beyaz başak',
      'Danelerde emgi lekesi; unun ve ekmeğin kalitesinin düşmesi',
    ],
    onlemler: [
      'İlçe müdürlüğünün süne sayımlarını ve uyarılarını takip edin',
      'Hasadı geciktirmeyin',
      ILAC_NOTU,
    ],
  },
  {
    kod: 'bag-kulleme',
    ad: 'Bağ küllemesi',
    bilimsel: 'Erysiphe necator',
    tur: 'hastalik',
    gruplar: ['uzum'],
    belirtiler: ['Yaprak, sürgün ve salkımda beyaz-gri unlu tabaka', 'Tanelerde çatlama'],
    onlemler: ['Bağı havalandıracak yeşil budama yapın', ILAC_NOTU],
  },
  {
    kod: 'bag-mildiyo',
    ad: 'Bağ mildiyösü',
    bilimsel: 'Plasmopara viticola',
    tur: 'hastalik',
    gruplar: ['uzum'],
    belirtiler: [
      'Yaprak üstünde yağ lekesi gibi sarımsı lekeler',
      'Lekelerin altında beyaz küf, salkımlarda kuruma',
    ],
    onlemler: ['Yaprakları ıslatan sulamadan kaçının', 'Bağı havalandırın', ILAC_NOTU],
  },
  {
    kod: 'akdeniz-meyve-sinegi',
    ad: 'Akdeniz meyve sineği',
    bilimsel: 'Ceratitis capitata',
    tur: 'zararli',
    gruplar: ['narenciye', 'kayisi-seftali', 'incir', 'nar', 'elma-kiraz-armut'],
    belirtiler: [
      'Meyve kabuğunda küçük delikler ve çevresinde renk değişimi',
      'Meyvenin içinde kurtlar, yumuşama ve dökülme',
    ],
    onlemler: ['Tuzaklarla takip edin', 'Dökülen ve kurtlu meyveleri toplayıp gömün', ILAC_NOTU],
  },
  {
    kod: 'findik-kurdu',
    ad: 'Fındık kurdu',
    bilimsel: 'Curculio nucum',
    tur: 'zararli',
    gruplar: ['findik'],
    belirtiler: ['Kabukta küçük delik, içi boş veya kurtlu fındık', 'Erken dökülen fındıklar'],
    onlemler: [
      'Dökülen fındıkları toplayın',
      'İlçe müdürlüğünün mücadele uyarılarını takip edin',
      ILAC_NOTU,
    ],
  },
  {
    kod: 'misir-kocan-kurdu',
    ad: 'Mısır koçan kurdu',
    bilimsel: 'Sesamia nonagrioides',
    tur: 'zararli',
    gruplar: ['misir'],
    belirtiler: ['Gövdede delikler ve kırılma', 'Koçanda tırtıl zararı'],
    onlemler: [
      'Hasattan sonra sapları parçalayıp toprağa karıştırın',
      'Erken ekim kurtun zararını azaltabilir',
      ILAC_NOTU,
    ],
  },
];

const KATALOG = new Map(RADAR_KATALOGU.map((s) => [s.kod, s]));

export function radarSorunu(kod: string | null | undefined): RadarSorunu | null {
  return (kod && KATALOG.get(kod)) || null;
}

/** Bir ürün için olası sorunlar (yapay zekâya kod listesi olarak verilir). Ürün bilinmiyorsa tümü. */
export function urunSorunlari(cropId: string | null | undefined): RadarSorunu[] {
  const g = urunGrubu(cropId);
  const uyan = g ? RADAR_KATALOGU.filter((s) => s.gruplar.includes(g)) : [];
  return uyan.length ? uyan : [...RADAR_KATALOGU];
}

/** Uyarı eşikleri (KARARLAR G37). */
export const RADAR_ESIK = {
  /** Kaç günlük teşhise bakılır. */
  pencereGun: 7,
  /** Pencerede en az kaç teşhis. */
  enAzKayit: 5,
  /** En az kaç farklı çiftçi (tek kişinin 5 fotoğrafı salgın değildir). */
  enAzCiftci: 3,
  /** Teşhisin sayılması için modelin en az güveni (0-100). */
  enAzGuven: 60,
  /** "Yayılıyor" seviyesi: bu kadar teşhis ve çiftçi. */
  yuksekKayit: 10,
  yuksekCiftci: 5,
  /** Türkiye görünümünde gizlilik: bir il/sorun satırı en az bu kadar farklı çiftçiyle gösterilir. */
  gizlilikCiftci: 3,
} as const;

/** İlçe + sorun başına pencere içi sayım (sunucu SQL ile çıkarır; kişi kimliği içermez). */
export interface RadarSayim {
  il: string;
  ilce: string | null;
  kod: string;
  kayit: number;
  ciftci: number;
  /** Bir önceki eşit uzunluktaki penceredeki kayıt sayısı (artış göstergesi). */
  oncekiKayit: number;
  sonTarih: string;
}

export type RadarSeviye = 'yuksek' | 'dikkat';

export interface RadarUyari extends RadarSayim {
  seviye: RadarSeviye;
  /** Önceki pencereye göre artıyor mu. */
  artiyor: boolean;
  sorun: RadarSorunu;
}

/** Eşiği geçen sayımları uyarıya çevirir; en ciddiden başlayarak sıralar. Katalogda olmayan kod atılır. */
export function radarDegerlendir(sayimlar: readonly RadarSayim[]): RadarUyari[] {
  const e = RADAR_ESIK;
  const out: RadarUyari[] = [];
  for (const s of sayimlar) {
    const sorun = radarSorunu(s.kod);
    if (!sorun || !s.ilce) continue;
    if (s.kayit < e.enAzKayit || s.ciftci < e.enAzCiftci) continue;
    const seviye: RadarSeviye =
      s.kayit >= e.yuksekKayit && s.ciftci >= e.yuksekCiftci ? 'yuksek' : 'dikkat';
    out.push({ ...s, seviye, artiyor: s.kayit > s.oncekiKayit, sorun });
  }
  return out.sort(
    (a, b) =>
      Number(b.seviye === 'yuksek') - Number(a.seviye === 'yuksek') ||
      b.ciftci - a.ciftci ||
      b.kayit - a.kayit,
  );
}

/** Model güveni: sayı (0-1 ya da 0-100) veya "dusuk|orta|yuksek" gelebilir; 0-100 tam sayıya çevrilir. */
export function radarGuven(g: unknown): number | null {
  if (typeof g === 'number') {
    if (!Number.isFinite(g) || g < 0 || g > 100) return null;
    return Math.round(g <= 1 ? g * 100 : g);
  }
  if (typeof g === 'string') {
    const k = g
      .trim()
      .toLocaleLowerCase('tr')
      .replace(/ü/g, 'u')
      .replace(/ş/g, 's')
      .replace(/ö/g, 'o');
    if (k === 'yuksek') return 85;
    if (k === 'orta') return 60;
    if (k === 'dusuk') return 30;
    const n = Number(k);
    return Number.isFinite(n) ? radarGuven(n) : null;
  }
  return null;
}

/** Bildirim metni: "Bölgenizde (Akhisar) zeytinde halkalı leke artıyor: son 7 günde 6 çiftçi bildirdi." */
export function radarBildirimi(u: RadarUyari): { baslik: string; govde: string } {
  const yer = u.ilce ? `${u.ilce} (${u.il})` : u.il;
  return {
    baslik:
      u.seviye === 'yuksek'
        ? `Bölgenizde yayılıyor: ${u.sorun.ad}`
        : `Bölgenizde dikkat: ${u.sorun.ad}`,
    // "7 günde" doz süzgecine takılır ("7 g"); bu yüzden "son bir haftada".
    govde: `${yer}: son bir haftada ${u.ciftci} çiftçinin fotoğrafında ${u.sorun.ad.toLocaleLowerCase('tr')} görüldü. Belirtiler: ${u.sorun.belirtiler[0]}. Ayrıntı için Bölgemdeki Riskler sayfasına bakın.`,
  };
}
