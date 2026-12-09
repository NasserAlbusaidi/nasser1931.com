// Pure helpers for /journal. Posts are labelled "Week 0", "Prep 1".."Prep 4",
// then "Week N of 48" from 3 January 2027.

/** Short tag for a label: "Week 0" -> "0", "Prep 2" -> "P2", "Week 12 of 48" -> "12". */
export function shortLabel(label) {
	const prep = /^Prep\s+(\d+)/i.exec(label);
	if (prep) return `P${prep[1]}`;
	const week = /^Week\s+(\d+)/i.exec(label);
	return week ? week[1] : label;
}

/** Whole days from a post's date (Muscat midnight) to a race's gun time. */
export function daysBetween(date, raceDate, start = '06:30') {
	const from = Date.parse(`${date}T00:00:00+04:00`);
	const to = Date.parse(`${raceDate}T${start}:00+04:00`);
	return Math.max(0, Math.floor((to - from) / 86400000));
}

/** ISO yyyy-mm-dd of a Date, in UTC (content dates are date-only). */
export const isoDay = (d) => d.toISOString().slice(0, 10);
