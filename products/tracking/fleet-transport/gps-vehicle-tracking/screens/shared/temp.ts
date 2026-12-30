// Temperature Monitoring add-on (N006). Shared demo temperature and humidity data for the Dashboard's
// Temperature tab, ported from the approved "EIT Vehicle Tracking + Temperature - Full Prototype"
// design's shared temperature script (`EIT_TEMP`, `EIT_TEMP_ALERTS`, `EIT_TEMP_CHART`, the cooling
// and humidity settings). One deterministic record per vehicle and day, so every card shows the same
// numbers. It runs on the company's real vehicles from Neon: the design's hand-picked cases (cooling
// off, too cold, too humid, too dry…) go to the vehicles in id order, a vehicle that is not
// transmitting has its sensor offline and one that never reported has no data. Readings, events and
// alerts are demo activity, labelled on screen (root CLAUDE.md §8). Readings every 5 minutes, on the
// company's clock (Asia/Riyadh); the design's cases are moved so they end at the same distance
// before "now" as in the design (its demo clock was 14:35).
//
// The per-vehicle settings the design keeps in Manage (cooling fuel use, cooling ON below, monthly
// cooling budget, mileage with cooling ON / OFF, low / high humidity) are kept in this browser until
// a Neon table is agreed (a table needs the schema decision first, root CLAUDE.md §5).
import { useEffect, useState } from 'react';
import { COMPANY_ZONE } from './time';

/* ------------------------------------------------------------------ helpers */

export const SLOT = 5; // minutes between readings
export const SLOTS_PER_DAY = 288;
const DESIGN_NOW = 14 * 12 + 7; // the design's demo clock, 14:35
const r1 = (n: number) => Math.round(n * 10) / 10;
const pad = (n: number) => String(n).padStart(2, '0');
/** Slot → "14:35". */
export const hhmm = (i: number) =>
  pad(Math.floor((i * SLOT) / 60) % 24) + ':' + pad((i * SLOT) % 60);
export const hsh = (s: string) => {
  let x = 7;
  for (const ch of String(s)) x = (x * 31 + ch.charCodeAt(0)) >>> 0;
  return x;
};
const rng = (seed: number) => {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};
/** "+4.3°C" / "−18.0°C" / "—". */
export const fmtT = (t: number | null | undefined) =>
  t == null ? '—' : (t > 0 ? '+' : t < 0 ? '−' : '') + Math.abs(r1(t)).toFixed(1) + '°C';
/** Minutes → "25 min" / "1 h 10 m". */
export const fmtDur = (m: number) => {
  m = Math.round(m);
  if (m < 60) return m + ' min';
  const h = Math.floor(m / 60);
  const x = m % 60;
  return h + ' h' + (x ? ' ' + x + ' m' : '');
};
/** The current 5-minute slot of today on the company's clock (0 … 287). */
export function nowSlot(at: Date = new Date()): number {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: COMPANY_ZONE,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(at);
  const h = Number(parts.find((p) => p.type === 'hour')?.value ?? 0);
  const m = Number(parts.find((p) => p.type === 'minute')?.value ?? 0);
  return Math.max(1, Math.min(SLOTS_PER_DAY - 1, Math.floor((h * 60 + m) / SLOT)));
}
/** Dew point (Magnus formula) from temperature °C and relative humidity %. */
export const dewPoint = (t: number | null | undefined, rh: number | null | undefined) => {
  if (t == null || rh == null || rh <= 0) return null;
  const a = 17.62;
  const b = 243.12;
  const g = Math.log(rh / 100) + (a * t) / (b + t);
  return r1((b * g) / (a - g));
};

/** Dew point gap (°C) under which condensation is a risk: the cargo is within this of its dew point
 *  (15 Dec 2026). At 0 or below, water (or frost) forms. */
export let DEW_GAP = 2;
/** Dew point line colours on the Temperature Graph: normal, and where the gap is under DEW_GAP. */
export const DEW_COLOR = '#38BDF8';
export const DEW_RISK_COLOR = '#F59E0B';

/* ------------------------------------------------------------------ cargo profiles and states */

export type ProfileId = 'frozen' | 'chilled' | 'pharma' | 'dairy' | 'ambient';
export interface Profile {
  /** A standard profile's id, or the gps.cargo_profiles id of a company profile (Manage › Cargo Profile). */
  key: string;
  id: string;
  name: string;
  min: number;
  max: number;
  set: number;
  delay: number;
  cargo: string;
  color: string;
  hMin: number;
  hMax: number;
  hBase: number;
}
export const PROFILES: Record<ProfileId, Profile> = {
  frozen: { key: 'frozen', id: 'TP-01', name: 'Frozen', min: -25, max: -15, set: -18, delay: 10, cargo: 'Frozen food, ice cream', color: '#025EFE', hMin: 60, hMax: 90, hBase: 76 },
  chilled: { key: 'chilled', id: 'TP-02', name: 'Chilled', min: 2, max: 8, set: 4, delay: 15, cargo: 'Fresh produce, ready meals', color: '#07B1B4', hMin: 80, hMax: 95, hBase: 88 },
  pharma: { key: 'pharma', id: 'TP-03', name: 'Pharma', min: 2, max: 8, set: 5, delay: 5, cargo: 'Vaccines, insulin', color: '#7C4DFF', hMin: 35, hMax: 65, hBase: 50 },
  dairy: { key: 'dairy', id: 'TP-04', name: 'Dairy', min: 0, max: 4, set: 2, delay: 10, cargo: 'Milk, curd, cheese', color: '#009863', hMin: 70, hMax: 90, hBase: 80 },
  ambient: { key: 'ambient', id: 'TP-05', name: 'Ambient', min: 15, max: 25, set: 20, delay: 30, cargo: 'Chocolate, beverages', color: '#E3940E', hMin: 40, hMax: 65, hBase: 52 },
};
export const PROFILE_LIST = Object.values(PROFILES);

export type TempState = 'ok' | 'high' | 'low' | 'off' | 'none';
export const STATES: Record<TempState, { label: string; color: string; tint: string; fg: string }> = {
  ok: { label: 'In range', color: '#009863', tint: '#E9F7F0', fg: '#05703A' },
  high: { label: 'High range', color: '#C3161A', tint: '#FDECEC', fg: '#B4232A' },
  low: { label: 'Low range', color: '#025EFE', tint: '#E8F1FF', fg: '#2B4FA8' },
  off: { label: 'Sensor offline', color: '#5B6572', tint: '#EEF1F4', fg: '#5B6572' },
  none: { label: 'No sensor', color: '#9AA3B2', tint: '#F2F4F6', fg: '#6B7685' },
};

/* ------------------------------------------------------------------ vehicles in */

export interface TempInput {
  id: string;
  plate: string;
  /** Heavy vehicle (bus, truck…): cooling mileage 4.5 / 5.5 km/L by default, else 9 / 11. */
  heavy: boolean;
  /** 'notrans' → temperature sensor offline, 'ytt' (yet to transmit) → never reported. */
  status?: string | null;
  loc?: string | null;
}

type EvKind = 'reefer' | 'high' | 'low';
/** `deep`: a cold dip's largest drop (°C) instead of 4.5 (15 Dec 2026: past days' dips reach below Frozen's
 *  and Ambient's min too). */
