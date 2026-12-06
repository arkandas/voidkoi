import { dayDate, dayKey } from '@/lib/days';
import type { Day } from '@/modules/projects/lib/api-types';

/** How days read in Projects. Kept free of React so it can be tested directly. */

/** The reader's own today, which stage changes and log entries are dated with. */
export function today(): Day {
  return dayKey(new Date());
}

/** "Dec 5", with the year when it isn't this one. */
export function formatDay(day: Day, locale: string, now = new Date()): string {
  const date = dayDate(day);
  return new Intl.DateTimeFormat(locale, {
    day: 'numeric',
    month: 'short',
    ...(date.getFullYear() === now.getFullYear() ? {} : { year: 'numeric' }),
  }).format(date);
}

/** "Friday, Dec 4", for the heading of a day in a list of entries. */
export function formatWeekday(day: Day, locale: string, now = new Date()): string {
  const date = dayDate(day);
  const text = new Intl.DateTimeFormat(locale, {
    weekday: 'long',
    day: 'numeric',
    month: 'short',
    ...(date.getFullYear() === now.getFullYear() ? {} : { year: 'numeric' }),
  }).format(date);
  return text.charAt(0).toLocaleUpperCase(locale) + text.slice(1);
}

/** The day a moment falls on where the reader is. */
export function dayOfMoment(iso: string): Day {
  return dayKey(new Date(iso));
}
