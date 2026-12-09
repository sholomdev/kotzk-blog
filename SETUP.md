# kotzk.com: new site

This folder is the whole blog. It's a static site: plain HTML files built by
[Eleventy](https://www.11ty.dev/) and hosted for free on **GitHub Pages**.
There's no WordPress, no database, no ads and no monthly bill. The only cost is
the domain renewal at GoDaddy (paid through June 2028).

What was migrated from WordPress:
- All 219 posts (2011 to Nov 2026), at the **same URLs** as before, so old links and Google results keep working.
  Nine of them were repeat copies of other posts (re-published revisions); each was merged into its original,
  which now has the newest text, and the copy's URL redirects there. That leaves 210 posts.
- The About and Contact pages. Old `/category/...` and `/tag/...` links redirect to their new homes.
- 82 comments, shown read-only under their posts.
- About 530 images, PDFs and audio files, now stored with the site. Images were resized to at most
  1600px wide. Eight images that were already broken on the old site (expired Google Docs images) are still missing.

## How posts are organized

Posts are filed **automatically** each time the site is built, by `lib/taxonomy.js`, which reads every
post's title and text. New posts are filed too, with nothing extra to do.

- **Parsha**: picks up the parsha from the title (or the opening lines), in all the spellings Dad uses
  ("VaYetza", "Vayeitzei", "Va'era", "Chai Sarah"…). See `/parsha/`, which lists all 54 parshas by sefer.
- **10 categories**: Weekly Parsha, Kotzker Rebbe, Divrei Torah, Family History, Yahrzeits &
  Remembrance, Family Celebrations, Holidays, Jewish History, Synagogues & Travels, My Life.
- **About 100 topics** in groups: Kotzk & Chassidus, Holidays, Rabbis & Thinkers, History, Places,
  Shuls, Family, Subjects. See `/topics/`.

Ways to browse: the home page, `/parsha/`, `/topics/`, `/index/` (every post by year, with
`/2023/` and `/2023/08/` style pages), search with filters (category, parsha, topic, year), and on each post:
"More on Parshas …" and "You might also like".

**Adjusting it:**
- Add a person, place or subject: add a line to `TOPICS` in `lib/taxonomy.js`, e.g.
  `["Rabbi Hershel Schachter", "schachter"]`. Every matching post picks it up on the next build.
- Add a topic to one post by hand: put it in that post's `tags: [...]` line.
- Remove a wrong automatic topic from one post: add `removeTags: ["Israel"]` to its front matter.
- See how every post is filed: `node scripts/check-topics.mjs --list`

**Duplicates:** posts that were published more than once on WordPress have been merged (see
`migration/dedupe.py`). If Dad revises an old post, edit its file in `src/posts/` rather than posting it again.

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
   before you cancel, then follow **"Emailing followers"** below so they keep getting new posts.
2. In WordPress.com, remove `kotzk.com` from the site's **Domains** (it's a "connected" domain, not
   registered there), then cancel the paid plan. If you'd rather keep the old copy, leave the free site
   at `kotzkblog.wordpress.com` up and set it to private.

## Part 4: Emailing followers (one time, about 30 minutes)

