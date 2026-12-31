// IT-0088. Demo fuel figures for the Fuel Reports (root CLAUDE.md §8: the page labels them
// "Demo data"). Ported from the approved "EIT Fuel monitoring — Full Prototype" design's shared
// fuel data (`EIT_FUEL` / `EIT_FUEL_DAY`): one deterministic record per vehicle and completed
// day, run on the company's real vehicles from Neon, so a report shows the same figures every
// time. Theft = a sudden drop in the tank level while the vehicle is stopped; drain = the level
// staying at or below the vehicle's Minimum fuel level after it fell there.
//
// Fuel bug sheet (25 Dec 2026, dev/irfan): the day is worked out in litres and balances exactly,
// Begin level + Refuelled − Fuel used − Theft = End level (row 12, no clamps); thefts go through the
// shared Fuel Theft rule (shared/fuelTheft.ts), so each drop is counted once whatever the sensor's small
// up-and-down changes (row 12); the low / max levels are the vehicle's Fuel Min / Max Threshold rules and
// the drain level its Fuel Drain Minimum fuel level (rows 6, 9); a drain's level is the level when the
// drain was detected (row 7); the Event Log also has Fuel Min / Max Threshold and Fuel Sensor
// Disconnected events, with the alerts' names (row 9). Leakage is no longer generated (it is not an
// event and has no column since 10 / 14 Dec 2026).
import type { ReportVehicle } from './demo';
import { FUEL_TYPE, fuelCost, litres2, loadRates } from '../shared/fuel';
import { detectFuelThefts, theftThresholdOf } from '../shared/fuelTheft';
import type { FuelReading } from '../shared/fuelFill';
import { DRAIN_MIN_L, minKmplOf } from '../dash/fuel/model';
import { alertSeverity, partnerSetSeverity } from '../manage/alerts/severity';

const DAY = 864e5;
const r1 = (n: number) => Math.round(n * 10) / 10;
/** Litres (and money) to 0.01 (28 Dec 2026: fuel litres always have 2 real decimals); km stay r1. */
const r2 = (n: number) => Math.round(n * 100) / 100;
/** String hash (FNV-1a, as the other report demo data, `seeded` in demo.ts) with a final mix, so
 *  vehicle ids that differ in one digit get unrelated figures. */
const hsh = (s: string) => {
  let x = 2166136261;
  for (let i = 0; i < s.length; i++) x = Math.imul(x ^ s.charCodeAt(i), 16777619);
  x = Math.imul(x ^ (x >>> 16), 0x85ebca6b);
  x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35);
  return (x ^ (x >>> 16)) >>> 0;
};
const STATIONS = [
  'Aldrees Station, Olaya',
  'SASCO, King Fahd Rd',
  'Petromin, Exit 9',
  'Naft Station, Al Malaz',
  'Aldrees Station, Makkah Rd',
];
const PLACES = [
  'Depot 3, Al Sulay',
  'Eastern Ring Road',
  'Olaya Street, Riyadh',
  'King Fahd Road, Riyadh',
  'Industrial City 2, Riyadh',
  'Al Kharj Road, Riyadh',
];

/** 'low' = Fuel Min Threshold, 'max' = Fuel Max Threshold, 'sensor' = Fuel Sensor Disconnected. */
export type FuelEventKind = 'refuel' | 'theft' | 'leak' | 'low' | 'max' | 'sensor' | 'drain';
export interface FuelEvent {
  kind: FuelEventKind;
  /** Hour of the day (0-24, minutes as a fraction). */
  t: number;
  tEnd?: number;
  /** Refuel / theft: the litres added or lost; every other event: the litres in the tank at the event. */
  litres: number | null;
  /** Tank level (%) before and after, whole numbers. */
  before: number;
  after: number;
  /** Tank level (L) before and after, one decimal. */
  beforeL: number;
  afterL: number;
  at: string;
  expected?: number;
  rate?: number;
  hours?: number;
}

