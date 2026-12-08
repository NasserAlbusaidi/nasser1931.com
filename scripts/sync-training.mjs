#!/usr/bin/env node
// Writes src/data/training.json: weekly swim / bike / run / strength volume from intervals.icu.
// Aggregates only (hours, km, session counts per week). See src/lib/training.mjs for what may be public.
// Idempotent: writes only when the content changes, so the workflow commits only on a real change.
//
// Env: INTERVALS_API_KEY, INTERVALS_ATHLETE_ID (or the VITE_ prefixed names), optional TRAINING_FROM (YYYY-MM-DD).

import fs from 'node:fs';
import path from 'node:path';
import { buildWeeks } from '../src/lib/training.mjs';

const ATHLETE_ID = (process.env.INTERVALS_ATHLETE_ID || process.env.VITE_INTERVALS_ATHLETE_ID || '').trim();
const API_KEY = (process.env.INTERVALS_API_KEY || process.env.VITE_INTERVALS_API_KEY || '').trim();
// The season on the site starts with the 2026 70.3 build; earlier weeks are not shown.
const FROM = process.env.TRAINING_FROM || '2026-01-05';

if (!ATHLETE_ID || !API_KEY) {
	console.error('Missing INTERVALS_API_KEY or INTERVALS_ATHLETE_ID');
	process.exit(1);
}

const AUTH = 'Basic ' + Buffer.from(`API_KEY:${API_KEY}`).toString('base64');
const HEADERS = { Authorization: AUTH, 'User-Agent': 'nasser1931.com sync-training/1.0' };

// The athlete's local day (Muscat), so a Monday 04:30 ride lands in the right week.
const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Muscat' }).format(new Date());

const main = async () => {
	const url = `https://intervals.icu/api/v1/athlete/${ATHLETE_ID}/activities?oldest=${FROM}&newest=${today}`;
	const res = await fetch(url, { headers: HEADERS });
	if (!res.ok) throw new Error(`${res.status} ${res.statusText} for activities`);
	const activities = await res.json();
	if (!Array.isArray(activities) || activities.length === 0) throw new Error('No activities returned; refusing to write an empty log.');

	const weeks = buildWeeks(activities, { from: FROM, today });
	const out = {
		source: 'intervals.icu activities, weekly totals only (moving time, distance, session count). Strength has no distance.',
		weeks,
	};
	const file = path.resolve('src/data/training.json');
	const json = JSON.stringify(out, null, '\t') + '\n';
	let prev = null;
	try { prev = fs.readFileSync(file, 'utf8'); } catch { /* first run */ }
	if (prev === json) return console.log('No change — skipping write.');
	fs.writeFileSync(file, json);
	console.log(`Wrote ${weeks.length} weeks (${activities.length} activities) to ${file}`);
};

main().catch((e) => { console.error(e); process.exit(1); });
