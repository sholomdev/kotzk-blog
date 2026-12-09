#!/usr/bin/env node
// Email newly added posts to the subscriber list in Brevo.
//
// Runs automatically on GitHub after each deploy (see .github/workflows/deploy.yml):
//   node scripts/email-new-posts.mjs --since <commit before the push>
// It emails only post files that the push ADDED (edits to old posts never send), and only
// posts dated within the last 30 days. To stop one post from being emailed, put
// `email: false` in its front matter.
//
// By hand:
//   node scripts/email-new-posts.mjs --dry-run src/posts/2026/....html   (writes a preview, sends nothing)
//   node scripts/email-new-posts.mjs --test you@example.com src/posts/...  (sends a test to one address)
//   node scripts/email-new-posts.mjs src/posts/2026/....html              (sends to the whole list)
//
// Settings (environment variables; on GitHub they are repository secrets/variables):
//   BREVO_API_KEY   the Brevo API key (secret)
//   BREVO_LIST_ID   the number of the Brevo contact list to send to
//   EMAIL_FROM      sender address, verified in Brevo
//   EMAIL_FROM_NAME sender name (default: the site title)
//   EMAIL_REPLY_TO  where replies go (optional; kotzk.com has no mailbox)
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { parseArgs } from "node:util";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const site = JSON.parse(fs.readFileSync(path.join(ROOT, "src/_data/site.json"), "utf8"));
const MAX_AGE_DAYS = 30;
// Gmail cuts off messages over ~102 KB ("[Message clipped]"); keep well under that.
const MAX_BODY_BYTES = 70_000;

const { values: opts, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    since: { type: "string" },
    "dry-run": { type: "boolean", default: false },
    test: { type: "string" },
  },
});

const git = (...args) => execFileSync("git", args, { cwd: ROOT, encoding: "utf8" }).trim();

function newPostFiles(since) {
  if (!since || /^0+$/.test(since)) {
    console.log("No previous commit to compare with (first push?); not emailing anything.");
    return [];
  }
  try { git("cat-file", "-e", `${since}^{commit}`); } catch {
    console.log(`Commit ${since} isn't available (force push?); not emailing anything.`);
    return [];
  }
  return git("diff", "--name-only", "--diff-filter=A", since, "HEAD", "--", "src/posts")
    .split("\n").filter((f) => f.endsWith(".html"));
}

function readPost(file) {
  const raw = fs.readFileSync(path.resolve(ROOT, file), "utf8");
  const m = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/);
  if (!m) throw new Error(`${file}: no front matter`);
  const data = {};
  for (const line of m[1].split(/\r?\n/)) {
    const kv = line.match(/^(\w+):\s*(.*)$/);
    if (!kv) continue;
    try { data[kv[1]] = JSON.parse(kv[2]); } catch { data[kv[1]] = kv[2].trim(); }
  }
  return { file, data, body: m[2] };
}

const escapeHtml = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

function emailBody(html, url) {
  let body = html
    // Email programs don't play embedded videos: show the YouTube thumbnail, linked to the video.
    .replace(/<iframe[^>]*src="https:\/\/www\.youtube(?:-nocookie)?\.com\/embed\/([\w-]+)[^"]*"[^>]*>\s*<\/iframe>/gi,
      (_, id) => `<p><a href="https://www.youtube.com/watch?v=${id}"><img src="https://img.youtube.com/vi/${id}/hqdefault.jpg" alt="Watch the video" width="480" style="max-width:100%;height:auto"></a></p>`)
    .replace(/<iframe[\s\S]*?<\/iframe>/gi, `<p><a href="${url}">(See the post on the site for the embedded media.)</a></p>`)
    .replace(/<(audio|video|script|style)[\s\S]*?<\/\1>/gi, "")
    // Site-relative links and images need the full address in an email.
    .replace(/(src|href)="\/(?!\/)/g, `$1="${site.url}/`)
    .replace(/ loading="lazy"/g, "")
    .replace(/<img /g, '<img style="max-width:100%;height:auto" ');

  let truncated = false;
  if (Buffer.byteLength(body) > MAX_BODY_BYTES) {
    // Cut at the end of a paragraph or heading, then link to the rest.
    const blocks = body.split(/(?<=<\/(?:p|h[1-6]|figure|ul|ol|table|blockquote)>)/i);
    let out = "";
    for (const b of blocks) {
      if (Buffer.byteLength(out + b) > MAX_BODY_BYTES) break;
      out += b;
    }
    body = out;
    truncated = true;
  }
  return { body, truncated };
}

function buildEmail(post) {
  const url = site.url + post.data.permalink;
  const { body, truncated } = emailBody(post.body, url);
  const font = "Georgia,'Times New Roman',serif";
  const html = `<!DOCTYPE html>
<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#fbf8f2">
<div style="max-width:640px;margin:0 auto;padding:24px 20px;font-family:${font};font-size:17px;line-height:1.6;color:#24201b">
  <p style="margin:0 0 4px;font-size:13px;letter-spacing:.08em;text-transform:uppercase;color:#a7792b">
    <a href="${site.url}/" style="color:#a7792b;text-decoration:none">${escapeHtml(site.title)}</a>
  </p>
  <h1 style="margin:0 0 20px;font-size:28px;line-height:1.25;font-weight:700">
    <a href="${url}" style="color:#24201b;text-decoration:none">${escapeHtml(post.data.title)}</a>
  </h1>
  ${body}
  <p style="margin:28px 0"><a href="${url}" style="display:inline-block;padding:10px 18px;background:#8a2f1d;color:#ffffff;text-decoration:none;border-radius:4px">${truncated ? "Continue reading on kotzk.com" : "Read it on kotzk.com"}</a></p>
  <hr style="border:0;border-top:1px solid #e6dfd2;margin:28px 0 16px">
  <p style="font-size:13px;color:#6f675c">
    You're getting this because you follow ${escapeHtml(site.title)}.
    <a href="{{ unsubscribe }}" style="color:#6f675c">Unsubscribe</a>
  </p>
</div>
</body></html>`;
  return { subject: post.data.title, html, url };
}

async function brevo(endpoint, body) {
  const res = await fetch(`https://api.brevo.com/v3${endpoint}`, {
    method: "POST",
    headers: { "api-key": process.env.BREVO_API_KEY, "content-type": "application/json", accept: "application/json" },
    body: JSON.stringify(body),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`Brevo ${endpoint} failed (${res.status}): ${text}`);
  return text ? JSON.parse(text) : {};
}

