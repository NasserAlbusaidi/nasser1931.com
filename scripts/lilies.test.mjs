import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const page = readFileSync(new URL('../public/play/lilies.html', import.meta.url), 'utf8');
const data = page.match(/const DATA='([^']*)'/)?.[1] ?? '';

test('/play/lilies holds only the lock screen and encrypted data', () => {
	assert.ok(data.length > 1e5, 'encrypted page missing');
	// what is left once the data is taken out must stay a few lines: no game code, no names
	assert.ok(page.length - data.length < 3000);
	const bytes = Buffer.from(data, 'base64');
	assert.ok(!bytes.includes('<script') && !bytes.includes('function'), 'data is not encrypted');
});

test('/play/lilies is unlisted', () => {
	assert.match(page, /<meta name="robots" content="noindex,nofollow">/);
});
