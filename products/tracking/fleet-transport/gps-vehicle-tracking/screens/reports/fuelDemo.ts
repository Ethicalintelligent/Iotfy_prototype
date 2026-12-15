// IT-0088. Demo fuel figures for the Fuel Reports (root CLAUDE.md §8: the page labels them
// "Demo data"). Ported from the approved "EIT Fuel monitoring — Full Prototype" design's shared
// fuel data (`EIT_FUEL` / `EIT_FUEL_DAY`): one deterministic record per vehicle and completed
// day, run on the company's real vehicles from Neon, so a report shows the same figures every
// time. Theft = a sudden drop in the tank level while the vehicle is not moving; leakage = the level
// falling faster than the distance driven explains while moving; drain = the level staying flat
// after it fell below the low fuel threshold.
import type { ReportVehicle } from './demo';
import { FUEL_TYPE, fuelCost, loadRates } from '../shared/fuel';

const DAY = 864e5;
const r1 = (n: number) => Math.round(n * 10) / 10;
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

export type FuelEventKind = 'refuel' | 'theft' | 'leak' | 'low' | 'drain';
export interface FuelEvent {
  kind: FuelEventKind;
  /** Hour of the day (0-24). */
  t: number;
  tEnd?: number;
  litres: number | null;
  before: number;
  after: number;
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
  /** Low fuel threshold (%), the vehicle's Fuel tab. */
  threshold: number;
  maxPct: number;
  mileageTarget: number;
  sensorType: string;
  calibration: string;
  distance: number;
  consumed: number;
  kmpl: number | null;
  idleL: number;
  refuel: number;
  theft: number;
  leak: number;
  /** Tank level (%) at each hour 0..24. */
  series: number[];
  events: FuelEvent[];
  levelPct: number;
  levelL: number;
  status: string;
  /** The vehicle's status at the theft (theft report's "Vehicle Status"): the app's own vehicle
   *  statuses only, never "Parked" (the developer's request, 14 Dec 2026). */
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
    capacity: heavy ? 300 : 80,
    mileageTarget: heavy ? 4.5 : 12,
    sensorType: heavy ? 'Capacitive (LLS)' : 'Ultrasonic',
    calibration: h % 5 === 0 ? 'Not Calibrated' : 'Calibrated',
    /** Like the design's hand-picked vehicles, so every fuel state shows: 0 theft, 1 leakage, 2 drain. */
    kind: (h >>> 8) % 5,
  };
}

