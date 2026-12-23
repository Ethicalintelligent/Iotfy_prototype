// 11 Dec 2026 (Heeba's request): Track History popup (Grid View card, and Centralized Tracking's expand,
// which opens the same popup) gets the mini map's "Distance & duration" and "Alerts" tools under its History
// Filter button. Both are Tracking › Track History's own side panels (as Centralized Tracking's drawers.tsx
// borrows them), fed with the popup's own demo day: its route, stops and playback times, so every time in
// the panels matches the popup's playback row.
import { useMemo } from 'react';
import { DaySummaryPanel, HistoryAlertCard, HistoryCard } from '../../tracking/ported/history';
import { SidePanel } from '../../tracking/ported/kit';
import '../../tracking/tracking.css';
import '../../tracking/it0055.css';
import { clock12, hasDriver, opId, rng, type PV } from './kit';
import { pt } from './locales';
import type { PopupStep } from './Frame';

export type HistoryDrawerKind = 'distance' | 'alerts';

/** The popup's day (Live.tsx `plan`): route points, speeds, stop indexes, first / last minute of the day. */
export interface PopupDayPlan {
  pts: [number, number][];
  hsp: number[];
  stopIdx: number[];
  t0: number;
  t1: number;
}

type Seg = { status: 'moving' | 'idle' | 'stopped'; start: number; end: number };
type DayPoint = { t: number; at: [number, number]; speed: number; heading: number };
type DayTrip = { id: string; start: number; end: number; ongoing: boolean; distanceKm: number; points: DayPoint[] };
type DayStop = { id: string; start: number; end: number; at: [number, number] | undefined };
type DayAlert = { id: string; type: string; message: string; ts: string; lat: number | undefined; lng: number | undefined };

/**
 * Tracking's day shape from the popup's plan. Times are ms from the day's start (UTC-based, only read back
 * through `clock`, which writes them as the popup's own clock12). A stop lasts one playback step, its first
 * part idle; the trips run between the stops; distances add up to the map's Distance chip.
 */
function dayOf(v: PV, day: string, plan: PopupDayPlan, overspeedKmh: number) {
  const base = Date.parse(day + 'T00:00:00Z');
  const last = plan.pts.length - 1;
  const minAt = (i: number) => plan.t0 + ((plan.t1 - plan.t0) * i) / last;
  const tAt = (i: number) => base + Math.round(minAt(i) * 60000);
  const pointsAll = plan.pts.map((at, i) => ({ t: tAt(i), at, speed: plan.hsp[i] ?? 0, heading: 0 }));
  const stopSet = [...plan.stopIdx].filter((i) => i > 0 && i < last).sort((a, b) => a - b);
  const totalKm = plan.pts.length * 0.13;
  const kmPerStep = totalKm / Math.max(1, last - stopSet.length);
  const r = rng(v.plate + 'hd' + day);
  const trips: DayTrip[] = [];
  const stops: DayStop[] = [];
  const segments: Seg[] = [];
  let a = 0;
  const bounds = [...stopSet, last];
  bounds.forEach((b, k) => {
    if (b > a) {
      const pts = pointsAll.slice(a, b + 1);
      const km = Math.round((b - a) * kmPerStep * 100) / 100;
      trips.push({ id: `trip-${k}`, start: tAt(a), end: tAt(b), ongoing: false, distanceKm: km, points: pts });
      segments.push({ status: 'moving', start: tAt(a), end: tAt(b) });
    }
    if (b < last) {
      const start = tAt(b);
      const end = tAt(b + 1);
      const idleEnd = start + Math.round((end - start) * (0.25 + r() * 0.4));
      stops.push({ id: `stop-${k}`, start, end, at: plan.pts[b] });
      segments.push({ status: 'idle', start, end: idleEnd }, { status: 'stopped', start: idleEnd, end });
      a = b + 1;
    }
  });
  const runningMin = trips.reduce((s, t) => s + (t.end - t.start) / 60000, 0);
  return {
    base,
    trips,
    stops,
    segments,
    points: pointsAll,
    summary: {
      distanceKm: Math.round(totalKm * 10) / 10,
      runningMin,
      maxSpeed: Math.max(0, ...plan.hsp),
    },
    overspeedKmh,
  };
}

/** One event of the day for the Track History map (UMAR sheet 09-12-26, S.No 29). */
export interface PopupEvent {
  id: string;
  kind: 'stopped' | 'idle' | 'overspeed';
  at: [number, number];
  /** minutes of the day (the popup's clock12) */
  start: number;
  end: number;
  /** a stop: minutes stopped (engine off) and idle (engine on) */
  stopMin?: number;
  idleMin?: number;
  /** an overspeed: its highest speed (km/h) */
  top?: number;
}

/**
 * UMAR sheet 09-12-26, S.No 29: every event of the day as a map pin: each stop (Stopped or Idle, Tracking's
 * rule: the longer part decides, or the only status ticked in the History Filter) and each overspeed stretch.
 * Built from the same day as the side panels, so a pin's times match its card in Distance & duration / Alerts.
 */
