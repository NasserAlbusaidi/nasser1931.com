// The journal editor at /journal/write. Unlock with the PIN, write in markdown
// with a live poster preview, link workouts, add images, then save a draft or
// publish: both are one commit on main (drafts carry draft: true and are not built).
import { micromark } from 'micromark';
import { gfm, gfmHtml } from 'micromark-extension-gfm';
import { hasVault, store, unlock, forget } from './vault';
import { GitHub, DIR, MEDIA, WORKOUTS, type FileChange } from './github';
import { labelFor, shortLabel, daysBetween, parseWorkoutUrl, workoutCard, toMarkdown, parseMarkdown as parseMd, postFile } from '../../lib/journal.mjs';
const parseMarkdown = (t: string) => parseMd(t) as { meta: Record<string, any>; body: string };

type Session = { id: string; date: string; sport: string; minutes: number; km: number | null; elev: number | null; indoor: boolean | null };
const root = document.querySelector<HTMLElement>('.je')!;
const data = JSON.parse(root.dataset.editor || '{}') as { recent: Session[]; workouts: Record<string, any>; races: { priority: string; name: string; date: string; start: string }[] };
const $ = <T extends Element = HTMLElement>(sel: string) => root.querySelector(sel) as unknown as T;
const field = (name: string) => root.querySelector(`[name="${name}"]`) as HTMLInputElement;
const views = ['setup', 'pin', 'list', 'editor'] as const;
const show = (v: (typeof views)[number]) => views.forEach((x) => ($(`[data-view="${x}"]`).hidden = x !== v));
const msg = (view: string, text: string) => ($(`[data-view="${view}"] .je-msg`).textContent = text);
const status = (html: string) => ($('.je-status').innerHTML = html);
const today = () => new Date(Date.now() + 4 * 3600000).toISOString().slice(0, 10);
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

let gh: GitHub | null = null;
let current: string | null = null; // repo path of the post being edited
const pendingImages = new Map<string, { base64: string; url: string }>(); // repo path -> data, until saved
const known: Record<string, any> = { ...data.workouts };
// Synced entries win (they carry the speed profile and splits); training.json only fills in new ones.
for (const s of data.recent) if (!known[s.id]) known[s.id] = { date: s.date, sport: s.sport, minutes: s.minutes, km: s.km == null ? null : Math.round(s.km * 10) / 10, elev: s.elev, indoor: s.indoor };

// ---------- Lock ----------

show(hasVault() ? 'pin' : 'setup');
root.addEventListener('click', async (e) => {
	const act = (e.target as HTMLElement).closest<HTMLElement>('[data-act]')?.dataset.act;
	if (!act) return;
	if (act === 'setup') {
		const token = field('token').value.trim(), pin = field('pin').value, pin2 = field('pin2').value;
		if (!/^\d{6,}$/.test(pin)) return msg('setup', 'PIN: at least 6 digits.');
		if (pin !== pin2) return msg('setup', 'PINs differ.');
		msg('setup', 'Checking the token…');
		try { await new GitHub(token).check(); } catch (err) { return msg('setup', String((err as Error).message)); }
		await store(token, pin);
		field('token').value = field('pin').value = field('pin2').value = '';
		open(token);
	} else if (act === 'unlock') {
		msg('pin', 'Unlocking…');
		try {
			const token = await unlock(field('unlock').value);
			field('unlock').value = '';
			if (!token) return msg('pin', 'Wrong PIN.');
			open(token);
		} catch { show('setup'); msg('setup', 'Ten wrong PINs: the token was wiped. Set it up again.'); }
	} else if (act === 'reset') { forget(); show('setup'); }
	else if (act === 'lock') { gh = null; show('pin'); msg('pin', ''); }
	else if (act === 'posts') showList();
	else if (act === 'new') { newPost(); show('editor'); setUrl('new'); }
	else if (act === 'edit') openPost((e.target as HTMLElement).closest<HTMLElement>('[data-path]')!.dataset.path!);
	else if (act === 'delete') confirmDelete((e.target as HTMLElement).closest<HTMLButtonElement>('[data-act]')!, (e.target as HTMLElement).closest<HTMLElement>('[data-path]')?.dataset.path ?? current);
	else if (act === 'draft') save(true);
	else if (act === 'publish') save(false);
	else if (act === 'workout') openPicker();
	else if (act === 'close') $<HTMLDialogElement>('.je-picker').close();
	else if (act === 'wurl') { const u = field('wurl').value.trim(); if (parseWorkoutUrl(u)) { insertBlock(`[${'Workout'}](${u})`); field('wurl').value = ''; $<HTMLDialogElement>('.je-picker').close(); } else field('wurl').focus(); }
	else if (act === 'image') field('image').click();
});
field('unlock').addEventListener('keydown', (e) => { if (e.key === 'Enter') ($('[data-act="unlock"]') as HTMLButtonElement).click(); });

