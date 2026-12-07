#!/usr/bin/env node
// Shows how every post is categorized and tagged by lib/taxonomy.js.
//   node scripts/check-topics.mjs            summary counts
//   node scripts/check-topics.mjs --list     one line per post
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { classify, htmlToText } from "../lib/taxonomy.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const dir = path.join(root, "src", "posts");
const files = fs.readdirSync(dir, { recursive: true }).filter((f) => f.endsWith(".html")).sort();
const catCount = {}, tagCount = {};
const lines = [];
for (const f of files) {
  const raw = fs.readFileSync(path.join(dir, f), "utf8");
  const [, fm, ...rest] = raw.split("---");
  const d = Object.fromEntries([...fm.matchAll(/^(\w+): (.*)$/gm)].map((m) => [m[1], JSON.parse(m[2])]));
  const r = classify({ title: d.title || "", text: htmlToText(rest.join("---")), categories: d.categories || [], tags: d.tags || [], removeTags: d.removeTags || [] });
  r.categories.forEach((c) => (catCount[c] = (catCount[c] || 0) + 1));
  r.tags.forEach((c) => (tagCount[c] = (tagCount[c] || 0) + 1));
  lines.push(`${(d.title || "").slice(0, 55).padEnd(55)} | ${r.parshas.join(",").padEnd(22)} | ${r.categories.join(", ")} | ${r.tags.filter((t) => !r.parshas.includes(t)).join(", ")}`);
}
if (process.argv.includes("--list")) console.log(lines.join("\n"));
console.log("\nCategories:", catCount);
console.log("\nTags:", Object.entries(tagCount).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v}`).join(" · "));
