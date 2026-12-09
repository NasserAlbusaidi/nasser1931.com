# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

# nasser1931.com

Personal home for software, racing, reading, and experiments. Astro static build, deployed to Firebase Hosting.

## Design System

Read **DESIGN.md** before visual changes. The current direction is **"The Long Build"** (8 December 2026): the site as a race kit for the road to IRONMAN Oman (Dec 2027) via IRONMAN 70.3 Salalah (Oct 2027). Race-day look: black, white and one red (#E10600), Barlow Condensed italic display ("Race Display" in global.css), Barlow body, condensed labels. Night (black) is the default theme, Day is white; a saved `np-theme` still wins. Inspired by race-day graphics, never IRONMAN's trademarks (no M-Dot, logotype or brand assets). The September 2026 space orrery (three.js, planets, Mars moons, "In orbit now") was removed in this redesign. Preserve existing data syncs, URLs (and the redirects for retired ones), and Firebase architecture.

**Public training data rule (owner, 8 Dec 2026):** weekly totals only (hours, km, sessions per sport; strength as sessions + hours), the season plan's phases/gates/planned hours, countdowns, race results. Never heart rate, power, load, HRV, sleep, weight, nutrition, medication or other health numbers, and never a per-session log. `scripts/training.test.mjs` enforces the shape of `training.json`. Exception (owner, 9 Dec 2026): /journal posts may state the scale-weight number (just the number, never why it moved), and test results the owner chooses to share.

## Stack

- **Framework:** Astro 6 (blog template, heavily customized).
- **Hosting:** Firebase Hosting.
- **Registrar:** AWS (domain bought there).
- **DNS:** Route 53.
- **Cert:** auto-issued by Google Trust Services.

## Critical gotcha — Firebase project ID

The Firebase project ID is **`nasser-portfolio`**, not `nasser1931`. A 2026-04-26 GCP project quota cap blocked creating a fresh `nasser1931` project, so the old unused `nasser-portfolio` project was reused. The custom domain `nasser1931.com` is attached to the `nasser-portfolio` site. Default URLs:

- `https://nasser-portfolio.web.app/` (Firebase default)
- `https://nasser-portfolio.firebaseapp.com/` (Firebase default)
- `https://nasser1931.com/` (custom)

`.firebaserc` reflects this — never change it back to `nasser1931` unless the GCP quota is freed and a new project is created.

## Commands

```bash
npm run dev                                          # local dev server, http://localhost:4321
npm test                                             # node --test over scripts/*.test.mjs (training, races, sky privacy, reading, redirects, importers, the hidden room)
npm run sync-training                                # write weekly volume to src/data/training.json (needs INTERVALS_API_KEY + INTERVALS_ATHLETE_ID)
npm run refresh-next-race                            # write the next intervals.icu race to src/data/next-race.json (needs INTERVALS_API_KEY + INTERVALS_ATHLETE_ID env vars)
npm run refresh-reading                              # fetch reading list from Notion, write src/data/reading.json (needs NOTION_TOKEN env var)
npm run sync-hardcover                               # pull the shelf + progress from Hardcover (needs HARDCOVER_TOKEN; HARDCOVER_TAKEOVER=1 to replace another source)
npm run cache-covers                                 # mirror every referenced cover into public/covers + src/data/cover-cache.json (needs open network)
npm run sync-posts                                   # fetch Published posts from Notion, write src/content/stupidshit/*.md (needs NOTION_TOKEN; defaults to known Posts db)
npm run generate-og                                  # regenerate the section cards in public/social/ (deterministic; re-run when the OG look or a section changes)
npm run add-photo -- <image> --title "…" --location "…" --exif-from <raw frame> [--stack <n|unknown>] [--alt "…"]  # add a /sky photo (see Sky below)
gh workflow run refresh-next-race.yml                # easier: run the same refresh on CI; commits + pushes only on diff
gh workflow run sync-reading.yml                     # manually trigger the Notion → /reading sync (also runs every 6h)
gh workflow run sync-posts.yml                       # manually trigger the Notion → posts sync (also runs every 30min)
gh workflow run sync-hardcover.yml                   # Hardcover → /reading sync + cover cache (also runs every 6h); add -f takeover=true once to switch from StoryGraph
npm run build                                        # static output to dist/
firebase deploy --only hosting --project nasser-portfolio  # manual ship (CI does this on push to main)
```

Google Search Console: `https://nasser1931.com/` is a URL-prefix property (added 28 September 2026), verified by the `google-site-verification` meta tag in `BaseHead.astro`. Keep that tag, or the property loses verification. The sitemap submitted there is `sitemap-index.xml`.

A redeploy is the easiest way to invalidate Fastly's edge cache if the site appears stale on the custom domain.

The dev server can keep serving an `.astro` component's old `<style>` block after an edit (seen twice on 28 September 2026; the OneDrive file watcher is the likely cause). After a style edit, confirm the served CSS changed before judging the result; if it did not, restart `npm run dev`.

## Deployment workflow

Repo: https://github.com/NasserAlbusaidi/nasser1931.com

- **Push to `main`** → GitHub Actions runs `npm ci && npm run build` and deploys to Firebase Hosting live channel (`nasser1931.com`). Runs share `concurrency.group: firebase-live-deploy`, so a slow older deploy can never land after a newer one. The bots deploy live inline from their own workflows (their `GITHUB_TOKEN` pushes do not trigger this one), so they are not in that group.
- **Open a PR** → Action deploys to a Firebase preview channel and posts the URL as a PR comment. Channel auto-expires after 7 days.
- Workflow files live in `.github/workflows/firebase-hosting-{merge,pull-request}.yml`. Secret: `FIREBASE_SERVICE_ACCOUNT_NASSER_PORTFOLIO`.

For one-off manual deploys, the legacy command above still works — useful for cache-busting Fastly without a code change (`firebase deploy --only hosting --project nasser-portfolio`).

## Site structure

```
src/
├── consts.ts                  ← SITE_TITLE, SITE_DESCRIPTION
├── pages/
│   ├── index.astro            ← home page: bib hero + countdowns, split board, season map, weekly volume, Salalah target, results, aid stations, sky closing
│   ├── training/              ← /training: the season, recent weeks, totals, every week
│   ├── journal/               ← /journal: one post a week on the road to IRONMAN Oman (+ /journal/rss.xml)
│   ├── builds/                ← /builds (Projects)
│   ├── races/                 ← /races: Mars and its moons, the build-up ladder, the race log
│   ├── stupidshit/            ← /stupidshit index + dynamic [...slug] route
│   ├── sky/                   ← /sky night-sky photos
│   ├── reading/               ← /reading
│   ├── fogofwar.astro         ← /fogofwar: the torch-ship game in development (facts from its README, FWO-090 renders, PDC clips, Hellas night lights, its tools; the game repo is private, so no source link)
│   └── pluto.astro            ← /pluto, the hidden room (see Hidden room below)
├── content/
│   ├── journal/               ← weekly posts (schema: title, summary, date, label like "Week 0" / "Prep 1" / "Week 3 of 48", optional tags[]); drafted by the owner's weekly recap, shipped by PR
│   ├── stupidshit/            ← /stupidshit entries (zod schema: title, summary, date, optional tags[], optional notion_id)
│   └── sky/<slug>/            ← index.md + photo.jpg per sky photo (written by npm run add-photo)
├── layouts/
│   └── Entry.astro            ← layout for /stupidshit entries
├── components/
│   ├── Header.astro           ← bib wordmark; nav: Training / Races / Projects / Notes / Reading / Sky + theme toggle
│   ├── SkyClosing.astro       ← homepage closing line over the latest sky photo
│   ├── SeasonMap.astro        ← the season: planned vs done hours per week, phases, gates, races, you-are-here
│   ├── VolumeBars.astro       ← weekly swim / bike / run hours stacked, strength as dots
│   ├── RaceLadder.astro       ← /races build-up: races by distance raced, oldest first
│   ├── Footer.astro
│   ├── BaseHead.astro
│   ├── HeaderLink.astro
│   ├── ThemeToggle.astro      ← light/dark toggle (FOUC-safe boot in BaseHead)
│   └── FormattedDate.astro
```

## Training and the season

- `src/data/season.json` is hand-edited: season start/end, the two races (dates assumed until IRONMAN publishes them, with the Salalah split target), phases (they must tile the season with no gaps; tested), gates, and `plan` (planned swim + bike + run hours per week, copied from the plan published to intervals.icu on 7 Dec 2026; weeks.md in the Furnace project). Update it when the plan or a race date changes.
- `src/data/training.json` is written by `scripts/sync-training.mjs` (the training bot): intervals.icu activities since 2026-01-05, folded per Monday week into swim / bike / run / strength totals by `src/lib/training.mjs`. `.github/workflows/sync-training.yml` runs at :30 every 6 hours, commits and deploys only on a diff, author `training-bot`, in the `bot-pushes-main` group. Same `INTERVALS_*` secrets as the race bot. The PR preview workflow also runs it (best effort) so previews show current weeks.
- Everything date-dependent (countdowns, the current phase, the "You are here" marker) is computed at build time and again in the browser against Muscat's date.

## Hidden room

`/pluto` is an easter egg, added 2 October 2026 at the owner's request: Pluto, the ninth body, demoted in 2006, so it gets no section and no nav link. The page has `noindex, nofollow` (BaseHead's `noindex` prop) and the sitemap filter in `astro.config.mjs` leaves it out. Never add it to `robots.txt` (that advertises it) or the nav. `scripts/pluto.test.mjs` checks all of that.

