// Shared helpers of Fleet Management's Manage, Alerts and Reports: money, dates and the statuses
// worked out from dates (expired, due soon, overdue). Pure functions (no React, no data access).

export const MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

/** Today as yyyy-mm-dd in the browser's time zone. */
export function todayIso(now = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}`;
}

/** yyyy-mm-dd (or a timestamp) → "07 Dec 2026"; anything else unchanged. */
export function showDate(v: unknown): string {
  const s = v == null ? '' : String(v);
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s);
  return m ? `${m[3]} ${MONTHS[Number(m[2]) - 1]} ${m[1]}` : s;
}

/** Whole days from `from` to `to` (both yyyy-mm-dd); negative when `to` is earlier. */
export function daysBetween(from: string, to: string): number {
  const a = Date.UTC(+from.slice(0, 4), +from.slice(5, 7) - 1, +from.slice(8, 10));
  const b = Date.UTC(+to.slice(0, 4), +to.slice(5, 7) - 1, +to.slice(8, 10));
  return Math.round((b - a) / 86400000);
}

/** yyyy-mm-dd plus n days. */
export function addDays(iso: string, n: number): string {
  const d = new Date(Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10) + n));
  return d.toISOString().slice(0, 10);
}

export const num = (v: unknown): number | null => {
  if (v == null || v === '') return null;
  const n = Number(String(v).replace(/,/g, ''));
  return Number.isFinite(n) ? n : null;
};

/** 12345.5 → "12,345.50" (Indian grouping, as the dashboard's ₹ figures). */
export function money(v: unknown): string {
  const n = num(v);
  return n == null
    ? ''
    : n.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

/** 1834000 → "₹18.34 L", 52300 → "₹52.3 K" (short figures for tiles). */
export function moneyShort(n: number): string {
  if (n >= 1e7) return `₹${(n / 1e7).toFixed(2)} Cr`;
  if (n >= 1e5) return `₹${(n / 1e5).toFixed(2)} L`;
  if (n >= 1e3) return `₹${(n / 1e3).toFixed(1)} K`;
  return `₹${Math.round(n)}`;
}

/** 12345 → "12,345" (km, litres). */
export function figure(v: unknown, digits = 0): string {
  const n = num(v);
  return n == null ? '' : n.toLocaleString('en-IN', { maximumFractionDigits: digits });
}

/** Days left until an expiry date, as the grids show it: "12 days", "Today", "5 days overdue". */
export function daysLeftText(expiry: string | null | undefined, today: string): string {
  if (!expiry) return '';
  const d = daysBetween(today, expiry);
  if (d === 0) return 'Today';
  if (d < 0) return `${-d} day${d === -1 ? '' : 's'} overdue`;
  return `${d} day${d === 1 ? '' : 's'}`;
}

/** Status of something that expires (document, policy): Expired / Expiring Soon / Valid. */
export function expiryStatus(
  expiry: string | null | undefined,
  today: string,
  reminderDays: number | null | undefined,
): 'Expired' | 'Expiring Soon' | 'Valid' | 'No Expiry' {
  if (!expiry) return 'No Expiry';
  const d = daysBetween(today, expiry);
  if (d < 0) return 'Expired';
  if (d <= (reminderDays ?? 30)) return 'Expiring Soon';
  return 'Valid';
}

/** Status of a planned service that is not completed: Overdue / Due / Upcoming. */
export function serviceStatus(
  nextDue: string | null | undefined,
  today: string,
  reminderDays: number | null | undefined,
): 'Overdue' | 'Due' | 'Upcoming' {
  if (!nextDue) return 'Upcoming';
  const d = daysBetween(today, nextDue);
  if (d < 0) return 'Overdue';
  if (d <= (reminderDays ?? 15)) return 'Due';
  return 'Upcoming';
}

/** Pill colours of the statuses (the tones the Manage table colours: green, brand, amber, red, blue; others are grey). */
export const TONES: Record<string, string> = {
  Active: 'green',
  Valid: 'green',
  Completed: 'green',
  Resolved: 'green',
  Closed: 'gray',
  Upcoming: 'blue',
  Scheduled: 'blue',
  Reported: 'blue',
  'In Progress': 'amber',
  'Under Investigation': 'amber',
  'Claim Filed': 'brand',
  Due: 'amber',
  'Expiring Soon': 'amber',
  Overdue: 'red',
  Expired: 'red',
  Cancelled: 'gray',
  Inactive: 'gray',
  'No Expiry': 'gray',
  Missing: 'red',
  Compliant: 'green',
  'Non-Compliant': 'red',
  Low: 'green',
  Medium: 'blue',
  High: 'amber',
  Critical: 'red',
};
