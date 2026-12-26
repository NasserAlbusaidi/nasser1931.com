import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

const stupidshit = defineCollection({
	loader: glob({ base: './src/content/stupidshit', pattern: '**/*.{md,mdx}' }),
	schema: z.object({
		title: z.string(),
		summary: z.string(),
		date: z.coerce.date(),
		tags: z.array(z.string()).optional(),
		notion_id: z.string().optional(),
		// A playable toy: its HTML file (or folder) under public/play/ and a 16:10 cover screenshot beside it.
		play: z.string().startsWith('/play/').optional(),
		// Replaces the default line beside the Play button, for a toy with its own requirements.
		play_note: z.string().optional(),
		cover: z.string().startsWith('/play/').optional(),
		cover_alt: z.string().optional(),
	}),
});

// Night-sky photos. Each entry is src/content/sky/<slug>/index.md beside its
// photo.jpg, written by `npm run add-photo`. Exposure values describe one frame.
const sky = defineCollection({
	loader: glob({ base: './src/content/sky', pattern: '*/index.md' }),
	schema: ({ image }) => z.object({
		title: z.string(),
		date: z.coerce.date(),
		location: z.string(),
		photo: image(),
		alt: z.string(),
		camera: z.string().optional(),
		lens: z.string().optional(),
		exposure: z.object({
			seconds: z.number().positive(),
			aperture: z.number().positive(),
			iso: z.number().int().positive(),
			focal_mm: z.number().positive(),
		}).partial().optional(),
		// A frame count, or "unknown" for a stack whose count was not recorded.
		stack: z.union([z.number().int().min(2), z.literal('unknown')]).optional(),
		// A timelapse.mp4 beside index.md, its first frame as the poster, and the
		// number of source frames it was built from.
		timelapse: z.object({
			poster: image(),
			frames: z.number().int().min(2),
		}).optional(),
	}),
});

// The road to IRONMAN Oman, one post a week. Public rule (owner, 8-9 Dec 2026):
// weekly totals, races, countdowns, test results and the scale-weight number.
// Never heart rate, HRV, sleep, power zones, nutrition, medication, injury detail or locations.
const journal = defineCollection({
	loader: glob({ base: './src/content/journal', pattern: '**/*.{md,mdx}' }),
	schema: z.object({
		title: z.string(),
		summary: z.string(),
		date: z.coerce.date(),
		// "Week 0", "Prep 1".."Prep 4", then "Week N of 48" from 3 Jan 2027.
		label: z.string(),
		tags: z.array(z.string()).optional(),
		// Drafts are committed from the editor at /journal/write but never built into a page.
		draft: z.boolean().optional(),
		// Colour of the post's big week numeral.
		accent: z.enum(['red', 'blue', 'ink']).optional(),
	}),
});

export const collections = { stupidshit, sky, journal };
