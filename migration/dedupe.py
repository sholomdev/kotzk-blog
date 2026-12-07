"""Merge posts that were published more than once on WordPress.

For each group: keep the first post (its URL, date and title), give it the text
of the newest copy (Dad's latest revision), combine categories/tags/comments,
delete the other copies and redirect their URLs to the kept post.

Run from the project root:  python migration/dedupe.py
"""
import glob
import json
import re
from pathlib import Path

# wpIds, oldest first; the first is kept, the last has the newest text.
GROUPS = [
    [3738, 3761, 3769],  # December 30, 2023 - Parshas VaYechi
    [3205, 3741],        # December 18, 2021 - Parshas Vayechi
    [3044, 3743],        # Parshas VaYechi - January 2, 2021
    [4761, 5114],        # Parshas VaYishlach: December 14, 2024
    [3355, 6020],        # November 4, 2022 - Shabbos Parshas Lech Lecha
    [3830, 3861],        # Avrohom Chase Bar Mitzvah
    [3795, 5302],        # January 27, 2024: Isaac Rothman's Bar Mitzvah / Shabbos Parshas BeShalach
    [6370, 6389],        # Exploring Jewish Identity / Parshas Tzavah - Parshas Zachor
]
ORDER = ["title", "date", "permalink", "categories", "tags", "removeTags", "image", "wpId"]


def load_all():
    posts = {}
    for f in glob.glob("src/posts/**/*.html", recursive=True):
        raw = Path(f).read_text(encoding="utf8")
        end = raw.index("\n---", 4)
        fm = {k: json.loads(v) for k, v in re.findall(r"^(\w+): (.*)$", raw[4:end], re.M)}
        posts[fm["wpId"]] = {"file": f, "fm": fm, "body": raw[end + 4:]}
    return posts


def write(post):
    fm = post["fm"]
    lines = ["---"] + [f"{k}: {json.dumps(fm[k], ensure_ascii=False)}" for k in ORDER
                       if fm.get(k) not in (None, [], "")] + ["---"]
    Path(post["file"]).write_text("\n".join(lines) + post["body"], encoding="utf8")


posts = load_all()
redirects_path = Path("src/_data/redirects.json")
redirects = json.loads(redirects_path.read_text(encoding="utf8"))
comments_path = Path("src/_data/comments.json")
comments = json.loads(comments_path.read_text(encoding="utf8"))

for group in GROUPS:
    missing = [i for i in group if i not in posts]
    if missing:
        print(f"skip {group}: already merged or missing {missing}")
        continue
    keep, newest = posts[group[0]], posts[group[-1]]
    keep["body"] = newest["body"]
    for other_id in group[1:]:
        other = posts[other_id]
        for field in ("categories", "tags"):
            merged = list(dict.fromkeys((keep["fm"].get(field) or []) + (other["fm"].get(field) or [])))
            keep["fm"][field] = merged
        if not keep["fm"].get("image") and other["fm"].get("image"):
            keep["fm"]["image"] = other["fm"]["image"]
        moved = comments.pop(str(other_id), [])
        if moved:
            comments[str(group[0])] = sorted(comments.get(str(group[0]), []) + moved, key=lambda c: c["date"])
        redirects[other["fm"]["permalink"]] = keep["fm"]["permalink"]
        Path(other["file"]).unlink()
        print(f"  removed {other['fm']['permalink']}  ->  {keep['fm']['permalink']}")
    write(keep)

redirects_path.write_text(json.dumps(redirects, ensure_ascii=False, indent=1), encoding="utf8")
comments_path.write_text(json.dumps(comments, ensure_ascii=False, indent=1), encoding="utf8")
print(f"{len(glob.glob('src/posts/**/*.html', recursive=True))} posts remain")
