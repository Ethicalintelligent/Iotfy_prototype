// Looks and formatting of the Ticket Management page, as in the original
// (Ticket-Management.html, removed in IT-0037 (git history)).
import type { ReactNode } from 'react';
import type { Status } from '../../tickets';
import type { Ticket } from './useTicketData';
import { fmtLocalDate } from '../shared/time';
import { activeLanguage } from '@iotify/ui';
import { tt, vocabAr } from './locales';

export const STATUS: Record<string, { tone: string; icon: string }> = {
  Open: { tone: 'blue', icon: 'open' },
  'In Progress': { tone: 'cyan', icon: 'progress' },
  'Awaiting Response': { tone: 'orange', icon: 'await' },
  'On Hold': { tone: 'amber', icon: 'hold' },
  'Visit Scheduled': { tone: 'purple', icon: 'visit' },
  Resolved: { tone: 'green', icon: 'done' },
  Closed: { tone: 'gray', icon: 'closed' },
};
export const STATUSES: Status[] = [
  'Open',
  'In Progress',
  'Awaiting Response',
  'On Hold',
  'Visit Scheduled',
  'Resolved',
  'Closed',
];
export const PRIORITY: Record<string, string> = {
  Critical: 'red',
  High: 'orange',
  Medium: 'amber',
  Low: 'blue',
};
export const PRIORITIES = ['Critical', 'High', 'Medium', 'Low'] as const;
export const CATEGORIES = [
  'Device Offline',
  'GPS Not Updating',
  'SIM / Connectivity',
  'Hardware Fault',
  'Installation',
  'Sensor Calibration',
  'Application Issue',
  'Billing',
  'Other',
] as const;
/** Add Ticket's Feature (16 Dec 2026, the brief): the company's product a ticket is about. Names come
 *  from core.nodes; these are only the fallbacks while they load. Empty feature = N004 (every ticket
 *  raised before the Feature field was about vehicle tracking). */
export const DEFAULT_FEATURE = 'N004';
export const FEATURE_NAMES: Record<string, string> = {
  N004: 'GPS Vehicle Tracking',
  N005: 'Fuel Monitoring',
  N006: 'Temperature Monitoring',
};
/** Categories per feature (Heeba, 16 Dec 2026: vehicle tracking keeps its nine; related ones for the
 *  others). A product without its own list gets the general ones. Stored values; core 046 allows them. */
const GENERAL = ['Installation', 'Sensor Calibration', 'Application Issue', 'Billing', 'Other'];
export const FEATURE_CATEGORIES: Record<string, readonly string[]> = {
  N004: CATEGORIES,
  N005: [
    'Fuel Sensor Offline',
    'Fuel Level Inaccurate',
    'Fuel Theft / Drain Alert',
    'Refuel Not Detected',
    'Sensor Calibration',
    'Installation',
    'Fuel Reports',
    'Application Issue',
    'Billing',
    'Other',
  ],
  N006: [
    'Temperature Sensor Offline',
    'Temperature Reading Inaccurate',
    'Temperature Alert',
    'Sensor Calibration',
    'Installation',
    'Temperature Reports',
    'Application Issue',
    'Billing',
    'Other',
  ],
};
export const categoriesOf = (feature?: string | null): readonly string[] =>
  FEATURE_CATEGORIES[feature || DEFAULT_FEATURE] ?? GENERAL;
/** A feature's name as shown (Arabic when known). */
export const featureName = (id?: string | null, name?: string | null): string => {
  const n = name || FEATURE_NAMES[id || DEFAULT_FEATURE] || id || '';
  return vocabAr(n) ?? n;
};
/** Every category of every feature, once (filters). */
export const ALL_CATEGORIES: string[] = [...new Set(Object.values(FEATURE_CATEGORIES).flat())];
/** Display label of a stored Title Case value (status, priority, category, alert type) in
 *  sentence case, abbreviations kept: "In Progress" → "In progress", "SIM / Connectivity" →
 *  "SIM / connectivity", "GPS Not Updating" → "GPS not updating" (capitalization standard,
 *  10 Dec 2026). Only for showing: the stored value, filters and comparisons keep the original.
 *  `mid`: inside a sentence, so the first word is lower case too ("is now in progress"). */