async function open(token: string) {
	gh = new GitHub(token);
	const q = new URLSearchParams(location.search);
	const edit = q.get('edit');
	if (edit && /^[\w.-]+$/.test(edit)) return openPost(`${DIR}/${edit}.md`);
	if (q.has('new')) { newPost(); show('editor'); return; }
	showList();
}

// ---------- Posts ----------

const slugOf = (path: string) => path.split('/').pop()!.replace(/\.mdx?$/, '');
/** Keep the address bar on what is open, so a reload or a bookmark lands back here. */
function setUrl(mode: 'list' | 'new' | string) {
	const url = mode === 'list' ? location.pathname : mode === 'new' ? `${location.pathname}?new` : `${location.pathname}?edit=${encodeURIComponent(mode)}`;
	history.replaceState(null, '', url);
}
const fmtDay = (d: string) => (/^\d{4}-\d{2}-\d{2}$/.test(d) ? new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${d}T00:00:00Z`)) : d);

async function showList() {
	show('list');
	setUrl('list');
	current = null;
	const box = $('.je-posts');
	const note = (t: string) => ($('.je-status-list').innerHTML = t);
	note('Loading posts…');
	try {
		const files = await gh!.list();
		const posts = await Promise.all(files.map(async (f) => ({ path: f.path, ...parseMarkdown((await gh!.read(f.path)) ?? '') })));
		posts.sort((a, b) => String(b.meta.date).localeCompare(String(a.meta.date)) || b.path.localeCompare(a.path));
		const fresh = localStorage.getItem('np-journal-draft:new');
		note(posts.length ? '' : 'No posts yet.');
		box.innerHTML = (fresh ? `<li class="je-post unsaved" data-path=""><span class="je-num">+</span><div><strong>Unsaved new post</strong><small>Only in this browser</small></div><div class="je-acts"><button type="button" data-act="new">Continue</button></div></li>` : '')
			+ posts.map(({ path, meta }) => {
				const live = !meta.draft;
				const local = localStorage.getItem(`np-journal-draft:${path}`) ? ' · <em>unsaved changes here</em>' : '';
				return `<li class="je-post" data-path="${esc(path)}">
					<span class="je-num">${esc(shortLabel(meta.label || labelFor(meta.date || today())))}</span>
					<div><strong>${esc(meta.title || slugOf(path))}</strong><small><span class="je-state ${live ? 'live' : 'draft'}">${live ? 'Live' : 'Draft'}</span> ${esc(meta.label || '')} · ${esc(fmtDay(meta.date || ''))}${local}</small></div>
					<div class="je-acts">
						<button type="button" class="primary" data-act="edit">Edit</button>
						${live ? `<a href="/journal/${esc(slugOf(path))}" target="_blank" rel="noopener">View ↗</a>` : ''}
						<button type="button" class="je-danger" data-act="delete">Delete</button>
					</div>
				</li>`;
			}).join('');
	} catch (err) { note(`Could not list posts: ${esc((err as Error).message)}`); }
}

async function openPost(path: string) {
	show('editor');
	status('Loading…');
	const text = await gh!.read(path).catch(() => null);
	if (text == null) { showList(); return; }
	current = path;
	setUrl(slugOf(path));
	const local = localStorage.getItem(draftKey());
	if (local) return fill(JSON.parse(local), 'Restored unsaved changes for this post.');
	const parsed = parseMarkdown(text);
	fill(parsed, parsed.meta.draft ? 'Draft: not on the site yet.' : 'Published post.');
}

/** Two taps: the first arms the button for four seconds, the second deletes. */
const armed = new WeakMap<HTMLButtonElement, number>();
function confirmDelete(btn: HTMLButtonElement, path: string | null) {
	if (!path) return;
	if (!armed.has(btn)) {
		const label = btn.textContent;
		btn.textContent = 'Tap again to delete';
		btn.classList.add('armed');
		armed.set(btn, window.setTimeout(() => { btn.textContent = label; btn.classList.remove('armed'); armed.delete(btn); }, 4000));
		return;
	}
	clearTimeout(armed.get(btn)); armed.delete(btn);
	remove(path);
}
async function remove(path: string) {
	const slug = slugOf(path);
	const inList = !$('[data-view="list"]').hidden;
	const say = (t: string) => (inList ? ($('.je-status-list').innerHTML = t) : status(t));
	say('Deleting…');
	try {
		const text = await gh!.read(path);
		const title = text ? parseMarkdown(text).meta.title ?? slug : slug;
		// The post and the images saved with it (public/journal-media/<slug>/).
		const media = await gh!.files(`${MEDIA}/${slug}`);
		const url = await gh!.commit([{ path, remove: true }, ...media.map((f) => ({ path: f.path, remove: true }))], `Journal: delete "${title}"`);
		localStorage.removeItem(`np-journal-draft:${path}`);
		await showList();
		$('.je-status-list').innerHTML = `Deleted “${esc(String(title))}” (<a href="${esc(url)}" target="_blank" rel="noopener">commit</a>). Gone from the site in ~2 min.`;
	} catch (err) { say(`Delete failed: ${esc((err as Error).message)}`); }
}

const draftKey = () => `np-journal-draft:${current ?? 'new'}`;
function newPost() {
	current = null;
	const saved = localStorage.getItem(draftKey());
	if (saved) return fill(JSON.parse(saved), 'Restored your unsaved new post.');
	fill({ meta: { title: '', summary: '', date: today(), label: '', accent: 'red', tags: [] }, body: '' }, '');
}
function syncBar(draft: boolean) {
	($('.je-bar [data-act="delete"]') as HTMLButtonElement).hidden = !current;
	const view = $('[data-view-link]') as HTMLAnchorElement;
	view.hidden = !current || draft;
	if (current) view.href = `/journal/${slugOf(current)}`;
}
function fill({ meta, body }: { meta: any; body: string }, note: string) {
	field('title').value = meta.title ?? '';
	field('summary').value = meta.summary ?? '';
	field('date').value = meta.date ?? today();
	const auto = labelFor(field('date').value);
	field('label').value = meta.label && meta.label !== auto ? meta.label : '';
	(field('accent') as unknown as HTMLSelectElement).value = meta.accent ?? 'red';
	field('tags').value = (meta.tags ?? []).join(', ');
	field('body').value = body ?? '';
	status(note);
	syncBar(!!meta.draft);
	render();
}
function collect() {
	const date = field('date').value || today();
	return {
		meta: {
			title: field('title').value.trim(), summary: field('summary').value.trim(), date,
			label: field('label').value.trim() || labelFor(date),
			accent: (field('accent') as unknown as HTMLSelectElement).value,
			tags: field('tags').value.split(',').map((t) => t.trim()).filter(Boolean),
		},
		body: field('body').value,
	};
}

async function save(draft: boolean) {
	if (!gh) return;
	const { meta, body } = collect();
	if (!meta.title) return status('Needs a title.');
	if (!draft && !meta.summary) return status('Needs a summary before publishing.');
	const path = current ?? `${DIR}/${postFile(meta.date, meta.title)}`;
	const files: FileChange[] = [{ path, text: toMarkdown({ ...meta, draft }, body) }];
	// Images inserted since the last save.
	for (const [p, img] of pendingImages) if (body.includes(p.replace(/^public/, ''))) files.push({ path: p, base64: img.base64 });
	// Workout numbers for links in this post (public fields only), so cards render on the first deploy.
	const ids = [...body.matchAll(/https?:\/\/[^\s)]+/g)].map((m) => parseWorkoutUrl(m[0])).filter(Boolean) as { key: string }[];
	const add = ids.filter((p) => known[p.key] && JSON.stringify(data.workouts[p.key]) !== JSON.stringify(known[p.key]));
	if (add.length) {
		const raw = await gh.read(WORKOUTS);
		const json = raw ? JSON.parse(raw) : { workouts: {} };
		for (const p of add) json.workouts[p.key] = known[p.key];
		json.workouts = Object.fromEntries(Object.entries(json.workouts).sort());
		files.push({ path: WORKOUTS, text: JSON.stringify(json, null, '\t') + '\n' });
	}
	status(draft ? 'Saving draft…' : 'Publishing…');
	try {
		const url = await gh.commit(files, `${draft ? 'Journal draft' : 'Journal'}: ${meta.label}: ${meta.title}`);
		for (const p of add) data.workouts[p.key] = known[p.key];
		pendingImages.clear();
		localStorage.removeItem(draftKey());
		current = path;
		localStorage.removeItem(draftKey());
		setUrl(slugOf(path));
		syncBar(draft);
		const live = `/journal/${slugOf(path)}`;
		status(draft ? `Draft saved (<a href="${esc(url)}" target="_blank" rel="noopener">commit</a>). Not on the site.` : `Published (<a href="${esc(url)}" target="_blank" rel="noopener">commit</a>). Live in ~2 min at <a href="${live}">${live}</a>.`);
	} catch (err) { status(`Save failed: ${esc((err as Error).message)}. Your text is kept in this browser.`); }
}

// ---------- Writing tools ----------

const ta = () => field('body') as unknown as HTMLTextAreaElement;
function wrap(before: string, after = before, placeholder = 'text') {
	const t = ta(), { selectionStart: s, selectionEnd: e, value } = t;
	const sel = value.slice(s, e) || placeholder;
	t.setRangeText(before + sel + after, s, e, 'end');
	t.setSelectionRange(s + before.length, s + before.length + sel.length);
	t.focus(); changed();
}
function prefixLines(prefix: string) {
	const t = ta(); const s = t.value.lastIndexOf('\n', t.selectionStart - 1) + 1; const e = t.selectionEnd;
	const block = t.value.slice(s, e) || 'text';
	t.setRangeText(block.split('\n').map((l) => prefix + l).join('\n'), s, e, 'end'); t.focus(); changed();
}
function insertBlock(md: string) {
	const t = ta(); const pos = t.selectionEnd; const v = t.value;
	const pre = pos === 0 || v.slice(0, pos).endsWith('\n\n') ? '' : v.slice(0, pos).endsWith('\n') ? '\n' : '\n\n';
	const post = v.slice(pos).startsWith('\n\n') ? '' : '\n\n';
	t.setRangeText(pre + md + post, pos, pos, 'end'); t.focus(); changed();
}
const TOOLS: Record<string, () => void> = {
	h2: () => prefixLines('## '), bold: () => wrap('**'), italic: () => wrap('*'), quote: () => prefixLines('> '), list: () => prefixLines('- '),
	link: () => { const url = prompt('Link to'); if (url) wrap('[', `](${url})`, 'link text'); },
	number: () => insertBlock('<p class="j-number"><strong>7.9 km</strong>run in the last 30 days</p>'),
	table: () => insertBlock('| | This week |\n|---|---|\n| Swim | 0 km |\n| Bike | 0 h, 0 km |\n| Run | 0 runs, 0 km |\n| Weight | 0 kg |'),
	hr: () => insertBlock('---'),
};
$('.je-tools').addEventListener('click', (e) => { const k = (e.target as HTMLElement).closest<HTMLElement>('[data-md]')?.dataset.md; if (k) TOOLS[k](); });
ta().addEventListener('keydown', (e) => {
	if (!(e.metaKey || e.ctrlKey)) return;
	if (e.key === 'b') { e.preventDefault(); TOOLS.bold(); } else if (e.key === 'i') { e.preventDefault(); TOOLS.italic(); } else if (e.key === 's') { e.preventDefault(); save(true); }
});

const SPORT = { bike: 'Ride', run: 'Run', swim: 'Swim', strength: 'Strength' } as Record<string, string>;
const dayName = (d: string) => new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' }).format(new Date(`${d}T00:00:00Z`));
function openPicker() {
	const list = $('.je-sessions');
	list.innerHTML = data.recent.length
		? data.recent.map((s) => `<li><button type="button" data-id="${esc(s.id)}">${SPORT[s.sport] ?? 'Workout'}, ${dayName(s.date)}<span>${s.minutes} min${s.km ? ` · ${Math.round(s.km * 10) / 10} km` : ''}${s.indoor ? ' · indoors' : ''}</span></button></li>`).join('')
		: '<li>No synced sessions with ids yet (they arrive with the next training sync). Paste a link below.</li>';
	$<HTMLDialogElement>('.je-picker').showModal();
}
$('.je-sessions').addEventListener('click', (e) => {
	const id = (e.target as HTMLElement).closest<HTMLElement>('[data-id]')?.dataset.id;
	const s = data.recent.find((x) => x.id === id);
	if (!s) return;
	insertBlock(`[${SPORT[s.sport] ?? 'Workout'}, ${dayName(s.date)}](https://intervals.icu/activities/${s.id})`);
	$<HTMLDialogElement>('.je-picker').close();
});

