// User activity log (core.user_activity, migration core/038; bug sheet Report #3, 15 Dec 2026).
// `useActivitySave` is useSaveBatch plus the log: every save adds its activity rows to the SAME
// batch, so the change and its log are written together or not at all. What happened is worked
// out from the batch itself and the rows the screen had already read (before → after):
//   a new row of the section's record table      → RECORD_ADDED   (many at once: RECORDS_IMPORTED)
//   a changed field of an existing row            → RECORD_EDITED  (one log row per field)
//   a deleted row of the section's record table   → RECORD_DELETED
//   a new password hash                           → PASSWORD_CHANGED (values never logged)
// The rows of other tables in the same batch (details, links) count as fields of the record.
import { useCallback, useMemo } from 'react';
import {
  TABLES,
  useCachedRows,
  useSaveBatch,
  type Batch,
  type TableName,
  type UserActivityRow,
} from '@iotify/data';
import { useAuth } from './AuthProvider';

type Row = Record<string, unknown>;

export interface ActivityScope {
  /** The company the changes belong to (null: none). */
  companyId: string | number | null | undefined;
  /** 'Manage', 'Profile', … (the report's Module). */
  module: string;
  /**
   * The record tables of this screen, most important first, with the section each one is:
   * [['tracked_asset', 'Vehicle'], ['device', 'Device']]. The first one found in a batch is the
   * record that batch is about.
   */
  sections: [TableName, string][];
  /** Field names for 'table.column' or 'column' (default: the column in words). */
  labels?: Record<string, string>;
  /** 'table.column' or 'column' never logged (besides ids, dates, files and passwords). */
  skip?: string[];
  /** Action for a changed field (default RECORD_EDITED; My Profile: PROFILE_CHANGED). */
  editAction?: string;
  /** New rows of other tables count as fields set (My Profile's first save of its details). */
  newDetailsAsFields?: boolean;
  /** How a record is named in the log (default: plate, name, IMEI, number, e-mail…). */
  recordName?: (table: TableName, row: Row, rowsOf: (table: TableName) => Row[]) => string;
}

export interface ActivityContext {
  scope: ActivityScope;
  /** The rows of a table the screens have already read. */
  cached: (table: TableName) => Row[];
  userId: number | null;
  userName: string | null;
  device: string | null;
  /** New ids (tests pass their own). */
  newId?: () => string;
}

export type ActivityRow = Omit<UserActivityRow, 'created_at' | 'updated_at'>;

// Columns that are never logged: keys, dates the database keeps, file contents, secrets.
const NEVER = new Set([
  'id',
  'company_id',
  'created_at',
  'updated_at',
  'password_changed_at',
  'mfa_secret',
  'public_id',
  'legacy',
  'legacy_id',
  'bytes',
  'data',
  'content',
  'file_data',
]);
// Columns whose value is a picture or a file: only "changed" is logged.
const OPAQUE = /(^photo$|_photo$|image|_file$|signature)/;
// Id columns shown by the name of the row they point to.
const REFS: Record<string, TableName> = {
  asset_id: 'tracked_asset',
  group_id: 'asset_group',
  parent_id: 'asset_group',
  model_id: 'device_model',
  role_id: 'roles',
  operator_id: 'operators',
  sim_card_id: 'sim_card',
  device_id: 'device',
  device_unit_id: 'device',
  primary_unit_id: 'device',
  geofence_id: 'geofences',
  user_id: 'app_user',
  fleet_manager_id: 'app_user',
  supervisor_id: 'app_user',
};
const MAX_ADDS = 10;
const MAX_ROWS = 300;
const CUT = 200;

const words = (col: string) => {
  const s = col
    .replace(/_id$/, '')
    .replace(/_/g, ' ')
    .replace(/([a-z])(\d)/g, '$1 $2')
    .trim();
  return s.charAt(0).toUpperCase() + s.slice(1);
};
const pkOf = (table: TableName, row: Row) =>
  (TABLES[table]?.pk ?? ['id']).map((k) => String(row[k] ?? '')).join('|');

