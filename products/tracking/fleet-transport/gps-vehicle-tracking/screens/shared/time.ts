// Company time for Grid View and Centralized Tracking (bug sheet 4 Dec 2026, #7, #26, #40): the demo company's time
// zone, the one Tracking (`tracking/Screen.tsx`, setTimeZone) and Alerts (`alerts/time.ts`, ZONE) already show, so a
// vehicle's last update reads the same on every page whatever the browser's own clock is.
export const COMPANY_ZONE = 'Asia/Riyadh';

const formats = new Map<string, Intl.DateTimeFormat>();

/** A date/time formatter in company time (one per options, reused). */
export function zoned(locale: string | string[], opts: Intl.DateTimeFormatOptions): Intl.DateTimeFormat {
  const key = JSON.stringify([locale, opts]);
  let f = formats.get(key);
  if (!f) formats.set(key, (f = new Intl.DateTimeFormat(locale, { ...opts, timeZone: COMPANY_ZONE })));
  return f;
}

/** "2026-12-04": the company-time day of an instant. */
export const companyDay = (ms: number) =>
  zoned('en-CA', { year: 'numeric', month: '2-digit', day: '2-digit' }).format(ms);

/** "15:05:12" in company time. */
export const clockSec = (ms: number) =>
  zoned('en-GB', { hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' }).format(ms);
