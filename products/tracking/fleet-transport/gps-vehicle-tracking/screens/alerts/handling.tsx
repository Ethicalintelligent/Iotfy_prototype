// Alert handling on the Alerts page (17 Dec 2026, Heeba's brief): status (New / Acknowledged / Resolved),
// the escalation plan from Manage › Alert Configuration and how far it has gone, acknowledge (optional
// comment), investigation comments and resolve (remarks required), and the alert's activity history.
// Actions are saved in gps.alert_activity (core 049). The page's alerts are demo alerts, and no service
// sends notifications or runs escalation yet, so the escalation progress and the "sent" notifications are
// worked out on screen from the plan and the alert's times, and labelled Demo (root CLAUDE.md §8).
// Rules: acknowledging does not resolve and does not stop the levels that wait for "unresolved" / "active
// for"; it only stops the "not acknowledged" ones from that moment. Resolving stops every later level.
import { useEffect, useLayoutEffect, useMemo, useState, type ReactNode } from 'react';
import { useAuth } from '@iotify/auth';
import { useFleetUsers } from '@iotify/app-kit';
import {
  useAlertActivity,
  useDocuments,
  useNotificationRecipients,
  useRuleSettings,
  useSaveBatch,
  type AlertActivityRow,
  type AlertConfigsRow,
  type DocumentsRow,
} from '@iotify/data';
import { useT } from '@iotify/ui';
import { createPortal } from 'react-dom';
import { Icon, Modal as KitModal, ScopeAs, usePortalRoot } from '../smart-track/kit';
import { TicketDrawer } from '../tickets/TicketDrawer';
import { TicketViewPopup } from '../tickets/TicketViewPopup';
import { sentence, shortId } from '../tickets/format';
import type { TicketAction, TicketData } from '../tickets/useTicketData';
// 22 Dec 2026: the Service Desk's pop-up styles (Close ticket uses its ActionConfirm), in its order
import '../tickets/tickets.css';
import '../tickets/tickets.fix.css';
import '../tickets/ref.css';
// the Create ticket drawer's message toolbar and box are styled here (21 Dec 2026)
import '../tickets/support.css';
import { configType } from './demo';
import { ALERT_SOURCE, type AlertSettings } from '../manage/alerts/persist';
import { formatStamp, localStamp } from './time';
import { NS, aboutText, typeText } from './locales';
import { alertStyle } from './demo';
import { alertKey, descShown, ownDetail, type AlertRow } from './side';
import './handling.css';

const CHANNELS = ['PUSH', 'EMAIL', 'SMS'] as const;
type Ch = (typeof CHANNELS)[number];
export type AlertState = 'new' | 'acknowledged' | 'resolved';

export interface Plan {
  /** The vehicle's rule for this alert type exists. */
  rule: boolean;
  /** Level 0 channels (the rule's notify settings). */
  channels: Ch[];
  escalation: boolean;
  occurrenceHours: number;
  levels: {
    conditions: { type: string; value: number | null }[];
    channels: Ch[];
    recipients: number;
    names: string[];
    /** Raise a ticket automatically when this level is reached (21 Dec 2026). */
    ticket: boolean;
  }[];
  level0Recipients: number;
  /** Level 0 recipients by name (20 Dec 2026: shown on the timeline). */
  level0Names: string[];
  /** The rule's threshold and unit (Overspeed: the configured speed limit, 20 Dec 2026). */
  threshold: number | null;
  thresholdUnit: string | null;
}

export interface Handling {
  state: AlertState;
  ack?: AlertActivityRow;
  res?: AlertActivityRow;
  activity: AlertActivityRow[];
  /** Files attached to this alert's actions (23 Dec 2026, Heeba), by activity id. */
  files: Map<string, DocumentsRow[]>;
}

/* ------------------------------------------------------------------ attachments and the change window */

/** Attachments of an acknowledgement or resolution (23 Dec 2026, Heeba): core.documents rows owned by
 *  the gps.alert_activity row, the Support Centre's limits (up to 5 files, 1 MB each). */
export const DOC_OWNER = 'gps.alert_activity';
const MAX_FILES = 5;
const MAX_BYTES = 1024 * 1024;
/** Undo / edit of an acknowledgement or resolution (23 Dec 2026, Heeba: "for a certain period of time"):
 *  only by the person who did it, within this many minutes of doing it. */
export const CHANGE_WINDOW_MIN = 15;

interface PickedFile {
  id?: string;
  name: string;
  size: number;
  type: string;
  content: unknown;
}
async function readPicked(f: File): Promise<PickedFile> {
  const bytes = new Uint8Array(await f.arrayBuffer());
  let hex = '';
  for (const b of bytes) hex += b.toString(16).padStart(2, '0');
  return { name: f.name, size: f.size, type: f.type, content: `\\x${hex}` };
}
function bytesOf(content: unknown): Uint8Array | null {
  if (content == null) return null;
  if (content instanceof Uint8Array) return content;
  if (typeof content === 'object') {
    const data = (content as { data?: unknown }).data;
    return Array.isArray(data) ? Uint8Array.from(data as number[]) : null;
  }
  if (typeof content !== 'string') return null;
  if (content.startsWith('\\x')) {
    const hex = content.slice(2);
    const out = new Uint8Array(hex.length / 2);
    for (let i = 0; i < out.length; i++) out[i] = parseInt(hex.substr(i * 2, 2), 16);
    return out;
  }
  try {
    return Uint8Array.from(atob(content), (c) => c.charCodeAt(0));
  } catch {
    return null;
  }
}
function openPicked(f: { name: string; type?: string | null; content: unknown }) {
  const bytes = bytesOf(f.content);
  if (!bytes) return;
  const type = f.type || (/\.pdf$/i.test(f.name) ? 'application/pdf' : /\.png$/i.test(f.name) ? 'image/png' : /\.jpe?g$/i.test(f.name) ? 'image/jpeg' : 'application/octet-stream');
  const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type }));
  if (['application/pdf', 'image/jpeg', 'image/png'].includes(type)) window.open(url, '_blank', 'noopener');
  else {
    const a = document.createElement('a');
    a.href = url;
    a.download = f.name;
    document.body.appendChild(a);
    a.click();
    a.remove();
  }
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
const sizeText = (n: number) => (n < 1024 ? `${n} B` : n < 1024 * 1024 ? `${Math.round(n / 1024)} KB` : `${(n / 1048576).toFixed(1)} MB`);

