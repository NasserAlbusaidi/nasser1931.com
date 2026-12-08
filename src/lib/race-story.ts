// The build-up on /races: the ladder of races by distance. Pure, so the rules are tested
// without the race data.
import type { Race } from './races';

const DAY = 86400000;
const days = (from: string, to: string) => Math.round((Date.parse(to) - Date.parse(from)) / DAY);
const round1 = (value: number) => Math.round(value * 10) / 10;

/** Kilometres per leg, from each split's recorded `km`; transitions and legs without one are left out. */
export const legKm = (race: Race) => race.splits.filter(split => split.km && !/^T\d$/i.test(split.leg))
  .map(split => ({ leg: split.leg, km: split.km as number }));

export const kmRaced = (race: Race) => round1(legKm(race).reduce((sum, leg) => sum + leg.km, 0));

export const gapLabel = (count: number) => count < 14
  ? `${count} ${count === 1 ? 'day' : 'days'} later`
  : `${Math.round(count / 7)} weeks later`;

/** Oldest first, one rung per race with a recorded distance, each with the time since the one before. */
export const ladder = (list: Race[]) => list.filter(race => kmRaced(race) > 0)
  .slice().sort((a, b) => a.date.localeCompare(b.date))
  .map((race, index, rungs) => ({ race, km: kmRaced(race), legs: legKm(race),
    gap: index ? gapLabel(days(rungs[index - 1].date, race.date)) : null }));