Each time a **new** post is published, GitHub emails it to the subscriber list kept in
[Brevo](https://www.brevo.com) (free plan: up to 300 emails a day, plenty for ~70 followers). The
code is `scripts/email-new-posts.mjs`, run by the last step of `.github/workflows/deploy.yml`.

What gets sent:
- Only posts a push **adds**. Fixing or editing an old post never emails anyone.
- Only posts dated within the last 30 days, so re-adding an old post doesn't send it.
- To publish a post *without* emailing it, add `email: false` to its front matter (the lines between `---`).
- The full post, with images. Videos become a clickable thumbnail. Very long posts (like the Vayishlach
  transcript) are cut at a paragraph with a "Continue reading on kotzk.com" button, so Gmail doesn't clip them.
- Every email has an Unsubscribe link; Brevo handles unsubscribes.

Until the settings below exist, the step just prints "Email isn't set up yet" and does nothing.

**1. Brevo account and list**
1. Sign up at brevo.com (free plan).
2. **Contacts > Lists > Create a list**, e.g. "kotzk.com followers". Note its **ID** number.
3. **Contacts > Import contacts**: upload the subscriber CSV exported from WordPress, into that list.

**2. Sender address.** Brevo won't reliably deliver mail "from" a Gmail address, so send from kotzk.com:
1. **Senders, Domains & Dedicated IPs > Domains > Add a domain**: `kotzk.com`. Brevo shows a few DNS
   records (TXT/CNAME). Add each one at **GoDaddy > kotzk.com > DNS > Add New Record**, then click
   **Authenticate** in Brevo (can take up to an hour).
2. **Senders > Add a sender**, e.g. name "Exploring Kotzk", address `posts@kotzk.com`.
   kotzk.com has no mailbox, so set **EMAIL_REPLY_TO** (below) to a real address so replies reach someone.

**3. API key.** **SMTP & API > API Keys > Generate a new API key**. Copy it (it's shown once).

**4. Give the settings to GitHub.** On the repository go to **Settings > Secrets and variables > Actions**.
- **Secrets** tab > **New repository secret**: name `BREVO_API_KEY`, value the key.
- **Variables** tab > **New repository variable**, one each:

  | Name              | Value                                   |
  |-------------------|-----------------------------------------|
  | `BREVO_LIST_ID`   | the list ID number from step 1          |
  | `EMAIL_FROM`      | `posts@kotzk.com` (the verified sender) |
  | `EMAIL_FROM_NAME` | `Exploring Kotzk` (optional)            |
  | `EMAIL_REPLY_TO`  | an address that gets replies (optional) |

**5. Test it** from this folder before the next real post. Set the same values in PowerShell for this window
(paste the API key yourself), then send a test of an existing post to just yourself:

```powershell
$env:BREVO_API_KEY = "paste-key-here"; $env:BREVO_LIST_ID = "2"; $env:EMAIL_FROM = "posts@kotzk.com"
```

```powershell
node scripts/email-new-posts.mjs --test you@example.com src/posts/2026/2026-12-07-shabbos-parshas-vayishlach.html
```

To just look at the email without sending anything (no Brevo settings needed), give `--dry-run` and the
post, with no email address. It writes `email-preview.html` here, which you can open in a browser:

```powershell
node scripts/email-new-posts.mjs --dry-run src/posts/2026/2026-12-07-shabbos-parshas-vayishlach.html
```

**Careful:** with neither `--test` nor `--dry-run`, the command emails the post to the **whole list**.

**6. Signup link for new readers.** In Brevo, **Contacts > Forms > Create a subscription form**, pick the same
list, and finish it; then **Share** it to get its link. Put that link in `src/_data/site.json` as
`"subscribeUrl"`. The site then shows "Get new posts by email" in the footer and a sign-up line under each post.

**If a send fails**, the "email" step on the run's page under the repository's **Actions** tab turns red
and shows Brevo's error. The site itself is already live by then. To send that post after fixing the
problem, run the same command as in step 5 without `--test you@example.com`.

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
- It then shows what the post was **filed under automatically** (parsha, categories, topics).
- **Categories**: only if you want to add more. Type numbers from the list, such as `3,4`.
- **Extra topics**: optional, e.g. a person's name.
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
| `lib/taxonomy.js` | Categories, topics and parsha rules |
| `src/_data/redirects.json` | Old WordPress category/tag URLs and where they now go |
| `scripts/new-post.mjs` | Google Doc / Word to post (shows what it was filed under) |
| `scripts/check-topics.mjs` | Lists how every post is filed |
| `migration/` | The one-time WordPress import (raw export kept as a backup) |
