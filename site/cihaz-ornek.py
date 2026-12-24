"""Tarım Pusula'ya kendi cihazından ölçüm ve konum gönderme (Python 3, ek paket gerekmez).

Uygulamada: Cihaz ekle > kaydet > ekranda çıkan cihaz kimliği ve gönderme kodunu aşağıya yaz.
"""
import json
import urllib.request

CIHAZ = "CIHAZ-KIMLIGI"
KOD = "GONDERME-KODU"
ADRES = "https://tarim-pusula-api.onrender.com/iot/olcum"


def gonder(olcumler: dict[str, float]) -> str:
    """olcumler: {"soil-moisture": 24, "soil-temp": 12.5, "lat": 37.0123, "lon": 37.7991}"""
    govde = {"olcumler": [{"metric": m, "value": v} for m, v in olcumler.items()]}
    istek = urllib.request.Request(
        ADRES,
        data=json.dumps(govde).encode(),
        headers={"content-type": "application/json", "x-cihaz": CIHAZ, "x-kod": KOD},
    )
    with urllib.request.urlopen(istek, timeout=60) as r:
        return r.read().decode()


def oku() -> dict[str, float]:
    """Kendi sensörünü burada oku; örnek: return {"soil-moisture": sensor.nem()}"""
    raise SystemExit("oku() işlevine sensörünün okuma kodunu yaz.")


if __name__ == "__main__":
    print(gonder(oku()))