export interface FuelDay {
  hasSensor: boolean;
  fuelType: 'Diesel' | 'Petrol';
  noData: boolean;
  offline: boolean;
  capacity: number;
  /** Fuel Min Threshold (%) of the vehicle's tank: its Alert Configuration rule, else 15 %. */
  threshold: number;
  /** Fuel Max Threshold (%): its Alert Configuration rule, else 95 %. */
  maxPct: number;
  /** Fuel Drain's Minimum fuel level (L): the vehicle's, else DRAIN_MIN_L. */
  drainMinL: number;
  mileageTarget: number;
  sensorType: string;
  calibration: string;
  /** km, one decimal. */
  distance: number;
  consumed: number;
  kmpl: number | null;
  /** P-0217: the vehicle's Consumption threshold (%) (empty = 18 %). */
  consPct: number | null;
  idleL: number;
  refuel: number;
  theft: number;
  leak: number;
  /** Tank level (%) at each hour 0..24. */
  series: number[];
  /** Tank level (L) at the start (00:00) and end (24:00) of the day, one decimal: begin + refuel −
   *  consumed − theft = end. */
  beginL: number;
  endL: number;
  events: FuelEvent[];
  levelPct: number;
  levelL: number;
  status: string;
  /** The vehicle's status at the theft (theft report's "Vehicle Status"): the wording of the Fuel Theft
   *  alert ("lost while the vehicle was stopped"), so always "Stopped" (fuel bug sheet row 5). */
  vehicleStatus: 'Stopped' | 'Idle' | 'Towed';
  /** The day's demo place (the design's `at`), '' without readings. */
  place: string;
}

const HEAVY = /heavy|truck|trailer|bus|tanker|tipper|lorry/i;

/** The vehicle's fixed fuel set-up (design `EIT_FUEL`). */
function setup(v: ReportVehicle) {
  const h = hsh(`${v.id}:${v.name}`);
  const heavy = v.vehicleType ? HEAVY.test(v.vehicleType) : h % 2 === 0;
  return {
    h,
    heavy,
    hasSensor: h % 9 !== 4,
    offline: h % 13 === 7,
    noData: h % 17 === 3,
    // the vehicle's own tank, as the Dashboard and Grid View (the thresholds in L are set against it)
    capacity: v.tankL && v.tankL > 0 ? v.tankL : heavy ? 300 : 80,
    mileageTarget: heavy ? 4.5 : 12,
    sensorType: heavy ? 'Capacitive (LLS)' : 'Ultrasonic',
    calibration: h % 5 === 0 ? 'Not calibrated' : 'Calibrated',
    /** Like the design's hand-picked vehicles, so every fuel state shows: 0 theft-prone, 2 drain. */
    kind: (h >>> 8) % 5,
  };
}

/** A Fuel Min / Max Threshold rule as a % of the tank ("L" rules converted), or null without a rule. */
const limitPct = (lim: ReportVehicle['fuelMin'], cap: number): number | null => {
  if (!lim || !Number.isFinite(lim.value) || lim.value < 0) return null;
  return /^l/i.test(lim.unit.trim()) ? (lim.value / cap) * 100 : lim.value;
};

/** The severity of a fuel alert type as the Alerts page shows it: the Partner Portal's severity for the
 *  type, else the alert's own rule (alerts/fuel.ts `fuelSeverity`: every Fuel Theft is High, a Fuel Drain
 *  flat 12 h or more is High). Fuel bug sheet row 5: the theft report never works out its own. */
export function fuelAlertSeverity(code: 'FUEL_THEFT' | 'FUEL_DRAIN', hours = 0): 'High' | 'Medium' | 'Low' | 'Critical' {
  if (partnerSetSeverity(code)) {
    const s = String(alertSeverity(code) ?? '').toLowerCase();
    if (s === 'critical') return 'Critical';
    if (s === 'high') return 'High';
    if (s === 'low') return 'Low';
    return 'Medium';
  }
  if (code === 'FUEL_THEFT') return 'High';
  return hours >= 12 ? 'High' : 'Medium';
}

