"""Convert large opaque PNGs (photos) to JPEG and update references in src/."""
from pathlib import Path
from PIL import Image

src = Path("src")
renamed = {}
for f in (src / "images").rglob("*.png"):
    if f.stat().st_size < 500_000:
        continue
    im = Image.open(f)
    if im.mode in ("RGBA", "LA", "P"):
        rgba = im.convert("RGBA")
        if rgba.getextrema()[3][0] < 255:  # really uses transparency: keep PNG
            continue
    out = f.with_suffix(".jpg")
    if out.exists():
        continue
    im.convert("RGB").save(out, "JPEG", quality=84, optimize=True, progressive=True)
    f.unlink()
    renamed["/" + f.relative_to(src).as_posix()] = "/" + out.relative_to(src).as_posix()

for page in list(src.rglob("*.html")) + list((src / "_data").glob("*.json")):
    text = page.read_text(encoding="utf8")
    new = text
    for old, rep in renamed.items():
        new = new.replace(old, rep)
    if new != text:
        page.write_text(new, encoding="utf8")
print(f"converted {len(renamed)} PNGs")
