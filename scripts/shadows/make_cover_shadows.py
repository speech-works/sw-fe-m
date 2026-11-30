#!/usr/bin/env python3
"""
Pre-blurred program-cover shadows for Android (memory profile M1, 2026-11-30).

Android drew CoverBook's `boxShadow` with a live blur, and a live blur needs an offscreen layer. While covers slide, every
frame needed a layer of a new size: 485 layers (115 MB) after a few visits to Your programs on a Galaxy S22, 1 with the
shadow off. Drawing the same shadow from a picture costs no layer.

Each image is the CSS shadow `0 {y}px {blur}px rgba(ART_SHADE, alpha)` of a {w} x {w / COVER_ASPECT} rounded rect (radius r),
blurred with sigma = blur / 2 (the CSS rule) and padded by MARGIN(blur) on every side. The offset y is not baked in:
CoverBook places the picture y lower. Keep SHADOWS in step with COVER_SHADOWS in app/components/ProgramCoverArt.tsx.

  python3 scripts/shadows/make_cover_shadows.py      # writes app/assets/shadows/*.png
"""
import math, os
from PIL import Image, ImageDraw, ImageFilter

ART_SHADE = (0x0E, 0x0D, 0x0B)   # palette.ink.sunken
COVER_ASPECT = 3 / 4
KINDS = {"soft": {"blur": 16, "alpha": 0.35, "scale": 2}, "lifted": {"blur": 60, "alpha": 0.55, "scale": 1}}
# (kind, cover width dp, corner radius dp): every CoverBook in the app
SHADOWS = [("soft", 56, 8), ("soft", 64, 12), ("soft", 84, 12), ("soft", 129, 12), ("soft", 144, 14), ("soft", 148, 14),
           ("soft", 180, 20), ("lifted", 184, 20), ("lifted", 220, 20)]
OUT = os.path.join(os.path.dirname(__file__), "..", "..", "app", "assets", "shadows")

def margin(blur):  # 3 sigma: the blur has faded out by then
    return math.ceil(1.5 * blur)

def make(kind, w, r):
    k = KINDS[kind]; s = k["scale"]; m = margin(k["blur"]); h = w / COVER_ASPECT
    W, H = round((w + 2 * m) * s), round((h + 2 * m) * s)
    mask = Image.new("L", (W, H), 0)
    ImageDraw.Draw(mask).rounded_rectangle([m * s, m * s, (m + w) * s, (m + h) * s], radius=r * s, fill=255)
    mask = mask.filter(ImageFilter.GaussianBlur(k["blur"] / 2 * s))
    alpha = mask.point(lambda v: round(v * k["alpha"]))
    img = Image.new("RGBA", (W, H), ART_SHADE + (0,)); img.putalpha(alpha)
    name = f"cover-{kind}-{w}.png"
    img.save(os.path.join(OUT, name), optimize=True)
    return name, W, H

if __name__ == "__main__":
    os.makedirs(OUT, exist_ok=True)
    for kind, w, r in SHADOWS:
        print(*make(kind, w, r))