/** The name a row is known by: plate, name, IMEI, number, e-mail, alert type, else its id. */
export function nameOf(row: Row | undefined): string {
  if (!row) return '';
  for (const k of [
    'code',
    'plate_serial',
    'name',
    'imei',
    'number',
    'msisdn',
    'identifier',
    'email',
    'alert_type',
    'title',
    'label',
  ]) {
    const v = row[k];
    if (v !== null && v !== undefined && String(v).trim()) return String(v);
  }
  return String(row.id ?? '');
}

/** Same value? Numbers as numbers, a day equals its midnight time, objects key by key. */
function same(a: unknown, b: unknown): boolean {
  const empty = (v: unknown) => v === null || v === undefined || v === '';
  if (empty(a) && empty(b)) return true;
  if (empty(a) || empty(b)) return false;
  if (typeof a === 'object' || typeof b === 'object') return stable(a) === stable(b);
  const x = String(a);
  const y = String(b);
  if (x === y) return true;
  if (x.trim() !== '' && y.trim() !== '' && !isNaN(Number(x)) && !isNaN(Number(y)))
    return Number(x) === Number(y);
  const day = /^\d{4}-\d{2}-\d{2}$/;
  if (day.test(x) && y.startsWith(x)) return true;
  if (day.test(y) && x.startsWith(y)) return true;
  return false;
}
function stable(v: unknown): string {
  if (typeof v === 'string') {
    try {
      const p = JSON.parse(v);
      if (p && typeof p === 'object') return stable(p);
    } catch {
      /* plain text */
    }
    return JSON.stringify(v);
  }
  if (Array.isArray(v)) return `[${v.map(stable).join(',')}]`;
  if (v && typeof v === 'object')
    return `{${Object.keys(v)
      .sort()
      .map((k) => `${k}:${stable((v as Row)[k])}`)
      .join(',')}}`;
  return JSON.stringify(v ?? null);
}
const asObject = (v: unknown): Row | null => {
  if (v && typeof v === 'object' && !Array.isArray(v)) return v as Row;
  if (typeof v === 'string' && v.trim().startsWith('{'))
    try {
      return JSON.parse(v) as Row;
    } catch {
      return null;
    }
  return null;
};

