"""Akaryakıt istasyonları ve tarım bayileri: Şuracık'ın açık lisanslı birleşik yer verisinden süzer.

Kaynak: Overture Maps (CDLA Permissive 2.0 / Apache 2.0), OpenStreetMap (ODbL 1.0), AllThePlaces (CC0). Google
verisi yoktur. Çıktı ODbL ile paylaşılır.
Çalıştır: python scripts/bayi_verisi.py D:/Suracik/public/veri "D:/Suracik/veri/ham/ov_*.parquet"  (pip install duckdb)
Yazar: data/akaryakit_istasyonlari.csv, data/tarim_bayileri.csv, data/bayi_kunye.json
"""
import collections, csv, glob, json, math, re, sys, unicodedata

import duckdb

VERI, HAM = sys.argv[1:3]
CEVIR = str.maketrans("ıİşŞğĞüÜöÖçÇâÂîÎûÛ", "iissgguuooccaaiiuu")


def duz(s):
    s = unicodedata.normalize("NFKD", (s or "").translate(CEVIR).lower()).encode("ascii", "ignore").decode()
    return re.sub(r"[^a-z0-9]+", " ", s).strip()


# Sıra önemli: ilk eşleşen kazanır (ör. "Total Energies" → total).
MARKA = [
    ("opet", r"\bopet\b"), ("sunpet", r"\bsun ?pet\b"), ("po", r"\bpetrol ofisi\b|^po\b|\bp o\b"),
    ("tp", r"\bturkiye petrolleri\b|\btppd\b|^tp\b"), ("aytemiz", r"\baytemiz\b"), ("shell", r"\bshell\b"),
    ("total", r"\btotal ?energies\b|\btotal\b"), ("bp", r"^bp\b|\bbp (petrol|akaryakit|istasyon)"),
    ("lukoil", r"\blukoil\b"), ("alpet", r"\balpet\b"), ("kadoil", r"\bkadoil\b"), ("moil", r"\bmoil\b"),
    ("termo", r"\btermo(pet)?\b"), ("go", r"^go\b"), ("teco", r"\bteco\b"), ("soil", r"\bsoil\b"),
    ("bpet", r"\bbpet\b"), ("petline", r"\bpetline\b"), ("milangaz", r"\bmilangaz\b"),
]
MARKA = [(k, re.compile(r)) for k, r in MARKA]
YAKIT_DEGIL = re.compile(r"\b(tup|tupgaz|tupcu|aygaz|ipragaz|milangaz|likitgaz|sarj|lpg|otogaz)\b")
PETROL_SOZU = re.compile(r"\b(petrol\w*|akaryakit|istasyon\w*|benzin\w*)\b")

# Satış yeri olmayanlar: banka, kurum, makineci, okul, haşere ilaçlaması, çiftlik, depo.
BAYI_DEGIL = re.compile(
    r"\b(banka\w*|atm|mudurlu\w*|bakanli\w*|oda|odasi|odalari|fakulte\w*|universite\w*|enstitu\w*|lise\w*|okul\w*|meslek|kampus\w*|"
    r"makin\w*|mak|alet\w*|ekipman\w*|yedek|parca|traktor\w*|romork\w*|hasere|pest|bocek|ciftli\w*|depo\w*|lisansli|orman\w*|"
    r"muze\w*|park\w*|emlak|gayrimenkul|sigorta\w*|insaat|nakliyat|hal|kafe|cafe|restoran\w*|otel|peyzaj|cicek\w*|dron\w*|drone|"
    r"kalkinma|satis kooperatif\w*|birlig\w*|dernek\w*|dernegi|vakif\w*|vakfi|laboratuvar\w*|danismanli\w*|muhendisli\w*|sulama|"
    r"hayvanat|sera|seracilik|soguk|un|yag|yagli|katilim|bilgisayar|yazilim|kuruyemis|baharat\w*|kahve|cay|mobilya|avm)\b"
)
ILAC = re.compile(r"\b(zirai|tarim|tarimsal) ilac\w*|\bilac(lari)? (ve )?gubre\w*|\bgubre\w* (ve )?ilac\w*|\bbitki koruma\b")
GUBRE = re.compile(r"\bgubre(ler|leri|cilik|ci)?\b")
TOHUM = re.compile(r"\b(tohum(lari|lar|culuk|cu)?|fide(ler|cilik|ci)?)\b")
KREDI = re.compile(r"\btarim kredi\b")
GENEL = re.compile(r"\b(zirai (market|urun\w*|bayi\w*|ticaret)|tarim (market\w*|bayi\w*|urunleri (bayi\w*|satis|market\w*))|toros tarim)\b")
PANCAR = re.compile(r"\bpancar ekicileri\b.*\bmagaza")
TARIMCI = re.compile(r"\b(tarim|zirai|ziraat|agro\w*)\b")
TARIM_DEGIL = re.compile(r"\b(hayvan\w*|besi|sut\w*|yem\w*|uretim\w*|isletme\w*|gida\w*|koy\w*|enerji|holding|organik|arsa|ihracat|mah(allesi)?|kooperatif\w*)\b")
# Overture'da türü tarım hizmeti/kooperatifi olan kayıtlar: "Öztürk Tarım" gibi adından ne sattığı anlaşılmayan bayiler.
TARIM_KAYDI = {
    k.replace("-", "")[:12]
    for (k,) in duckdb.connect().execute(
        f"select id from '{HAM}' where tur2 in ('agricultural_service','agricultural_cooperative','agriculture','farm_equipment_and_supply')"
    ).fetchall()
}
YAPIMCI = re.compile(r"\b(fabrika\w*|uretim\w*|holding|genel merkez\w*|solucan)\b")


