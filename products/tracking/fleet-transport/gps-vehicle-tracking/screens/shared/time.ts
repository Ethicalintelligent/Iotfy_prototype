// One clock for every page (bug sheet 4 Dec 2026, #7, #26, #40: a vehicle's last update reads the same on every
// page). Since 11 Dec 2026 (dev/irfan, the developer's request) that clock is the user's own computer's time zone,
// not a fixed company zone (was Asia/Riyadh; Alerts had Asia/Kolkata): a time picked in any filter is exactly the
// time the results show, with no hours added or taken off. Tracking (`tracking/Screen.tsx`), Alerts
// (`alerts/time.ts`) and Reports (`reports/dates.ts`) all use this constant.
import { activeLanguage } from '@iotify/ui';

export const COMPANY_ZONE = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';

const formats = new Map<string, Intl.DateTimeFormat>();

/** A date/time formatter in company time (one per options, reused). */
export function zoned(locale: string | string[], opts: Intl.DateTimeFormatOptions): Intl.DateTimeFormat {
  const key = JSON.stringify([locale, opts]);
  let f = formats.get(key);
  if (!f) formats.set(key, (f = new Intl.DateTimeFormat(locale, { ...opts, timeZone: COMPANY_ZONE })));
  return f;
}

/** 11 Dec 2026 (Heeba): "02:13 PM" → "02:13 م" (AM → ص) in Arabic; unchanged in English. */
export const ampmText = (s: string): string =>
  activeLanguage() === 'ar' ? s.replace(/\bAM\b/g, 'ص').replace(/\bPM\b/g, 'م') : s;

/** "15:05:12" in company time. */
export const clockSec = (ms: number) =>
  zoned('en-GB', { hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' }).format(ms);

// One date look on every page (Heeba, 9 Dec 2026): "3 Dec 2026" (day without a leading zero, short English month,
// four-digit year); ranges "3 Dec 2026 – 5 Dec 2026". Built by hand so September stays "Sep" whatever the browser's
// locale data ("Sept" in newer en-GB). Times after a date keep each page's own format.
export const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
/** Arabic (Gregorian) month names, as Saudi software writes them; digits stay Western. */
export const MONTHS_AR = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];

/** A month's short name (1–12) in the language shown. */
export const monthShort = (m: number) => (activeLanguage() === 'ar' ? MONTHS_AR : MONTHS_SHORT)[m - 1] ?? '';

/** "3 Dec 2026" (Arabic: "3 ديسمبر 2026") from year, month (1–12) and day. */
export const dateText = (y: number, m: number, d: number) => `${d} ${monthShort(m)} ${y}`;

/** "3 Dec 2026" of a moment, in company time ("—" when there is no valid moment). */
export function fmtDate(at: number | Date | string | null | undefined): string {
  if (at == null || at === '') return '—';
  const ms = at instanceof Date ? at.getTime() : typeof at === 'number' ? at : Date.parse(at);
  if (!Number.isFinite(ms)) return '—';
  const t: Record<string, number> = {};
  for (const p of zoned('en-US', { year: 'numeric', month: 'numeric', day: 'numeric' }).formatToParts(ms))
    if (p.type !== 'literal') t[p.type] = Number(p.value);
  return dateText(t.year!, t.month!, t.day!);
}

/** "3 Dec 2026" of a calendar day the browser built (a picker's Date, no zone shift). */
export const fmtLocalDate = (d: Date) => dateText(d.getFullYear(), d.getMonth() + 1, d.getDate());

/** "2026-12-03" (or "2026-12-03T…") → "3 Dec 2026", the calendar day as written (no zone shift). */
export function fmtIsoDate(day: string | null | undefined): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(day ?? '');
  return m ? dateText(Number(m[1]), Number(m[2]), Number(m[3])) : '—';
}

/** "3 Dec 2026 – 5 Dec 2026" from two date texts. */
export const dateRangeText = (a: string, b: string) => `${a} – ${b}`;

/** "3 Dec 2026 – 5 Dec 2026" of two moments, in company time. */
export const fmtDateRange = (a: number | Date | string, b: number | Date | string) =>
  dateRangeText(fmtDate(a), fmtDate(b));

/** "9 Dec 2026, 10:42:05" (browser's clock and time format), e.g. a printout's "Printed" line. */
export const localStamp = (d: Date = new Date()) => `${fmtLocalDate(d)}, ${d.toLocaleTimeString()}`;
