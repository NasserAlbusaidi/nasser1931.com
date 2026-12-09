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

/**
 * The shape of a workout from its intervals.icu streams, for the embedded card:
 * speed (and elevation outdoors) sampled at ~60 points along the distance, plus
 * splits (per km on runs, per 5 km on rides). Only distance, time, speed and
 * altitude: never GPS, heart rate, power or cadence. streams = intervals.icu
 * /activity/{id}/streams, an array of { type, data }. Returns null when the
 * workout has no distance (strength, a pool swim with no stream).
 */
export function publicProfile(streams, sport, indoor = false) {
	const by = Object.fromEntries((Array.isArray(streams) ? streams : []).map((s) => [s.type, s.data]));
	const dist = by.distance, time = by.time;
	if (!Array.isArray(dist) || !Array.isArray(time) || dist.length < 10 || sport === 'strength') return null;
	const total = dist[dist.length - 1];
	if (!(total > 200)) return null;
	const alt = !indoor && sport !== 'swim' && Array.isArray(by.altitude) ? by.altitude : null;
	const N = 60, step = total / N;
	const speed = [], elev = [];
	let j = 0;
	for (let k = 1; k <= N; k++) {
		const startIdx = j, edge = k * step;
		while (j < dist.length - 1 && dist[j] < edge) j++;
		const dd = dist[j] - dist[startIdx], dt = time[j] - time[startIdx];
		speed.push(dt > 0 && dd > 0 ? round1((dd / dt) * 3.6) : null);
		if (alt) elev.push(alt[j] == null ? null : Math.round(alt[j]));
	}
	const unit = sport === 'bike' ? 5000 : sport === 'swim' ? 100 : 1000;
	const splits = [];
	let last = 0, lastT = time[0];
	for (let i = 1; i < dist.length; i++) {
		while (dist[i] - last >= unit && dist[i] > dist[i - 1]) {
			// Time at the exact boundary, interpolated between samples.
			const edge = last + unit;
			const t = time[i - 1] + ((edge - dist[i - 1]) / (dist[i] - dist[i - 1])) * (time[i] - time[i - 1]);
			splits.push(Math.round(t - lastT));
			last = edge; lastT = t;
		}
	}
	return { speed, ...(alt ? { elev } : {}), split_m: unit, splits: sport === 'swim' ? [] : splits.slice(0, 60) };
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

const mmss = (sec) => `${Math.floor(sec / 60)}:${String(Math.round(sec % 60)).padStart(2, '0')}`;

/** Inline SVG: speed (pace on runs and swims, faster = higher) over the distance, elevation behind it. */
function profileSvg(p, sport) {
	const W = 600, H = 140, pad = 6;
	const sp = p.speed.map((v) => (v > 0 ? v : null));
	const vals = sp.filter((v) => v != null).sort((a, b) => a - b);
	if (vals.length < 5) return '';
	const lo = vals[Math.floor(vals.length * 0.03)], hi = vals[Math.ceil(vals.length * 0.97) - 1];
	const span = Math.max(hi - lo, 0.5);
	const x = (i, n) => pad + (i / (n - 1)) * (W - 2 * pad);
	const y = (v) => H - pad - ((Math.min(Math.max(v, lo), hi) - lo) / span) * (H - 2 * pad - 20) - 10;
	let line = '', pen = false;
	sp.forEach((v, i) => { if (v == null) { pen = false; return; } line += `${pen ? 'L' : 'M'}${x(i, sp.length).toFixed(1)} ${y(v).toFixed(1)}`; pen = true; });
	let area = '';
	const el = (p.elev || []).filter((v) => v != null);
	if (el.length > 5) {
		const emin = Math.min(...el), emax = Math.max(...el), es = Math.max(emax - emin, 30);
		const ey = (v) => H - ((v - emin) / es) * (H * 0.45);
		area = `<path class="j-wp-elev" d="M${pad} ${H}${p.elev.map((v, i) => (v == null ? '' : `L${x(i, p.elev.length).toFixed(1)} ${ey(v).toFixed(1)}`)).join('')}L${W - pad} ${H}Z"/>`;
	}
	const fast = sport === 'bike' ? `${round1(hi)} km/h` : sport === 'swim' ? `${mmss(360 / hi)}/100m` : `${mmss(3600 / hi)}/km`;
	const slow = sport === 'bike' ? `${round1(lo)} km/h` : sport === 'swim' ? `${mmss(360 / lo)}/100m` : `${mmss(3600 / lo)}/km`;
	return `<svg class="j-wp" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="${sport === 'bike' ? 'Speed' : 'Pace'} along the distance, ${slow} to ${fast}">${area}<path class="j-wp-line" d="${line}"/></svg>`
		+ `<div class="j-wp-axis"><span>${esc(fast)}</span><span>${esc(slow)}</span></div>`;
}

function splitsHtml(p, sport) {
	if (!p.splits?.length || p.splits.length < 2) return '';
	const per = p.split_m / 1000;
	const fmt = (s) => (sport === 'bike' ? `${round1((per / s) * 3600)}` : mmss(s / per));
	const min = Math.min(...p.splits), max = Math.max(...p.splits);
	const unit = sport === 'bike' ? `${per} km splits, km/h` : 'Km splits, min/km';
	return `<div class="j-ws"><span class="j-ws-label">${esc(unit)}</span><ol>${p.splits.map((s, i) => {
		const h = max === min ? 70 : Math.round(35 + ((max - s) / (max - min)) * 65);
		return `<li style="--h:${h}%"><i></i><b>${esc(fmt(s))}</b><small>${(i + 1) * per}</small></li>`;
	}).join('')}</ol></div>`;
}

/** HTML for an embedded workout. w may be undefined (no synced data yet): then a title + link only. */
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
	const prof = w?.profile ? profileSvg(w.profile, sport) + splitsHtml(w.profile, sport) : '';
	return `<figure class="j-workout ${esc(sport)}${prof ? ' has-profile' : ''}">`
		+ `<span class="j-workout-kind">${esc(SPORT_NAME[sport])}${when ? ` · ${esc(when)}` : ''}${w?.indoor ? ' · indoors' : ''}</span>`
		+ `<strong class="j-workout-title">${esc(head)}</strong>`
		+ (facts.length ? `<dl>${facts.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>` : '')
		+ prof
		+ `<a class="j-workout-open" href="${esc(url)}" rel="noopener">Open on ${source} ↗</a></figure>`;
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
