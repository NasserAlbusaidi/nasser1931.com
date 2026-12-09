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