- **Ways in** (`WAYS` in `src/lib/pluto.mjs`, the pure rules, tested): the Konami code or typing "pluto" on any page (ignored while typing in a field or holding ctrl/cmd/alt), `pluto()` in the devtools console (a styled hint is logged on every page), nine clicks on the sun in the homepage hero with no more than 2.5s between them (`data-sun` in `src/pages/index.astro`), and the faint drifting dot on the 404 page (any `a[data-pluto-way]`). The triggers load on every page from a small script in `BaseHead.astro` (`src/scripts/pluto/`, about 3.5 kB).
- **Entering:** `enterRoom` in `src/scripts/pluto/warp.ts` plays a 0.9s canvas jump to light speed (none under reduced motion) and records the way in `sessionStorage`, so the URL stays plain. The room reads it once to say how you came in, and keeps the ways found in `localStorage` (`np-pluto-found`) to tick them off. A direct visit counts as no way.
- **Content:** a drawn Pluto (SVG: the pale heart, the dark equatorial band, blue haze), Charon, and the Sun as a bright star; the ways-in checklist with hints for the ones not found; a "Tell me you got in" link that opens an Instagram DM to `nasserdinosaur_` (`ig.me/m/…`). The space panel keeps its dark palette in the light theme. Facts on the page are real (2006 reclassification; sunlight takes about five hours, 4.8 h at Pluto's 2026 distance). To add a way in, add it to `WAYS` and wire its trigger to `enterRoom(id)`.

## The toybox and /play

`public/play/<name>.html` holds the single-file toys from the owner's "stupid shit" project, served as-is (`/play/najm`). Each has a note in `src/content/stupidshit/` with `play`, `cover` (a 1200x750 JPG in `public/play/shots/`, JPG so firebase.json's year-long `.webp` cache never pins it), and optional `cover_alt` frontmatter; notes with `play` show in the toybox grid on `/stupidshit` (`Toybox.astro`) and get a Play button and the cover on their page (`Entry.astro`). The toys are copies; their originals live in the project's shared files, so re-copy after a toy changes. The Fog of War tools (Shipyard, Cockpit Lab, Ra'd) live in `/play` too but have no note; `/fogofwar` links them. Ghoul (the polyglot file that is also a bootable ISO and a shell script) is deliberately not hosted: a file like that on the domain risks a Safe Browsing flag.

