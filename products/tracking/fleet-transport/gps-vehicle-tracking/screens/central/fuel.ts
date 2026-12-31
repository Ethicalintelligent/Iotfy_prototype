// Centralized Tracking fuel (8 Dec 2026, dev/irfan, the developer's request; reference: the developer's
// `Documents/fuel/EIT Fuel monitoring — Full Prototype.html` › Centralized Tracking, only its fuel
// parts). Each vehicle's fuel for today comes from the shared fuel data (screens/shared/fuel.ts, the
// design's demo cases run on the Neon vehicles, demo activity), read through `Row.fuel` (fleet.ts).
import type { Fuel, FuelRecord } from '../shared/fuel';
import { litres2, litresShown } from '../shared/fuel';
import type { Day, LatLng } from './analysis';
import { ct } from './locales';

/** The design's pump icon (Live Vehicle Marker, Vehicle Telemetry Card). */
export const PUMP_PATHS =
  '<path d="M3 22h12M4 9h10M14 22V4a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v18"/><path d="M14 13h2a2 2 0 0 1 2 2v2a2 2 0 0 0 4 0V9.83a2 2 0 0 0-.59-1.42L18 5"/>';

/** The fuel badge beside the plate on a map label (design: Live Vehicle Marker). */
export interface FuelBadge {
  pct: string;
  bg: string;
  fg: string;
}

/** The marker label's fuel badge; none without a sensor or a reading (design: e1d8eb1e). With
 *  `pct` (a History replay) the badge shows that level, coloured as the design's playback card. */
export function fuelBadge(f: Fuel | undefined, pct?: number): FuelBadge | undefined {
  if (!f || !f.hasSensor || f.noData) return undefined;
  const level = pct ?? f.levelPct;
  const tone =
    pct == null ? f.tone : level < f.threshold ? 'red' : level < 30 ? 'amber' : 'green';
  const low = tone === 'red';
  const off = f.offline;
  return {
    pct: `${level}%`,
    bg: off ? '#EEF0F3' : low ? '#E1181B' : tone === 'amber' ? '#FFF0E8' : '#E6F5EF',
    fg: off ? '#6B7685' : low ? '#fff' : tone === 'amber' ? '#C2410C' : '#0B7A55',
  };
}

/** The marker's hover line: "Fuel 25 L · 31% (Low fuel)" (design: the marker title). */
export function fuelTitle(f: Fuel | undefined): string | undefined {
  if (!f || !f.hasSensor || f.noData) return undefined;
  return f.status !== 'Normal'
    ? ct('fuel.hoverStatus', { level: litresShown(f.levelText), status: f.status })
    : ct('fuel.hover', { level: litresShown(f.levelText) });
}

/** The bottom vehicle cards' "Fuel:" line (design: LiveTray). */
const TRAY_TONE = { red: '#C21416', amber: '#B45309', green: '#0B7A55', grey: '#4B5563' };
export function trayFuel(f: Fuel | undefined): { text: string; color: string } {
  const has = !!f?.hasSensor && !f.noData;
  return {
    text: has ? litresShown((f as FuelRecord).levelText) : f?.hasSensor ? '—' : ct('common.noSensor'),
    color: has ? TRAY_TONE[(f as FuelRecord).tone] : '#6B7685',
  };
}

/** The day's fuel record for a History day: today or yesterday (the shared data has those two). */
export function dayRecord(
  today: Fuel | undefined,
  yesterday: Fuel | undefined,
  iso: string,
): FuelRecord | undefined {
  const d = new Date();
  const key = (x: Date) =>
    `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
  const f = iso === key(d) ? today : iso === key(new Date(d.getFullYear(), d.getMonth(), d.getDate() - 1)) ? yesterday : undefined;
  return f?.hasSensor && !f.noData ? f : undefined;
}

/** How far through the day's replay a moment is (0–1), as the design's playback progress. */
export function progressOf(day: Day, t: number) {
  const pts = day.points;
  const a = pts[0]?.t ?? 0;
  const b = pts[pts.length - 1]?.t ?? a;
  return b > a ? Math.min(1, Math.max(0, (t - a) / (b - a))) : 0;
}

/** The tank level at the playback moment (design: Vehicle Telemetry Card, playback). */
export function levelAt(f: FuelRecord | undefined, day: Day | null, t: number): number | undefined {
  if (!f || !day || !f.series.length) return f?.levelPct;
  const i = Math.round(progressOf(day, t) * (f.series.length - 1));
  return f.series[Math.max(0, Math.min(f.series.length - 1, i))];
}

/** The day's refuel / theft / leakage pins along the route (design: Track History Route Layer). */
export function fuelPins(
  f: FuelRecord | undefined,
  day: Day | null,
  t: number,
): { id: string; at: LatLng; color: string; done: boolean; title: string }[] {
  if (!f || !day || !day.points.length) return [];
  const n = Math.max(1, f.series.length - 1);
  const pct = progressOf(day, t);
  return f.events
    // P-0202: no leakage pins (as Tracking › Track History): only refuel and theft
    .filter((e) => e.kind === 'refuel' || e.kind === 'theft')
    .map((e, i) => {
      const fr = Math.min(1, e.t / n);
      const at = day.points[Math.round(fr * (day.points.length - 1))]!.at;
      const what =
        e.kind === 'refuel' ? ct('fuel.refuel') : e.kind === 'leak' ? ct('fuel.leak') : ct('fuel.theft');
      return {
        id: `fuel-${i}-${e.kind}`,
        at,
        color: e.kind === 'refuel' ? '#0B9467' : e.kind === 'leak' ? '#BE185D' : '#E1181B',
        done: fr <= pct,
        title: `${what}${litresShown(litres2(e.litres) + ' L')} · ${e.before}% → ${e.after}%${e.at ? ` · ${e.at}` : ''}`,
      };
    });
}
