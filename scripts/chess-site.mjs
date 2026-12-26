// Copies the built chess page, and only the files it uses, into the Worker that serves chess.nasser1931.com.
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const dist = `${root}dist/`;
const site = `${root}chess-worker/site/`;
const page = `${dist}play/chess/index.html`;

rmSync(site, { recursive: true, force: true });
mkdirSync(`${site}_astro`, { recursive: true });

if (!existsSync(page)) {
	console.log('No build found, so only the rooms will run. Run `npm run build` first to include the page.');
	process.exit();
}

const html = readFileSync(page, 'utf8')
	.replaceAll('https://nasser1931.com/play/chess"', 'https://chess.nasser1931.com/"')
	// The other links redirect to the main site, but the root of this address is the chess page.
	.replaceAll('href="/"', 'href="https://nasser1931.com/"');
writeFileSync(`${site}index.html`, html);
writeFileSync(`${site}_headers`, '/_astro/*\n  Cache-Control: public, max-age=31536000, immutable\n');
for (const icon of ['favicon.ico', 'favicon.svg']) copyFileSync(dist + icon, site + icon);

const built = readdirSync(`${dist}_astro`);
const used = new Set();
const follow = (text) => {
	for (const name of built) {
		if (used.has(name) || !text.includes(name)) continue;
		used.add(name);
		copyFileSync(`${dist}_astro/${name}`, `${site}_astro/${name}`);
		if (/\.(js|css)$/.test(name)) follow(readFileSync(`${dist}_astro/${name}`, 'utf8'));
	}
};
follow(html);
console.log(`chess.nasser1931.com: the page and ${used.size} files`);
