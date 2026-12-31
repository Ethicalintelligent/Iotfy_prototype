// IT-0089. Dashboard Fuel tab: the calculations of the approved fuel design's "Dashboard Fuel Tab"
// (vehicles, one day's record, fuel events, periods and chart steps), ported unchanged. The fuel
// readings come from screens/shared/fuel.ts (demo activity on the company's Neon vehicles).
import {
  STATIONS,
  dayStr,
  hhmm,
  hsh,
  r2,
  type Fuel,
  type FuelCost,
  type FuelRecord,
  type VehicleFuel,
} from '../../shared/fuel';
import { dayMonth, ft as tx, isAr, locDT, locDate } from './locales';

const daysAgo = (n: number) => {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return d;
};

export const fmt = (n: number | null | undefined) =>
  Number(n || 0).toLocaleString('en-US', { maximumFractionDigits: 1 });
export const r1 = (n: number) => Math.round(n * 10) / 10;
export const sum = <T>(a: readonly T[], fn: (x: T) => number | null | undefined) =>
  a.reduce((s, x) => s + (fn(x) || 0), 0);

/* ------------------------------------------------------------------ colours */
// Chart colours: always a gradient, as on the Vehicle Tracking dashboard. Charts keep using the
// plain colour as the key; gr() turns it into the gradient.
const GR: Record<string, [string, string]> = {
  '#0B9467': ['#005965', '#009863'],
  '#03AD86': ['#005965', '#009863'],
  '#E1181B': ['#F90507', '#FF8887'],
  '#C21416': ['#F90507', '#FF8887'],
  '#0363FF': ['#0363FF', '#74AAFF'],
  '#E8590C': ['#FF5A14', '#FF9447'],
  '#F59E0B': ['#F5A70A', '#FFD15C'],
  '#6D3FE0': ['#7C4DFF', '#B96CE0'],
  '#7C4DFF': ['#7C4DFF', '#B96CE0'],
  '#009863': ['#005965', '#009863'],
  '#F90507': ['#F90507', '#FF8887'],
  '#FF5A14': ['#FF5A14', '#FF9447'],
  '#F5A70A': ['#F5A70A', '#FFD15C'],
  '#2B98A5': ['#2B98A5', '#86D0D6'],
  '#006F86': ['#006F86', '#EC4899'],
  '#8A94A6': ['#7C8798', '#C3C9D2'],
  '#0077A8': ['#005A80', '#2C9FCC'],
  '#C46A00': ['#A85A00', '#F0A030'],
};
/** Fuel type shades for split bars. Since the design of 10 Dec there is one fuel type ("Fuel"), which
 *  takes the darker shade; any other type grey. */
// P-0204 (31 Dec 2026, the developer: "this widget's status colours are correct, use them in all widgets"):
// the fuel type's shade of each measure is the Day-wise Overall Fuel Status tile colour, through GR its
// gradient: filled green (#005965 → #009863), consumed blue (#0363FF → #74AAFF), theft red (#F90507 →
// #FF8887), idle violet (#7C4DFF → #B96CE0), high consumption amber (#F5A70A → #FFD15C), drain orange
// (#FF5A14 → #FF9447)
const FTS: Record<string, [string, string]> = {
  fill: ['#0B9467', '#14A774'],
  cons: ['#0363FF', '#4D8EFF'],
  theft: ['#E1181B', '#F05A5C'],
  idle: ['#6D3FE0', '#9071F0'],
  leak: ['#00849E', '#2BB7D4'],
  drain: ['#E8590C', '#F7894A'],
  high: ['#F59E0B', '#F5A70A'],
};
const FT_ORDER = ['Fuel'];
/** Fuel Filled vs Consumed: colour = fuel type, solid = filled, striped = consumed. */
const FTY: Record<string, string> = { Fuel: '#0077A8' };
export const ftyCol = (t: string) => FTY[t] || '#8A94A6';
/** 14 Dec 2026 (the developer's request: one colour per fuel measure on the whole Dashboard): the fuel
 *  loss measures take the tab's bright gradients (GRAD red / violet / amber / orange, through `GR` above),
 *  the same as the card headings, KPI cards and Fuel Cost by Day, in charts, legends and the loss pie.
 *  Other measures (filled, consumed) keep their `FTS` shade; a fuel type outside FT_ORDER stays grey. */
