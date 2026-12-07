import fs from "node:fs";
import { classify, htmlToText } from "../../lib/taxonomy.js";

// Each post's text is read once; its topics are worked out from the title,
// text and front matter (see lib/taxonomy.js).
const texts = new Map();
const results = new Map();

function analyze(data) {
  const file = data.page?.inputPath;
  if (!file || !fs.existsSync(file)) return { categories: [], tags: [], parshas: [], minutes: 1 };
  if (!texts.has(file)) {
    const raw = fs.readFileSync(file, "utf8");
    const html = raw.slice(raw.indexOf("\n---", 4) + 4);
    texts.set(file, { text: htmlToText(html), video: /youtube\.com\/embed|youtu\.be/.test(html) });
  }
  const { text, video } = texts.get(file);
  const input = {
    title: data.title || "",
    categories: [...(data.categories || [])],
    tags: [...(data.tags || [])],
    removeTags: [...(data.removeTags || [])],
  };
  // Eleventy calls these functions more than once, the first time with empty data,
  // so results are keyed on the actual inputs rather than just the file.
  const key = JSON.stringify([file, input]);
  if (!results.has(key)) {
    const result = classify({ ...input, text });
    if (video) result.tags.push("Videos");
    result.minutes = Math.max(1, Math.round(text.split(/\s+/).filter(Boolean).length / 220));
    results.set(key, result);
  }
  return results.get(key);
}

export default {
  layout: "post.njk",
  eleventyComputed: {
    allCategories: (data) => analyze(data).categories,
    allTags: (data) => analyze(data).tags,
    parshas: (data) => analyze(data).parshas,
    readingMinutes: (data) => analyze(data).minutes,
  },
};
