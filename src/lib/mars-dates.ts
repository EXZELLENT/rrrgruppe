// Earth–Mars distances ahead, calculated from JPL's approximate elements (see ephemeris.ts).
import { earthMars } from './ephemeris';
const DAY = 86400000;
const noon = (d: Date) => new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), 12));

/** One value every two weeks, for a year from the given day. */
export const ahead = (from: Date, n = 26, step = 14) =>
  Array.from({ length: n }, (_, i) => { const date = new Date(noon(from).getTime() + i * step * DAY); return { date, km: earthMars(date).km }; });

/** The next day on which Earth and Mars are closest to each other. */
export function nextApproach(from: Date) {
  const start = noon(from).getTime();
  const km = (i: number) => earthMars(new Date(start + i * DAY)).km;
  let i = 1;
  while (i < 900 && !(km(i) < km(i - 1) && km(i) <= km(i + 1))) i++;
  return { date: new Date(start + i * DAY), km: km(i) };
}
