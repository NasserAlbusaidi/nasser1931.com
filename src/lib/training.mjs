// The public training log: weekly volume per sport, built from intervals.icu activities.
// Pure rules only (no imports), so `node --test` loads it as is.
//
// What may go public was decided by the owner on 8 December 2026: weekly hours, km and session
// counts per sport. Never heart rate, power, pace zones, load, weight, or any health number, and
// never a per-session log (it would publish his daily routine). `toPublicWeek` is the only shape
// that reaches src/data/training.json; scripts/training.test.mjs checks it.

/** intervals.icu activity types, folded into the four public sports. Anything else is left out. */
export const SPORTS = {
  swim: ['Swim', 'OpenWaterSwim'],
  bike: ['Ride', 'VirtualRide', 'GravelRide', 'MountainBikeRide', 'TrackRide', 'Velomobile', 'Handcycle'],
  run: ['Run', 'VirtualRun', 'TrailRun'],
  strength: ['WeightTraining', 'Crossfit'],
};

export const sportOf = (type) => Object.keys(SPORTS).find((sport) => SPORTS[sport].includes(type)) ?? null;

/** Monday of the week that holds a local date (YYYY-MM-DD), as YYYY-MM-DD. */
export const weekOf = (localDate) => {
  const day = new Date(`${String(localDate).slice(0, 10)}T00:00:00Z`);
  if (!Number.isFinite(day.getTime())) return null;
  day.setUTCDate(day.getUTCDate() - ((day.getUTCDay() + 6) % 7));
  return day.toISOString().slice(0, 10);
};

const round1 = (n) => Math.round(n * 10) / 10;
const empty = () => ({ hours: 0, km: 0, sessions: 0 });

/**
 * Folds raw activities into weeks, oldest first, with every week between the first and `today`
 * present (an empty week is a fact worth showing). Only moving time, distance, type and local date
 * are read from each activity.
 */
export function buildWeeks(activities, { from, today }) {
  const first = weekOf(from);
  const last = weekOf(today);
  const weeks = new Map();
  for (let d = new Date(`${first}T00:00:00Z`); d.toISOString().slice(0, 10) <= last; d.setUTCDate(d.getUTCDate() + 7)) {
    weeks.set(d.toISOString().slice(0, 10), { swim: empty(), bike: empty(), run: empty(), strength: empty() });
  }
  for (const activity of activities ?? []) {
    const sport = sportOf(activity?.type);
    const week = weeks.get(weekOf(activity?.start_date_local));
    if (!sport || !week) continue;
    const seconds = Number(activity.moving_time) || Number(activity.elapsed_time) || 0;
    const metres = sport === 'strength' ? 0 : Number(activity.distance) || 0;
    week[sport].hours += seconds / 3600;
    week[sport].km += metres / 1000;
    week[sport].sessions += 1;
  }
  return [...weeks].map(([week, sports]) => toPublicWeek(week, sports));
}

/** The only shape that is written to the public file. */
export function toPublicWeek(week, sports) {
  const out = { week };
  for (const sport of Object.keys(SPORTS)) {
    const s = sports?.[sport] ?? empty();
    out[sport] = sport === 'strength'
      ? { hours: round1(s.hours), sessions: s.sessions }
      : { hours: round1(s.hours), km: round1(s.km), sessions: s.sessions };
  }
  return out;
}

/** Swim + bike + run hours for a week (strength is shown, but it is not endurance volume). */
export const enduranceHours = (week) => round1((week.swim?.hours ?? 0) + (week.bike?.hours ?? 0) + (week.run?.hours ?? 0));

/** Totals over a list of weeks. */
export function totals(weeks) {
  const sum = { swim: empty(), bike: empty(), run: empty(), strength: empty() };
  for (const week of weeks) for (const sport of Object.keys(sum)) {
    sum[sport].hours += week[sport]?.hours ?? 0;
    sum[sport].km += week[sport]?.km ?? 0;
    sum[sport].sessions += week[sport]?.sessions ?? 0;
  }
  for (const sport of Object.keys(sum)) { sum[sport].hours = round1(sum[sport].hours); sum[sport].km = round1(sum[sport].km); }
  return sum;
}

/** Consecutive weeks, ending with the last complete one, with at least one swim, bike or run. */
export function activeWeekStreak(weeks, today) {
  const current = weekOf(today);
  let streak = 0;
  for (let i = weeks.length - 1; i >= 0; i--) {
    if (weeks[i].week === current) continue; // the week in progress neither counts nor breaks it
    const active = ['swim', 'bike', 'run'].some((sport) => (weeks[i][sport]?.sessions ?? 0) > 0);
    if (!active) break;
    streak += 1;
  }
  return streak;
}

/** Days from `today` to a race date (never negative). */
export const daysUntil = (date, today) => Math.max(0, Math.round((Date.parse(`${date}T00:00:00Z`) - Date.parse(`${String(today).slice(0, 10)}T00:00:00Z`)) / 86400000));

/** The phase of the season a date falls in, or null before the first or after the last. */
export const phaseOn = (phases, date) => phases.find((phase) => phase.start <= date && date <= phase.end) ?? null;

/** Where a date sits on the season, 0 to 1. */
export const seasonPosition = (season, date) => {
  const start = Date.parse(`${season.start}T00:00:00Z`);
  const end = Date.parse(`${season.end}T00:00:00Z`);
  const at = Date.parse(`${String(date).slice(0, 10)}T00:00:00Z`);
  return Math.min(1, Math.max(0, (at - start) / (end - start)));
};
