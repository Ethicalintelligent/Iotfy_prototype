// MVTS - Configuration (28): demo state of the Partner view, ported from the design's own script.
// DEMO DATA ONLY (invented companies, root CLAUDE.md §8). `seed.json` is the design's state as it
// loads (captured once); timestamps in it are moved forward to today so "Online", "Not
// transmitting" and SLA times look the same as in the design on any day.
// Changes made on the screens stay in this browser (localStorage), as in the design.
import { useSyncExternalStore } from 'react';
import seedJson from './seed.json';
import catalogue from './catalogue.json';

/* eslint-disable @typescript-eslint/no-explicit-any */
export type Row = string[];
export interface Company {
  id: string;
  n: string;
  cty: string;
  ptn: string;
  sol: string[];
  status: string;
  plan?: string;
  subs?: Record<string, Sub>;
  [k: string]: any;
}
export interface Sub {
  start: string;
  end: string;
  trial: string;
  status: string;
}
export interface Device {
  id: string;
  co: string;
  imei: string;
  name: string;
  make: string;
  model: string;
  plate: string;
  sim: string;
  status: string;
  sol: string;
  warranty: string;
  last: number;
  /** Company name for a real company that has no design company (co = 'r' + its core.company id). */
  coName?: string;
  /** true for a real core.device row (Neon), not the design's demo data. */
  real?: boolean;
  /** real devices: PARTNER = given by the Platform Admin / partner, CUSTOMER = the customer's own */
  owner?: 'PARTNER' | 'CUSTOMER';
}
export interface State {
  CM: any;
  rows: Record<string, Record<string, Row[]>>;
  /** Alert dispatch jobs (empty when the design loads: "No alerts today"). */
  jobs: { co?: string; incId: string; alertId: number; triggeredAt?: number; status?: string }[];
  /** Alerts each company has configured (its alert configuration store). */
  alertCfg: Record<string, number[]>;
  /** The alert catalogue (id, name, category, default severity, fields). */
  alerts: { id: number; n: string; [k: string]: any }[];
  /** Fuel columns of the Vehicles grid as the design shows them, by plate. */
  fuel: Record<string, string[]>;
  /** Saved Add / Edit form values per company › module › record key (the design's FORMS). */
  forms: Record<string, Record<string, Record<string, any>>>;
  /** Each company's alert configuration store (the design's AC): cfg by alert id, sv (saved summary), ext (external contacts). */
  acStore: Record<string, { cfg: Record<string, any>; sv: Record<string, any>; ext: any[] }>;
}

const KEY = 'iotify-mvts28-v1';
const D_MS = 864e5;

/** Moves every epoch-ms timestamp (2025 and later) forward by `by` ms. */
function shift(v: any, by: number): any {
  if (typeof v === 'number') return v > 1.7e12 ? v + by : v;
  if (Array.isArray(v)) return v.map((x) => shift(x, by));
  if (v && typeof v === 'object') {
    const o: any = {};
    for (const k of Object.keys(v)) o[k] = shift(v[k], by);
    return o;
  }
  return v;
}

/** Moves the subscription dates (ISO days) forward by whole days, as the design computes them from today. */
function shiftSubs(CM: any, by: number) {
  const n = Math.round(by / D_MS);
  if (!n) return CM;
  const mv = (iso: string) =>
    iso && /^\d{4}-\d{2}-\d{2}$/.test(iso)
      ? new Date(Date.parse(iso + 'T00:00:00Z') + n * D_MS).toISOString().slice(0, 10)
      : iso;
  (CM.cos || []).forEach((c: any) =>
    Object.values(c.subs || {}).forEach((x: any) => {
      x.start = mv(x.start);
      x.end = mv(x.end);
      x.trial = mv(x.trial);
    }),
  );
  return CM;
}

function fresh(): State {
  const s = seedJson as any;
  const by = Date.now() - s.capturedAt;
  return {
    CM: shiftSubs(shift(s.CM, by), by),
    rows: JSON.parse(JSON.stringify(s.rows)),
    jobs: [],
    alertCfg: JSON.parse(JSON.stringify(s.alertCfg)),
    alerts: s.alerts,
    fuel: s.fuel || {},
    forms: {},
    acStore: JSON.parse(JSON.stringify(s.acStore || {})),
  };
}

