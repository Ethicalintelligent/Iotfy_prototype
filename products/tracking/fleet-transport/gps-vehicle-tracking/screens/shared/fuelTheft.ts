// Fuel Theft detection (18 Dec 2026, dev/irfan, the developer's request; prompt P-0024 in
// docs/PROTOTYPE_PROMPTS.md). The one rule for turning a vehicle's fuel level readings into
// Fuel Theft events. Watched in Idle and Stopped readings only, never in any other status (Running,
// Overspeed, Towed, No transmit; the developer's request, 18 Dec 2026).
// Set per vehicle only by Manage › Vehicle › Fuel data configuration › Fuel Theft › "Fuel decrease
// threshold (L)" (asset_info.fuelMonitoring.theftThreshold; also in Manage › Fuel Configuration; empty
// = DEFAULT_THEFT_THRESHOLD_L, 5 L). Since 21 Dec 2026 (the developer's request; prompt P-0042) it
// replaces "Apply when" (theftApplyWhen, no longer shown or used:
// every vehicle is watched in Idle and Stopped, the former "Any state").
//
// 1. Each time the vehicle comes to a watched state (from Running, Overspeed, Towed, No transmit or any
//    other non-watched status, or at the start of the readings), the
//    FIRST reading is ignored (the fuel still moves in the tank) and the SECOND reading is the baseline.
// 2. A theft starts when a reading is more than DROP_TOLERANCE_L below the baseline. The level is
//    followed while it keeps falling (each reading more than DROP_TOLERANCE_L below the lowest so far).
// 3. When it has not fallen further for THEFT_STABLE_MIN minutes, the level is stable: ONE Fuel Theft
//    event is created with the total drop, baseline − lowest level (not each step), but ONLY when that
//    total drop is at least the vehicle's Fuel decrease threshold (L); a smaller drop raises nothing.
//    Either way the stable level is the new baseline, so a later drop in the same stop is judged on its
//    own, never the same litres twice (and slow idle use never adds up to a theft).
// 4. If the vehicle leaves the watched state (Running, Overspeed, Towed…) while a theft is being
//    followed, it is confirmed at once with the lowest level reached (same threshold check); then
//    everything resets and the next stop starts again at rule 1.
// 5. A rise above the baseline (a fill during the stop) moves the baseline up to it.
//
// The prototype's fuel figures are hourly demo data (shared/fuel.ts) without minute readings, so the
// demo thefts are not run through this yet; the real readings (backend) use this rule.
import { isIdleOrStopped, type FuelReading } from './fuelFill';

export interface FuelTheft {
  /** Time of the baseline reading (the second reading of the stop, or the last stable level). */
  baselineAt: number;
  /** Time of the first reading below the baseline. */
  start: number;
  /** Time of the reading with the lowest level. */
  end: number;
  /** Time the theft was confirmed (level stable, or the vehicle left the watched state): the event's time. */
  confirmedAt: number;
  before: number;
  after: number;
  litres: number;
}

/** A change smaller than this is sensor jitter, not a drop (litres). */
export const DROP_TOLERANCE_L = 0.5;
/** The level is stable when it has not fallen further for this long (minutes). */
export const THEFT_STABLE_MIN = 5;
/** Fuel decrease threshold (L) when the vehicle has none set: a smaller total drop is not a theft. */
export const DEFAULT_THEFT_THRESHOLD_L = 5;

/** A vehicle's Fuel decrease threshold (L) from its saved value; empty or not a number = the default. */
export function theftThresholdOf(raw: unknown): number {
  const s = raw == null ? '' : String(raw).trim();
  const n = Number(s);
  return s !== '' && Number.isFinite(n) && n >= 0 ? n : DEFAULT_THEFT_THRESHOLD_L;
}

/** A vehicle's Theft settle time (min), Manage › Vehicle › Fuel data configuration (22 Dec 2026, prompt
 *  P-0046): how long the level must stop falling before the theft is counted; empty = THEFT_STABLE_MIN.
 *  Pass it as detectFuelThefts' `stableMin`. */
export function theftSettleOf(raw: unknown): number {
  const s = raw == null ? '' : String(raw).trim();
  const n = Number(s);
  return s !== '' && Number.isFinite(n) && n >= 0 ? n : THEFT_STABLE_MIN;
}

/** Fuel Theft events in a vehicle's readings (any order). */
export function detectFuelThefts(
  readings: FuelReading[],
  thresholdL: number = DEFAULT_THEFT_THRESHOLD_L,
  stableMin = THEFT_STABLE_MIN,
): FuelTheft[] {
  const stableMs = Math.max(0, stableMin) * 60_000;
  // Only Idle / Stopped. Running, Overspeed, Towed and No transmit are never watched, and coming from
  // any of them into Idle / Stopped starts a new baseline.
  const watched = (r: FuelReading) => isIdleOrStopped(r.status);
  const list = [...readings].sort((a, b) => a.t - b.t);
  const out: FuelTheft[] = [];
  let fresh = true; // the next watched reading is the first of a stop: ignored
  let base: { t: number; litres: number } | null = null;
  let open: { start: number; lowest: number; lowT: number } | null = null;
  const confirm = (at: number) => {
    if (!base || !open) return;
    const litres = Math.round((base.litres - open.lowest) * 100) / 100; // to 0.01 L (28 Dec 2026)
    if (litres > DROP_TOLERANCE_L && litres >= thresholdL)
      out.push({
        baselineAt: base.t,
        start: open.start,
        end: open.lowT,
        confirmedAt: at,
        before: base.litres,
        after: open.lowest,
        litres,
      });
  };
  for (const r of list) {
    if (!watched(r)) {
      confirm(r.t); // left the watched state while a theft was being followed: confirmed now
      fresh = true;
      base = null;
      open = null;
    } else if (fresh) {
      fresh = false; // first reading after the transition: ignored
    } else if (!base) {
      base = { t: r.t, litres: r.litres }; // second reading: the baseline
    } else if (open) {
      if (open.lowest - r.litres > DROP_TOLERANCE_L) {
        open.lowest = r.litres; // still falling
        open.lowT = r.t;
      } else if (r.t - open.lowT >= stableMs) {
        confirm(r.t); // stable: one event with the total drop
        base = { t: r.t, litres: r.litres };
        open = null;
      }
    } else if (base.litres - r.litres > DROP_TOLERANCE_L) {
      open = { start: r.t, lowest: r.litres, lowT: r.t };
    } else if (r.litres - base.litres > DROP_TOLERANCE_L) {
      base = { t: r.t, litres: r.litres }; // filled during the stop: baseline moves up
    }
  }
  return out;
}
