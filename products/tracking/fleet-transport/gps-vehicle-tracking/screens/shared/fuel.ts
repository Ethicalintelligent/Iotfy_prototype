// IT-0089. Shared demo fuel data for the Dashboard's Fuel tab and Grid View, ported from the
// approved "EIT Fuel monitoring — Full Prototype" design's shared fuel script (`EIT_FUEL`,
// `EIT_FUEL_DAY`, `EIT_FUEL_COST`, the fuel price table). One deterministic record per vehicle, so
// every menu shows the same numbers. It runs on the company's real vehicles from Neon and uses
// each vehicle's own fuel setup where it is filled in (gps.vehicle_details: fuel type, tank
// capacity, mileage, cost per litre; asset_info.fuelMonitoring: sensor type, ID, calibration).
// Readings, events and history are demo activity, labelled on screen (root CLAUDE.md §8).
//
// Theft = a sudden drop in the tank level while parked or stopped. Leakage = the level falling
// faster than the distance driven explains while moving. Drain = the level staying flat after it
// fell below the low fuel threshold (no fuel lost).
import { useEffect, useState } from 'react';
import { activeLanguage, tr } from '@iotify/ui';
import { NS } from './locales';
import { ampmText, monthShort } from './time';
import { fuelMarket } from './fuelMarket';

const r1 = (n: number) => Math.round(n * 10) / 10;
/** The design's string hash. */
export const hsh = (s: string) => {
  let x = 7;
  for (const ch of String(s)) x = (x * 31 + ch.charCodeAt(0)) >>> 0;
  return x;
};
/** Litres as shown: "58 L" in English, "58 لتر" in Arabic (also inside "58 L · 48%"). Call at render time. */
export const litresShown = (s: string) => (activeLanguage() === 'ar' ? s.replace(/(\d) L\b/g, '$1 لتر') : s);
/** Litres rounded to 0.01 L (keep the second decimal in calculations). */
export const r2 = (n: number) => Math.round((Number(n) || 0) * 100) / 100;
/** 28 Dec 2026 (the developer's request): fuel litres are always shown with exactly 2 decimals, Western
 *  digits, thousands with a comma: "100.24", "92.00", "1,250.50" (the unit is added by the caller). */
