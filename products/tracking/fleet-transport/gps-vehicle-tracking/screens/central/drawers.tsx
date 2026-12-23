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
import { ct } from './locales';

/** A demo alert's message (demo.ts writes it in English) in the language shown. */
function alertMessage(m: string | null): string | null {
  if (!m) return m;
  let x: RegExpMatchArray | null;
  if ((x = m.match(/^(\d+) km\/h in a 120 km\/h limit$/))) return ct('drawers.msg.overspeed', { n: x[1] });
  if ((x = m.match(/^Engine on, not moving for (\d+) min$/))) return ct('drawers.msg.idle', { n: x[1] });
  if ((x = m.match(/^Entered (.+)$/))) return ct('drawers.msg.entered', { zone: x[1] });
  if ((x = m.match(/^Left (.+)$/))) return ct('drawers.msg.left', { zone: x[1] });
  if (m === 'External power disconnected') return ct('drawers.msg.powerCut');
  if ((x = m.match(/^No report for (\d+) h$/))) return ct('drawers.msg.offline', { n: x[1] });
  return m;
}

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
  /** 11 Dec 2026: the History Filter's range: the date control lists these days (one day: disabled) */
  dates?: string[];
  onPickDate?: (d: string) => void;
  onClose: () => void;
}

/** Tracking's panel props from Central's: plate, the arrows as Tracking's { name } objects (false: none). */
function trackingProps({ row, step, profile, image, date, today, onDate, dates, onPickDate, onClose }: Common) {
  return {
    row,
    plate: row.vehicle.code || row.name,
    tag: row.vehicle.tag, // P-0045: second text after the plate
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
    dates,
    onPickDate,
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
  const operator = { name: op?.name.trim() || ct('common.notAssigned'), id: op?.tagId || '—' };
  return (
    <SidePanel
      title={ct('drawers.alertsTitle', { n: list.length })}
      subtitle={ct('drawers.alertsSub')}
      icon="Bell"
      footer={null}
      onClose={p.onClose}
    >
      <div className="td-hp">
        <HistoryCard {...trackingProps(p)} />
        <div className="td-hp__list">
          {list.length ? (
            list.map((a) => (
              <HistoryAlertCard
                key={a.id}
                alert={{ ...a, message: alertMessage(a.message) }}
                operator={operator}
                clock={clock12}
              />
            ))
          ) : (
            <p className="td-trk__none">{ct('drawers.noAlerts')}</p>
          )}
        </div>
      </div>
    </SidePanel>
  );
}
