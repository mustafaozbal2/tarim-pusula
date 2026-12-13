"""Çizim motoru (toplu): örnek kartların her başlığı için içeriğe özgü bir resim çizer.

Cloudflare Workers AI (ücretsiz günlük kota): başlık İngilizce sahne tarifine çevrilir, FLUX çizer.
Çıktı site/cizim/<anahtar>.jpg; var olan dosya yeniden çizilmez (kota bitince ertesi gün kaldığı yerden sürer).
Anahtar ortamdan ya da CIZIM_ENV dosyasından okunur (varsayılan D:/jarvis/.env); hiçbir yere yazılmaz.
Kullanım: python scripts/ciz.py
"""
import base64, io, json, os, re, sys, urllib.request
from pathlib import Path

from PIL import Image

KOK = Path(__file__).resolve().parent.parent
HEDEF = KOK / "site" / "cizim"
# apps/api/src/cizim.ts ile aynı model ve üslup
CEVIRMEN = "@cf/meta/llama-3.3-70b-instruct-fp8-fast"
RESSAM = "@cf/black-forest-labs/flux-1-schnell"
TARIF = (
    "You turn a Turkish farming headline into ONE short English description of a picture that shows exactly that topic. "
    "Name the concrete crop, animal, tool or activity. Answer with the description only, max 35 words, no text or letters in the picture."
)
USLUP = ". Detailed flat vector illustration, warm natural colors, Anatolian farm, single clear subject in the center, no text, no letters, no watermark"


def anahtar(baslik: str) -> str:
    """FNV-1a 32 (UTF-16 birimleri): apps/mobile/src/home/cizim.ts ile aynı."""
    h = 0x811C9DC5
    b = baslik.encode("utf-16-le")
    for i in range(0, len(b), 2):
        h = ((h ^ int.from_bytes(b[i : i + 2], "little")) * 0x01000193) & 0xFFFFFFFF
    return f"{h:08x}"


def ortam() -> tuple[str, str]:
    d = dict(os.environ)
    dosya = Path(d.get("CIZIM_ENV", "D:/jarvis/.env"))
    if "CLOUDFLARE_API_TOKEN" not in d and dosya.exists():
        d.update(re.findall(r"^(CLOUDFLARE_\w+)=(.*)$", dosya.read_text(encoding="utf-8"), re.M))
    return d["CLOUDFLARE_ACCOUNT_ID"].strip(), d["CLOUDFLARE_API_TOKEN"].strip()


def cf(hesap: str, jeton: str, model: str, govde: dict) -> dict:
    istek = urllib.request.Request(
        f"https://api.cloudflare.com/client/v4/accounts/{hesap}/ai/run/{model}",
        data=json.dumps(govde).encode(),
        headers={"Authorization": f"Bearer {jeton}", "Content-Type": "application/json", "User-Agent": "cizim/1"},
    )
    with urllib.request.urlopen(istek, timeout=120) as r:
        return json.load(r)["result"]


def ciz(hesap: str, jeton: str, baslik: str) -> Image.Image:
    tarif = cf(hesap, jeton, CEVIRMEN, {"messages": [{"role": "system", "content": TARIF}, {"role": "user", "content": baslik}], "max_tokens": 80})["response"]
    ham = cf(hesap, jeton, RESSAM, {"prompt": tarif.strip() + USLUP, "steps": 4})["image"]
    im = Image.open(io.BytesIO(base64.b64decode(ham))).convert("RGB")
    w, h = im.size  # kare gelir: kart dikey, ortadan 3:4 kırpılır
    kenar = (w - h * 3 // 4) // 2
    return im.crop((kenar, 0, w - kenar, h)).resize((360, 480), Image.LANCZOS)


def main() -> None:
    assert anahtar("a") == "e40c292c"
    basliklar = []
    for f in sorted((KOK / "data" / "ornek_icerik").glob("*.json")):
        basliklar += [k["baslik"] for k in json.loads(f.read_text(encoding="utf-8")).get("kartlar", [])]
    basliklar = list(dict.fromkeys(basliklar))
    HEDEF.mkdir(parents=True, exist_ok=True)
    hesap, jeton = ortam()
    hata = 0
    for i, b in enumerate(basliklar, 1):
        yol = HEDEF / f"{anahtar(b)}.jpg"
        if yol.exists():
            continue
        try:
            ciz(hesap, jeton, b).save(yol, "JPEG", quality=80, optimize=True)
            print(f"{i}/{len(basliklar)} {yol.name} {b}", flush=True)
            hata = 0
        except Exception as e:  # kota / geçici hata
            hata += 1
            print(f"HATA {i} {type(e).__name__}: {e}", flush=True)
            if hata >= 5:
                sys.exit("Art arda 5 hata: kota dolmuş olabilir, sonra yeniden çalıştır.")
    print("toplam dosya", len(list(HEDEF.glob("*.jpg"))), "/", len(basliklar))


if __name__ == "__main__":
    main()
