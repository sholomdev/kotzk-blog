import fs from "node:fs";
import path from "node:path";
import Image from "@11ty/eleventy-img";
import {
  CATEGORIES, BOOKS, PARSHAS, categoryUrl, tagUrl, topicGroup, slugify,
} from "./lib/taxonomy.js";

const TZ = "America/Chicago";
const POSTS = "src/posts/**/*.html";
const byDate = (a, b) => b.date - a.date;
const fmt = (opts) => (d) => new Intl.DateTimeFormat("en-US", { ...opts, timeZone: TZ }).format(new Date(d));
const parts = (d) => {
  const [y, m] = new Intl.DateTimeFormat("en-CA", { year: "numeric", month: "2-digit", timeZone: TZ }).format(d).split("-");
  return { y, m };
};

function groupBy(posts, field, urlFor, extra = () => ({})) {
  const map = new Map();
  for (const post of posts) {
    for (const name of post.data[field] || []) {
      if (!map.has(name)) map.set(name, { name, url: urlFor(name), posts: [], ...extra(name) });
      map.get(name).posts.push(post);
    }
  }
  return [...map.values()];
}

export default function (eleventyConfig) {
  eleventyConfig.addPassthroughCopy("src/images");
  eleventyConfig.addPassthroughCopy("src/assets");
  eleventyConfig.addPassthroughCopy({ "src/CNAME": "CNAME" });
  eleventyConfig.addWatchTarget("./lib/");

  // ------------------------------------------------------------ collections
  const posts = (api) => api.getFilteredByGlob(POSTS).sort(byDate);
  eleventyConfig.addCollection("posts", posts);

  eleventyConfig.addCollection("categoryList", (api) => {
    const found = groupBy(posts(api), "allCategories", categoryUrl);
    return CATEGORIES.map((c) => ({ ...c, url: categoryUrl(c.name), posts: [], ...found.find((f) => f.name === c.name) }))
      .filter((c) => c.posts.length);
  });

  eleventyConfig.addCollection("tagList", (api) =>
    groupBy(posts(api), "allTags", tagUrl, (name) => ({
      group: topicGroup(name), slug: slugify(name), book: PARSHAS.find((p) => p.name === name)?.book,
    }))
      .sort((a, b) => a.name.localeCompare(b.name)));

  // Torah books -> parshas in order, each with its posts.
  eleventyConfig.addCollection("parshaBooks", (api) => {
    const all = posts(api);
    return BOOKS.map((book) => ({
      ...book,
      parshas: book.parshas.map(([name]) => ({
        name, url: tagUrl(name), slug: slugify(name), book: book.name,
        posts: all.filter((p) => (p.data.parshas || []).includes(name)),
      })),
    }));
  });

  eleventyConfig.addCollection("postsByYear", (api) => {
    const years = new Map();
    for (const p of posts(api)) {
      const { y, m } = parts(p.date);
      if (!years.has(y)) years.set(y, { year: y, url: `/${y}/`, posts: [], months: new Map() });
      const yr = years.get(y);
      yr.posts.push(p);
      if (!yr.months.has(m)) yr.months.set(m, { year: y, month: m, url: `/${y}/${m}/`, posts: [] });
      yr.months.get(m).posts.push(p);
    }
    return [...years.values()].map((y) => ({ ...y, months: [...y.months.values()] }));
  });
  eleventyConfig.addCollection("postsByMonth", (api) => {
    const months = new Map();
    for (const p of posts(api)) {
      const { y, m } = parts(p.date);
      const key = `${y}/${m}`;
      if (!months.has(key)) months.set(key, { year: y, month: m, url: `/${y}/${m}/`, posts: [] });
      months.get(key).posts.push(p);
    }
    return [...months.values()];
  });

  // Old WordPress category/tag URLs that no longer exist -> where they went.
  eleventyConfig.addCollection("redirects", (api) => {
    const redirects = JSON.parse(fs.readFileSync("src/_data/redirects.json", "utf8"));
    const existing = new Set(api.getAll().map((i) => i.url));
    const tagUrls = new Set(groupBy(posts(api), "allTags", tagUrl).map((t) => t.url));
    const catUrls = new Set(CATEGORIES.map((c) => categoryUrl(c.name)));
    return Object.entries(redirects)
      .filter(([from]) => !existing.has(from) && !tagUrls.has(from) && !catUrls.has(from))
      .map(([from, to]) => ({ from, to: tagUrls.has(to) || catUrls.has(to) || existing.has(to) || to === "/" ? to : "/topics/" }));
  });

  // ---------------------------------------------------------------- filters
  eleventyConfig.addFilter("categoryUrl", categoryUrl);
  eleventyConfig.addFilter("tagUrl", tagUrl);
  eleventyConfig.addFilter("topicGroup", topicGroup);
  eleventyConfig.addFilter("readableDate", fmt({ dateStyle: "long" }));
  eleventyConfig.addFilter("shortDate", fmt({ month: "short", day: "numeric" }));
  eleventyConfig.addFilter("monthName", (m) => new Date(2000, Number(m) - 1, 1).toLocaleString("en-US", { month: "long" }));
  eleventyConfig.addFilter("isoDate", (d) => new Date(d).toISOString());
  eleventyConfig.addFilter("rfcDate", (d) => new Date(d).toUTCString());
  eleventyConfig.addFilter("limit", (arr, n) => (arr || []).slice(0, n));
  eleventyConfig.addFilter("commentsFor", (all, id) => (id && all[String(id)]) || []);
  eleventyConfig.addFilter("byGroup", (tags, group) => (tags || []).filter((t) => t.group === group));
  eleventyConfig.addFilter("sortByCount", (tags) => [...(tags || [])].sort((a, b) => b.posts.length - a.posts.length));
  eleventyConfig.addFilter("findByName", (list, name) => (list || []).find((x) => x.name === name));
  // Topics that appear most often alongside this one (for "Often together with").
  eleventyConfig.addFilter("coTags", (posts, self, n = 12) => {
    const counts = new Map();
    for (const p of posts || []) for (const t of p.data.allTags || []) if (t !== self) counts.set(t, (counts.get(t) || 0) + 1);
    const min = (posts || []).length > 6 ? 2 : 1;
    return [...counts].filter(([, c]) => c >= min).sort((a, b) => b[1] - a[1]).slice(0, n)
      .map(([name, count]) => ({ name, count, group: topicGroup(name) }));
  });
  eleventyConfig.addFilter("excludeGroups", (tags, groups) => (tags || []).filter((t) => !groups.includes(topicGroup(t))));

  eleventyConfig.addFilter("excerpt", (html, words = 45) => {
    const text = String(html || "")
      .replace(/<(script|style|figure|table|iframe|h[1-6])[\s\S]*?<\/\1>/gi, " ")
      .replace(/<[^>]+>/g, " ")
      .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n))
      .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
      .replace(/&(nbsp|amp|lt|gt|quot|apos|rsquo|lsquo|rdquo|ldquo|ndash|mdash|hellip);/g, (_, e) =>
        ({ nbsp: " ", amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", rsquo: "’", lsquo: "‘",
           rdquo: "”", ldquo: "“", ndash: "–", mdash: "—", hellip: "…" })[e])
      .replace(/\s+/g, " ").trim();
    const w = text.split(" ");
    return w.length > words ? w.slice(0, words).join(" ") + " …" : text;
  });

  eleventyConfig.addFilter("firstImage", (html) => {
    const m = String(html || "").match(/<img[^>]+src="(\/images\/[^"]+\.(?:jpe?g|png|webp|gif))"/i);
    return m ? m[1] : null;
  });

  // Related posts: same parsha counts most, then shared people/places/topics, then category.
  eleventyConfig.addFilter("related", (all, page, n = 4) => {
    const me = all.find((p) => p.url === page.url);
    if (!me) return [];
    const myTags = new Set(me.data.allTags || []);
    const myParshas = new Set(me.data.parshas || []);
    const myCats = new Set(me.data.allCategories || []);
    const weak = new Set(["Israel", "Kotzker Rebbe", "Speeches & Shiurim", "Yahrzeits", "Seforim", "Morgenstern Family", "Chabad"]);
    const seenTitles = new Set([me.data.title]);
    return all
      .filter((p) => p !== me)
      .map((p) => {
        let score = 0;
        for (const t of p.data.allTags || []) if (myTags.has(t)) score += myParshas.has(t) ? 6 : weak.has(t) ? 1 : 3;
        for (const c of p.data.allCategories || []) if (myCats.has(c) && c !== "My Life") score += 1;
        return { p, score };
      })
      .filter((x) => x.score >= 3)
      .sort((a, b) => b.score - a.score || b.p.date - a.p.date)
      .map((x) => x.p)
      .filter((p) => !seenTitles.has(p.data.title) && seenTitles.add(p.data.title)) // skip duplicate posts
      .slice(0, n);
  });

  eleventyConfig.addFilter("absoluteUrls", (html, base) =>
    String(html || "").replace(/(src|href)="\/(?!\/)/g, `$1="${base}/`));

  // Small thumbnails for post lists, made once and cached between builds.
  eleventyConfig.addAsyncFilter("thumb", async (src, width = 480) => {
    if (!src || !src.startsWith("/images/")) return null;
    const file = path.join("src", decodeURI(src));
    if (!fs.existsSync(file)) return null;
    try {
      const meta = await Image(file, {
        widths: [width], formats: ["webp"], outputDir: "_site/thumbs/", urlPath: "/thumbs/",
        cacheOptions: { duration: "*" },
        filenameFormat: (id, s, w, f) => `${slugify(path.parse(s).name)}-${id.slice(0, 6)}-${w}.${f}`,
      });
      return meta.webp[0].url;
    } catch {
      return null;
    }
  });

  return {
    dir: { input: "src", output: "_site", includes: "_includes", data: "_data" },
    htmlTemplateEngine: false, // post bodies are plain HTML
    markdownTemplateEngine: "njk",
  };
}
