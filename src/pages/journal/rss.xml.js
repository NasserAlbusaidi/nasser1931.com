import rss from '@astrojs/rss';
import { getCollection } from 'astro:content';

export async function GET(context) {
	const entries = await getCollection('journal', ({ data }) => !data.draft);
	return rss({
		title: 'Nasser 1931 — Journal',
		description: 'The road to IRONMAN Oman, one week at a time.',
		site: context.site,
		trailingSlash: false,
		items: entries
			.map((entry) => ({
				title: `${entry.data.label}: ${entry.data.title}`,
				pubDate: entry.data.date,
				description: entry.data.summary,
				link: `/journal/${entry.id}`,
				categories: ['journal', ...(entry.data.tags ?? [])],
			}))
			.sort((a, b) => b.pubDate.valueOf() - a.pubDate.valueOf()),
	});
}