interface Ev { s: number; d: number | null; k: EvKind; deep?: number }
interface HEv { s: number; d: number | null; k: 'hhigh' | 'hlow' }
interface Case {
  p?: ProfileId;
  ev?: Ev[];
  hev?: HEv[];
  reefer?: string;
  one?: boolean;
  noSensor?: boolean;
  offlineFrom?: number;
  noData?: boolean;
  /** Share of a past day the vehicle spends out of range (demo spread, Time in Range Summary). */
  outShare?: number;
}
/** The design's hand-picked cases for vehicles that are reporting, in the design's order. */
const CASES: Case[] = [
  { p: 'frozen', reefer: 'Carrier Supra 750' },
  { p: 'chilled', hev: [{ s: 70, d: 8, k: 'hlow' }], reefer: 'Thermo King T-600' },
  { p: 'pharma', hev: [{ s: 96, d: 9, k: 'hhigh' }], ev: [{ s: 118, d: 7, k: 'reefer' }], reefer: 'Hwasung HT-250', one: true },
  { p: 'frozen', ev: [{ s: 148, d: null, k: 'reefer' }], reefer: 'Carrier Xarios 600' }, // cooling off now
  { p: 'dairy', ev: [{ s: 158, d: null, k: 'low' }], reefer: 'Thermo King V-300' }, // too cold now
  { p: 'chilled', hev: [{ s: 160, d: null, k: 'hhigh' }], reefer: 'Thermo King T-800', one: true }, // too humid now
  // 15 Dec 2026 (the developer's request: demo data in every Temperature Details widget for this vehicle,
  // KSA 4077 in the demo company): dry, too cold, too warm, reefer off (rising past +5 °C over the range =
  // Caution required) and too humid (cargo near its dew point = Dew risk) today
  {
    p: 'dairy',
    ev: [{ s: 62, d: 8, k: 'low' }, { s: 88, d: 9, k: 'high' }, { s: 112, d: 14, k: 'reefer' }],
    hev: [{ s: 45, d: 7, k: 'hlow' }, { s: 140, d: 12, k: 'hhigh' }],
    reefer: 'Carrier Vector 1550',
  },
  { p: 'ambient', hev: [{ s: 150, d: null, k: 'hlow' }], reefer: 'Kingtec KT-380' }, // too dry now
  { p: 'pharma', ev: [{ s: 78, d: 5, k: 'low' }], reefer: 'Carrier Xarios 350' },
  { p: 'frozen', ev: [{ s: 40, d: 6, k: 'high' }], reefer: 'Thermo King SLXi' },
  { noSensor: true }, // no probe fitted
];
/** 15 Dec 2026 (the developer's request: data in every Time in Range band): share of each past day that
 * the reporting vehicle in this order spends out of range, so the fleet spreads over 95–100, 90–95, 80–90,
 * 50–80 and < 50 % in range. Today keeps the design's cases. */
const OUT_SHARE = [0, 0.07, 0.15, 0, 0.32, 0.06, 0.75, 0.13, 0, 0];
/** 15 Dec 2026 (Azeem): the demo vehicles have one probe each. Real devices with 2, 3 or 4 probes show
 *  every probe (the graphs draw a line per probe when `probes` > 1). */
const DEMO_ONE_PROBE = true;
const DEFAULT_REEFERS = ['Thermo King T-600', 'Carrier Xarios 350', 'Thermo King V-300', 'Hwasung HT-150'];

/** Shift a design slot so it keeps its distance before "now". */
const shift = (s: number, now: number) => s - DESIGN_NOW + now;
function caseFor(input: TempInput, order: number, now: number): Case {
  const h = hsh(input.id + input.plate);
  const base: ProfileId = (['frozen', 'chilled', 'pharma', 'dairy'] as const)[h % 4]!;
  if (input.status === 'ytt') return { p: base, noData: true, reefer: DEFAULT_REEFERS[h % 4] };
  if (input.status === 'notrans')
    return { p: base, offlineFrom: Math.max(1, now - 23), reefer: DEFAULT_REEFERS[h % 4] };
  const c = CASES[order];
  if (!c) return { p: base, reefer: DEFAULT_REEFERS[h % 4] };
  if (c.noSensor) return c;
  const outShare = OUT_SHARE[order] ?? 0;
  const mv = <T extends { s: number; d: number | null }>(list: T[] = []) =>
    list
      .map((e) => ({ ...e, s: shift(e.s, now) }))
      .filter((e) => e.s + (e.d ?? SLOTS_PER_DAY) > 0)
      .map((e) => (e.s < 0 ? { ...e, d: e.d == null ? null : e.d + e.s, s: 0 } : e));
  return { ...c, ev: mv(c.ev), hev: mv(c.hev), outShare };
}

/** Caution required (14 Dec 2026, the developer's rule): the reading is more than this many °C outside its
 * range (range 10–15 °C → above 20 °C or below 5 °C). A severity of High range / Low range, not a third side. */
export let CAUTION_MARGIN = 5;

/* ------------------------------------------------------------------ records out */

export interface Run {
  s: number;
  e: number;
  min: number;
  ongoing?: boolean;
  type?: string;
  peak?: number;
  before?: number | null;
  limit?: number;
  start?: string;
  end?: string;
  duration?: string;
  at?: string;
}
export interface TempEvent extends Run {
  kind: 'high' | 'low' | 'reefer' | 'offline';
}
export interface TempStats {
  readings: number;
  min: number | null;
  max: number | null;
  avg: number | null;
  inRangePct: number | null;
  outMin: number;
  reeferOffMin: number;
  mkt: number | null;
}
export interface HumRange { min: number; max: number; defMin: number; defMax: number }
export interface HumStats { min: number | null; max: number | null; avg: number | null; inRangePct: number | null; outMin: number }
export interface TempRecord {
  hasSensor: true;
  id: string;
  plate: string;
  day: number;
  noData: boolean;
  offline: boolean;
  profile: Profile;
  nowIdx: number;
  last: number;
  series: (number | null)[];
  series2: (number | null)[];
  hum: (number | null)[];
  reefer: (number | null)[];
  t1: number | null;
  t2: number | null;
  humNow: number | null;
  reeferNow: number | null;
  lastAt: string | null;
  lastT1: number | null;
  state: TempState;
  color: string;
  text: string;
  exc: Run[];
  reeferOff: Run[];
  /** Stretches more than CAUTION_MARGIN °C outside the range (type high / low). */
  caution: Run[];
  /** The latest reading is more than CAUTION_MARGIN °C outside the range. */
  cautionNow: boolean;
  events: TempEvent[];
  stats: TempStats;
  reeferUnit: string;
  probes: number;
  sensorId: string;
  sensorModel: string;
  battery: number;
  calibration: 'Due' | 'Calibrated';
  humRange: HumRange;
  hExc: Run[];
  hState: 'ok' | 'high' | 'low' | 'off';
  dewNow: number | null;
  /** Dew point per reading (°C, 15 Dec 2026), from probe 1 and the humidity of the same moment. */
  dew: (number | null)[];
  /** Latest reading's gap to its dew point (°C): under DEW_GAP = condensation risk, 0 or less = condensation. */
  dewGapNow: number | null;
  /** Condensation-risk stretches (cargo within DEW_GAP of its dew point): gaps under 1 h merged, at
   *  least 30 min long. `peak` = smallest gap; `type` 'wet' when it reached 0, else 'risk'. */
  dewRisk: Run[];
  humStats: HumStats;
  /** Every probe (only when the vehicle has 2–4), main probe included. */
  probeList: ProbeInfo[];
}
/** One probe of a vehicle with 2–4 probes (29 Dec 2026, P-0152): its own range, readings and excursions. */
export interface ProbeInfo {
  n: number;
  name: string;
  main: boolean;
  /** its own range (a cargo profile or typed), false = the vehicle's range */
  own: boolean;
  profile: Profile;
  series: (number | null)[];
  now: number | null;
  state: TempState;
  exc: Run[];
}
export interface NoTempSensor {
  hasSensor: false;
  id: string;
  plate: string;
  day: number;
  state: 'none';
  color: string;
  text: string;
  exc: Run[];
  reeferOff: Run[];
  events: TempEvent[];
  hExc: Run[];
}
export type TempRec = TempRecord | NoTempSensor;