## Retired sections

Removed on 27 September 2026 at the owner's request; see the redirects under firebase.json.

- **Life (`/field`) and the training pulse.** The ride snapshot, `HomePulse`, the old `training.json`, the `field` content collection, and the Life nav link are gone. Races moved to `/races`. (On 8 December 2026 the owner asked for training back in a new form: `/training` and the training bot, totals only. `/field` still redirects.)
- **The orrery (8 December 2026).** The three.js solar system, planet textures, `PlanetMark`/`PlanetHeading`/`MarsSystem`, the "In orbit now" feed, `RaceCard`, `WorldsCard`, and the three dependency were removed in the Long Build redesign.
- **The Silent Creep (`/paper`).** The study, its figures, the paper log, and the `sync-paper` workflow are gone. The study stays private in `NasserAlbusaidi/project-furnace`. Do not re-add a sync from that repo without the owner asking.

## Layout details

`src/pages/index.astro`: see DESIGN.md "Experience". Notes tagged `meta` (the welcome post) are never promoted. The page closes with `SkyClosing.astro` (latest sky photo, "Say hello"), or the plain closing note without a photo. Do not nest anchors.

OG fallback image:
- `BaseHead.astro` maps the homepage and section routes to distinct images in `public/social/`. `npm run generate-og` regenerates the four section typography cards (projects, races, reading, notes). The homepage has generated Earth artwork. `/sky` uses its latest photo, passed from the page with `getImage`. Article pages use their own image when supplied and otherwise omit inherited images.