function load(): State {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const s = JSON.parse(raw);
      // fields added in later rounds come from the seed
      if (s && s.CM && s.rows)
        return {
          ...fresh(),
          ...s,
          alerts: (seedJson as any).alerts,
          fuel: (seedJson as any).fuel || {},
        };
    }
  } catch {
    /* ignore */
  }
  return fresh();
}

let state: State = load();
const subs = new Set<() => void>();
export function getState(): State {
  return state;
}
export function setState(next: State) {
  state = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    /* ignore */
  }
  subs.forEach((f) => f());
}
/** Changes the state: `fn` edits a copy, which is then saved and shown. */
export function update(fn: (s: State) => void) {
  const next: State = JSON.parse(JSON.stringify(state));
  fn(next);
  setState(next);
}
export function useMvts(): State {
  return useSyncExternalStore(
    (f) => {
      subs.add(f);
      return () => subs.delete(f);
    },
    () => state,
  );
}

/* ---------- the signed-in Partner (the design's CMR.sa), from the portal's signed-in dealer ---------- */
/** Portal dealer → design partner ('' = platform staff, who serve the direct customers). Developer's
 *  choice (IT-0084): EIT Direct is the platform staff and Sample Dealer is Falcon Telematics (own brand
 *  and plans). Every other dealer (Gulf Track Solutions included) is the platform staff. The design's
 *  platform-managed partner (Metro Fleet Partners) is not used: the developer removed it. */
export const DEALER_PARTNER: Record<string, string> = { DL1: '', DL2: 'fal' };
/** The design partner of the signed-in dealer ('' = platform staff). */
export let PARTNER = '';
/** How the design names the signed-in Partner in audit entries and messages (cmRoleName). */
export let ROLE_NAME = 'Partner (platform staff)';
/** Sets the partner for the signed-in dealer (called by the portal on sign-in). */
export function setPartner(dealer: string) {
  PARTNER = DEALER_PARTNER[dealer] ?? '';
  const p = PARTNER && (seedJson as any).CM.ptns.find((x: any) => x.id === PARTNER);
  ROLE_NAME = PARTNER ? 'Partner (' + ((p && p.n) || PARTNER) + ')' : 'Partner (platform staff)';
}
/** View as Customer opens the actual Customer portal (apps/customer-apps) of a real company
 *  (core.company id). The design's demo companies are paired with real companies of the same
 *  dealer (developer's choice, IT-0084); a company without a pair has no View as Customer. */
export const REAL_COMPANY: Record<string, number> = {
  c1: 1, // Demo Logistics → Sample Company A (EIT Direct)
  c2: 2, // Gulf Freight LLC → Sample Company B (Sample Dealer)
  c3: 8, // Riyadh Cold Chain → Shield Security Services (Sample Dealer)
};
/**
 * The real company (core.company id) of a design company: the one created when it was activated
 * in the Partner Portal (c.real, 12 Dec 2026), else its fixed pair above. undefined = demo only.
 */
export const realIdOf = (co: Company | undefined): number | undefined =>
  !co ? undefined : typeof co.real === 'number' ? co.real : REAL_COMPANY[co.id];
/** The SLA and team key of the signed-in Partner (the design's cdScopeKey). */
export const scopeKey = () => PARTNER || 'direct';

export const scope = (s: State): Company[] =>
  s.CM.cos.filter((c: Company) => (c.ptn || '') === PARTNER);
export const coById = (s: State, id: string): Company | undefined =>
  s.CM.cos.find((c: Company) => c.id === id);
export const solName = (s: State, k: string): string => (s.CM.pub.sol[k] || {}).n || k;

