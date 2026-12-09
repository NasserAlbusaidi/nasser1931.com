#!/usr/bin/env node
// Writes src/data/training.json for the homepage calendar: completed sessions
// from intervals.icu for the last four weeks, planned workouts for the next six.
// Only date, sport, minutes, distance, elevation gain, training load, the ride
// intensity factor and an indoor flag are kept. Names, descriptions, notes,
// heart rate, power and locations never leave intervals.icu. Idempotent: writes only when the content changes.
//
// Env: INTERVALS_API_KEY, INTERVALS_ATHLETE_ID (VITE_ prefixes also read).

import fs from 'node:fs';
import path from 'node:path';
import { addDays, isoDay, weekStart } from '../src/lib/training.mjs';

const ATHLETE_ID = (process.env.INTERVALS_ATHLETE_ID || process.env.VITE_INTERVALS_ATHLETE_ID || '').trim();
const API_KEY = (process.env.INTERVALS_API_KEY || process.env.VITE_INTERVALS_API_KEY || '').trim();
if (!ATHLETE_ID || !API_KEY) {
	console.error('Missing INTERVALS_API_KEY or INTERVALS_ATHLETE_ID');
	process.exit(1);
}

const BASE = 'https://intervals.icu/api/v1';
const HEADERS = {
	Authorization: 'Basic ' + Buffer.from(`API_KEY:${API_KEY}`).toString('base64'),
	'User-Agent': 'nasser1931.com sync-training/1.0',
};
const fetchJSON = async (url) => {
	const res = await fetch(url, { headers: HEADERS });
	if (!res.ok) throw new Error(`${res.status} ${res.statusText} for ${url}`);
	return res.json();
};

const SPORT = { Ride: 'bike', VirtualRide: 'bike', GravelRide: 'bike', MountainBikeRide: 'bike', Run: 'run', VirtualRun: 'run', TrailRun: 'run', Swim: 'swim', OpenWaterSwim: 'swim', WeightTraining: 'strength' };
const sport = (type) => SPORT[type] ?? null;
const round2 = (n) => Math.round(n * 100) / 100;

// Muscat has no daylight saving: UTC+4 all year.
const today = isoDay(new Date(Date.now() + 4 * 3600000));
const from = addDays(weekStart(today), -28);
const to = addDays(weekStart(today), 6 * 7 - 1);

const main = async () => {
	const activities = await fetchJSON(`${BASE}/athlete/${ATHLETE_ID}/activities?oldest=${from}&newest=${today}`);
	const events = await fetchJSON(`${BASE}/athlete/${ATHLETE_ID}/events?oldest=${today}&newest=${to}&category=WORKOUT`);

	const done = (activities || []).flatMap((a) => {
		const kind = sport(a.type);
		if (!kind || !a.start_date_local || !a.moving_time) return [];
		const ftp = a.icu_ftp || null;
		const np = a.icu_weighted_avg_watts || null;
		const intensity = kind === 'bike' ? (a.icu_intensity ? a.icu_intensity / 100 : np && ftp ? np / ftp : null) : null;
		return [{
			// id: the intervals.icu activity id, so the journal editor can link a workout.
			id: a.id ?? null, date: a.start_date_local.slice(0, 10), sport: kind, minutes: Math.round(a.moving_time / 60),
			km: a.distance ? round2(a.distance / 1000) : null, elev: a.total_elevation_gain ? Math.round(a.total_elevation_gain) : null,
			load: a.icu_training_load ?? 0, if: intensity ? round2(intensity) : null,
			indoor: kind === 'strength' ? null : Boolean(a.trainer || /^Virtual/.test(a.type)), done: true,
		}];
	});
	const planned = (events || []).flatMap((e) => {
		const kind = sport(e.type);
		const date = (e.start_date_local || '').slice(0, 10);
		if (!kind || !date || e.paired_activity_id || !e.moving_time) return [];
		return [{ date, sport: kind, minutes: Math.round(e.moving_time / 60), km: e.distance ? round2(e.distance / 1000) : null, elev: null, load: e.icu_training_load ?? 0, if: null, indoor: null, done: false }];
	});
	const sessions = [...done, ...planned].sort((a, b) => a.date.localeCompare(b.date) || Number(b.done) - Number(a.done));

	const file = path.resolve('src/data/training.json');
	let prev = null;
	try { prev = JSON.parse(fs.readFileSync(file, 'utf8')); } catch { /* first run */ }
	if (prev && JSON.stringify(prev.sessions) === JSON.stringify(sessions) && prev.from === from && prev.to === to) {
		console.log('No change — skipping write.');
		return;
	}
	fs.writeFileSync(file, JSON.stringify({ source: 'intervals.icu', updated: today, from, to, sessions }, null, '\t') + '\n');
	console.log(`Training: ${done.length} done, ${planned.length} planned, ${from} to ${to}`);
};

main().catch((e) => { console.error(e); process.exit(1); });