/**
 * Minute readings of a night-time theft while the vehicle is stopped, with the sensor's small up-and-down
 * changes (under the 0.5 L tolerance), run through the shared Fuel Theft rule: the litres it finds are the
 * day's theft, counted once (fuel bug sheet row 12). Returns null when the rule raises nothing (a drop under
 * the vehicle's Fuel decrease threshold).
 */
function theftByRule(levelL: number, litres: number, startMin: number, thresholdL: number) {
  const m0 = startMin - 4;
  const rows: [number, number][] = [
    [0, levelL], // first reading of the stop: ignored by the rule
    [1, levelL], // baseline
    [2, levelL + 0.2],
    [3, levelL - 0.3],
    [4, levelL - litres * 0.4], // the drop starts
    [5, levelL - litres * 0.4 + 0.3],
    [6, levelL - litres * 0.75],
    [7, levelL - litres],
    [8, levelL - litres + 0.2],
    [9, levelL - litres - 0.2],
    [10, levelL - litres],
    [11, levelL - litres + 0.1],
    [12, levelL - litres],
    [13, levelL - litres],
  ];
  const readings: FuelReading[] = rows.map(([m, l]) => ({
    t: (m0 + m) * 60_000,
    litres: Math.max(0, r2(l)),
    status: 'stopped',
  }));
  const found = detectFuelThefts(readings, thresholdL);
  if (!found.length) return null;
  const total = r2(found.reduce((s, f) => s + f.litres, 0));
  return { litres: total, startH: found[0]!.start / 3_600_000 };
}

