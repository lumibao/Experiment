/**
 * Time helpers for the Clock app. Pure functions, so they can be tested without a browser.
 */

/** Stopwatch text: 0:04.37, or 1:02:03.45 past an hour. Centiseconds are truncated, not rounded. */
export function formatStopwatch(ms: number): string {
  const safe = Math.max(0, Math.floor(ms));
  const cs = Math.floor((safe % 1000) / 10);
  const totalSec = Math.floor(safe / 1000);
  const sec = totalSec % 60;
  const min = Math.floor(totalSec / 60) % 60;
  const hours = Math.floor(totalSec / 3600);
  const pad = (n: number) => String(n).padStart(2, "0");
  const core = `${pad(min)}:${pad(sec)}.${pad(cs)}`;
  return hours > 0 ? `${hours}:${core}` : `${min}:${pad(sec)}.${pad(cs)}`;
}

/** Countdown text: rounds up to whole seconds so the last second still shows as 0:01. */
export function formatCountdown(ms: number): string {
  const totalSec = Math.max(0, Math.ceil(ms / 1000));
  const sec = totalSec % 60;
  const min = Math.floor(totalSec / 60) % 60;
  const hours = Math.floor(totalSec / 3600);
  const pad = (n: number) => String(n).padStart(2, "0");
  return hours > 0 ? `${hours}:${pad(min)}:${pad(sec)}` : `${min}:${pad(sec)}`;
}

/**
 * Offset of a time zone from UTC in minutes at a given instant (handles daylight saving).
 * Uses the platform's own tz database, so it is correct for every zone the browser knows.
 */
export function offsetMinutes(timeZone: string, at: Date): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(at);
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value ?? 0);
  const asUtc = Date.UTC(get("year"), get("month") - 1, get("day"), get("hour"), get("minute"), get("second"));
  // Whole seconds only: the instant itself carries milliseconds we don't want in the offset.
  const instant = Math.floor(at.getTime() / 1000) * 1000;
  return Math.round((asUtc - instant) / 60000);
}

/** "+8 h", "-5 h", "+5:30 h" relative to another zone, or "same time". */
export function relativeLabel(timeZone: string, referenceZone: string, at: Date): string {
  const diff = offsetMinutes(timeZone, at) - offsetMinutes(referenceZone, at);
  if (diff === 0) return "same time";
  const sign = diff > 0 ? "+" : "−";
  const abs = Math.abs(diff);
  const h = Math.floor(abs / 60);
  const m = abs % 60;
  return `${sign}${h}${m ? `:${String(m).padStart(2, "0")}` : ""} h`;
}

/** Day label relative to the reference zone's date: Today, Yesterday, Tomorrow, or a weekday. */
export function dayLabel(timeZone: string, referenceZone: string, at: Date): string {
  const dayKey = (zone: string) =>
    new Intl.DateTimeFormat("en-CA", { timeZone: zone, year: "numeric", month: "2-digit", day: "2-digit" }).format(at);
  const a = dayKey(timeZone);
  const b = dayKey(referenceZone);
  if (a === b) return "Today";
  const toMs = (key: string) => Date.parse(`${key}T00:00:00Z`);
  const delta = Math.round((toMs(a) - toMs(b)) / 86400000);
  if (delta === 1) return "Tomorrow";
  if (delta === -1) return "Yesterday";
  return new Intl.DateTimeFormat("en-US", { timeZone, weekday: "short" }).format(at);
}
