// @ts-check

import { defineConfig } from 'astro/config';
import mdx from '@astrojs/mdx';
import sitemap from '@astrojs/sitemap';
import tailwindcss from '@tailwindcss/vite';
import remarkWorkout from './src/lib/remark-workout.mjs';

// https://astro.build/config
export default defineConfig({
  site: 'https://nasser1931.com',
  // Firebase serves clean URLs without a trailing slash (firebase.json), so
  // canonical and sitemap URLs must match or every one of them is a 301.
  trailingSlash: 'never',
  // The hidden room stays out of the sitemap; its page also asks not to be indexed.
  // Journal posts: a paragraph that is only an intervals.icu or Strava activity link becomes a workout card.
  markdown: { remarkPlugins: [remarkWorkout] },
  integrations: [mdx(), sitemap({ filter: (page) => !['/pluto', '/journal/write'].includes(new URL(page).pathname) })],
  vite: {
    plugins: [tailwindcss()],
  },
});
