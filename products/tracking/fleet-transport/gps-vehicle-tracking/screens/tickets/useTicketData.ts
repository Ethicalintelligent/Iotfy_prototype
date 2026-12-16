// Ticket Management data and actions (IT-0033/IT-0034, moved here from screens/TicketsBridge.tsx
// for the React page, IT-0036):
//  • reads tickets, history, attachments, settings, the user's read marker and vehicles
//    through @iotify/data hooks;
//  • works out the user's role (one design for everyone, the Company Admin's = "agent"; support
//    session = "viewer") and what they may do (rules in ../../tickets.ts);
//  • gives the page ready-made figures (allowed actions, report, notifications);
//  • turns each action into one transaction (useSaveBatch) with its history entry; a failure
//    rejects with Neon's exact error text (or the rule's message);
//  • runs the automatic auto-close as "System" while a writer has it open (SLA deadlines and SLA
//    escalation were removed on 14 Dec 2026, Heeba's request).
import { useCallback, useEffect, useMemo, useRef } from 'react';
import { useAuth } from '@iotify/auth';
import {
  useSaveBatch,
  useTicketAttachments,
  useTicketEvents,
  useTicketNotificationReads,
  useTicketReads,
  useTicketSettings,
  useTickets,
  useVehicleDetails,
  type Batch,
  type TicketAttachmentsRow,
  type TicketEventsRow,
  type TicketsRow,
} from '@iotify/data';
import { sid, useFleetAssets } from '../fleet-rows';
import { fmt, sentence } from './format';
import { tt } from './locales';
import {
  DEFAULT_SETTINGS,
  SUPPORT_TEAM,
  autoCloses,
  waitOnMove,
  can,
  nextStatuses,
  notificationsFor,
  report,
  type EventLike,
  type SettingsLike,
  type Status,
  type TicketReport,
  type TicketRole,
} from '../../tickets';

/** The form's fields; the vehicle is its gps id as text (the page's select). No Assign To (EIT Support
 *  Team handles every ticket) and no Source / Alert since 14 Dec 2026. */
export type Fields = Pick<Ticket, 'subject' | 'asset_id' | 'category' | 'priority' | 'description'>;
/** Fields Ticket Details edits one at a time (14 Dec 2026). */
export type EditableField = keyof Fields;
export type TicketAction =
  | {
      kind: 'create';
      fields: Fields;
      /** Several vehicles: one ticket each. */ assetIds?: string[];
    }
  /** One field of Ticket Details, after the user confirmed the change (history: "<Field> changed from
   *  <old> to <new>"). */
  | { kind: 'field'; id: string; field: EditableField; value: string; note: string }
  | { kind: 'status'; id: string; status: Status; resolution?: string; visit?: Visit }
  /** Reschedule the booked visit of a Visit Scheduled ticket. */
  | { kind: 'visit'; id: string; visit: Visit }
  | { kind: 'reopen'; id: string; reason: string }
  | { kind: 'assign'; id: string; assignee: string }
  | { kind: 'comment'; id: string; text: string }
  | {
      kind: 'attach';
      id: string;
      file: { name: string; type: string; size: number; dataUrl: string };
    }
  | { kind: 'delete'; id: string }
  | { kind: 'settings'; settings: Partial<SettingsLike> }
  | { kind: 'seen' }
  /** Opening a ticket: its history up to now is read for this user (gps.ticket_reads). */
  | { kind: 'read'; id: string };

/**
 * A ticket as the page shows it: the row (with its gps vehicle and reporter ids as text) plus plate,
 * next statuses and rights.
 */
export interface Ticket extends Omit<TicketsRow, 'asset_id' | 'reporter_id'> {
  asset_id: string | null;
  reporter_id: string | null;
  plate: string;
  next: Status[];
  can: {
    edit: boolean;
    delete: boolean;
    assign: boolean;
    comment: boolean;
    attach: boolean;
    reopen: boolean;
  };
}

export interface TicketData {
  loading: boolean;
  error: string | null;
  role: TicketRole;
  user: string;
  /** The signed-in user's id as text (the tickets' reporter_id), null if unknown. */
  userId: string | null;
  /** When this user last marked the notifications as read (unread = newer activity by others). */
  seenAt: string | null;
  /** When this user last opened each ticket (ticket id → time). */
  readAt: Record<string, string>;
  readOnly: boolean;
  can: { create: boolean; settings: boolean };
  settings: SettingsLike;
  vehicles: { id: string; plate: string }[];
  tickets: Ticket[];
  events: TicketEventsRow[];
  attachments: TicketAttachmentsRow[];
  notifications: EventLike[];
  report: TicketReport;
}