/** One completed day of a vehicle (design `EIT_FUEL_DAY`, for the day starting at `day`). */
export function fuelDay(v: ReportVehicle, day: number): FuelDay {
  const s = setup(v);
  const fuelType = s.heavy ? 'Diesel' : 'Petrol';
  const cap = s.capacity;
  const threshold = limitPct(v.fuelMin, cap) ?? 15;
  const maxPct = limitPct(v.fuelMax, cap) ?? 95;
  const drainMinL = v.drainMinL != null && v.drainMinL >= 0 ? v.drainMinL : DRAIN_MIN_L;
  const base = {
    hasSensor: s.hasSensor,
    fuelType,
    noData: s.noData,
    offline: s.offline,
    capacity: cap,
    threshold,
    maxPct,
    drainMinL,
    mileageTarget: s.mileageTarget,
    consPct: v.consPct ?? null,
    sensorType: s.sensorType,
    calibration: s.calibration,
  } as const;
  const empty: FuelDay = {
    ...base,
    distance: 0,
    consumed: 0,
    kmpl: null,
    idleL: 0,
    refuel: 0,
    theft: 0,
    leak: 0,
    series: [],
    beginL: 0,
    endL: 0,
    events: [],
    levelPct: 0,
    levelL: 0,
    status: s.noData ? 'No data' : 'Normal',
    vehicleStatus: 'Stopped',
    place: '',
  };
  if (!s.hasSensor || s.noData) return empty;

  const key = `${v.id}:${new Date(day).toISOString().slice(0, 10)}`;
  const hd = hsh(key);
  const h = hsh(`${key}y`);
  const at = PLACES[hd % PLACES.length]!;
  const pct = (litres: number) => Math.round((litres / cap) * 100);
  // Drain day: the vehicle drives in the morning until the tank is at or below its Minimum fuel level,
  // then stands with the level flat for the rest of the day.
  const drainSince = s.kind === 2 && hd % 3 !== 0 ? 8 + (hd % 12) : null;
  const flat = drainSince != null;
  const kmpl = r1(s.mileageTarget * (0.8 + (hd % 28) / 100));
  // one decimal, as every fuel screen shows it (row 4)
  let distance = flat ? r1(15 + (hd % 40) + (h % 10) / 10) : r1(60 + (hd % 260) + (h % 10) / 10);
  let consumed = r2(distance / kmpl);
  const theftWant =
    !flat && (s.kind === 0 ? hd % 3 !== 1 : hd % 4 === 1) ? (s.heavy ? 20 + (hd % 30) : 8 + (hd % 15)) : 0;
  const refuelWant = !flat && hd % 3 === 0 ? Math.round(cap * 0.5) : 0;
  const driveFrom = 6;
  const driveTo = flat ? drainSince : 22;
  const hoursDriving = driveTo - driveFrom;
  // litres used before the start of hour t (spread evenly over the driving hours)
  const usedBy = (t: number, total: number) =>
    (total * Math.min(Math.max(t - driveFrom, 0), hoursDriving)) / hoursDriving;

  let theft = theftWant;
  let refuel = refuelWant;
  let refAt = refuel ? 7 + (h % 9) : -1;
  let thAt = theft ? 1 + (h % 4) : -1;
  let beginL: number;
  if (flat) {
    // the level reaches a point at or below the Minimum fuel level and stays there
    let drainL = r2(drainMinL * ((hd % 4) / 4));
    if (drainL + consumed > cap) drainL = Math.max(0, r2(cap - consumed));
    beginL = r2(drainL + consumed);
  } else {
    // a tank too small for the day's figures (a real tank size) scales them down, never below 0 L
    const need = theft + consumed;
    if (need > cap * 0.95) {
      const k = (cap * 0.95) / need;
      theft = Math.floor(theft * k);
      consumed = r2(consumed * k);
      distance = r1(consumed * kmpl);
    }
    const endTarget = (cap * (10 + (hd % 88))) / 100;
    const lo = Math.max(theft + (refuel ? usedBy(refAt, consumed) : consumed), theft + consumed - refuel, 0);
    beginL = r2(Math.min(cap, Math.max(lo, endTarget + consumed + theft - refuel)));
    if (beginL < lo) beginL = r2(Math.ceil(lo * 100) / 100);
    if (refuel) {
      // the refuel fills at most to the brim
      const before = beginL - theft - usedBy(refAt, consumed);
      refuel = Math.max(0, Math.min(refuel, Math.floor(cap - before)));
      if (!refuel) refAt = -1;
    }
  }
  // Theft through the shared rule (the drop with the sensor's small up-and-down changes counted once).
  let theftStart = -1;
  if (theft) {
    const got = theftByRule(beginL, theft, thAt * 60, theftThresholdOf(v.theftThresholdL));
    if (got) {
      theft = got.litres;
      theftStart = got.startH;
    } else {
      theft = 0;
      thAt = -1;
    }
  }
  const endL = r2(beginL + refuel - consumed - theft);
  /** Tank level (L) at the start of hour t, after that hour's refuel / theft. */
  const levelAt = (t: number) =>
    beginL - usedBy(t, consumed) - (thAt >= 0 && t >= thAt ? theft : 0) + (refAt >= 0 && t >= refAt ? refuel : 0);

  const series: number[] = [];
  for (let t = 0; t <= 24; t++) series.push(pct(t === 24 ? endL : levelAt(t)));
  const events: FuelEvent[] = [];
  if (theft) {
    const b = r2(levelAt(thAt) + theft);
    events.push({
      kind: 'theft',
      t: theftStart,
      litres: theft,
      before: pct(b),
      after: pct(b - theft),
      beforeL: b,
      afterL: r2(b - theft),
      at,
    });
  }
  if (refuel) {
    const b = r2(levelAt(refAt) - refuel);
    events.push({
      kind: 'refuel',
      t: refAt,
      litres: refuel,
      before: pct(b),
      after: pct(b + refuel),
      beforeL: b,
      afterL: r2(b + refuel),
      at: STATIONS[h % STATIONS.length]!,
    });
  }
  if (flat) {
    const lv = endL;
    events.push({
      kind: 'drain',
      t: drainSince,
      litres: lv,
      before: pct(lv),
      after: pct(lv),
      beforeL: lv,
      afterL: lv,
      hours: 24 - drainSince,
      at,
    });
  }
  // Fuel Min / Max Threshold: each crossing of the vehicle's threshold (one event until the level has
  // gone back over / under it and crossed again).
  const lvl = (t: number) => (t === 24 ? endL : levelAt(t));
  for (let t = 1; t <= 24; t++) {
    const was = (lvl(t - 1) / cap) * 100;
    const now = (lvl(t) / cap) * 100;
    const l = r2(lvl(t));
    if (now <= threshold && was > threshold)
      events.push({ kind: 'low', t, litres: l, before: pct(l), after: pct(l), beforeL: l, afterL: l, at });
    if (now >= maxPct && was < maxPct)
      events.push({
        kind: 'max',
        t,
        litres: l,
        before: pct(l),
        after: pct(l),
        beforeL: l,
        afterL: l,
        at: t === refAt ? STATIONS[h % STATIONS.length]! : at,
      });
  }
  // Fuel Sensor Disconnected: a vehicle whose sensor is offline loses it once a day.
  if (s.offline) {
    const t = 9 + (hd % 8);
    const l = r2(lvl(t));
    events.push({ kind: 'sensor', t, litres: l, before: pct(l), after: pct(l), beforeL: l, afterL: l, at });
  }
  events.sort((a, b) => a.t - b.t);
  const idleL = r2(consumed * (0.06 + ((h >>> 5) % 10) / 100));
  const endPct = pct(endL);
  // theft before low fuel (fuel bug sheet row 21, as Grid View)
  const status = s.offline
    ? 'Sensor offline'
    : flat
      ? 'Fuel drain'
      : theft
        ? 'Theft detected'
        : (endL / cap) * 100 <= threshold
          ? 'Low fuel'
          : 'Normal';
  return {
    ...base,
    distance,
    consumed,
    kmpl,
    idleL,
    refuel,
    theft,
    leak: 0,
    series,
    beginL,
    endL,
    events,
    levelPct: endPct,
    levelL: endL,
    status,
    vehicleStatus: 'Stopped',
    place: at,
  };
}

