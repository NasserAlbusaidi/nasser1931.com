// Pure rules for the homepage training calendar, the weekly volume bars and
// the bike intensity split. Input is src/data/training.json (written by
// scripts/sync-training.mjs); nothing here touches the network or the clock.

export const SPORTS = ['swim', 'bike', 'run', 'strength'];

const DAY = 86400000;
const parse = (iso) => new Date(`${iso}T00:00:00Z`);
export const isoDay = (date) => date.toISOString().slice(0, 10);
export const addDays = (iso, n) => isoDay(new Date(parse(iso).getTime() + n * DAY));
// Monday of the week holding `iso`.
export const weekStart = (iso) => addDays(iso, -((parse(iso).getUTCDay() + 6) % 7));

// Whole weeks, Monday to Sunday, covering `from` to `to`.
export function calendarWeeks(sessions, from, to) {
  const byDay = new Map();
  for (const s of sessions) {
    if (!byDay.has(s.date)) byDay.set(s.date, []);
    byDay.get(s.date).push(s);
  }
  const weeks = [];
  for (let start = weekStart(from); start <= to; start = addDays(start, 7)) {
    const days = Array.from({ length: 7 }, (_, i) => {
      const date = addDays(start, i);
      return { date, sessions: byDay.get(date) ?? [] };
    });
    weeks.push({ start, days, ...weekTotals(days.flatMap((d) => d.sessions)) });
  }
  return weeks;
}

// Minutes per sport, total load, and whether every session in the week is done.
export function weekTotals(sessions) {
  const minutes = Object.fromEntries(SPORTS.map((s) => [s, 0]));
  let load = 0;
  for (const s of sessions) {
    minutes[s.sport] = (minutes[s.sport] ?? 0) + s.minutes;
    load += s.load ?? 0;
  }
  const total = Object.values(minutes).reduce((a, b) => a + b, 0);
  const done = sessions.length > 0 && sessions.every((s) => s.done);
  const planned = sessions.length > 0 && sessions.every((s) => !s.done);
  return { minutes, total, load, done, planned };
}

export const IF_BANDS = [
  { id: 'easy', name: 'Easy', range: 'IF under 0.75', below: 0.75 },
  { id: 'tempo', name: 'Tempo', range: 'IF 0.75 to 0.85', below: 0.85 },
  { id: 'threshold', name: 'Threshold', range: 'IF 0.85 and up', below: Infinity },
];

// Completed bike minutes by ride intensity factor. Rides without an IF are left out.
export function bikeIntensity(sessions) {
  const out = IF_BANDS.map((band) => ({ ...band, minutes: 0, share: 0 }));
  for (const s of sessions) {
    if (s.sport !== 'bike' || !s.done || typeof s.if !== 'number') continue;
    out.find((band) => s.if < band.below).minutes += s.minutes;
  }
  const total = out.reduce((sum, band) => sum + band.minutes, 0);
  for (const band of out) band.share = total ? band.minutes / total : 0;
  return { bands: out, total };
}

export const hm = (minutes) => `${Math.floor(minutes / 60)}:${String(Math.round(minutes % 60)).padStart(2, '0')}`;

// Pace in each sport's own unit: swim per 100 m, bike km/h, run per km.
export function sessionPace(s) {
  if (!s.km || !s.minutes) return null;
  const secs = s.minutes * 60;
  const clock = (x) => `${Math.floor(x / 60)}:${String(Math.round(x % 60)).padStart(2, '0')}`;
  if (s.sport === 'swim') return `${clock(secs / (s.km * 10))} /100 m`;
  if (s.sport === 'bike') return `${(s.km / (secs / 3600)).toFixed(1)} km/h`;
  if (s.sport === 'run') return `${clock(secs / s.km)} /km`;
  return null;
}
