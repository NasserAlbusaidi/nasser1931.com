// The GitHub token never leaves this browser: it is stored in localStorage
// encrypted with AES-GCM under a key derived from the PIN (PBKDF2-SHA256,
// 600k iterations). Ten wrong PINs in a row wipe it.
const KEY = 'np-journal-vault';
const FAILS = 'np-journal-fails';
const enc = new TextEncoder();
const dec = new TextDecoder();
const b64 = (u: Uint8Array) => btoa(String.fromCharCode(...u));
const unb64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

async function keyFrom(pin: string, salt: Uint8Array) {
	const base = await crypto.subtle.importKey('raw', enc.encode(pin), 'PBKDF2', false, ['deriveKey']);
	return crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: 600_000, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}

export const hasVault = () => !!localStorage.getItem(KEY);
export const forget = () => { localStorage.removeItem(KEY); localStorage.removeItem(FAILS); };

export async function store(token: string, pin: string) {
	const salt = crypto.getRandomValues(new Uint8Array(16));
	const iv = crypto.getRandomValues(new Uint8Array(12));
	const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await keyFrom(pin, salt), enc.encode(token)));
	localStorage.setItem(KEY, JSON.stringify({ v: 1, salt: b64(salt), iv: b64(iv), ct: b64(ct) }));
	localStorage.removeItem(FAILS);
}

/** The token, or null for a wrong PIN. Throws "wiped" after ten wrong PINs. */
export async function unlock(pin: string): Promise<string | null> {
	const raw = localStorage.getItem(KEY);
	if (!raw) return null;
	const { salt, iv, ct } = JSON.parse(raw);
	try {
		const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(iv) }, await keyFrom(pin, unb64(salt)), unb64(ct));
		localStorage.removeItem(FAILS);
		return dec.decode(pt);
	} catch {
		const fails = Number(localStorage.getItem(FAILS) || 0) + 1;
		if (fails >= 10) { forget(); throw new Error('wiped'); }
		localStorage.setItem(FAILS, String(fails));
		return null;
	}
}
