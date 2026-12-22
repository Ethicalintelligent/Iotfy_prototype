// Rows of the Fuel Pricing Change Report (15 Dec 2026, dev/irfan): the fuel price change log
// (shared/fuelPriceLog.ts) inside the picked period, newest first, narrowed by the report's conditions
// (Action, Changed in). Texts are formatted by the report's columns (definitions.tsx).
import type { UserActivityRow } from '@iotify/data';
import type { PriceChange } from '../shared/fuelPriceLog';

export function priceLogRows(
  log: PriceChange[],
  start: number,
  end: number,
  params: Record<string, string>,
): Record<string, unknown>[] {
  return log
    .filter((e) => {
      const t = Date.parse(e.at);
      return t >= start && t < end;
    })
    .filter((e) => !params.action || e.action === params.action)
    .filter((e) => !params.source || e.source === params.source)
    .sort((a, b) => b.at.localeCompare(a.at))
    .map((e) => {
      const b = e.before;
      const a = e.after;
      const note =
        b && a && b.note !== a.note ? `${b.note || '—'} → ${a.note || '—'}` : (a ?? b)?.note || '';
      return {
        at: e.at,
        action: e.action,
        region: (a ?? b)?.region ?? '',
        oldRegion: b?.region ?? null,
        oldRate: b?.rate ?? null,
        newRate: a?.rate ?? null,
        oldFrom: b?.from || null,
        newFrom: a?.from || null,
        note,
        byName: e.byName,
        byEmail: e.byEmail,
        byRole: e.byRole,
        source: e.source,
      };
    });
}

/** A person of the company, for the e-mail and role of a vehicle price change. */
export interface PriceLogPerson {
  id: string;
  email?: string | null;
  role?: string | null;
}

const priceOf = (v: string | null | undefined) => {
  if (v == null || v === '') return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
};

/**
 * A vehicle's own fuel price set, changed or cleared in Manage › Vehicle (also Multi-Edit and Fuel
 * Configuration, which save the same vehicle field), 22 Dec 2026 (dev/irfan, the developer's request;
 * prompt P-0045). Read from the recorded activity log (core.user_activity, field "Fuel price"), so it
 * is real data in Neon, seen by every user. A price given while adding a vehicle is not in it (the
 * log keeps one "added" row for a new vehicle).
 */
export function vehiclePriceRows(
  activity: UserActivityRow[],
  people: PriceLogPerson[],
  start: number,
  end: number,
  params: Record<string, string>,
): Record<string, unknown>[] {
  if (params.source && params.source !== 'Vehicle form') return [];
  const person = new Map(people.map((p) => [String(p.id), p]));
  return activity
    .filter((r) => r.module === 'Manage' && r.field === 'Fuel price')
    .filter((r) => {
      const t = Date.parse(r.created_at ?? '');
      return t >= start && t < end;
    })
    .flatMap((r) => {
      const oldRate = priceOf(r.old_value);
      const newRate = priceOf(r.new_value);
      if (oldRate === newRate) return [];
      const action = oldRate == null ? 'Added' : newRate == null ? 'Deleted' : 'Edited';
      if (params.action && params.action !== action) return [];
      const p = r.user_id != null ? person.get(String(r.user_id)) : undefined;
      return [
        {
          at: r.created_at,
          action,
          region: '',
          vehicle: r.record_name ?? '',
          oldRegion: null,
          oldRate,
          newRate,
          oldFrom: null,
          newFrom: null,
          note: '',
          byName: r.user_name ?? '',
          byEmail: p?.email ?? '',
          byRole: p?.role ?? '',
          source: 'Vehicle form',
        },
      ];
    });
}