## DNS records (Route 53, hosted zone `nasser1931.com.`)

| Type | Name (apex) | Value | Purpose |
|------|-------------|-------|---------|
| A    | (empty)     | `199.36.158.100` | Firebase Hosting edge |
| TXT  | (empty)     | `"hosting-site=nasser-portfolio"` | Firebase ownership verification |

Both records must be at the apex. In Route 53, **leave the Name field empty** to mean apex — typing `nasser1931.com` causes Route 53 to append the zone, producing `nasser1931.com.nasser1931.com`.

`www.nasser1931.com` works: Firebase 301-redirects it to the apex (checked 28 September 2026). Its Route 53 record is not listed in the table above.

## The race bot

`scripts/refresh-next-race.mjs` writes `src/data/next-race.json` from intervals.icu RACE_A/B/C calendar events (name, date, priority, distance only; never the event description, which can hold private notes).

- **Refresh:** `.github/workflows/refresh-next-race.yml` runs on cron `0 */6 * * *` plus `workflow_dispatch`, and commits + deploys **only if the file changed**. A failed lookup fails the run; it does not overwrite the file.
- **Secrets (GitHub Actions):** `INTERVALS_API_KEY`, `INTERVALS_ATHLETE_ID`. Local credential mirror lives in `~/Desktop/Personal/Portfolio/.env` under the `VITE_INTERVALS_*` names — the script reads either prefix.
- **Concurrency:** the bots share `concurrency.group: bot-pushes-main` and `git pull --rebase origin main` before push, so two never race to push to main.
- **Commit author:** `race-bot <bot@nasser1931.com>`. Older `pulse-bot` commits in history are from the retired training pulse.

## The reading list

