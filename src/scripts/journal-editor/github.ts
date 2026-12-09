// Minimal GitHub client for the journal editor. Every save is one commit on
// main (post + any images + workout numbers); the site's deploy workflow ships it.
const REPO = 'NasserAlbusaidi/nasser1931.com';
const BRANCH = 'main';
export const DIR = 'src/content/journal';
export const MEDIA = 'public/journal-media';
export const WORKOUTS = 'src/data/journal-workouts.json';

const b64ToUtf8 = (s: string) => new TextDecoder().decode(Uint8Array.from(atob(s.replace(/\n/g, '')), (c) => c.charCodeAt(0)));

export type FileChange = { path: string; text?: string; base64?: string; remove?: boolean };

export class GitHub {
	constructor(private token: string) {}
	private async call(path: string, init: RequestInit = {}) {
		// No trailing slash: /repos/o/r/ is a 400 with no CORS headers, which the browser reports as "Failed to fetch".
		const res = await fetch(`https://api.github.com/repos/${REPO}${path ? `/${path}` : ''}`, {
			...init,
			cache: 'no-store',
			headers: { Authorization: `Bearer ${this.token}`, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', ...(init.headers || {}) },
		});
		if (res.status === 404) return null;
		if (!res.ok) throw new Error(`GitHub ${res.status}: ${(await res.text()).slice(0, 200)}`);
		return res.json();
	}
	/** Throws unless the token can push to the repo. */
	async check() {
		const r = await this.call('');
		if (!r) throw new Error('Token cannot see the repo');
		if (!r.permissions?.push) throw new Error('Token cannot write to the repo');
	}
	async list(): Promise<{ name: string; path: string }[]> {
		const r = await this.call(`contents/${DIR}?ref=${BRANCH}`);
		return (r || []).filter((f: any) => /\.mdx?$/.test(f.name)).sort((a: any, b: any) => b.name.localeCompare(a.name));
	}
	/** Files directly under a folder ([] if it does not exist). */
	async files(dir: string): Promise<{ name: string; path: string }[]> {
		const r = await this.call(`contents/${dir}?ref=${BRANCH}`);
		return Array.isArray(r) ? r.filter((f: any) => f.type === 'file') : [];
	}
	async read(path: string): Promise<string | null> {
		const r = await this.call(`contents/${path}?ref=${BRANCH}`);
		return r ? b64ToUtf8(r.content) : null;
	}
	/** One commit on main with every change in it. Returns the commit URL. */
	async commit(files: FileChange[], message: string) {
		const ref = await this.call(`git/ref/heads/${BRANCH}`);
		const head = ref.object.sha as string;
		const base = await this.call(`git/commits/${head}`);
		const tree: any[] = [];
		for (const f of files) {
			if (f.remove) tree.push({ path: f.path, mode: '100644', type: 'blob', sha: null });
			else if (f.base64 != null) {
				const blob = await this.call('git/blobs', { method: 'POST', body: JSON.stringify({ content: f.base64, encoding: 'base64' }) });
				tree.push({ path: f.path, mode: '100644', type: 'blob', sha: blob.sha });
			} else tree.push({ path: f.path, mode: '100644', type: 'blob', content: f.text ?? '' });
		}
		const t = await this.call('git/trees', { method: 'POST', body: JSON.stringify({ base_tree: base.tree.sha, tree }) });
		const c = await this.call('git/commits', { method: 'POST', body: JSON.stringify({ message, tree: t.sha, parents: [head] }) });
		await this.call(`git/refs/heads/${BRANCH}`, { method: 'PATCH', body: JSON.stringify({ sha: c.sha }) });
		return c.html_url as string;
	}
}