/** The log rows a batch makes. Pure: the screen's cache and user come in through `ctx`. */
export function activityRows(batch: Batch, ctx: ActivityContext): ActivityRow[] {
  const { scope, cached } = ctx;
  const sectionOf = new Map(scope.sections);
  const newId = ctx.newId ?? (() => `UA-${crypto.randomUUID()}`);
  const skip = new Set(scope.skip ?? []);
  const cache = new Map<TableName, Row[]>();
  const rowsOf = (t: TableName) => {
    if (!cache.has(t)) cache.set(t, cached(t));
    return cache.get(t)!;
  };
  const before = (t: TableName, row: Row) => {
    const k = pkOf(t, row);
    return rowsOf(t).find((r) => pkOf(t, r) === k);
  };
  const label = (t: TableName, col: string) =>
    scope.labels?.[`${t}.${col}`] ?? scope.labels?.[col] ?? words(col);
  const show = (col: string, v: unknown): string | null => {
    if (v === null || v === undefined || v === '') return null;
    const ref = REFS[col];
    if (ref) {
      const r = rowsOf(ref).find((x) => String(x.id) === String(v));
      if (r) return nameOf(r);
    }
    if (typeof v === 'boolean') return v ? 'Yes' : 'No';
    const s = typeof v === 'object' ? JSON.stringify(v) : String(v);
    return s.length > CUT ? `${s.slice(0, CUT - 1)}…` : s;
  };

  // The tables of the batch, in the scope's order: the first one is what the batch is about.
  const ops: { table: TableName; rows: Row[]; kind: 'set' | 'delete' }[] = [
    ...(batch.upserts ?? []).map((u) => ({ table: u.table, rows: u.rows as Row[], kind: 'set' as const })),
    ...(batch.updates ?? []).map((u) => ({ table: u.table, rows: u.rows as Row[], kind: 'set' as const })),
    ...(batch.deletes ?? []).map((d) => ({ table: d.table, rows: d.keys as Row[], kind: 'delete' as const })),
  ].filter((o) => o.table !== 'user_activity');
  const main = scope.sections.find(([t]) => ops.some((o) => o.table === t))?.[0] ?? null;
  const section = main ? sectionOf.get(main)! : (scope.sections[0]?.[1] ?? scope.module);
  const mainRows = ops
    .filter((o) => o.table === main)
    .flatMap((o) => o.rows.map((r) => ({ ...(before(o.table, r) ?? {}), ...r })));

  /** The record a row belongs to: itself (record table), the record its id column points to, or the batch's one record. */
  const recordOf = (t: TableName, row: Row): Row | undefined => {
    if (t === main) return { ...(before(t, row) ?? {}), ...row };
    const full = { ...(before(t, row) ?? {}), ...row };
    for (const [col, ref] of Object.entries(REFS))
      if (ref === main && full[col] !== undefined && full[col] !== null)
        return (
          mainRows.find((r) => String(r.id) === String(full[col])) ??
          rowsOf(ref).find((r) => String(r.id) === String(full[col]))
        );
    return mainRows.length === 1 ? mainRows[0] : full;
  };

  const out: ActivityRow[] = [];
  const base = (action: string, t: TableName, record: Row | undefined) => ({
    id: newId(),
    company_id:
      ctx.scope.companyId === null || ctx.scope.companyId === undefined || ctx.scope.companyId === ''
        ? null
        : Number(ctx.scope.companyId),
    module: scope.module,
    section: (main && sectionOf.get(t)) || section,
    action,
    record_table: (record && main) || t,
    record_id: record ? String(record.id ?? pkOf(t, record)) : null,
    record_name:
      (record && scope.recordName?.(main ?? t, record, rowsOf)) || nameOf(record) || null,
    field: null as string | null,
    old_value: null as string | null,
    new_value: null as string | null,
    user_id: ctx.userId,
    user_name: ctx.userName,
    ip_address: null,
    device: ctx.device,
  });

  const added: ActivityRow[] = [];
  const addedIds = new Set<string>();
  for (const o of ops) {
    if (o.kind !== 'set' || o.table !== main) continue;
    for (const r of o.rows)
      if (!before(o.table, r)) {
        const row = base('RECORD_ADDED', o.table, r);
        added.push({ ...row, new_value: row.record_name });
        addedIds.add(pkOf(o.table, r));
      }
  }
  if (added.length > MAX_ADDS)
    out.push({
      ...base('RECORDS_IMPORTED', main!, undefined),
      record_id: null,
      record_name: null,
      new_value: `${added.length} ${section} records`,
    });
  else out.push(...added);

  const seen = new Set<string>();
  for (const o of ops) {
    if (o.kind === 'delete') {
      // Only the record itself: its detail and link rows go with it.
      if (o.table !== main) continue;
      for (const k of o.rows) {
        const old = before(o.table, k) ?? k;
        const row = base('RECORD_DELETED', o.table, old);
        out.push({ ...row, old_value: row.record_name });
      }
      continue;
    }
    for (const r of o.rows) {
      const old = before(o.table, r);
      const record = recordOf(o.table, r);
      // Part of a record added in this batch: the "added" row says it all.
      if (record && main && addedIds.has(pkOf(main, record))) continue;
      if (!old && o.table === main) continue;
      if (!old && !scope.newDetailsAsFields) continue;
      const from: Row = old ?? {};
      for (const [col, value] of Object.entries(r)) {
        if (NEVER.has(col) || (TABLES[o.table]?.pk ?? []).includes(col)) continue;
        if (skip.has(col) || skip.has(`${o.table}.${col}`)) continue;
        if (col === 'password_hash') {
          if (value && !same(from[col], value))
            out.push({ ...base('PASSWORD_CHANGED', o.table, record), field: label(o.table, 'password') });
          continue;
        }
        if (same(from[col], value)) continue;
        const push = (field: string, a: string | null, b: string | null) => {
          const key = `${pkOf(o.table, r)}|${field}|${a}|${b}`;
          if (seen.has(key)) return;
          seen.add(key);
          out.push({
            ...base(scope.editAction ?? 'RECORD_EDITED', o.table, record),
            field,
            old_value: a,
            new_value: b,
          });
        };
        if (OPAQUE.test(col)) {
          push(label(o.table, col), from[col] ? 'Set' : null, value ? 'Changed' : 'Removed');
          continue;
        }
        // Settings kept together in one value (vehicle extras, alert settings): each part that changed.
        const a = asObject(from[col]);
        const b = asObject(value);
        if (a || b) {
          const keys = new Set([...Object.keys(a ?? {}), ...Object.keys(b ?? {})]);
          for (const k of keys)
            if (!same(a?.[k], b?.[k]))
              push(`${label(o.table, col)} › ${words(k.replace(/([a-z])([A-Z])/g, '$1_$2').toLowerCase())}`, show(k, a?.[k]), show(k, b?.[k]));
          continue;
        }
        push(label(o.table, col), show(col, from[col]), show(col, value));
      }
    }
  }
  // Same field and values from two tables (e.g. the mobile in the user and in the profile): once.
  const unique = new Map<string, ActivityRow>();
  for (const x of out)
    unique.set(
      x.action === 'RECORD_EDITED' || x.action === scope.editAction
        ? `${x.record_id}|${x.field}|${x.old_value}|${x.new_value}`
        : x.id,
      x,
    );
  return [...unique.values()].slice(0, MAX_ROWS);
}