/** Everything the page needs for alert handling: saved actions and each rule's escalation plan. */
export function useAlertHandling(companyId: string, configs: AlertConfigsRow[]) {
  const company = Number(companyId);
  const activity = useAlertActivity({ company_id: company });
  const docs = useDocuments({ company_id: company, owner_table: DOC_OWNER });
  const settings = useRuleSettings({ company_id: company, source_table: ALERT_SOURCE } as never);
  const recipients = useNotificationRecipients({ company_id: company, source_table: ALERT_SOURCE } as never);
  // directory users' names for the recipients saved by user id (20 Dec 2026: names on the timeline)
  const users = useFleetUsers(companyId);

  const byAlert = useMemo(() => {
    const m = new Map<string, AlertActivityRow[]>();
    for (const r of activity.data ?? []) {
      const l = m.get(r.alert_key) ?? [];
      l.push(r);
      m.set(r.alert_key, l);
    }
    for (const l of m.values()) l.sort((a, b) => Date.parse(a.created_at ?? '') - Date.parse(b.created_at ?? ''));
    return m;
  }, [activity.data]);

  const plans = useMemo(() => {
    const set = new Map((settings.data ?? []).map((s) => [String(s.source_id), s.settings as AlertSettings]));
    const userName = new Map((users.data ?? []).map((u) => [u.id, u.name]));
    // per rule and level: one entry per person (key) with the name shown
    const rec = new Map<string, Map<number, Map<string, string>>>();
    for (const r of recipients.data ?? []) {
      const byLevel = rec.get(String(r.source_id)) ?? new Map<number, Map<string, string>>();
      const who = byLevel.get(r.level ?? 0) ?? new Map<string, string>();
      const key = r.user_id != null ? `u${r.user_id}` : `c${(r.name ?? r.address ?? '').toLowerCase()}`;
      const name = r.user_id != null ? userName.get(String(r.user_id)) ?? '' : (r.name || r.address || '');
      if (!who.has(key) || (!who.get(key) && name)) who.set(key, name);
      byLevel.set(r.level ?? 0, who);
      rec.set(String(r.source_id), byLevel);
    }
    const names = (m?: Map<string, string>) => [...(m?.values() ?? [])].filter(Boolean);
    const m = new Map<string, Plan>();
    for (const c of configs) {
      const type = configType(c.alert_type);
      if (!type || c.enabled === false) continue;
      const s = set.get(String(c.id));
      const r = rec.get(String(c.id));
      const esc = s?.escalation;
      m.set(`${c.asset_id}|${type}`, {
        rule: true,
        channels: CHANNELS.filter((ch) =>
          ch === 'PUSH' ? c.notify_push : ch === 'EMAIL' ? c.notify_email : c.notify_sms,
        ),
        escalation: !!esc?.enabled,
        occurrenceHours: esc?.occurrenceHours ?? 24,
        levels: (esc?.levels ?? [])
          .map((l, i) => ({ ...l, n: i + 1 }))
          .filter((l) => l.enabled)
          .map((l) => ({
            conditions: l.conditions,
            channels: CHANNELS.filter((ch) => l.channels.includes(ch)),
            recipients: r?.get(l.n)?.size ?? 0,
            names: names(r?.get(l.n)),
            // 22 Dec 2026: on by default (a level saved before the option existed counts as on)
            ticket: l.ticket ?? true,
          })),
        level0Recipients: r?.get(0)?.size ?? 0,
        level0Names: names(r?.get(0)),
        threshold: c.threshold ?? null,
        thresholdUnit: c.threshold_unit ?? null,
      });
    }
    return m;
  }, [configs, settings.data, recipients.data, users.data]);

  const handlingOf = (a: AlertRow): Handling => {
    const list = byAlert.get(alertKey(a)!) ?? [];
    const ack = list.find((x) => x.kind === 'acknowledged');
    const res = list.find((x) => x.kind === 'resolved');
    const ids = new Set(list.map((x) => x.id));
    const files = new Map<string, DocumentsRow[]>();
    for (const d of docs.data ?? []) {
      if (!ids.has(d.owner_id)) continue;
      const l = files.get(d.owner_id) ?? [];
      l.push(d);
      files.set(d.owner_id, l);
    }
    return { state: res ? 'resolved' : ack ? 'acknowledged' : 'new', ack, res, activity: list, files };
  };
  const planOf = (a: AlertRow): Plan =>
    plans.get(`${a.assetId}|${a.type}`) ?? {
      rule: false,
      channels: [],
      escalation: false,
      occurrenceHours: 24,
      levels: [],
      level0Recipients: 0,
      level0Names: [],
      threshold: null,
      thresholdUnit: null,
    };
  return {
    handlingOf,
    planOf,
    refetch: () => {
      void docs.refetch();
      return activity.refetch();
    },
    isPending: activity.isPending,
    error: activity.error ?? settings.error ?? recipients.error,
  };
}

/* ------------------------------------------------------------------ escalation progress (demo) */

type StepState = 'done' | 'pending' | 'notReached' | 'stopped';
interface Step {
  n: number;
  state: StepState;
  at: number | null;
  /** When the level will be reached if nothing changes (pending). */
  due: number | null;
  conditions: { type: string; value: number | null }[];
  channels: Ch[];
  recipients: number;
  names: string[];
  ticket: boolean;
}

/** When a level's conditions are met (minutes after the trigger), given the acknowledge / resolve times. */
function levelTime(
  conds: { type: string; value: number | null }[],
  t0: number,
  ackAt: number | null,
  resAt: number | null,
): number | null {
  const times: number[] = [];
  for (const c of conds) {
    const v = (c.value ?? 0) * 60_000;
    if (c.type === 'IMMEDIATELY') times.push(t0);
    else if (c.type === 'NOT_ACKNOWLEDGED') {
      const at = t0 + v;
      if (ackAt == null || ackAt > at) times.push(at);
    } else if (c.type === 'UNRESOLVED' || c.type === 'ACTIVE_FOR') times.push(t0 + v);
    // OCCURS and THRESHOLD need live readings: not worked out in the demo
  }
  const at = times.length ? Math.min(...times) : null;
  if (at == null) return null;
  if (resAt != null && resAt <= at) return null;
  return at;
}

export function escalationSteps(a: AlertRow, plan: Plan, h: Handling, now: number) {
  const t0 = Date.parse(a.ts);
  const ackAt = h.ack?.created_at ? Date.parse(h.ack.created_at) : null;
  const resAt = h.res?.created_at ? Date.parse(h.res.created_at) : null;
  const steps: Step[] = (plan.escalation ? plan.levels : []).map((l, i) => {
    const at = levelTime(l.conditions, t0, ackAt, resAt);
    const state: StepState =
      at != null && at <= now ? 'done' : resAt != null ? 'stopped' : at != null ? 'pending' : 'notReached';
    return { n: i + 1, state, at: state === 'done' ? at : null, due: state === 'pending' ? at : null, ...l };
  });
  const reached = steps.filter((s) => s.state === 'done');
  const level = reached.length ? Math.max(...reached.map((s) => s.n)) : 0;
  const escState: 'none' | 'running' | 'waiting' | 'done' | 'stopped' = !plan.escalation || !steps.length
    ? 'none'
    : h.state === 'resolved'
      ? 'stopped'
      : steps.every((s) => s.state === 'done')
        ? 'done'
        : steps.some((s) => s.state === 'pending')
          ? level
            ? 'running'
            : 'waiting'
          : 'waiting';
  return { steps, level, escState };
}