**Source: Hardcover (live since 26 September 2026).** `scripts/sync-hardcover.mjs` reads the user's library from the Hardcover GraphQL API (`HARDCOVER_TOKEN` secret, from hardcover.app/account/api) and writes `src/data/reading.json` with `source: "hardcover"`, adding `progress` (percent), `pages`, and `cover_url` to each book. `.github/workflows/sync-hardcover.yml` runs every 6h. It will not replace a snapshot owned by another source unless run once with `-f takeover=true` (`HARDCOVER_TAKEOVER=1`), it no-ops without a token, and it refuses to write an empty library. The same workflow runs `scripts/cache-covers.mjs`, which mirrors covers into `public/covers/` (400px WebP) and records dimensions plus a dominant colour in `src/data/cover-cache.json`. The cloud dev container cannot reach the cover hosts or Hardcover; both scripts run in CI.

**Fallback: StoryGraph CSV import for `nasser1931`.** Running it switches the snapshot's owner to StoryGraph, and the Hardcover sync then stops until it runs once with takeover. `scripts/import-storygraph.mjs` accepts an official export and writes the existing reading snapshot schema plus source metadata. Run `npm run import-storygraph -- <export.csv> nasser1931`. CSV files stay outside Git; private tags, reviews, and signed download links must never be committed. Import preserves year/month-only dates, and the pages use `formatReadingDate` so a year is not displayed as an invented January date. `ReadingSource.astro` identifies the export source and import date. This is not unattended live sync.

`refresh-reading.mjs` checks snapshot ownership before credentials or network calls and skips a non-Notion source. Do not remove that guard or reintroduce a rebasing bot push that could replay stale Notion changes over an imported snapshot. To intentionally return to Notion, explicitly switch the snapshot source as part of that task.

### Legacy Notion source

The previous `/reading` source used `src/data/reading.json`, synced from a Notion database (Reading List, db id `cc065a07385442afacf12561c8d7d425`).

- **Source schema (Notion):** Title (title), Author (text), Status (select: Reading | Want to Read | Finished | Dropped), Rating (select: 1–5 stars), Format (select: Audiobook | Physical | Kindle | PDF), Genre (multi_select), Started (date), Finished (date).
- **Sync:** `.github/workflows/sync-reading.yml` runs cron `0 */6 * * *` plus `workflow_dispatch`. It calls the Notion query API with `NOTION_TOKEN`, transforms each page into a flat `Book` record, sorts Finished by `Finished` date desc, and writes the snapshot. Idempotent — only commits + deploys when the snapshot diff is non-empty.
- **Page render:** `src/pages/reading/index.astro` reads the JSON, splits into Currently / Finished / Want to Read sections, and groups Finished by year. Ratings render as `N/5`; do not invent reviews or ratings.
- **Setup (one-time):** create an internal integration at notion.so/my-integrations, share the Reading List page with the integration, set `NOTION_TOKEN` as a GitHub secret on this repo. The script reads `NOTION_READING_DB` env var to override the database id if it ever changes; default is the known id.

## Writing posts from Notion (no-code authoring)

Posts on `/stupidshit` can be authored entirely in Notion — no commits, no IDE. The pipeline mirrors Published rows of a Notion database into markdown files in the stupidshit content collection on every sync.

- **Notion database schema (required columns):**
  - `Title` — title
  - `Summary` — rich_text (used for the index card blurb + meta description)
  - `Date` — date (drives sort + the filename prefix `<date>-<slug>.md`)
  - `Status` — select: `Draft` | `Published` (only `Published` rows are written; flipping to Draft removes the file on next sync)
  - `Collection` — select, optional. `field` is retired: such rows publish to `stupidshit` with a warning in the sync log.
  - `Slug` — rich_text, optional (auto-derived from Title if blank)
  - `Tags` — multi_select, optional