/** "Chrome 131 · Windows" from the browser's user agent. */
export function deviceText(ua: string): string {
  const browser =
    /Edg\/(\d+)/.exec(ua)?.[1] !== undefined
      ? `Edge ${/Edg\/(\d+)/.exec(ua)![1]}`
      : /OPR\/(\d+)/.test(ua)
        ? `Opera ${/OPR\/(\d+)/.exec(ua)![1]}`
        : /Firefox\/(\d+)/.test(ua)
          ? `Firefox ${/Firefox\/(\d+)/.exec(ua)![1]}`
          : /Chrome\/(\d+)/.test(ua)
            ? `Chrome ${/Chrome\/(\d+)/.exec(ua)![1]}`
            : /Version\/(\d+).*Safari/.test(ua)
              ? `Safari ${/Version\/(\d+)/.exec(ua)![1]}`
              : 'Browser';
  const os = /Windows/.test(ua)
    ? 'Windows'
    : /iPhone/.test(ua)
      ? 'iPhone'
      : /iPad/.test(ua)
        ? 'iPad'
        : /Android/.test(ua)
          ? 'Android'
          : /Mac OS X|Macintosh/.test(ua)
            ? 'macOS'
            : /Linux/.test(ua)
              ? 'Linux'
              : '';
  return os ? `${browser} · ${os}` : browser;
}

/** The batch with its activity rows added (nothing added when nothing changed). */
export function withActivity(batch: Batch, ctx: ActivityContext): Batch {
  const rows = activityRows(batch, ctx);
  if (!rows.length) return batch;
  const log = { table: 'user_activity', rows } as unknown as NonNullable<Batch['upserts']>[number];
  return { ...batch, upserts: [...(batch.upserts ?? []), log] };
}

/**
 * useSaveBatch that also writes the user activity log in the same transaction:
 * `const save = useActivitySave({ companyId, module: 'Manage', sections: [['tracked_asset', 'Vehicle']] })`.
 * During a support session the person giving support is logged as the one who did it.
 */