const MAX_FILE = 1024 * 1024;
/** A booked field visit (Visit Scheduled, 14 Dec 2026): date and time required, the rest optional. */
export interface Visit {
  at: string;
  technician?: string;
  note?: string;
}
// The visit time in the history line as the page shows dates (24 Nov 2026 03:43 PM).
const visitText = (v: Visit) =>
  [
    fmt(v.at),
    v.technician?.trim() ? `technician ${v.technician.trim()}` : '',
    v.note?.trim() ?? '',
  ]
    .filter(Boolean)
    .join(' · ');
/** The fields as tickets columns (asset_id is the gps vehicle number). */
/** Most vehicles one create can raise tickets for (one ticket each). */
export const MAX_VEHICLES = 10;

const clean = (f: Fields): Partial<TicketsRow> => ({
  subject: String(f.subject ?? '').trim(),
  asset_id: f.asset_id ? Number(f.asset_id) : null,
  category: f.category,
  priority: f.priority,
  description: f.description ? String(f.description).trim() : null,
});

export function useTicketData(
  companyId: string,
  readOnly: boolean,
): { data: TicketData; apply: (action: TicketAction) => Promise<{ id?: string; ids?: string[] }> } {
  const auth = useAuth();
  const me = auth.user?.name ?? 'User';
  // core.app_user ids are numbers; the ticket rules compare text ids.
  const userNo = auth.user?.id ?? null;
  const userId = userNo == null ? null : String(userNo);
  // One design for every user, the Company Admin's (14 Dec 2026, Heeba: no separate rules for fleet
  // users). Support sessions stay view-only (platform rule).
  const role: TicketRole = auth.support || (readOnly && auth.role !== 'fleet') ? 'viewer' : 'agent';

  const tickets = useTickets({ company_id: Number(companyId) });
  const ids = useMemo(() => (tickets.data ?? []).map((t) => t.id), [tickets.data]);
  const some = { enabled: ids.length > 0 };
  const events = useTicketEvents({ ticket_id: ids }, some);
  const files = useTicketAttachments({ ticket_id: ids }, some);
  const settingsRows = useTicketSettings({ company_id: Number(companyId) });
  const reads = useTicketNotificationReads({ user_id: userNo ?? -1 }, { enabled: userNo != null });
  const ticketReads = useTicketReads({ user_id: userNo ?? -1 }, { enabled: userNo != null });
  // Ticket rows with their gps ids (vehicle, reporter) as text, like the rest of the page.
  const ticketRows = useMemo(
    () =>
      tickets.data?.map((t) => ({
        ...t,
        asset_id: sid(t.asset_id),
        reporter_id: sid(t.reporter_id),
      })),
    [tickets.data],
  );
  const assets = useFleetAssets(companyId);
  const assetIds = useMemo(() => (assets.data ?? []).map((a) => a.id), [assets.data]);
  const vehicles = useVehicleDetails(
    { asset_id: assetIds.map(Number) },
    { enabled: assetIds.length > 0 },
  );
  const save = useSaveBatch();

  const settings: SettingsLike = useMemo(() => {
    const s = settingsRows.data?.[0];
    return {
      auto_close_days: s?.auto_close_days ?? DEFAULT_SETTINGS.auto_close_days,
      support_phone: s?.support_phone ?? null,
      support_hours: s?.support_hours ?? null,
      support_email_response: s?.support_email_response ?? null,
    };
  }, [settingsRows.data]);

  // The company's vehicles (every user sees every vehicle and ticket of the company).
  const scope = useMemo(() => {
    const isVehicle = new Set((vehicles.data ?? []).map((v) => String(v.asset_id)));
    return (assets.data ?? []).filter((a) => isVehicle.has(a.id));
  }, [assets.data, vehicles.data]);

  const visible = useMemo(() => ticketRows ?? [], [ticketRows]);

  const loading =
    tickets.isLoading ||
    assets.isLoading ||
    settingsRows.isLoading ||
    (ids.length > 0 && events.isLoading);
  const error =
    tickets.error?.message ??
    events.error?.message ??
    settingsRows.error?.message ??
    assets.error?.message ??
    null;

  const data: TicketData = useMemo(() => {
    const plate = new Map((assets.data ?? []).map((a) => [a.id, a.plate_serial || a.name || a.id]));
    const shown = new Set(visible.map((t) => t.id));
    const vehicleList = scope
      .map((a) => ({ id: a.id, plate: String(plate.get(a.id)) }))
      .sort((a, b) => a.plate.localeCompare(b.plate));
    // Not shown, counted as unread or notified (15 Dec 2026, Heeba), but kept in the database: old SLA
    // escalation entries (SLA was removed on 14 Dec 2026) and assignment entries (every ticket goes to the
    // EIT Support Team).
    const ev = (events.data ?? []).filter(
      (e) => shown.has(e.ticket_id) && e.kind !== 'Escalated' && e.kind !== 'Assigned',
    );
    return {
      loading,
      error,
      role,
      user: me,
      userId,
      seenAt: reads.data?.[0]?.seen_at ?? null,
      readAt: Object.fromEntries(
        (ticketReads.data ?? []).map((r) => [r.ticket_id, r.seen_at ?? '']),
      ),
      readOnly: role === 'viewer',
      can: { create: can(role, 'create'), settings: can(role, 'settings') },
      settings,
      vehicles: vehicleList,
      tickets: visible.map((t) => ({
        ...t,
        plate: t.asset_id ? (plate.get(t.asset_id) ?? t.asset_id) : '—',
        next: nextStatuses(role, t.status),
        can: {
          edit: can(role, 'edit', t),
          delete: can(role, 'delete', t),
          assign: can(role, 'assign', t),
          comment: can(role, 'comment', t),
          attach: can(role, 'attach', t),
          reopen: can(role, 'reopen', t),
        },
      })),
      events: ev,
      attachments: (files.data ?? []).filter((f) => shown.has(f.ticket_id)),
      notifications: notificationsFor(ev, visible, me, reads.data?.[0]?.seen_at ?? null).slice(
        0,
        30,
      ),
      report: report(visible),
    };
  }, [
    visible,
    events.data,
    files.data,
    reads.data,
    ticketReads.data,
    scope,
    assets.data,
    loading,
    error,
    role,
    me,
    userId,
    settings,
  ]);

  const latest = useRef(data);
  latest.current = data;

  const event = useCallback(
    (ticketId: string, kind: TicketEventsRow['kind'], body: string, author = me) => ({
      id: `${ticketId}-E${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`,
      ticket_id: ticketId,
      kind,
      author,
      body,
      created_at: new Date().toISOString(),
    }),
    [me],
  );

  // Automatic step: auto-close, once per ticket, by any writer's session.
  const done = useRef(new Set<string>());
  useEffect(() => {
    if (loading || role === 'viewer' || !ticketRows) return;
    const now = Date.now();
    const all = ticketRows!;
    const close = autoCloses(all, settings, now).filter((id) => !done.current.has(`close:${id}`));
    if (!close.length) return;
    close.forEach((id) => done.current.add(`close:${id}`));
    const at = new Date(now).toISOString();
    save.mutate({
      updates: [
        {
          table: 'tickets',
          rows: close.map((id) => ({
            id,
            status: 'Closed' as const,
            closed_at: at,
            sla_paused_at: null,
          })),
        },
      ],
      upserts: [
        {
          table: 'ticket_events',
          rows: close.map((id) =>
            event(
              id,
              'Closed',
              all.find((t) => t.id === id)?.status === 'Awaiting Response'
                ? `Closed automatically: no reply from the customer for ${settings.auto_close_days} days`
                : `Closed automatically ${settings.auto_close_days} days after it was resolved`,
              'System',
            ),
          ),
        },
      ],
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ticketRows, settings, loading, role]);

  const { mutateAsync } = save;
  /** One change, saved in Neon; resolves once the data is re-read, rejects with the exact error text. */
  const apply = useCallback(
    async (a: TicketAction): Promise<{ id?: string; ids?: string[] }> => {
      const run = async (batch: Batch, id?: string) => {
        try {
          await mutateAsync(batch);
        } catch (err) {
          throw err instanceof Error ? err.message : String(err);
        }
        return { id };
      };
      const refuse = (msg: string) => Promise.reject(msg);
      const now = new Date().toISOString();

      if (a.kind === 'read') {
        if (!userId || role === 'viewer') return {};
        return run({
          upserts: [
            { table: 'ticket_reads', rows: [{ user_id: userNo!, ticket_id: a.id, seen_at: now }] },
          ],
        });
      }
      if (a.kind === 'seen') {
        if (!userId || role === 'viewer') return {};
        return run({
          upserts: [
            { table: 'ticket_notification_reads', rows: [{ user_id: userNo!, seen_at: now }] },
          ],
        });
      }
      if (a.kind === 'settings') {
        if (!can(role, 'settings'))
          return refuse(tt('refuse.settings'));
        return run({
          upserts: [
            {
              table: 'ticket_settings',
              rows: [
                {
                  auto_close_days: a.settings.auto_close_days,
                  ...('support_phone' in a.settings ? { support_phone: a.settings.support_phone || null } : {}),
                  ...('support_hours' in a.settings ? { support_hours: a.settings.support_hours || null } : {}),
                  ...('support_email_response' in a.settings
                    ? { support_email_response: a.settings.support_email_response || null }
                    : {}),
                  company_id: Number(companyId),
                  updated_at: now,
                },
              ],
            },
          ],
        }).then(async (r) => {
          // re-read so Settings and the Call drawer show the saved values at once
          await settingsRows.refetch();
          return r;
        });
      }
      if (a.kind === 'create') {
        if (!can(role, 'create')) return refuse(tt('refuse.create'));
        const f = clean(a.fields);
        // Several vehicles: one ticket per vehicle with the same details, saved together.
        const assets = a.assetIds?.length ? a.assetIds : [f.asset_id ? String(f.asset_id) : ''];
        if (assets.length > MAX_VEHICLES)
          return refuse(tt('refuse.upTo', { n: MAX_VEHICLES }));
        // Company-scoped id (C1-TKT-1055): never the same as another company's ticket.
        const n = (tickets.data ?? []).reduce(
          (max, t) => Math.max(max, Number(/(\d+)$/.exec(t.id)?.[1] ?? 0)),
          1040,
        );
        const ids = assets.map((_, i) => `${companyId}-TKT-${n + 1 + i}`);
        const created = 'Ticket created';
        return run(
          {
            upserts: [
              {
                table: 'tickets',
                rows: assets.map((asset, i) => ({
                  id: ids[i]!,
                  company_id: Number(companyId),
                  status: 'Open' as const,
                  reporter: me,
                  reporter_id: userNo,
                  ...f,
                  asset_id: asset ? Number(asset) : null,
                  // EIT Support Team handles every new ticket (14 Dec 2026); no Source / Alert choice.
                  assignee: SUPPORT_TEAM,
                  source: 'Manual' as const,
                })),
              },
              {
                table: 'ticket_events',
                rows: ids.flatMap((id) => {
                  const rows = [
                    event(
                      id,
                      'Created',
                      ids.length > 1
                        ? `${created} (one of ${ids.length} raised together)`
                        : created,
                    ),
                  ];
                  // The first assignment is recorded too (by System, as it is automatic).
                  rows.push({
                    ...event(id, 'Assigned', `Assigned to ${SUPPORT_TEAM} automatically`, 'System'),
                    created_at: new Date(Date.now() + 1).toISOString(),
                  });
                  return rows;
                }),
              },
            ],
          },
          ids[0],
        ).then((r) => ({ ...r, ids }));
      }

      const id = a.id;
      const t = latest.current.tickets.find((x) => x.id === id);
      if (!t) return refuse(tt('refuse.notCompany'));
      const update = (row: Partial<TicketsRow>) => ({
        table: 'tickets' as const,
        rows: [{ id, updated_at: now, ...row }],
      });
      const log = (kind: TicketEventsRow['kind'], body: string) => ({
        table: 'ticket_events' as const,
        rows: [event(id, kind, body)],
      });
      const allowed = (act: Parameters<typeof can>[1]) => can(role, act, t);
      let batch: Batch;
      if (a.kind === 'delete') {
        if (!allowed('delete')) return refuse(tt('refuse.delete'));
        batch = { deletes: [{ table: 'tickets', keys: [{ id }] }] };
      } else if (a.kind === 'field') {
        if (!allowed('edit')) return refuse(tt('refuse.edit'));
        const v = String(a.value ?? '').trim();
        if ((a.field === 'subject' || a.field === 'category' || a.field === 'priority') && !v)
          return refuse(tt('refuse.required'));
        const row: Partial<TicketsRow> =
          a.field === 'asset_id'
            ? { asset_id: v ? Number(v) : null }
            : a.field === 'description'
              ? { description: v || null }
              : ({ [a.field]: v } as Partial<TicketsRow>);
        batch = { updates: [update(row)], upserts: [log('Edited', a.note)] };
      } else if (a.kind === 'status') {
        if (!a.status || !nextStatuses(role, t.status).includes(a.status))
          return refuse(
            tt('refuse.status', { from: sentence(t.status, true), to: sentence(a.status, true) }),
          );
        if (a.status === 'Resolved' && !a.resolution?.trim())
          return refuse(tt('refuse.resolution'));
        if (
          a.status === 'Visit Scheduled' &&
          !(a.visit?.at && !Number.isNaN(Date.parse(a.visit.at)))
        )
          return refuse(tt('refuse.visitAt'));
        const row: Partial<TicketsRow> = { status: a.status, ...waitOnMove(t, a.status, now) };
        if (a.status === 'Visit Scheduled')
          Object.assign(row, {
            visit_at: new Date(a.visit!.at).toISOString(),
            visit_technician: a.visit!.technician?.trim() || null,
            visit_note: a.visit!.note?.trim() || null,
          });
        if (a.status === 'Resolved')
          Object.assign(row, { resolution: a.resolution!.trim(), resolved_at: now });
        if (a.status === 'Closed') row.closed_at = now;
        batch = {
          updates: [update(row)],
          upserts: [
            a.status === 'Resolved'
              ? log('Resolved', `Resolved: ${a.resolution!.trim()}`)
              : a.status === 'Closed'
                ? log('Closed', 'Ticket closed')
                : a.status === 'Visit Scheduled'
                  ? log('Visit', `Visit scheduled for ${visitText(a.visit!)}`)
                  : log('Status', `Status changed to ${a.status}`),
          ],
        };
      } else if (a.kind === 'visit') {
        if (!allowed('edit') || t.status !== 'Visit Scheduled') return refuse(tt('refuse.visit'));
        if (!a.visit.at || Number.isNaN(Date.parse(a.visit.at)))
          return refuse(tt('refuse.visitAt'));
        batch = {
          updates: [
            update({
              visit_at: new Date(a.visit.at).toISOString(),
              visit_technician: a.visit.technician?.trim() || null,
              visit_note: a.visit.note?.trim() || null,
            }),
          ],
          upserts: [log('Visit', `Visit rescheduled to ${visitText(a.visit)}`)],
        };
      } else if (a.kind === 'reopen') {
        if (!allowed('reopen')) return refuse(tt('refuse.reopen'));
        if (!a.reason?.trim()) return refuse(tt('refuse.reason'));
        batch = {
          updates: [
            update({
              status: 'Open',
              reopen_count: (t.reopen_count ?? 0) + 1,
              resolved_at: null,
              closed_at: null,
              sla_paused_at: null,
            }),
          ],
          upserts: [log('Reopened', `Reopened: ${a.reason.trim()}`)],
        };
      } else if (a.kind === 'assign') {
        if (!allowed('assign')) return refuse(tt('refuse.assign'));
        batch = {
          updates: [update({ assignee: a.assignee })],
          upserts: [log('Assigned', `Assigned to ${a.assignee}`)],
        };
      } else if (a.kind === 'comment') {
        if (!allowed('comment')) return refuse(tt('refuse.comment'));
        batch = {
          updates: [update({})],
          upserts: [
            {
              table: 'ticket_events' as const,
              rows: [event(id, 'Comment', String(a.text).trim())],
            },
          ],
        };
      } else if (a.kind === 'attach') {
        if (!allowed('attach')) return refuse(tt('refuse.attach'));
        if (a.file.size > MAX_FILE) return refuse(tt('refuse.fileSize'));
        batch = {
          updates: [update({})],
          upserts: [
            {
              table: 'ticket_attachments',
              rows: [
                {
                  id: `${id}-F${Date.now().toString(36)}`,
                  ticket_id: id,
                  file_name: a.file.name,
                  mime_type: a.file.type || null,
                  size_bytes: a.file.size,
                  data_url: a.file.dataUrl,
                  uploaded_by: me,
                },
              ],
            },
            log('Attachment', `Attached ${a.file.name}`),
          ],
        };
      } else return refuse(tt('refuse.unknown'));
      return run(batch, id);
    },
    [companyId, me, userId, role, mutateAsync, scope, settings, tickets.data, event],
  );

  return { data, apply };
}
