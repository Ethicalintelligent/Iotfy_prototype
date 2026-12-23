// History playback pace, the same in every module (Tracking › Track History, Grid View's Track History popup,
// Centralized Tracking's History maps and vehicle overview). 7 Dec 2026, dev/irfan, the developer's choice:
// playback goes **event by event**. 1x shows the recorded events (GPS reports) one after another at a steady
// pace, nothing skipped, whatever the time between two reports (so parked hours with few reports pass
// quickly); 2x, 4x and 8x are exactly 2, 4 and 8 times that pace.

/** Recorded events shown per second at 1x. */
export const EVENTS_PER_SECOND = 2;
/** Screen time of one event at 1x (ms). */
export const MS_PER_EVENT = 1000 / EVENTS_PER_SECOND;

/** The fractional event position of time `t` in the sorted event times (3.5 = halfway between events 3 and 4). */
function positionOf(times: readonly number[], t: number): number {
  const n = times.length;
  if (t <= times[0]!) return 0;
  if (t >= times[n - 1]!) return n - 1;
  let lo = 0;
  let hi = n - 1;
  while (hi - lo > 1) {
    const m = (lo + hi) >> 1;
    if (times[m]! <= t) lo = m;
    else hi = m;
  }
  const gap = times[hi]! - times[lo]!;
  return lo + (gap > 0 ? (t - times[lo]!) / gap : 0);
}

/** The time at a fractional event position. */
function timeOf(times: readonly number[], pos: number): number {
  const n = times.length;
  // P-0047: a position before the first event (a negative step) is the first event, never times[-1] (NaN)
  if (!(pos > 0)) return times[0]!;
  const i = Math.floor(pos);
  if (i >= n - 1) return times[n - 1]!;
  return times[i]! + (times[i + 1]! - times[i]!) * (pos - i);
}

/**
 * The playback time after `seconds` of screen time at `rate` (1, 2, 4, 8), starting at time `t`: it moves
 * `seconds × rate × EVENTS_PER_SECOND` events along `times` (sorted event times, ms), gliding between two
 * neighbouring events. With fewer than two events it returns Infinity (the caller clamps to its end).
 */
export function stepEvents(times: readonly number[], t: number, seconds: number, rate: number): number {
  if (times.length < 2) return Number.POSITIVE_INFINITY;
  const pos = positionOf(times, t) + seconds * rate * EVENTS_PER_SECOND;
  return pos >= times.length - 1 && t >= times[times.length - 1]!
    ? Number.POSITIVE_INFINITY
    : timeOf(times, pos);
}