export function useActivitySave(scope: ActivityScope) {
  const save = useSaveBatch();
  const cached = useCachedRows();
  const { user } = useAuth();
  // The scope is usually written inline: compare its content, not its identity.
  const key = JSON.stringify(scope);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const stableScope = useMemo(() => scope, [key]);
  const log = useCallback(
    (batch: Batch): Batch =>
      withActivity(batch, {
        scope: stableScope,
        cached: (t) => cached(t) as unknown as Row[],
        userId: user?.id ?? null,
        userName: user?.name ?? null,
        device: typeof navigator === 'undefined' ? null : deviceText(navigator.userAgent),
      }),
    [stableScope, cached, user],
  );
  return {
    ...save,
    mutate: (batch: Batch, opts?: Parameters<typeof save.mutate>[1]) => save.mutate(log(batch), opts),
    mutateAsync: (batch: Batch) => save.mutateAsync(log(batch)),
  };
}

/** One thing a user looked at or did that is not a save (bug sheet Report #11, #13, 15 Dec 2026). */
export interface ActivityEvent {
  /** 'Manage', 'Reports', 'Tracking', 'Auth' (the report's Module). */
  module: string;
  /** The Manage module, the report, 'Track history' / 'Live track' … */
  section?: string | null;
  /** RECORD_VIEWED, REPORT_RUN, LOCATION_HISTORY_VIEWED, LIVE_TRACK_VIEWED, LOGOUT … */
  action: string;
  recordTable?: string | null;
  recordId?: string | null;
  /** What was viewed: the plate, IMEI, report name … */
  recordName?: string | null;
  /** Details shown in the report's New value: the period, the vehicles … */
  newValue?: string | null;
}

// The same event again within a few seconds (a screen opened twice, React's development double
// run) is logged once.
const recent = new Map<string, number>();
const SAME_EVENT_MS = 3000;

/** The user_activity row of an event, or null when there is no company or user to log it on. */
export function activityEventRow(
  e: ActivityEvent,
  who: { companyId: string | number | null | undefined; userId: number | null; userName: string | null; device: string | null },
  newId: () => string = () => `UA-${crypto.randomUUID()}`,
): ActivityRow | null {
  if (who.companyId === null || who.companyId === undefined || who.companyId === '') return null;
  return {
    id: newId(),
    company_id: Number(who.companyId),
    module: e.module,
    section: e.section ?? null,
    action: e.action,
    record_table: e.recordTable ?? null,
    record_id: e.recordId ?? null,
    record_name: e.recordName ?? null,
    field: null,
    old_value: null,
    new_value: e.newValue ?? null,
    user_id: who.userId,
    user_name: who.userName,
    ip_address: null,
    device: who.device,
  };
}

/**
 * Logs one event of the signed-in user's company to core.user_activity, without waiting and
 * without ever blocking the screen: `const log = useActivityLog(); log({ module: 'Reports', … })`.
 * Nothing is logged without a company, or during a support session (view-only: its writes are
 * refused, and the error is ignored).
 */
export function useActivityLog() {
  const save = useSaveBatch();
  const { user, companyId, support } = useAuth();
  const { mutate } = save;
  return useCallback(
    (e: ActivityEvent) => {
      if (support) return;
      const row = activityEventRow(e, {
        companyId,
        userId: user?.id ?? null,
        userName: user?.name ?? null,
        device: typeof navigator === 'undefined' ? null : deviceText(navigator.userAgent),
      });
      if (!row) return;
      const key = [row.company_id, row.user_id, e.module, e.section, e.action, e.recordId, e.recordName, e.newValue].join('|');
      const now = Date.now();
      if (now - (recent.get(key) ?? 0) < SAME_EVENT_MS) return;
      recent.set(key, now);
      const log = { table: 'user_activity', rows: [row] } as unknown as NonNullable<Batch['upserts']>[number];
      mutate({ upserts: [log] }, { onError: () => undefined });
    },
    [mutate, user, companyId, support],
  );
}