/* ---------- company settings (Online window, No Transmission threshold) ---------- */
export interface SetDef {
  k: string;
  g: string;
  sec: string;
  sol: string[] | '*';
  n: string;
  t: 'num' | 'sel' | 'text' | 'time' | 'tz';
  u?: string;
  d: any;
  min?: number;
  max?: number;
  st?: number;
  ca?: number;
  o?: string[];
  h: string;
  hideD?: number;
}
/** Captured from the design: settings list, time zones and formats, alert groups and tiles. */
export const CAT = catalogue as unknown as {
  setdef: SetDef[];
  tzs: string[];
  tf: string[];
  sect: [string, number[]][];
  sev: Record<string, [string, string]>;
  tiles: Record<string, string>;
  /** The design's Manage modules: id, label, Add button, grid columns, form sections and fields. */
  mods: ModDef[];
  fuelCols: string[];
  /** Fuel readings by plate (the design's EIT_FUEL(plate), vehicles with a sensor and data). */
  fuelD: Record<string, FuelD>;
  /** The design's demo fleet (EIT_FLEET): plate, status key, driver, model. */
  fleetK: [string, string, string, string][];
};
export interface FuelD {
  levelText: string;
  levelPct: number;
  threshold: number;
  consumed: number;
  refuel: number;
  theft: number;
  leak: number;
  distToday: number;
  idleL: number;
  kmpl: number | null;
  lastRefuel: { time: string; litres: number };
}
export interface FieldDef {
  n: string;
  t: string;
  r: boolean;
  o: string;
  g: boolean;
  id?: string;
  [k: string]: any;
}
export interface ModDef {
  id: string;
  label: string;
  add?: string;
  grid: string[];
  sections: { name: string; fields: FieldDef[]; [k: string]: any }[];
  [k: string]: any;
}
export function sDef(s: State, k: string): SetDef | null {
  const D = CAT.setdef.find((x) => x.k === k);
  return D ? { ...D, ...((s.CM.sdefo || {})[k] || {}) } : null;
}
export const sOwn = (s: State, co: Company, k: string) =>
  ((s.CM.sets || {})[co.id] || {})[k] || null;
/** A company setting: its own value, else the platform default. */
export function sVal(s: State, co: Company | undefined, k: string): any {
  const o = co && sOwn(s, co, k);
  return o ? o.v : (sDef(s, k) || ({} as any)).d;
}
function setVal(s: State, co: Company | undefined, k: string): number {
  return +sVal(s, co, k);
}

/* ---------- devices, vehicles, SIMs ---------- */
/**
 * The signed-in partner's real devices (core.device with its owner_dealer_id, the same rows as
 * Fleet and devices › Devices), loaded by `RealDevicesFeed` (12 Dec 2026, Platform portal bug sheet
 * #10 / #11). null = not signed in as a partner yet (the design's demo devices are used).
 */