function runs<T>(arr: T[], test: (x: T, i: number) => boolean): Run[] {
  const out: Run[] = [];
  let cur: Run | null = null;
  arr.forEach((x, i) => {
    if (test(x, i)) {
      if (!cur) cur = { s: i, e: i, min: 0 };
      else cur.e = i;
    } else if (cur) {
      out.push(cur);
      cur = null;
    }
  });
  if (cur) {
    (cur as Run).ongoing = true;
    out.push(cur);
  }
  out.forEach((x) => (x.min = (x.e - x.s + 1) * SLOT));
  return out;
}
const peakOf = (k: EvKind, n: number, deep?: number) =>
  k === 'reefer' ? Math.min(14, 0.95 * n) : k === 'high' ? Math.min(6, 1.3 * n) : deep ? -Math.min(deep, 1.1 * n) : -Math.min(4.5, 0.75 * n);

/** 15 Dec 2026 (Azeem: the worst vehicle's Time in Range was red on every day): a vehicle with a large
 *  out-of-range share keeps it on Yesterday (the cards' default period, so the < 50 % band keeps data), and
 *  the days before follow this pattern: good, amber and red days mixed. */
const VARY_SHARE = [0.04, 0.3, 0.1, 0.6, 0.02, 0.18, 0.45, 0.07, 0.25, 0.12, 0.7, 0.05];
function dayEvents(key: string, day: number, outShare = 0): Ev[] {
  if (outShare >= 0.5 && day >= 2) outShare = VARY_SHARE[(day - 2) % VARY_SHARE.length]!;
  const r = rng(hsh(key + 'd' + day));
  const ev: Ev[] = [];
  const n = 1 + Math.floor(r() * 3);
  for (let j = 0; j < n; j++) {
    r();
    r();
  }
  if (r() < 0.28) ev.push({ s: 60 + Math.floor(r() * 200), d: 4 + Math.floor(r() * 6), k: r() < 0.5 ? 'reefer' : 'high' });
  // 15 Dec 2026 (Azeem: Top 10 Temperature Excursion › Low needs data): a cold dip on 40 % of past days (was 12 %), up to 9 slots long.
  if (r() < 0.4) ev.push({ s: 60 + Math.floor(r() * 200), d: 4 + Math.floor(r() * 6), k: 'low', deep: 9 });
  if (outShare > 0) {
    // two long warm excursions adding up to about outShare of the day (±15 %); warm because a cold swing
    // (max −4.5 °C) never leaves a wide range such as Frozen's −25…−15 °C
    const q = rng(hsh(key + 'o' + day));
    const total = Math.round(outShare * SLOTS_PER_DAY * (0.85 + q() * 0.3));
    const d1 = Math.round(total / 2);
    const s1 = 4 + Math.floor(q() * 10);
    const s2 = s1 + d1 + 6 + Math.floor(q() * 10);
    ev.length = 0;
    const d2 = Math.min(total - d1, SLOTS_PER_DAY - 2 - s2);
    ev.push({ s: s1, d: d1, k: 'high' }, { s: s2, d: d2, k: 'high' });
    // and on about half the days a short cold dip after them, so these vehicles go below min too
    const s3 = s2 + d2 + 14;
    if (q() < 0.5 && s3 + 10 < SLOTS_PER_DAY) ev.push({ s: s3, d: 6 + Math.floor(q() * 4), k: 'low', deep: 9 });
  }
  return ev;
}
function hDayEvents(key: string, day: number): HEv[] {
  const r = rng(hsh(key + 'h' + day));
  const ev: HEv[] = [];
  if (r() < 0.16) ev.push({ s: 60 + Math.floor(r() * 200), d: 4 + Math.floor(r() * 6), k: 'hhigh' });
  if (r() < 0.09) ev.push({ s: 60 + Math.floor(r() * 200), d: 4 + Math.floor(r() * 5), k: 'hlow' });
  return ev;
}

/* ------------------------------------------------------------------ settings kept in the browser */

export const TEMP_SETTINGS_EVENT = 'iotify-temp-settings';

/* ------------------------------------------------------------------ setup from Manage (Neon) */

/** A vehicle's temperature setup (Manage › Temperature Setup, gps.vehicle_temp_settings), 16 Dec 2026.
 *  The profile already carries the vehicle's own range when it has one. A vehicle without a setup keeps
 *  its demo profile. */
export interface TempSetup {
  profile?: Profile;
  humMin?: number | null;
  humMax?: number | null;
  probes?: number;
  sensorModel?: string | null;
  sensorId?: string | null;
  calibrationDue?: string | null;
  reefer?: string | null;
  fuelLph?: number | null;
  /** Manage › Vehicle "Temperature sensor installed" (22 Dec 2026): false → no sensor on every temperature
   *  screen, true → a sensor vehicle; undefined → the demo decides. */
  sensor?: boolean;
  /** km/L with the reefer on / off (Temperature Setup, 22 Dec 2026) */
  mileageOn?: number | null;
  mileageOff?: number | null;
  /** 29 Dec 2026 (P-0152): per probe (index 0 = probe 1) its own range, null = the vehicle's profile */
  probeRanges?: (Profile | null)[];
  probeNames?: string[];
  /** 1-based; the probe whose reading is "the cargo temperature" */
  mainProbe?: number;
}
/** The company's temperature rules (Manage › Temperature Setup › Temperature rules, gps.temp_rules). */
export interface TempRules {
  caution: number;
  dewGap: number;
  dewMin: number;
  target: number;
  offlineAfter: number;
}
export const TEMP_RULE_DEFAULTS: TempRules = { caution: 5, dewGap: 2, dewMin: 30, target: 80, offlineAfter: 30 };
let SETUPS = new Map<string, TempSetup>();
export let TEMP_RULES: TempRules = { ...TEMP_RULE_DEFAULTS };
/** Called by useTempSetupSync when the company's setup is read from Neon: every temperature screen rebuilds. */
export function setTempSetup(setups: Map<string, TempSetup>, rules: TempRules) {
  SETUPS = setups;
  TEMP_RULES = rules;
  CAUTION_MARGIN = rules.caution;
  DEW_GAP = rules.dewGap;
  window.dispatchEvent(new Event(TEMP_SETTINGS_EVENT));
}
export const tempSetupOf = (id: string): TempSetup | undefined => SETUPS.get(id);
const COOL_KEY = 'iotify-temp-cool-v1';
const HUM_KEY = 'iotify-temp-hum-v1';
type Store = Record<string, Record<string, number | null>>;
const load = (k: string): Store => {
  try {
    return JSON.parse(localStorage.getItem(k) || '{}') || {};
  } catch {
    return {};
  }
};
const store = (k: string, id: string, field: string, val: string | number | null) => {
  const all = load(k);
  const m = all[id] || {};
  m[field] = val === '' || val == null || Number.isNaN(Number(val)) ? null : Number(val);
  all[id] = m;
  try {
    localStorage.setItem(k, JSON.stringify(all));
  } catch {
    /* storage blocked: kept for this page only */
  }
  window.dispatchEvent(new Event(TEMP_SETTINGS_EVENT));
};
const own = (k: string, id: string, field: string) => {
  const x = (load(k)[id] || {})[field];
  return x != null && !Number.isNaN(Number(x)) ? Number(x) : null;
};
export type CoolField = 'use' | 'onBelow' | 'budget' | 'mOn' | 'mOff';
export const coolOwn = (id: string, f: CoolField) => own(COOL_KEY, id, f);
export const saveCool = (id: string, f: CoolField, val: string | number | null) => store(COOL_KEY, id, f, val);
export const humOwn = (id: string, f: 'min' | 'max') => own(HUM_KEY, id, f);
export const saveHum = (id: string, f: 'min' | 'max', val: string | number | null) => store(HUM_KEY, id, f, val);
/** Re-renders when a temperature setting changes (this tab or another). */
export function useTempSettingsVersion() {
  const [v, setV] = useState(0);
  useEffect(() => {
    const on = () => setV((x) => x + 1);
    const onStorage = (e: StorageEvent) => {
      if (e.key === COOL_KEY || e.key === HUM_KEY) on();
    };
    window.addEventListener(TEMP_SETTINGS_EVENT, on);
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener(TEMP_SETTINGS_EVENT, on);
      window.removeEventListener('storage', onStorage);
    };
  }, []);
  return v;
}
export const REEFER_USE_DEFAULT = 2.0;

