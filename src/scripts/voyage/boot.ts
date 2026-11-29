import type { Payload } from '../orrery/types';
import type { Voyage } from './stage';

// Everything here runs before three.js is requested. The voyage is desktop-only and dark-only: on a phone there
// is no room beside the headings, and in the light theme planets on lunar gray would read as stickers.
const DESKTOP = '(min-width: 901px)';
const NEAR_VIEWPORT = '600px';

const wantsStill = () =>
  matchMedia('(prefers-reduced-motion: reduce)').matches || !!(navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;

const whenIdle = (run: () => void) => ('requestIdleCallback' in window ? requestIdleCallback(run, { timeout: 2000 }) : setTimeout(run, 0));

export function mountVoyage() {
  const layer = document.querySelector<HTMLElement>('[data-voyage]');
  const data = document.querySelector('[data-orrery-data]');
  const content = document.querySelector<HTMLElement>('.home-content');
  if (!layer || !data || !content || wantsStill()) return;
  let payload: Payload;
  try {
    payload = JSON.parse(data.textContent!);
  } catch (error) {
    console.error('Voyage: could not read the section data; keeping the still markers.', error);
    return;
  }

  const root = document.documentElement;
  const desktop = matchMedia(DESKTOP);
  let voyage: Voyage | null = null;
  let loading = false;
  let failed = false;
  let near = false;
  const wanted = () => desktop.matches && !root.classList.contains('light') && !failed;
  // The class gives each section its room for a planet and hides the still markers, so it is only set while a
  // started voyage is showing; every fallback is the page as it was.
  const sync = () => {
    const on = wanted();
    root.classList.toggle('voyage-live', on && !!voyage);
    voyage?.setActive(on);
    if (on && near && !voyage && !loading) void load();
  };
  const load = async () => {
    loading = true;
    try {
      const { startVoyage } = await import('./stage');
      voyage = await startVoyage(layer, content, payload, () => {
        failed = true;
        sync();
      });
    } catch (error) {
      failed = true;
      console.error('Voyage: could not start the 3D view; keeping the still markers.', error);
    }
    loading = false;
    sync();
  };
  const watch = () => {
    const seen = new IntersectionObserver((entries) => {
      if (!entries.some((entry) => entry.isIntersecting)) return;
      seen.disconnect();
      near = true;
      sync();
    }, { rootMargin: NEAR_VIEWPORT });
    seen.observe(content);
  };
  desktop.addEventListener('change', sync);
  // The theme toggle flips html.light and html.dark; a class this script sets itself changes nothing here.
  new MutationObserver(sync).observe(root, { attributes: true, attributeFilter: ['class'] });
  // After the hero's poster (the LCP element) has loaded and painted.
  if (document.readyState === 'complete') whenIdle(watch);
  else addEventListener('load', () => whenIdle(watch), { once: true });
}