field('image').addEventListener('change', async () => {
	const file = (field('image') as HTMLInputElement).files?.[0];
	if (!file) return;
	const img = await shrink(file, 2000);
	const slug = postFile(field('date').value || today(), field('title').value).replace(/\.md$/, '');
	const name = file.name.replace(/\.[^.]+$/, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 40) || 'image';
	const path = `${MEDIA}/${slug}/${name}.jpg`;
	pendingImages.set(path, img);
	const alt = prompt('Describe the image (alt text)') || '';
	insertBlock(`![${alt.replace(/[\[\]]/g, '')}](${path.replace(/^public/, '')})`);
	(field('image') as HTMLInputElement).value = '';
});
/** Re-encode to JPEG (max side px): drops EXIF/GPS and keeps the repo small. */
async function shrink(file: File, max: number) {
	const bmp = await createImageBitmap(file);
	const k = Math.min(1, max / Math.max(bmp.width, bmp.height));
	const c = document.createElement('canvas'); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
	c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height);
	const blob: Blob = await new Promise((r) => c.toBlob((b) => r(b!), 'image/jpeg', 0.86));
	const base64 = await new Promise<string>((r) => { const fr = new FileReader(); fr.onload = () => r(String(fr.result).split(',')[1]); fr.readAsDataURL(blob); });
	return { base64, url: URL.createObjectURL(blob) };
}

