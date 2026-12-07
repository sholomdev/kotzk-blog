#!/usr/bin/env node
// Turn a Google Doc link or a Word (.docx) file into a blog post.
//
//   npm run new-post -- "https://docs.google.com/document/d/.../edit"
//   npm run new-post -- "C:\Users\me\Downloads\Parshas Noach.docx"
//   npm run new-post                      (every .docx waiting in the inbox/ folder)
//
// Options: --title "..."  --categories "Divrei Torah,Parsha"  --tags "a,b"
//          --date 2026-12-07  --publish (commit and push without asking)
import fs from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";
import { fileURLToPath } from "node:url";
import readline from "node:readline/promises";
import { stdin as input, stdout as output } from "node:process";
import mammoth from "mammoth";
import { publish } from "./publish.mjs";
import { CATEGORIES, classify, htmlToText } from "../lib/taxonomy.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const INBOX = path.join(ROOT, "inbox");
const TZ = "America/Chicago";

const { values: opts, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    title: { type: "string" },
    categories: { type: "string" },
    tags: { type: "string" },
    date: { type: "string" },
    publish: { type: "boolean", default: false },
  },
});

const rl = readline.createInterface({ input, terminal: false });
const lines = rl[Symbol.asyncIterator]();
const ask = async (q, def = "") => {
  output.write(def ? `${q} [${def}]: ` : `${q}: `);
  const { value, done } = await lines.next();
  if (done) output.write("\n");
  return (done ? "" : value).trim() || def; // input ended: use the default
};