export interface RealDevice {
  dev: Omit<Device, 'co' | 'coName'>;
  /** core.company id; null = in partner stock (not with a customer). */
  companyId: number | null;
  companyName: string;
}
let REAL: RealDevice[] | null = null;
/** true once the signed-in partner's real devices are in use (Neon). */
export const realLoaded = () => REAL != null;
/** Hands the real devices to every MVTS screen (not saved in the browser). */
export function setRealDevices(list: RealDevice[] | null) {
  REAL = list;
  state = { ...state };
  subs.forEach((f) => f());
}
/** Real company id → design company id, for the design companies of the signed-in partner. */
function pairs(s: State): Map<number, string> {
  const m = new Map<number, string>();
  for (const c of scope(s)) {
    const r = realIdOf(c);
    if (r != null) m.set(r, c.id);
  }
  return m;
}
/** Real devices with a customer: the design company when paired, else 'r' + the real company id. */
function realDevices(s: State): Device[] {
  const pair = pairs(s);
  return (REAL ?? [])
    .filter((x) => x.companyId != null)
    .map((x) => {
      const co = pair.get(x.companyId!);
      return {
        ...x.dev,
        co: co ?? 'r' + x.companyId,
        // A device without a product takes its design company's first solution.
        sol: x.dev.sol || (co && coById(s, co)?.sol?.[0]) || '',
        coName: x.companyName,
        real: true,
      };
    });
}
/** Real companies of the partner with devices but no design company: id "r<n>", name. */
export function realOnlyCos(s: State): { id: string; n: string }[] {
  const seen = new Map<string, string>();
  for (const d of realDevices(s)) if (d.co.startsWith('r')) seen.set(d.co, d.coName || d.co);
  return [...seen].map(([id, n]) => ({ id, n }));
}
/** Every device of the partner's customers (real when signed in, else the design's demo devices). */
export function partnerDevices(s: State): Device[] {
  if (REAL) return realDevices(s);
  const ids = scope(s)
    .filter((c) => c.status !== 'Draft')
    .map((c) => c.id);
  return demoDevices(s).filter((d) => ids.includes(d.co));
}
/** Devices of the given companies (all companies when omitted): real when loaded, else demo. */
export function devices(s: State, coIds?: string[]): Device[] {
  if (!REAL) return demoDevices(s, coIds);
  const list = realDevices(s);
  return coIds ? list.filter((d) => coIds.includes(d.co)) : list;
}
/** The design's demo devices: still used to work out the demo vehicles' status (their IMEIs). */
export function demoDevices(s: State, coIds?: string[]): Device[] {
  const ids: string[] = coIds ?? s.CM.cos.map((c: Company) => c.id);
  return ids.flatMap((cid) =>
    ((s.rows[cid] || {}).device || []).map((r, i) => {
      const t = s.CM.dev.find((d: any) => d.imei === r[0]) || {};
      return {
        id: t.id || 'x' + r[0],
        co: cid,
        imei: r[0]!,
        name: t.name || 'Unit ' + (i + 1),
        make: r[2]!,
        model: r[3]!,
        plate: r[1] === 'In Stock' ? '' : r[1]!,
        sim: r[6] === 'Unpaired' ? '' : r[6]!,
        status: r[7]!,
        sol: t.sol || 'vt',
        warranty: t.warranty || r[5]!,
        last: t.last || 0,
      };
    }),
  );
}
/** 'Online' | 'Recent' | 'Not transmitting' | 'Never' */
export function nt(s: State, d: Device): string {
  const co = coById(s, d.co);
  const on = setVal(s, co, 'online') * 60000;
  const ntl = setVal(s, co, 'nt') * 60000;
  if (!d.last) return 'Never';
  const a = Date.now() - d.last;
  return a < on ? 'Online' : a < ntl ? 'Recent' : 'Not transmitting';
}

export type VehStatus = 'Reporting' | 'No Transmission' | 'Never connected' | 'No device';
export interface Veh {
  c: Company;
  r: Row;
  d?: Device;
  st: VehStatus;
}
export function vehicles(s: State, cos: Company[], devs: Device[]): Veh[] {
  return cos.flatMap((c) =>
    ((s.rows[c.id] || {}).vehicle || []).map((r) => {
      const d = devs.find((x) => x.imei === r[8] && x.co === c.id);
      const n = d ? nt(s, d) : '';
      const st: VehStatus = !d
        ? 'No device'
        : n === 'Not transmitting'
          ? 'No Transmission'
          : n === 'Never'
            ? 'Never connected'
            : 'Reporting';
      return { c, r, d, st };
    }),
  );
}
/**
 * P-0079: the Tag ID of the operator assigned to a vehicle row (vehicle column 3 = operator name, operator
 * column 1 = Tag Id), '' when none. Shown instead of the call sign, which is no longer shown in lists.
 */
export function operatorTag(s: State, coId: string, vehicleRow: string[]): string {
  const op = (vehicleRow[3] || '').trim().toLowerCase();
  if (!op) return '';
  const hit = ((s.rows[coId] || {}).operator || []).find((o) => (o[0] || '').trim().toLowerCase() === op);
  return (hit?.[1] || '').trim();
}
export const sims = (s: State, cos: Company[]) =>
  cos.flatMap((c) => ((s.rows[c.id] || {}).sim || []).map((r) => ({ c, r })));

/* ---------- subscriptions and plans ---------- */
const days = (iso: string) => (iso ? Math.ceil((Date.parse(iso) - Date.now()) / D_MS) : null);
export function subSt(x?: Sub): string {
  if (!x) return '—';
  if (x.status === 'Removed') return 'Removed';
  if (x.status === 'Expired') return 'Expired';
  const d = days(x.end);
  if (x.end && d! < 0) return 'Grace period';
  if (x.end && d! <= 30) return 'Ending soon';
  return 'Active';
}
export const LIMITS: [string, string, string][] = [
  ['veh', 'Vehicles', 'vehicle'],
  ['dev', 'Devices', 'device'],
  ['sim', 'SIMs', 'sim'],
];
export const plan = (s: State, co: Company) =>
  (co && s.CM.plans.find((p: any) => p.id === co.plan)) || null;
