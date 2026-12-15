"""İlçe Tarım ve Orman Müdürlüğü iletişim bilgilerini il müdürlüğü sitelerinden toplar.

Kaynak: her ilin resmî sitesi (<il>.tarimorman.gov.tr), "İlçe Müdürlükleri" sayfası. robots.txt yalnız
/_layouts/, /_vti_bin/, /_catalogs/ yollarını yasaklar; bu sayfalar serbesttir. İstekler arası 1 sn beklenir.
Çıktı: data/ilce_mudurlukleri.csv (il, ilce, telefon, eposta, adres, kaynak, tarih).
Kullanım: python -I scripts/ilce_mudurlukleri.py
"""

import csv
import html
import re
import sys
import time
import urllib.request
from datetime import date
from pathlib import Path

KOK = Path(__file__).resolve().parent.parent
BUGUN = date.today().isoformat()
TEL = re.compile(r"(?<!\d)(?:\+?90[\s-]?)?\(?0?\s?\(?([2-5]\d{2})\)?[\s.-]*(\d{3})[\s.-]*(\d{2})[\s.-]*(\d{2})(?!\d)")
EPOSTA = re.compile(r"[a-z0-9._-]+@tarimorman\.gov\.tr", re.I)


def getir(url: str) -> str:
    for deneme in range(4):
        time.sleep(1 + deneme * 5)
        istek = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)"})
        try:
            with urllib.request.urlopen(istek, timeout=40) as r:
                return r.read().decode("utf-8", "replace")
        except Exception:
            if deneme == 3:
                raise
    return ""


def metne(h: str) -> str:
    h = re.sub(r"<script.*?</script>|<style.*?</style>", " ", h, flags=re.S | re.I)
    h = re.sub(r"<br\s*/?>|</p>|</div>|</td>|</tr>|</li>|</h\d>", "\n", h, flags=re.I)
    t = html.unescape(re.sub(r"<[^>]+>", " ", h)).replace("​", " ").replace("\xa0", " ")
    return "\n".join(s for s in (re.sub(r"[ \t]+", " ", x).strip() for x in t.split("\n")) if s)


def kucuk(s: str) -> str:
    return s.replace("I", "ı").replace("İ", "i").lower()


def tel_bicim(m: re.Match) -> str:
    return f"0{m.group(1)} {m.group(2)} {m.group(3)} {m.group(4)}"


# Sitenin her sayfasında tekrar eden (alt bilgi) değerler ilçeye ait değildir; ana sayfadan çıkarılır.
ORTAK: set[str] = set()


def parca_coz(parca: str) -> dict:
    tel = next((tel_bicim(m) for m in TEL.finditer(parca) if tel_bicim(m) not in ORTAK), "")
    ep = next((m.group(0).lower() for m in EPOSTA.finditer(parca) if m.group(0).lower() not in ORTAK), "")
    adres = ""
    for m in re.finditer(r"Adres\s*:?\s*\n?(.{8,160})", parca):
        a = m.group(1).split("\n")[0].strip(" :")
        if a not in ORTAK:
            adres = a
            break
    return {"telefon": tel, "eposta": ep, "adres": adres}


def il_tara(il: str, site: str, ilceler: list[str]) -> list[dict]:
    ana = getir(site)
    at = metne(ana)
    ORTAK.clear()
    ORTAK.update(tel_bicim(m) for m in TEL.finditer(at))
    ORTAK.update(m.group(0).lower() for m in EPOSTA.finditer(at))
    ORTAK.update(m.group(1).split("\n")[0].strip(" :") for m in re.finditer(r"Adres\s*:?\s*\n?(.{8,160})", at))
    linkler = re.findall(r'href="([^"]*/Menu/\d+/[^"]*Ilce[^"]*)"', ana, flags=re.I)
    if not linkler:
        return []
    sayfa_url = linkler[0] if linkler[0].startswith("http") else site.rstrip("/") + "/" + linkler[0].lstrip("/")
    sayfa_url = sayfa_url.replace("http://", "https://").replace(".tarim.gov.tr", ".tarimorman.gov.tr")
    h = getir(sayfa_url)
    t = metne(h)
    satirlar = t.split("\n")
    # Başlık satırı: yalnız ilçe adı ya da "<İlçe> İlçe ..." ile başlayan kısa satır.
    konumlar: list[tuple[int, str]] = []
    for i, s in enumerate(satirlar):
        for ilce in ilceler:
            k = kucuk(s)
            if k == kucuk(ilce) or (k.startswith(kucuk(ilce) + " ilçe") and len(s) < 60):
                if not any(x[1] == ilce for x in konumlar):
                    konumlar.append((i, ilce))
    konumlar.sort()
    sonuc = []
    for j, (i, ilce) in enumerate(konumlar):
        bitis = konumlar[j + 1][0] if j + 1 < len(konumlar) else len(satirlar)
        bilgi = parca_coz("\n".join(satirlar[i:bitis]))
        if bilgi["telefon"] or bilgi["eposta"]:
            sonuc.append({"il": il, "ilce": ilce, **bilgi, "kaynak": sayfa_url, "tarih": BUGUN})
    # Sayfa ilçe başına alt sayfaya bağlanıyorsa: ilçe adlı bağlantıları izle.
    if len(sonuc) < len(ilceler) // 3:
        bulunan = {r["ilce"] for r in sonuc}
        for href, yazi in re.findall(r'href="([^"]+)"[^>]*>(.*?)</a>', h, flags=re.S | re.I):
            yazi = metne(yazi)
            ilce = next((x for x in ilceler if kucuk(yazi).startswith(kucuk(x))), None)
            if not ilce or ilce in bulunan or "/Menu/" not in href:
                continue
            url = href if href.startswith("http") else site.rstrip("/") + "/" + href.lstrip("/")
            try:
                bilgi = parca_coz(metne(getir(url)))
            except Exception:
                continue
            if bilgi["telefon"] or bilgi["eposta"]:
                bulunan.add(ilce)
                sonuc.append({"il": il, "ilce": ilce, **bilgi, "kaynak": url, "tarih": BUGUN})
    return sonuc