export function sentence(v?: string | null, mid = false): string {
  if (!v) return v ?? '';
  // Arabic: the stored word's translation (fixed vocabulary), else the value as it is.
  const ar = vocabAr(v);
  if (ar) return ar;
  let first = !mid;
  return v.replace(/[A-Za-z][A-Za-z0-9'-]*/g, (w) => {
    const keep = /^[A-Z0-9]{2,}$/.test(w) || /[a-z][A-Z]/.test(w);
    if (first) {
      first = false;
      return w;
    }
    return keep ? w : w.toLowerCase();
  });
}

export const ROLE_TEXT: Record<string, string> = {
  agent: 'Support team: you handle tickets.',
  viewer: 'View only: changes are not allowed in this session.',
};
/** The role note under a ticket in the language shown (render time). */
export const roleText = (role: string) => tt(`role.${role}`, { defaultValue: '' });

const EVENT: Record<string, [string, string]> = {
  Created: ['open', 'blue'],
  Comment: ['msg', 'teal'],
  Assigned: ['user', 'gray'],
  Edited: ['edit', 'gray'],
  Resolved: ['done', 'green'],
  Reopened: ['reopen', 'orange'],
  Escalated: ['up', 'red'],
  Closed: ['closed', 'gray'],
  Attachment: ['clip', 'blue'],
  Visit: ['visit', 'purple'],
};
/** [icon, tone] of a history entry. */
export function eventLook(e: { kind: string; body: string }): [string, string] {
  if (e.kind === 'Status') {
    const s = STATUSES.find((x) => e.body.slice(-x.length) === x);
    return s ? [STATUS[s]!.icon, STATUS[s]!.tone] : ['progress', 'purple'];
  }
  return EVENT[e.kind] ?? ['msg', 'gray'];
}

/** C1-TKT-1054 → TKT-1054. */
export function shortId(id: string | undefined) {
  const m = /TKT-\d+$/.exec(id ?? '');
  return m ? m[0] : (id ?? '');
}
const ms = (s?: string | null) => (s ? Date.parse(s) : NaN);
export { ms };

/** 03:43 PM (the time part of `fmt`; Arabic ص / م). */
export function fmtTime(v?: string | number | null) {
  const d = new Date(typeof v === 'number' ? v : ms(v ?? undefined));
  if (isNaN(d.getTime())) return '—';
  const p = (n: number) => (n < 10 ? '0' : '') + n;
  const h = d.getHours();
  return `${p(h % 12 || 12)}:${p(d.getMinutes())} ${ampm(h >= 12)}`;
}
/** AM / PM in the language shown (the CSV export keeps AM / PM). */
const ampm = (pm: boolean, csv = false) =>
  !csv && activeLanguage() === 'ar' ? (pm ? 'م' : 'ص') : pm ? 'PM' : 'AM';
/** 24 Nov 2026 03:43 PM (the one date look, 9 Dec 2026). */
export function fmt(v?: string | number | null) {
  const d = new Date(typeof v === 'number' ? v : ms(v ?? undefined));
  if (isNaN(d.getTime())) return '—';
  return `${fmtLocalDate(d)} ${fmtTime(d.getTime())}`;
}
/** 2026-11-24 03:43 PM: the CSV export's value, kept as it was (sorts as text in a spreadsheet). */
export function fmtCsv(v?: string | number | null) {
  const d = new Date(typeof v === 'number' ? v : ms(v ?? undefined));
  if (isNaN(d.getTime())) return '—';
  const p = (n: number) => (n < 10 ? '0' : '') + n;
  const h = d.getHours();
  const time = `${p(h % 12 || 12)}:${p(d.getMinutes())} ${ampm(h >= 12, true)}`;
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${time}`;
}
export const isActive = (t: Pick<Ticket, 'status'>) =>
  t.status !== 'Resolved' && t.status !== 'Closed';

export function size(b: number) {
  return b >= 1048576
    ? `${(b / 1048576).toFixed(1)} MB`
    : `${Math.max(1, Math.round(b / 1024))} KB`;
}

export function Pill({
  tone,
  dot,
  children,
}: {
  tone: string;
  dot?: boolean;
  children: ReactNode;
}) {
  return (
    <span className={`td-pill tone-${tone}`}>
      {dot && <span className="td-dot" />}
      {children}
    </span>
  );
}