export function usage(s: State, co: Company): Record<string, number> {
  const R = s.rows[co.id] || {};
  return {
    veh: (R.vehicle || []).length,
    dev: REAL ? devices(s, [co.id]).length : (R.device || []).length,
    sim: (R.sim || []).length,
  };
}
export function limit(s: State, co: Company, k: string): number | null {
  const p = plan(s, co);
  return p && p.lim && p.lim[k] != null && p.lim[k] !== '' ? +p.lim[k] : null;
}
export function planWarn(s: State, co: Company): string[] {
  const u = usage(s, co);
  const out: string[] = [];
  LIMITS.forEach(([k, lab]) => {
    const l = limit(s, co, k);
    if (l != null && l > 0 && u[k]! / l >= 0.8)
      out.push(`${lab}: ${u[k]} of ${l}${u[k]! >= l ? ' (limit reached)' : ''}`);
  });
  return out;
}

/* ---------- support SLA ---------- */
export function sla(s: State, t: any) {
  const co = coById(s, t.co);
  const sv = (s.CM.sla[(co && co.ptn) || 'direct'] || s.CM.sla.direct)[t.pri] || [8, 96];
  const replied = t.msgs.some((m: any) => m.dealer && !m.int);
  const open = !['Resolved', 'Closed'].includes(t.status);
  const respDue = t.at + sv[0] * 3600000;
  const resDue = t.at + sv[1] * 3600000;
  return {
    respDue,
    resDue,
    breach:
      t.kind === 'support' && open && (Date.now() > resDue || (!replied && Date.now() > respDue)),
  };
}

export const COMPANY_STATUS_TONE: Record<string, string> = {
  Draft: 'neu',
  'Pending activation': 'warn',
  Active: 'ok',
  Suspended: 'bad',
  Deactivated: 'neu',
};
export const D_DAY = D_MS;

/* ---------- alerts given to a company (union of its solutions, limited by its assignment) ---------- */
export function alertsOf(s: State, co: Company): number[] {
  const set = new Set<number>();
  co.sol.forEach((k) =>
    ((s.CM.pub.sol[k] || {}).al || [])
      .filter((a: number) => !(co.asg && co.asg[k]) || co.asg[k].includes(a))
      .forEach((a: number) => set.add(a)),
  );
  return [...set].filter((a) => s.alerts.some((x) => x.id === a)).sort((a, b) => a - b);
}
export const alertName = (s: State, id: number) =>
  (s.alerts.find((a) => a.id === id) || ({} as any)).n || 'Alert ' + id;

/** Overspeed default for a company: Partner override, country reference, then platform default. */
export function speedDefault(s: State, co: Company): { v: any; src: string } {
  const ov = co.ov && co.ov[1] && co.ov[1]['f:speed_limit'];
  if (ov) return { v: ov.v, src: 'Partner' };
  const c = s.CM.pub.cty[co.cty];
  if (c && c.v !== '' && c.v != null) return { v: c.v, src: 'Country default (' + co.cty + ')' };
  return { v: s.CM.pub.al[1].f.speed_limit.d, src: 'Platform default' };
}