/** 22 Dec 2026, Heeba ("each time a popup is open the table header is visible; move it under the layer"):
 *  the panel's pop-ups are drawn on the page body (the page's portal, inside its style scope), so their
 *  backdrop covers the whole page, the Alert List's sticky header included (inside the side column they
 *  stayed in that column's layer). */
function Modal(props: Parameters<typeof KitModal>[0]) {
  const root = usePortalRoot();
  return root ? createPortal(<KitModal {...props} />, root) : null;
}

/** Automatic ticket (21 Dec 2026, Heeba): the first reached escalation level that is set to raise a
 *  ticket (any one of its conditions hit), with when it was reached; null when none is due. */
export function autoTicketLevel(a: AlertRow, plan: Plan, h: Handling, now: number) {
  if (!plan.escalation || !plan.levels.some((l) => l.ticket)) return null;
  const s = escalationSteps(a, plan, h, now).steps.find((x) => x.ticket && x.state === 'done' && x.at != null);
  return s ? { level: s.n, at: s.at! } : null;
}

/* ------------------------------------------------------------------ table cell */

export function StatusCell({ state, level }: { state: AlertState; level: number }) {
  const t = useT(NS);
  return (
    <span className="ah-cell">
      <span className={`ah-pill is-${state}`}>{t(`handle.state.${state}`)}</span>
      {/* level chip only once escalated (17 Dec 2026, Heeba: L0 not needed) */}
      {level > 0 && (
        <span className="ah-lvl is-up" title={t('handle.levelN', { n: level })}>
          L{level}
        </span>
      )}
    </span>
  );
}

/* ------------------------------------------------------------------ side panel */

const minutes = (ms: number) => Math.max(0, Math.floor(ms / 60_000));
function durationText(t: (k: string, o?: Record<string, unknown>) => string, ms: number) {
  const m = minutes(ms);
  if (m < 60) return t('handle.min', { n: m });
  const h = Math.floor(m / 60);
  if (h < 24) return t('handle.hm', { h, m: m % 60 });
  return t('handle.dh', { d: Math.floor(h / 24), h: h % 24 });
}
const stamp = (iso?: string | null) => (iso ? formatStamp(localStamp(new Date(iso))) : '—');

/** The ticket raised from an alert (same vehicle, alert type and alert time), if any. Shared by the
 *  handling panel and the table's Ticket column (23 Dec 2026). */
export function ticketForAlert(data: TicketData | undefined, alert: AlertRow) {
  return data?.tickets.find(
    (x) =>
      x.source === 'Alert' &&
      x.asset_id === alert.assetId &&
      x.alert_type === alert.type &&
      Date.parse(x.alert_at ?? '') === Date.parse(alert.ts),
  );
}

/** A request from the table's Ticket column (23 Dec 2026, Heeba): open the Create ticket drawer or the
 *  ticket for this alert; `n` makes a repeated click a new request. */
export interface TicketRequest {
  key: string;
  kind: 'create' | 'view';
  n: number;
}

