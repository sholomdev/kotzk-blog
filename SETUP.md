# kotzk.com: new site

This folder is the whole blog. It's a static site: plain HTML files built by
[Eleventy](https://www.11ty.dev/) and hosted for free on **GitHub Pages**.
There's no WordPress, no database, no ads and no monthly bill. The only cost is
the domain renewal at GoDaddy (paid through June 2028).

What was migrated from WordPress:
- All 219 posts (2011 to Nov 2026), at the **same URLs** as before, so old links and Google results keep working.
- The About and Contact pages, and the categories and tags (same `/category/...` and `/tag/...` URLs).
- 82 comments, shown read-only under their posts.
- About 530 images, PDFs and audio files, now stored with the site. Images were resized to at most
  1600px wide. Eight images that were already broken on the old site (expired Google Docs images) are still missing.

New features: a search page, an index of every post by year, and an RSS feed at `/feed.xml`.

---

## Part 1: Put the site online (one time, about 15 minutes)

You need a free GitHub account.

1. Save the site and upload it to a new GitHub repository. In this folder, run:

   ```powershell
   git add -A; git commit -m "Migrate kotzk.com from WordPress"
   ```

   ```powershell
   gh repo create kotzk-blog --public --source . --push
   ```

   GitHub Pages is free for public repositories. The blog is public anyway.

2. On github.com, open the repo and go to **Settings > Pages**:
   - **Source**: choose **GitHub Actions**.
   - Wait about 2 minutes for the first build (watch it under the **Actions** tab).
     The site is then live at `https://<your-username>.github.io/kotzk-blog/`. It looks
     unstyled there until the domain is connected, because the site expects to sit at the domain's root.
   - **Custom domain**: enter `kotzk.com` and click Save.

## Part 2: Point kotzk.com at the new site

What I found:

| | |
|---|---|
| **Registrar** (where the domain is owned and renewed) | **GoDaddy**, registered 2006, expires 2028-06-28 |
| **DNS** (where the domain is pointed) | **WordPress.com** (nameservers `ns1/ns2/ns3.wordpress.com`) |
| Email on @kotzk.com | None (no MX records), so the switch can't break any email |

So you'll log in to **GoDaddy** (whoever's account owns kotzk.com; possibly your dad's):

1. **My Products > kotzk.com > DNS > Nameservers > Change**, then choose
   **"I'll use GoDaddy's default nameservers"** (this replaces the WordPress.com ones).
2. Under **DNS > DNS Records**, delete any existing `A` record for `@` (GoDaddy's "Parked" one), then add:

   | Type  | Name | Value                     |
   |-------|------|---------------------------|
   | A     | @    | 185.199.108.153           |
   | A     | @    | 185.199.109.153           |
   | A     | @    | 185.199.110.153           |
   | A     | @    | 185.199.111.153           |
   | CNAME | www  | `<your-username>.github.io` |

3. Wait. It usually takes under an hour, sometimes up to a day. Check progress with:

   ```powershell
   nslookup kotzk.com 8.8.8.8
   ```

   When it shows the `185.199.x.153` addresses, go back to **GitHub > Settings > Pages**, and once the
   certificate is ready, tick **Enforce HTTPS**.

## Part 3: Shut down WordPress (only after kotzk.com shows the new site)

1. **Email followers.** WordPress.com shows about **70 followers** who get an email for each new post.
   In WordPress go to **Users > Subscribers** (or Jetpack > Subscribers) and **export the list**
   before you cancel. Then either email them yourself when there's a new post, or sign up for a free
   RSS-to-email service and give it `https://kotzk.com/feed.xml`; it emails new posts automatically.
2. In WordPress.com, remove `kotzk.com` from the site's **Domains** (it's a "connected" domain, not
   registered there), then cancel the paid plan. If you'd rather keep the old copy, leave the free site
   at `kotzkblog.wordpress.com` up and set it to private.

---

## Making a new post (every time)

Your dad emails you a Google Doc link. Then:

```powershell
cd "C:\Users\smorgenstern\Desktop\projects\Kotzk Blog"
```

```powershell
npm run new-post -- "https://docs.google.com/document/d/XXXXXXXX/edit"
```

It asks for:
- **Title**: suggests the first line of the doc. Press Enter to accept it; that line is then left out of
  the body so it doesn't appear twice. If you type a different title, the first line stays in the post as a heading.
- **Categories**: type numbers from the list, such as `2,15`, or a new category name.
- **Tags**: optional.
- **Publish now? (y/n)**: `y` uploads it, and kotzk.com updates about 2 minutes later.

Bold, italics, headings, lists, tables, links, Hebrew and images all carry over.

**If it says the doc isn't shared publicly**, either:
- ask your dad to set the doc's sharing to **"Anyone with the link" (Viewer)**, then run the command again, or
- open the doc and choose **File > Download > Microsoft Word (.docx)**, then run
  `npm run new-post -- "C:\Users\...\Downloads\the file.docx"`

**Word files / several at once:** drop `.docx` files into the `inbox` folder and run `npm run new-post`
with nothing after it. Each one becomes a post and the file moves to `inbox\done`.

**Preview before publishing:** run `npm start` and open http://localhost:8080. Then run
`npm run publish` when it looks right.

**Fix a typo or delete a post:** every post is a file in `src\posts\<year>\`, named by date and title.
Open it in any text editor (it's HTML), save, and run `npm run publish`. Delete the file to remove the post.

Optional flags for `new-post`: `--title "..."`, `--categories "Divrei Torah,Parsha"`,
`--tags "a,b"`, `--date 2026-12-25`, `--publish` (skip the question and publish).

## Files

| Path | What it is |
|---|---|
| `src/posts/` | One file per post |
| `src/pages/` | About, Contact |
| `src/images/` | All images and attachments |
| `src/_data/site.json` | Site title, tagline, menu |
| `src/_data/comments.json` | Old WordPress comments |
| `src/_includes/`, `src/assets/style.css` | Layout and design |
| `scripts/new-post.mjs` | Google Doc / Word to post |
| `migration/` | The one-time WordPress import (raw export kept as a backup) |
