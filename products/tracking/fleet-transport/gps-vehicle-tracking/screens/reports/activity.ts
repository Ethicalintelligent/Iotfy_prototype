// User Activity Report rows from the recorded activity log (core.user_activity, migration
// core/045; bug sheet Report #3, 15 Dec 2026): Manage adds / edits / deletes and My Profile edits,
// newest first. Not demo: every row is something a user really did.
import type { UserActivityRow } from '@iotify/data';
type DemoRow = Record<string, unknown>;

/** Sign-ins and sign-outs are in the User Logs report, not here (Jameel's P-0055, merged 23 Dec 2026). */
const SIGN_IN_OUT = new Set(['LOGIN_SUCCESS', 'LOGIN_FAILURE', 'LOGOUT']);
/** Whose user record the action changed (Jameel's P-0076): a Manage › User record, or the user's own profile. */
const affectedUser = (r: UserActivityRow) =>
  r.module === 'Profile' ? (r.user_name ?? null) : r.section === 'User' ? (r.record_name ?? null) : null;

const value = (r: UserActivityRow, v: string | null | undefined) => {
  if (r.action === 'PASSWORD_CHANGED') return null;
  if (!r.field) return v ?? null;
  const text = `${r.field}: ${v ?? '—'}`;
  // Manage: which record; My Profile is always the user's own.
  return r.module === 'Profile' || !r.record_name ? text : `${r.record_name} · ${text}`;
};

export function activityReportRows(
  rows: UserActivityRow[],
  companyCode: string,
  from: number,
  to: number,
  p: Record<string, string>,
): DemoRow[] {
  return rows
    .filter((r) => {
      const t = Date.parse(r.created_at ?? '');
      return t >= from && t < to;
    })
    .filter((r) => r.module !== 'Auth' && !SIGN_IN_OUT.has(r.action))
    .filter((r) => (!p.module || p.module === r.module) && (!p.action || p.action === r.action))
    .sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)))
    .map((r) => ({
      id: r.id,
      companyCode,
      module: r.module,
      section: r.section ?? null,
      action: r.action,
      // "Report run · Speed report" (Jameel's P-0056): a report run records the report's code as its record id
      reportCode: r.action === 'REPORT_RUN' ? (r.record_id ?? null) : null,
      affectedUser: affectedUser(r),
      oldValue: value(r, r.old_value),
      newValue: value(r, r.new_value),
      at: r.created_at ?? null,
      performedBy: r.user_name ?? null,
      ip: r.ip_address ?? null,
      device: r.device ?? null,
    }));
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
/** "2026-12-14" → "14 Dec 2026" (stored in the log in English, like its other values). */
const logDay = (d: string) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(d);
  return m ? `${Number(m[3])} ${MONTHS[Number(m[2]) - 1]} ${m[1]}` : d;
};

/**
 * What a shown report is logged as (bug sheet Report #11, 15 Dec 2026): its name, period and
 * vehicles: "Trip report · 1 Dec 2026 – 14 Dec 2026 · 3 vehicles: 1527 RSJ, 4821 RJA, 5307 RJB".
 */
export function reportViewText(
  label: string,
  period: { from: string; to: string } | null,
  vehicles: string[] | null,
  all: number,
): string {
  const parts = [label];
  if (period) parts.push(period.from === period.to ? logDay(period.from) : `${logDay(period.from)} – ${logDay(period.to)}`);
  if (vehicles) {
    if (vehicles.length === all) parts.push(`All vehicles (${all})`);
    else {
      const shown = vehicles.slice(0, 5).join(', ');
      parts.push(`${vehicles.length} ${vehicles.length === 1 ? 'vehicle' : 'vehicles'}: ${shown}${vehicles.length > 5 ? ', …' : ''}`);
    }
  }
  return parts.join(' · ');
}
