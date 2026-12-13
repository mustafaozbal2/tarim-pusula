"""Tarım Pusula'ya kendi cihazından ölçüm ve konum gönderme örneği (Python 3, ek paket gerekmez).

Uygulamada: Cihaz ekle > kaydet > ekranda çıkan "Cihaz kimliği" ve "Anahtar" değerlerini aşağıya yaz.
"""
import hashlib, hmac, json, time, urllib.request
from datetime import datetime, timezone

CIHAZ = "CIHAZ-KIMLIGI"
ANAHTAR = "CIHAZ-ANAHTARI"
ADRES = "https://tarim-pusula-api.onrender.com/iot/olcum"


def sayi(v: float) -> str:
    """Sunucu (JavaScript) biçimi: tam sayıda ".0" yazılmaz."""
    return str(int(v)) if float(v).is_integer() else repr(float(v))


def gonder(olcumler: list[tuple[str, float]]) -> str:
    """olcumler: [("lat", 37.0123), ("lon", 37.7991), ("soil-moisture", 0.18), ...]"""
    an = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    zaman = int(time.time() * 1000)
    metin = "\n".join([CIHAZ, str(zaman)] + [f"{an}|{m}|{sayi(v)}" for m, v in olcumler])
    imza = hmac.new(ANAHTAR.encode(), metin.encode(), hashlib.sha256).hexdigest()
    govde = json.dumps({"olcumler": [{"at": an, "metric": m, "value": v} for m, v in olcumler]}).encode()
    istek = urllib.request.Request(
        ADRES,
        data=govde,
        headers={"content-type": "application/json", "x-cihaz": CIHAZ, "x-zaman": str(zaman), "x-imza": imza},
    )
    with urllib.request.urlopen(istek, timeout=30) as r:
        return r.read().decode()


if __name__ == "__main__":
    print(gonder([("lat", 37.0123), ("lon", 37.7991)]))
