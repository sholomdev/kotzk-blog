import fs from "node:fs";

const taxonomy = JSON.parse(fs.readFileSync("src/_data/taxonomy.json", "utf8"));
const TZ = "America/Chicago";

const slugify = (s) =>
  s.toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9֐-׿]+/g, "-").replace(/^-+|-+$/g, "");

const categoryUrl = (name) => taxonomy.categories[name] || `/category/${slugify(name)}/`;
const tagUrl = (name) => taxonomy.tags[name] || `/tag/${slugify(name)}/`;

function groupBy(posts, field, urlFor) {
  const map = new Map();
  for (const post of posts) {
    for (const name of post.data[field] || []) {
      if (!map.has(name)) map.set(name, { name, url: urlFor(name), posts: [] });
      map.get(name).posts.push(post);
    }
  }
  return [...map.values()].sort((a, b) => a.name.localeCompare(b.name));
}

export default function (eleventyConfig) {
  eleventyConfig.addPassthroughCopy("src/images");
  eleventyConfig.addPassthroughCopy("src/assets");
  eleventyConfig.addPassthroughCopy({ "src/CNAME": "CNAME" });

  eleventyConfig.addCollection("posts", (api) =>
    api.getFilteredByGlob("src/posts/**/*.html").sort((a, b) => b.date - a.date));
  eleventyConfig.addCollection("categoryList", (api) =>
    groupBy(api.getFilteredByGlob("src/posts/**/*.html").sort((a, b) => b.date - a.date), "categories", categoryUrl));
  eleventyConfig.addCollection("tagList", (api) =>
    groupBy(api.getFilteredByGlob("src/posts/**/*.html").sort((a, b) => b.date - a.date), "tags", tagUrl));
  eleventyConfig.addCollection("postsByYear", (api) => {
    const years = new Map();
    for (const p of api.getFilteredByGlob("src/posts/**/*.html").sort((a, b) => b.date - a.date)) {
      const y = new Intl.DateTimeFormat("en-US", { year: "numeric", timeZone: TZ }).format(p.date);
      if (!years.has(y)) years.set(y, []);
      years.get(y).push(p);
    }
    return [...years.entries()].map(([year, posts]) => ({ year, posts }));
  });

  eleventyConfig.addFilter("categoryUrl", categoryUrl);
  eleventyConfig.addFilter("tagUrl", tagUrl);
  eleventyConfig.addFilter("readableDate", (d) =>
    new Intl.DateTimeFormat("en-US", { dateStyle: "long", timeZone: TZ }).format(new Date(d)));
  eleventyConfig.addFilter("shortDate", (d) =>
    new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: TZ }).format(new Date(d)));
  eleventyConfig.addFilter("isoDate", (d) => new Date(d).toISOString());
  eleventyConfig.addFilter("rfcDate", (d) => new Date(d).toUTCString());
  eleventyConfig.addFilter("excerpt", (html, words = 55) => {
    const text = String(html || "")
      .replace(/<(script|style|figure|table)[\s\S]*?<\/\1>/gi, " ")
      .replace(/<[^>]+>/g, " ")
      .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n))
      .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
      .replace(/&(nbsp|amp|lt|gt|quot|apos|rsquo|lsquo|rdquo|ldquo|ndash|mdash|hellip);/g, (_, e) =>
        ({ nbsp: " ", amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", rsquo: "’", lsquo: "‘",
           rdquo: "”", ldquo: "“", ndash: "–", mdash: "—", hellip: "…" })[e])
      .replace(/\s+/g, " ").trim();
    const parts = text.split(" ");
    return parts.length > words ? parts.slice(0, words).join(" ") + " …" : text;
  });
  eleventyConfig.addFilter("firstImage", (html) => {
    const m = String(html || "").match(/<img[^>]+src="([^"]+)"/);
    return m ? m[1] : null;
  });
  eleventyConfig.addFilter("absoluteUrls", (html, base) =>
    String(html || "").replace(/(src|href)="\/(?!\/)/g, `$1="${base}/`));
  eleventyConfig.addFilter("commentsFor", (all, id) => (id && all[String(id)]) || []);
  eleventyConfig.addFilter("withTerms", (posts, terms) =>
    posts.filter((p) => [...(p.data.categories || []), ...(p.data.tags || [])].some((t) => terms.includes(t))));
  eleventyConfig.addFilter("limit", (arr, n) => (arr || []).slice(0, n));

  return {
    dir: { input: "src", output: "_site", includes: "_includes", data: "_data" },
    // Post bodies are plain HTML: never run them through a template language.
    htmlTemplateEngine: false,
    markdownTemplateEngine: "njk",
  };
}
