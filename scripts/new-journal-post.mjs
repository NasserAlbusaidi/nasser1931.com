#!/usr/bin/env node
// npm run journal:new -- "Title" ["One-line summary"]
// Creates src/content/journal/<today>-<slug>.md with today's Muscat date and
// the right week label. Paste an intervals.icu or Strava activity link on its
// own line to drop in a workout card (then run npm run journal:workouts).
import fs from 'node:fs';
import path from 'node:path';
import { labelFor } from '../src/lib/journal.mjs';

const [title = 'Untitled week', summary = ''] = process.argv.slice(2);
const today = new Date(Date.now() + 4 * 3600000).toISOString().slice(0, 10);
const slug = title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'week';
const file = path.resolve('src/content/journal', `${today}-${slug}.md`);
if (fs.existsSync(file)) { console.error(`${file} exists`); process.exit(1); }
const q = (s) => `"${s.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;
fs.writeFileSync(file, `---\ntitle: ${q(title)}\nsummary: ${q(summary)}\ndate: ${today}\nlabel: ${q(labelFor(today))}\n---\n\nWrite here.\n\nhttps://intervals.icu/activities/<id>\n`);
console.log(`Created ${path.relative(process.cwd(), file)} (${labelFor(today)})`);
