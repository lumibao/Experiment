/**
 * Calendar math for the anniversary. Everything is computed from the device's
 * local calendar date (year, month, day) and never from a fixed day count, so
 * results stay correct across months, leap years, and DST changes.
 */

export const ANNIVERSARY = { year: 2024, month: 2, day: 25 } as const; // month is 1-based

export interface CalendarDate {
  y: number;
  m: number; // 1-12
  d: number; // 1-31
}

export interface Duration {
  years: number;
  months: number;
  days: number;
}

export function localDate(date: Date): CalendarDate {
  return { y: date.getFullYear(), m: date.getMonth() + 1, d: date.getDate() };
}

export const anniversaryDate: CalendarDate = { y: ANNIVERSARY.year, m: ANNIVERSARY.month, d: ANNIVERSARY.day };

/** Whole days from `a` to `b` (b - a). Uses UTC midnights, so DST cannot shift the count. */
export function daysBetween(a: CalendarDate, b: CalendarDate): number {
  const ms = Date.UTC(b.y, b.m - 1, b.d) - Date.UTC(a.y, a.m - 1, a.d);
  return Math.round(ms / 86_400_000);
}

export function daysInMonth(y: number, m: number): number {
  // Day 0 of the next month is the last day of month m (1-based).
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}

/** Calendar difference from `from` to `to` (to >= from), in years, months, and days. */
export function diffYMD(from: CalendarDate, to: CalendarDate): Duration {
  let years = to.y - from.y;
  let months = to.m - from.m;
  let days = to.d - from.d;
  // Borrow whole months from the months before `to` until days is non-negative.
  let cy = to.y;
  let cm = to.m;
  while (days < 0) {
    cm -= 1;
    if (cm === 0) {
      cm = 12;
      cy -= 1;
    }
    days += daysInMonth(cy, cm);
    months -= 1;
  }
  if (months < 0) {
    months += 12;
    years -= 1;
  }
  return { years, months, days };
}

export interface AnniversaryInfo {
  today: CalendarDate;
  /** Days since the anniversary (negative only if the date is before it). */
  totalDays: number;
  /** Years, months, and days since the anniversary. */
  since: Duration;
  /** True on the anniversary itself. */
  isToday: boolean;
  /** The next February 25 that is after today (next year if today is the anniversary or past it). */
  nextDate: CalendarDate;
  /** Days until the next anniversary (not counting today). */
  daysToNext: number;
  /** Months, and days, until the next anniversary. */
  untilNext: Duration;
}

export function anniversaryInfo(now: Date = new Date()): AnniversaryInfo {
  const today = localDate(now);
  const totalDays = daysBetween(anniversaryDate, today);
  const isToday = today.m === anniversaryDate.m && today.d === anniversaryDate.d && today.y >= anniversaryDate.y;
  const thisYear: CalendarDate = { y: today.y, m: anniversaryDate.m, d: anniversaryDate.d };
  const nextDate = daysBetween(today, thisYear) > 0 ? thisYear : { ...thisYear, y: today.y + 1 };
  return {
    today,
    totalDays,
    since: totalDays >= 0 ? diffYMD(anniversaryDate, today) : { years: 0, months: 0, days: 0 },
    isToday,
    nextDate,
    daysToNext: daysBetween(today, nextDate),
    untilNext: diffYMD(today, nextDate),
  };
}

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

/** "2 years, 9 months, 6 days" (zero parts are dropped; a same-day result reads "today"). */
export function formatDuration(d: Duration): string {
  const parts: string[] = [];
  if (d.years) parts.push(plural(d.years, "year"));
  if (d.months) parts.push(plural(d.months, "month"));
  if (d.days || parts.length === 0) parts.push(plural(d.days, "day"));
  return parts.join(", ");
}

export const MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

export function formatCalendarDate(c: CalendarDate): string {
  return `${MONTH_NAMES[c.m - 1]} ${c.d}, ${c.y}`;
}

/** Grid for one month: null for padding before day 1, then day numbers. Weeks start on Sunday. */
export function monthGrid(y: number, m: number): Array<number | null> {
  const first = new Date(Date.UTC(y, m - 1, 1)).getUTCDay();
  const count = daysInMonth(y, m);
  const cells: Array<number | null> = Array(first).fill(null);
  for (let d = 1; d <= count; d++) cells.push(d);
  while (cells.length % 7 !== 0) cells.push(null);
  return cells;
}
