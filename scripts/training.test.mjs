import test from 'node:test';
import assert from 'node:assert/strict';
import { calendarWeeks, weekStart, bikeIntensity, weekTotals, hm } from '../src/lib/training.mjs';

const s = (date, sport, minutes, done = true, extra = {}) => ({ date, sport, minutes, load: minutes, done, ...extra });

test('weeks run Monday to Sunday and cover the whole window', () => {
  assert.equal(weekStart('2026-12-08'), '2026-12-07');
  assert.equal(weekStart('2026-12-13'), '2026-12-07');
  const weeks = calendarWeeks([s('2026-12-09', 'bike', 60)], '2026-12-08', '2026-12-21');
  assert.deepEqual(weeks.map((w) => w.start), ['2026-12-07', '2026-12-14', '2026-12-21']);
  assert.equal(weeks[0].days[2].sessions.length, 1);
  assert.equal(weeks[0].days.length, 7);
});

test('week totals split by sport and know done from planned', () => {
  const t = weekTotals([s('2026-12-07', 'bike', 90), s('2026-12-08', 'run', 30, false)]);
  assert.equal(t.minutes.bike, 90);
  assert.equal(t.total, 120);
  assert.equal(t.done, false);
  assert.equal(t.planned, false);
  assert.equal(weekTotals([s('2026-12-08', 'run', 30, false)]).planned, true);
});

test('intensity counts only completed rides with an IF', () => {
  const r = bikeIntensity([
    s('2026-12-01', 'bike', 60, true, { if: 0.7 }),
    s('2026-12-02', 'bike', 120, true, { if: 0.8 }),
    s('2026-12-03', 'bike', 20, true, { if: 0.9 }),
    s('2026-12-04', 'bike', 500, false, { if: 0.6 }),
    s('2026-12-05', 'bike', 45, true),
    s('2026-12-05', 'run', 45, true, { if: 0.9 }),
  ]);
  assert.deepEqual(r.bands.map((b) => b.minutes), [60, 120, 20]);
  assert.equal(r.total, 200);
});

test('hm formats minutes as h:mm', () => {
  assert.equal(hm(245), '4:05');
  assert.equal(hm(0), '0:00');
});

import { sessionPace } from '../src/lib/training.mjs';
test('pace uses each sport\'s unit and needs a distance', () => {
  assert.equal(sessionPace({ sport: 'run', minutes: 20, km: 4 }), '5:00 /km');
  assert.equal(sessionPace({ sport: 'bike', minutes: 120, km: 60 }), '30.0 km/h');
  assert.equal(sessionPace({ sport: 'swim', minutes: 20, km: 1 }), '2:00 /100 m');
  assert.equal(sessionPace({ sport: 'run', minutes: 20, km: null }), null);
  assert.equal(sessionPace({ sport: 'strength', minutes: 40, km: 1 }), null);
});
