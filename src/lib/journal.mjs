// Pure helpers for /journal. Posts are labelled "Week 0" (before the December
// block), "Prep 1".."Prep 4" (Sun 6 Dec 2026 to Sat 2 Jan 2027), then
// "Week N of 48" from Sunday 3 January 2027 (the coached plan).

const PREP_START = '2026-12-06';
const PLAN_START = '2027-01-03';
const PLAN_WEEKS = 48;
const DAY = 86400000;
const daysFrom = (a, b) => Math.floor((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / DAY);

/** The week label for a post dated yyyy-mm-dd. */
export function labelFor(date) {
	if (date < PREP_START) return 'Week 0';
	if (date < PLAN_START) return `Prep ${Math.floor(daysFrom(PREP_START, date) / 7) + 1}`;
	const n = Math.floor(daysFrom(PLAN_START, date) / 7) + 1;
	return n <= PLAN_WEEKS ? `Week ${n} of ${PLAN_WEEKS}` : 'Race week and after';
}

/** Short tag for a label: "Week 0" -> "0", "Prep 2" -> "P2", "Week 12 of 48" -> "12". */
export function shortLabel(label) {
	const prep = /^Prep\s+(\d+)/i.exec(label);
	if (prep) return `P${prep[1]}`;
	const week = /^Week\s+(\d+)/i.exec(label);
	return week ? week[1] : label;
}

/** Whole days from a post's date (Muscat midnight) to a race's gun time. */
export function daysBetween(date, raceDate, start = '06:30') {
	const from = Date.parse(`${date}T00:00:00+04:00`);
	const to = Date.parse(`${raceDate}T${start}:00+04:00`);
	return Math.max(0, Math.floor((to - from) / DAY));
}

/** ISO yyyy-mm-dd of a Date, in UTC (content dates are date-only). */
export const isoDay = (d) => d.toISOString().slice(0, 10);

// ---------- Workout links ----------

/**
 * A workout link in a post: an intervals.icu or Strava activity URL.
 * Returns { source, id, key } or null. key is what journal-workouts.json is keyed by.
 */
export function parseWorkoutUrl(url) {
	let u;
	try { u = new URL(url); } catch { return null; }
	const host = u.hostname.replace(/^www\./, '');
	let m;
	if (host === 'intervals.icu' && (m = /^\/activities\/(i?\d+)\/?/.exec(u.pathname))) {
		const id = m[1].startsWith('i') ? m[1] : `i${m[1]}`;
		return { source: 'intervals', id, key: id };
	}
	if (host === 'strava.com' && (m = /^\/activities\/(\d+)\/?/.exec(u.pathname))) {
		return { source: 'strava', id: m[1], key: `strava:${m[1]}` };
	}
	return null;
}

const SPORT = { Ride: 'bike', VirtualRide: 'bike', GravelRide: 'bike', MountainBikeRide: 'bike', Run: 'run', VirtualRun: 'run', TrailRun: 'run', Swim: 'swim', OpenWaterSwim: 'swim', WeightTraining: 'strength' };
const round1 = (n) => Math.round(n * 10) / 10;

/**
 * The public card for an intervals.icu activity. Only date, sport, minutes,
 * distance, elevation gain and an indoor flag: never names, notes, heart rate,
 * power, load, GPS or locations (journal public rule, 9 Dec 2026).
 */
export function publicWorkout(a) {
	const sport = SPORT[a.type] ?? 'other';
	return {
		date: (a.start_date_local || '').slice(0, 10),
		sport,
		minutes: a.moving_time ? Math.round(a.moving_time / 60) : null,
		km: a.distance ? round1(a.distance / 1000) : null,
		elev: sport !== 'swim' && a.total_elevation_gain ? Math.round(a.total_elevation_gain) : null,
		indoor: sport === 'strength' ? null : Boolean(a.trainer || /^Virtual/.test(a.type || '')),
	};
}

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const SPORT_NAME = { bike: 'Ride', run: 'Run', swim: 'Swim', strength: 'Strength', other: 'Workout' };
const hm = (min) => (min >= 60 ? `${Math.floor(min / 60)}:${String(min % 60).padStart(2, '0')}` : `${min} min`);

function paceOrSpeed(w) {
	if (!w.km || !w.minutes) return null;
	if (w.sport === 'run') {
		const s = Math.round((w.minutes * 60) / w.km);
		return { label: 'Pace', value: `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}/km` };
	}
	if (w.sport === 'swim') {
		const s = Math.round((w.minutes * 60) / (w.km * 10));
		return { label: 'Pace', value: `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}/100m` };
	}
	if (w.sport === 'bike') return { label: 'Speed', value: `${round1(w.km / (w.minutes / 60))} km/h` };
	return null;
}

/** HTML for a workout card. w may be undefined (no synced data yet): then a plain link card. */
export function workoutCard({ url, title, w }) {
	const sport = w?.sport ?? 'other';
	const when = w?.date ? new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' }).format(new Date(`${w.date}T00:00:00Z`)) : '';
	const head = title || `${SPORT_NAME[sport]}${w?.indoor ? ', indoors' : ''}`;
	const facts = [];
	if (w?.minutes) facts.push(['Time', hm(w.minutes)]);
	if (w?.km) facts.push(['Distance', `${w.km} km`]);
	const ps = w && paceOrSpeed(w);
	if (ps) facts.push([ps.label, ps.value]);
	if (w?.elev) facts.push(['Climb', `${w.elev} m`]);
	const source = parseWorkoutUrl(url)?.source === 'strava' ? 'Strava' : 'intervals.icu';
	return `<figure class="j-workout ${esc(sport)}"><a href="${esc(url)}" rel="noopener">`
		+ `<span class="j-workout-kind">${esc(SPORT_NAME[sport])}${when ? ` · ${esc(when)}` : ''}</span>`
		+ `<strong class="j-workout-title">${esc(head)}</strong>`
		+ (facts.length ? `<dl>${facts.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>` : '')
		+ `<span class="j-workout-open">Open on ${source} ↗</span></a></figure>`;
}

// ---------- Frontmatter (the editor reads and writes posts in the repo) ----------

const q = (s) => `"${String(s).replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;

/** Serialise a post: { title, summary, date, label, tags?, draft?, accent? } + body. */
export function toMarkdown(meta, body) {
	const lines = ['---', `title: ${q(meta.title || 'Untitled')}`, `summary: ${q(meta.summary || '')}`, `date: ${meta.date}`, `label: ${q(meta.label || labelFor(meta.date))}`];
	if (meta.tags?.length) lines.push(`tags: [${meta.tags.map(q).join(', ')}]`);
	if (meta.accent && meta.accent !== 'red') lines.push(`accent: ${meta.accent}`);
	if (meta.draft) lines.push('draft: true');
	lines.push('---', '');
	return `${lines.join('\n')}\n${String(body).replace(/^\n+/, '').replace(/\s*$/, '')}\n`;
}

const unq = (v) => {
	v = v.trim();
	if (/^".*"$/.test(v)) return v.slice(1, -1).replace(/\\"/g, '"').replace(/\\\\/g, '\\');
	if (/^'.*'$/.test(v)) return v.slice(1, -1).replace(/''/g, "'");
	return v;
};

/** Parse the frontmatter subset these posts use. Returns { meta, body }. */
export function parseMarkdown(text) {
	const m = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/.exec(text);
	if (!m) return { meta: {}, body: text };
	const meta = {};
	for (const line of m[1].split(/\r?\n/)) {
		const kv = /^(\w+):\s*(.*)$/.exec(line);
		if (!kv) continue;
		const [, k, v] = kv;
		if (/^\[.*\]$/.test(v.trim())) meta[k] = v.trim().slice(1, -1).split(',').map(unq).filter(Boolean);
		else if (v.trim() === 'true' || v.trim() === 'false') meta[k] = v.trim() === 'true';
		else meta[k] = unq(v);
	}
	return { meta, body: m[2].replace(/^\n+/, '') };
}

/** File name for a post: <date>-<slug>.md */
export const postFile = (date, title) => `${date}-${(title || 'week').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'week'}.md`;