/* ------------------------------------------------------------------ the fleet */

export type TempAlertType =
  | 'High Temperature'
  | 'Low Temperature'
  | 'High Humidity'
  | 'Low Humidity'
  | 'Cooling Off'
  | 'Condensation Risk'
  | 'Temp Sensor Offline';
export interface TempAlert {
  id: string;
  plate: string;
  type: TempAlertType;
  /** Slot of the alert. */
  i: number;
  time: string;
  ev: Run | TempEvent;
  loc: string;
  sev: 'High' | 'Medium';
  profile: Profile;
  /** P-0152: a High / Low Temperature of a probe that is not the main one (number and name) */
  probe?: { n: number; name: string };
}
export const ALERT_META: Record<TempAlertType, { sev: 'High' | 'Medium'; color: string; tint: string; icon: string }> = {
  'High Temperature': { sev: 'High', color: '#C3161A', tint: '#FDECEC', icon: '<path d="M14 4v10.54a4 4 0 1 1-4 0V4a2 2 0 0 1 4 0Z"/><path d="M19 10V4M16 7l3-3 3 3"/>' },
  'Low Temperature': { sev: 'High', color: '#025EFE', tint: '#E8F1FF', icon: '<path d="M14 4v10.54a4 4 0 1 1-4 0V4a2 2 0 0 1 4 0Z"/><path d="M19 4v6M16 7l3 3 3-3"/>' },
  'High Humidity': { sev: 'Medium', color: '#0E7C86', tint: '#E3F5F6', icon: '<path d="M10 3.5S4.5 9.2 4.5 13.5a5.5 5.5 0 0 0 11 0C15.5 9.2 10 3.5 10 3.5Z"/><path d="M19.5 11V3.5M16.8 6.2l2.7-2.7 2.7 2.7"/>' },
  'Low Humidity': { sev: 'Medium', color: '#C27803', tint: '#FFF4E0', icon: '<path d="M10 3.5S4.5 9.2 4.5 13.5a5.5 5.5 0 0 0 11 0C15.5 9.2 10 3.5 10 3.5Z"/><path d="M19.5 3.5V11M16.8 8.3l2.7 2.7 2.7-2.7"/>' },
  'Cooling Off': { sev: 'High', color: '#7C4DFF', tint: '#F4ECFD', icon: '<path d="M12 2v10"/><path d="M18.4 6.6a9 9 0 1 1-12.77.04"/>' },
  // 15 Dec 2026: cargo within DEW_GAP °C of its dew point for 30 min or more (water may form on it).
  'Condensation Risk': { sev: 'Medium', color: '#D97706', tint: '#FEF3C7', icon: '<path d="M12 3S6 9.5 6 14a6 6 0 0 0 12 0c0-4.5-6-11-6-11Z"/><path d="M9.5 15.5a2.5 2.5 0 0 0 2.5 2"/><path d="M3 21h18"/>' },
  'Temp Sensor Offline': { sev: 'Medium', color: '#5B6572', tint: '#EEF1F4', icon: '<path d="m2 2 20 20"/><path d="M8.5 16.5a5 5 0 0 1 7 0"/><path d="M2 8.82a15 15 0 0 1 4.17-2.65"/><path d="M10.66 5c4.01-.36 8.14.9 11.34 3.76"/><path d="M16.85 11.25a10 10 0 0 1 2.22 1.68"/><path d="M5 13a10 10 0 0 1 5.24-2.76"/><path d="M12 20h.01"/>' },
};

export interface CoolSet {
  onBelow: number;
  budget: number;
  budgetOwn: boolean;
  mOn: number;
  mOff: number;
  /** both mileages set in Temperature Setup (on lower than off): the reefer fuel is counted from the km */
  mileageOwn: boolean;
  use: number;
  useOwn: boolean;
}

export interface TempFleet {
  /** Vehicles in the order the dashboard lists them. */
  inputs: TempInput[];
  /** Today's slot on the company clock. */
  now: number;
  get: (id: string, day?: number) => TempRec;
  /** Today's temperature and humidity alerts, newest first. */
  alerts: () => TempAlert[];
  humRange: (id: string) => HumRange;
  /** The cooling settings of a vehicle; `rate` = its fuel price per litre. */
  cool: (id: string, rate: number) => CoolSet;
}

/**
 * Builds the fleet's temperature records. `version` only invalidates the caches after a setting
 * changed (useTempSettingsVersion).
 */