// ---------- Preview + autosave ----------

let timer = 0;
function changed() { clearTimeout(timer); timer = window.setTimeout(() => { render(); localStorage.setItem(draftKey(), JSON.stringify(collect())); }, 250); }
root.addEventListener('input', (e) => { if ((e.target as HTMLElement).closest('.je-meta, .je-panes')) changed(); });

function render() {
	const { meta, body } = collect();
	const html = micromark(body, { allowDangerousHtml: true, extensions: [gfm()], htmlExtensions: [gfmHtml()] });
	const box = document.createElement('div');
	box.innerHTML = html;
	box.querySelectorAll('p').forEach((p) => {
		const a = p.querySelector('a');
		if (!a || p.children.length !== 1 || p.textContent!.trim() !== a.textContent!.trim()) return;
		const parsed = parseWorkoutUrl(a.getAttribute('href') || '');
		if (!parsed) return;
		const label = a.textContent!.trim();
		p.outerHTML = workoutCard({ url: a.getAttribute('href')!, title: label && !/^https?:/.test(label) ? label : '', w: known[parsed.key] });
	});
	box.querySelectorAll('img').forEach((img) => { const p = `public${img.getAttribute('src')}`; const pending = pendingImages.get(p); if (pending) img.src = pending.url; });
	const facts = data.races.map((r) => `<li class="${r.priority === 'A' ? 'a' : 'b'}"><strong>${daysBetween(meta.date, r.date, r.start)}</strong>days to ${esc(r.name.replace(r.priority === 'B' ? 'IRONMAN ' : '', ''))}</li>`).join('');
	$('.je-preview').innerHTML = `<header class="j-post-head"><p class="j-post-tag ${meta.accent !== 'red' ? `accent-${meta.accent}` : ''}" aria-hidden="true">${esc(shortLabel(meta.label))}</p><div class="j-post-title"><p class="j-label">${esc(meta.label)} · ${esc(meta.date)}</p><h1>${esc(meta.title || 'Title')}</h1><p class="j-summary">${esc(meta.summary || 'Summary')}</p><ul class="j-facts">${facts}</ul></div></header><div class="j-prose">${box.innerHTML}</div>`;
}