async function send(email, post) {
  const sender = { name: process.env.EMAIL_FROM_NAME || site.title, email: process.env.EMAIL_FROM };
  const listId = Number(process.env.BREVO_LIST_ID);
  const { id } = await brevo("/emailCampaigns", {
    name: `New post: ${post.data.title} (${post.data.permalink})`,
    subject: email.subject,
    sender,
    htmlContent: email.html,
    recipients: { listIds: [listId] },
    ...(process.env.EMAIL_REPLY_TO ? { replyTo: process.env.EMAIL_REPLY_TO } : {}),
  });
  if (opts.test) {
    await brevo(`/emailCampaigns/${id}/sendTest`, { emailTo: [opts.test] });
    console.log(`Sent a test of "${post.data.title}" to ${opts.test} (Brevo campaign ${id}, not sent to the list).`);
  } else {
    await brevo(`/emailCampaigns/${id}/sendNow`, {});
    console.log(`Emailed "${post.data.title}" to list ${listId} (Brevo campaign ${id}).`);
  }
}

// ------------------------------------------------------------------ main
const files = opts.since ? newPostFiles(opts.since) : positionals;
if (!files.length) {
  if (!opts.since) console.log("Usage: node scripts/email-new-posts.mjs [--dry-run | --test you@example.com] src/posts/YYYY/file.html");
  else console.log("No new posts in this push; nothing to email.");
  process.exit(0);
}
for (const f of files) {
  if (f.includes("@")) {
    console.error(`"${f}" looks like an email address. Only --test takes an address: --test ${f} src/posts/...\n` +
      "(--dry-run takes no address; it just writes email-preview.html.)");
    process.exit(1);
  }
  if (!fs.existsSync(path.resolve(ROOT, f))) {
    console.error(`No such post file: ${f}\nGive the path to a post, e.g. src/posts/2026/2026-12-07-shabbos-parshas-vayishlach.html`);
    process.exit(1);
  }
}

const live = !opts["dry-run"];
if (live) {
  const missing = ["BREVO_API_KEY", "BREVO_LIST_ID", "EMAIL_FROM"].filter((k) => !process.env[k]);
  if (missing.length) {
    console.log(`Email isn't set up yet (missing ${missing.join(", ")}); not emailing. See SETUP.md, "Emailing followers".`);
    process.exit(0);
  }
}

let failed = false;
for (const file of files) {
  const post = readPost(file);
  const ageDays = (Date.now() - new Date(post.data.date)) / 86_400_000;
  if (post.data.email === false || post.data.email === "false") {
    console.log(`Skipping ${file}: it has "email: false".`);
    continue;
  }
  if (opts.since && ageDays > MAX_AGE_DAYS) {
    console.log(`Skipping ${file}: dated ${post.data.date}, more than ${MAX_AGE_DAYS} days ago.`);
    continue;
  }
  const email = buildEmail(post);
  if (!live) {
    const out = path.join(ROOT, "email-preview.html");
    fs.writeFileSync(out, email.html);
    console.log(`Subject: ${email.subject}\nSize: ${Math.round(Buffer.byteLength(email.html) / 1024)} KB\nPreview written to ${out}`);
    continue;
  }
  try { await send(email, post); } catch (e) { console.error(e.message); failed = true; }
}
process.exit(failed ? 1 : 0);
