"""One-time migration of kotzk.com (WordPress.com) into the Eleventy site.

Reads the JSON exported from the WordPress.com public API in migration/raw/,
downloads every image into src/images/, rewrites links, and writes one
.html file (with front matter) per post into src/posts/.

Run from the project root:  python migration/migrate.py
"""
import concurrent.futures as cf
import hashlib
import html
import json
import os
import re
import sys
import urllib.parse
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
RAW = ROOT / "migration" / "raw"
SRC = ROOT / "src"
IMG_DIR = SRC / "images"
POSTS_DIR = SRC / "posts"
PAGES_DIR = SRC / "pages"
DATA_DIR = SRC / "_data"

OWN_HOSTS = {"kotzkblog.wordpress.com", "kotzk.com", "www.kotzk.com", "kotzkblog.files.wordpress.com"}
IMG_EXT = (".jpg", ".jpeg", ".png", ".gif", ".webp", ".bmp", ".svg")


def load(name):
    return json.loads((RAW / name).read_text(encoding="utf8"))


posts = []
for f in sorted(RAW.glob("posts-*.json")):
    posts += load(f.name)["posts"]
pages = load("pages.json")["posts"]
comments = load("comments.json")["comments"]
categories = load("categories.json")["categories"]
tags = load("tags.json")["tags"]

# ---------------------------------------------------------------- media ----

def canonical(url):
    """Turn a WordPress/CDN image URL into the original full-size URL."""
    url = html.unescape(url).strip()
    if url.startswith("//"):
        url = "https:" + url
    p = urllib.parse.urlparse(url)
    host = p.netloc.lower()
    if re.fullmatch(r"i\d\.wp\.com", host):  # Jetpack photon CDN: i0.wp.com/<host>/<path>
        rest = p.path.lstrip("/")
        return canonical("https://" + rest)
    if host.endswith("wordpress.com") or host in OWN_HOSTS:
        return urllib.parse.urlunparse(("https", host, p.path, "", "", ""))
    return url


def local_path(url):
    """Where an image is stored inside src/images (as a site URL path)."""
    p = urllib.parse.urlparse(url)
    host = p.netloc.lower()
    m = re.search(r"/wp-content/uploads/(.+)$", p.path) if host in OWN_HOSTS else None
    if m:
        return "/images/" + urllib.parse.unquote(m.group(1))
    if host == "kotzk.files.wordpress.com" or host == "kotzkblog.files.wordpress.com":
        return "/images/" + urllib.parse.unquote(p.path.lstrip("/"))
    digest = hashlib.sha1(url.encode()).hexdigest()[:12]
    ext = os.path.splitext(p.path)[1].lower()
    ext = ext if ext in IMG_EXT else ""  # filled in from Content-Type after download
    return f"/images/external/{digest}{ext}"


def is_media(url):
    u = canonical(url)
    p = urllib.parse.urlparse(u)
    if "googleusercontent.com" in p.netloc:
        return True
    if p.netloc.lower() in OWN_HOSTS and "/wp-content/uploads/" in p.path:
        return True  # images, PDFs, audio attached to posts
    return p.path.lower().endswith(IMG_EXT) and "files.wordpress.com" in p.netloc


CT_EXT = {"image/jpeg": ".jpg", "image/png": ".png", "image/gif": ".gif", "image/webp": ".webp", "image/svg+xml": ".svg"}


def download(url):
    target = local_path(url)
    # Already downloaded on an earlier run?
    if target.startswith("/images/external/") and not os.path.splitext(target)[1]:
        existing = list((IMG_DIR / "external").glob(Path(target).name + ".*"))
        if existing:
            return url, "/images/external/" + existing[0].name, None
    elif (SRC / target.lstrip("/")).exists():
        return url, target, None
    elif target.endswith(".png") and (SRC / target.lstrip("/")).with_suffix(".jpg").exists():
        return url, target[:-4] + ".jpg", None
    try:
        req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0 (blog migration)"})
        with urllib.request.urlopen(req, timeout=60) as r:
            data = r.read()
            ctype = r.headers.get("Content-Type", "").split(";")[0].strip()
        if ctype.startswith("text/html"):
            return url, None, f"not a file ({ctype})"
        if target.startswith("/images/external/") and not os.path.splitext(target)[1]:
            target += CT_EXT.get(ctype, ".img")
        dest = SRC / target.lstrip("/")
        dest.parent.mkdir(parents=True, exist_ok=True)
        dest.write_bytes(data)
        return url, target, None
    except Exception as e:  # noqa: BLE001
        return url, None, str(e)


all_html = [p["content"] for p in posts + pages]
media = set()
for h in all_html:
    for attr in re.findall(r'<img[^>]+?src="([^"]+)"', h):
        media.add(canonical(attr))
    for href in re.findall(r'<a[^>]+?href="([^"]+)"', h):
        if is_media(href):
            media.add(canonical(href))
for p in posts:
    if p.get("featured_image"):
        media.add(canonical(p["featured_image"]))

print(f"Downloading {len(media)} images ...")
url_map, failed = {}, {}
with cf.ThreadPoolExecutor(12) as ex:
    for url, target, err in ex.map(download, sorted(media)):
        if target:
            url_map[url] = target
        else:
            failed[url] = err