/* ---------- dates and times as the design writes them ---------- */
export const CTY = ['India', 'UAE', 'Saudi Arabia'];
export const CTY_TZ: Record<string, string> = {
  India: 'Asia/Kolkata',
  UAE: 'Asia/Dubai',
  'Saudi Arabia': 'Asia/Riyadh',
};
export const isoDay = (t: number) => new Date(t).toISOString().slice(0, 10);
/** "29 Sept 2027" from "2027-09-29". */
export function fmtDate(iso?: string): string {
  if (!iso) return '—';
  const d = new Date(iso + 'T00:00:00');
  return d.getDate() + ' ' + d.toLocaleString('en-GB', { month: 'short' }) + ' ' + d.getFullYear();
}
/** "3 Dec 2026, 16:49" (audit log and Partner times). */
export function fmtNow(ms = Date.now()): string {
  const d = new Date(ms);
  return (
    d.getDate() +
    ' ' +
    d.toLocaleString('en-GB', { month: 'short' }) +
    ' ' +
    d.getFullYear() +
    ', ' +
    d.toTimeString().slice(0, 5)
  );
}
function tzOffsetMin(tz: string, ms: number): number {
  const p: Record<string, number> = {};
  new Intl.DateTimeFormat('en-US', {
    timeZone: tz,
    hourCycle: 'h23',
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: 'numeric',
    minute: 'numeric',
    second: 'numeric',
  })
    .formatToParts(new Date(ms))
    .forEach((x) => {
      if (x.type !== 'literal') p[x.type] = +x.value;
    });
  return Math.round(
    (Date.UTC(p.year!, p.month! - 1, p.day!, p.hour!, p.minute!, p.second!) -
      Math.floor(ms / 1000) * 1000) /
      60000,
  );
}
/** "Asia/Kolkata (UTC+05:30)" */
export function tzLabel(tz: string): string {
  if (!tz) return '';
  const m = tzOffsetMin(tz, Date.now());
  const a = Math.abs(m);
  const hh = String(Math.floor(a / 60)).padStart(2, '0');
  return tz + ' (UTC' + (m < 0 ? '-' : '+') + hh + ':' + String(a % 60).padStart(2, '0') + ')';
}
const ownSet = (s: State, co: Company, k: string) => ((s.CM.sets || {})[co.id] || {})[k] || null;
export const tzOf = (s: State, co: Company): string => {
  const o = ownSet(s, co, 'tz');
  return o && o.v ? o.v : co.tz || CTY_TZ[co.cty] || 'Asia/Riyadh';
};
export const timeFmtOf = (s: State, co: Company): string => {
  const o = ownSet(s, co, 'tfmt');
  return o && o.v ? o.v : '12-Hour Format';
};
export const partnerName = (s: State, id: string) =>
  id ? (s.CM.ptns.find((p: any) => p.id === id) || {}).n || id : 'Direct (platform)';
export const emailOk = (e: string) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e);

/* ---------- audit log and messages to the customer (use inside update()) ---------- */
export function audit(
  s: State,
  co: string,
  mod: string,
  what: string,
  before = '',
  after = '',
  why = '',
) {
  s.CM.aud.unshift({ at: fmtNow(), by: ROLE_NAME, co: co || '', mod, what, before, after, why });
  s.CM.aud = s.CM.aud.slice(0, 400);
}
export function brandName(s: State, co: Company): string {
  const p = co && co.ptn && s.CM.ptns.find((x: any) => x.id === co.ptn);
  return p && p.own !== 'platform' && p.brand ? p.brand.name : 'EIT Smart Track';
}
export function notify(s: State, co: Company, txt: string) {
  co.notices = co.notices || [];
  co.notices.unshift({ at: Date.now(), txt, from: brandName(s, co) });
}
const GRACE = 3;
/** Timed changes: a scheduled suspension takes effect; a solution expires after its grace period. */
export function tick(s: State): boolean {
  let ch = false;
  const now = Date.now();
  const sys = (
    co: Company,
    mod: string,
    what: string,
    before: string,
    after: string,
    why: string,
  ) => s.CM.aud.unshift({ at: fmtNow(), by: 'System', co: co.n, mod, what, before, after, why });
  s.CM.cos.forEach((co: Company) => {
    if (co.suspPend && co.suspPend.eff <= now) {
      co.status = 'Suspended';
      co.susp = { at: now, reason: co.suspPend.reason };
      delete co.suspPend;
      sys(co, 'Lifecycle', 'Suspension took effect', 'Active', 'Suspended', co.susp.reason);
      ch = true;
    }
    Object.entries(co.subs || {}).forEach(([k, x]) => {
      if (x.status !== 'Removed' && x.status !== 'Expired' && x.end && days(x.end)! < -GRACE) {
        x.status = 'Expired';
        co.sol = co.sol.filter((y) => y !== k);
        notify(
          s,
          co,
          `${solName(s, k)} has expired after the ${GRACE}-day grace period. Its alerts have stopped.`,
        );
        sys(co, 'Subscription', solName(s, k) + ' expired', 'Active', 'Expired', '');
        ch = true;
      }
    });
  });
  return ch;
}
export const subDays = days;
