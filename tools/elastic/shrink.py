"""Copies a Flutter web build of Elastic into the site, leaving out what the page never loads and shrinking the pictures.
Usage: python3 shrink.py <elastic>/build/web <site>/static/elastic"""
import shutil, sys
from pathlib import Path
from PIL import Image

src, out = Path(sys.argv[1]), Path(sys.argv[2])
shutil.rmtree(out, ignore_errors=True)
keep = {'assets', 'canvaskit', 'flutter_bootstrap.js', 'index.html', 'main.dart.js', 'version.json'}
for f in sorted(src.rglob('*')):
    p = f.relative_to(src)
    if not f.is_file() or p.parts[0] not in keep:
        continue
    if p.parts[0] == 'canvaskit' and p.name not in ('canvaskit.js', 'canvaskit.wasm') or 'chromium' in p.parts or 'webparagraph' in p.parts:
        continue
    to = out / p
    to.parent.mkdir(parents=True, exist_ok=True)
    if p.suffix == '.png' and 'fields' in p.parts:
        # Same size in pixels and same file name, WebP inside. The app looks at the contents, not the name
        im = Image.open(f)
        im.convert('RGBA' if 'A' in im.mode or 'transparency' in im.info else 'RGB').save(to, 'WEBP', quality=80, method=4)
    else:
        shutil.copyfile(f, to)
print(round(sum(f.stat().st_size for f in out.rglob('*') if f.is_file()) / 1e6, 1), 'MB')