export function dayEvents(
  v: PV,
  day: string,
  plan: PopupDayPlan,
  overspeedKmh: number,
  o: { statuses: string[]; stopLimit: number },
): PopupEvent[] {
  const d = dayOf(v, day, plan, overspeedKmh);
  const min = (ms: number) => (ms - d.base) / 60000;
  const out: PopupEvent[] = [];
  const stopOn = o.statuses.includes('Stopped');
  const idleOn = o.statuses.includes('Idle');
  d.stops.forEach((s, k) => {
    if (!s.at) return;
    const idleSeg = d.segments.find((x) => x.status === 'idle' && x.start === s.start);
    const idleMin = idleSeg ? (idleSeg.end - idleSeg.start) / 60000 : 0;
    const totalMin = (s.end - s.start) / 60000;
    const stopMin = totalMin - idleMin;
    // the History Filter's Stop limit (minutes) applies to the whole stop
    if (totalMin < o.stopLimit) return;
    const showStop = stopOn && stopMin > 0;
    const showIdle = idleOn && idleMin > 0;
    if (!showStop && !showIdle) return;
    const idle = showIdle && (!showStop || idleMin >= totalMin / 2);
    out.push({ id: `ev-stop-${k}`, kind: idle ? 'idle' : 'stopped', at: s.at, start: min(s.start), end: min(s.end), stopMin, idleMin });
  });
  if (o.statuses.includes('Overspeed'))
    for (let i = 0; i < d.points.length; i++) {
      const p = d.points[i]!;
      if (!(p.speed > overspeedKmh) || (d.points[i - 1]?.speed ?? 0) > overspeedKmh) continue;
      let top = p.speed;
      let j = i + 1;
      for (; j < d.points.length && d.points[j]!.speed > overspeedKmh; j++) top = Math.max(top, d.points[j]!.speed);
      // ends at the first report at or under the limit (Centralized Tracking's rule)
      const endT = d.points[Math.min(j, d.points.length - 1)]!.t;
      out.push({ id: `ev-os-${i}`, kind: 'overspeed', at: p.at, start: min(p.t), end: min(endT), top });
    }
  return out.sort((a, b) => a.start - b.start);
}

interface Props {
  kind: HistoryDrawerKind;
  v: PV;
  /** the day shown (YYYY-MM-DD) and the days the History Filter allows (newest first) */
  day: string;
  days: string[];
  plan: PopupDayPlan;
  overspeedKmh: number;
  /** a History Filter is applied: the date control lists its range (one day: disabled) */
  filtered?: boolean;
  /** previous / next vehicle (Centralized Tracking History), as in the popup header */
  step?: PopupStep;
  onDate: (d: string) => void;
  onClose: () => void;
}

export function HistoryDrawer({ kind, v, day, days, plan, overspeedKmh, filtered, step, onDate, onClose }: Props) {
  const d = useMemo(() => dayOf(v, day, plan, overspeedKmh), [v, day, plan, overspeedKmh]);
  const clock = (ms: number) => clock12((ms - d.base) / 60000);
  const profile = { ignition: true, overspeed: true, overspeedKmh, thumb: 'Truck' };
  const common = {
    // P-0079: the plate, with the operator's Tag ID (v.name, '' when none) as second text
    row: { id: v.id, name: v.plate, status: { tone: 'brand' } },
    plate: v.plate,
    tag: v.name,
    step: step
      ? { prev: step.prev ? { name: step.prev } : null, next: step.next ? { name: step.next } : null, go: step.go }
      : false,
    profile,
    image: v.img,
    date: day,
    today: days[0],
    onDate: (x: string) => x && onDate(x),
    dates: filtered ? days : undefined,
    onClose,
  };
  if (kind === 'distance') return <DaySummaryPanel {...common} day={d} clock={clock} />;

  // demo alerts from the same day: each overspeed stretch (its highest speed) and each stop's idle part
  const alerts: DayAlert[] = [];
  for (let i = 0; i < d.points.length; i++) {
    const p = d.points[i]!;
    if (p.speed > overspeedKmh && !((d.points[i - 1]?.speed ?? 0) > overspeedKmh)) {
      let top = p.speed;
      for (let j = i + 1; j < d.points.length && d.points[j]!.speed > overspeedKmh; j++) top = Math.max(top, d.points[j]!.speed);
      alerts.push({ id: `os-${i}`, type: 'OVERSPEED', message: `${top} km/h in a ${overspeedKmh} km/h limit`, ts: new Date(p.t).toISOString(), lat: p.at[0], lng: p.at[1] });
    }
  }
  d.segments.forEach((s, i) => {
    const min = Math.round((s.end - s.start) / 60000);
    if (s.status === 'idle' && min >= 1) {
      const at = d.stops.find((x) => x.start === s.start)?.at;
      alerts.push({ id: `idle-${i}`, type: 'IDLE', message: `Engine on, not moving for ${min} min`, ts: new Date(s.start).toISOString(), lat: at?.[0], lng: at?.[1] });
    }
  });
  alerts.sort((x, y) => Date.parse(y.ts) - Date.parse(x.ts));
  const operator = { name: hasDriver(v) ? v.operator : pt('hd.notAssigned'), id: opId(v) };
  return (
    <SidePanel title={pt('hd.alertsTitle', { n: alerts.length })} subtitle={pt('hd.alertsSub')} icon="Bell" footer={null} onClose={onClose}>
      <div className="td-hp">
        <HistoryCard {...common} />
        <div className="td-hp__list">
          {alerts.length ? (
            alerts.map((a) => <HistoryAlertCard key={a.id} alert={a} operator={operator} clock={clock} />)
          ) : (
            <p className="td-trk__none">{pt('hd.noAlerts')}</p>
          )}
        </div>
      </div>
    </SidePanel>
  );
}
