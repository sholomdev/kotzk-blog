// One-time cleanup of the categories and tags imported from WordPress.
//  - renames old categories to the new set (lib/taxonomy.js)
//  - maps old tags onto the topic list; keeps other tags used on 2+ posts; drops one-off tags
//  - fixes missing/HTML titles
//  - writes src/_data/redirects.json so old /category/ and /tag/ URLs still land somewhere
// Run from the project root:  node migration/retag.mjs
import fs from "node:fs";
import path from "node:path";
import {
  CATEGORY_RENAMES, findParshas, findTopics, categoryUrl, tagUrl, slugify,
} from "../lib/taxonomy.js";

const POSTS = "src/posts";
const oldTaxonomy = JSON.parse(fs.readFileSync("migration/raw/old-taxonomy.json", "utf8"));
const TITLE_FIXES = {
  2905: "June 4, 2020 – Shabbos 89B: Darash Rava",
  6429: "March 13–19, 2026: Sholem Zachor and a Week of Simchas",
};

const files = fs.readdirSync(POSTS, { recursive: true }).filter((f) => f.endsWith(".html")).map((f) => path.join(POSTS, f));
const posts = files.map((file) => {
  const raw = fs.readFileSync(file, "utf8");
  const end = raw.indexOf("\n---", 4);
  const fm = Object.fromEntries([...raw.slice(4, end).matchAll(/^(\w+): (.*)$/gm)].map((m) => [m[1], JSON.parse(m[2])]));
  return { file, fm, body: raw.slice(end + 4) };
});

const clean = (s) => s.replace(/&#0?39;/g, "'").replace(/&amp;/g, "&").trim();
const keyOf = (s) => slugify(clean(s));

// What each old tag becomes.
const usage = {};
for (const p of posts) for (const t of p.fm.tags || []) usage[keyOf(t)] = (usage[keyOf(t)] || 0) + 1;
const canonicalName = {}; // first spelling seen wins, preferring the capitalized one
for (const p of posts) for (const t of p.fm.tags || []) {
  const k = keyOf(t);
  if (!canonicalName[k] || (/^[a-z]/.test(canonicalName[k]) && /^[A-Z]/.test(t))) canonicalName[k] = clean(t);
}
function mapTag(tag) {
  const name = clean(tag);
  const known = [...findParshas(`parshas ${name}`, ""), ...findTopics(name, "")];
  if (known.length) return known;
  const k = keyOf(name);
  if (usage[k] >= 2 && /^[A-Z]/.test(canonicalName[k])) return [canonicalName[k]];
  return [];
}

const redirects = {};
const tagPosts = {};
let changed = 0;
for (const p of posts) {
  const { fm } = p;
  const url = fm.permalink;
  if (TITLE_FIXES[fm.wpId]) fm.title = TITLE_FIXES[fm.wpId];
  if (fm.title) fm.title = fm.title.replace(/<[^>]+>/g, "").replace(/Repost of$/, "").replace(/\s+/g, " ").trim();

  const cats = new Set();
  for (const c of fm.categories || []) for (const n of (c === "My Life" ? ["My Life"] : CATEGORY_RENAMES[c] ?? [c])) cats.add(n);
  if ((fm.categories || []).includes("Kotzker Stories")) fm.tags = [...(fm.tags || []), "Kotzker Stories"];

  const newTags = new Set();
  for (const t of fm.tags || []) {
    const mapped = mapTag(t);
    mapped.forEach((m) => newTags.add(m));
    (tagPosts[clean(t)] ||= []).push({ url, mapped });
  }
  fm.categories = [...cats];
  fm.tags = [...newTags].sort();
  const order = ["title", "date", "permalink", "categories", "tags", "removeTags", "image", "wpId"];
  const lines = ["---", ...order.filter((k) => fm[k] != null && !(Array.isArray(fm[k]) && !fm[k].length)).map((k) => `${k}: ${JSON.stringify(fm[k])}`), "---"];
  const out = lines.join("\n") + p.body;
  fs.writeFileSync(p.file, out, "utf8");
  changed++;
}

// Old tag pages -> the matching new topic, or the one post that had that tag.
for (const [name, oldUrl] of Object.entries(oldTaxonomy.tags)) {
  const uses = tagPosts[clean(name)] || [];
  const mapped = uses.flatMap((u) => u.mapped)[0];
  const target = mapped ? tagUrl(mapped) : uses.length === 1 ? uses[0].url : "/topics/";
  if (decodeURIComponent(oldUrl) !== target) redirects[decodeURIComponent(oldUrl)] = target;
}
for (const [name, oldUrl] of Object.entries(oldTaxonomy.categories)) {
  const renamed = name === "My Life" ? ["My Life"] : CATEGORY_RENAMES[name] ?? [name];
  const target = name === "Kotzker Stories" ? tagUrl("Kotzker Stories") : renamed.length ? categoryUrl(renamed[0]) : "/";
  if (oldUrl !== target) redirects[oldUrl] = target;
}
Object.assign(redirects, {
  "/kotzker-rebbe/": categoryUrl("Kotzker Rebbe"),
  "/category/kotzker-rebbe-2/": categoryUrl("Kotzker Rebbe"),
  "/category/kotzker-rebbe-2/kotzker-stories/": tagUrl("Kotzker Stories"),
});

fs.writeFileSync("src/_data/redirects.json", JSON.stringify(redirects, null, 1), "utf8");

console.log(`Updated ${changed} posts; ${Object.keys(redirects).length} redirects for old category/tag URLs.`);
