// IT-0077. The Vehicle Status marks of a replayed day (History Filter "Vehicle Status" chips), shared
// by the "1 Map" layout and every History mini map: Stopped, Idle and Overspeed markers (as before
// IT-0077) and, new, Running (the driving stretches of the route highlighted) and Towed (stretches
// where the vehicle moved with the ignition off). Demo activity, labelled on the page.
import { clock12, hm, stretches, type Day } from './analysis';
import type { MapLine, MapPin } from './map';

export function statusMarks(
  day: Day,
  o: { key: string; name: string; statuses: string[]; stopLimit: number; tone: string },
): { lines: MapLine[]; pins: MapPin[] } {
  const lines: MapLine[] = [];
  const pins: MapPin[] = [];
  const { key, name, statuses, stopLimit } = o;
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
          title: `${name} · Stopped`,
          sub: `${hm(Math.round(s.durationMin - s.idleMin))} · ${clock12(s.start)}`,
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
          title: `${name} · Idle`,
          sub: `${hm(Math.round(s.idleMin))} · ${clock12(s.start)}`,
        }),
      );
  if (statuses.includes('overspeed'))
    day.events
      .filter((e) => e.icon === 'Gauge')
      .forEach((e) =>
        pins.push({
          id: `${key}-os-${e.id}`,
          at: e.at,
          tone: 'orange',
          heading: null,
          moving: false,
          glyph: 'alert',
          size: 20,
          title: `${name} · Overspeed`,
          sub: `${e.speed ?? '—'} km/h · ${clock12(e.t)}`,
        }),
      );
  return { lines, pins };
}
