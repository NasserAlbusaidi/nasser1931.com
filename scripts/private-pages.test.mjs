import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

for (const name of ['lilies', 'warehouse']) {
	const page = readFileSync(new URL(`../public/play/${name}.html`, import.meta.url), 'utf8');
	const data = page.match(/const DATA='([^']*)'/)?.[1] ?? '';

	test(`/play/${name} holds only the lock screen and encrypted data`, () => {
		assert.ok(data.length > 1e5, 'encrypted page missing');
		// what is left once the data is taken out must stay a few lines: no page code, no names
		assert.ok(page.length - data.length < 3000);
		const bytes = Buffer.from(data, 'base64');
		assert.ok(!bytes.includes('<script') && !bytes.includes('function'), 'data is not encrypted');
	});

	test(`/play/${name} is unlisted`, () => {
		assert.match(page, /<meta name="robots" content="noindex,nofollow">/);
	});
}
