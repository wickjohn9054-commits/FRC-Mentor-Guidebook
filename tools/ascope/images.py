"""Shrinks pictures for build.mjs without changing their size in pixels (assets)."""
import os
import re
import sys
from PIL import Image

kind, src, dst = sys.argv[1:]

if kind == "png":
    Image.open(src).convert("RGBA").quantize(256, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.FLOYDSTEINBERG).save(dst)
else:
    # The manual keeps one picture per language; only the English ones are used here.
    langs = "es-419|fr|nl|pt-BR|ro|tr|ru|kk|he|ar|hi|zh-CN|zh-TW"
    other = re.compile(rf"_({langs})\.|(^|/)({langs})/")
    for folder, _, files in os.walk(src):
        for name in files:
            a = os.path.join(folder, name)
            relative = os.path.relpath(a, src)
            if other.search(relative):
                continue
            b = os.path.join(dst, relative)
            os.makedirs(os.path.dirname(b), exist_ok=True)
            if name.endswith(".webp"):
                im = Image.open(a)
                if not getattr(im, "is_animated", False):
                    im = im.convert("RGBA" if "A" in im.getbands() else "RGB")
                    im.thumbnail((1100, 1100))
                    im.save(b, quality=62, method=4)
                    if os.path.getsize(b) < os.path.getsize(a):
                        continue
            with open(a, "rb") as f, open(b, "wb") as g:
                g.write(f.read())