def il_iletisim(il: str, site: str) -> dict | None:
    """Ana sayfanın alt bilgisindeki "İLETİŞİM" bloğu: il müdürlüğünün adresi, telefonu, e-postası."""
    t = metne(getir(site))
    i = t.rfind(f"{il} İl Tarım ve Orman Müdürlüğü")
    if i < 0:
        return None
    blok = t[i : i + 600]
    tel = TEL.search(blok)
    ep = EPOSTA.search(blok)
    adres = re.search(r"Adres\s*:?\s*(.{8,160})", blok)
    if not (tel or ep):
        return None
    return {
        "il": il,
        "ilce": "",
        "telefon": tel_bicim(tel) if tel else "",
        "eposta": ep.group(0).lower() if ep else "",
        "adres": re.sub(r"^Adres\s*:\s*", "", adres.group(1).split("\n")[0]).strip(" :") if adres else "",
        "kaynak": site,
        "tarih": BUGUN,
    }


def il_modu() -> None:
    """python -I scripts/ilce_mudurlukleri.py --il : data/il_mudurlukleri.csv (ilçe bulunamazsa gösterilir)."""
    satirlar = []
    with open(KOK / "data/resmi_kaynaklar.csv", encoding="utf-8") as f:
        siteler = [(r["il"], r["adres"]) for r in csv.DictReader(f) if r["tur"] == "il_mudurlugu"]
    for il, site in siteler:
        try:
            r = il_iletisim(il, site)
        except Exception as e:
            print(f"{il}: HATA {e}", flush=True)
            r = None
        print(f"{il}: {'tamam' if r else 'yok'}", flush=True)
        if r:
            satirlar.append(r)
    with open(KOK / "data/il_mudurlukleri.csv", "w", encoding="utf-8", newline="") as f:
        w = csv.DictWriter(f, fieldnames=["il", "ilce", "telefon", "eposta", "adres", "kaynak", "tarih"])
        w.writeheader()
        w.writerows(satirlar)
    print("toplam", len(satirlar))


def temizle(rows: list[dict]) -> list[dict]:
    """KVKK ve doğruluk: cep telefonu (05xx) ve kişi adlı e-posta (ad.soyad@) çıkarılır; aynı ildeki birden
    çok ilçeye düşen telefon (hangisine ait olduğu belirsiz) çıkarılır; telefonu ve e-postası kalmayan satır düşer."""
    from collections import Counter

    say = Counter((r["il"], r["telefon"]) for r in rows if r["telefon"])
    out = []
    for r in rows:
        r = dict(r)
        if r["telefon"].startswith("05") or say[(r["il"], r["telefon"])] > 1:
            r["telefon"] = ""
        if "." in r["eposta"].split("@")[0]:
            r["eposta"] = ""
        if r["telefon"] or r["eposta"]:
            out.append(r)
    return out


def main() -> None:
    if sys.argv[1:2] == ["--temizle"]:
        yol = KOK / "data/ilce_mudurlukleri.csv"
        with open(yol, encoding="utf-8") as f:
            rows = temizle(list(csv.DictReader(f)))
        with open(yol, "w", encoding="utf-8", newline="") as f:
            w = csv.DictWriter(f, fieldnames=["il", "ilce", "telefon", "eposta", "adres", "kaynak", "tarih"])
            w.writeheader()
            w.writerows(rows)
        print("kalan", len(rows))
        return
    if sys.argv[1:2] == ["--il"]:
        return il_modu()
    ilceler: dict[str, set[str]] = {}
    with open(KOK / "data/yerlesim.csv", encoding="utf-8") as f:
        for r in csv.DictReader(f):
            ilceler.setdefault(r["il"], set()).add(r["ilce"])
    siteler = []
    with open(KOK / "data/resmi_kaynaklar.csv", encoding="utf-8") as f:
        for r in csv.DictReader(f):
            if r["tur"] == "il_mudurlugu":
                siteler.append((r["il"], r["adres"]))
    sadece = set(sys.argv[1:])
    hepsi = []
    for il, site in siteler:
        if sadece and il not in sadece:
            continue
        try:
            rows = il_tara(il, site, sorted(ilceler.get(il, []), key=len, reverse=True))
        except Exception as e:  # tek ilin hatası diğerlerini durdurmasın
            print(f"{il}: HATA {e}", flush=True)
            rows = []
        print(f"{il}: {len(rows)}/{len(ilceler.get(il, []))}", flush=True)
        hepsi.extend(rows)
    hepsi = temizle(sorted(hepsi, key=lambda r: (r["il"], r["ilce"])))
    with open(KOK / "data/ilce_mudurlukleri.csv", "w", encoding="utf-8", newline="") as f:
        w = csv.DictWriter(f, fieldnames=["il", "ilce", "telefon", "eposta", "adres", "kaynak", "tarih"])
        w.writeheader()
        w.writerows(hepsi)
    print("toplam", len(hepsi))


if __name__ == "__main__":
    main()