export function fleetTemp(inputs: TempInput[], now: number = nowSlot(), version = 0): TempFleet {
  void version; // only part of the callers' cache keys
  const byId = new Map(inputs.map((v) => [v.id, v] as const));
  const ordered = [...inputs].sort((a, b) => Number(a.id) - Number(b.id) || a.id.localeCompare(b.id));
  const cases = new Map<string, Case>();
  let order = 0;
  for (const v of ordered) {
    const reporting = v.status !== 'ytt' && v.status !== 'notrans';
    cases.set(v.id, caseFor(v, reporting ? order : -1, now));
    if (reporting) order++;
  }
  const cache = new Map<string, TempRec>();

  const humRange = (id: string): HumRange => {
    const c = cases.get(id);
    const su = SETUPS.get(id);
    const p = su?.profile ?? PROFILES[c?.p ?? 'chilled'];
    const lo = su?.humMin ?? humOwn(id, 'min');
    const hi = su?.humMax ?? humOwn(id, 'max');
    return { min: lo ?? p.hMin, max: hi ?? p.hMax, defMin: p.hMin, defMax: p.hMax };
  };

  const get = (id: string, day = 0): TempRec => {
    const key = id + ':' + day;
    const hit = cache.get(key);
    if (hit) return hit;
    const v = byId.get(id) ?? { id, plate: id, heavy: false };
    const sp = cases.get(id) ?? caseFor(v, -1, now);
    const sens = SETUPS.get(id)?.sensor;
    if (sens === false || (sp.noSensor && sens !== true)) {
      const rec: NoTempSensor = { hasSensor: false, id, plate: v.plate, day, state: 'none', color: STATES.none.color, text: 'No sensor', exc: [], reeferOff: [], events: [], hExc: [] };
      cache.set(key, rec);
      return rec;
    }
    const su = SETUPS.get(id);
    const probes = su?.probes ?? (DEMO_ONE_PROBE || sp.one ? 1 : 2);
    // 29 Dec 2026 (P-0152): the vehicle's figures follow its main probe, measured against that probe's own
    // range when it has one (else the vehicle's profile)
    const mainIdx = Math.min(Math.max(su?.mainProbe ?? 1, 1), probes) - 1;
    const vehProfile = su?.profile ?? PROFILES[sp.p ?? 'chilled'];
    const rangeOf = (k: number) => (probes > 1 ? su?.probeRanges?.[k] : null) ?? vehProfile;
    const p = rangeOf(mainIdx);
    const h = hsh(v.id + v.plate);
    const seed = v.plate + ':' + day;
    const r = rng(hsh(seed + p.id));
    const last = day === 0 ? now : SLOTS_PER_DAY - 1;
    const noData = !!sp.noData;
    const ndFrom = day === 0 && sp.offlineFrom != null ? sp.offlineFrom : null;
    const evs: Ev[] = noData ? [] : day === 0 ? sp.ev ?? [] : dayEvents(v.plate, day, sp.outShare);
    const hevs: HEv[] = noData ? [] : day === 0 ? sp.hev ?? [] : hDayEvents(v.plate, day);
    const T1: (number | null)[] = [];
    const T2: (number | null)[] = [];
    const H: (number | null)[] = [];
    const REEF: (number | null)[] = [];
    /** the events' warming / cooling per slot, shared by every probe of the vehicle (P-0152) */
    const OFF: (number | null)[] = [];
    let drift = 0;
    let hdrift = 0;
    // 15 Dec 2026 (Azeem: the fleet graphs were a straight line): each past day the whole fleet runs a
    // little warmer or cooler (±1.4 °C) and more or less humid (±6 %), the same for every vehicle, so the
    // daily fleet averages go up and down. Today keeps the design's cases.
    const wx = rng(hsh('fleet-weather|' + day));
    const wxT = day === 0 ? 0 : (wx() - 0.5) * 2.8;
    const wxH = day === 0 ? 0 : (wx() - 0.5) * 12;
    const rh = rng(hsh(seed + 'hum'));
    for (let i = 0; i <= last; i++) {
      if (noData || (ndFrom != null && i >= ndFrom)) {
        T1.push(null); T2.push(null); H.push(null); REEF.push(null); OFF.push(null);
        continue;
      }
      drift = drift * 0.92 + (r() - 0.5) * 0.22;
      let off = 0;
      let reef = 1;
      for (const e of evs) {
        const end = e.d == null ? Infinity : e.s + e.d;
        if (i >= e.s && i < end) {
          const k = i - e.s + 1;
          if (e.k === 'reefer') reef = 0;
          off += peakOf(e.k, k, e.deep);
        } else if (i >= end && i < end + 10) off += peakOf(e.k, e.d ?? 0, e.deep) * Math.exp(-(i - end + 1) / 2.2);
      }
      const t1 = p.set + wxT + drift + (r() - 0.5) * 0.45 + off;
      T1.push(r1(t1));
      OFF.push(wxT + off);
      // the second probe's value is still drawn (keeps the random stream), but the demo shows one probe only
      const t2v = sp.one ? null : r1(t1 + 0.5 + (r() - 0.5) * 0.4 + off * 0.12);
      T2.push(probes < 2 ? null : (t2v ?? r1(t1 + 0.5 + off * 0.12)));
      r(); // keeps the temperature random stream as in the design
      hdrift = hdrift * 0.95 + (rh() - 0.5) * 0.4;
      let hoff = 0;
      for (const e of hevs) {
        const end = e.d == null ? Infinity : e.s + e.d;
        const sg = e.k === 'hhigh' ? 1 : -1;
        if (i >= e.s && i < end) hoff += sg * Math.min(18, 2.4 * (i - e.s + 1));
        else if (i >= end && i < end + 10) hoff += sg * Math.min(18, 2.4 * (e.d ?? 0)) * Math.exp(-(i - end + 1) / 2.5);
      }
      H.push(Math.round(Math.max(5, Math.min(99, p.hBase + wxH + 2.2 * Math.sin(i / 23 + (h % 7)) + hdrift + (rh() - 0.5) * 1.2 + hoff + (reef === 0 ? 3 : 0)))));
      REEF.push(reef);
    }
    // Every probe of a vehicle with 2–4 probes (P-0152): the main probe is T1; the others follow the same
    // events around their own range's set point, with their own drift (their own random stream, so T1 and
    // the vehicle's figures stay as before)
    const probeExc = (series: (number | null)[], pr: Profile) => {
      const list = runs(series, (t) => t != null && (t > pr.max || t < pr.min));
      list.forEach((x) => {
        const seg = series.slice(x.s, x.e + 1) as number[];
        x.type = (series[x.s] as number) > pr.max ? 'high' : 'low';
        x.peak = x.type === 'high' ? Math.max(...seg) : Math.min(...seg);
        x.before = series[Math.max(0, x.s - 1)];
        x.limit = x.type === 'high' ? pr.max : pr.min;
        x.ongoing = !!x.ongoing && x.e === last;
      });
      return list;
    };
    const probeSeries = (k: number): (number | null)[] => {
      if (k === mainIdx) return T1;
      const pr = rangeOf(k);
      const q = rng(hsh(seed + 'probe' + k));
      const bias = (q() - 0.5) * 0.6;
      let dr = 0;
      return OFF.map((o) => {
        if (o == null) return null;
        dr = dr * 0.9 + (q() - 0.5) * 0.25;
        return r1(pr.set + bias + dr + (q() - 0.5) * 0.4 + o * 0.85);
      });
    };
    const pSeries = probes > 1 ? Array.from({ length: probes }, (_, k) => probeSeries(k)) : [];
    if (probes > 1) {
      // the graphs' second line: the first probe that is not the main one
      const second = pSeries[mainIdx === 0 ? 1 : 0]!;
      T2.splice(0, T2.length, ...second);
    }
    const exc = runs(T1, (t) => t != null && (t > p.max || t < p.min));
    exc.forEach((x) => {
      const seg = T1.slice(x.s, x.e + 1) as number[];
      x.type = (T1[x.s] as number) > p.max ? 'high' : 'low';
      x.peak = x.type === 'high' ? Math.max(...seg) : Math.min(...seg);
      x.before = T1[Math.max(0, x.s - 1)];
      x.limit = x.type === 'high' ? p.max : p.min;
      x.ongoing = !!x.ongoing && x.e === last;
    });
    const reeferOff = runs(REEF, (d) => d === 0);
    reeferOff.forEach((x) => {
      x.before = T1[Math.max(0, x.s - 1)];
      x.peak = Math.max(...(T1.slice(x.s, x.e + 1).filter((t) => t != null) as number[]));
      x.ongoing = !!x.ongoing && x.e === last;
    });
    const caution = runs(T1, (t) => t != null && (t > p.max + CAUTION_MARGIN || t < p.min - CAUTION_MARGIN));
    caution.forEach((x) => {
      x.type = (T1[x.s] as number) > p.max ? 'high' : 'low';
      x.ongoing = !!x.ongoing && x.e === last;
    });
    // Dew point and condensation risk (15 Dec 2026).
    const DEW = T1.map((v, i) => dewPoint(v, H[i]));
    const gapAt = (i: number) => {
      const a = T1[i];
      const b = DEW[i];
      return a != null && b != null ? a - b : null;
    };
    const dewRisk: Run[] = [];
    {
      const raw = runs(DEW, (_x, i) => {
        const gp = gapAt(i);
        return gp != null && gp < DEW_GAP;
      });
      for (const x of raw) {
        const prev = dewRisk[dewRisk.length - 1];
        if (prev && x.s - prev.e <= 12) {
          prev.e = x.e;
          prev.ongoing = x.ongoing;
        } else dewRisk.push({ ...x });
      }
      for (let k = dewRisk.length - 1; k >= 0; k--) {
        const x = dewRisk[k]!;
        x.min = (x.e - x.s + 1) * SLOT;
        if ((x.e - x.s + 1) * SLOT < TEMP_RULES.dewMin && !x.ongoing) {
          dewRisk.splice(k, 1);
          continue;
        }
        let low = Infinity;
        for (let i = x.s; i <= x.e; i++) {
          const gp = gapAt(i);
          if (gp != null && gp < low) low = gp;
        }
        x.peak = low === Infinity ? undefined : r1(low);
        x.type = low <= 0 ? 'wet' : 'risk';
        x.ongoing = !!x.ongoing && x.e === last;
      }
    }
    const HR = humRange(id);
    const hExc = runs(H, (x) => x != null && (x > HR.max || x < HR.min)).filter((x) => x.e > x.s || x.ongoing);
    const vals = T1.filter((t): t is number => t != null);
    let lastIdx: number | null = null;
    for (let i = T1.length - 1; i >= 0; i--) if (T1[i] != null) { lastIdx = i; break; }
    const offline = !noData && day === 0 && ndFrom != null;
    const t1 = offline || noData ? null : T1[last] ?? null;
    const t2 = offline || noData ? null : T2[last] ?? null;
    const probeList: ProbeInfo[] = pSeries.map((series, k) => {
      const pr = rangeOf(k);
      const now = offline || noData ? null : series[last] ?? null;
      return {
        n: k + 1,
        name: su?.probeNames?.[k]?.trim() || '',
        main: k === mainIdx,
        own: !!su?.probeRanges?.[k],
        profile: pr,
        series,
        now,
        state: now == null ? 'off' : now > pr.max ? 'high' : now < pr.min ? 'low' : 'ok',
        exc: k === mainIdx ? [] : probeExc(series, pr),
      };
    });
    const mainState: TempState = noData || offline ? 'off' : (t1 as number) > p.max ? 'high' : (t1 as number) < p.min ? 'low' : 'ok';
    // P-0152: one probe out of its range puts the vehicle out of range too
    const state: TempState = mainState === 'ok' ? probeList.find((x) => x.state === 'high' || x.state === 'low')?.state ?? 'ok' : mainState;
    const inR = vals.filter((t) => t >= p.min && t <= p.max).length;
    const mkt = vals.length
      ? (() => {
          const s = vals.reduce((a, t) => a + Math.exp(-10000 / (t + 273.15)), 0) / vals.length;
          return r1(10000 / -Math.log(s) - 273.15);
        })()
      : null;
    const at = v.loc || '';
    const decorate = (x: Run) => {
      x.start = hhmm(x.s);
      x.end = x.ongoing ? 'Ongoing' : hhmm(x.e + 1);
      x.duration = fmtDur(x.min);
      x.at = at;
    };
    hExc.forEach((x) => {
      const seg = H.slice(x.s, x.e + 1) as number[];
      x.type = (H[x.s] as number) > HR.max ? 'hhigh' : 'hlow';
      x.peak = x.type === 'hhigh' ? Math.max(...seg) : Math.min(...seg);
      x.before = H[Math.max(0, x.s - 1)];
      x.limit = x.type === 'hhigh' ? HR.max : HR.min;
      x.ongoing = !!x.ongoing && x.e === last;
      decorate(x);
    });
    const events: TempEvent[] = [];
    exc.forEach((x) => events.push({ ...x, kind: x.type as 'high' | 'low' }));
    reeferOff.forEach((x) => events.push({ ...x, kind: 'reefer' }));
    if (offline && ndFrom != null)
      events.push({ kind: 'offline', s: ndFrom, e: last, min: (last - ndFrom) * SLOT, before: T1[ndFrom - 1] ?? null, ongoing: true });
    events.forEach(decorate);
    events.sort((a, b) => a.s - b.s);
    const humNow = offline || noData ? null : H[last] ?? null;
    const hv = H.filter((x): x is number => x != null);
    const hIn = hv.filter((x) => x >= HR.min && x <= HR.max).length;
    const rec: TempRecord = {
      hasSensor: true,
      id,
      plate: v.plate,
      day,
      noData,
      offline,
      profile: p,
      nowIdx: now,
      last,
      series: T1,
      series2: T2,
      hum: H,
      reefer: REEF,
      t1,
      t2,
      humNow,
      reeferNow: offline || noData ? null : REEF[last] ?? null,
      caution,
      cautionNow: t1 != null && (t1 > p.max + CAUTION_MARGIN || t1 < p.min - CAUTION_MARGIN),
      lastAt: lastIdx == null ? null : hhmm(lastIdx),
      lastT1: lastIdx == null ? null : T1[lastIdx] ?? null,
      state,
      color: STATES[state].color,
      text: noData ? '—' : offline ? 'Offline' : fmtT(t1),
      exc,
      reeferOff,
      events,
      stats: {
        readings: vals.length,
        min: vals.length ? Math.min(...vals) : null,
        max: vals.length ? Math.max(...vals) : null,
        avg: vals.length ? r1(vals.reduce((a, b) => a + b, 0) / vals.length) : null,
        inRangePct: vals.length ? r1((inR / vals.length) * 100) : null,
        outMin: exc.reduce((a, x) => a + x.min, 0),
        reeferOffMin: reeferOff.reduce((a, x) => a + x.min, 0),
        mkt,
      },
      reeferUnit: su?.reefer || (sp.reefer ?? 'Thermo King T-600'),
      probes,
      sensorId: su?.sensorId || 'TS-' + (34400 + (h % 500)),
      sensorModel: su?.sensorModel || (probes < 2 ? 'EIT-TS200 Wireless BLE' : 'EIT-TS200 + EIT-TP100 probe'),
      battery: 100 - (h % 37),
      calibration: su?.calibrationDue
        ? su.calibrationDue < new Date().toISOString().slice(0, 10) ? 'Due' : 'Calibrated'
        : h % 5 === 0 ? 'Due' : 'Calibrated',
      humRange: HR,
      hExc,
      hState: humNow == null ? 'off' : humNow > HR.max ? 'high' : humNow < HR.min ? 'low' : 'ok',
      dewNow: dewPoint(t1, humNow),
      dew: DEW,
      dewGapNow: (() => {
        const d = dewPoint(t1, humNow);
        return t1 != null && d != null ? r1(t1 - d) : null;
      })(),
      dewRisk,
      probeList,
      humStats: {
        min: hv.length ? Math.min(...hv) : null,
        max: hv.length ? Math.max(...hv) : null,
        avg: hv.length ? Math.round(hv.reduce((a, b) => a + b, 0) / hv.length) : null,
        inRangePct: hv.length ? r1((hIn / hv.length) * 100) : null,
        outMin: hExc.reduce((a, x) => a + x.min, 0),
      },
    };
    cache.set(key, rec);
    return rec;
  };

  let alertCache: TempAlert[] | null = null;
  const alerts = () => {
    if (alertCache) return alertCache;
    const out: TempAlert[] = [];
    for (const v of inputs) {
      const t = get(v.id);
      if (!t.hasSensor) continue;
      const sec = (i: number) => pad((hsh(v.plate + i) % 50) + 5);
      const add = (type: TempAlertType, i: number, ev: Run | TempEvent) =>
        out.push({ id: v.id, plate: v.plate, type, i, time: hhmm(i) + ':' + sec(i), ev, loc: v.loc || '', sev: ALERT_META[type].sev, profile: t.profile });
      t.exc.forEach((x) => add(x.type === 'high' ? 'High Temperature' : 'Low Temperature', x.s, x));
      // P-0152 ("Any probe"): every other probe against its own range
      for (const pi of t.probeList)
        pi.exc.forEach((x) => {
          add(x.type === 'high' ? 'High Temperature' : 'Low Temperature', x.s, x);
          out[out.length - 1]!.probe = { n: pi.n, name: pi.name };
          out[out.length - 1]!.profile = pi.profile;
        });
      t.reeferOff.forEach((x) => add('Cooling Off', x.s, x));
      t.hExc.forEach((x) => add(x.type === 'hhigh' ? 'High Humidity' : 'Low Humidity', x.s + 2, x));
      t.dewRisk.forEach((x) => add('Condensation Risk', x.s + 1, x));
      t.events.filter((x) => x.kind === 'offline').forEach((x) => add('Temp Sensor Offline', x.s + 3, x));
    }
    out.sort((a, b) => b.i - a.i);
    alertCache = out;
    return out;
  };

  const cool = (id: string, rate: number): CoolSet => {
    const v = byId.get(id);
    const heavy = !!v?.heavy;
    const t = get(id);
    const p = t.hasSensor ? t.profile : null;
    const hb = hsh(v?.plate ?? id); // demo: each vehicle gets its own default budget
    const use = SETUPS.get(id)?.fuelLph ?? coolOwn(id, 'use');
    const useRate = use != null && use > 0 ? use : REEFER_USE_DEFAULT;
    const pos = (k: CoolField) => {
      const x = coolOwn(id, k);
      return x != null && x > 0 ? x : null;
    };
    const onBelowOwn = coolOwn(id, 'onBelow');
    const estimate = 4700 * (heavy ? 1 / 4.5 - 1 / 5.5 : 1 / 9 - 1 / 11);
    const budget = Math.max(50, Math.round((estimate * (rate || 1.7) * (0.85 + (hb % 9) * 0.05)) / 50) * 50);
    return {
      onBelow: onBelowOwn ?? (p ? p.max + 4 : 10),
      budget: pos('budget') ?? budget,
      budgetOwn: pos('budget') != null,
      mOn: SETUPS.get(id)?.mileageOn ?? pos('mOn') ?? (heavy ? 4.5 : 9),
      mOff: SETUPS.get(id)?.mileageOff ?? pos('mOff') ?? (heavy ? 5.5 : 11),
      mileageOwn: SETUPS.get(id)?.mileageOn != null && SETUPS.get(id)?.mileageOff != null && SETUPS.get(id)!.mileageOn! < SETUPS.get(id)!.mileageOff!,
      use: useRate,
      useOwn: use != null && use > 0,
    };
  };

  return { inputs, now, get, alerts, humRange, cool };
}

