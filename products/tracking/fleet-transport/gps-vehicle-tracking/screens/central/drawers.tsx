// IT-0036. The replay side drawers "Distance & Duration" and "Alerts".
// Since 7 Dec 2026 (the developer's request: they opened empty, and "take the UI from Tracking"): they are
// Tracking › Track History's own side panels (IT-0055 design: plate with ‹ ›, date button, three figure
// boxes, Running / Stopped / Idle / Overspeed ribbon cards, alert cards with the operator row and time
// tab), shown in Tracking's look (its portal and stylesheets, as nearby.tsx borrows Map View's dialog),
// fed with Centralized Tracking's own day analysis and demo alerts.
import {
  DaySummaryPanel,
  HistoryAlertCard,
  HistoryCard,
} from '../tracking/ported/history';
import { SidePanel } from '../tracking/ported/kit';
import '../tracking/tracking.css';
import '../tracking/it0055.css';
import { clock12, type Day } from './analysis';
import { alertsOf, GAP_MS, type Profile } from './demo';
import type { Row } from './fleet';

/** The vehicle arrows: the previous / next shown vehicle (its label), null at the ends of the list. */
export interface VehicleStep {
  prev: string | null;
  next: string | null;
  go: (dir: -1 | 1) => void;
}

interface Common {
  row: Row;
  /** Several vehicles shown: ‹ › step through them; none in the single-vehicle view (Live Monitor). */
  step?: VehicleStep;
  profile: Profile;
  image?: string;
  date: string;
  today: string;
  onDate: (d: string) => void;
  onClose: () => void;
}

/** Tracking's panel props from Central's: plate, the arrows as Tracking's { name } objects (false: none). */
function trackingProps({ row, step, profile, image, date, today, onDate, onClose }: Common) {
  return {
    row,
    plate: row.vehicle.code || row.name,
    step: step
      ? {
          prev: step.prev ? { name: step.prev } : null,
          next: step.next ? { name: step.next } : null,
          go: step.go,
        }
      : false,
    profile,
    image,
    date,
    today,
    onDate,
    onClose,
  };
}

/**
 * The day's Running / Idle / Stopped stretches, Tracking's rule (ported/history-data.ts): inside a trip
 * moving, else by the ignition (unknown: the profile decides); breaks over GAP_MS are left out. Tracking's
 * panel splits each stop into its Stopped and Idle parts with them.
 */
function segmentsOf(day: Day, profile: Profile) {
  const out: { status: 'moving' | 'idle' | 'stopped'; start: number; end: number }[] = [];
  const p = day.points;
  const inTrip = (t: number) => day.trips.some((x) => t >= x.start && t < x.end);
  for (let i = 1; i < p.length; i++) {
    const a = p[i - 1]!;
    const b = p[i]!;
    if (b.t - a.t > GAP_MS) continue;
    const status = inTrip(a.t)
      ? 'moving'
      : a.ignition === false
        ? 'stopped'
        : a.ignition === true
          ? 'idle'
          : profile.ignition
            ? 'stopped'
            : 'idle';
    const last = out[out.length - 1];
    if (last && last.status === status && last.end === a.t) last.end = b.t;
    else out.push({ status, start: a.t, end: b.t });
  }
  return out;
}

export function DistanceDrawer({ day, ...p }: Common & { day: Day }) {
  return (
    <DaySummaryPanel
      {...trackingProps(p)}
      day={{ ...day, segments: segmentsOf(day, p.profile) }}
      // the page's own clock, so the times match the replay row under each map
      clock={clock12}
    />
  );
}

export function AlertsDrawer({ from, to, ...p }: Common & { from: Date; to: Date }) {
  const list = alertsOf(p.row.id)
    .filter((a) => Date.parse(a.ts) >= from.getTime() && Date.parse(a.ts) < to.getTime())
    // newest first, as Tracking's list
    .sort((a, b) => Date.parse(b.ts) - Date.parse(a.ts));
  const op = p.row.vehicle.operator;
  const operator = { name: op?.name.trim() || 'Not assigned', id: op?.tagId || '—' };
  return (
    <SidePanel
      title={`Alerts (${list.length})`}
      subtitle="View alerts triggered during playback."
      icon="Bell"
      footer={null}
      onClose={p.onClose}
    >
      <div className="td-hp">
        <HistoryCard {...trackingProps(p)} />
        <div className="td-hp__list">
          {list.length ? (
            list.map((a) => (
              <HistoryAlertCard key={a.id} alert={a} operator={operator} clock={clock12} />
            ))
          ) : (
            <p className="td-trk__none">No alerts on this day.</p>
          )}
        </div>
      </div>
    </SidePanel>
  );
}