const slugify = (s) =>
  s.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "")
    .replace(/['’]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80) || "post";

const decode = (s) => s.replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").replace(/&lt;/g, "<")
  .replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/\s+/g, " ").trim();

// Parts of the date as they are in Chicago, e.g. { y: "2026", m: "12", d: "07" }.
function localParts(date) {
  const f = new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" });
  const [y, m, d] = f.format(date).split("-");
  return { y, m, d };
}

async function loadDocx(source) {
  const gdoc = source.match(/docs\.google\.com\/document\/(?:u\/\d+\/)?d\/([\w-]+)/);
  if (gdoc) {
    const url = `https://docs.google.com/document/d/${gdoc[1]}/export?format=docx`;
    console.log("Downloading the Google Doc ...");
    const res = await fetch(url, { redirect: "follow" });
    const type = res.headers.get("content-type") || "";
    if (!res.ok || !type.includes("officedocument")) {
      throw new Error(
        "Couldn't download that Google Doc: it isn't shared publicly.\n" +
        "Either: open the doc, click Share, and set General access to \"Anyone with the link\" (Viewer),\n" +
        "or: in the doc choose File > Download > Microsoft Word (.docx) and run\n" +
        "    npm run new-post -- \"path\\to\\the-file.docx\"   (or drop it into the inbox folder).");
    }
    return { buffer: Buffer.from(await res.arrayBuffer()), name: null };
  }
  const file = path.resolve(source);
  if (!fs.existsSync(file)) throw new Error(`File not found: ${file}`);
  if (!/\.docx$/i.test(file)) throw new Error("Only Word .docx files are supported (in Word: File > Save As > .docx).");
  return { buffer: fs.readFileSync(file), name: path.basename(file, path.extname(file)) };
}

async function convert(buffer, imageDir, imagePrefix) {
  let n = 0;
  const result = await mammoth.convertToHtml({ buffer }, {
    styleMap: ["p[style-name='Title'] => h1:fresh", "p[style-name='Subtitle'] => h2:fresh"],
    convertImage: mammoth.images.imgElement(async (image) => {
      n += 1;
      const ext = (image.contentType.split("/")[1] || "png").replace("jpeg", "jpg").replace("svg+xml", "svg");
      const file = `${imagePrefix}-${n}.${ext}`;
      fs.mkdirSync(imageDir.fs, { recursive: true });
      fs.writeFileSync(path.join(imageDir.fs, file), await image.readAsBuffer());
      return { src: `${imageDir.url}/${file}` };
    }),
  });
  for (const m of result.messages.filter((m) => m.type === "error")) console.warn("  warning:", m.message);
  return result.value;
}

function tidy(html) {
  return html
    .replace(/<p>(\s|&nbsp;|<br\s*\/?>)*<\/p>/g, "")              // empty paragraphs
    .replace(/<img /g, '<img loading="lazy" ')
    .replace(/<\/(p|h[1-6]|ul|ol|table|blockquote)>/g, "</$1>\n\n")
    .trim() + "\n";
}

function frontMatter(fields) {
  return ["---", ...Object.entries(fields).filter(([, v]) => v != null && !(Array.isArray(v) && !v.length))
    .map(([k, v]) => `${k}: ${JSON.stringify(v)}`), "---", ""].join("\n");
}

async function makePost(source) {
  const { buffer, name } = await loadDocx(source);
  const date = opts.date ? new Date(`${opts.date}T12:00:00`) : new Date();
  const { y, m, d } = localParts(date);

  // Convert once with a temporary image prefix so we can read the title first.
  const tmpPrefix = `tmp-${Date.now()}`;
  const imgDir = { fs: path.join(ROOT, "src", "images", y, m), url: `/images/${y}/${m}` };
  let html = await convert(buffer, imgDir, tmpPrefix);

  const first = html.match(/^<(h[1-6]|p)>([\s\S]*?)<\/\1>/);
  const firstText = first ? decode(first[2]) : "";
  const suggested = (firstText && firstText.length <= 120 ? firstText : name) || "Untitled";
  console.log(`\nFirst line of the document: "${firstText.slice(0, 100)}"`);
  const title = opts.title || await ask("Post title", suggested);
  if (first && decode(first[2]) === title) html = html.slice(first[0].length); // don't repeat the title

  // Show what the site will file this post under automatically (see lib/taxonomy.js).
  const auto = classify({ title, text: htmlToText(html) });
  console.log(`\nFiled automatically under:`);
  console.log(`  Parsha:     ${auto.parshas.join(", ") || "(none found)"}`);
  console.log(`  Categories: ${auto.categories.join(", ")}`);
  console.log(`  Topics:     ${auto.tags.filter((t) => !auto.parshas.includes(t)).join(", ") || "(none)"}`);

  const cats = CATEGORIES.map((c) => c.name);
  let categories;
  if (opts.categories != null) {
    categories = opts.categories.split(",").map((s) => s.trim()).filter(Boolean);
  } else {
    console.log("\nAdd categories? (the automatic ones above are kept)");
    cats.forEach((c, i) => console.log(`  ${String(i + 1).padStart(2)}. ${c}`));
    const pick = await ask("Category numbers, comma separated (Enter to skip)");
    categories = pick.split(",").map((s) => s.trim()).filter(Boolean)
      .map((s) => (/^\d+$/.test(s) && cats[+s - 1]) || s);
  }
  const tags = (opts.tags ?? (opts.title ? "" : await ask("Extra topics, e.g. a person's name, comma separated (Enter to skip)")))
    .split(",").map((s) => s.trim()).filter(Boolean);

  const slug = slugify(title);
  // Rename the images to match the post.
  html = html.replaceAll(`${imgDir.url}/${tmpPrefix}-`, `${imgDir.url}/${slug}-`);
  if (fs.existsSync(imgDir.fs)) {
    for (const f of fs.readdirSync(imgDir.fs).filter((f) => f.startsWith(tmpPrefix))) {
      fs.renameSync(path.join(imgDir.fs, f), path.join(imgDir.fs, f.replace(tmpPrefix, slug)));
    }
  }

  const file = path.join(ROOT, "src", "posts", y, `${y}-${m}-${d}-${slug}.html`);
  if (fs.existsSync(file)) throw new Error(`A post already exists at ${file}`);
  const permalink = `/${y}/${m}/${d}/${slug}/`;
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, frontMatter({ title, date: date.toISOString(), permalink, categories, tags }) + tidy(html), "utf8");

  console.log(`\nCreated ${path.relative(ROOT, file)}`);
  console.log(`It will appear at https://kotzk.com${permalink}`);
  return { file, title };
}

async function main() {
  let sources = positionals;
  if (!sources.length) {
    fs.mkdirSync(INBOX, { recursive: true });
    sources = fs.readdirSync(INBOX).filter((f) => /\.docx$/i.test(f) && !f.startsWith("~$")).map((f) => path.join(INBOX, f));
    if (!sources.length) {
      console.log("Nothing to do. Give a Google Doc link or a .docx file, or put .docx files in the inbox folder:");
      console.log('  npm run new-post -- "https://docs.google.com/document/d/.../edit"');
      return;
    }
  }

  const made = [];
  for (const source of sources) {
    console.log(`\n=== ${source}`);
    try {
      made.push(await makePost(source));
      if (source.startsWith(INBOX)) {
        fs.mkdirSync(path.join(INBOX, "done"), { recursive: true });
        fs.renameSync(source, path.join(INBOX, "done", path.basename(source)));
      }
    } catch (e) {
      console.error(`\n${e.message}`);
      process.exitCode = 1;
    }
  }
  if (!made.length) return;

  console.log("\nTo preview first, run:  npm start   then open http://localhost:8080");
  const go = opts.publish || /^y/i.test(await ask("\nPublish to kotzk.com now? (y/n)", "n"));
  if (go) publish(`New post: ${made.map((m) => m.title).join(", ")}`);
  else console.log("Not published. When ready, run:  npm run publish");
}

main().finally(() => rl.close());
