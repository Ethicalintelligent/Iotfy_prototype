// IT-0077. The Vehicle Status marks of a replayed day (History Filter "Vehicle Status" chips), shared
// by the "1 Map" layout and every History mini map: Stopped, Idle and Overspeed markers (as before
// IT-0077) and, new, Running (the driving stretches of the route highlighted) and Towed (stretches
// where the vehicle moved with the ignition off). Demo activity, labelled on the page.
import { clock12, hm, latLngText, stretches, type Day, type LatLng } from './analysis';
import { PROFILE } from './demo';
import type { MapLine, MapPin } from './map';
import { ct, statusText } from './locales';

/**
 * 9 Dec 2026 (Heeba): the hover card of a status mark: the event type as the title (no vehicle
 * number), then Start Time, End Time, Duration and Location, from the day's computed stops and
 * overspeed stretches. The place is the mark's coordinates (the prototype has no address lookup).
 */
function eventRows(start: number, end: number | null, min: number, at: LatLng): [string, string][] {
  return [
    [ct('marks.startTime'), clock12(start)],
    [ct('marks.endTime'), end == null ? ct('marks.ongoing') : clock12(end)],
    [ct('marks.duration'), hm(Math.max(0, Math.round(min)))],
    [ct('marks.location'), latLngText(at)],
  ];
}

/** When an overspeed that began at `t` ended: the first report at or under the limit after it. */
function overspeedEnd(day: Day, t: number, limit: number): number | null {
  const after = day.points.find((p) => p.t > t && p.speed <= limit);
  return after ? after.t : null;
}

/** The day's Idle / Stop / Overspeed counts for the map chips (30 Dec 2026, prompt P-0155), with the marks'
 *  own rules: a stop counts when its stopped part (idle part for Idle) is at least the Stop limit and more
 *  than 0; an overspeed per overspeed event. */
export function dayCounts(day: Day, stopLimit = 0): { idle: number; stop: number; overspeed: number } {
  return {
    idle: day.stops.filter((s) => s.idleMin > 0 && s.idleMin >= stopLimit).length,
    stop: day.stops.filter((s) => s.durationMin - s.idleMin > 0 && s.durationMin - s.idleMin >= stopLimit).length,
    overspeed: day.events.filter((e) => e.icon === 'Gauge').length,
  };
}

export function statusMarks(
  day: Day,
  o: {
    key: string;
    /** no longer shown on the marks (9 Dec 2026); kept for the callers */
    name: string;
    statuses: string[];
    stopLimit: number;
    tone: string;
    /** the vehicle's overspeed limit (the overspeed stretch ends at the first report under it) */
    overspeedKmh?: number;
  },
): { lines: MapLine[]; pins: MapPin[] } {
  const lines: MapLine[] = [];
  const pins: MapPin[] = [];
  const { key, statuses, stopLimit } = o;
  const limit = o.overspeedKmh ?? PROFILE.overspeedKmh;
  if (statuses.includes('running'))
    stretches(day, 'running').forEach((points, i) =>
      lines.push({ id: `${key}-run-${i}`, tone: o.tone, variant: 'running', points }),
    );
  if (statuses.includes('towed'))
    stretches(day, 'towed').forEach((points, i) =>
      lines.push({ id: `${key}-tow-${i}`, tone: 'teal', variant: 'towed', points }),
    );
  if (statuses.includes('stopped'))
    day.stops
      .filter((s) => s.durationMin - s.idleMin >= stopLimit)
      .forEach((s) =>
        pins.push({
          id: `${key}-stop-${s.id}`,
          at: s.at,
          tone: 'red',
          heading: null,
          moving: false,
          glyph: 'stop',
          size: 20,
          title: statusText('stopped'),
          rows: eventRows(s.start, s.ongoing ? null : s.end, s.durationMin - s.idleMin, s.at),
        }),
      );
  if (statuses.includes('idle'))
    day.stops
      .filter((s) => s.idleMin >= stopLimit)
      .forEach((s) =>
        pins.push({
          id: `${key}-idle-${s.id}`,
          at: s.at,
          tone: 'blue',
          heading: null,
          moving: false,
          glyph: 'dot',
          size: 20,
          title: statusText('idle'),
          rows: eventRows(s.start, s.ongoing ? null : s.end, s.idleMin, s.at),
        }),
      );
  if (statuses.includes('overspeed'))
    day.events
      .filter((e) => e.icon === 'Gauge')
      .forEach((e) => {
        const end = overspeedEnd(day, e.t, limit);
        pins.push({
          id: `${key}-os-${e.id}`,
          at: e.at,
          tone: 'orange',
          heading: null,
          moving: false,
          glyph: 'alert',
          size: 20,
          title: statusText('overspeed'),
          rows: eventRows(
            e.t,
            end,
            ((end ?? day.points[day.points.length - 1]?.t ?? e.t) - e.t) / 6e4,
            e.at,
          ),
        });
      });
  return { lines, pins };
}