- **Body:** any Notion block content — paragraphs, headings (H1–H3), bulleted/numbered/toggle lists, to-dos, quotes, callouts (rendered as blockquotes with leading emoji), code blocks (language preserved), dividers, images, embeds, bookmarks. Rich-text annotations (bold, italic, strikethrough, inline code, links) are preserved.
- **Images:** Notion-hosted images expire on a ~1h signed URL, so the sync downloads each image to `public/posts/<slug>/<sha1>.<ext>` and rewrites the markdown to point at the stable local path. Captions become the alt text.
- **Posts database:** `https://www.notion.so/8274ed5c50304f20a598bf7bb30d7d3f` (Posts, db id `8274ed5c50304f20a598bf7bb30d7d3f`), sibling of Reading List under "🎯 Personal" — so the same internal integration that backs the reading-list sync already has access. The id is hardcoded as the default in `scripts/sync-posts.mjs`; `NOTION_POSTS_DB` env override only needed if it ever moves.
- **Sync workflow:** `.github/workflows/sync-posts.yml` runs cron `*/30 * * * *` plus `workflow_dispatch` plus `repository_dispatch[post-update]` (left wired for a future webhook). It calls `scripts/sync-posts.mjs` with `NOTION_TOKEN`, then commits + builds + deploys only when the diff is non-empty.
- **Reconciliation:** each generated file carries `notion_id: "<page uuid>"` in its frontmatter. On each sync the script scans the content dir for that field, builds a `notion_id → file` map, and:
  - rewrites the file in place when content changes
  - moves it (delete old, write new) when slug/date changes
  - deletes the file when the page is unpublished or removed in Notion
  Hand-authored markdown files without a `notion_id` are left alone — the two authoring modes coexist safely.
- **Concurrency:** shares the `bot-pushes-main` concurrency group with the other sync workflows; commit author is `posts-bot <bot@nasser1931.com>`.
- **Setup:** done once on 2026-05-15 — db created, integration access inherited from "🎯 Personal" parent, default db id baked into the script, `NOTION_TOKEN` already a GH secret. Day-to-day: open the Posts db in Notion, write a row, set Status=Published, then either wait ≤30min for cron or run `gh workflow run sync-posts.yml` to ship now.

## Sky

`/sky` shows night-sky photos from the `sky` content collection, newest first. Each entry is `src/content/sky/<date>-<place>/index.md` beside `photo.jpg`.

- **Adding a photo:** `npm run add-photo -- <finished image> --title "…" --location "…" --exif-from <one source RAW/JPG> [--stack <n|unknown>] [--alt "…"]`. Stacked TIFFs carry no capture data, so `--exif-from` reads date, camera, lens, and exposure from one source frame. The date is the camera-local day. The script copies camera and lens names as the EXIF writes them (`SONY ILCE-7M4`); tidy them in `index.md` by hand (`Sony α7 IV`).
- **Privacy:** the repository is public. The script re-encodes the image (3000px, JPEG) with no EXIF, XMP, or IPTC, and refuses to write if any metadata survives, so GPS and serial numbers never reach Git. `scripts/add-photo.test.mjs` covers this. Originals stay on `D:\Camera`; never commit RAW or TIFF files.
- **Honest captions:** exposure values describe one frame. `stack` is a recorded frame count, or `"unknown"` for a stack whose count was not kept; leave it out for a single exposure. Never invent a stack count, a location, or a place more precise than the owner gave. Alt text describes only what is visible.
- **Timelapse:** optional `timelapse.mp4` beside `index.md`, declared in frontmatter as `timelapse: { poster: ./poster.jpg, frames: <n> }`. The page resolves the file with `import.meta.glob`, so Vite hashes it into `/_astro/` (cached as immutable, like the other hashed assets), and the build fails if the frontmatter declares a timelapse with no file. The video shows under the photo with native controls, `preload="none"`, and no autoplay. The homepage stays a still photo. Build it from the processed frames, then strip metadata: `ffmpeg -framerate 24 -i final2_%03d.tif -vf scale=1920:-2:flags=lanczos -c:v libx264 -preset slow -crf 26 -pix_fmt yuv420p -an out.mp4`, then `ffmpeg -i out.mp4 -c copy -map_metadata -1 -movflags +faststart timelapse.mp4`. Export the poster from frame 1 with `exportPhoto` (1920px) so playback starts without a jump. The page serves the poster as one 1280px WebP (about 120 kB): it loads with the page, and at 1920px it held back the photo on phones (Lighthouse mobile 89 → 97). The first photo carries `fetchpriority="high"`. `scripts/video-metadata.test.mjs` fails if any committed MP4 carries a location (`©xyz`, `loci`) or XMP. The caption states only the frame count; 24 fps is a render choice, not a capture fact.
- **Images:** pages serve WebP only. AVIF doubled the size of star fields with no visible gain (checked 28 September 2026).
- **Order:** `newestFirst` in `src/lib/sky.mjs` sorts both pages: newest night first, then slug order within a night. The night's main image keeps the plain `<date>-<place>` slug, so it stays first and stays on the homepage; single frames from the same night add the camera time (`--slug 2026-06-13-jabal-al-sarah-0030`).
- **Current photos:** three from 13 June 2026 on Jabal Al Sarah. Two are single-frame Lightroom edits, `10960613/DSC07921-Enhanced-NR-Edit.tif` (00:30) and `DSC08216-Edit.tif` (01:59), chosen by the owner on 30 September 2026. The main one: Milky Way over Jabal Al Sarah, 13 June 2026, from `D:\Camera\2026\June\output\final2.tif`, capture data from `10960613/DSC07921.ARW`. The stack count was not recorded. The owner also made a timelapse (posted on Instagram, 15 June); that file was not found on this PC, so the site's timelapse was rebuilt on 28 September 2026 from the 318 processed frames `output\final2_001.tif`–`final2_318.tif` (1920px, CRF 26, 24 fps, 13.25 s, 6.2 MB). The owner preferred it to the original.

