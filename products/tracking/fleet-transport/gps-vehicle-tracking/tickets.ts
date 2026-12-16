// Ticket Management rules (IT-0034): who may do what, the status workflow, auto-close (SLA deadlines
// and SLA escalation were removed on 14 Dec 2026, Heeba's request), which tickets a fleet user sees, demo alerts that can
// become tickets, notifications and the report figures. Pure functions, unit-tested in
// tickets.test.ts; screens/tickets/useTicketData.ts uses them, the page only displays.

export type Status =
  | 'Open'
  | 'In Progress'
  | 'Awaiting Response'
  | 'On Hold'
  | 'Visit Scheduled'
  | 'Resolved'
  | 'Closed';
export type Priority = 'Critical' | 'High' | 'Medium' | 'Low';
/** agent = whoever uses Support Centre (designed for the Company Admin; 14 Dec 2026, Heeba: no separate
 *  rules for fleet users); viewer = support session (view-only by the platform rule). */
export type TicketRole = 'agent' | 'viewer';
export type TicketAction =
  'create' | 'edit' | 'delete' | 'assign' | 'comment' | 'attach' | 'status' | 'reopen' | 'settings';

export const PRIORITIES: Priority[] = ['Critical', 'High', 'Medium', 'Low'];
export const STATUSES: Status[] = [
  'Open',
  'In Progress',
  'Awaiting Response',
  'On Hold',
  'Visit Scheduled',
  'Resolved',
  'Closed',
];
/** Statuses that wait for someone outside the support team (14 Dec 2026): the customer's reply or a
 *  booked field visit. Their start time is kept in sla_paused_at (the column's old name) so a ticket
 *  awaiting a reply can close itself after the auto-close days. */
export const WAITING: Status[] = ['Awaiting Response', 'Visit Scheduled'];
export const isWaiting = (status?: string) => WAITING.includes(status as Status);
/** Every ticket is handled by EIT's support team (14 Dec 2026, Heeba): new tickets are assigned to it
 *  and Ticket Details shows it as the assignee. */
export const SUPPORT_TEAM = 'EIT Support Team';
const H = 3600_000;

export interface TicketLike {
  id: string;
  asset_id?: string | null;
  priority?: Priority | string;
  status?: Status | string;
  assignee?: string | null;
  reporter_id?: string | null;
  source?: string | null;
  created_at?: string;
  resolved_at?: string | null;
  closed_at?: string | null;
  escalated_at?: string | null;
  sla_started_at?: string | null;
  sla_paused_at?: string | null;
  escalation_level?: number | null;
  reopen_count?: number | null;
}

/** Ticket settings in use: only the auto-close days (the table's SLA hours and escalation columns are
 *  kept for earlier data but no longer read or shown, 14 Dec 2026). */
export interface SettingsLike {
  auto_close_days: number;
  /** Call Support (15 Dec 2026): the number and hours shown in the Support Centre's Call drawer. */
  support_phone?: string | null;
  support_hours?: string | null;
  /** Email Support (16 Dec 2026): the reply time shown in the Support Centre's Email Support pop-up. */
  support_email_response?: string | null;
}

export const DEFAULT_SETTINGS: SettingsLike = { auto_close_days: 7 };

const time = (s?: string | null) => (s ? Date.parse(s) : NaN);

export const isActive = (status?: string) => status !== 'Resolved' && status !== 'Closed';

/** The waiting-since column when a ticket moves: set on entering a waiting status, kept while moving
 *  between two of them, cleared on leaving. */
export function waitOnMove(t: TicketLike, to: string, now: string): { sla_paused_at?: string | null } {
  const was = isWaiting(t.status) && !!t.sla_paused_at;
  if (isWaiting(to)) return was ? {} : { sla_paused_at: now };
  return t.sla_paused_at ? { sla_paused_at: null } : {};
}

/** Next statuses the role may set (reopen is its own action). */
export function nextStatuses(role: TicketRole, status?: string): Status[] {
  if (role === 'agent')
    return (
      (
        {
          Open: ['In Progress', 'Awaiting Response', 'On Hold', 'Visit Scheduled', 'Resolved'],
          'In Progress': ['Open', 'Awaiting Response', 'On Hold', 'Visit Scheduled', 'Resolved'],
          'Awaiting Response': ['In Progress', 'On Hold', 'Visit Scheduled', 'Resolved'],
          'On Hold': ['In Progress', 'Awaiting Response', 'Visit Scheduled', 'Resolved'],
          'Visit Scheduled': ['In Progress', 'Awaiting Response', 'On Hold', 'Resolved'],
          Resolved: ['Closed'],
          Closed: [],
        } as Record<string, Status[]>
      )[status ?? ''] ?? []
    );
  return [];
}

/** May this role do this to this ticket? */
export function can(role: TicketRole, action: TicketAction, t?: TicketLike): boolean {
  if (role === 'viewer') return false;
  if (role === 'agent') {
    if (action === 'reopen') return !!t && !isActive(t.status);
    if (action === 'status') return !!t && nextStatuses(role, t.status).length > 0;
    return true;
  }
  return false;
}

