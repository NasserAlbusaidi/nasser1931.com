// Pure rules behind the homepage scroll voyage: which body the camera is on, or flying between,
// for a scroll position. No imports, so `node --test` can load it as is.

/** A planet's room above its section heading, in page pixels. */
export type Band = { top: number; bottom: number };
/**
 * `from` and `to` index the bands; they are equal while the camera holds on a body. `t` runs 0 to 1, eased,
 * through a flight. `shiftY` is how far below the viewport's middle the body is drawn, in pixels.
 */
export type Pose = { from: number; to: number; t: number; shiftY: number };

/** A band arrives when its centre comes up to this share of the viewport's height, and leaves at the second. */
export const ARRIVE_AT = 0.65;
export const LEAVE_AT = 0.3;
/** Above 1, a flight's progress is held back early and spent late (progress is raised to this power). */
export const FLIGHT_LATENESS = 2.5;
/** Camera speed, in scene units a second, at which the stars are fully streaked. */
export const STREAK_FULL_SPEED = 40;

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const ease = (t: number) => {
  const x = clamp01(t);
  return x * x * (3 - 2 * x);
};
const centre = (band: Band) => (band.top + band.bottom) / 2;

/**
 * Where the camera is for a scroll position. While a band is between the arrive and leave lines, and before the
 * first or after the last, the body is held and drawn level with its band, so it moves with the page and stays
 * beside its heading, never over the cards. In between, the camera flies to the next body.
 */
export const voyagePose = (scrollY: number, viewportH: number, bands: Band[]): Pose | null => {
  if (!bands.length) return null;
  const arrive = (i: number) => centre(bands[i]) - ARRIVE_AT * viewportH;
  const leave = (i: number) => centre(bands[i]) - LEAVE_AT * viewportH;
  const held = (i: number): Pose => ({ from: i, to: i, t: 0, shiftY: centre(bands[i]) - scrollY - viewportH / 2 });

  let last = -1;
  for (let i = 0; i < bands.length; i++) if (scrollY >= arrive(i)) last = i;
  if (last < 0) return held(0);
  if (scrollY <= leave(last) || last === bands.length - 1) return held(last);
  // Past the leave line of `last` but short of the next arrive line, so this flight has a positive length.
  // Weighted late: the cards of a long section hide the screen, and the rush belongs to the empty band coming up.
  const t = ease(((scrollY - leave(last)) / (arrive(last + 1) - leave(last))) ** FLIGHT_LATENESS);
  const shiftY = ((LEAVE_AT - 0.5) + ((ARRIVE_AT - LEAVE_AT) * t)) * viewportH;
  return { from: last, to: last + 1, t, shiftY };
};

/**
 * How strongly the layer shows: it fades in over the last half screen of the hero, and out as the sky photo at
 * `end` comes up from the bottom edge to the middle of the screen.
 */
export const voyageOpacity = (scrollY: number, viewportH: number, start: number, end: number) => {
  const half = viewportH / 2;
  return Math.min(clamp01((scrollY - (start - half)) / half), clamp01((end - half - scrollY) / half));
};

/** How far the stars streak, 0 to 1, for the camera's speed: a still camera leaves them as points. */
export const streakAmount = (speed: number) => (Number.isFinite(speed) ? clamp01(speed / STREAK_FULL_SPEED) : 0);
