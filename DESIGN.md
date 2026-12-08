# The Long Build — nasser1931.com

**Current direction:** "The Long Build", requested 8 December 2026 ("fully reimagine it, something completely different, a companion to my endurance training"). It replaces the September 2026 space observatory and its three.js orrery. The site is a race kit for the road to IRONMAN Oman (the A race, assumed 4 December 2027) by way of IRONMAN 70.3 Salalah (assumed 23 October 2027, target sub 6:00).

## Experience

The homepage reads top to bottom like race-day kit:

1. **Bib hero.** "Bib 1931 · Muscat, Oman", the name in huge condensed caps, one line ("Software engineer by day. On the road to my first full IRONMAN before sunrise."), and the current season phase. On the right, a sun over a course elevation line. Under it, the two race countdowns (days, recomputed in the browser against Muscat's date).
2. **Split board.** A black strip of four numbers: hours this week (with the plan's hours when the week is in the plan), swim + bike + run hours in the last 12 weeks, km ridden in 12 weeks, and the streak of complete weeks with a swim, ride or run.
3. **The road to Oman** (`SeasonMap.astro`): one column per week from 7 Dec 2026 to 4 Dec 2027, planned hours from the published plan with the hours done over it, the phases under it, gates as dashed flags, races as orange flags, and a "You are here" marker moved to today in the browser. Phones scroll it sideways (820px minimum) rather than squeeze it.
4. **The work** (`VolumeBars.astro`): the last 12 weeks of swim / bike / run hours stacked, strength sessions as dots.
5. **The target:** Salalah's sub-6 split budget against the last half-distance race in `races.json`.
6. **Finish lines:** the five newest races with split bars and totals.
7. **Aid stations:** Projects (Rihla, Einstein, Fog of War), the newest notes, and the current book. The latest sky photo closes the page.

`/training` holds the full season (with the phase and gate list), the last 26 weeks, totals since the first synced week, and a table of every week.

## What training data is public

Owner's decision, 8 December 2026: **weekly totals only** (hours, km and session count per sport, strength as sessions and hours), the season plan's phases, gates and planned weekly hours, race countdowns, and race results. **Never** heart rate, power, pace zones, training load, HRV, sleep, weight, nutrition, medication or any health number, and never a per-session log (it would publish his daily routine). `toPublicWeek` in `src/lib/training.mjs` is the only shape written to `training.json`, and `scripts/training.test.mjs` fails on any extra field.

## Visual language

- **Type:** Big Shoulders Display (variable, 800-900, uppercase) for headings, bib numerals and times; Archivo for UI and body; IBM Plex Mono for labels, dates and splits; Literata stays for long-form prose. All self-hosted through Fontsource.
- **Day (default):** sand #F1EADD, surface #FBF7EF, ink #17130E, muted #6A5F52, rule #D8CDBB, race orange #EC4E1C (fills and big numerals) with #B5360B for small orange text.
- **04:30 (dark alternative):** #110F0C, surface #1B1813, ink #F3ECDF, orange #FF6A3D. The saved `np-theme` still wins; with nothing saved the site is Day.
- **Sport colours:** swim = sea #0E7C86, bike = race orange, run = date-palm gold #C08A0B, strength = grey. Used by the split bars, volume bars and totals.
- Heavy 3px ink rules under the header and section heads; thin rules between rows. Square corners. Eyebrows are mono, uppercase, tracked, in orange.
- Nothing moves on its own. The sun is still the way into `/pluto`: nine knocks on it (`data-sun`, `knocker` from `src/lib/pluto.mjs`).
- Links: internal →, external ↗, back ←. 44px targets, visible focus.

## Content and routes

- Training: `/training`; Projects: `/builds`; Notes: `/stupidshit`; Races: `/races`; Reading: `/reading`; Sky: `/sky`.
- Preserve existing article URLs, collections, RSS, and sitemap. Life (`/field`) and The Silent Creep (`/paper`) were retired on 27 September 2026; their URLs 301 to `/races` and `/builds`.
- Rihla leads with verified App Store and Google Play links, with the repository as a secondary link. Rihla, Einstein’s Travel Bureau and Fog of War are the Projects aid station on the homepage. The welcome post remains at its original URL but is not promoted on the homepage.
- Projects uses two alternating visual showcases: Rihla and Einstein’s Travel Bureau. The remaining tools form a catalogue grouped by purpose. Use specific labels from builds.json and verified destinations, without a redundant year column or blanket Live status. Bite is intentionally MIT open source. All selected projects use the same surface and border treatment in both themes. Rihla and Einstein include real visuals. On the homepage Rihla is the lead feature, with Einstein in a wide card under it. Worlds I’m in shows up to four series with any finished or current book, current series first, as thin segment tracks with a finished/total count, and links to the full tracks on Reading.
- Races: the homepage shows the five newest results and the Salalah target; `/races` opens with the intro, then "The build-up" ladder (distance raced per race, oldest first, with the gaps between), then lists every race. Results come from recorded intervals.icu activities in `races.json`; never invent times, placings, or races. `/coach` was removed and 301-redirects to `/races`. The Mars figure was retired with the orrery on 8 December 2026.
- Reading syncs live from Hardcover (`source: "hardcover"`) with reading progress; a StoryGraph CSV import remains a manual fallback. Label the source accurately either way. Private tags and reviews are not site content. Races and reading use committed data with dates. Avoid invented activities, book reviews, project statuses, or reading totals. No Nedd claim without supporting content.
- Notes uses a spacious journal index, with the actual latest entry featured.
- Reading uses a current-book feature beside the wishlist, totals and import provenance, series tracks with the order I read each series (main books and companions by finish date, same-day reads grouped, gaps between reads, the current book last; undated reads are counted, never placed), charts of recorded finish years and formats, and a compact finished table with year jump links. `reading-series.json` records publisher-verified main-book catalogues and selected companions; the matching helper derives finished, current, and wanted states from the imported shelf. Unmatched books are "not logged", never assumed unread. Companions count separately, and current reads do not count as completed. Preserve partial dates, fractional ratings, and the undated group; do not invent queue priority, covers, or reviews; show reading progress only when the synced source supplies it. Charts describe the imported records rather than a complete lifetime reading history, with gaps made explicit. Series links jump to the corresponding book record; on narrow screens the tracks scroll within their own rows.
- Real published covers appear on the homepage and throughout Reading. `src/data/book-covers.json` records explicit title-and-author matches, verified image dimensions, and source/edition provenance independently of the StoryGraph snapshot, so reimports retain the cover catalog. These are representative English editions, not claimed exact audiobook/print editions. Open Library images use their direct cover URLs per their public-display guidance; author and publisher sources fill verified gaps. `scripts/cache-covers.mjs` (run in CI) mirrors covers to `public/covers/` with a dominant colour in `cover-cache.json`; pages prefer the local copy, then the remote URL, then a styled title block. Covers load lazily, reserve their space, keep all artwork visible, and have a clear missing-image state. The homepage shelf draws spines in each cover's colour, with the current book pulled out; hover or focus pulls out another. Adjacent titles provide the accessible text; decorative cover images use empty alt text. Keep source credits below the shelf.
- Sky shows the owner's own night-sky photos, newest first: a full-width image, then the date, title, location, camera, lens, and a capture line. These are real content, not atmosphere, so they carry descriptive alt text. Exposure values describe one frame; a stacked image says so and gives the frame count only when it was recorded. The homepage closes on the latest photo. Only the "Something here sparked a thought?" line and button sit on the image, over the dark sky; the title, capture line, and "All photos" link sit below it. The block keeps its own dark palette in both themes. Without a photo, the plain closing note returns. A photo can carry a timelapse, shown under its details with native controls and a first-frame poster; it never autoplays, and it stays off the homepage.
- Entry pages use condensed Big Shoulders headings and a readable Literata prose column. The 404 page uses the same type, colors, and a direct route home.

## Implementation

`src/pages/index.astro` and `src/styles/home.css` own the homepage; `SeasonMap.astro` and `VolumeBars.astro` draw the season and the weeks, from `src/data/season.json` (hand-edited from the published plan) and `src/data/training.json` (the training bot). `src/pages/training/index.astro` owns `/training`. `src/pages/builds/index.astro` and `src/styles/work.css` own the Projects page. `PageIntro`, `EntryIndex`, and `interior.css` support Notes, Races, and Reading; Reading and Sky have dedicated stylesheets. `global.css` contains shared themes and type. Preserve Astro, npm, Firebase, the lockfile, and all existing sync workflows. Local design edits do not imply publication. The supplied HTML is a design reference only: never ship its packed runtime, fixed artboard dimensions, placeholder posts, or private recovery diagnostics.

## Sharing and identity

The site is a personal home for a senior software engineer, with Projects as the navigation label and the owner-supplied LinkedIn link in the footer. Keep the endurance language to the training parts (bib, season, splits, aid stations); avoid repeated slogans. Space language now belongs only to /sky, /fogofwar and the hidden room. Homepage social art is generated; the four section previews use reproducible Outfit typography via `npm run generate-og`. Articles use their own image when one exists and otherwise omit inherited images. `robots.txt` points to the sitemap.
