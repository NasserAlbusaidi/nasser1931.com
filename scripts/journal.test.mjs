import { test } from 'node:test';
import assert from 'node:assert/strict';
import { shortLabel, daysBetween } from '../src/lib/journal.mjs';

test('shortLabel', () => {
	assert.equal(shortLabel('Week 0'), '0');
	assert.equal(shortLabel('Prep 3'), 'P3');
	assert.equal(shortLabel('Week 12 of 48'), '12');
});

test('daysBetween counts whole days in Muscat to the gun', () => {
	assert.equal(daysBetween('2026-12-09', '2027-12-04'), 360);
	assert.equal(daysBetween('2026-12-09', '2027-10-23'), 318);
	assert.equal(daysBetween('2028-01-01', '2027-12-04'), 0);
});

import { labelFor, parseWorkoutUrl, publicWorkout, workoutCard } from '../src/lib/journal.mjs';

test('labelFor: week 0, prep weeks, then the 48-week plan', () => {
	assert.equal(labelFor('2026-12-05'), 'Week 0');
	assert.equal(labelFor('2026-12-06'), 'Prep 1');
	assert.equal(labelFor('2026-12-12'), 'Prep 1');
	assert.equal(labelFor('2026-12-13'), 'Prep 2');
	assert.equal(labelFor('2027-01-02'), 'Prep 4');
	assert.equal(labelFor('2027-01-03'), 'Week 1 of 48');
	assert.equal(labelFor('2027-01-10'), 'Week 2 of 48');
	assert.equal(labelFor('2027-12-04'), 'Week 48 of 48');
});

test('parseWorkoutUrl', () => {
	assert.deepEqual(parseWorkoutUrl('https://intervals.icu/activities/i219463321'), { source: 'intervals', id: 'i219463321', key: 'i219463321' });
	assert.deepEqual(parseWorkoutUrl('https://intervals.icu/activities/219463321/data'), { source: 'intervals', id: 'i219463321', key: 'i219463321' });
	assert.deepEqual(parseWorkoutUrl('https://www.strava.com/activities/1234567890'), { source: 'strava', id: '1234567890', key: 'strava:1234567890' });
	assert.equal(parseWorkoutUrl('https://example.com/activities/1'), null);
	assert.equal(parseWorkoutUrl('not a url'), null);
});

test('publicWorkout keeps public fields only', () => {
	const w = publicWorkout({ type: 'Run', start_date_local: '2026-12-07T16:50:28', moving_time: 1202, distance: 2660.48, total_elevation_gain: 14.9,
		name: 'secret', description: 'private', average_heartrate: 133, icu_training_load: 23, start_latlng: [23.5, 58.4] });
	assert.deepEqual(w, { date: '2026-12-07', sport: 'run', minutes: 20, km: 2.7, elev: 15, indoor: false });
});

test('workoutCard escapes and shows pace', () => {
	const html = workoutCard({ url: 'https://intervals.icu/activities/i1', title: '<b>x</b>', w: { date: '2026-12-07', sport: 'run', minutes: 20, km: 2.7, elev: 15, indoor: false } });
	assert.match(html, /&lt;b&gt;x&lt;\/b&gt;/);
	assert.match(html, /7:24\/km/);
	assert.doesNotMatch(html, /<b>/);
	assert.match(workoutCard({ url: 'https://www.strava.com/activities/9' }), /Open on Strava/);
});

import { toMarkdown, parseMarkdown, postFile } from '../src/lib/journal.mjs';

test('toMarkdown / parseMarkdown round trip', () => {
	const meta = { title: 'A "quoted" week', summary: 'Ran: twice', date: '2026-12-12', label: 'Prep 1', tags: ['run', 'calves'], draft: true, accent: 'blue' };
	const md = toMarkdown(meta, '\nHello.\n\n');
	assert.match(md, /^---\ntitle: "A \\"quoted\\" week"\n/);
	const back = parseMarkdown(md);
	assert.deepEqual(back.meta, meta);
	assert.equal(back.body, 'Hello.\n');
	assert.doesNotMatch(toMarkdown({ ...meta, draft: false, accent: 'red' }, 'x'), /draft|accent/);
	assert.equal(parseMarkdown(md.replace('draft: true\n', '')).meta.draft, undefined);
});

test('postFile', () => {
	assert.equal(postFile('2026-12-12', 'Calves: 1, me: 0'), '2026-12-12-calves-1-me-0.md');
	assert.equal(postFile('2026-12-12', ''), '2026-12-12-week.md');
});

import { publicProfile } from '../src/lib/journal.mjs';

const fakeRun = () => {
	const distance = [], time = [], altitude = [], heartrate = [], latlng = [];
	for (let t = 0; t <= 1500; t += 5) { distance.push(t * 3); time.push(t); altitude.push(20 + Math.sin(t / 100) * 5); heartrate.push(140); latlng.push([23.5, 58.4]); }
	return [{ type: 'distance', data: distance }, { type: 'time', data: time }, { type: 'altitude', data: altitude }, { type: 'heartrate', data: heartrate }, { type: 'latlng', data: latlng }];
};

test('publicProfile keeps speed, elevation and splits only', () => {
	const p = publicProfile(fakeRun(), 'run', false);
	assert.equal(p.speed.length, 60);
	assert.ok(p.speed.every((v) => v === 10.8));
	assert.equal(p.elev.length, 60);
	assert.equal(p.split_m, 1000);
	assert.deepEqual(p.splits.slice(0, 4), [333, 333, 333, 333]);
	assert.deepEqual(Object.keys(p).sort(), ['elev', 'speed', 'split_m', 'splits']);
	assert.doesNotMatch(JSON.stringify(p), /58\.4|140/);
});

test('publicProfile: indoor drops elevation, strength and empty streams give null', () => {
	assert.equal(publicProfile(fakeRun(), 'run', true).elev, undefined);
	assert.equal(publicProfile(fakeRun(), 'strength'), null);
	assert.equal(publicProfile([], 'run'), null);
	assert.equal(publicProfile(null, 'bike'), null);
});

test('workoutCard embeds the profile and splits', () => {
	const w = { date: '2026-12-07', sport: 'run', minutes: 25, km: 4.5, elev: 15, indoor: false, profile: publicProfile(fakeRun(), 'run') };
	const html = workoutCard({ url: 'https://intervals.icu/activities/i1', title: '', w });
	assert.match(html, /<svg class="j-wp"/);
	assert.match(html, /Km splits/);
	assert.match(html, /5:33/);
	assert.match(html, /<a class="j-workout-open" href="https:\/\/intervals.icu\/activities\/i1"/);
});
