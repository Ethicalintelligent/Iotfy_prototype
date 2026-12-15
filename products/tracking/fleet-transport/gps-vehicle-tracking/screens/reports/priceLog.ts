// Rows of the Fuel Pricing Change Report (15 Dec 2026, dev/irfan): the fuel price change log
// (shared/fuelPriceLog.ts) inside the picked period, newest first, narrowed by the report's conditions
// (Action, Changed in). Texts are formatted by the report's columns (definitions.tsx).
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