/** Group names a fleet user sees: their group and every group below it (used by Map View). */
export function groupScope(
  groups: { name: string; parent_id?: string | null; id: string }[],
  group: string | null,
): Set<string> | null {
  if (!group) return null; // whole company
  const scope = new Set([group]);
  let grew = true;
  while (grew) {
    grew = false;
    for (const g of groups) {
      const parent = groups.find((p) => p.id === g.parent_id);
      if (parent && scope.has(parent.name) && !scope.has(g.name)) {
        scope.add(g.name);
        grew = true;
      }
    }
  }
  return scope;
}

/** Resolved tickets nobody reopened within auto_close_days are closed (0 = never); so are tickets
 *  Awaiting Response with no reply from the customer for as long (since the wait started). */
export function autoCloses(tickets: TicketLike[], s: SettingsLike, now: number): string[] {
  if (!s.auto_close_days) return [];
  const limit = s.auto_close_days * 24 * H;
  return tickets
    .filter(
      (t) =>
        (t.status === 'Resolved' && now - time(t.resolved_at) > limit) ||
        (t.status === 'Awaiting Response' && now - time(t.sla_paused_at) > limit),
    )
    .map((t) => t.id);
}

export interface DemoAlert {
  id: string;
  type: string;
  asset_id: string;
  plate: string;
  at: string;
  location: string;
  description: string;
  category: string;
  priority: Priority;
}

const ALERT_TYPES: [string, string, string, Priority][] = [
  ['Device Offline', 'No report for 2 h', 'Device Offline', 'Critical'],
  ['SOS', 'Panic button pressed', 'Hardware Fault', 'Critical'],
  ['Power Cut', 'External power disconnected', 'Hardware Fault', 'High'],
  ['Towed', 'Moved with the ignition off', 'GPS Not Updating', 'High'],
  ['Harsh Braking', 'Sudden deceleration', 'Other', 'Medium'],
  ['Geofence Exit', 'Left Customer Zone East', 'Other', 'Medium'],
  ['Idle', 'Engine on, not moving for 24 min', 'Sensor Calibration', 'Low'],
];

/** Today's demo alerts for the company's vehicles (labelled as demo on screen), newest first. */
export function demoAlerts(vehicles: { id: string; plate: string }[], now: number): DemoAlert[] {
  return vehicles.slice(0, 12).map((v, i) => {
    const [type, description, category, priority] = ALERT_TYPES[i % ALERT_TYPES.length]!;
    const at = new Date(now - (i * 47 + 9) * 60_000);
    at.setSeconds(0, 0);
    return {
      id: `AL-${v.id}-${i}`,
      type,
      asset_id: v.id,
      plate: v.plate,
      at: at.toISOString(),
      location: `${(24.6 + ((i * 37) % 30) / 100).toFixed(5)}, ${(46.55 + ((i * 53) % 30) / 100).toFixed(5)}`,
      description,
      category,
      priority,
    };
  });
}

export interface EventLike {
  id: string;
  ticket_id: string;
  kind: string;
  author: string;
  body: string;
  created_at?: string;
}

/** New activity for a user since they last looked. */
export function notificationsFor(
  events: EventLike[],
  visible: TicketLike[],
  me: string,
  seenAt: string | null,
): EventLike[] {
  const mine = new Set(visible.map((t) => t.id));
  const since = seenAt ? Date.parse(seenAt) : 0;
  return events
    .filter((e) => mine.has(e.ticket_id) && e.author !== me && time(e.created_at) > since)
    .sort((a, b) => time(b.created_at) - time(a.created_at));
}

export interface TicketReport {
  total: number;
  open: number;
  resolved: number;
    avgResolutionH: number | null;
  reopened: number;
  fromAlerts: number;
  byStatus: [string, number][];
  byPriority: [string, number][];
  byCategory: [string, number][];
}

const countBy = <T>(rows: T[], key: (r: T) => string, order?: string[]): [string, number][] => {
  const m = new Map<string, number>();
  for (const k of order ?? []) m.set(k, 0);
  for (const r of rows) m.set(key(r), (m.get(key(r)) ?? 0) + 1);
  const out = [...m.entries()];
  return order ? out : out.sort((a, b) => b[1] - a[1]);
};

/** Report figures (no SLA figures since 14 Dec 2026). */
export function report(tickets: TicketLike[]): TicketReport {
  const done = tickets.filter((t) => t.resolved_at);
  const hours = done.map((t) => (time(t.resolved_at) - time(t.created_at)) / H);
  return {
    total: tickets.length,
    open: tickets.filter((t) => isActive(t.status)).length,
    resolved: tickets.filter((t) => !isActive(t.status)).length,
    avgResolutionH: hours.length
      ? Math.round((hours.reduce((a, b) => a + b, 0) / hours.length) * 10) / 10
      : null,
    reopened: tickets.filter((t) => (t.reopen_count ?? 0) > 0).length,
    fromAlerts: tickets.filter((t) => t.source === 'Alert').length,
    byStatus: countBy(tickets, (t) => t.status ?? 'Open', STATUSES),
    byPriority: countBy(tickets, (t) => t.priority ?? 'Medium', PRIORITIES),
    byCategory: countBy(tickets, (t) => (t as { category?: string }).category ?? 'Other'),
  };
}