/* eslint-disable @typescript-eslint/no-explicit-any */
type Row = Record<string, any>;
const iso = (ms: number) => new Date(ms).toISOString();
const dayOf = (ms: number) => {
  const d = new Date(ms);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

export const FUEL_CODES = new Set([
  'VEHICLE_FUEL',
  'FUEL_CONSUMPTION',
  'FUEL_REFUEL',
  'FUEL_IDLE',
  'FUEL_THEFT',
  'FUEL_LEAKAGE',
  'FUEL_DRAIN',
  // 15 Dec 2026 (dev/irfan, the developer's request): six more fuel reports.
  'FUEL_COST',
  'FUEL_HIGH_CONSUMPTION',
  'FUEL_EVENTS',
]);

/** The vehicle's fuel price per litre, as everywhere in the app: its own Cost/Liter, else its region's
 *  price (Manage › Fuel Pricing); null when neither is set. */
const priceOf = (v: ReportVehicle, rates = loadRates(), when?: number): number | null => {
  const c = fuelCost({ id: v.id, plate: v.name, ownRate: v.ownRate }, FUEL_TYPE, rates, false, when);
  return c.rate > 0 ? c.rate : null;
};
const money = (litres: number, price: number | null) => (price == null ? null : r2(litres * price));
const operatorOf = (v: ReportVehicle) => v.operator?.name || 'Not assigned';
/** The company's own price per litre (Manage › Fuel Pricing: the city's price, else the default price),
 *  without the vehicle's own price: the Fuel Cost Report's "Company fuel price" (Fuel Reports Format 1,
 *  28 Dec 2026: "Company price show"). */
const companyPriceOf = (v: ReportVehicle, rates = loadRates(), when?: number): number | null => {
  const c = fuelCost({ id: v.id, plate: v.name, ownRate: null }, FUEL_TYPE, rates, false, when);
  return c.rate > 0 ? c.rate : null;
};
/** P-0217 (the developer's rule; replaces P-0212's fixed 82 %): a day counts as high consumption only when the vehicle's
 *  mileage fell below its Mileage target less its Consumption threshold (%) (Manage › Fuel data configuration; empty =
 *  18 %), the rule of its Fuel High Consumption alerts, the Dashboard and Grid View (`minKmplOf`). */
const isHighDay = (f: FuelDay) =>
  !f.noData && !!f.distance && !!f.mileageTarget && !!f.kmpl && f.kmpl < minKmplOf(f.mileageTarget, f.consPct);
/** Litres burnt over the vehicle's Mileage target for the distance driven, only on a high consumption day (else 0):
 *  the High Fuel Consumption Report's excess, also its "High consumption" column on every fuel report. */
const highConsOf = (f: FuelDay) => (isHighDay(f) ? Math.max(0, r2(f.consumed - f.distance / f.mileageTarget)) : 0);
/** The Event Log's event names: the alerts' own names (Alerts page, Alert Configuration; fuel bug sheet
 *  rows 9 and 13). Every fuel event type the Alerts page lists from these events. */
export const EVENT_WORDS: Record<string, string> = {
  refuel: 'Fuel Filling',
  theft: 'Fuel Theft',
  drain: 'Fuel Drain',
  low: 'Fuel Min Threshold',
  max: 'Fuel Max Threshold',
  sensor: 'Fuel Sensor Disconnected',
};

/** Rows of a fuel report for [from, to): completed days only, vehicles with a fuel sensor. */
export function runFuelReport(
  code: string,
  vehicles: ReportVehicle[],
  from: number,
  to: number,
  params: Record<string, string> = {},
): Row[] {
  const rows: Row[] = [];
  const end = Math.min(to, Date.now());
  const rates = loadRates();
  for (const v of vehicles) {
    if (!setup(v).hasSensor) continue;
    // Fuel Reports Format 1 (28 Dec 2026): every vehicle report shows the operator's name and contact no.
    const who = { operator: operatorOf(v), operatorContact: v.operator?.contact || null };
    for (let day = from; day + DAY <= end + 1; day += DAY) {
      const f = fuelDay(v, day);
      // the price in force on that day (its last moment; Manage › Fuel Pricing prices by date and time,
      // 29 Dec 2026, the developer's request): the day's costs and the "Yesterday fuel cost" column
      const price = priceOf(v, rates, day + DAY - 1);
      const companyPrice = companyPriceOf(v, rates, day + DAY - 1);
      const base = {
        assetId: v.id,
        asset: v.name,
        group: v.group ?? undefined,
        day: dayOf(day),
        ...who,
        capacity: f.capacity,
      };
      const hc = highConsOf(f);
      // P-0213: Standard consumed = Fuel consumed − theft − idle − high consumption (= Actual consumed)
      const std = stdOf(f, hc);
      const hour = (t: number) => iso(day + t * 36e5);
      switch (code) {
        case 'VEHICLE_FUEL': {
          const ts = f.noData
            ? 'No data'
            : (f.endL / f.capacity) * 100 <= f.threshold
              ? 'Below Min'
              : (f.endL / f.capacity) * 100 >= f.maxPct
                ? 'Above Max'
                : 'Within limits';
          rows.push({
            ...base,
            noData: f.noData,
            // litres and % (the cell's text is put together in the shown language, definitions.tsx)
            levelL: f.noData ? null : f.levelL,
            levelPct: f.noData ? null : f.levelPct,
            beginL: f.noData ? null : f.beginL,
            beginPct: f.noData ? null : f.series[0],
            endL: f.noData ? null : f.endL,
            endPct: f.noData ? null : f.levelPct,
            minPct: Math.round(f.threshold),
            maxPct: Math.round(f.maxPct),
            // the Min / Max thresholds in litres of the vehicle's tank (Fuel Reports Format 1: "Litres only")
            minL: r2((f.capacity * f.threshold) / 100),
            maxL: r2((f.capacity * f.maxPct) / 100),
            thresholdStatus: ts,
            distance: f.noData ? null : f.distance,
            consumed: usedOf(f),
            consumedCost: money(usedOf(f), price),
            stdCons: f.noData ? null : std,
            stdConsCost: f.noData ? null : money(std, price),
            kmpl: f.noData || !f.kmpl ? null : f.kmpl,
            mileageTarget: f.mileageTarget,
            refuel: f.refuel,
            refuelCost: money(f.refuel, price),
            theft: f.theft,
            theftCost: money(f.theft, price),
            // a Fuel Drain has no lost litres (the level only stays flat): the litres left in the tank
            // when it was detected, null on days without a drain (the developer's choice, 28 Dec 2026)
            drainL: f.events.find((e) => e.kind === 'drain')?.afterL ?? null,
            highCons: hc,
            highConsCost: money(hc, price),
            idleL: f.idleL,
            idleCost: money(f.idleL, price),
            leak: f.leak,
            sensorType: f.sensorType,
            calibration: f.calibration,
            status: f.status,
          });
          break;
        }
        case 'FUEL_CONSUMPTION':
          if (f.noData) break;
          rows.push({
            ...base,
            fuelType: f.fuelType,
            price,
            distance: f.distance,
            consumed: usedOf(f),
            consumedCost: money(usedOf(f), price),
            stdCons: std,
            stdConsCost: money(std, price),
            kmpl: f.kmpl,
            mileageTarget: f.mileageTarget,
            vsTarget: (f.kmpl ?? 0) >= f.mileageTarget ? 'On target' : 'Below target',
            theft: f.theft,
            theftCost: money(f.theft, price),
            highCons: hc,
            highConsCost: money(hc, price),
            idleL: f.idleL,
            idleCost: money(f.idleL, price),
          });
          break;
        case 'FUEL_REFUEL':
          for (const e of f.events.filter((x) => x.kind === 'refuel'))
            rows.push({
              ...base,
              at: hour(e.t),
              location: e.at,
              litres: e.litres,
              cost: money(e.litres ?? 0, price),
              before: e.before,
              after: e.after,
              // in litres (Fuel Reports Format 1): the day's begin and end, the tank before and after
              beginL: f.beginL,
              endL: f.endL,
              beforeL: e.beforeL,
              afterL: e.afterL,
              status: 'Normal',
            });
          break;
        case 'FUEL_IDLE': {
          if (f.noData) break;
          const pc = Math.round((f.idleL / (usedOf(f) || 1)) * 100);
          rows.push({
            ...base,
            idleL: f.idleL,
            idleCost: money(f.idleL, price),
            beginL: f.beginL,
            endL: f.endL,
            consumed: usedOf(f),
            share: pc,
            status: pc > 12 ? 'Excessive' : 'Normal',
          });
          break;
        }
        case 'FUEL_THEFT':
          for (const e of f.events.filter((x) => x.kind === 'theft'))
            rows.push({
              ...base,
              at: hour(e.t),
              location: e.at,
              litres: e.litres,
              cost: money(e.litres ?? 0, price),
              before: e.before,
              after: e.after,
              beginL: f.beginL,
              endL: f.endL,
              beforeL: e.beforeL,
              afterL: e.afterL,
              vehicleStatus: f.vehicleStatus,
              severity: fuelAlertSeverity('FUEL_THEFT'),
            });
          break;
        case 'FUEL_LEAKAGE':
          for (const e of f.events.filter((x) => x.kind === 'leak'))
            rows.push({
              ...base,
              start: hour(e.t),
              end: hour(e.tEnd ?? e.t),
              location: e.at,
              litres: e.litres,
              expected: e.expected,
              rate: e.rate,
              before: e.before,
              after: e.after,
              severity: (e.litres ?? 0) >= 10 ? 'High' : 'Medium',
            });
          break;
        case 'FUEL_DRAIN':
          for (const e of f.events.filter((x) => x.kind === 'drain'))
            rows.push({
              ...base,
              since: hour(e.t),
              // the level stays flat until the end of the completed day (Drained until)
              until: hour(e.tEnd ?? 24 - 1 / 60),
              // the level when the drain was detected (the level stays flat from Flat Since on), as the alert
              level: e.after,
              litres: e.afterL,
              // the vehicle's Fuel Drain Minimum fuel level, in litres and as % of its tank
              thresholdL: f.drainMinL,
              thresholdPct: Math.round((f.drainMinL / f.capacity) * 100),
              hours: e.hours,
              location: e.at,
              severity: fuelAlertSeverity('FUEL_DRAIN', e.hours ?? 0),
            });
          break;
        case 'FUEL_COST': {
          if (f.noData) break;
          // Idle fuel is part of the fuel used; theft is lost on top of it. (Drain has no litres:
          // the tank level only stays flat, so it has no cost.) Total loss cost = theft cost only
          // (22 Dec 2026, prompt P-0044); no Total cost column.
          const idleCost = money(f.idleL, price);
          const theftCost = money(f.theft, price);
          // Fuel Reports Format 1 (28 Dec 2026): Total spent = fuel consumed + theft (idle and high
          // consumption are already part of the fuel consumed, so they are not added again; the
          // developer's choice)
          // P-0198: Fuel consumed already holds the theft; P-0199: no Total spent columns (they repeated it)
          rows.push({
            ...base,
            distance: f.distance,
            consumed: usedOf(f),
            price,
            companyPrice,
            refuelCost: money(f.refuel, price),
            fuelCost: money(usedOf(f), price),
            stdCons: std,
            stdConsCost: money(std, price),
            idleL: f.idleL,
            idleCost,
            theft: f.theft,
            theftCost,
            highCons: hc,
            highConsCost: money(hc, price),
            lossCost: theftCost,
          });
          break;
        }
        case 'FUEL_HIGH_CONSUMPTION': {
          if (!isHighDay(f)) break; // P-0212: below 82 % of the Mileage target only
          const expected = r2(f.distance / f.mileageTarget);
          const excess = r2(f.consumed - expected);
          if (excess <= 0) break;
          const pct = Math.round((excess / expected) * 100);
          if (params.minExcess && pct < Number(params.minExcess)) break;
          rows.push({
            ...base,
            price,
            distance: f.distance,
            kmpl: f.kmpl,
            consumed: usedOf(f), // P-0198; the excess stays the engine's fuel over the expected
            expected,
            excess,
            excessPct: pct,
            excessCost: money(excess, price),
            idleL: f.idleL,
            operator: operatorOf(v),
          });
          break;
        }
        case 'FUEL_EVENTS':
          // Leakage is not an alert or event in the app any more (10 Dec 2026), so it is left out.
          for (const e of f.events) {
            const word = EVENT_WORDS[e.kind];
            if (!word || (params.fuelEvent && word !== params.fuelEvent)) continue;
            rows.push({
              ...base,
              at: hour(e.t),
              event: word,
              // refuel / theft: litres added or lost; drain, min, max, sensor: litres in the tank (row 8)
              litres: e.litres,
              beforeL: e.beforeL,
              afterL: e.afterL,
              before: e.before,
              after: e.after,
              location: e.at,
              operator: operatorOf(v),
            });
          }
          break;
      }
    }
  }
  return rows;
}

/** P-0198 (the developer's rule for every fuel module): Fuel consumed shown = driving + idle + high consumption +
 *  theft (the day's `consumed` is the engine's fuel: driving, idle and high consumption). Mileage (`f.kmpl`), high
 *  consumption and the idle share stay worked out from the engine's fuel (P-0199). */
const usedOf = (f: { consumed: number; theft: number }) => r2(f.consumed + f.theft);
/** P-0213 (the developer's rule; replaces P-0211's consumed − theft − idle): Standard consumed = Fuel consumed − theft −
 *  idle − high consumption = the engine's fuel − idle − high (the Dashboard's "Actual consumed"), never below 0, so
 *  Standard + Idle + High + Theft = Fuel consumed on every row. */
const stdOf = (f: { consumed: number; idleL: number }, high: number) => Math.max(0, r2(f.consumed - f.idleL - high));

/** Fuel Used and km/L for the Executive Summary (design: "No sensor" when none is fitted). */
export function fuelOfDay(v: ReportVehicle, day: number) {
  const f = fuelDay(v, day);
  if (!f.hasSensor) return { fuelUsed: 'No sensor', kmpl: '—' };
  if (f.noData) return { fuelUsed: '—', kmpl: '—' };
  return { fuelUsed: `${litres2(usedOf(f), 'en-IN')} L`, kmpl: String(f.kmpl) };
}
