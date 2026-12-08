import test from 'node:test';
import assert from 'node:assert/strict';
import { gapLabel, kmRaced, ladder } from '../src/lib/race-story.ts';

const race = (date, name, splits, status = 'finished') => ({ date, name, kind: 'Triathlon', distance: '', status, total: null, splits });
const leg = (name, km, seconds = 600) => ({ leg: name, time: '10:00', seconds, ...(km == null ? {} : { km }) });
const sprint = race('2025-11-15', 'Sprint', [leg('Swim', 0.9), leg('T1'), leg('Bike', 21), leg('T2'), leg('Run', 5)]);
const run = race('2025-12-20', 'Run', [leg('Run', 10)]);
const swim = race('2026-01-24', 'Swim', [leg('Swim', 2.5)]);
const olympic = race('2026-01-31', 'Olympic', [leg('Swim', 1.5), leg('Bike', 40), leg('Run', 10)]);
const half = race('2026-02-14', 'Half', [leg('Swim', 1.9), leg('T1'), leg('Bike', 90), leg('T2'), leg('Run', 21.1)]);

test('km raced sums the legs with a recorded distance, never transitions', () => {
  for (const [entry, km] of [[sprint, 26.9], [half, 113], [run, 10], [race('2026-03-01', 'No km', [leg('Run', null)]), 0]]) assert.equal(kmRaced(entry), km);
});

test('gap labels count days under two weeks, then weeks', () => {
  for (const [days, label] of [[1, '1 day later'], [6, '6 days later'], [13, '13 days later'], [14, '2 weeks later'], [35, '5 weeks later']]) assert.equal(gapLabel(days), label);
});

test('ladder: oldest first, the gap since the race before, races without a distance left out', () => {
  const unknown = race('2026-01-01', 'Unknown', [leg('Run', null)], 'dns');
  const rungs = ladder([half, unknown, olympic, swim, run, sprint]);
  assert.deepEqual(rungs.map(({ race: { name }, km, gap }) => [name, km, gap]),
    [['Sprint', 26.9, null], ['Run', 10, '5 weeks later'], ['Swim', 2.5, '5 weeks later'], ['Olympic', 51.5, '7 days later'], ['Half', 113, '2 weeks later']]);
  assert.deepEqual(rungs[0].legs.map(({ leg: name }) => name), ['Swim', 'Bike', 'Run']);
  assert.deepEqual(ladder([]), []);
});
