"""Tarım Pusula sayfa sayfa tarama (yerel demo: web 8200, API 8210).

Her rota için: telefon boyutunda ekran görüntüsü, konsol hataları, ekranda "hata/yüklenemedi" yazısı, boş içerik.
Çıktı: docs/tarama/<tarih>/ altında PNG + rapor.json. Kullanım: python scripts/sayfa-tara.py
"""
import json, pathlib, sys, time, urllib.request
from datetime import date
from playwright.sync_api import sync_playwright

WEB = "http://localhost:8200"
API = "http://localhost:8210"
TEL = "+905320000001"
KOD = "123456"
OUT = pathlib.Path(__file__).resolve().parent.parent / "docs" / "tarama" / date.today().isoformat()
OUT.mkdir(parents=True, exist_ok=True)

ROTALAR = [
    ("giris", "/giris", False), ("ana-sayfa", "/", True), ("tarlalarim", "/tarlalarim", True),
    ("pazar", "/pazar", True), ("uzmana-sor", "/soru-sor", True), ("yapay-zeka", "/yapay-zeka", True),
    ("ikiz-tarim", "/ikiz-tarim", True), ("ne-eksem", "/ne-eksem", True), ("hava", "/hava", True),
    ("takvim", "/takvim", True), ("sulama", "/sulama", True), ("bildirimler", "/bildirimler", True),
    ("haftalik-ozet", "/haftalik-ozet", True), ("riskler", "/riskler", True),
    ("maliyet-defteri", "/maliyet-defteri", True), ("uretim-plani", "/uretim-plani", True),
    ("sorularim", "/sorularim", True), ("haber", "/haber", True), ("resmi-kaynaklar", "/resmi-kaynaklar", True),
    ("arazi-islemleri", "/arazi-islemleri", True), ("verim-haritasi", "/verim-haritasi", True),
    ("ndvi", "/ndvi", True), ("toprak-turleri", "/toprak-turleri", True), ("kc-listesi", "/kc-listesi", True),
    ("tasarruf", "/tasarruf", True), ("hatirlaticilar", "/hatirlaticilar", True), ("cihazlar", "/cihazlar", True),
    ("cihaz-ekle", "/cihaz-ekle", True), ("entegrasyonlar", "/entegrasyonlar", True),
    ("veri-cuzdani", "/veri-cuzdani", True), ("ayarlar", "/ayarlar", True), ("tarla-ekle", "/tarla-ekle", True),
    ("arazi-duzenle", "/arazi-duzenle", True), ("gorsel-kaynaklari", "/gorsel-kaynaklari", True),
]
HATA = ["yüklenemedi", "bir hata", "hata oluştu", "undefined", "NaN", "[object Object]", "bağlanılamadı"]


def post(path, body, token=None):
    h = {"content-type": "application/json"}
    if token:
        h["authorization"] = f"Bearer {token}"
    r = urllib.request.Request(API + path, data=json.dumps(body).encode(), headers=h, method="POST")
    with urllib.request.urlopen(r, timeout=30) as x:
        t = x.read()
        return json.loads(t) if t else None


def main():
    post("/auth/otp/request", {"phone": TEL})
    tok = post("/auth/otp/verify", {"phone": TEL, "code": KOD})["token"]
    rapor = []
    only = set(sys.argv[1:])
    with sync_playwright() as p:
        b = p.chromium.launch()
        ctx = b.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2, locale="tr-TR")
        for ad, rota, girisli in ROTALAR:
            if only and ad not in only:
                continue
            page = ctx.new_page()
            hatalar = []
            page.on("console", lambda m: hatalar.append(m.text[:200]) if m.type == "error" else None)
            page.on("pageerror", lambda e: hatalar.append("PAGEERROR " + str(e)[:200]))
            istekler = []
            page.on("response", lambda r: istekler.append(f"{r.status} {r.url[:90]}") if r.status >= 400 and API in r.url else None)
            if girisli:
                page.add_init_script(
                    f"localStorage.setItem('config.apiUrl','{API}');localStorage.setItem('session.token','{tok}');"
                    "localStorage.setItem('tanitim.karsilama','1');"
                )
            page.goto(WEB + rota, wait_until="networkidle", timeout=60000)
            time.sleep(2.5)
            # Karşılama / tur katmanı varsa kapat
            for etiket in ["Atla", "Kapat", "Sonra", "Geç"]:
                try:
                    el = page.get_by_text(etiket, exact=True).first
                    if el.is_visible(timeout=300):
                        el.click()
                        time.sleep(0.6)
                except Exception:
                    pass
            metin = page.inner_text("body")
            bulgular = [h for h in HATA if h.lower() in metin.lower()]
            page.screenshot(path=str(OUT / f"{ad}.png"))
            page.screenshot(path=str(OUT / f"{ad}-tam.png"), full_page=True)
            rapor.append({"ad": ad, "rota": rota, "konsol": hatalar[:8], "api_hata": istekler[:8],
                          "metin_bulgu": bulgular, "uzunluk": len(metin), "ilk": metin[:300]})
            print(ad, "konsol", len(hatalar), "api", len(istekler), "bulgu", bulgular, "len", len(metin))
            page.close()
        b.close()
    (OUT / "rapor.json").write_text(json.dumps(rapor, ensure_ascii=False, indent=1), encoding="utf-8")


if __name__ == "__main__":
    main()