## Races

The homepage results and `/races` read two files. `src/data/races.json` is a curated record of past races with results taken from recorded intervals.icu activities (date, name, kind, distance, status finished/dnf/dns, total, splits). A swim/bike/run split may carry `km`, the course distance (or the distance actually covered, noted), which `src/lib/races.ts` turns into pace; watch GPS swim distances read short, so don't use them. The same module computes transition time, the stats strip, and PB tags (shown only once a race kind has two finishes). `RaceSplitBar.astro` draws the leg bar on both the card and `/races`. `/races` opens with the intro and `RaceLadder.astro` ("The build-up": every race oldest first, bar length = km raced, split by leg, with the gap since the race before). It comes from `src/lib/race-story.ts`, tested by `scripts/race-story.test.mjs`; km raced is the sum of the legs' recorded `km`, so a race with no leg km is left out rather than drawn at a guessed distance. Edit races.json by hand after a race; never invent times or placings. `src/data/next-race.json` is written by the race bot (see below). The countdown is recomputed in the browser so it doesn't go stale between deploys. `/coach` and its engine, snapshots, and workflow were removed on 23 September 2026 (Project Furnace replaced them); `firebase.json` 301-redirects `/coach` to `/races`.

## firebase.json

`dist` is the public dir. Caching headers:
- `*.html` → `max-age=0, must-revalidate` (always fresh)
- `*.{js,css,webp,avif,woff2}` → `max-age=31536000, immutable` (Astro's hashed assets)

`cleanUrls: true` means `/races` works (no `.html` suffix needed). `trailingSlash: false` 301s `/races/` to `/races`, so `astro.config.mjs` sets `trailingSlash: 'never'` and the RSS feed passes `trailingSlash: false`; canonical, sitemap, and feed URLs then point at the served page, not a redirect. `scripts/redirects.test.mjs` checks both settings.

Redirects (all 301, one hop, checked by `scripts/redirects.test.mjs`): `/field`, `/field/**`, `/coach`, `/coach/**` → `/races`; `/paper`, `/paper/**` → `/builds`. Add a row to that test when you retire a route.

