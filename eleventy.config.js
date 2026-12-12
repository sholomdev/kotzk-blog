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

  // Each category also gets a picture: the first image of its newest post that has
  // one (photographs and paintings before scanned pages), never the same one twice.
  // Read from the source file, not the rendered content: a post's page can't use
  // other posts' content while they are still being rendered.
  const imageCache = new Map();
  const firstImageInFile = (file) => {
    if (!file || !fs.existsSync(file)) return null;
    const mtime = fs.statSync(file).mtimeMs;
    const hit = imageCache.get(file);
    if (hit && hit.mtime === mtime) return hit.image;
    const raw = fs.readFileSync(file, "utf8");
    const image = raw.match(/<img[^>]+src="(\/images\/[^"]+\.(?:jpe?g|png|webp|gif))"/i)?.[1] || null;
    imageCache.set(file, { mtime, image });
    return image;
  };
  eleventyConfig.addFilter("postImage", (post) => firstImageInFile(post?.inputPath));
  eleventyConfig.addCollection("categoryList", (api) => {
    const found = groupBy(posts(api), "allCategories", categoryUrl);
    const used = new Set();
    return CATEGORIES.map((c) => ({ ...c, url: categoryUrl(c.name), posts: [], ...found.find((f) => f.name === c.name) }))
      .filter((c) => c.posts.length)
      .map((c) => {
        const images = c.posts.map((p) => firstImageInFile(p.inputPath)).filter((i) => i && !used.has(i));
        const image = images.find((i) => /\.jpe?g$/i.test(i)) || images[0] || null;
        if (image) used.add(image);
        return { ...c, image };
      });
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
  eleventyConfig.addFilter("listDate", fmt({ month: "short", day: "numeric", year: "numeric" }));
  // "18 Kislev 5787", spelled the way the blog spells the months.
  const hebMonths = { Tishri: "Tishrei", Heshvan: "Cheshvan", Tevet: "Teves", Tamuz: "Tammuz" };
  const hebFmt = new Intl.DateTimeFormat("en-u-ca-hebrew", { day: "numeric", month: "long", year: "numeric", timeZone: TZ });
  eleventyConfig.addFilter("hebrewDate", (d) =>
    hebFmt.formatToParts(new Date(d)).map((p) => (p.type === "month" ? hebMonths[p.value] || p.value : p.value)).join(""));

  // A post's parsha in Hebrew. Parshas that are read together ("Tazria-Metzora")
  // are joined with a maqaf; otherwise only the first is shown.
  const HEBREW = JSON.parse(fs.readFileSync("src/_data/hebrew.json", "utf8"));
  const DOUBLES = [["Vayakhel", "Pekudei"], ["Tazria", "Metzora"], ["Acharei Mos", "Kedoshim"],
    ["Behar", "Bechukosai"], ["Chukas", "Balak"], ["Matos", "Masei"], ["Nitzavim", "Vayeilech"]];
  eleventyConfig.addFilter("hebrewParsha", (names) => {
    const list = (names || []).filter((n) => HEBREW.parshas[n]);
    if (!list.length) return "";
    const pair = DOUBLES.find(([a, b]) => list.includes(a) && list.includes(b));
    return pair ? pair.map((n) => HEBREW.parshas[n]).join("־") : HEBREW.parshas[list[0]];
  });
  eleventyConfig.addFilter("monthName", (m) => new Date(2000, Number(m) - 1, 1).toLocaleString("en-US", { month: "long" }));
  eleventyConfig.addFilter("isoDate", (d) => new Date(d).toISOString());
  eleventyConfig.addFilter("rfcDate", (d) => new Date(d).toUTCString());
  eleventyConfig.addFilter("limit", (arr, n) => (arr || []).slice(0, n));
  eleventyConfig.addFilter("commentsFor", (all, id) => (id && all[String(id)]) || []);
  eleventyConfig.addFilter("byGroup", (tags, group) => (tags || []).filter((t) => t.group === group));
  eleventyConfig.addFilter("sortByCount", (tags) => [...(tags || [])].sort((a, b) => b.posts.length - a.posts.length));
  eleventyConfig.addFilter("findByName", (list, name) => (list || []).find((x) => x.name === name));
  eleventyConfig.addFilter("without", (list, other) => (list || []).filter((p) => !(other || []).some((o) => o.url === p.url)));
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
    // Whole paragraphs, until there is enough to read; a long first paragraph is cut.
    const clean = (s) => s
      .replace(/<[^>]+>/g, " ")
      .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n))
      .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
      .replace(/&(nbsp|amp|lt|gt|quot|apos|rsquo|lsquo|rdquo|ldquo|ndash|mdash|hellip);/g, (_, e) =>
        ({ nbsp: " ", amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", rsquo: "’", lsquo: "‘",
           rdquo: "”", ldquo: "“", ndash: "–", mdash: "—", hellip: "…" })[e])
      .replace(/\s+/g, " ").trim();
    const paras = String(html || "")
      .replace(/<(script|style|figure|table|iframe|h[1-6])[\s\S]*?<\/\1>/gi, " ")
      .split(/<\/(?:p|li|blockquote|div)>/i)
      .map(clean).filter(Boolean);
    const picked = [];
    let count = 0;
    for (const p of paras) {
      if (count >= words * 0.5) break;
      picked.push(p);
      count += p.split(" ").length;
    }
    const text = picked.join(" ");
    const w = text.split(" ");
    if (w.length <= words) return text;
    const cut = w.slice(0, words).join(" ");
    // End on a full sentence when one finishes late enough in the cut.
    const end = Math.max(cut.lastIndexOf(". "), cut.lastIndexOf("? "), cut.lastIndexOf("! "));
    return end > cut.length * 0.55 ? cut.slice(0, end + 1) : cut + " …";
  });

  // Paragraphs that are mostly Hebrew are marked right-to-left, so they can be
  // set in the Hebrew face and aligned to the right.
  const HEB = /[א-ת]/g;
  const LAT = /[A-Za-z]/g;
  eleventyConfig.addTransform("hebrewParagraphs", function (content) {
    const input = (this.page?.inputPath || "").replace(/\\/g, "/");
    if (!/\/src\/(posts|pages)\//.test(input) || !String(this.page.outputPath || "").endsWith(".html")) return content;
    return content.replace(/<(p|li|h[2-4]|figcaption|td)(\s[^>]*)?>([\s\S]*?)<\/\1>/g, (whole, tag, attrs = "", inner) => {
      if (/\s(dir|lang)=/.test(attrs)) return whole;
      const text = inner.replace(/<[^>]+>/g, "").replace(/&[#\w]+;/g, "");
      const heb = (text.match(HEB) || []).length;
      const lat = (text.match(LAT) || []).length;
      if (heb < 3 || heb < (heb + lat) * 0.6) return whole;
      return `<${tag}${attrs} dir="rtl" lang="he">${inner}</${tag}>`;
    });
  });

  // When a post opens with the picture its banner shows, drop that picture from the
  // text but keep its caption, which becomes the banner's credit line.
  eleventyConfig.addFilter("withoutLeadImage", (html, src) => {
    html = String(html || "");
    if (!src) return html;
    const esc = src.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const img = `<img[^>]*src="${esc}"[^>]*>`;
    const fig = html.match(new RegExp(`^\\s*<figure[^>]*>\\s*(?:<a[^>]*>\\s*)?${img}\\s*(?:</a>\\s*)?(?:<figcaption[^>]*>([\\s\\S]*?)</figcaption>\\s*)?</figure>`));
    if (fig) return (fig[1] ? `<p class="hero-credit">${fig[1]}</p>` : "") + html.slice(fig[0].length);
    const para = html.match(new RegExp(`^\\s*<p[^>]*>\\s*(?:<a[^>]*>\\s*)?${img}\\s*(?:</a>\\s*)?</p>`));
    if (para) return html.slice(para[0].length);
    return html;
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
