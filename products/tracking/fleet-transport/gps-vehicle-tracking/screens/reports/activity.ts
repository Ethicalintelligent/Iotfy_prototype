// User Activity Report rows from the recorded activity log (core.user_activity, migration
// core/038; bug sheet Report #3, 15 Dec 2026): Manage adds / edits / deletes and My Profile edits,
// newest first. Not demo: every row is something a user really did.
import type { UserActivityRow } from '@iotify/data';
type DemoRow = Record<string, unknown>;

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
    .filter((r) => (!p.module || p.module === r.module) && (!p.action || p.action === r.action))
    .sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)))
    .map((r) => ({
      id: r.id,
      companyCode,
      module: r.module,
      section: r.section ?? null,
      action: r.action,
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
