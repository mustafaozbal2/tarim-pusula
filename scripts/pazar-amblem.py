"""Pusula Pazar amblemi: ad yazısı halkaya taşmayacak biçimde küçültülür; açılış ve uyarlanır simge bundan üretilir.
Kullanım: python scripts/pazar-amblem.py (apps/pazar/assets/icon.png üzerinde çalışır; ikinci çalıştırma aynı sonucu verir)."""
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFont

A = Path(__file__).resolve().parent.parent / "apps/pazar/assets"
im = Image.open(A / "icon.png").convert("RGBA")
a = np.asarray(im).astype(float)
yy, xx = np.mgrid[0:1024, 0:1024]
ic = (xx - 512) ** 2 + (yy - 512) ** 2 < 436**2
kutu = ((xx - 512) ** 2 + (yy - 512) ** 2 < 440**2) & (yy > 800) & (yy < 880)
# Zemin geçişi: yazının altındaki ve üstündeki temiz piksellerden ikinci dereceden yüzey.
temiz = ic & (((yy > 778) & (yy < 800)) | ((yy > 880) & (yy < 940)))
terim = lambda x, y: np.stack([np.ones_like(x), x, y, x * x, y * y, x * y], -1)
u, v = (xx - 512) / 512, (yy - 512) / 512
for k in range(3):
    c, *_ = np.linalg.lstsq(terim(u[temiz], v[temiz]), a[..., k][temiz], rcond=None)
    a[..., k][kutu] = terim(u[kutu], v[kutu]) @ c
im = Image.fromarray(a.clip(0, 255).astype("uint8"), "RGBA")
f = ImageFont.truetype("arialbd.ttf", 58)
ImageDraw.Draw(im).text((512, 838), "PUSULA PAZAR", font=f, fill="white", anchor="mm")
im.save(A / "icon.png", optimize=True)
im.resize((400, 400), Image.LANCZOS).save(A / "splash.png", optimize=True)
z = Image.new("RGBA", (1024, 1024), (0, 0, 0, 0))
z.alpha_composite(im.resize((640, 640), Image.LANCZOS), (192, 192))
z.save(A / "adaptive-icon.png", optimize=True)
