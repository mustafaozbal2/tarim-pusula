# Uygulama erişimi ve inceleme hesabı (Play Console > Uygulama içeriği > Oturum açma bilgileri)

Güncelleme: 24 Aralık 2026. Play inceleyicisi telefon numarası ve şifreyle girer; SMS gerekmez.

- Hesap: `apps/api/src/demo.ts` içindeki `DEMO_FARMER_PHONE` ve `DEMO_PASSWORD`. Şifre sunucu her açıldığında yeniden yazılır, gerçek kullanıcı verisi yoktur.
- Canlıda bu numara dışındaki hesaplar sabit şifre ya da kodla açılmaz. `PLAY_INCELEME_TELEFON` gerekmez.
- Şifreyi Play Console'a hesap sahibi yazar.
- Bu hesap yetkili girişini kapsamaz; yönergede açıkça yazılıdır.

**Play Console'daki yönerge (İngilizce)**

> 1. Open the app and tap "Çiftçi olarak gir". 2) Enter the phone number and password above and tap "Giriş yap". No SMS code is needed. 3) To add a field: Menu > Yeni arazi ekle, then pick a place on the map (no location permission needed). "Yetkili olarak gir" is only for officials approved by us; it is not needed to use the farmer app. "İkiz Tarım" needs a soil sensor, so it shows an info screen without one.
