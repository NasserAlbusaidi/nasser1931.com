import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildWeeks, toPublicWeek, weekOf, sportOf, activeWeekStreak, daysUntil, phaseOn, seasonPosition, enduranceHours } from '../src/lib/training.mjs';

const PUBLIC_KEYS = { swim: ['hours', 'km', 'sessions'], bike: ['hours', 'km', 'sessions'], run: ['hours', 'km', 'sessions'], strength: ['hours', 'sessions'] };

test('weeks start on Monday', () => {
  assert.equal(weekOf('2026-12-07'), '2026-12-07');
  assert.equal(weekOf('2026-12-13T23:59:00'), '2026-12-07');
  assert.equal(weekOf('2026-12-14'), '2026-12-14');
});

test('activity types fold into four public sports, the rest is dropped', () => {
  assert.equal(sportOf('VirtualRide'), 'bike');
  assert.equal(sportOf('OpenWaterSwim'), 'swim');
  assert.equal(sportOf('TrailRun'), 'run');
  assert.equal(sportOf('WeightTraining'), 'strength');
  assert.equal(sportOf('Walk'), null);
});

test('buildWeeks sums per week, keeps empty weeks, and drops everything but totals', () => {
  const weeks = buildWeeks([
    { type: 'Ride', moving_time: 3600, distance: 30000, start_date_local: '2026-12-07T05:00:00', average_hr: 150, icu_training_load: 80, name: 'Secret route' },
    { type: 'Run', moving_time: 1800, distance: 5000, start_date_local: '2026-12-09T18:00:00' },
    { type: 'WeightTraining', moving_time: 2700, distance: 0, start_date_local: '2026-12-08T06:00:00' },
    { type: 'Walk', moving_time: 3600, distance: 4000, start_date_local: '2026-12-08T06:00:00' },
  ], { from: '2026-11-30', today: '2026-12-21' });
  assert.deepEqual(weeks.map(w => w.week), ['2026-11-30', '2026-12-07', '2026-12-14', '2026-12-21']);
  const week = weeks[1];
  assert.deepEqual(week.bike, { hours: 1, km: 30, sessions: 1 });
  assert.deepEqual(week.run, { hours: 0.5, km: 5, sessions: 1 });
  assert.deepEqual(week.strength, { hours: 0.8, sessions: 1 });
  assert.equal(enduranceHours(week), 1.5);
  for (const w of weeks) {
    assert.deepEqual(Object.keys(w), ['week', 'swim', 'bike', 'run', 'strength']);
    for (const [sport, keys] of Object.entries(PUBLIC_KEYS)) assert.deepEqual(Object.keys(w[sport]), keys);
  }
});

test('toPublicWeek never passes through extra fields', () => {
  const out = toPublicWeek('2026-12-07', { bike: { hours: 1, km: 2, sessions: 1, hr: 150, power: 200 } });
  assert.deepEqual(out.bike, { hours: 1, km: 2, sessions: 1 });
});

test('the committed training.json holds totals only', () => {
  const data = JSON.parse(readFileSync(new URL('../src/data/training.json', import.meta.url), 'utf8'));
  assert.deepEqual(Object.keys(data).sort(), ['source', 'weeks']);
  for (const w of data.weeks) {
    assert.deepEqual(Object.keys(w), ['week', 'swim', 'bike', 'run', 'strength']);
    for (const [sport, keys] of Object.entries(PUBLIC_KEYS)) assert.deepEqual(Object.keys(w[sport]), keys);
  }
});

test('streak counts complete active weeks and ignores the week in progress', () => {
  const week = (w, active) => toPublicWeek(w, active ? { run: { hours: 1, km: 1, sessions: 1 } } : {});
  const weeks = [week('2026-11-16', false), week('2026-11-23', true), week('2026-11-30', true), week('2026-12-07', false)];
  assert.equal(activeWeekStreak(weeks, '2026-12-08'), 2);
});

test('countdowns, phases, and the season position', () => {
  assert.equal(daysUntil('2027-10-23', '2026-12-08'), 319);
  assert.equal(daysUntil('2026-12-01', '2026-12-08'), 0);
  const season = JSON.parse(readFileSync(new URL('../src/data/season.json', import.meta.url), 'utf8'));
  assert.equal(phaseOn(season.phases, '2026-12-08').id, 'habit');
  assert.equal(phaseOn(season.phases, '2027-10-23').id, 'salalah');
  assert.equal(seasonPosition(season, season.start), 0);
  assert.equal(seasonPosition(season, season.end), 1);
  // Phases tile the season with no gaps or overlaps.
  for (let i = 1; i < season.phases.length; i++) {
    const prevEnd = new Date(`${season.phases[i - 1].end}T00:00:00Z`);
    prevEnd.setUTCDate(prevEnd.getUTCDate() + 1);
    assert.equal(prevEnd.toISOString().slice(0, 10), season.phases[i].start, `gap before ${season.phases[i].id}`);
  }
  assert.equal(season.phases[0].start, season.start);
  assert.equal(season.phases.at(-1).end, season.end);
});
