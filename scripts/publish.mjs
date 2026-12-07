#!/usr/bin/env node
// Commit everything new in src/ and push it. GitHub then rebuilds and deploys
// kotzk.com automatically (see .github/workflows/deploy.yml); it takes ~2 minutes.
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const git = (...args) => execFileSync("git", args, { encoding: "utf8", stdio: ["ignore", "pipe", "inherit"] }).trim();

export function publish(message = "Update posts") {
  git("add", "src");
  if (!git("status", "--porcelain", "--", "src")) {
    console.log("Nothing new to publish.");
    return;
  }
  git("commit", "-m", message);
  if (!git("remote")) {
    console.log("Saved (committed), but no GitHub remote is set up yet, so nothing was uploaded. See SETUP.md.");
    return;
  }
  console.log("Uploading ...");
  execFileSync("git", ["push"], { stdio: "inherit" });
  console.log("Done. The site will update in about 2 minutes.");
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  publish(process.argv.slice(2).join(" ") || "Update posts");
}