export function AlertHandling({
  alert,
  companyId,
  plan,
  handling,
  onSaved,
  tickets,
  request,
  facts,
}: {
  /** 26 Dec 2026 (Heeba): an alert's own compact facts tile under Alert Status, beside where Overspeed
   *  shows its speed tile (fuel alerts: "Fuel at this alert", FuelCard). */
  facts?: ReactNode;
  /** the table's Ticket column asked to open the drawer or the ticket (for this alert when its key matches) */
  request?: TicketRequest | null;
  alert: AlertRow;
  companyId: string;
  plan: Plan;
  handling: Handling;
  onSaved: () => void;
  /** Create ticket on every alert (21 Dec 2026, Heeba): the Service Desk's tickets and actions; the
   *  ticket opens in the Service Desk (its From alerts list). */
  tickets?: {
    data: TicketData;
    apply: (a: TicketAction) => Promise<{ id?: string; ids?: string[] }>;
    onOpen: (id: string) => void;
  };
}) {
  const t = useT(NS);
  const auth = useAuth();
  const me = auth.user?.name ?? 'User';
  const myId = auth.user?.id == null ? null : Number(auth.user.id);
  const save = useSaveBatch();
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const h = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(h);
  }, []);
  const [dlg, setDlg] = useState<'ack' | 'res' | null>(null);
  const [text, setText] = useState('');
  // 23 Dec 2026, Heeba: attachments in the Acknowledge / Resolve pop-ups; edit and undo for a while after
  const [files, setFiles] = useState<PickedFile[]>([]);
  const [fileErr, setFileErr] = useState<string | null>(null);
  const [editing, setEditing] = useState<AlertActivityRow | null>(null);
  const [undoing, setUndoing] = useState<AlertActivityRow | null>(null);
  // 28 Dec 2026, Heeba: after Acknowledge / Resolve a toast with Undo (8 s); Edit / Undo also beside the status
  const [done, setDone] = useState<{ id: string; docs: string[]; kind: 'acknowledged' | 'resolved'; n: number } | null>(null);
  const [undone, setUndone] = useState(0);
  const portal = usePortalRoot();
  useEffect(() => {
    if (!done) return;
    const h = window.setTimeout(() => setDone(null), 8000);
    return () => window.clearTimeout(h);
  }, [done]);
  useEffect(() => {
    if (!undone) return;
    const h = window.setTimeout(() => setUndone(0), 3000);
    return () => window.clearTimeout(h);
  }, [undone]);
  const [comment, setComment] = useState('');
  const [tried, setTried] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [tkForm, setTkForm] = useState(false);
  // The ticket raised from this alert (same vehicle, alert type and alert time), if any.
  const ticket = ticketForAlert(tickets?.data, alert);
  // 22 Dec 2026, Heeba ("one Resolve for both"): resolving the alert also resolves its ticket, when the
  // ticket is still open and this user may resolve it (the Service Desk's own rule: `next` has Resolved).
  const ticketDone = !!ticket && (ticket.status === 'Resolved' || ticket.status === 'Closed');
  const resolveTicketToo = !!ticket && !ticketDone && !!ticket.next?.includes('Resolved' as never);
  // 22 Dec 2026, Heeba: the ticket opens in the Support Centre's View Ticket pop-up on this page
  const [viewTk, setViewTk] = useState(false);
  // the table's Ticket column (23 Dec 2026): + opens the Create ticket drawer, the ticket id opens the ticket
  useEffect(() => {
    if (!request || request.key !== alertKey(alert)) return;
    if (request.kind === 'view') setViewTk(true);
    else if (tickets?.data.can.create) setTkForm(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only a new request opens it
  }, [request]);
  // 22 Dec 2026, Heeba ("use the space near the alert name"; status and level removed the same day as repeated
  // info): the ticket link sits in the panel header (AlertHead in side.tsx gives the slot)
  const [headSlot, setHeadSlot] = useState<HTMLElement | null>(null);
  useLayoutEffect(() => setHeadSlot(document.getElementById('ah-head-ticket')), []);
  const alertText = [alert.label, alert.plateNo, formatStamp(alert.at), alert.location].filter(Boolean).join(' · ');
  const PRIO: Record<string, string> = { CRITICAL: 'Critical', HIGH: 'High', MEDIUM: 'Medium', LOW: 'Low' };

  const { steps, level, escState } = escalationSteps(alert, plan, handling, now);
  const t0 = Date.parse(alert.ts);
  const end = handling.res?.created_at ? Date.parse(handling.res.created_at) : now;
  const who = (r?: AlertActivityRow) =>
    r ? (r.author_id != null && r.author_id === myId ? t('handle.you', { name: r.author_name }) : r.author_name) : '—';

  const write = async (kind: AlertActivityRow['kind'], body: string, attach: PickedFile[] = [], prev?: AlertActivityRow | null) => {
    setError(null);
    const at = new Date().toISOString();
    const id = prev?.id ?? `${companyId}-AA-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
    const had = prev ? (handling.files.get(prev.id) ?? []) : [];
    const keep = new Set(attach.filter((x) => x.id).map((x) => x.id!));
    const gone = had.filter((d) => !keep.has(d.id));
    const added = attach
      .filter((x) => !x.id)
      .map((x) => ({
        id: `DOC-${crypto.randomUUID()}`,
        company_id: Number(companyId),
        owner_table: DOC_OWNER,
        owner_id: id,
        kind: kind === 'resolved' ? 'resolution' : 'acknowledgement',
        file_name: x.name,
        mime_type: x.type || null,
        size_bytes: x.size,
        content: x.content,
        uploaded_by: myId,
      }));
    try {
      await save.mutateAsync({
        upserts: [
          {
            table: 'alert_activity',
            rows: [
              {
                id,
                company_id: Number(companyId),
                alert_key: alertKey(alert)!,
                asset_id: Number(alert.assetId) || null,
                alert_type: alert.type,
                kind,
                body: body.trim() || null,
                author_id: prev ? prev.author_id : myId,
                author_name: prev ? prev.author_name : me,
                created_at: prev?.created_at ?? at,
                updated_at: at,
              },
            ],
          },
          ...(added.length ? [{ table: 'documents', rows: added }] : []),
        ],
        ...(gone.length ? { deletes: [{ table: 'documents', keys: gone.map((d) => ({ id: d.id })) }] } : {}),
      } as never);
      onSaved();
      return { id, docs: added.map((d) => d.id) };
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      return null;
    }
  };
  const close = () => {
    setDlg(null);
    setEditing(null);
    setFiles([]);
    setFileErr(null);
    setText('');
    setTried(false);
    setError(null);
  };
  const confirm = async () => {
    if (dlg === 'res' && !text.trim()) return setTried(true);
    const remarks = text;
    const kind = dlg === 'ack' ? 'acknowledged' : 'resolved';
    const saved = await write(kind, remarks, files, editing);
    if (!saved) return;
    const both = !editing && dlg === 'res' && resolveTicketToo && ticket && tickets;
    // a new acknowledgement / resolution (not an edit) shows the toast with Undo
    if (!editing) setDone((d) => ({ id: saved.id, docs: saved.docs, kind, n: (d?.n ?? 0) + 1 }));
    close();
    if (both) {
      try {
        await tickets.apply({ kind: 'status', id: ticket.id, status: 'Resolved', resolution: remarks.trim() });
      } catch (e) {
        // the alert is resolved; the ticket's own refusal (Neon's text) shows under the panel
        setError(t('handle.ticketResolveError', { id: shortId(ticket.id), msg: e instanceof Error ? e.message : String(e) }));
      }
    }
  };
  const pick = async (list: FileList | null) => {
    setFileErr(null);
    const picked = Array.from(list ?? []);
    if (files.length + picked.length > MAX_FILES) return setFileErr(t('handle.files.tooMany', { n: MAX_FILES }));
    const big = picked.find((x) => x.size > MAX_BYTES);
    if (big) return setFileErr(t('handle.files.tooBig', { name: big.name }));
    const read = await Promise.all(picked.map(readPicked));
    setFiles((l) => [...l, ...read]);
  };
  // edit and undo: only your own acknowledgement / resolution, within CHANGE_WINDOW_MIN minutes
  const leftMin = (r?: AlertActivityRow) => {
    if (!r || r.author_id == null || r.author_id !== myId) return 0;
    const left = Date.parse(r.created_at ?? '') + CHANGE_WINDOW_MIN * 60_000 - now;
    return left > 0 ? Math.min(CHANGE_WINDOW_MIN, Math.ceil(left / 60_000)) : 0;
  };
  const canChange = (r: AlertActivityRow) =>
    (r.kind === 'resolved' || (r.kind === 'acknowledged' && handling.state !== 'resolved')) && leftMin(r) > 0;
  const startEdit = (r: AlertActivityRow) => {
    setEditing(r);
    setText(r.body ?? '');
    setFiles((handling.files.get(r.id) ?? []).map((d) => ({ id: d.id, name: d.file_name, size: d.size_bytes, type: d.mime_type ?? '', content: d.content })));
    setDlg(r.kind === 'resolved' ? 'res' : 'ack');
  };
  const undo = async () => {
    if (!undoing) return;
    setError(null);
    const docsOf = handling.files.get(undoing.id) ?? [];
    try {
      await save.mutateAsync({
        deletes: [
          ...(docsOf.length ? [{ table: 'documents', keys: docsOf.map((d) => ({ id: d.id })) }] : []),
          { table: 'alert_activity', keys: [{ id: undoing.id }] },
        ],
      } as never);
      setUndoing(null);
      onSaved();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  };
  // the toast's Undo: removes the action just saved (and its files) at once, no confirm (it was saved seconds ago);
  // a resolution that also resolved the ticket asks first, because the ticket stays resolved
  const undoJustDone = async () => {
    if (!done) return;
    const row = handling.activity.find((r) => r.id === done.id);
    if (done.kind === 'resolved' && ticket && ticketDone && row) {
      setDone(null);
      return setUndoing(row);
    }
    setError(null);
    const docs = [...new Set([...done.docs, ...(handling.files.get(done.id) ?? []).map((d) => d.id)])];
    try {
      await save.mutateAsync({
        deletes: [
          ...(docs.length ? [{ table: 'documents', keys: docs.map((id) => ({ id })) }] : []),
          { table: 'alert_activity', keys: [{ id: done.id }] },
        ],
      } as never);
      setDone(null);
      setUndone((n) => n + 1);
      onSaved();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  };
  // Edit / Undo beside the status: your latest acknowledgement or resolution while it can still be changed
  const mine = handling.res && canChange(handling.res) ? handling.res : handling.ack && canChange(handling.ack) ? handling.ack : null;
  const addComment = async () => {
    if (!comment.trim() || save.isPending) return;
    if (await write('comment', comment)) setComment('');
  };

  // Escalation shown only as far as it is relevant (progressive disclosure)
  const hasEsc = !!plan.rule && !!plan.escalation && steps.length > 0;
  const started = hasEsc && steps.some((s) => s.state === 'done');

  // Activity history: the trigger (only when the timeline does not show it), the reached levels and the
  // saved actions, oldest first; a level's notification is on the level's line, not a separate event
  type Item = { at: number; title: string; by: string; extra?: string; body?: string | null; kind: string; self?: boolean; row?: AlertActivityRow };
  // 21 Dec 2026, Heeba ("why 2 data?"): only people's actions (acknowledge, comments, resolve); the
  // trigger and the levels reached are the Escalation timeline's and the Alert triggered tile's, not repeated
  const resolvedBy =
    (ticket &&
      tickets?.data.events
        .filter((e) => e.ticket_id === ticket.id && e.kind === 'Resolved')
        .sort((a, b) => Date.parse(b.created_at ?? '') - Date.parse(a.created_at ?? ''))[0]?.author) ||
    '—';
  const closedBy =
    (ticket &&
      tickets?.data.events
        .filter((e) => e.ticket_id === ticket.id && e.kind === 'Closed')
        .sort((a, b) => Date.parse(b.created_at ?? '') - Date.parse(a.created_at ?? ''))[0]?.author) ||
    '—';
  const items: Item[] = [
    ...handling.activity.map((r) => ({
      at: Date.parse(r.created_at ?? ''),
      title: t(`handle.act.${r.kind}`),
      by: r.author_name ?? '—',
      body: r.body,
      kind: r.kind,
      self: r.author_id != null && r.author_id === myId,
      row: r,
    })),
    // the ticket raised from this alert (21 Dec 2026)
    ...(ticket
      ? [
          {
            at: Date.parse(ticket.created_at ?? ''),
            title: t('handle.ticketAct', { id: shortId(ticket.id) }),
            by: ticket.reporter ?? '—',
            kind: 'ticket',
            self: ticket.reporter_id != null && Number(ticket.reporter_id) === myId,
          },
        ]
      : []),
    // 22 Dec 2026: the ticket's resolution (here or in the Service Desk), from its history
    ...(ticket && ticketDone && ticket.resolved_at
      ? [
          {
            at: Date.parse(ticket.resolved_at),
            title: t('handle.ticketResolvedAct', { id: shortId(ticket.id) }),
            by: resolvedBy,
            body: ticket.resolution,
            kind: 'ticketResolved',
            self: resolvedBy === me,
          },
        ]
      : []),
    // 22 Dec 2026: the ticket's closing (here, in the Service Desk or automatically)
    ...(ticket && ticket.status === 'Closed' && ticket.closed_at
      ? [
          {
            at: Date.parse(ticket.closed_at),
            title: t('handle.ticketClosedAct', { id: shortId(ticket.id) }),
            by: closedBy,
            kind: 'ticketClosed',
            self: closedBy === me,
          },
        ]
      : []),
  ].sort((x, y) => x.at - y.at);

  // one timeline: escalation levels (when started) + people's actions; 23 Dec 2026, Heeba ("reverse the
  // escalation and activity timeline"): oldest first, so it reads in order; a level not reached yet last
  type EscRow = { kind: 'esc'; key: string; time: number; n: number; s: Step };
  type ActRow = { kind: 'act'; key: string; time: number; n: number; x: Item };
  const escEntries = started
    ? [
        { n: 0, state: 'done' as StepState, at: t0, due: null, conditions: [], channels: plan.channels, recipients: plan.level0Recipients, names: plan.level0Names },
        ...steps,
      ]
    : [];
  const rows: (EscRow | ActRow)[] = [
    ...escEntries.map((e) => ({ kind: 'esc' as const, key: `l${e.n}`, time: e.at ?? e.due ?? Number.POSITIVE_INFINITY, n: e.n, s: e as Step })),
    ...items.map((x, i) => ({ kind: 'act' as const, key: `a${i}`, time: x.at, n: -1, x })),
  ].sort((p, q) => p.time - q.time || p.n - q.n);

  const condText = (c: { type: string; value: number | null }) =>
    t(`handle.cond.${c.type}`, { v: c.value ?? '—', h: plan.occurrenceHours }) +
    (c.type === 'OCCURS' || c.type === 'THRESHOLD' ? ` (${t('handle.notEvaluated')})` : '');
  const chState = (ch: Ch, list: Ch[], reached: boolean): 'sent' | 'pending' | 'off' =>
    !list.includes(ch) ? 'off' : reached ? 'sent' : 'pending';
  // Notification status of the current level (level 0 = the initial alert)
  const curChannels = level ? (steps.find((s) => s.n === level)?.channels ?? []) : plan.channels;

  return (
    <section className="td-card ah" aria-label={t('handle.statusTitle')}>
      {/* Alert status */}
      <div className="ah-sec">
        <h3 className="ah-h">
          <Icon name="ShieldCheck" size={15} />
          {t('handle.statusTitle')}
          {ownDetail(alert) && (
            <span className="ah-detail" title={ownDetail(alert)}>
              ({ownDetail(alert)})
            </span>
          )}
        </h3>
        {/* duration and escalation level side by side on one line (17 Dec 2026, Heeba) */}
        <dl className="ah-kpis">
          {/* 21 Dec 2026, Heeba: Alert triggered as a tile the size of Escalation status, highlighted, with
              the time since it triggered inside it */}
          <div className="ah-kpis__when">
            <dt>
              <Icon name="Clock" size={12} />
              {t('handle.triggeredAt')}
              <span
                className={`ah-tag ah-tag--time is-${handling.state}`}
                title={t(handling.state === 'resolved' ? 'handle.elapsedStopped' : 'handle.elapsed')}
              >
                {durationText(t, end - t0)}
              </span>
            </dt>
            <dd>
              <b>{formatStamp(alert.at)}</b>
            </dd>
          </div>
          {/* 20 Dec 2026 (brief #7): the escalation status as a coloured pill (none / pending / in
              progress / completed / stopped), with the level reached */}
          {/* 21 Dec 2026, Heeba: the tile takes the grey pill's style; the pill inside its own colour */}
          <div className="ah-kpis__esc">
            <dt>
              <Icon name="TrendingUp" size={12} />
              {t('handle.escStatus')}
            </dt>
            <dd>
              <span className={`ah-esc is-${escState}`} title={t(`handle.escState.${escState}`)}>
                <Icon name="TrendingUp" size={12} />
                {t(`handle.escPill.${escState}`)}
                {hasEsc && level > 0 && <em>· {t('handle.levelN', { n: level })}</em>}
              </span>
            </dd>
          </div>
        </dl>
        {/* 20 Dec 2026 (brief #6): Overspeed only: the vehicle's configured speed limit (Alert
            Configuration) against the speed recorded with the alert */}
        {alert.type === 'OVERSPEED' && <OverspeedFacts speed={alert.speed} plan={plan} />}
        {/* 28 Dec 2026, Heeba: Edit / Undo of your own acknowledgement or resolution sit here, beside the status, while
            the 15 minutes last (they were under the entry in the timeline) */}
        {mine && (
          <div className={`ah-mine is-${mine.kind}`}>
            <Icon name={mine.kind === 'resolved' ? 'CircleCheck' : 'CheckCheck'} size={13} />
            <span className="ah-mine__text">{t(mine.kind === 'resolved' ? 'handle.change.mineRes' : 'handle.change.mineAck')}</span>
            <span className="ah-mine__acts">
              <button type="button" onClick={() => startEdit(mine)}>
                <Icon name="Pencil" size={11} />
                {t('handle.change.edit')}
              </button>
              <button type="button" className="is-undo" onClick={() => setUndoing(mine)}>
                <Icon name="Undo2" size={11} />
                {t('handle.change.undo')}
              </button>
              <small>{t('handle.change.left', { n: leftMin(mine) })}</small>
            </span>
          </div>
        )}
        {/* 22 Dec 2026, Heeba ("why is there duplication? keep timeline drop others"): the Acknowledged by /
            Resolved by / Resolution remarks rows are gone; the same facts are in the Escalation & Activity
            timeline below. */}
      </div>

      {/* 29 Dec 2026, Heeba: the alert's own facts (fuel alerts: Fuel at This Alert) are a section of their own,
          between Alert Status and Escalation & Activity */}
      {facts && <div className="ah-sec ah-sec--facts">{facts}</div>}

      {/* 21 Dec 2026, Heeba ("why 2 headings, can it be one?"): Escalation and Activity History are one
          section: the escalation levels (only when the vehicle's rule has escalation) and people's actions
          (acknowledge, updates, resolve) in ONE timeline, newest first (a level not reached yet on top, by its
          due time); the comment box under it. Same compact two-row entries as before. */}
      <div className="ah-sec">
        <h3 className="ah-h">
          <Icon name="History" size={15} />
          {t('handle.escActTitle')}
        </h3>
        {!rows.length && <p className="ah-act__none">{t('handle.noActions')}</p>}
        {/* 22 Dec 2026, Heeba ("use the timeline UI from the Support Centre"): the same markup and look as the
            ticket's Activity History (tickets/Activity.tsx; support.css, scoped by the .st-tickets wrapper):
            dot, card with who (sent ↗ / received ↙) and what on the header line, time on the right, note
            under it; your own entries green, other people's and the System's blue. Newest first as before. */}
        {rows.length > 0 && (
        <div className="st-tickets ah-tktl">
        <ol className="tr-act__list">
          {rows.map((r) => {
            const line = (self: boolean, name: string, title: ReactNode, at: number | null, extra?: ReactNode, right?: ReactNode) => (
              <div className="tr-act__top">
                <span className="tr-act__line">
                  <span className="tr-act__by" title={t(self ? 'handle.tl.sent' : 'handle.tl.received')}>
                    <svg viewBox="0 0 24 24" width="11" height="11" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      {self ? <path d="M7 17 17 7M9 7h8v8" /> : <path d="M17 7 7 17M15 17H7V9" />}
                    </svg>
                    <b className="tr-act__who">{self ? t('handle.tl.you') : name}</b>
                    <span className="tr-act__sep" aria-hidden="true">·</span>
                  </span>
                  <b className="tr-act__title">{title}</b>
                  {extra}
                </span>
                {/* 24 Dec 2026, Heeba: the Push / Email / SMS pills at the right end of the line, before the time */}
                {right && <span className="ah-tl__chs">{right}</span>}
                {at != null && (
                  <time className="tr-act__when">
                    <Icon name="Clock" size={11} />
                    {stamp(new Date(at).toISOString())}
                  </time>
                )}
              </div>
            );
            if (r.kind === 'act') {
              const x = r.x;
              const cls = { acknowledged: 'status', comment: 'comment', resolved: 'resolved', ticket: 'created', ticketResolved: 'resolved', ticketClosed: 'closed' }[x.kind] ?? x.kind;
              return (
                <li key={r.key} className={`tr-act__item is-${cls}${x.self ? ' is-self' : ' is-other'}`}>
                  <span className="tr-act__dot" aria-hidden="true">
                    <Icon name={x.kind === 'comment' ? 'History' : x.kind.startsWith('ticket') ? 'Ticket' : x.kind === 'resolved' ? 'CircleCheck' : 'CheckCheck'} size={12} />
                  </span>
                  <div className="tr-act__card">
                    {line(!!x.self, x.by, x.title, x.at)}
                    {x.body && (
                      <div className="tr-act__note" dir="auto">
                        {x.body}
                      </div>
                    )}
                    {x.row && (handling.files.get(x.row.id)?.length ?? 0) > 0 && (
                      <div className="ah-files">
                        {handling.files.get(x.row.id)!.map((d) => (
                          <button key={d.id} type="button" className="ah-file" title={t('handle.files.open', { name: d.file_name })} onClick={() => openPicked({ name: d.file_name, type: d.mime_type, content: d.content })}>
                            <Icon name="Paperclip" size={11} />
                            <span>{d.file_name}</span>
                            <small>{sizeText(d.size_bytes)}</small>
                          </button>
                        ))}
                      </div>
                    )}
                    {x.row && (x.row.updated_at ?? '') !== (x.row.created_at ?? '') && Date.parse(x.row.updated_at ?? '') - Date.parse(x.row.created_at ?? '') > 1000 && (
                      <small className="ah-edited">{t('handle.change.edited', { t: stamp(x.row.updated_at) })}</small>
                    )}
                  </div>
                </li>
              );
            }
            const st = r.s;
            const when = st.at ?? st.due;
            return (
              <li
                key={r.key}
                className={`tr-act__item is-escalated is-other ah-tktl__esc is-${st.state}${st.n === level ? ' is-current' : ''}`}
                title={st.conditions.length ? st.conditions.map(condText).join(t('handle.or')) : undefined}
              >
                <span className="tr-act__dot" aria-hidden="true">
                  <Icon name={st.n === 0 ? 'Bell' : st.state === 'done' ? 'TrendingUp' : 'Clock'} size={12} />
                </span>
                <div className="tr-act__card">
                  {line(
                    false,
                    t('handle.tl.system'),
                    <>
                      {t('handle.levelN', { n: st.n })} – {t(st.n === 0 ? 'handle.tl.trigger' : `handle.tl.${st.state}`)}
                    </>,
                    st.due != null ? null : when,
                    <>
                      {st.due != null && when != null && (
                        <span className="tr-act__val">{t('handle.tl.due', { t: stamp(new Date(when).toISOString()) })}</span>
                      )}
                    </>,
                    st.channels.length ? (
                      <>
                        {st.channels.map((c) => (
                          <span key={c} className="tr-act__val is-to">{t(`handle.ch.${c}`)}</span>
                        ))}
                      </>
                    ) : undefined,
                  )}
                  {st.names.length > 0 && (
                    <div className="tr-act__note" dir="auto">
                      {t('handle.tl.recipients', { names: st.names.join(', ') })}
                    </div>
                  )}
                </div>
              </li>
            );
          })}
        </ol>
        </div>
        )}
        {handling.state !== 'resolved' && (
          <div className="ah-comment">
            <textarea
              rows={4}
              maxLength={2000}
              value={comment}
              placeholder={t('handle.commentPh')}
              aria-label={t('handle.addComment')}
              onChange={(e) => setComment(e.target.value)}
            />
            <button
              type="button"
              // 21 Dec 2026, Heeba: a different look once it can be used (text typed): the primary gradient
              // with a send icon; empty stays the quiet disabled button
              className={`td-btn ah-next ${comment.trim() ? 'td-btn--primary is-ready' : 'td-btn--ghost'}`}
              disabled={!comment.trim() || save.isPending}
              onClick={() => void addComment()}
            >
              {/* 20 Dec 2026 (brief #3): label only; it still adds the comment */}
              {/* 21 Dec 2026, Heeba: same size active and inactive, so the icon is always there */}
              <Icon name="Send" size={13} />
              {t('handle.nextStep')}
            </button>
          </div>
        )}
        {error && !dlg && (
          <p className="ah-err" role="alert">
            {error}
          </p>
        )}
      </div>

      {/* Actions, fixed at the bottom of the column */}
      {/* 22 Dec 2026, Heeba ("why after resolving is Create ticket displayed?"): a resolved alert gets no new
          ticket and no bar (the ticket link is in the header since 22 Dec) */}
      {handling.state !== 'resolved' && (
        <footer className="ah-foot">
          {handling.state === 'acknowledged' ? (
            <span className="ah-acked" title={`${who(handling.ack)} · ${stamp(handling.ack?.created_at)}`}>
              <Icon name="CheckCheck" size={14} />
              <span className="ah-acked__txt">
                <b>{t('handle.acknowledged')}</b>
                <small>{who(handling.ack)}</small>
              </span>
            </span>
          ) : (
            <button type="button" className="td-btn td-btn--primary" onClick={() => setDlg('ack')}>
              <Icon name="Check" size={14} />
              {t('handle.acknowledge')}
            </button>
          )}
          <button
            type="button"
            className={`td-btn ${handling.state === 'acknowledged' ? 'td-btn--primary' : 'td-btn--ghost'}`}
            onClick={() => setDlg('res')}
          >
            <Icon name="CircleCheck" size={14} />
            {t('handle.resolvedBtn')}
          </button>
          {/* 23 Dec 2026, Heeba: Create ticket moved to the table's Ticket column (AlertTable in Screen.tsx) */}
        </footer>
      )}

      {headSlot && tickets && ticket &&
        createPortal(
              <button
                type="button"
                // 22 Dec 2026, Heeba ("keep the ticket like a clickable link, not a button"): a text link
                className="ah-tklink"
                title={`${shortId(ticket.id)} · ${t('handle.ticketStatus', { status: sentence(ticket.status, true) })}\n${t('handle.viewTicketHere')}`}
                onClick={() => setViewTk(true)}
              >
                <Icon name="Ticket" size={14} />
                {shortId(ticket.id)}
                {/* 22 Dec 2026: the ticket's status as a dot (green once resolved or closed) */}
                <span className={`ah-tkdot ${ticketDone ? 'is-done' : 'is-open'}`} aria-hidden="true" />
              </button>,
          headSlot,
        )}

      {tkForm && tickets && (
        <ScopeAs scope="st-tickets">
          <TicketDrawer
            data={tickets.data}
            apply={tickets.apply}
            toast={(msg, bad) => bad && setError(msg)}
            alert={{ type: alert.type, at: alert.ts, location: alert.location ?? (alert.lat != null ? `${alert.lat}, ${alert.lng}` : null), text: alertText, name: typeText(alert.type, alert.label), about: aboutText(alert.type, alertStyle(alert.type).about), detail: descShown(alert), plate: alert.plateNo, when: formatStamp(alert.at), tone: alertStyle(alert.type).tone, icon: <Icon name={alertStyle(alert.type).icon} size={16} /> }}
            preset={{
              asset_id: alert.assetId,
              feature: alert.fuel ? 'N005' : 'N004',
              priority: PRIO[(alert.severity ?? '').toUpperCase()] ?? 'Medium',
              subject: `${alert.label} – ${alert.plateNo}`,
              description: alertText,
            }}
            onClose={() => setTkForm(false)}
            onCreated={() => setTkForm(false)}
          />
        </ScopeAs>
      )}

      {/* 22 Dec 2026, Heeba: the ticket link opens the Support Centre's View Ticket pop-up here */}
      {viewTk && ticket && tickets && (
        <TicketViewPopup companyId={companyId} data={tickets.data} apply={tickets.apply} ticketId={ticket.id} onClose={() => setViewTk(false)} />
      )}

      {dlg && (
        <Modal
          title={t(editing ? (dlg === 'ack' ? 'handle.change.ackTitle' : 'handle.change.resTitle') : dlg === 'ack' ? 'handle.ackTitle' : 'handle.resTitle')}
          width={420}
          onClose={close}
          footer={
            <>
              <button type="button" className="td-btn td-btn--ghost" onClick={close}>
                {t('handle.cancel')}
              </button>
              <button
                type="button"
                className="td-btn td-btn--primary"
                disabled={save.isPending}
                onClick={() => void confirm()}
              >
                {save.isPending ? t('handle.saving') : editing ? t('handle.change.save') : t(dlg === 'ack' ? 'handle.acknowledge' : 'handle.resolve')}
              </button>
            </>
          }
        >
          <div className="ah-dlg">
            {!editing && <p className="ah-dlg__text">{t(dlg === 'ack' ? 'handle.ackText' : 'handle.resText')}</p>}
            <label className="ah-dlg__field">
              <span>
                {t(dlg === 'ack' ? 'handle.ackComment' : 'handle.resLabel')}
                {dlg === 'res' && <em aria-hidden="true"> *</em>}
              </span>
              <textarea
                rows={3}
                maxLength={2000}
                autoFocus
                value={text}
                placeholder={t(dlg === 'ack' ? 'handle.ackPh' : 'handle.resPh')}
                aria-invalid={dlg === 'res' && tried && !text.trim()}
                onChange={(e) => setText(e.target.value)}
              />
              {dlg === 'res' && tried && !text.trim() && <small role="alert">{t('handle.resNeeded')}</small>}
            </label>
            {/* 23 Dec 2026, Heeba: attachments (photos, documents) with the acknowledgement / resolution */}
            <div className="ah-dlg__files">
              <label className={`ah-attach${files.length >= MAX_FILES ? ' is-off' : ''}`}>
                <Icon name="Paperclip" size={13} />
                {t('handle.files.attach')}
                <input
                  type="file"
                  multiple
                  hidden
                  disabled={files.length >= MAX_FILES}
                  onChange={(e) => {
                    void pick(e.target.files);
                    e.target.value = '';
                  }}
                />
              </label>
              {files.length === 0 && <small className="ah-attach__hint">{t('handle.files.hint', { n: MAX_FILES })}</small>}
              {files.map((x, i) => (
                <span key={x.id ?? `n${i}`} className="ah-file is-pill">
                  <button type="button" className="ah-file__name" title={x.name} onClick={() => openPicked(x)}>
                    {x.name}
                  </button>
                  <small>{sizeText(x.size)}</small>
                  <button type="button" className="ah-file__x" aria-label={t('handle.files.remove', { name: x.name })} onClick={() => setFiles((l) => l.filter((_, j) => j !== i))}>
                    <Icon name="X" size={11} />
                  </button>
                </span>
              ))}
              {fileErr && <small className="ah-attach__err" role="alert">{fileErr}</small>}
            </div>
            {!editing && dlg === 'res' && resolveTicketToo && ticket && (
              <div className="ah-dlg__tk">
                <Icon name="Ticket" size={14} />
                <div>
                  <b>{t('handle.resTicketToo', { id: shortId(ticket.id) })}</b>
                  <small>{t('handle.resTicketNote')}</small>
                </div>
              </div>
            )}
            {error && (
              <p className="ah-err" role="alert">
                {error}
              </p>
            )}
          </div>
        </Modal>
      )}

      {/* 23 Dec 2026, Heeba: undo an acknowledgement / resolution (Undo left, Cancel right, as every delete) */}
      {undoing && (
        <Modal
          title={t(undoing.kind === 'resolved' ? 'handle.change.undoResTitle' : 'handle.change.undoAckTitle')}
          width={400}
          onClose={() => setUndoing(null)}
          footer={
            <>
              <button type="button" className="td-btn td-confirm__danger" disabled={save.isPending} onClick={() => void undo()}>
                {save.isPending ? t('handle.saving') : t('handle.change.undo')}
              </button>
              <button type="button" className="td-btn td-btn--ghost" onClick={() => setUndoing(null)}>
                {t('handle.cancel')}
              </button>
            </>
          }
        >
          <div className="ah-dlg">
            <p className="ah-dlg__text">
              {t(undoing.kind === 'resolved' ? (ticket && ticketDone ? 'handle.change.undoResTicket' : 'handle.change.undoResText') : 'handle.change.undoAckText')}
            </p>
            {error && (
              <p className="ah-err" role="alert">
                {error}
              </p>
            )}
          </div>
        </Modal>
      )}
      {/* 28 Dec 2026, Heeba: success toast with Undo after Acknowledge / Resolve (the page's own toast look) */}
      {portal &&
        (done || undone > 0) &&
        createPortal(
          <div className="td-toast ah-toast" role="status" key={done ? `d${done.n}` : `u${undone}`}>
            <Icon name={done ? (done.kind === 'resolved' ? 'CircleCheck' : 'CheckCheck') : 'Undo2'} size={16} />
            <span className="ah-toast__text">
              {done ? t(done.kind === 'resolved' ? 'handle.change.toastRes' : 'handle.change.toastAck') : t('handle.change.toastUndone')}
            </span>
            {done && (
              <button type="button" className="ah-toast__undo" onClick={undoJustDone} disabled={save.isPending}>
                <Icon name="Undo2" size={12} />
                {t('handle.change.undo')}
              </button>
            )}
          </div>,
          portal,
        )}
    </section>
  );
}

/** Overspeed alert: the configured speed limit (the vehicle's Overspeed rule in Alert Configuration) and
 *  the speed recorded with the alert; says by how much the limit was exceeded only when it was. */
function OverspeedFacts({ speed, plan }: { speed: number | null; plan: Plan }) {
  const t = useT(NS);
  const limit = plan.rule ? plan.threshold : null;
  const unit = plan.thresholdUnit && !/km/i.test(plan.thresholdUnit) ? plan.thresholdUnit : null;
  const val = (n: number) => (unit ? `${n} ${unit}` : t('unit.kmh', { n }));
  const rec = speed != null ? Math.round(speed) : null;
  const over = limit != null && rec != null && rec > limit ? rec - limit : null;
  const pct = over != null && limit ? Math.round((over / limit) * 100) : null;
  // 21 Dec 2026, Heeba: a tile like Alert triggered / Escalation status: heading with the speedometer and
  // the excess as a red pill; under it the limit (dark) and the recorded speed (red), two lines in all
  return (
    <div className={`ah-speed2${over != null ? ' is-over' : ''}`}>
      <div className="ah-speed2__head">
        <Icon name="Gauge" size={12} />
        <span>{t('handle.overspeedTitle')}</span>
        {over != null && (
          <span className="ah-speed2__pill">{t('handle.speedOverPill', { n: val(over), pct })}</span>
        )}
      </div>
      <div className="ah-speed2__vals">
        <span title={t('handle.speedLimitFrom')}>
          {t('handle.speedLimit')} <b>{limit != null ? val(limit) : t('handle.speedLimitNone')}</b>
        </span>
        <span className="is-rec">
          {t('handle.speedRecorded')} <b>{rec != null ? val(rec) : '—'}</b>
        </span>
      </div>
    </div>
  );
}
