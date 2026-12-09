#!/usr/bin/env node
// Finds workout links (intervals.icu or Strava activity URLs) in the journal
// posts and writes their public numbers to src/data/journal-workouts.json:
// date, sport, minutes, km, elevation gain, indoor, and a speed/elevation
// profile with splits (publicProfile: no GPS, HR, power). Nothing else leaves
// intervals.icu. Strava links are matched through intervals.icu's strava_id.
// Idempotent: writes only on change. Env: INTERVALS_API_KEY, INTERVALS_ATHLETE_ID.
import fs from 'node:fs';
import path from 'node:path';
import { parseWorkoutUrl, publicWorkout, publicProfile } from '../src/lib/journal.mjs';

const ATHLETE_ID = (process.env.INTERVALS_ATHLETE_ID || process.env.VITE_INTERVALS_ATHLETE_ID || '').trim();
const API_KEY = (process.env.INTERVALS_API_KEY || process.env.VITE_INTERVALS_API_KEY || '').trim();
if (!ATHLETE_ID || !API_KEY) {
	console.log('No INTERVALS_* credentials; skipping workout sync.');
	process.exit(0);
}
const BASE = 'https://intervals.icu/api/v1';
const HEADERS = { Authorization: 'Basic ' + Buffer.from(`API_KEY:${API_KEY}`).toString('base64'), 'User-Agent': 'nasser1931.com journal-workouts/1.0' };
const get = async (url) => {
	const res = await fetch(url, { headers: HEADERS });
	if (!res.ok) throw new Error(`${res.status} ${res.statusText} for ${url}`);
	return res.json();
};

const DIR = path.resolve('src/content/journal');
const OUT = path.resolve('src/data/journal-workouts.json');
const URL_RE = /https?:\/\/(?:www\.)?(?:intervals\.icu|strava\.com)\/activities\/[^\s)>\]"']+/g;

const wanted = new Map();
for (const name of fs.existsSync(DIR) ? fs.readdirSync(DIR) : []) {
	if (!/\.mdx?$/.test(name)) continue;
	for (const url of fs.readFileSync(path.join(DIR, name), 'utf8').match(URL_RE) ?? []) {
		const p = parseWorkoutUrl(url);
		if (p) wanted.set(p.key, p);
	}
}

const prev = fs.existsSync(OUT) ? JSON.parse(fs.readFileSync(OUT, 'utf8')) : { workouts: {} };
const workouts = {};
let stravaIndex = null;
const stravaLookup = async (id) => {
	if (!stravaIndex) {
		const newest = new Date().toISOString().slice(0, 10);
		const oldest = new Date(Date.now() - 400 * 86400000).toISOString().slice(0, 10);
		const list = await get(`${BASE}/athlete/${ATHLETE_ID}/activities?oldest=${oldest}&newest=${newest}`);
		stravaIndex = new Map(list.filter((a) => a.strava_id).map((a) => [String(a.strava_id), a]));
	}
	return stravaIndex.get(id) ?? null;
};

for (const [key, p] of wanted) {
	try {
		const a = p.source === 'intervals' ? await get(`${BASE}/activity/${p.id}`) : await stravaLookup(p.id);
		if (a) {
			const w = publicWorkout(a);
			try {
				const streams = await get(`${BASE}/activity/${a.id}/streams?types=distance,time,velocity_smooth,altitude`);
				const profile = publicProfile(streams, w.sport, w.indoor);
				if (profile) w.profile = profile;
			} catch (e) {
				console.warn(`${key} streams: ${e.message}`);
				if (prev.workouts?.[key]?.profile) w.profile = prev.workouts[key].profile;
			}
			workouts[key] = w;
		}
		else if (prev.workouts?.[key]) workouts[key] = prev.workouts[key];
		else console.warn(`No activity found for ${key}`);
	} catch (e) {
		console.warn(`${key}: ${e.message}`);
		if (prev.workouts?.[key]) workouts[key] = prev.workouts[key];
	}
}

const next = { note: prev.note ?? 'Written by scripts/sync-journal-workouts.mjs.', workouts: Object.fromEntries(Object.entries(workouts).sort()) };
const body = JSON.stringify(next, null, '\t') + '\n';
if (!fs.existsSync(OUT) || fs.readFileSync(OUT, 'utf8') !== body) {
	fs.writeFileSync(OUT, body);
	console.log(`Wrote ${Object.keys(workouts).length} workout(s).`);
} else console.log('No change.');
