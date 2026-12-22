/**
 * Sayfa özetleri: her sayfa için Nuvia'nın sesli okuduğu TEK cümle (10-15 kelime). Okuma yazma bilmeyen
 * çiftçi sayfaya girince ne işe yaradığını hemen duyar. Çiftçi dili, kısa, emin; emoji yok.
 */
export const SAYFA_OZETI: Record<string, string> = {
  '/': 'Burası ana sayfan. Tarlanın havasını, bugünkü işlerini ve güncel haberleri buradan görürsün.',
  '/ikiz-tarim':
    'Tarlanın sanal ikizi. Toprakta ne kadar su kaldığını ve sulamazsan ne olacağını gösterir.',
  '/ne-eksem':
    'Ülkede açığı olan ürünleri bu tarlan için sıralarım; ne ekeceğine sen karar verirsin.',
  '/hava': 'Tarlanın konumuna göre bugünkü hava, yağış, rüzgâr ve don durumunu buradan görürsün.',
  '/yapay-zeka':
    'Ben Nuvia. Yazarak ya da konuşarak sor; bitkinin fotoğrafını çekip de gönderebilirsin.',
  '/tarlalarim':
    'Tarlalarının listesi burada. Yeni tarla ekleyebilir, birini seçip ayrıntısına bakabilirsin.',
  '/arazi-islemleri': 'Seçili tarlanın don ve su bilgisi ile yapabileceğin işlemler bu sayfada.',
  '/takvim': 'Tarlandaki ürüne göre hangi ay hangi iş yapılır, takvimde günü gününe görürsün.',
  '/pazar':
    'Ürünlerinin güncel hal ve borsa fiyatlarını, kaynağı ve tarihiyle birlikte burada bulursun.',
  '/bildirimler': 'Don, yağış ve duyuru uyarıların burada toplanır; hiçbirini kaçırmazsın.',
  '/sulama': 'Tarlanın ne zaman ve ne kadar sulanacağını burada görür, sulamayı başlatırsın.',
  '/soru-sor': 'Aklındaki soruyu yaz ya da konuş; kaynaklı cevabı sana hemen vereyim.',
  '/sorularim':
    'Daha önce sorduğun soruları ve aldığın cevapları buradan tekrar açıp okuyabilirsin.',
  '/ayarlar':
    'Yazı boyutunu büyütebilir, sesli rehberi açıp kapatabilir, hesap ayarlarını yapabilirsin.',
  '/ndvi': 'Uydu görüntüsünden tarlandaki bitkinin ne kadar yeşil ve sağlıklı olduğunu görürsün.',
  '/tasarruf': 'Bu raporda Tarım Pusula ile ne kadar su ve para kazandığını görürsün.',
  '/verim-haritasi':
    'Bölgende hangi ürünlerin öne çıktığını ve verimlerinin nasıl olduğunu harita üstünde görürsün.',
  '/uretim-plani':
    'Türkiye\u2019de hangi ürünün açığı, hangisinin fazlası var; ekim planını ona göre yaparsın.',
  '/cihazlar': 'Tarlana bağlı sensör ve sulama cihazlarının listesi ile durumları burada.',
  '/cihaz-ekle': 'Yeni bir sensör ya da sulama cihazını adım adım bu sayfadan tarlana bağlarsın.',
  '/hatirlaticilar':
    'Yapacağın işleri hatırlatıcı olarak kur; zamanı gelince telefonun sana haber versin.',
  '/veri-cuzdani': 'Hangi bilgini kimlerle paylaştığını burada görür, istediğini silebilirsin.',
  '/kc-listesi': 'Bitkinin hangi dönemde ne kadar su istediğini bu kartlardan öğrenirsin.',
  '/toprak-turleri':
    'Toprağının kumlu, tınlı ya da killi olduğunu elle tutarak bu kartlardan anlarsın.',
  '/yakit':
    'Yakınındaki petrollerin bugünkü fiyatını gör, yol dahil en uygun olana tek dokunuşla git.',
  '/bayi': 'Bulunduğun yere en yakın ilaç, gübre ve tohum satan yeri bul, ara ya da git.',
  '/arazime-bakan': 'Traktör, ekipman ve işçilik hizmeti verenleri yakınında bul, ara ve puan ver.',
  '/arazi-kirala': 'Boş arazini kiraya ver ya da yakınındaki kiralık araziyi bul ve doğrudan ara.',
  '/ilce-mudurlugu': 'İlçendeki Tarım ve Orman Müdürlüğünün telefonu, adresi ve e-postası burada.',
  '/gazete': 'Sana özel haftalık gazete. Sayfaları çevirerek ilçeni, ilini ve Türkiye\u2019yi oku.',
  '/haftalik-ozet':
    'Bu haftanın destek başvuruları, önemli tarihler ve fiyat değişimleri bu özette.',
  '/riskler':
    'Bölgende görülen hastalık ve zararlı uyarılarını burada, bitkini koruman için görürsün.',
  '/maliyet-defteri': 'Masrafını ve satışını yaz; kâr ve zararını tarla tarla burada görürsün.',
  '/resmi-kaynaklar':
    'Bilgilerimizin geldiği resmî kurumların listesi ve internet adresleri bu sayfada.',
  '/entegrasyonlar':
    'Çiftçi kayıt sistemine bağlanma bilgisi bu sayfada; şimdilik deneme olarak çalışır.',
  '/arazi-duzenle': 'Tarlanın adını, ürününü ve yerini buradan değiştirir ya da tarlayı silersin.',
  '/tarla-ekle': 'Yeni tarlanı üç kolay adımda ekle: yer, ürün ve kayıt.',
  '/tarla-ekle/koy': 'Tarlanın bulunduğu il, ilçe ve köyü seç; yerini birlikte bulalım.',
  '/tarla-ekle/harita': 'Haritada tarlanın üstüne dokun; konumu seçince hava ve takvim hazırlanır.',
  '/tarla-ekle/urun': 'Tarlana ektiğin ürünü seç; takvim ve uyarılar ona göre hazırlanır.',
  '/haber': 'Haberin tamamını ve geldiği resmî kaynağı buradan okuyabilirsin.',
};

export const kelimeSayisi = (s: string) => s.trim().split(/\s+/).length;