print(f"  ok: {len(url_map)}  failed: {len(failed)}")

# ------------------------------------------------------------- content -----

id_to_path = {}
def url_path(u):
    return urllib.parse.unquote(urllib.parse.urlparse(u).path)


for p in posts + pages:
    id_to_path[p["ID"]] = url_path(p["URL"])


def rewrite_url(u):
    raw = html.unescape(u)
    c = canonical(raw)
    if c in url_map:
        return url_map[c]
    p = urllib.parse.urlparse(raw)
    if p.netloc.lower() in OWN_HOSTS:
        q = urllib.parse.parse_qs(p.query)
        if "p" in q and q["p"][0].isdigit() and int(q["p"][0]) in id_to_path:
            return id_to_path[int(q["p"][0])]
        path = p.path or "/"
        return path + (("#" + p.fragment) if p.fragment else "")
    return u


def clean(content):
    # Drop responsive-image and WordPress-only attributes that point back at WordPress.
    content = re.sub(r'\s(?:srcset|sizes|data-[\w-]+)="[^"]*"', "", content)
    content = re.sub(r'(<(?:img|a|source)[^>]*?\s(?:src|href)=")([^"]+)(")',
                     lambda m: m.group(1) + html.escape(rewrite_url(m.group(2)), quote=True) + m.group(3),
                     content)
    known = set(id_to_path.values())

    def fix_attachment_link(m):
        href, img = m.group(2), m.group(4)
        if href.startswith("/") and not href.startswith("/images/") and urllib.parse.unquote(href) not in known:
            href = img
        return m.group(1) + href + m.group(3) + img + m.group(5)

    content = re.sub(r'(<a\s[^>]*?href=")([^"]+)("[^>]*>(?:\s*<meta[^>]*>)*\s*<img\s[^>]*?src=")([^"]+)(")', fix_attachment_link, content)
    content = re.sub(r'\sloading="lazy"', "", content)
    content = re.sub(r"<img ", '<img loading="lazy" ', content)
    content = re.sub(r"\n{3,}", "\n\n", content)
    return content.strip() + "\n"


def fm_value(v):
    return json.dumps(v, ensure_ascii=False)


def write_entry(dest, fields, body):
    lines = ["---"] + [f"{k}: {fm_value(v)}" for k, v in fields.items() if v not in (None, [], "")] + ["---", ""]
    dest.parent.mkdir(parents=True, exist_ok=True)
    dest.write_text("\n".join(lines) + body, encoding="utf8")


cat_by_id = {c["ID"]: c for c in categories}


def cat_path(c):
    chain = [c["slug"]]
    while c.get("parent"):
        c = cat_by_id[c["parent"]]
        chain.insert(0, c["slug"])
    return "/category/" + "/".join(chain) + "/"


taxonomy = {
    "categories": {c["name"]: cat_path(c) for c in categories},
    "tags": {t["name"]: f"/tag/{t['slug']}/" for t in tags},
}

for p in posts:
    path = url_path(p["URL"])
    slug = urllib.parse.unquote(p["slug"])
    date = p["date"]
    fields = {
        "title": html.unescape(p["title"]),
        "date": date,
        "permalink": path,
        "categories": sorted({c["name"] for c in p["categories"].values()} - {"Uncategorized"}),
        "tags": sorted(t["name"] for t in p["tags"].values()),
        "image": url_map.get(canonical(p["featured_image"])) if p.get("featured_image") else None,
        "wpId": p["ID"],
    }
    write_entry(POSTS_DIR / date[:4] / f"{date[:10]}-{slug}.html", fields, clean(p["content"]))

for pg in pages:
    if pg["slug"] in ("index", "kotzker-rebbe"):
        continue  # rebuilt as generated pages in src/
    fields = {"title": html.unescape(pg["title"]), "permalink": url_path(pg["URL"]), "layout": "page.njk"}
    write_entry(PAGES_DIR / f"{pg['slug']}.html", fields, clean(pg["content"]))

# Comments become read-only, grouped by WordPress post ID.
by_post = {}
for c in sorted(comments, key=lambda c: c["date"]):
    by_post.setdefault(str(c["post"]["ID"]), []).append({
        "id": c["ID"],
        "parent": c["parent"]["ID"] if c.get("parent") else None,
        "author": html.unescape(c["author"]["name"]),
        "date": c["date"],
        "content": clean(c["content"]),
    })

DATA_DIR.mkdir(parents=True, exist_ok=True)
(DATA_DIR / "comments.json").write_text(json.dumps(by_post, ensure_ascii=False, indent=1), encoding="utf8")
(DATA_DIR / "taxonomy.json").write_text(json.dumps(taxonomy, ensure_ascii=False, indent=1), encoding="utf8")
(ROOT / "migration" / "failed-images.json").write_text(json.dumps(failed, indent=1), encoding="utf8")
print(f"Wrote {len(posts)} posts, {len(pages) - 2} pages, comments for {len(by_post)} posts.")
if failed:
    print(f"{len(failed)} images could not be downloaded; see migration/failed-images.json")
    sys.exit(0)
