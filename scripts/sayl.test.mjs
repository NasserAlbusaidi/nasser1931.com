// Sayl is a multi-file build. Firebase serves it at /play/sayl with no trailing
// slash, so relative paths would resolve to /play/ and every load would fail.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';

const root = new URL('../public/play/sayl/', import.meta.url);
const base = '/play/sayl/';

test('Sayl was built for /play/sayl/ and its entry files exist', () => {
	const html = readFileSync(new URL('index.html', root), 'utf8');
	const refs = [...html.matchAll(/(?:src|href)="([^"]+)"/g)].map(m => m[1]).filter(ref => !ref.startsWith('data:'));
	assert.ok(refs.length >= 2);
	for (const ref of refs) {
		assert.ok(ref.startsWith(base), `${ref} is outside ${base}`);
		assert.ok(existsSync(new URL(ref.slice(base.length), root)), `${ref} is missing`);
	}
});

test('Sayl scripts do not load lands or views from the site root', () => {
	for (const file of readdirSync(new URL('assets/', root)).filter(name => name.endsWith('.js'))) {
		const code = readFileSync(new URL(`assets/${file}`, root), 'utf8');
		assert.doesNotMatch(code, /["'`]\/?(?:lands|views)\//, file);
	}
});

test('every Sayl district has its terrain, plan and picture', () => {
	for (const id of ['nizwa', 'qurum', 'shams', 'muttrah', 'sur']) {
		for (const file of ['json', 'u16', 'outer.u16', 'cover', 'png', 'district.json'])
			assert.ok(existsSync(new URL(`lands/${id}.${file}`, root)), `${id}.${file}`);
		assert.ok(existsSync(new URL(`views/${id}.jpg`, root)), `${id}.jpg`);
	}
});

// Firebase labels extensions it does not know as text/html, and Sayl reads an
// HTML land file as "not found".
test('Sayl terrain files are served as binary', () => {
	const { headers } = JSON.parse(readFileSync(new URL('../firebase.json', import.meta.url), 'utf8')).hosting;
	const rule = headers.find(h => h.source === '/play/sayl/lands/*.@(u16|i16|cover)');
	assert.deepEqual(rule?.headers, [{ key: 'Content-Type', value: 'application/octet-stream' }]);
	for (const file of readdirSync(new URL('lands/', root)))
		assert.match(file, /\.(json|png|md|u16|i16|cover)$/, `${file} needs a Content-Type rule`);
});
