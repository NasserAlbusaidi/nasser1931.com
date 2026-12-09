// Remark plugin for /journal posts: a paragraph that is only a link to an
// intervals.icu or Strava activity becomes a workout card. Card data comes from
// src/data/journal-workouts.json (written by scripts/sync-journal-workouts.mjs);
// a link with no data yet still renders as a card, just without the numbers.
import fs from 'node:fs';
import path from 'node:path';
import { visit } from 'unist-util-visit';
import { parseWorkoutUrl, workoutCard } from './journal.mjs';

const DATA = path.resolve('src/data/journal-workouts.json');
const load = () => { try { return JSON.parse(fs.readFileSync(DATA, 'utf8')).workouts ?? {}; } catch { return {}; } };
const text = (node) => (node.children || []).map((c) => (c.type === 'text' ? c.value : text(c))).join('').trim();

export default function remarkWorkout() {
	return (tree, file) => {
		const where = String(file.path || file.history?.[0] || '');
		if (!/[\\/]content[\\/]journal[\\/]/.test(where)) return;
		const workouts = load();
		visit(tree, 'paragraph', (node, index, parent) => {
			const kids = node.children.filter((c) => !(c.type === 'text' && !c.value.trim()));
			if (kids.length !== 1 || kids[0].type !== 'link' || !parent) return;
			const link = kids[0];
			const parsed = parseWorkoutUrl(link.url);
			if (!parsed) return;
			const label = text(link);
			const title = label && label !== link.url && !/^https?:/.test(label) ? label : '';
			parent.children[index] = { type: 'html', value: workoutCard({ url: link.url, title, w: workouts[parsed.key] }) };
		});
	};
}
