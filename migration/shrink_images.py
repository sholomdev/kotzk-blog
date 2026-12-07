"""Resize images wider than 1600px and recompress large JPEGs/PNGs in place."""
import sys
from pathlib import Path
from PIL import Image, ImageOps

MAX = 1600
root = Path(sys.argv[1] if len(sys.argv) > 1 else "src/images")
before = after = 0
for f in root.rglob("*"):
    if f.suffix.lower() not in (".jpg", ".jpeg", ".png", ".webp") or f.stat().st_size < 300_000:
        continue
    size = f.stat().st_size
    try:
        im = Image.open(f)
        im = ImageOps.exif_transpose(im)
        if im.width > MAX:
            im = im.resize((MAX, round(im.height * MAX / im.width)), Image.LANCZOS)
        tmp = f.with_suffix(f.suffix + ".tmp")
        if f.suffix.lower() in (".jpg", ".jpeg"):
            im.convert("RGB").save(tmp, "JPEG", quality=82, optimize=True, progressive=True)
        elif f.suffix.lower() == ".png":
            im.save(tmp, "PNG", optimize=True)
        else:
            im.save(tmp, "WEBP", quality=82)
        if tmp.stat().st_size < size:
            tmp.replace(f)
        else:
            tmp.unlink()
    except Exception as e:
        print("skip", f, e)
    before += size
    after += f.stat().st_size
print(f"{before/1e6:.0f} MB -> {after/1e6:.0f} MB")