def ad_duzelt(ad):
    """Kaynakta bozuk büyük/küçük harfli adlar ("NergİZ ZİRaİ") düzgün yazılır; düzgün olana dokunulmaz."""
    if not re.search(r"[a-zçğıöşü][A-ZÇĞİÖŞÜ]{2}|[A-ZÇĞİÖŞÜ]{2}[a-zçğıöşü]", ad):
        return ad
    k = ad.replace("İ", "i").replace("I", "ı").lower()
    return re.sub(r"(^|[\s./(&-])(\w)", lambda m: m[1] + ("İ" if m[2] == "i" else m[2].upper()), k)


def bayi_turu(d, tarim_kaydi):
    """Satış yerinin adından ne sattığı; emin olunamayan ad alınmaz."""
    if KREDI.search(d):
        return "" if re.search(r"\b(sigorta|holding|bolge|birlig\w*|merkez birlig\w*|lisansli|yem|depo\w*)\b", d) else "ilac gubre tohum"
    if PANCAR.search(d):
        return "genel"
    if BAYI_DEGIL.search(d) or YAPIMCI.search(d):
        return ""
    t = [a for a, r in (("ilac", ILAC), ("gubre", GUBRE), ("tohum", TOHUM)) if r.search(d)]
    sade = tarim_kaydi and TARIMCI.search(d) and not TARIM_DEGIL.search(d)
    return " ".join(t) or ("genel" if GENEL.search(d) or sade else "")


yerler = collections.defaultdict(list)
for r in csv.DictReader(open("data/yerlesim.csv", encoding="utf-8")):
    y, x = float(r["lat"]), float(r["lon"])
    yerler[int(y * 10), int(x * 10)].append((y, x, r["il"], r["ilce"]))


def ilce_bul(y, x):
    a, b, en, uz = int(y * 10), int(x * 10), None, 20.0
    for i in range(-2, 3):
        for j in range(-2, 3):
            for p in yerler.get((a + i, b + j), ()):
                u = math.hypot((p[0] - y) * 111.32, (p[1] - x) * 111.32 * math.cos(math.radians(y)))
                if u < uz:
                    en, uz = p, u
    return (en[2], en[3]) if en else ("", "")


dizin = json.load(open(f"{VERI}/dizin.json"))
tur = dizin["turler"]
istasyon, bayi = [], []
for f in sorted(glob.glob(f"{VERI}/h-{dizin['surum']}/*.json")):
    for p in json.load(open(f, encoding="utf-8"))["y"]:
        kod, ad, y, x, t, tel, _, adres, bayrak = p[:9]
        if bayrak & 1:  # adresi iğnesiyle çelişen kayda yol tarifi verilmez
            continue
        d = duz(ad)
        if tur[t] == "petrol":
            if YAKIT_DEGIL.search(d) and not PETROL_SOZU.search(d):
                continue
            marka = next((k for k, r in MARKA if r.search(d)), "")
            istasyon.append([kod, ad_duzelt(ad), marka, y, x, *ilce_bul(y, x), tel, adres])
        elif tur[t] not in ("atm", "banka", "resmi", "eczane", "universite", "okul", "otel", "kafe", "park", "muze"):
            s = bayi_turu(d, kod in TARIM_KAYDI)
            if s and not (s == "genel" and bayrak & 4):
                bayi.append([kod, ad_duzelt(ad), s, y, x, *ilce_bul(y, x), tel, adres])


def tekle(l, mesafe):
    """Aynı yerin farklı kaynaktan gelen kopyaları: markası/türü aynı ve çok yakın olanın telefonlusu kalır."""
    l.sort(key=lambda r: (not r[2], not r[7], r[0]))
    kare, kalan = collections.defaultdict(list), []
    for r in l:
        a, b = int(r[3] * 400), int(r[4] * 300)
        if any(
            math.hypot((q[3] - r[3]) * 111320, (q[4] - r[4]) * 111320 * math.cos(math.radians(r[3]))) < mesafe
            and (q[2] == r[2] or not r[2])
            for i in (-1, 0, 1) for j in (-1, 0, 1) for q in kare[a + i, b + j]
        ):
            continue
        kare[a, b].append(r)
        kalan.append(r)
    return sorted((r for r in kalan if r[5]), key=lambda r: (r[5], r[6], r[1], r[0]))


def yaz(ad, basliklar, satirlar):
    with open(f"data/{ad}", "w", encoding="utf-8", newline="") as o:
        w = csv.writer(o, lineterminator="\n")
        w.writerow(basliklar)
        w.writerows(satirlar)
    print(ad, len(satirlar), "telefonlu", sum(bool(r[7]) for r in satirlar), collections.Counter(r[2] for r in satirlar).most_common(24))


yaz("akaryakit_istasyonlari.csv", "id ad marka lat lon il ilce telefon adres".split(), tekle(istasyon, 80))
yaz("tarim_bayileri.csv", "id ad satis lat lon il ilce telefon adres".split(), tekle(bayi, 40))
json.dump(
    {
        "kaynak": "Overture Maps Foundation, OpenStreetMap katkıcıları, AllThePlaces",
        "lisans": "ODbL 1.0 (OpenStreetMap), CDLA Permissive 2.0 (Overture), CC0 (AllThePlaces)",
        "tarih": dizin["tarih"], "surum": dizin["surum"],
    },
    open("data/bayi_kunye.json", "w", encoding="utf-8"), ensure_ascii=False, indent=2,
)