const MS: Record<string, string> = { theft: '#E1181B', idle: '#6D3FE0', high: '#F59E0B', drain: '#E8590C' };
export const msCol = (m: string, t: string | undefined) => {
  const c = ftCol(m, t);
  return c === '#8A94A6' ? c : (MS[m] ?? c);
};
export const STRIPE =
  'repeating-linear-gradient(135deg,rgba(255,255,255,.42) 0 2px,rgba(255,255,255,0) 2px 6px)';
export const ftCol = (m: string, t: string | undefined) => {
  const i = FT_ORDER.indexOf(t ?? '');
  return i < 0 ? '#8A94A6' : (FTS[m]?.[i] ?? '#8A94A6');
};
const mixHex = (c: string, w: number, k: number) =>
  '#' +
  [1, 3, 5]
    .map((i) =>
      Math.round(parseInt(c.substr(i, 2), 16) * (1 - k) + w * k)
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')
    .toUpperCase();
export const grPair = (c: string): [string, string] =>
  GR[c] || (/^#[0-9A-Fa-f]{6}$/.test(c) ? [mixHex(c, 0, 0.14), mixHex(c, 255, 0.3)] : [c, c]);
export const gr = (c: string, deg?: number) => {
  const g = grPair(c);
  return g[0] === g[1]
    ? c
    : `linear-gradient(${deg == null ? 90 : deg}deg,${g[0]} 0%,${g[1]} 100%)`;
};
export const GRAD: Record<string, string> = {
  green: 'linear-gradient(135deg,#005965 0%,#009863 100%)',
  red: 'linear-gradient(135deg,#F90507 0%,#FF8887 100%)',
  blue: 'linear-gradient(135deg,#0363FF 0%,#74AAFF 100%)',
  orange: 'linear-gradient(135deg,#FF5A14 0%,#FF9447 100%)',
  grey: 'linear-gradient(135deg,#4E5A6B 0%,#94A0AF 100%)',
  violet: 'linear-gradient(135deg,#7C4DFF 0%,#B96CE0 100%)',
  pink: 'linear-gradient(135deg,#BE185D 0%,#EC4899 100%)',
  cyan: 'linear-gradient(135deg,#006F86 0%,#2BB7D4 100%)',
  teal: 'linear-gradient(135deg,#2B98A5 0%,#86D0D6 100%)',
  amber: 'linear-gradient(135deg,#F5A70A 0%,#FFD15C 100%)',
};
/** KPI icon colour (the KPI's hue) → its gradient tile. */
const KTILE: Record<string, string> = {
  '#0B1B2B': 'grey',
  '#0363FF': 'blue',
  '#0B9467': 'green',
  '#0E7490': 'teal',
  '#0E7F5E': 'orange',
  '#E1181B': 'red',
};
export const ktile = (hue: string) => GRAD[KTILE[hue] ?? ''] || gr(hue, 135);
export const PILL: Record<string, [string, string]> = {
  red: ['#FDECEC', '#C21416'],
  amber: ['#FFF0E8', '#C2410C'],
  green: ['#E6F5EF', '#0B7A55'],
  grey: ['#EEF0F3', '#4B5563'],
  blue: ['#E8F0FF', '#0350CC'],
  violet: ['#F1ECFF', '#5B2FC9'],
};
export const MINP = 15;
export const MAXP = 95;
export const HIGHP = 90;
/** Fuel High Consumption's default threshold (%) when the vehicle has none set. */
export const CONS_LIMIT = 18;
/**
 * Fuel High Consumption's minimum acceptable mileage (km/L), worked out per vehicle (18 Dec 2026,
 * the developer's request; prompt P-0025): the vehicle's Mileage (km/L) less its Consumption threshold
 * (%) (Manage › Vehicle › Fuel data configuration, `fuelMonitoring.consumptionLimit`; empty = CONS_LIMIT).
 * 10 km/L and 10 % → 9 km/L: a day under 9 km/L is High Fuel Consumption, 9 or more is normal.
 */
export const minKmplOf = (target: number, pct?: number | null) =>
  target * (1 - (pct != null && pct >= 0 && pct <= 100 ? pct : CONS_LIMIT) / 100);
/** A vehicle's saved Consumption threshold (%) from its fuel monitoring settings, when valid (0–100). */
export function consPctOf(fuelMonitoring: unknown): number | undefined {
  const fm = (fuelMonitoring && typeof fuelMonitoring === 'object' ? fuelMonitoring : {}) as Record<string, unknown>;
  const raw = fm.consumptionLimit;
  const n = Number(raw);
  return raw != null && raw !== '' && Number.isFinite(n) && n >= 0 && n <= 100 ? n : undefined;
}
/** Fuel Drain's default Minimum fuel level (L), as on the vehicle form. */
export const DRAIN_MIN_L = 1;
/** Fuel Drain's Detection window (min) when the vehicle has none (22 Dec 2026, prompt P-0046): the level
 *  must stay at or below the Minimum fuel level this long before a Fuel Drain is raised. */
export const DRAIN_WINDOW_MIN = 60;

/* ------------------------------------------------------------------ event types */
/** The fuel event types, matching Manage > Alert Configuration. */
export const T = {
  fill: { name: 'Fuel Filling', hue: '#0B9467', icon: 'refuel' },
  theft: { name: 'Fuel Theft', hue: '#C21416', icon: 'theft' },
  leak: { name: 'Fuel Leakage', hue: '#006F86', icon: 'leak' },
  drain: { name: 'Fuel Drain', hue: '#E8590C', icon: 'drain' },
  max: { name: 'Fuel Max Threshold', hue: '#0363FF', icon: 'max' },
  min: { name: 'Fuel Min Threshold', hue: '#D97706', icon: 'low' },
  disc: { name: 'Fuel Sensor Disconnected', hue: '#4B5563', icon: 'offline' },
  // 16 Dec 2026: Fuel High Consumption is an alert again (trend icon, amber: the tab's high
  // consumption look).
  high: { name: 'Fuel High Consumption', hue: '#B45309', icon: 'high' },
} as const;
export type TKey = keyof typeof T;
export const TKEYS = Object.keys(T) as TKey[];
export type Band = 'normal' | 'low' | 'high' | 'disc';
export const BAND: Record<Band, [string, string, string]> = {
  normal: ['Normal', '#0B9467', 'green'],
  low: ['Low', '#E8590C', 'amber'],
  high: ['High', '#0363FF', 'blue'],
  disc: ['Disconnected', '#8A94A6', 'grey'],
};
export const sevTone = (s: string) =>
  s === 'High' ? 'red' : s === 'Medium' ? 'amber' : s === 'Low' ? 'blue' : 'grey';
export const stTone = (s: string) =>
  s === 'Open' ? 'red' : s === 'Investigating' ? 'amber' : s === 'Resolved' ? 'green' : 'grey';

/** Event statuses the user set (Open / Investigating / Resolved), kept in this browser. */
export const STATUS_KEY = 'iotify-fuel-evstatus-v1';
export const loadSaved = (): Record<string, string> => {
  try {
    return JSON.parse(localStorage.getItem(STATUS_KEY) || '{}') as Record<string, string>;
  } catch {
    return {};
  }
};

/* ------------------------------------------------------------------ vehicles */

/** A vehicle as the Fuel tab needs it (the design's vehicle list fields). */
export interface FleetVehicle {
  id: string;
  plate: string;
  name: string;
  driver: string;
  group: string;
  vtype: string;
  /** Moving / Idle / Stopped (live demo status). */
  vstatus: string;
  loc: string;
  /** The vehicle's picture (Top vehicle cards). */
  image?: string;
  /** The latest position (23 Dec 2026, P-0051): shown as coordinates where no place name is known. */
  lat?: number;
  lng?: number;
  /** Fuel High Consumption's Consumption threshold (%) (Manage › Vehicle › Fuel data configuration; empty = the default). */
  consPct?: number;
  /** Fuel Drain's Minimum fuel level (L) from Manage › Vehicle › Fuel monitoring. */
  drainMin?: number;
}

export interface FV {
  id: string;
  ft: FuelRecord;
  fy: FuelRecord;
  f: FuelRecord;
  plate: string;
  name: string;
  driver: string;
  group: string;
  vtype: string;
  vstatus: string;
  fuelType: string;
  sensed: boolean;
  loc: string;
  /** The latest position, for coordinates where no place name is known (P-0051). */
  lat?: number;
  lng?: number;
  h: number;
  rate: number;
  region: string;
  rateBasis: string;
  rateOwn: boolean;
  cap: number;
  target: number;
  /** Fuel High Consumption fires when the day's km/L is under this (empty = `minKmplOf`'s default). */
  consPct?: number;
  /** Fuel Drain's Minimum fuel level (L) (the vehicle's, else DRAIN_MIN_L). */
  drainMin: number;
  disc: boolean;
  sensor: string;
  band: Band;
  lastUpd: string;
  signal: string;
  invalid: boolean;
  health: string;
  installed: string;
}

const EMPTY: FuelRecord = {
  hasSensor: true,
  noData: true,
  offline: false,
  fuelType: '—',
  capacity: 0,
  threshold: MINP,
  thresholdL: 0,
  maxThreshold: MAXP,
  maxThresholdL: 0,
  drainMinL: DRAIN_MIN_L,
  levelPct: 0,
  levelL: 0,
  mileageTarget: 1,
  kmpl: null,
  consumed: 0,
  idleL: 0,
  refuel: 0,
  theft: 0,
  leak: 0,
  drainFlat: null,
  distToday: 0,
  sensorType: '',
  sensorId: '',
  calibration: '',
  tankShape: '',
  lastRefuel: { time: '', litres: 0, at: '' },
  series: [],
  events: [],
  history: [],
  history30: [],
  history90: [],
  status: 'No data',
  tone: 'grey',
  levelText: '—',
};
const rec = (f: Fuel | undefined): FuelRecord | null => (f && f.hasSensor ? f : null);

export function buildVehicles(
  fleet: FleetVehicle[],
  fuel: Map<string, VehicleFuel>,
  costOf: (v: FleetVehicle, fuelType: string) => FuelCost,
  today: boolean,
): FV[] {
  return fleet.map((v) => {
    const vf = fuel.get(v.id);
    const ftR = rec(vf?.today);
    const fyR = rec(vf?.yesterday);
    const ft = ftR ?? EMPTY;
    const fy = fyR ?? ft;
    const f = today ? ft : fy;
    const sensed = !!(today ? ftR : fyR);
    const rawType = (today ? vf?.today : vf?.yesterday)?.fuelType;
    const fuelType = rawType || '—';
    const C = costOf(v, fuelType === '—' ? '' : fuelType);
    const V: FV = {
      id: v.id,
      ft,
      fy,
      f,
      plate: v.plate,
      name: v.name,
      driver: v.driver,
      group: v.group,
      vtype: v.vtype,
      vstatus: v.vstatus,
      fuelType,
      sensed,
      loc: v.loc || tx('val.lastKnownPosition'),
      lat: v.lat,
      lng: v.lng,
      h: hsh(v.plate),
      rate: C.rate,
      region: C.region,
      rateBasis: C.basis,
      rateOwn: C.source === 'vehicle',
      cap: 0,
      target: 1,
      consPct: v.consPct,
      drainMin: v.drainMin ?? DRAIN_MIN_L,
      disc: false,
      sensor: '',
      band: 'normal',
      lastUpd: '',
      signal: '',
      invalid: false,
      health: '',
      installed: '',
    };
    if (!sensed) return V;
    V.cap = f.capacity;
    V.target = f.mileageTarget;
    V.disc = !!(f.noData || f.offline);
    V.sensor = V.disc
      ? 'Disconnected'
      : f.calibration !== 'Calibrated'
        ? 'Needs calibration'
        : 'Connected';
    V.band = V.disc ? 'disc' : f.levelPct < 30 ? 'low' : f.levelPct >= HIGHP ? 'high' : 'normal';
    // Shown text only (never compared): in the language shown.
    V.lastUpd = f.noData
      ? tx('val.neverReported')
      : f.offline
        ? locDT(hhmm(9) + ', ' + dayStr(today ? 0 : 1))
        : locDT(hhmm(today ? 12 : 23.98) + ', ' + dayStr(today ? 0 : 1));
    const sh = V.h >>> 4;
    V.signal = f.noData ? 'No signal' : f.offline ? 'Lost' : sh % 4 === 0 ? 'Weak' : 'Good';
    V.invalid = !V.disc && sh % 7 === 3;
    V.health = V.disc
      ? 'Disconnected'
      : V.signal === 'Weak' || V.invalid || f.calibration !== 'Calibrated'
        ? 'Needs attention'
        : 'Healthy';
    V.installed = dayStr(120 + (V.h % 400));
    return V;
  });
}

/* ------------------------------------------------------------------ days and events */

export interface DayRec {
  n: number;
  date: string;
  distance: number;
  consumed: number;
  refuelled: number;
  theft: number;
  leak: number;
  kmpl: number | null;
  /** P-0198 (the developer's rule for every fuel module): **Fuel consumed shown = driving + idle + high consumption
   *  + theft** = `consumed` (the engine's fuel: driving, idle and high consumption) + `theft`. `consumed` stays the
   *  engine's figure for the idle share, high consumption, leak and alert rules. */
  used: number;
}
export type DayKey = 'distance' | 'consumed' | 'refuelled' | 'theft' | 'leak' | 'used';

export interface FEv {
  type: TKey;
  t: number;
  n: number;
  date: string;
  V: FV;
  id: string;
  litres: number | null;
  before: number | null;
  after: number | null;
  pct: number | null;
  loc: string;
  hours?: number;
  expected?: number;
  rate?: number;
  tEnd?: number;
  kmpl?: number | null;
  status: string;
  sev: string;
  time: string;
}
/** Litres of an event (0 when it has none). */
export const lit = (e: FEv) => e.litres ?? 0;

/** One fleet snapshot's caches (the design keeps them per page load). */
export interface Model {
  dayRec: (V: FV, n: number) => DayRec;
  eventsOf: (V: FV, n: number, saved: Record<string, string>) => FEv[];
}

/** P-0216: the theft of an older day (2+ days ago) of the 90-day history: its own theft, else the Dashboard's extra
 *  demo theft on some days. One rule for the Dashboard, Grid View's Fuel Details (through the Dashboard's model) and
 *  the Alerts page's earlier-day Fuel Theft rows. */
export function historyTheft(plate: string, cap: number, h: { date: string; theft: number }): number {
  const hh = hsh(plate + h.date);
  return h.theft || (hh % 11 === 0 ? 8 + ((hh >>> 3) % 18) + (cap > 100 ? 12 : 0) : 0);
}

export function makeModel(): Model {
  const dayCache = new Map<string, DayRec>();
  const evCache = new Map<string, FEv[]>();

  /** n = 1 is yesterday (the full detailed day), older days come from the 90-day history. */
  function dayRec(V: FV, n: number): DayRec {
    const key = V.plate + '|' + n;
    const hit = dayCache.get(key);
    if (hit) return hit;
    const f = V.fy;
    const ft = V.ft;
    let d: Omit<DayRec, 'used'>;
    if (f.noData)
      d = {
        n,
        date: dayStr(n),
        distance: 0,
        consumed: 0,
        refuelled: 0,
        theft: 0,
        leak: 0,
        kmpl: null,
      };
    else if (n === 0)
      d = {
        n,
        date: dayStr(0),
        distance: ft.distToday,
        consumed: ft.consumed,
        refuelled: ft.refuel,
        theft: ft.theft,
        leak: ft.leak || 0,
        kmpl: ft.kmpl,
      };
    else if (n === 1)
      d = {
        n,
        date: dayStr(1),
        distance: f.distToday,
        consumed: f.consumed,
        refuelled: f.refuel,
        theft: f.theft,
        leak: f.leak || 0,
        kmpl: f.kmpl,
      };
    else {
      const list = ft.history90.length ? ft.history90 : ft.history30;
      const h = list[n - 1] ?? {
        distance: 0,
        consumed: 0,
        refuelled: 0,
        theft: 0,
        leak: 0,
        kmpl: null,
        date: dayStr(n),
      };
      const hh = hsh(V.plate + h.date);
      d = {
        n,
        date: h.date,
        distance: h.distance,
        consumed: h.consumed,
        refuelled: h.refuelled,
        theft: historyTheft(V.plate, V.cap, h),
        leak: h.leak || (hh % 17 === 0 ? 6 + ((hh >>> 4) % 10) : 0),
        kmpl: h.kmpl,
      };
    }
    const used = r2(d.consumed + d.theft);
    // P-0199: mileage (`kmpl`) stays distance ÷ the engine's fuel (`consumed`), never with theft
    const out: DayRec = { ...d, used };
    dayCache.set(key, out);
    return out;
  }

  function eventsOf(V: FV, n: number, saved: Record<string, string>): FEv[] {
    const key = V.plate + '|' + n;
    let list = evCache.get(key);
    if (!list) {
      const out: FEv[] = [];
      const f = n === 0 ? V.ft : V.fy;
      const cap = V.cap;
      const d = dayRec(V, n);
      const hh = hsh(V.plate + d.date);
      const add = (type: TKey, t: number, o: Partial<FEv> & { loc: string }) =>
        out.push({
          type,
          t,
          n,
          date: d.date,
          V,
          id: 'FE-' + (100000 + (hsh(V.plate + n + type + t) % 900000)),
          litres: null,
          before: null,
          after: null,
          pct: null,
          status: '',
          sev: '',
          time: '',
          ...o,
        });
      const L = (p: number) => r2((cap * p) / 100);
      if (n <= 1 && !f.noData) {
        f.events.forEach((e) => {
          // refuels and thefts at their own start time (FuelEvent.hour), the time the Alerts page, Fuel
          // Details and Track History show for them (25 Dec 2026, fuel bug sheet row 10)
          if (e.kind === 'refuel') {
            add('fill', e.hour, {
              litres: e.litres,
              before: L(e.before),
              after: L(e.after),
              pct: e.after,
              loc: e.at,
            });
            // the vehicle's Fuel Max Threshold (else 95 % of the tank), as the Alerts page
            if (e.after >= f.maxThreshold)
              add('max', e.hour, {
                before: L(e.after),
                after: L(e.after),
                pct: e.after,
                loc: e.at,
              });
          } else if (e.kind === 'theft')
            add('theft', e.hour, {
              litres: e.litres,
              before: L(e.before),
              after: L(e.after),
              pct: e.after,
              loc: e.at || V.loc,
            });
          else if (e.kind === 'leak')
            add('leak', e.t, {
              litres: e.litres,
              before: L(e.before),
              after: L(e.after),
              pct: e.after,
              loc: e.at || V.loc,
              hours: e.hours,
              expected: e.expected,
              rate: e.rate,
              tEnd: e.tEnd,
            });
          else if (e.kind === 'drain')
            add('drain', n === 0 ? (f.drainFlat?.sinceT ?? e.t) : e.t, {
              date: dayStr(1),
              before: L(e.before),
              after: L(e.after),
              pct: e.after,
              loc: e.at || V.loc,
              hours: e.hours,
            });
          else if (e.kind === 'low')
            add('min', e.t, {
              before: L(e.after),
              after: L(e.after),
              pct: e.after,
              loc: e.at || V.loc,
            });
        });
      } else if (!f.noData) {
        if (d.refuelled) {
          const t = 7 + (hh % 9);
          const b = 18 + (hh % 22);
          const a = Math.min(100, b + Math.round((d.refuelled / cap) * 100));
          const st = STATIONS[hh % STATIONS.length]!;
          add('fill', t, { litres: d.refuelled, before: L(b), after: L(a), pct: a, loc: st });
          if (a >= MAXP || hh % 13 === 0) {
            const m = Math.max(a, MAXP);
            add('max', t + 0.05, { before: L(m), after: L(m), pct: m, loc: st });
          }
        }
        if (d.theft) {
          const t = (hh >>> 2) % 24;
          const b = 40 + (hh % 40);
          const a = Math.max(2, b - Math.round((d.theft / cap) * 100));
          add('theft', t, { litres: d.theft, before: L(b), after: L(a), pct: a, loc: V.loc });
        }
        if (d.leak) {
          const t = 9 + (hh % 8);
          const hrs = 2 + (hh % 3);
          const b = 45 + (hh % 40);
          const a = Math.max(5, b - Math.round((d.leak / cap) * 100));
          add('leak', t, {
            litres: d.leak,
            before: L(b),
            after: L(a),
            pct: a,
            loc: V.loc,
            hours: hrs,
            expected: r2((d.consumed / 16) * hrs),
            rate: r2(d.leak / hrs),
            tEnd: t + hrs,
          });
        }
        if (hh % 11 === 0) {
          const p = 7 + (hh % 8);
          add('min', 17, { before: L(p), after: L(p), pct: p, loc: V.loc });
        }
        // Fuel drain on past days: level flat below the low threshold from the afternoon (no fuel lost).
        if (hh % 23 === 5) {
          const p = 6 + (hh % 8);
          const t0 = 13 + (hh % 8);
          add('drain', t0, {
            before: L(p),
            after: L(p),
            pct: p,
            loc: V.loc,
            hours: Math.min(24 - t0, 3 + ((hh >>> 3) % 6)),
          });
        }
      }
      const discNow =
        n === 0
          ? f.offline
          : f.noData
            ? n === 1
            : f.offline
              ? n === 1 || hh % 6 === 0
              : hh % 37 === 0;
      if (discNow) add('disc', f.noData ? 0 : 9, { loc: V.loc });
      // Fuel High Consumption (16 Dec 2026; the fuel design's `hcAdd`): the day's mileage is more
      // the vehicle's Mileage less its Consumption threshold % (`minKmplOf`); litres = fuel used over what
      // the target allows for the distance (the loss pie's "High consumption" uses the same day).
      if (!f.noData && d.kmpl && d.kmpl < minKmplOf(V.target, V.consPct)) {
        const over = r2(d.consumed - d.distance / V.target);
        if (r1(over) > 0) add('high', n === 0 ? 11 : 18, { litres: over, kmpl: d.kmpl, loc: V.loc });
      }
      out.forEach((e) => {
        const old = e.n > 7;
        const hx = hsh(e.id);
        e.status =
          e.type === 'fill'
            ? 'Recorded'
            : e.type === 'theft' || e.type === 'drain' || e.type === 'leak'
              ? e.n <= 1
                ? 'Open'
                : old
                  ? 'Resolved'
                  : hx % 2
                    ? 'Investigating'
                    : 'Open'
              : e.type === 'disc'
                ? V.disc && e.n <= 1
                  ? 'Open'
                  : 'Resolved'
                : e.n === 1 || (e.n === 0 && e.type !== 'max')
                  ? 'Open'
                  : 'Resolved';
        e.sev =
          e.type === 'theft'
            ? 'High'
            : e.type === 'leak'
              ? lit(e) >= 10
                ? 'High'
                : 'Medium'
              : e.type === 'drain'
                ? (e.hours ?? 0) >= 12
                  ? 'High'
                  : 'Medium'
                : e.type === 'min'
                  ? (e.pct ?? 0) < 10
                    ? 'High'
                    : 'Medium'
                  : e.type === 'disc'
                    ? 'Medium'
                    : e.type === 'max'
                      ? 'Low'
                      : e.type === 'high'
                        ? lit(e) > 5
                          ? 'Medium'
                          : 'Low'
                        : 'Info';
        e.time = e.type === 'disc' && f.noData ? '—' : hhmm(e.t);
      });
      list = out;
      evCache.set(key, list);
    }
    return list.map((e) => ({ ...e, V, ...(saved[e.id] ? { status: saved[e.id]! } : null) }));
  }

  return { dayRec, eventsOf };
}

/* ------------------------------------------------------------------ periods */
// The Vehicle Tracking dashboard's rules: t = today so far, y = yesterday, 7 / 30 = the last 7 / 30
// completed days, m = the previous calendar month. A day is a number: 0 = today, 1 = yesterday…

/** The period choices, in the language shown (call at render time). */
export const periods = (): [string, string][] => [
  ['t', tx('period.today')],
  ['y', tx('period.yesterday')],
  ['7', tx('period.last7')],
  ['30', tx('period.last30')],
  ['m', tx('period.lastMonth')],
];
export function periodDays(range: string): number[] {
  if (range === 't') return [0];
  if (range === 'y') return [1];
  if (range === 'm') {
    const d = new Date();
    const len = new Date(d.getFullYear(), d.getMonth(), 0).getDate();
    return Array.from({ length: len }, (_, i) => d.getDate() + i);
  }
  return Array.from({ length: range === '30' ? 30 : 7 }, (_, i) => i + 1);
}
/** The period to compare with; empty when the 90 days of history don't cover it all. */
export function periodBefore(range: string, ns: number[]): number[] {
  let p = ns.map((n) => n + ns.length);
  if (range === 'm') {
    const d = new Date();
    const len = new Date(d.getFullYear(), d.getMonth() - 1, 0).getDate();
    const from = ns[ns.length - 1]! + 1;
    p = Array.from({ length: len }, (_, i) => from + i);
  }
  return p.every((n) => n <= 90) ? p : [];
}
export const periodLabel = (range: string, ns: number[]) =>
  range === 't'
    ? tx('period.todaySoFarOn', { d: locDate(dayStr(0)) })
    : range === 'y'
      ? tx('period.yesterdayOn', { d: locDate(dayStr(1)) })
      : tx('period.range', {
          a: locDate(dayStr(ns[ns.length - 1]!)),
          b: locDate(dayStr(ns[0]!)),
          n: ns.length,
        });
// One-day periods name no step: the chart's time step depends on the vehicle's reporting.
export const stepText = (range: string) => (range === 't' || range === 'y' ? '' : tx('period.perDay'));

export interface Bucket {
  label: string;
  name?: string;
  days: number[];
  hours?: boolean;
  from: number;
  to: number;
  bold?: boolean;
}
/** A day's short axis label ("10 Dec"), as the chart days other than Yesterday. */
export const dayLabel = (n: number) => (isAr() ? dayMonth(daysAgo(n)) : dayStr(n).slice(0, 6));
/** Chart steps: 2-hour steps for a single day (today's readings run to 12:00), else one per day. */
export function buckets(range: string, ns: number[]): Bucket[] {
  const hh = (h: number) => String(h).padStart(2, '0') + ':00';
  if (range === 't' || range === 'y')
    return Array.from({ length: range === 't' ? 6 : 12 }, (_, i) => ({
      label: hh(i * 2),
      name: hh(i * 2) + ' – ' + hh(i * 2 + 2),
      days: ns,
      hours: true,
      from: i * 2,
      to: i * 2 + 2,
    }));
  return ns
    .slice()
    .sort((a, b) => b - a)
    .map((n) => ({
      label: n === 1 ? tx('period.yesterday') : dayLabel(n),
      days: [n],
      bold: n === 1,
      from: 0,
      to: 24,
    }));
}
export const overlap = (a: number, b: number, c: number, d: number) =>
  Math.max(0, Math.min(b, d) - Math.max(a, c));
export const inStep = (e: FEv, b: Bucket) => !b.hours || (e.t >= b.from && e.t < b.to);
/** Fuel use is spread over the same hours as the tank level lines: today 00–12, a full day 06–22. */
export const shareOfUse = (b: Bucket) =>
  !b.hours
    ? 1
    : b.days[0] === 0
      ? overlap(b.from, b.to, 0, 12) / 12
      : overlap(b.from, b.to, 6, 22) / 16;
/** Idle fuel by time of day: more at the morning start, around midday and at the evening return. */
const IDLE_W = [1, 1, 1, 1, 1, 2, 4, 5, 3, 2, 2, 3, 4, 3, 2, 2, 3, 4, 5, 4, 3, 2, 1, 1];
/**
 * Demo idle burn rate in litres per hour, by tank size (16 Dec 2026, the developer's request "show total idle
 * hours"): the fuel data has idle litres but no idle durations, so idle hours = idle litres / this rate.
 * Large tank (300 L and more, heavy vehicles) 2.5 L/h, 120 L and more 1.6 L/h, smaller 0.8 L/h.
 */
export const idleLph = (V: FV) => (V.cap >= 300 ? 2.5 : V.cap >= 120 ? 1.6 : 0.8);
export function idleShare(V: FV, b: Bucket) {
  if (!b.hours) return 1;
  const w0 = b.days[0] === 0 ? 0 : 6;
  const w1 = b.days[0] === 0 ? 12 : 22;
  const w = (t: number) => IDLE_W[t]! * (0.6 + (hsh(V.plate + ':' + t) % 9) / 10);
  let a = 0;
  let all = 0;
  for (let t = w0; t < w1; t++) {
    all += w(t);
    if (t >= b.from && t < b.to) a += w(t);
  }
  return all ? a / all : 0;
}
export const leakShare = (e: FEv, b: Bucket) =>
  b.hours ? overlap(b.from, b.to, e.t, e.tEnd ?? e.t) / ((e.tEnd ?? e.t + 1) - e.t || 1) : 1;