export const litres2 = (n: number | null | undefined, locale = 'en-US') =>
  r2(Number(n) || 0).toLocaleString(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
/** Hour of day → "07:30 AM" (the design's EIT_FUEL_HHMM). */
export const hhmm = (h: number) => {
  const H = Math.floor(h) % 24;
  const M = Math.round((h - Math.floor(h)) * 60);
  const ap = H >= 12 ? 'PM' : 'AM';
  return ampmText(`${String(((H + 11) % 12) + 1).padStart(2, '0')}:${String(M).padStart(2, '0')} ${ap}`);
};
/** n days ago → "08 Dec 2026" (0 = today, 1 = yesterday; the design's EIT_FUEL_DATE). */
export const dayStr = (n: number) => {
  const t = new Date();
  const d = new Date(t.getFullYear(), t.getMonth(), t.getDate() - n);
  return `${String(d.getDate()).padStart(2, '0')} ${monthShort(d.getMonth() + 1)} ${d.getFullYear()}`;
};
export const STATIONS = [
  'Aldrees Station, Olaya',
  'SASCO, King Fahd Rd',
  'Petromin, Exit 9',
  'Naft Station, Al Malaz',
  'Aldrees Station, Makkah Rd',
];

/* ------------------------------------------------------------------ vehicles in, records out */

/** What the fuel data needs to know about a vehicle. */
export interface FuelInput {
  id: string;
  plate: string;
  /** Heavy vehicle (bus, truck, tanker…): 300 L tank and 4.5 km/L by default, diesel. */
  heavy: boolean;
  /** 'notrans' → sensor offline, 'ytt' (yet to transmit) → never reported. */
  status?: string | null;
  loc?: string | null;
  fuelType?: string | null;
  capacity?: number | null;
  mileage?: number | null;
  /** The vehicle's own fuel price per litre (Manage > Vehicle > Fuel > Cost/Liter). */
  ownRate?: number | null;
  sensorType?: string | null;
  sensorId?: string | null;
  calibration?: string | null;
  /** The vehicle's Fuel Min Threshold rule (Manage › Alert Configuration, L or %); none = DEFAULT_MIN_PCT. */
  minLimit?: FuelLimitValue | null;
  /** The vehicle's Fuel Max Threshold rule (Manage › Alert Configuration, L or %); none = DEFAULT_MAX_PCT. */
  maxLimit?: FuelLimitValue | null;
  /** Fuel Drain's Minimum fuel level (L) (Manage › Vehicle › Fuel data configuration); none = DEFAULT_DRAIN_MIN_L. */
  drainMinL?: number | null;
}

/* ------------------------------------------------- thresholds (25 Dec 2026, fuel bug sheet rows 11 and 14) */
// One rule on every page: a vehicle's low / high fuel level is its own Fuel Min / Fuel Max Threshold rule in
// Manage › Alert Configuration; only a vehicle without that rule uses the default (15 % / 95 % of the tank).
// Fuel Drain uses the vehicle's Minimum fuel level (L), default 1 L (as on the vehicle form).

/** One fuel level threshold as Alert Configuration saves it (gps.alert_configs threshold + threshold_unit). */
export interface FuelLimitValue {
  value: number;
  unit: string;
}
/** Fuel Min Threshold when the vehicle has no rule: 15 % of the tank. */
export const DEFAULT_MIN_PCT = 15;
/** Fuel Max Threshold when the vehicle has no rule: 95 % of the tank. */
export const DEFAULT_MAX_PCT = 95;
/** Fuel Drain's Minimum fuel level (L) when the vehicle has none (the vehicle form's default). */
export const DEFAULT_DRAIN_MIN_L = 1;
/** A threshold as % of the tank (litres turned into %, rounded); null for a missing rule or another unit. */
export function limitPct(th: FuelLimitValue | null | undefined, capacity: number): number | null {
  if (!th || !Number.isFinite(th.value)) return null;
  if (th.unit === '%') return th.value;
  if (th.unit === 'L') return capacity > 0 ? Math.round((th.value / capacity) * 100) : null;
  return null;
}
/** A threshold in litres of the tank (rounded to 0.01 L); null for a missing rule or another unit. */
export function limitLitres(th: FuelLimitValue | null | undefined, capacity: number): number | null {
  if (!th || !Number.isFinite(th.value)) return null;
  if (th.unit === 'L') return th.value;
  if (th.unit === '%') return capacity > 0 ? r2((capacity * th.value) / 100) : null;
  return null;
}

export type FuelEventKind = 'refuel' | 'theft' | 'leak' | 'drain' | 'low';
export interface FuelEvent {
  kind: FuelEventKind;
  /** Index in the day's hourly series (the reading that already shows the event). */
  t: number;
  /** When the event started, in hours of the day (e.g. 6.62 = 06:37:12). The one time every page shows for
   *  it: Alerts, Fuel Details, Track History's fuel chart and route pins (25 Dec 2026, fuel bug sheet row 10). */
  hour: number;
  tEnd?: number;
  hours?: number;
  litres: number | null;
  before: number;
  after: number;
  at: string;
  expected?: number;
  rate?: number;
  since?: string;
}
export interface FuelHistoryDay {
  date: string;
  distance: number;
  consumed: number;
  refuelled: number;
  kmpl: number;
  theft: number;
  leak: number;
  /** Tank level (%) at the end of the day: the day's last sensor reading (demo, as every figure here). */
  endPct?: number;
}
export type FuelStatus =
  | 'No data'
  | 'Sensor offline'
  | 'Fuel drain'
  | 'Fuel leakage'
  | 'Low fuel'
  | 'Theft detected'
  | 'Normal';
export type FuelTone = 'grey' | 'red' | 'amber' | 'green';

export interface FuelRecord {
  hasSensor: true;
  noData: boolean;
  offline: boolean;
  fuelType: string;
  capacity: number;
  /** Low fuel level, % of the tank: the vehicle's Fuel Min Threshold rule, else DEFAULT_MIN_PCT. */
  threshold: number;
  /** The same in litres (the rule's own litres when it is set in L). */
  thresholdL: number;
  /** High fuel level, % of the tank: the vehicle's Fuel Max Threshold rule, else DEFAULT_MAX_PCT. */
  maxThreshold: number;
  maxThresholdL: number;
  /** Fuel Drain's Minimum fuel level (L): the vehicle's, else DEFAULT_DRAIN_MIN_L. */
  drainMinL: number;
  levelPct: number;
  levelL: number;
  mileageTarget: number;
  kmpl: number | null;
  consumed: number;
  idleL: number;
  refuel: number;
  theft: number;
  leak: number;
  drainFlat: { sinceT: number; since: string; hours: number; pct: number; litres: number } | null;
  distToday: number;
  sensorType: string;
  sensorId: string;
  calibration: string;
  tankShape: string;
  lastRefuel: { time: string; litres: number; at: string };
  series: number[];
  events: FuelEvent[];
  history: FuelHistoryDay[];
  history30: FuelHistoryDay[];
  history90: FuelHistoryDay[];
  status: FuelStatus;
  tone: FuelTone;
  levelText: string;
  date?: string;
}
export interface NoFuelSensor {
  hasSensor: false;
  fuelType: string;
}
export type Fuel = FuelRecord | NoFuelSensor;
/** A vehicle's fuel: today so far (live views) and yesterday's full day (summaries). */
export interface VehicleFuel {
  today: Fuel;
  yesterday: Fuel;
}

interface Special {
  level?: number;
  refuel?: number;
  drainFlat?: number;
  theft?: number;
  yTheft?: number;
  thAt?: number;
  yThAt?: number;
  leak?: number;
  yLeak?: number;
  lkAt?: number;
  yLkAt?: number;
  noSensor?: boolean;
}
/** The design's hand-picked cases, so the demo shows each state. Given to the company's vehicles
 *  in id order (vehicles that are offline or have never reported keep that state instead). */
const ROLES: Special[] = [
  { level: 62, refuel: 135, theft: 18, yTheft: 0 }, // refuelled today, then siphoned
  { level: 9, drainFlat: 14 }, // drain: below the low threshold since yesterday 14:00
  { theft: 38, level: 22, thAt: 2, yThAt: 1 }, // theft while towed
  { noSensor: true }, // no fuel sensor fitted
  { theft: 24, level: 31, thAt: 10, yThAt: 22 },
  { leak: 16, level: 52, yTheft: 21, yThAt: 23 }, // leakage while moving, theft yesterday night
  { theft: 45, yTheft: 0, level: 40, thAt: 6 }, // theft today while parked
  { yTheft: 30, level: 36, yThAt: 3 }, // theft yesterday night
  { leak: 22, yLeak: 0, level: 58, lkAt: 7 }, // leakage today
  { leak: 9, level: 47, lkAt: 1, yLkAt: 12 }, // small leakage today and yesterday
  { level: 64, refuel: 160, yLeak: 12, yLkAt: 17, yTheft: 27, yThAt: 2 }, // refuelled today, leaked and siphoned yesterday
  { level: 11, drainFlat: 19 }, // drain since yesterday 19:00
  { theft: 52, level: 34, thAt: 4, yTheft: 19, yThAt: 21 }, // theft today and yesterday
  { theft: 29, level: 44, thAt: 11, yTheft: 0 }, // theft today late morning
  { theft: 33, level: 27, thAt: 1, yThAt: 2 }, // theft at night, two nights running
];

function today(v: FuelInput, sp: Special): Fuel {
  const h = hsh(v.plate);
  const heavy = v.heavy;
  // One fuel type for every vehicle (design of 10 Dec 2026: no Diesel / Petrol split).
  const fuelType = FUEL_TYPE;
  if (sp.noSensor) return { hasSensor: false, fuelType };
  const capacity = v.capacity && v.capacity > 0 ? v.capacity : heavy ? 300 : 80;
  // The vehicle's own Fuel Min / Max Threshold and drain level (25 Dec 2026, fuel bug sheet rows 11 and 14).
  const threshold = limitPct(v.minLimit, capacity) ?? DEFAULT_MIN_PCT;
  const thresholdL = limitLitres(v.minLimit, capacity) ?? r2((capacity * threshold) / 100);
  const maxThreshold = limitPct(v.maxLimit, capacity) ?? DEFAULT_MAX_PCT;
  const maxThresholdL = limitLitres(v.maxLimit, capacity) ?? r2((capacity * maxThreshold) / 100);
  const drainMinL = v.drainMinL != null && v.drainMinL >= 0 ? v.drainMinL : DEFAULT_DRAIN_MIN_L;
  const mileageTarget = v.mileage && v.mileage > 0 ? v.mileage : heavy ? 4.5 : 12;
  const offline = v.status === 'notrans';
  const noData = v.status === 'ytt';
  const flat = !noData && sp.drainFlat != null;
  // A Fuel Drain means the level stays at or below the vehicle's drain level (Minimum fuel level, L), so a
  // drain vehicle's flat level is never above it (it was the design's 9–11 % whatever the drain level).
  let levelPct = sp.level != null ? sp.level : 25 + (h % 70);
  let levelL = r2((capacity * levelPct) / 100);
  if (flat && levelL > drainMinL) {
    levelL = Math.floor(drainMinL * 100) / 100;
    levelPct = Math.round((levelL / capacity) * 100);
  }
  /** When an event seen in hourly reading `t` started: 5–54 minutes before that reading (per vehicle). */
  const startHour = (t: number, k: string) => Math.max(0, t - (5 + (hsh(v.plate + k + t) % 50)) / 60);
  const distToday = noData || flat ? 0 : 20 + (h % 90);
  const kmpl = noData ? null : r1(mileageTarget * (0.78 + ((h >>> 3) % 30) / 100));
  const consumed = noData || flat ? 0 : r2(distToday / (kmpl || 1));
  const idleL = noData ? 0 : r2(consumed * (0.06 + ((h >>> 5) % 10) / 100));
  // A vehicle in fuel drain sits flat below the low threshold: no refuel (the design's drain cases).
  const refuel =
    noData || flat
      ? 0
      : sp.refuel != null
        ? sp.refuel
        : h % 4 === 0
          ? r2(capacity * 0.45)
          : 0;
  // Vehicles past the hand-picked cases: about one in three has a theft today (demo).
  const theft = noData
    ? 0
    : sp.theft != null
      ? sp.theft
      : Object.keys(sp).length === 0 && h % 3 === 1
        ? r2(capacity * (0.08 + ((h >>> 6) % 10) / 100))
        : 0;
  const leak = noData ? 0 : sp.leak || 0;
  const leakAt = sp.lkAt != null ? sp.lkAt : 3;
  const leakH = 3;
  const loc = v.loc || '';
  const series: number[] = [];
  const events: FuelEvent[] = [];
  const refuelAt = 7 + (h % 4);
  const theftAt = sp.thAt != null ? sp.thAt : refuel ? Math.min(11, refuelAt + 3) : 2 + (h % 3);
  let lv = Math.min(100, levelPct + ((consumed + theft + leak - refuel) / capacity) * 100);
  // An event's litres are what the tank level really moved (a demo case's litres can be more than a small
  // tank holds), so "N L" always matches "level A L → B L" (25 Dec 2026, with fuel bug sheet row 14).
  const moved = (from: number, to: number) => r2((Math.abs(to - from) / 100) * capacity);
  let refuelGot = refuel;
  let theftGot = theft;
  for (let t = 0; t <= 12; t++) {
    if (refuel && t === refuelAt) {
      const before = lv;
      lv = Math.min(100, lv + (refuel / capacity) * 100);
      refuelGot = moved(before, lv);
      events.push({
        kind: 'refuel',
        t,
        hour: startHour(t, 'refuel'),
        litres: refuelGot,
        before: Math.round(before),
        after: Math.round(lv),
        at: STATIONS[h % STATIONS.length]!,
      });
    }
    if (theft && t === theftAt) {
      const before = lv;
      lv = Math.max(2, lv - (theft / capacity) * 100);
      theftGot = moved(before, lv);
      events.push({
        kind: 'theft',
        t,
        hour: startHour(t, 'theft'),
        litres: theftGot,
        before: Math.round(before),
        after: Math.round(lv),
        at: loc || 'Depot 3, Al Sulay',
      });
    }
    series.push(Math.max(0, Math.round(lv)));
    lv = Math.max(
      levelPct,
      lv -
        ((consumed / capacity) * 100) / 12 -
        (leak && t >= leakAt && t < leakAt + leakH ? (leak / leakH / capacity) * 100 : 0),
    );
  }
  series[series.length - 1] = levelPct;
  if (leak)
    events.push({
      kind: 'leak',
      t: leakAt,
      hour: leakAt,
      tEnd: leakAt + leakH,
      hours: leakH,
      litres: leak,
      expected: r2((consumed / 12) * leakH),
      rate: r2(leak / leakH),
      before: series[leakAt]!,
      after: series[leakAt + leakH]!,
      at: loc || 'Eastern Ring Road',
    });
  const drainFlat = flat
    ? {
        sinceT: sp.drainFlat!,
        since: tr(NS, 'fuel.yesterdayAt', { t: hhmm(sp.drainFlat!) }),
        hours: 24 - sp.drainFlat! + 12,
        pct: levelPct,
        litres: levelL,
      }
    : null;
  if (levelPct < threshold && !flat)
    events.push({ kind: 'low', t: 12, hour: 12, litres: levelL, before: levelPct, after: levelPct, at: loc });
  if (drainFlat)
    events.push({
      kind: 'drain',
      t: 0,
      // flat since yesterday: today it is a drain from the first reading on
      hour: 0,
      litres: null,
      before: levelPct,
      after: levelPct,
      hours: drainFlat.hours,
      since: drainFlat.since,
      at: loc || 'Depot 3, Al Sulay',
    });
  const history90: FuelHistoryDay[] = Array.from({ length: 90 }, (_, i) => {
    const ds = dayStr(i + 1);
    const hh = hsh(v.plate + ds);
    const dist = 60 + (hh % 260);
    const k = r1(mileageTarget * (0.8 + (hh % 28) / 100));
    return {
      date: ds,
      distance: dist,
      consumed: r2(dist / k),
      refuelled: hh % 3 === 0 ? r2(capacity * 0.5) : 0,
      kmpl: k,
      // A theft on about one day in six (demo), plus today's amount repeated on day 4.
      theft:
        i === 3 && theft
          ? theft
          : hh % 6 === 2
            ? r2(capacity * (0.06 + ((hh >>> 4) % 9) / 100))
            : 0,
      leak: i === 4 && leak ? leak - 4 : 0,
    };
  });
  // Each day's last reading: yesterday ends at today's first reading (as `yesterday()` below); an
  // earlier day ends where the next one started (its end + what it used, lost and filled; 8–100 %).
  let endLv = series[0] ?? levelPct;
  history90.forEach((d) => {
    d.endPct = endLv;
    endLv = Math.round(
      Math.max(
        8,
        Math.min(100, endLv + ((d.consumed + d.theft + d.leak - d.refuelled) / capacity) * 100),
      ),
    );
  });
  const history30 = history90.slice(0, 30);
  // A theft comes first: a vehicle with a theft today reads "Theft detected", also when it is low on fuel
  // after it (25 Dec 2026, fuel bug sheet row 21; it read "Low fuel").
  const status: FuelStatus = noData
    ? 'No data'
    : offline
      ? 'Sensor offline'
      : theft
        ? 'Theft detected'
        : drainFlat
          ? 'Fuel drain'
          : leak
            ? 'Fuel leakage'
            : levelPct < threshold
              ? 'Low fuel'
              : 'Normal';
  const tone: FuelTone =
    noData || offline
      ? 'grey'
      : levelPct < threshold || theft || leak
        ? 'red'
        : levelPct < 30
          ? 'amber'
          : 'green';
  return {
    hasSensor: true,
    noData,
    offline,
    fuelType,
    capacity,
    threshold,
    thresholdL,
    maxThreshold,
    maxThresholdL,
    drainMinL,
    levelPct,
    levelL,
    mileageTarget,
    kmpl,
    consumed,
    idleL,
    refuel: refuelGot,
    theft: theftGot,
    leak,
    drainFlat,
    distToday,
    sensorType: v.sensorType || (heavy ? 'Capacitive (LLS)' : 'Ultrasonic'),
    sensorId: v.sensorId || 'FS-' + (10000 + (h % 89999)),
    calibration: v.calibration || (h % 5 === 0 ? 'Not Calibrated' : 'Calibrated'),
    tankShape: heavy ? 'Rectangular' : 'Cylindrical (horizontal)',
    lastRefuel: refuel
      ? { time: hhmm(refuelAt), litres: refuelGot, at: STATIONS[h % STATIONS.length]! }
      : {
          time: tr(NS, 'fuel.daysAgo', { n: 1 + (h % 4) }),
          litres: r2(capacity * 0.5),
          at: STATIONS[(h + 1) % STATIONS.length]!,
        },
    series,
    events,
    history: history30.slice(0, 6),
    history30,
    history90,
    status,
    tone,
    levelText: noData ? '—' : `${litres2(levelL)} L · ${levelPct}%`,
  };
}

/** Yesterday's full day (00:00 to 24:00) in the same shape (the design's EIT_FUEL_DAY). */
function yesterday(v: FuelInput, sp: Special, f: Fuel): Fuel {
  if (!f.hasSensor) return f;
  if (f.noData) return { ...f, history: f.history30.slice(1), history30: f.history30.slice(1) };
  const h = hsh(v.plate + 'y');
  const hd = f.history30[0]!;
  const cap = f.capacity;
  const endPct = f.series[0]!;
  const loc = v.loc || '';
  const refuel = hd.refuelled;
  const theft = hd.theft || (sp.yTheft != null ? sp.yTheft : sp.theft) || 0;
  const consumed = hd.consumed;
  const leak = hd.leak || (sp.yLeak != null ? sp.yLeak : sp.leak) || 0;
  const lkH = 3;
  const refAt = refuel ? 7 + (h % 9) : -1;
  const thAt = theft ? (sp.yThAt != null ? sp.yThAt : 1 + (h % 4)) : -1;
  const lkAt = sp.yLkAt != null ? sp.yLkAt : refAt >= 6 && refAt <= 13 ? 15 : 9;
  /** When an event seen in hourly reading `t` started (as today's). */
  const startHour = (t: number, k: string) => Math.max(0, t - (5 + (hsh(v.plate + 'y' + k + t) % 50)) / 60);
  let lv = Math.max(8, Math.min(100, endPct + ((consumed + theft + leak - refuel) / cap) * 100));
  const series: number[] = [];
  const events: FuelEvent[] = [];
  for (let t = 0; t <= 24; t++) {
    if (t === thAt) {
      const b = lv;
      lv = Math.max(2, lv - (theft / cap) * 100);
      events.push({
        kind: 'theft',
        t,
        hour: startHour(t, 'theft'),
        // what the level really moved (as today's events)
        litres: r2(((b - lv) / 100) * cap),
        before: Math.round(b),
        after: Math.round(lv),
        at: loc || 'Depot 3, Al Sulay',
      });
    }
    if (t === refAt) {
      const b = lv;
      lv = Math.min(100, lv + (refuel / cap) * 100);
      events.push({
        kind: 'refuel',
        t,
        hour: startHour(t, 'refuel'),
        litres: r2(((lv - b) / 100) * cap),
        before: Math.round(b),
        after: Math.round(lv),
        at: STATIONS[h % STATIONS.length]!,
      });
    }
    series.push(Math.max(0, Math.round(lv)));
    if (t >= 6 && t < 22) lv = Math.max(2, lv - ((consumed / cap) * 100) / 16);
    if (leak && t >= lkAt && t < lkAt + lkH) lv = Math.max(2, lv - (leak / lkH / cap) * 100);
  }
  series[24] = endPct;
  if (leak)
    events.push({
      kind: 'leak',
      t: lkAt,
      hour: lkAt,
      tEnd: lkAt + lkH,
      hours: lkH,
      litres: leak,
      expected: r2((consumed / 16) * lkH),
      rate: r2(leak / lkH),
      before: series[lkAt]!,
      after: series[lkAt + lkH]!,
      at: loc || 'Eastern Ring Road',
    });
  if (f.drainFlat) {
    const st = f.drainFlat.sinceT;
    for (let t = 0; t <= 24; t++)
      series[t] = t < st ? Math.round(f.threshold + (st - t) * 2.5) : endPct;
  }
  const lowT = series.findIndex((p) => p < f.threshold);
  if (lowT >= 0)
    events.push({
      kind: 'low',
      t: lowT,
      hour: lowT,
      litres: r2((cap * series[lowT]!) / 100),
      before: series[lowT]!,
      after: series[lowT]!,
      at: loc,
    });
  if (f.drainFlat)
    events.push({
      kind: 'drain',
      t: f.drainFlat.sinceT,
      hour: f.drainFlat.sinceT,
      litres: null,
      before: endPct,
      after: endPct,
      hours: 24 - f.drainFlat.sinceT,
      since: hhmm(f.drainFlat.sinceT),
      at: loc || 'Depot 3, Al Sulay',
    });
  const idleL = r2(consumed * (0.06 + ((h >>> 5) % 10) / 100));
  const levelL = r2((cap * endPct) / 100);
  // P-0216: the day's theft and refuel are what its events really moved (the tank floor / brim can cut the planned
  // litres), as today's `theftGot` / `refuelGot`, so every widget reading yesterday's theft / refuel agrees with its events.
  const evL = (k: FuelEvent['kind']) => r2(events.filter((e) => e.kind === k).reduce((a, e) => a + (e.litres ?? 0), 0));
  const theftGot = evL('theft');
  const refuelGot = evL('refuel');
  // A theft comes first (fuel bug sheet row 21), as today's status.
  const status: FuelStatus = f.offline
    ? 'Sensor offline'
    : theft
      ? 'Theft detected'
      : f.drainFlat
        ? 'Fuel drain'
        : leak
          ? 'Fuel leakage'
          : endPct < f.threshold
            ? 'Low fuel'
            : 'Normal';
  const tone: FuelTone = f.offline
    ? 'grey'
    : endPct < f.threshold || theft || leak
      ? 'red'
      : endPct < 30
        ? 'amber'
        : 'green';
  return {
    ...f,
    date: hd.date,
    series,
    events,
    consumed,
    refuel: refuelGot,
    theft: theftGot,
    leak,
    distToday: hd.distance,
    kmpl: hd.kmpl,
    idleL,
    levelPct: endPct,
    levelL,
    levelText: `${litres2(levelL)} L · ${endPct}%`,
    status,
    tone,
    history: f.history30.slice(1, 7),
    history30: f.history30.slice(1),
  };
}

const cache = new Map<string, VehicleFuel>();
const keyOf = (v: FuelInput, role: number) =>
  [
    v.id,
    v.plate,
    v.heavy,
    v.status,
    v.loc,
    v.fuelType,
    v.capacity,
    v.mileage,
    v.sensorType,
    v.sensorId,
    v.calibration,
    v.minLimit ? `${v.minLimit.value}${v.minLimit.unit}` : '',
    v.maxLimit ? `${v.maxLimit.value}${v.maxLimit.unit}` : '',
    v.drainMinL ?? '',
    role,
    dayStr(0),
  ].join('|');

/** Every vehicle's fuel, with the design's demo cases given out in id order. Pass the company's
 *  whole vehicle list (not a filtered one) so each vehicle always gets the same figures. */
export function fleetFuel(list: FuelInput[]): Map<string, VehicleFuel> {
  const out = new Map<string, VehicleFuel>();
  const ordered = [...list].sort((a, b) => a.id.localeCompare(b.id, undefined, { numeric: true }));
  let next = 0;
  for (const v of ordered) {
    const live = v.status !== 'notrans' && v.status !== 'ytt';
    const role = live && next < ROLES.length ? next++ : -1;
    const key = keyOf(v, role);
    let rec = cache.get(key);
    if (!rec) {
      const sp = role >= 0 ? ROLES[role]! : {};
      const t = today(v, sp);
      rec = { today: t, yesterday: yesterday(v, sp, t) };
      cache.set(key, rec);
    }
    out.set(v.id, rec);
  }
  return out;
}

/* ------------------------------------------ fuel price (per litre, in the company's currency) */
// One average price per region (customers don't record which station they used; since the design of
// 10 Dec 2026 there is one fuel type, "Fuel", so no split by Diesel / Petrol).
// A vehicle's own Cost/Liter (Manage > Vehicle > Fuel, gps.vehicle_details.cost_per_l) overrides
// it. The region price table has no Neon table yet: it is a demo setting kept in this browser.

export interface FuelRate {
  region: string;
  fuel: string;
  rate: number;
  /** Effective From (yyyy-mm-dd); rows saved before it existed start on the 1st of this month. */
  from?: string;
  /** Time of day the price starts on `from` (HH:mm, 18 Dec 2026); older rows have none. */
  time?: string;
  note?: string;
}
/** The one fuel type (design of 10 Dec 2026). */
export const FUEL_TYPE = 'Fuel';
export const FUEL_TYPES = [FUEL_TYPE];
/** The demo regions vehicles are spread over, in the company's country (shared/fuelMarket.ts). */
export const fuelRegions = (): string[] => [...fuelMarket().regions];
/** Regions offered when adding a price (the design's Fuel Pricing form), in the company's country. */
export const priceRegions = (): string[] => [...fuelMarket().priceRegions];
/** Region prices until the company sets its own (per country; the browser key is per country too). */
const defaultRates = (): FuelRate[] => {
  const m = fuelMarket();
  return m.regions.map((region, i) => ({ region, fuel: FUEL_TYPE, rate: m.defaultRates[i]! }));
};
/** First day of this month, the Effective From of rows saved without one. */
export const firstOfMonth = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`;
};
export const FUEL_RATES_EVENT = 'iotify-fuel-rates';

export function loadRates(): FuelRate[] {
  try {
    const r = JSON.parse(localStorage.getItem(fuelMarket().rateKey) || 'null');
    if (Array.isArray(r)) return r as FuelRate[];
  } catch {
    /* fall back to the defaults */
  }
  return defaultRates();
}
export function saveRates(rows: FuelRate[]) {
  try {
    localStorage.setItem(fuelMarket().rateKey, JSON.stringify(rows));
  } catch {
    /* storage full or blocked: keep the change for this page only */
  }
  window.dispatchEvent(new Event(FUEL_RATES_EVENT));
}
/** The price table, re-read whenever it is saved (from any screen). */
export function useFuelRates(): FuelRate[] {
  const [rates, setRates] = useState(loadRates);
  useEffect(() => {
    const on = () => setRates(loadRates());
    window.addEventListener(FUEL_RATES_EVENT, on);
    window.addEventListener('storage', on);
    return () => {
      window.removeEventListener(FUEL_RATES_EVENT, on);
      window.removeEventListener('storage', on);
    };
  }, []);
  return rates;
}

/** When a price row starts (local time): its date and time; no date = 1st of this month, no time = 00:00. */
export const rateStart = (r: Pick<FuelRate, 'from' | 'time'>) =>
  new Date(`${r.from || firstOfMonth()}T${r.time || '00:00'}:00`).getTime() || 0;

/**
 * Default fuel price (18 Dec 2026, the developer's screenshot): used before a city's first fuel price
 * starts, or when a city has no price. Kept in this browser beside the price table (same demo setting,
 * no Neon table yet), per country.
 */
export interface DefaultFuelPrice {
  rate: number;
  note?: string;
}
const defaultKey = () => `${fuelMarket().rateKey}-default`;
export function loadDefaultPrice(): DefaultFuelPrice | null {
  try {
    const v = JSON.parse(localStorage.getItem(defaultKey()) || 'null') as DefaultFuelPrice | null;
    if (v && Number(v.rate) > 0) return { rate: Number(v.rate), note: v.note || '' };
  } catch {
    /* none */
  }
  return null;
}
export function saveDefaultPrice(v: DefaultFuelPrice | null) {
  try {
    if (v) localStorage.setItem(defaultKey(), JSON.stringify(v));
    else localStorage.removeItem(defaultKey());
  } catch {
    /* storage full or blocked */
  }
  window.dispatchEvent(new Event(FUEL_RATES_EVENT));
}
/** The default price, re-read whenever prices are saved. */
export function useDefaultFuelPrice(): DefaultFuelPrice | null {
  const [v, setV] = useState(loadDefaultPrice);
  useEffect(() => {
    const on = () => setV(loadDefaultPrice());
    window.addEventListener(FUEL_RATES_EVENT, on);
    window.addEventListener('storage', on);
    return () => {
      window.removeEventListener(FUEL_RATES_EVENT, on);
      window.removeEventListener('storage', on);
    };
  }, []);
  return v;
}

/** The vehicle's region (demo: most vehicles in the country's first region (Riyadh / Delhi), some in the
 *  second (Dammam / Mumbai), one in seven in the third (Jeddah / Chennai)). */
export const regionOf = (v: Pick<FuelInput, 'id' | 'plate'>) => {
  const x = hsh(v.id + v.plate) % 14;
  const [a, b, c] = fuelMarket().regions;
  return x < 9 ? a : x < 13 ? b : c;
};

export interface FuelCost {
  rate: number;
  region: string;
  fuel: string;
  source: 'vehicle' | 'region' | 'default' | 'none';
  basis: string;
  row?: number;
}
/** A vehicle's fuel price per litre: its own price, else its region's price. `when` (ms): the price in
 *  force at that moment (Reports: each row's own day, 29 Dec 2026); default now. */
export function fuelCost(
  v: Pick<FuelInput, 'id' | 'plate' | 'ownRate'>,
  fuelType: string,
  rates: FuelRate[],
  tableOnly = false,
  when = Date.now(),
): FuelCost {
  const region = regionOf(v);
  const fuel = fuelType || FUEL_TYPE;
  if (!tableOnly && v.ownRate && v.ownRate > 0)
    return {
      rate: v.ownRate,
      region,
      fuel,
      source: 'vehicle',
      basis: tr(NS, 'fuel.basisOwn'),
    };
  // 18 Dec 2026 (the developer's Fuel Pricing screenshots): a city can have several prices; each
  // is used from its date and time until the next one starts, so the latest started one applies.
  const now = Math.min(when, Date.now());
  let row = -1;
  let best = -Infinity;
  rates.forEach((r, i) => {
    if (r.region !== region) return;
    const at = rateStart(r);
    if (at <= now && at >= best) {
      best = at;
      row = i;
    }
  });
  // Before the city's first price starts (or with no price for it): the default price, if set.
  const def = tableOnly ? null : loadDefaultPrice();
  if (row < 0 && def && def.rate > 0)
    return {
      rate: def.rate,
      region,
      fuel,
      source: 'default',
      basis: tr(NS, 'fuel.basisDefault'),
    };
  if (row >= 0)
    return {
      rate: Number(rates[row]!.rate),
      row,
      region,
      fuel,
      source: 'region',
      basis: tr(NS, 'fuel.basisRegion', { region: regionLabel(region) }),
    };
  return { rate: 0, region, fuel, source: 'none', basis: tr(NS, 'fuel.basisNone', { region: regionLabel(region) }) };
}

/** The company's currency as shown in labels ("SAR" / "ر.س", "₹"): "Price per Litre ({{cur}})". */
export const currencyText = () => tr(NS, `fuel.cur.${fuelMarket().currency}`);
/** An amount with 2 decimals in the company's currency: "SAR 1.66", "₹87.62" (the name is from the
 *  Saudi-only design; it now means "in the company's currency", shared/fuelMarket.ts). */
export const SAR = (n: number) =>
  tr(NS, `fuel.money.${fuelMarket().currency}`, { n: amount2(n) });
/** A whole amount in the company's currency: "SAR 1,234", "₹1,23,456". */
export const SAR0 = (n: number) =>
  tr(NS, `fuel.money.${fuelMarket().currency}`, {
    n: Math.round(n || 0).toLocaleString(fuelMarket().numberLocale),
  });
/** 2 decimals with the country's grouping, no currency: "1.66", "1,02,345.50". */
const amount2 = (n: number) =>
  (Math.round((n || 0) * 100) / 100).toLocaleString(fuelMarket().numberLocale, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
/** "SAR 1.66 – 2.24 / L" for the price chips. */
export function rateRange(rates: FuelRate[]) {
  const r = rates.map((x) => Number(x.rate)).filter((x) => x > 0);
  if (!r.length) return tr(NS, 'fuel.notSet');
  const lo = Math.min(...r);
  const hi = Math.max(...r);
  return tr(NS, 'fuel.perL', { v: lo === hi ? SAR(lo) : `${SAR(lo)} – ${amount2(hi)}` });
}
/** "· 3 regions" beside the price range. */
export const rateNote = (rates: FuelRate[]) =>
  tr(NS, 'fuel.regions', { n: new Set(rates.map((r) => r.region)).size });

/** A region name as shown (the stored name stays English). */
export const regionLabel = (region: string) =>
  tr(NS, `fuel.region.${region.replace(/\s+/g, '')}`, { defaultValue: region });
/** A fuel type as shown ('Fuel', 'Diesel', 'Petrol'; others unchanged). */
export const fuelTypeLabel = (type: string) => tr(NS, `fuel.type.${type}`, { defaultValue: type });
const FUEL_STATUS_KEY: Record<FuelStatus, string> = {
  'No data': 'noData',
  'Sensor offline': 'sensorOffline',
  'Fuel drain': 'fuelDrain',
  'Fuel leakage': 'fuelLeakage',
  'Low fuel': 'lowFuel',
  'Theft detected': 'theftDetected',
  Normal: 'normal',
};
/** A fuel status as shown (the compared value stays English). */
export const fuelStatusLabel = (s: string) =>
  s in FUEL_STATUS_KEY ? tr(NS, `fuel.status.${FUEL_STATUS_KEY[s as FuelStatus]}`) : s;
