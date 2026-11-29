import test from 'node:test';
import assert from 'node:assert/strict';
import { ARRIVE_AT, LEAVE_AT, STREAK_FULL_SPEED, streakAmount, voyageOpacity, voyagePose } from '../src/lib/voyage.ts';

const near = (actual, expected, epsilon = 1e-9) => assert.ok(Math.abs(actual - expected) < epsilon, `${actual} is not within ${epsilon} of ${expected}`);
const H = 1000;
// Bands are the planet's room above each section heading, in page pixels.
const bands = [
  { top: 2000, bottom: 2400 },
  { top: 4000, bottom: 4400 },
  { top: 6000, bottom: 6400 },
];
// The scroll position that puts a band's centre at `share` of the way down the viewport.
const at = (band, share) => (band.top + band.bottom) / 2 - share * H;

test('the camera holds on a body while its band is between the arrive and leave lines', () => {
  const cases = [
    ['first band arriving', at(bands[0], ARRIVE_AT), 0],
    ['first band centred', at(bands[0], 0.5), 0],
    ['first band leaving', at(bands[0], LEAVE_AT), 0],
    ['second band centred', at(bands[1], 0.5), 1],
    ['last band leaving', at(bands[2], LEAVE_AT), 2],
  ];
  for (const [name, scrollY, index] of cases) {
    const pose = voyagePose(scrollY, H, bands);
    assert.equal(pose.from, index, name);
    assert.equal(pose.to, index, name);
    assert.equal(pose.t, 0, name);
  }
});

test('a body held on screen moves with its band, so it never sits over the cards', () => {
  for (const share of [ARRIVE_AT, 0.5, LEAVE_AT]) near(voyagePose(at(bands[1], share), H, bands).shiftY, (share - 0.5) * H);
});

test('between two bands the camera flies, eased, from one body to the next', () => {
  const start = at(bands[0], LEAVE_AT);
  const end = at(bands[1], ARRIVE_AT);
  const cases = [
    ['just after leaving', start + 1, (t) => t > 0 && t < 0.01],
    // Long sections hide most of a flight behind their cards, so most of it happens late, once the next band shows.
    ['half way', (start + end) / 2, (t) => t > 0 && t < 0.25],
    ['just before arriving', end - 1, (t) => t > 0.99 && t < 1],
  ];
  for (const [name, scrollY, ok] of cases) {
    const pose = voyagePose(scrollY, H, bands);
    assert.equal(pose.from, 0, name);
    assert.equal(pose.to, 1, name);
    assert.ok(ok(pose.t), `${name}: t = ${pose.t}`);
  }
  let previous = 0;
  for (let y = start; y < end; y += 10) {
    const { t } = voyagePose(y, H, bands);
    assert.ok(t >= previous, `the flight never goes back: ${t} after ${previous} at ${y}`);
    previous = t;
  }
  // The body's height on screen slides from where the leaving band left it to where the next band brings it in.
  const mid = voyagePose((start + end) / 2, H, bands);
  near(mid.shiftY, (LEAVE_AT - 0.5) * H + (ARRIVE_AT - LEAVE_AT) * H * mid.t);
});

test('before the first band and after the last, the end bodies stay attached to their bands', () => {
  const before = voyagePose(0, H, bands);
  assert.deepEqual([before.from, before.to, before.t], [0, 0, 0]);
  near(before.shiftY, 2200 - 0.5 * H);
  const after = voyagePose(9000, H, bands);
  assert.deepEqual([after.from, after.to, after.t], [2, 2, 0]);
  near(after.shiftY, 6200 - 9000 - 0.5 * H);
});

test('a missing section just means fewer stops, and none means no pose', () => {
  const two = [bands[0], bands[2]];
  const mid = voyagePose((at(two[0], LEAVE_AT) + at(two[1], ARRIVE_AT)) / 2, H, two);
  assert.deepEqual([mid.from, mid.to], [0, 1]);
  assert.equal(voyagePose(500, H, []), null);
});

test('bands closer together than the arrive and leave lines never give a negative or broken flight', () => {
  const tight = [{ top: 1000, bottom: 1000 }, { top: 1100, bottom: 1100 }];
  for (let y = 0; y < 2000; y += 25) {
    const pose = voyagePose(y, H, tight);
    assert.ok(pose.t >= 0 && pose.t <= 1 && Number.isFinite(pose.shiftY), `scroll ${y}: ${JSON.stringify(pose)}`);
  }
});

test('the layer fades in as the hero leaves and out as the sky photo comes up', () => {
  const start = 900; // where the hero ends
  const end = 8000; // where the sky closing starts
  const cases = [
    ['hero on screen', 0, 0],
    ['hero half gone', start - 0.5 * H, 0],
    ['hero gone', start, 1],
    ['mid page', 5000, 1],
    ['sky photo at the bottom edge', end - H, 1],
    ['sky photo at mid screen', end - 0.5 * H, 0],
    ['past the sky photo', end + 200, 0],
  ];
  for (const [name, scrollY, opacity] of cases) near(voyageOpacity(scrollY, H, start, end), opacity, 1e-9);
  const rising = voyageOpacity(start - 0.25 * H, H, start, end);
  assert.ok(rising > 0 && rising < 1, `half way through the fade: ${rising}`);
});

test('stars streak with the camera speed, clamped, and never for a still camera', () => {
  const cases = [[0, 0], [-5, 0], [STREAK_FULL_SPEED / 2, 0.5], [STREAK_FULL_SPEED, 1], [STREAK_FULL_SPEED * 40, 1], [Number.NaN, 0]];
  for (const [speed, amount] of cases) near(streakAmount(speed), amount);
});
