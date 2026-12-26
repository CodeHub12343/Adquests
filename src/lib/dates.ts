/** Months count from 1, the way people say them. */
export type Birthday = { year: number; month: number; day: number };

export const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());

export const addDays = (d: Date, days: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + days, d.getHours(), d.getMinutes(), d.getSeconds());

/** Whole calendar days between two moments. Rounding absorbs the hour lost or gained when clocks change. */
export const daysBetween = (from: Date, to: Date) => Math.round((startOfDay(to).getTime() - startOfDay(from).getTime()) / 86_400_000);

export const sameMonth = (a: Date, b: Date) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth();

const format = (options: Intl.DateTimeFormatOptions) => {
  const formatter = new Intl.DateTimeFormat('en-US', options);
  return (d: Date) => formatter.format(d);
};

export const weekday = format({ weekday: 'long' });
export const monthName = format({ month: 'long' });
export const monthAndDay = format({ month: 'long', day: 'numeric' });
const clock = format({ hour: 'numeric', minute: '2-digit' });
/** "9:12 am" */
export const timeOfDay = (d: Date) => clock(d).toLowerCase();

/** The way people say a recent day: Today, Yesterday, Friday, December 3. */
export function dayName(d: Date, now: Date): string {
  const ago = daysBetween(d, now);
  if (ago === 0) return 'Today';
  if (ago === 1) return 'Yesterday';
  return ago > 1 && ago < 7 ? weekday(d) : monthAndDay(d);
}

export const dayAndTime = (d: Date, now: Date) => `${dayName(d, now)}, ${clock(d).toLowerCase()}`;

/** The same, inside a sentence: "today at 9:12 am". */
export function whenSaid(d: Date, now: Date): string {
  const day = dayName(d, now);
  return `${daysBetween(d, now) < 2 ? day.toLowerCase() : `on ${day}`} at ${clock(d).toLowerCase()}`;
}

/** Skips Saturdays and Sundays. Public holidays differ by country, so the payment provider handles those. */
export function addWorkingDays(d: Date, days: number): Date {
  let day = d;
  for (let left = days; left > 0; ) {
    day = addDays(day, 1);
    if (day.getDay() % 6 !== 0) left--;
  }
  return day;
}

export const birthdayWords = ({ year, month, day }: Birthday) => `${monthAndDay(new Date(year, month - 1, day))}, ${year}`;

/** A calendar day like 2027-01-11, in the person's own time zone. These sort in date order as plain text. */
export const toDay = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export function fromDay(day: string): Date {
  const [year = 0, month = 1, date = 1] = day.split('-').map(Number);
  return new Date(year, month - 1, date, 12);
}

/** A calendar month like 2026-12. */
export const toMonth = (d: Date) => toDay(d).slice(0, 7);