/* ------------------------------------------------------------------ chart */

export interface ChartOpts {
  w?: number;
  h?: number;
  data: (number | null)[];
  data2?: (number | null)[];
  from?: number;
  to?: number;
  band?: { min: number; max: number } | null;
  /** Colour the line by the band (15 Dec 2026): above max in the Max line's red, below min in the Min
   *  line's blue, the colour changing exactly where the line crosses the limit. Needs `band`. */
  zones?: boolean;
  shade?: { s: number; e: number; color?: string }[];
  marks?: { i: number; color: string }[];
  /** Dew point per reading (°C, 15 Dec 2026): a dotted line, orange where `data` is within DEW_GAP of it. */
  dew?: (number | null)[];
  cursor?: number | null;
  /** '%' for humidity (axis in whole %), default °C. */
  unit?: '%' | '°C';
  /** Line colour (default the design's teal). */
  color?: string;
  /** Text when there is nothing to draw. */
  empty?: string;
  /** The band's line labels (default "Max" / "Min"), for the language shown. */
  maxLabel?: string;
  minLabel?: string;
  /** One label per point instead of the hours of a day (15 Dec 2026: the Dashboard's fleet graphs, one
   *  point per day); at most about 8 are written, evenly spread, the last always. Also draws a dot per point. */
  xLabels?: string[];
  /** Smallest value span of the axis (15 Dec 2026), so a nearly flat average is not blown up to fill the chart. */
  minSpan?: number;
  /** Smooth wave line instead of straight segments, and no point dots (15 Dec 2026, Azeem: the Dashboard's fleet graphs). */
  smooth?: boolean;
}
/** Line colours above max / below min when `zones` is on (the Max / Min line colours). */
export const ZONE_HIGH = '#E5191C';
export const ZONE_LOW = '#025EFE';
/** The design's line chart (EIT_TEMP_CHART) as an SVG string, with the allowed band. */
export function tempChart(o: ChartOpts): string {
  const W = o.w || 760;
  const Hh = o.h || 220;
  const ml = 40;
  const mr = 12;
  const mt = 12;
  const mb = 24;
  const s0 = o.from || 0;
  const s1 = o.to != null ? o.to : o.data.length - 1;
  const n = Math.max(1, s1 - s0);
  const pct = o.unit === '%';
  const vals = ([] as (number | null)[])
    .concat(o.data.slice(s0, s1 + 1), (o.data2 || []).slice(s0, s1 + 1), (o.dew || []).slice(s0, s1 + 1))
    .filter((x): x is number => x != null);
  if (o.band) vals.push(o.band.min, o.band.max);
  let lo = vals.length ? Math.min(...vals) : 0;
  let hi = vals.length ? Math.max(...vals) : 1;
  if (o.minSpan && hi - lo < o.minSpan) {
    const mid = (hi + lo) / 2;
    lo = mid - o.minSpan / 2;
    hi = mid + o.minSpan / 2;
  }
  const pv = (hi - lo) * 0.14 || 1;
  lo -= pv;
  hi += pv;
  if (pct) {
    lo = Math.max(0, Math.floor(lo));
    hi = Math.min(100, Math.ceil(hi));
  }
  const X = (i: number) => ml + ((i - s0) / n) * (W - ml - mr);
  const Y = (v: number) => mt + ((hi - v) / (hi - lo)) * (Hh - mt - mb);
  const unit = o.unit || '°C';
  let g = '';
  for (let k = 0; k <= 4; k++) {
    const v = lo + ((hi - lo) * k) / 4;
    const y = Y(v);
    g += `<line x1="${ml}" x2="${W - mr}" y1="${y}" y2="${y}" stroke="#EEF0F2"/><text x="${ml - 6}" y="${y + 3.5}" font-size="10" fill="#8A97A5" text-anchor="end">${pct ? Math.round(v) + '%' : r1(v) + '°'}</text>`;
  }
  if (o.xLabels) {
    const every = Math.max(1, Math.ceil((s1 - s0 + 1) / 8));
    for (let i = s0; i <= s1; i++) {
      if ((s1 - i) % every !== 0) continue;
      const anchor = i === s0 ? 'start' : i === s1 ? 'end' : 'middle';
      g += `<text x="${X(i)}" y="${Hh - 6}" font-size="10" fill="#8A97A5" text-anchor="${anchor}">${o.xLabels[i] ?? ''}</text>`;
    }
  } else {
    const stepH = n > 200 ? 3 : n > 100 ? 2 : n > 40 ? 1 : 0.5;
    for (let hr = Math.ceil((s0 * SLOT) / 60 / stepH) * stepH; hr * 12 <= s1; hr += stepH)
      g += `<text x="${X(hr * 12)}" y="${Hh - 6}" font-size="10" fill="#8A97A5" text-anchor="middle">${hhmm(hr * 12)}</text>`;
  }
  if (o.band) {
    const y1 = Y(o.band.max);
    const y2 = Y(o.band.min);
    g += `<rect x="${ml}" y="${y1}" width="${W - ml - mr}" height="${Math.max(0, y2 - y1)}" fill="#009863" opacity=".07"/>`;
    g += `<line x1="${ml}" x2="${W - mr}" y1="${y1}" y2="${y1}" stroke="#C3161A" stroke-dasharray="5 4" stroke-width="1.2"/><text x="${W - mr - 2}" y="${y1 - 4}" font-size="10" fill="#C3161A" text-anchor="end" font-weight="600">${o.maxLabel ?? 'Max'} ${o.band.max}${unit}</text>`;
    g += `<line x1="${ml}" x2="${W - mr}" y1="${y2}" y2="${y2}" stroke="#025EFE" stroke-dasharray="5 4" stroke-width="1.2"/><text x="${W - mr - 2}" y="${y2 + 12}" font-size="10" fill="#025EFE" text-anchor="end" font-weight="600">${o.minLabel ?? 'Min'} ${o.band.min}${unit}</text>`;
  }
  (o.shade || []).forEach((d) => {
    if (d.e < s0 || d.s > s1) return;
    const a = X(Math.max(s0, d.s));
    const b = X(Math.min(s1, d.e + 1));
    g += `<rect x="${a}" y="${mt}" width="${Math.max(2, b - a)}" height="${Hh - mt - mb}" fill="${d.color || '#E3940E'}" opacity=".14"/>`;
  });
  const path = (arr: (number | null)[]) => {
    if (o.smooth) return wave(arr);
    let d = '';
    let pen = false;
    for (let i = s0; i <= s1; i++) {
      const v = arr[i];
      if (v == null) {
        pen = false;
        continue;
      }
      d += (pen ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Y(v).toFixed(1);
      pen = true;
    }
    return d;
  };
  // Smooth line through the points (Catmull-Rom as cubic curves), kept inside the plot; gaps break it.
  function wave(arr: (number | null)[]): string {
    const top = mt;
    const bot = Hh - mb;
    const cl = (y: number) => Math.max(top, Math.min(bot, y));
    let d = '';
    let run: [number, number][] = [];
    const flush = () => {
      if (!run.length) return;
      d += 'M' + run[0]![0].toFixed(1) + ' ' + run[0]![1].toFixed(1);
      for (let k = 0; k < run.length - 1; k++) {
        const p0 = run[k - 1] ?? run[k]!;
        const p1 = run[k]!;
        const p2 = run[k + 1]!;
        const p3 = run[k + 2] ?? p2;
        const c1x = p1[0] + (p2[0] - p0[0]) / 6;
        const c1y = cl(p1[1] + (p2[1] - p0[1]) / 6);
        const c2x = p2[0] - (p3[0] - p1[0]) / 6;
        const c2y = cl(p2[1] - (p3[1] - p1[1]) / 6);
        d += 'C' + [c1x, c1y, c2x, c2y, p2[0], p2[1]].map((n) => n.toFixed(1)).join(' ');
      }
      run = [];
    };
    for (let i = s0; i <= s1; i++) {
      const v = arr[i];
      if (v == null) flush();
      else run.push([X(i), Y(v)]);
    }
    flush();
    return d;
  }
  const c = o.color || '#005965';
  const d1 = path(o.data);
  // Zone colours: the same line drawn three times, each clipped to its zone (above max, inside, below min).
  const zb = o.zones && o.band ? o.band : null;
  const zid = 'tz' + Math.random().toString(36).slice(2, 8);
  if (zb) {
    const yMax = Y(zb.max);
    const yMin = Y(zb.min);
    g += `<defs><clipPath id="${zid}h"><rect x="0" y="0" width="${W}" height="${Math.max(0, yMax)}"/></clipPath>` +
      `<clipPath id="${zid}o"><rect x="0" y="${yMax}" width="${W}" height="${Math.max(0, yMin - yMax)}"/></clipPath>` +
      `<clipPath id="${zid}l"><rect x="0" y="${yMin}" width="${W}" height="${Math.max(0, Hh - yMin)}"/></clipPath></defs>`;
  }
  const zoned = (d: string, ok: string, w: number, dash = '') =>
    zb
      ? `<path d="${d}" fill="none" stroke="${ok}" stroke-width="${w}" stroke-linejoin="round"${dash} clip-path="url(#${zid}o)"/>` +
        `<path d="${d}" fill="none" stroke="${ZONE_HIGH}" stroke-width="${w}" stroke-linejoin="round"${dash} clip-path="url(#${zid}h)"/>` +
        `<path d="${d}" fill="none" stroke="${ZONE_LOW}" stroke-width="${w}" stroke-linejoin="round"${dash} clip-path="url(#${zid}l)"/>`
      : `<path d="${d}" fill="none" stroke="${ok}" stroke-width="${w}" stroke-linejoin="round"${dash}/>`;
  if (d1)
    g += `<path d="${d1}L${X(s1)} ${Hh - mb}L${X(s0)} ${Hh - mb}Z" fill="${c}" opacity=".06"/>` + zoned(d1, c, 2);
  if (o.data2) {
    const d2 = path(o.data2);
    if (d2) g += zoned(d2, '#03AD86', 1.5, ' stroke-dasharray="4 3"');
  }
  if (o.dew) {
    // Dew point: dotted light-blue line; the stretches where the cargo is within DEW_GAP of it in orange.
    const dw = o.dew;
    const dewPath = (keep: (i: number) => boolean) => {
      let d = '';
      let pen = false;
      for (let i = s0; i <= s1; i++) {
        const v = dw[i];
        if (v == null || !keep(i)) {
          pen = false;
          continue;
        }
        d += (pen ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Y(v).toFixed(1);
        pen = true;
      }
      return d;
    };
    const near = (i: number) => {
      const t = o.data[i];
      const v = dw[i];
      return t != null && v != null && t - v < DEW_GAP;
    };
    const all = dewPath(() => true);
    // a risk stretch also takes its neighbours so a single reading still shows as a short line
    const risk = dewPath((i) => near(i) || near(i - 1) || near(i + 1));
    if (all) g += `<path d="${all}" fill="none" stroke="${DEW_COLOR}" stroke-width="1.6" stroke-dasharray="2 3" stroke-linecap="round"/>`;
    if (risk) g += `<path d="${risk}" fill="none" stroke="${DEW_RISK_COLOR}" stroke-width="2.4" stroke-dasharray="2 3" stroke-linecap="round"/>`;
  }
  if (o.xLabels && !o.smooth)
    for (let i = s0; i <= s1; i++) {
      const v = o.data[i];
      if (v != null) g += `<circle cx="${X(i)}" cy="${Y(v)}" r="3" fill="#fff" stroke="${c}" stroke-width="1.8"/>`;
    }
  (o.marks || []).forEach((m) => {
    if (m.i < s0 || m.i > s1) return;
    g += `<line x1="${X(m.i)}" x2="${X(m.i)}" y1="${mt}" y2="${Hh - mb}" stroke="${m.color}" stroke-dasharray="3 3"/><circle cx="${X(m.i)}" cy="${mt + 4}" r="4" fill="${m.color}"/>`;
  });
  if (o.cursor != null && o.cursor >= s0 && o.cursor <= s1) {
    const v = o.data[o.cursor];
    g += `<line x1="${X(o.cursor)}" x2="${X(o.cursor)}" y1="${mt}" y2="${Hh - mb}" stroke="#01152C" stroke-width="1.2"/>` +
      (v != null ? `<circle cx="${X(o.cursor)}" cy="${Y(v)}" r="4.5" fill="#fff" stroke="#01152C" stroke-width="2"/>` : '');
  }
  if (!vals.length)
    g += `<text x="${W / 2}" y="${Hh / 2}" text-anchor="middle" font-size="12" fill="#8A97A5">${o.empty ?? (pct ? 'No humidity readings' : 'No temperature readings')}</text>`;
  return `<svg viewBox="0 0 ${W} ${Hh}" width="100%" style="display:block;font-family:'Instrument Sans',sans-serif">${g}</svg>`;
}
