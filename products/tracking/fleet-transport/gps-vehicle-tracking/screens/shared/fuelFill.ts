// Fuel Filled detection (18 Dec 2026, dev/irfan, the developer's request; prompt P-0023 in
// docs/PROTOTYPE_PROMPTS.md). The one rule for turning a vehicle's fuel level readings
// into Fuel Filled events, set per vehicle by Manage › Vehicle › Fuel data configuration › Fuel Filled
// › "Wait time before confirming fill (min)" (asset_info.fuelMonitoring.fillConfirmWait, default 5).
//
// 1. Only while the vehicle is Idle or Stopped. A rise that happened in any other status (Running,
//    Overspeed, Towed, No transmit) is never counted.
// 2. A fill starts when the level rises more than RISE_TOLERANCE_L above the previous Idle / Stopped
//    reading. While it keeps rising (each reading more than RISE_TOLERANCE_L above the highest level
//    so far) the rise is followed.
// 3. When the level stops rising, the wait starts (from the last reading that rose). A new rise
//    during the wait continues the same fill and starts the wait again.
// 4. When the wait has passed, the fill is confirmed with the level of that reading: litres = level
//    then − level before the rise. Only then is the Fuel Filled event created.
// 5. If the vehicle leaves Idle / Stopped (Running, Overspeed, Towed…) before the wait is over (still
//    rising or waiting), the fill is confirmed at once, at that moment, with the level of the last
//    Idle / Stopped reading.
//
// The prototype's fuel figures are hourly demo data (shared/fuel.ts) without minute readings, so the
// demo refuels are not run through this yet; the real readings (backend) use this rule.

/**
 * Vehicle status of a reading, as the app's live statuses. Only Idle and Stopped are watched by the
 * fuel rules; every other status (Running, Overspeed, Towed, No transmit) is "moving / not watched"
 * (18 Dec 2026, the developer's request).
 */
export type FillStatus = 'running' | 'idle' | 'stopped' | 'overspeed' | 'towed' | 'notransmit';
/** Idle or Stopped: the only statuses the fuel rules watch. */
export const isIdleOrStopped = (s: FillStatus) => s === 'idle' || s === 'stopped';

export interface FuelReading {
  /** Time of the reading (ms). */
  t: number;
  /** Fuel in the tank (litres). */
  litres: number;
  status: FillStatus;
}

export interface FuelFill {
  /** Time of the last reading before the rise (the level the fill is measured from). */
  start: number;
  /** Time of the last reading that rose (the level stopped rising after it). */
  end: number;
  /** Time the wait was over and the fill was confirmed: the event's time. */
  confirmedAt: number;
  before: number;
  after: number;
  litres: number;
}

/** A change smaller than this is sensor jitter, not a rise (litres). */
export const RISE_TOLERANCE_L = 0.5;
/** Default wait before confirming a fill, when the vehicle has none set (minutes). */
export const DEFAULT_FILL_CONFIRM_WAIT_MIN = 5;

/** The vehicle's wait in minutes: its own value when it is a number of 0 or more, else the default. */
export function fillConfirmWait(raw: unknown): number {
  const s = raw == null ? '' : String(raw).trim();
  const n = Number(s);
  return s !== '' && Number.isFinite(n) && n >= 0 ? n : DEFAULT_FILL_CONFIRM_WAIT_MIN;
}

/** Fuel Filled events in a vehicle's readings (any order), confirmed after `waitMin` minutes. */
export function detectFuelFills(readings: FuelReading[], waitMin: number): FuelFill[] {
  const waitMs = Math.max(0, waitMin) * 60_000;
  const list = [...readings].sort((a, b) => a.t - b.t);
  const out: FuelFill[] = [];
  let watch: { start: number; before: number; peak: number; peakT: number } | null = null;
  let prev: FuelReading | null = null;
  const confirm = (
    w: NonNullable<typeof watch>,
    after: number,
    at: number,
  ) => {
    const litres = Math.round((after - w.before) * 100) / 100; // to 0.01 L (28 Dec 2026)
    if (litres > RISE_TOLERANCE_L)
      out.push({ start: w.start, end: w.peakT, confirmedAt: at, before: w.before, after, litres });
  };
  for (const r of list) {
    if (!isIdleOrStopped(r.status)) {
      // No detection while Running. A fill being watched is confirmed now (the developer's choice,
      // 18 Dec 2026) with the level of the last Idle / Stopped reading, before the driving used any.
      if (watch && prev) confirm(watch, prev.litres, r.t);
      watch = null;
    } else if (watch) {
      if (r.litres - watch.peak > RISE_TOLERANCE_L) {
        watch.peak = r.litres; // still rising (or rising again during the wait): wait starts again
        watch.peakT = r.t;
      } else if (r.t - watch.peakT >= waitMs) {
        confirm(watch, r.litres, r.t);
        watch = null;
      }
    } else if (prev && isIdleOrStopped(prev.status) && r.litres - prev.litres > RISE_TOLERANCE_L) {
      watch = { start: prev.t, before: prev.litres, peak: r.litres, peakT: r.t };
    }
    prev = r;
  }
  return out;
}