/** One completed day of a vehicle (design `EIT_FUEL_DAY`, for the day starting at `day`). */
export function fuelDay(v: ReportVehicle, day: number): FuelDay {
  const s = setup(v);
  const fuelType = s.heavy ? 'Diesel' : 'Petrol';
  const threshold = 15;
  const base = {
    hasSensor: s.hasSensor,
    fuelType,
    noData: s.noData,
    offline: s.offline,
    capacity: s.capacity,
    threshold,
    maxPct: 95,
    mileageTarget: s.mileageTarget,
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
  const cap = s.capacity;
  const at = PLACES[hd % PLACES.length]!;
  // Drain: below the low threshold and not moving since some hour of the day.
  const drainSince = s.kind === 2 && hd % 3 !== 0 ? 8 + (hd % 12) : null;
  const flat = drainSince != null;
  const distance = flat ? 0 : 60 + (hd % 260);
  const kmpl = r1(s.mileageTarget * (0.8 + (hd % 28) / 100));
  const consumed = flat ? 0 : r1(distance / kmpl);
  const refuel = !flat && hd % 3 === 0 ? Math.round(cap * 0.5) : 0;
  const theft =
    !flat && (s.kind === 0 ? hd % 3 !== 1 : hd % 4 === 1)
      ? s.heavy
        ? 20 + (hd % 30)
        : 8 + (hd % 15)
      : 0;
  const leak = !flat && (s.kind === 1 ? hd % 2 === 1 : hd % 29 === 5) ? 6 + (hd % 15) : 0;
  const endPct = flat ? threshold - 4 - (hd % 6) : 10 + (hd % 88);
  const refAt = refuel ? 7 + (h % 9) : -1;
  const thAt = theft ? 1 + (h % 4) : -1;
  const lkAt = refAt >= 6 && refAt <= 13 ? 15 : 9;
  const lkH = 3;

  let lv = Math.max(8, Math.min(100, endPct + ((consumed + theft + leak - refuel) / cap) * 100));
  const series: number[] = [];
  const events: FuelEvent[] = [];
  for (let t = 0; t <= 24; t++) {
    if (t === thAt) {
      const b = lv;
      lv = Math.max(2, lv - (theft / cap) * 100);
      events.push({ kind: 'theft', t, litres: theft, before: Math.round(b), after: Math.round(lv), at });
    }
    if (t === refAt) {
      const b = lv;
      lv = Math.min(100, lv + (refuel / cap) * 100);
      events.push({
        kind: 'refuel',
        t,
        litres: refuel,
        before: Math.round(b),
        after: Math.round(lv),
        at: STATIONS[h % STATIONS.length]!,
      });
    }
    series.push(Math.max(0, Math.round(lv)));
    if (t >= 6 && t < 22) lv = Math.max(2, lv - (consumed / cap) * (100 / 16));
    if (leak && t >= lkAt && t < lkAt + lkH) lv = Math.max(2, lv - (leak / lkH / cap) * 100);
  }
  series[24] = endPct;
  if (leak)
    events.push({
      kind: 'leak',
      t: lkAt,
      tEnd: lkAt + lkH,
      hours: lkH,
      litres: leak,
      expected: r1((consumed / 16) * lkH),
      rate: r1(leak / lkH),
      before: series[lkAt]!,
      after: series[lkAt + lkH]!,
      at: PLACES[(hd + 1) % PLACES.length]!,
    });
  if (flat) {
    for (let t = 0; t <= 24; t++)
      series[t] = t < drainSince ? Math.round(threshold + (drainSince - t) * 2.5) : endPct;
    events.push({
      kind: 'drain',
      t: drainSince,
      litres: null,
      before: endPct,
      after: endPct,
      hours: 24 - drainSince,
      at,
    });
  }
  const lowT = series.findIndex((p) => p < threshold);
  if (lowT >= 0 && !flat)
    events.push({
      kind: 'low',
      t: lowT,
      litres: Math.round((cap * series[lowT]!) / 100),
      before: series[lowT]!,
      after: series[lowT]!,
      at,
    });
  const idleL = r1(consumed * (0.06 + ((h >>> 5) % 10) / 100));
  const status = s.offline
    ? 'Sensor offline'
    : flat
      ? 'Fuel drain'
      : leak
        ? 'Fuel leakage'
        : endPct < threshold
          ? 'Low fuel'
          : theft
            ? 'Theft detected'
            : 'Normal';
  return {
    ...base,
    distance,
    consumed,
    kmpl,
    idleL,
    refuel,
    theft,
    leak,
    series,
    events,
    levelPct: endPct,
    levelL: Math.round((cap * endPct) / 100),
    status,
    vehicleStatus: h % 7 === 0 ? 'Towed' : h % 3 === 0 ? 'Idle' : 'Stopped',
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
  'FUEL_EFFICIENCY',
  'FUEL_HIGH_CONSUMPTION',
  'FUEL_LEVEL_THRESHOLD',
  'FUEL_EVENTS',
]);

const r2 = (n: number) => Math.round(n * 100) / 100;
/** The vehicle's fuel price per litre, as everywhere in the app: its own Cost/Liter, else its region's
 *  price (Manage › Fuel Pricing); null when neither is set. */
const priceOf = (v: ReportVehicle, rates = loadRates()): number | null => {
  const c = fuelCost({ id: v.id, plate: v.name, ownRate: v.ownRate }, FUEL_TYPE, rates);
  return c.rate > 0 ? c.rate : null;
};
const money = (litres: number, price: number | null) => (price == null ? null : r2(litres * price));
const operatorOf = (v: ReportVehicle) => v.operator?.name || 'Not assigned';
/** Mileage below this share of the target is "Excessive" (else "Below target"). */
const EXCESSIVE_BELOW = 0.9;
const effStatus = (kmpl: number | null, target: number) =>
  kmpl == null ? 'No data' : kmpl >= target ? 'On target' : kmpl >= target * EXCESSIVE_BELOW ? 'Below target' : 'Excessive';
const EVENT_WORDS: Record<string, string> = { refuel: 'Refuel', theft: 'Theft', drain: 'Drain', low: 'Low fuel' };

/** Stretches of the day (hourly levels) below the Min or at / above the Max threshold. */
function thresholdStretches(f: FuelDay) {
  const out: { event: 'Below Min' | 'Above Max'; start: number; end: number; pct: number }[] = [];
  const test = (p: number) => (p < f.threshold ? 'Below Min' : p >= f.maxPct ? 'Above Max' : null);
  let open: (typeof out)[number] | null = null;
  for (let t = 0; t < f.series.length; t++) {
    const e = test(f.series[t]!);
    if (open && e !== open.event) {
      open.end = t;
      out.push(open);
      open = null;
    }
    if (e && !open) open = { event: e, start: t, end: 24, pct: f.series[t]! };
  }
  if (open) out.push(open);
  return out;
}

/** Fuel Efficiency: each vehicle's mileage over the whole period, ranked best first. */
function efficiencyRows(vehicles: ReportVehicle[], from: number, end: number): Row[] {
  const rates = loadRates();
  const rows: Row[] = [];
  for (const v of vehicles) {
    const s = setup(v);
    if (!s.hasSensor || s.noData) continue;
    let distance = 0;
    let consumed = 0;
    for (let day = from; day + DAY <= end + 1; day += DAY) {
      const f = fuelDay(v, day);
      distance += f.distance;
      consumed += f.consumed;
    }
    const kmpl = consumed > 0 ? r1(distance / consumed) : null;
    const extra = r1(Math.max(0, consumed - distance / s.mileageTarget));
    rows.push({
      assetId: v.id,
      asset: v.name,
      group: v.group ?? undefined,
      vehicleType: v.vehicleType ?? undefined,
      distance: Math.round(distance),
      consumed: r1(consumed),
      kmpl,
      mileageTarget: s.mileageTarget,
      diff: kmpl == null ? null : r1(kmpl - s.mileageTarget),
      extra,
      extraCost: money(extra, priceOf(v, rates)),
      status: effStatus(kmpl, s.mileageTarget),
      ratio: kmpl == null ? -1 : kmpl / s.mileageTarget,
    });
  }
  rows.sort((a, b) => b.ratio - a.ratio || String(a.asset).localeCompare(String(b.asset)));
  rows.forEach((r, i) => (r.rank = i + 1));
  return rows;
}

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
  if (code === 'FUEL_EFFICIENCY') return efficiencyRows(vehicles, from, end);
  const rates = loadRates();
  for (const v of vehicles) {
    if (!setup(v).hasSensor) continue;
    const price = priceOf(v, rates);
    for (let day = from; day + DAY <= end + 1; day += DAY) {
      const f = fuelDay(v, day);
      const base = { assetId: v.id, asset: v.name, group: v.group ?? undefined, day: dayOf(day) };
      const hour = (t: number) => iso(day + t * 36e5);
      switch (code) {
        case 'VEHICLE_FUEL': {
          const ts = f.noData
            ? 'No data'
            : f.levelPct < f.threshold
              ? 'Below Min'
              : f.levelPct >= f.maxPct
                ? 'Above Max'
                : 'Within limits';
          rows.push({
            ...base,
            noData: f.noData,
            levelText: f.noData ? null : `${f.levelL} L · ${f.levelPct}%`,
            levelL: f.noData ? null : f.levelL,
            beginPct: f.noData ? null : f.series[0],
            endPct: f.noData ? null : f.levelPct,
            limits: `${f.threshold}% / ${f.maxPct}%`,
            thresholdStatus: ts,
            distance: f.noData ? null : f.distance,
            consumed: f.consumed,
            kmpl: f.noData || !f.kmpl ? null : f.kmpl,
            mileageTarget: f.mileageTarget,
            refuel: f.refuel,
            theft: f.theft,
            leak: f.leak,
            sensor: `${f.sensorType} · ${f.calibration}`,
            status: f.status,
          });
          break;
        }
        case 'FUEL_CONSUMPTION':
          if (f.noData) break;
          rows.push({
            ...base,
            fuelType: f.fuelType,
            distance: f.distance,
            consumed: f.consumed,
            kmpl: f.kmpl,
            mileageTarget: f.mileageTarget,
            vsTarget: (f.kmpl ?? 0) >= f.mileageTarget ? 'On target' : 'Below target',
            idleL: f.idleL,
          });
          break;
        case 'FUEL_REFUEL':
          for (const e of f.events.filter((x) => x.kind === 'refuel'))
            rows.push({
              ...base,
              at: hour(e.t),
              location: e.at,
              litres: e.litres,
              before: e.before,
              after: e.after,
              status: 'Normal',
            });
          break;
        case 'FUEL_IDLE': {
          if (f.noData) break;
          const pc = Math.round((f.idleL / (f.consumed || 1)) * 100);
          rows.push({
            ...base,
            idleL: f.idleL,
            consumed: f.consumed,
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
              before: e.before,
              after: e.after,
              vehicleStatus: f.vehicleStatus,
              severity: (e.litres ?? 0) >= 30 ? 'High' : 'Medium',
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
              location: e.at,
              level: e.after,
              litres: Math.round((f.capacity * e.after) / 100),
              threshold: f.threshold,
              hours: e.hours,
              severity: (e.hours ?? 0) >= 12 ? 'High' : 'Medium',
            });
          break;
        case 'FUEL_COST': {
          if (f.noData) break;
          // Idle fuel is part of the fuel used; theft is lost on top of it. (Drain has no litres:
          // the tank level only stays flat, so it has no cost.)
          const idleCost = money(f.idleL, price);
          const theftCost = money(f.theft, price);
          rows.push({
            ...base,
            distance: f.distance,
            consumed: f.consumed,
            price,
            fuelCost: money(f.consumed, price),
            idleL: f.idleL,
            idleCost,
            theft: f.theft,
            theftCost,
            lossCost: price == null ? null : r2((idleCost ?? 0) + (theftCost ?? 0)),
            totalCost: money(f.consumed + f.theft, price),
          });
          break;
        }
        case 'FUEL_HIGH_CONSUMPTION': {
          if (f.noData || !f.distance) break;
          const expected = r1(f.distance / f.mileageTarget);
          const excess = r1(f.consumed - expected);
          if (excess <= 0) break;
          const pct = Math.round((excess / expected) * 100);
          if (params.minExcess && pct < Number(params.minExcess)) break;
          rows.push({
            ...base,
            distance: f.distance,
            consumed: f.consumed,
            expected,
            excess,
            excessPct: pct,
            excessCost: money(excess, price),
            idleL: f.idleL,
            operator: operatorOf(v),
          });
          break;
        }
        case 'FUEL_LEVEL_THRESHOLD':
          if (f.noData) break;
          for (const x of thresholdStretches(f)) {
            if (params.levelEvent && x.event !== params.levelEvent) continue;
            const near =
              x.event === 'Above Max'
                ? f.events.find((e) => e.kind === 'refuel')
                : f.events.find((e) => e.kind === 'drain' || e.kind === 'low');
            rows.push({
              ...base,
              at: hour(x.start),
              event: x.event,
              pct: x.pct,
              litres: Math.round((f.capacity * x.pct) / 100),
              minPct: f.threshold,
              maxPct: f.maxPct,
              seconds: (x.end - x.start) * 3600,
              location: near?.at ?? f.place,
              operator: operatorOf(v),
            });
          }
          break;
        case 'FUEL_EVENTS':
          // Leakage is not an alert or event in the app any more (10 Dec 2026), so it is left out.
          for (const e of f.events) {
            const word = EVENT_WORDS[e.kind];
            if (!word || (params.fuelEvent && word !== params.fuelEvent)) continue;
            const litres = e.kind === 'refuel' || e.kind === 'theft' ? e.litres : null;
            rows.push({
              ...base,
              at: hour(e.t),
              event: word,
              litres,
              beforeL: Math.round((f.capacity * e.before) / 100),
              afterL: Math.round((f.capacity * e.after) / 100),
              before: e.before,
              after: e.after,
              seconds: e.hours != null ? e.hours * 3600 : null,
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

/** Fuel Used and km/L for the Executive Summary (design: "No sensor" when none is fitted). */
export function fuelOfDay(v: ReportVehicle, day: number) {
  const f = fuelDay(v, day);
  if (!f.hasSensor) return { fuelUsed: 'No sensor', kmpl: '—' };
  if (f.noData) return { fuelUsed: '—', kmpl: '—' };
  return { fuelUsed: `${f.consumed} L`, kmpl: String(f.kmpl) };
}
