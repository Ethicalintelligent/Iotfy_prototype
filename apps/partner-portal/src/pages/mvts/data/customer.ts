// View as Customer: the customer's own application (the design's cp* code: cpFleet0, cpEvents0,
// cpRoute, cmCaMods, the city map and the company's time zone). Demo data only (CLAUDE.md §8).
/* eslint-disable @typescript-eslint/no-explicit-any -- the design's demo records are loosely shaped */
import {
  CAT,
  alertName,
  alertsOf,
  coById,
  devices,
  nt,
  sVal,
  subSt,
  tzOf,
  timeFmtOf,
  audit,
  brandName,
  notify,
  ROLE_NAME,
  tzLabel,
  type Company,
  type FuelD,
  type State,
} from './store';
import { res } from './alerts';
import { repOf } from './company';

/* ---------- hashing and formatting ---------- */
export const cpH = (s: string): number => {
  let x = 7;
  for (const ch of String(s)) x = (x * 31 + ch.charCodeAt(0)) >>> 0;
  x ^= x >>> 16;
  x = Math.imul(x, 0x85ebca6b);
  x ^= x >>> 13;
  x = Math.imul(x, 0xc2b2ae35);
  x ^= x >>> 16;
  return x >>> 0;
};
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** The zone and time format on screen: the company's, inside its application. */
export interface Zone {
  tz: string;
  tf: string;
}
export const zoneOf = (s: State, co: Company): Zone => ({ tz: tzOf(s, co), tf: timeFmtOf(s, co) });
function parts(ms: number, tz: string) {
  const p: Record<string, string> = {};
  try {
    new Intl.DateTimeFormat('en-US', {
      timeZone: tz,
      hourCycle: 'h23',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    })
      .formatToParts(new Date(ms))
      .forEach((x) => (p[x.type] = x.value));
    return {
      y: +p.year!,
      m: +p.month!,
      d: +p.day!,
      H: +p.hour! % 24,
      M: +p.minute!,
      S: +p.second!,
    };
  } catch {
    const d = new Date(ms);
    return {
      y: d.getFullYear(),
      m: d.getMonth() + 1,
      d: d.getDate(),
      H: d.getHours(),
      M: d.getMinutes(),
      S: d.getSeconds(),
    };
  }
}
const offMin = (tz: string, ms: number) => {
  const p = parts(ms, tz);
  return Math.round(
    (Date.UTC(p.y, p.m - 1, p.d, p.H, p.M, p.S) - Math.floor(ms / 1000) * 1000) / 60000,
  );
};
const wall = (tz: string, y: number, m: number, d: number, H = 0) => {
  let t = Date.UTC(y, m - 1, d, H);
  t -= offMin(tz, t) * 60000;
  return Date.UTC(y, m - 1, d, H) - offMin(tz, t) * 60000;
};
/** "04:34:31 PM" (or 24-hour, as the company has set it) */
export function cpHM(z: Zone, ms: number, noSec?: boolean): string {
  const p = parts(ms, z.tz);
  const p2 = (n: number) => String(n).padStart(2, '0');
  if (z.tf === '24-Hour Format') return p2(p.H) + ':' + p2(p.M) + (noSec ? '' : ':' + p2(p.S));
  return (
    p2(((p.H + 11) % 12) + 1) +
    ':' +
    p2(p.M) +
    (noSec ? '' : ':' + p2(p.S)) +
    (p.H >= 12 ? ' PM' : ' AM')
  );
}
/** "04 Dec 2026" */
export function cpDay(z: Zone, ms: number): string {
  const p = parts(ms, z.tz);
  return String(p.d).padStart(2, '0') + ' ' + MON[p.m - 1] + ' ' + p.y;
}
/** Start of the day n days ago, in the company's zone. */
export function cpD0(z: Zone, n: number): number {
  const p = parts(Date.now(), z.tz);
  const d = new Date(Date.UTC(p.y, p.m - 1, p.d - n));
  return wall(z.tz, d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate(), 0);
}
export const cpDur = (ms: number) => {
  const m = Math.max(0, Math.round(ms / 60000));
  return m >= 60 ? Math.floor(m / 60) + 'h ' + (m % 60) + 'm' : m + 'm';
};
export const cpKm = (u: number) => (u * 0.111).toFixed(2) + ' km';
export const cpNum = (n: number) => Number(n).toLocaleString('en-US');

/* ---------- status ---------- */
export const CP_SC: Record<string, string> = {
  Running: 'green',
  Stopped: 'red',
  Idle: 'blue',
  Overspeed: 'orange',
  Towed: 'teal',
  'No Transmit': 'dark',
  'Yet to Transmit': 'grey',
};
export const CP_ST = [
  'Running',
  'Idle',
  'Stopped',
  'Overspeed',
  'Towed',
  'No Transmit',
  'Yet to Transmit',
];
const CP_FK: Record<string, string> = {
  running: 'Running',
  stopped: 'Stopped',
  idle: 'Idle',
  towed: 'Towed',
  overspeed: 'Overspeed',
};
const CP_MIX = [
  'Running',
  'Running',
  'Idle',
  'Stopped',
  'Running',
  'Overspeed',
  'Stopped',
  'Idle',
  'Towed',
  'Running',
];

/* ---------- the company's city ---------- */
export interface City {
  c: [number, number];
  city: string;
  areas: string[];
}
const CP_CITY: Record<string, City> = {
  'Saudi Arabia': {
    c: [24.7136, 46.6753],
    city: 'Riyadh',
    areas: [
      'Olaya',
      'Al Malaz',
      'Al Sulay',
      'King Fahd Road',
      'Al Rawdah',
      'Industrial City 2',
      'Makkah Road',
      'Northern Ring Road',
      'Exit 9',
      'Al Kharj Road',
      'Diplomatic Quarter',
      'Al Murabba',
    ],
  },
  UAE: {
    c: [25.2048, 55.2708],
    city: 'Dubai',
    areas: [
      'Al Quoz',
      'Jebel Ali',
      'Deira',
      'Al Barsha',
      'Business Bay',
      'Ras Al Khor',
      'Dubai Investments Park',
      'Al Karama',
      'Sheikh Zayed Road',
      'Al Qusais',
      'Mirdif',
      'Silicon Oasis',
    ],
  },
  India: {
    c: [13.0827, 80.2707],
    city: 'Chennai',
    areas: [
      'Guindy',
      'Ambattur',
      'T Nagar',
      'Anna Nagar',
      'Porur',
      'Sriperumbudur',
      'Velachery',
      'Tambaram',
      'OMR',
      'Ennore',
      'Madhavaram',
      'Egmore',
    ],
  },
};
export const cpCity = (co?: Company): City => CP_CITY[co?.cty || ''] || CP_CITY['Saudi Arabia']!;
export const cpAreaXY = (i: number): [number, number] => {
  const a = ((i * 30 + 15) * Math.PI) / 180,
    r = 28 + (i % 4) * 32;
  return [Math.cos(a) * r, Math.sin(a) * r];
};
export const cpArea = (city: City, x: number, y: number) => {
  let b = 0,
    bd = 1e9;
  city.areas.forEach((_, i) => {
    const [ax, ay] = cpAreaXY(i),
      d = (ax - x) ** 2 + (ay - y) ** 2;
    if (d < bd) {
      bd = d;
      b = i;
    }
  });
  return city.areas[b]!;
};
export const cpLL = (city: City, x: number, y: number) => [
  (city.c[0] - y / 1000).toFixed(5),
  (city.c[1] + x / (1000 * Math.cos((city.c[0] * Math.PI) / 180))).toFixed(5),
];

/* ---------- live state kept while the page is open (the design's CP) ---------- */
export const CP: {
  pos: Record<string, { x: number; y: number; hd: number }>;
  view: Record<string, { x: number; y: number; w: number; h: number } | null | undefined>;
  rt: Record<string, Route>;
  bg: Record<string, string>;
} = { pos: {}, view: {}, rt: {}, bg: {} };
export function cpReset() {
  CP.view = {};
  CP.rt = {};
}

/* ---------- fleet: the company's own vehicles, devices and live status ---------- */
export interface CpVeh {
  cid: string;
  plate: string;
  h: number;
  r: string[];
  st: string;
  x: number;
  y: number;
  hd: number;
  spd: number;
  lim: number;
  ign: boolean;
  grp: string;
  driver: string;
  make: string;
  model: string;
  cat: string;
  imei: string;
  odo: number;
  last: number;
  loc: string;
  fuel?: FuelD | null;
  tlo?: number;
  thi?: number;
  temp?: number | null;
}
export function cpFleet(s: State, cid: string): CpVeh[] {
  const co = coById(s, cid);
  if (!co) return [];
  const city = cpCity(co),
    R = s.rows[cid] || {},
    devs = devices(s, [cid]),
    lim = +res(s, co, 1, 'f:speed_limit').v || 80;
  return (R.vehicle || []).map((r) => {
    const plate = r[1]!,
      h = cpH(cid + '|' + plate),
      d = devs.find((x) => x.imei === r[8]),
      n = d ? nt(s, d) : '',
      fl = CAT.fleetK.find((x) => x[0] === plate);
    const st =
      !d || n === 'Never'
        ? 'Yet to Transmit'
        : n === 'Not transmitting'
          ? 'No Transmit'
          : (fl && CP_FK[fl[1]]) || CP_MIX[h % CP_MIX.length]!;
    const key = cid + '|' + plate;
    let p = CP.pos[key];
    if (!p) {
      const a = ((h % 360) * Math.PI) / 180,
        rad = 12 + ((h >>> 9) % 110);
      p = CP.pos[key] = { x: Math.cos(a) * rad, y: Math.sin(a) * rad, hd: (h >>> 4) % 360 };
    }
    const spd =
      st === 'Running'
        ? Math.min(lim - 4, 24 + ((h >>> 3) % 40))
        : st === 'Overspeed'
          ? lim + 6 + ((h >>> 5) % 22)
          : st === 'Towed'
            ? 6 + (h % 10)
            : 0;
    const v: CpVeh = {
      cid,
      plate,
      h,
      r,
      st,
      x: p.x,
      y: p.y,
      hd: p.hd,
      spd,
      lim,
      ign: ['Running', 'Overspeed', 'Idle'].includes(st),
      grp: r[0] || '—',
      driver: r[3] || (fl && fl[2]) || '—',
      make: r[5] || '',
      model: r[6] || (fl && fl[3]) || '',
      cat: r[7] || '',
      imei: r[8] || '',
      odo: +String(r[9] || '').replace(/[^0-9.]/g, '') || 18000 + (h % 160000),
      last: (d && d.last) || 0,
      loc: st === 'Yet to Transmit' ? '—' : cpArea(city, p.x, p.y) + ', ' + city.city,
    };
    if (co.sol.includes('fm')) {
      v.fuel = CAT.fuelD[plate] || null;
    }
    if (co.sol.includes('tm')) {
      const lo = sVal(s, co, 'tmin'),
        hi = sVal(s, co, 'tmax');
      v.tlo = lo === '' || lo == null ? 2 : +lo;
      v.thi = hi === '' || hi == null ? 8 : +hi;
      v.temp =
        st === 'Yet to Transmit'
          ? null
          : Math.round(
              (v.tlo - 1.5 + ((h >>> 6) % Math.round((v.thi - v.tlo + 3.5) * 10)) / 10) * 10,
            ) / 10;
    }
    return v;
  });
}
/** Moving vehicles advance every 3 seconds (Map View and Centralized Tracking). */
export function cpMove(s: State, cid: string) {
  cpFleet(s, cid).forEach((v) => {
    if (!['Running', 'Overspeed', 'Towed'].includes(v.st)) return;
    const p = CP.pos[cid + '|' + v.plate]!,
      du = (((v.spd / 3.6) * 3) / 111) * 15;
    p.hd = (p.hd + ((cpH(v.plate + Math.floor(Date.now() / 3000)) % 31) - 15) + 360) % 360;
    const a = ((p.hd - 90) * Math.PI) / 180;
    p.x += Math.cos(a) * du;
    p.y += Math.sin(a) * du;
    if (Math.hypot(p.x, p.y) > 165) p.hd = (p.hd + 180) % 360;
  });
}

/* ---------- alert events: incidents plus events from the alerts the company has configured ---------- */
export interface CpEvent {
  id: string;
  a: number;
  at: number;
  v: CpVeh;
  real?: number;
  sev?: string;
  n?: string;
  status?: string;
  by?: string;
}
export function cpEvents(s: State, cid: string, z: Zone): CpEvent[] {
  const co = coById(s, cid),
    fleet = cpFleet(s, cid);
  if (!co || !fleet.length) return [];
  const st = s.acStore[cid] || { cfg: {} },
    ids = alertsOf(s, co).filter((a) => !(co as any).dis?.[a]),
    cfg = Object.keys(st.cfg || {})
      .map(Number)
      .filter((a) => ids.includes(a)),
    out: CpEvent[] = [],
    now = Date.now(),
    rs = (s.cpres || {})[cid] || {},
    incs: Record<string, CpEvent> = {};
  (s.jobs || [])
    .filter((j) => (j.co || 'c1') === cid)
    .forEach((j) => {
      if (!incs[j.incId])
        incs[j.incId] = {
          id: 'i' + j.incId,
          a: j.alertId,
          at: j.triggeredAt || now,
          real: 1,
        } as CpEvent;
    });
  Object.values(incs).forEach((x) =>
    out.push(Object.assign(x, { v: fleet[cpH(x.id) % fleet.length]! })),
  );
  for (let day = 0; day < 30; day++)
    cfg.forEach((a) =>
      fleet.forEach((v) => {
        if (v.st === 'Yet to Transmit') return;
        const h = cpH(cid + v.plate + a + 'd' + day);
        if (h % 19) return;
        const at = cpD0(z, day) + 6 * 36e5 + (h % (13 * 36e5));
        if (at > now) return;
        out.push({ id: 's' + a + '_' + day + '_' + v.plate, a, at, v });
      }),
    );
  out.forEach((e) => {
    e.sev = res(s, co, e.a, 'sev').v;
    e.n = alertName(s, e.a);
    const r = rs[e.id];
    e.status = r
      ? 'Resolved'
      : !e.real && now - e.at > 4 * 36e5 && cpH(e.id) % 4
        ? 'Resolved'
        : 'Active';
    e.by = r ? r.by : e.status === 'Resolved' ? 'Auto-resolved' : '';
  });
  return out.sort((a, b) => b.at - a.at);
}

/* ---------- a day's route, stops and trips for one vehicle (deterministic demo history) ---------- */
export interface Route {
  pts: { x: number; y: number; t: number; spd: number }[];
  stops: { x: number; y: number; t0: number; t1: number; loc: string; idle: number }[];
  trips: { t0: number; t1: number; from: string; to: string; dist: number; max: number }[];
  dist: number;
  run: number;
  idle: number;
  stop: number;
  max: number;
  t0: number;
  t1: number;
}
export function cpRoute(s: State, cid: string, v: CpVeh, day: number, z: Zone): Route {
  const k = cid + '|' + v.plate + '|' + day;
  if (CP.rt[k]) return CP.rt[k]!;
  const city = cpCity(coById(s, cid)),
    d0 = cpD0(z, day),
    end = day === 0 ? Date.now() : d0 + 21 * 36e5;
  const R: Route = {
    pts: [],
    stops: [],
    trips: [],
    dist: 0,
    run: 0,
    idle: 0,
    stop: 0,
    max: 0,
    t0: 0,
    t1: 0,
  };
  if (v.st === 'Yet to Transmit') return (CP.rt[k] = R);
  const h = cpH(k);
  let x = v.x + (((h >>> 3) % 24) - 12),
    y = v.y + (((h >>> 7) % 24) - 12),
    hd = ((h % 360) * Math.PI) / 180,
    t = d0 + (6 + (h % 3)) * 36e5;
  R.t0 = t;
  R.pts.push({ x, y, t, spd: 0 });
  for (let i = 0; i < 2 + (h % 3) && t < end; i++) {
    const tt0 = t,
      sx = x,
      sy = y,
      n = 16 + (cpH(k + 'n' + i) % 22);
    let td = 0,
      mx = 0;
    for (let j = 0; j < n && t < end; j++) {
      if (j % 5 === 0) hd += (((cpH(k + i + '_' + j) % 100) - 50) * Math.PI) / 180;
      const sp = Math.round(v.lim * 0.35 + (cpH(k + 's' + i + '_' + j) % Math.round(v.lim * 0.85))),
        dt = 60000 + (cpH(k + 't' + i + '_' + j) % 90000),
        du = ((sp / 3.6) * dt) / 1000 / 111;
      x += Math.cos(hd) * du;
      y += Math.sin(hd) * du;
      if (Math.hypot(x, y) > 165) hd += Math.PI;
      t += dt;
      R.dist += du;
      td += du;
      R.run += dt;
      mx = Math.max(mx, sp);
      R.max = Math.max(R.max, sp);
      R.pts.push({ x, y, t, spd: sp });
    }
    R.trips.push({
      t0: tt0,
      t1: t,
      from: cpArea(city, sx, sy),
      to: cpArea(city, x, y),
      dist: td,
      max: mx,
    });
    const sd = (18 + (cpH(k + 'st' + i) % 95)) * 60000,
      idl = Math.round(sd * (0.1 + (cpH(k + 'i' + i) % 20) / 100));
    if (t + sd < end) {
      R.stops.push({
        x,
        y,
        t0: t,
        t1: t + sd,
        loc: cpArea(city, x, y) + ', ' + city.city,
        idle: idl,
      });
      R.idle += idl;
      t += sd;
      R.pts.push({ x, y, t, spd: 0 });
    }
  }
  R.t1 = t;
  R.stop = Math.max(0, R.t1 - R.t0 - R.run - R.idle);
  return (CP.rt[k] = R);
}
export const cpAt = (R: Route, t: number) => {
  const P = R.pts;
  if (!P.length) return null;
  if (t <= P[0]!.t) return P[0]!;
  for (let i = 1; i < P.length; i++)
    if (P[i]!.t >= t) {
      const a = P[i - 1]!,
        b = P[i]!,
        f = (t - a.t) / (b.t - a.t || 1);
      return { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f, t, spd: b.spd };
    }
  return P[P.length - 1]!;
};

/* ---------- entitlements: pages and modules come from the company's solutions (cmCaMods) ---------- */
export const CP_NAV: [string, string, string][] = [
  ['cdash', 'Dashboard', 'grid'],
  ['cpgrid', 'Grid View', 'list'],
  ['cplive', 'Map View', 'map'],
  ['cphist', 'Tracking', 'route'],
  ['cpmulti', 'Centralized Tracking', 'cols'],
  ['cpalerts', 'Alerts', 'bell'],
  ['manage', 'Manage', 'users'],
  ['creports', 'Reports', 'chart'],
  ['cpgroups', 'Groups', 'layers'],
  ['cpapps', 'All my apps', 'menu'],
];
export const CP_SOLPG: [string, string, string][] = [
  ['cpfuel', 'Fuel', 'fuel'],
  ['cptemp', 'Temperature', 'freeze'],
  ['cpwaste', 'Waste Collection', 'trash'],
];
export const CP_RAIL: [string, string[]][] = [
  ['Monitor', ['cdash', 'cpgrid', 'cplive', 'cphist', 'cpmulti', 'cpalerts']],
  ['Manage', ['manage']],
  ['Reports', ['creports']],
  ['Administration', ['cpgroups']],
];
export const CP_MANAGE = [
  'vehicle',
  'device',
  'sim',
  'operator',
  'user',
  'geoconfig',
  'geoassoc',
  'alertconfig',
  'requests',
  'csupport',
  'csub',
  'cops',
];
export function caMods(s: State, co?: Company): string[] {
  if (!co) return ['cdash', ...CP_MANAGE, 'cops'];
  const sl = co.sol.filter((k) => {
      const x = (co.subs || {})[k];
      return !x || !['Removed', 'Expired'].includes(subSt(x));
    }),
    gps = !sl.length || sl.some((k) => ['vt', 'fm', 'tm', 'at', 'wm'].includes(k));
  const al = alertsOf(s, co).filter((a) => !(co as any).dis?.[a]).length,
    rp = co.sol.reduce((n, k) => n + repOf(s, co, k).length, 0);
  return [
    'cdash',
    ...(gps ? ['cpgrid', 'cplive', 'cphist', 'cpmulti'] : []),
    ...(al ? ['cpalerts'] : []),
    ...(rp ? ['creports'] : []),
    'cpgroups',
    'cpapps',
    ...(sl.includes('fm') ? ['cpfuel'] : []),
    ...(sl.includes('tm') ? ['cptemp'] : []),
    ...(sl.includes('wm') ? ['cpwaste'] : []),
    'vehicle',
    'device',
    'sim',
    'operator',
    'user',
    ...(gps ? ['geoconfig', 'geoassoc'] : []),
    ...(al ? ['alertconfig'] : []),
    'requests',
    'csupport',
    'csub',
    'cops',
  ];
}
export const cpLabel = (id: string) =>
  (CP_NAV.concat(CP_SOLPG).find((x) => x[0] === id) || [])[1] || '';

/* ---------- the drawn city map (no external tiles) ---------- */
export function cpBg(city: City): string {
  if (CP.bg[city.city]) return CP.bg[city.city]!;
  const h0 = cpH(city.city);
  let s = '<rect x="-420" y="-420" width="840" height="840" fill="#EEF1EB"/>';
  for (let i = 0; i < 16; i++) {
    const h = cpH(city.city + 'p' + i);
    s += `<rect x="${(h % 380) - 190}" y="${((h >>> 9) % 300) - 150}" width="${10 + (h % 22)}" height="${8 + ((h >>> 5) % 16)}" rx="3" fill="#DDEBD3"/>`;
  }
  if (city.city !== 'Riyadh') {
    const D = city.city === 'Dubai';
    s += `<path d="M-420 ${D ? -150 : 120} C-200 ${D ? -110 : 150} 0 ${D ? -190 : 100} 420 ${D ? -140 : 170} L420 ${D ? -420 : 420} L-420 ${D ? -420 : 420}Z" fill="#CFE3F2"/>`;
  }
  for (let g = -250; g <= 250; g += 13)
    s += `<line x1="${g}" y1="-260" x2="${g + 6}" y2="260" class="cpst"/><line x1="-260" y1="${g}" x2="260" y2="${g - 5}" class="cpst"/>`;
  [48, 100, 155].forEach((r) => (s += `<ellipse rx="${r * 1.08}" ry="${r * 0.9}" class="cprd"/>`));
  for (let i = 0; i < 8; i++) {
    const a = (((h0 % 40) + i * 45) * Math.PI) / 180;
    s += `<line x1="0" y1="0" x2="${Math.cos(a) * 300}" y2="${Math.sin(a) * 300}" class="cphw"/>`;
  }
  return (CP.bg[city.city] = s);
}
export function cpFit(pts: { x: number; y: number }[], minW?: number) {
  if (!pts.length) return { x: -90, y: -60, w: 180, h: 120 };
  const xs = pts.map((p) => p.x),
    ys = pts.map((p) => p.y),
    x0 = Math.min(...xs),
    x1 = Math.max(...xs),
    y0 = Math.min(...ys),
    y1 = Math.max(...ys);
  const w = Math.max(minW || 50, (x1 - x0) * 1.3, (y1 - y0) * 1.3 * 1.6),
    h = w / 1.6;
  return { x: (x0 + x1) / 2 - w / 2, y: (y0 + y1) / 2 - h / 2, w, h };
}

/* ---------- the session ---------- */
export const coColor = (co: Company) =>
  ['#025EFE', '#0E7C66', '#B25E09', '#7A3FD1', '#C2185B', '#00838F'][
    (+String(co.id).replace(/\D/g, '') || 0) % 6
  ]!;
export const cdIni = (n: string) =>
  n
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0])
    .join('')
    .toUpperCase();

/** Starts View as Customer (the design's cdStartViewAs): only for the Partner's own active companies.
 *  A company-scoped token valid for 2 hours, a session record, a message to the customer and an audit entry. */
export function startVac(s: State, cid: string, back: string): boolean {
  const co = coById(s, cid);
  if (!co) return false;
  const by = ROLE_NAME;
  if ((co.ptn || '') !== '' || co.status !== 'Active') {
    audit(s, co.n, 'Security', 'Refused View as Customer for ' + by);
    return false;
  }
  const now = Date.now(),
    tok = {
      id: 'vac_' + now.toString(36) + '_' + cpH(co.id + by + now).toString(36),
      exp: now + 2 * 36e5,
    };
  s.CM.svs = s.CM.svs || [];
  s.CM.svs.unshift({
    co: co.id,
    by,
    start: now,
    end: null,
    kind: 'view-as',
    tok: tok.id,
    pages: [],
  });
  notify(
    s,
    co,
    brandName(s, co) +
      ' opened your platform with View as Customer. Their changes are recorded under their name.',
  );
  audit(
    s,
    co.n,
    'View as Customer',
    'Session started (token ' + tok.id + ', expires ' + cpHM(zoneOf(s, co), tok.exp) + ')',
  );
  s.vac = { co: co.id, by, at: now, tok, back };
  cpReset();
  return true;
}
/** Ends the session (Return to Partner portal, or the token expired). Returns where to go back to. */
export function endVac(s: State, why: '' | 'expired'): string {
  const v = s.vac;
  if (!v) return '/mvts-customers';
  const co = coById(s, v.co);
  const r = (s.CM.svs || []).find((x: any) => x.co === v.co && x.kind === 'view-as' && !x.end);
  if (r) r.end = Date.now();
  if (co)
    audit(s, co.n, 'View as Customer', why === 'expired' ? 'Session expired' : 'Session ended');
  s.vac = null;
  cpReset();
  return v.back || '/mvts-customers/' + v.co;
}
export const vacExpired = (s: State) => !!s.vac && Date.now() > s.vac.tok.exp;
/** Records the pages opened during the session (the design's svs[].pages). */
export function vacPage(s: State, page: string) {
  const v = s.vac;
  if (!v) return;
  const r = (s.CM.svs || []).find((x: any) => x.co === v.co && x.kind === 'view-as' && !x.end);
  if (r) {
    r.pages = r.pages || [];
    if (r.pages[r.pages.length - 1] !== page) r.pages.push(page);
  }
}
/** A direct link to a company this session can't open: refused and audited (the design's cpHashCheck). */
export function vacBlocked(s: State, cid: string) {
  const t = coById(s, cid);
  if (t)
    audit(
      s,
      t.n,
      'Security',
      'Blocked: ' + ROLE_NAME + ' tried to open this company by a direct link',
    );
}
/** The banner's company switch (cdSwitchViewAs): ends this session and opens the other company. */
export function switchVac(s: State, cid: string): boolean {
  const v = s.vac,
    co = coById(s, cid);
  if (!v || !co || cid === v.co) return false;
  const old = coById(s, v.co),
    r = (s.CM.svs || []).find((x: any) => x.co === v.co && x.kind === 'view-as' && !x.end);
  if (r) r.end = Date.now();
  if (old) audit(s, old.n, 'View as Customer', 'Session ended (switched to ' + co.n + ')');
  s.vac = null;
  return startVac(s, cid, v.back);
}

/* ---------- periods in the company's zone (cpPeriod) ---------- */
export function cpTodayIso(z: Zone): string {
  const p = parts(Date.now(), z.tz);
  return p.y + '-' + String(p.m).padStart(2, '0') + '-' + String(p.d).padStart(2, '0');
}
const dateStart = (z: Zone, iso: string) => {
  const [y, m, d] = String(iso).split('-').map(Number);
  return wall(z.tz, y!, m!, d!, 0);
};
export function cpPeriod(z: Zone, per: string, from?: string, to?: string): [number, number] {
  const p = parts(Date.now(), z.tz);
  switch (per) {
    case 'Yesterday':
      return [cpD0(z, 1), cpD0(z, 0)];
    case 'This week':
      return [cpD0(z, (new Date(Date.UTC(p.y, p.m - 1, p.d)).getUTCDay() + 6) % 7), Infinity];
    case 'This month':
      return [wall(z.tz, p.y, p.m, 1, 0), Infinity];
    case 'Last 7 days':
      return [cpD0(z, 6), Infinity];
    case 'Last 30 days':
      return [cpD0(z, 29), Infinity];
    case 'Custom range': {
      const a = from ? dateStart(z, from) : cpD0(z, 0),
        b = to ? dateStart(z, to) + 864e5 : Infinity;
      return [a, Math.max(a, b)];
    }
    default:
      return [cpD0(z, 0), Infinity];
  }
}
/** Resolve an active alert (data-cpres): recorded under the Partner's name, audited. */
export function cpResolve(s: State, cid: string, e: CpEvent) {
  const co = coById(s, cid);
  if (!co) return;
  s.cpres = s.cpres || {};
  (s.cpres[cid] = s.cpres[cid] || {})[e.id] = { by: ROLE_NAME, at: Date.now() };
  audit(s, co.n, 'Alerts', 'Resolved ' + e.n + ' on ' + e.v.plate, 'Active', 'Resolved');
}

/* ---------- Reports: the company's assigned reports, run on its own data (cpRepRun) ---------- */
export const cpRepIds = (s: State, co: Company): string[] =>
  [...new Set(co.sol.flatMap((k) => repOf(s, co, k)))].filter((id) => s.CM.pub.rep[id]);
export interface RepOut {
  id: string;
  name: string;
  per: string;
  grp: string;
  cols: string[];
  rows: (string | number)[][];
  at: number;
  tz: string;
}
export function cpRepRun(
  s: State,
  cid: string,
  id: string,
  per: string,
  grp: string,
  z: Zone,
  from?: string,
  to?: string,
): RepOut | null {
  const co = coById(s, cid),
    r = s.CM.pub.rep[id];
  if (!co || !r || !cpRepIds(s, co).includes(id)) return null;
  const fleet = cpFleet(s, cid).filter((v) => !grp || v.grp === grp),
    [pa, pb] = cpPeriod(z, per, from, to),
    days = [...Array(62).keys()].filter((n) => {
      const t = cpD0(z, n);
      return t >= pa && t < pb;
    }),
    DAYS = (d: number) => cpDay(z, cpD0(z, d)),
    rt = (v: CpVeh, d: number) => cpRoute(s, cid, v, d, z),
    city = cpCity(co),
    devT = (ms: number) => (ms ? cpDay(z, ms) + ', ' + cpHM(z, ms, true) : '—');
  let cols: string[];
  const rows: (string | number)[][] = [];
  const n = r.n;
  if (n === 'Trip Report') {
    cols = [
      'Vehicle',
      'Driver',
      'Date',
      'Start',
      'End',
      'From',
      'To',
      'Distance',
      'Duration',
      'Max speed',
    ];
    days.forEach((d) =>
      fleet.forEach((v) =>
        rt(v, d).trips.forEach((t) =>
          rows.push([
            v.plate,
            v.driver,
            DAYS(d),
            cpHM(z, t.t0),
            cpHM(z, t.t1),
            t.from,
            t.to,
            cpKm(t.dist),
            cpDur(t.t1 - t.t0),
            t.max + ' km/h',
          ]),
        ),
      ),
    );
  } else if (n === 'Daily Activity Report') {
    cols = ['Vehicle', 'Date', 'Running', 'Idle', 'Stopped', 'Distance', 'Max speed'];
    days.forEach((d) =>
      fleet.forEach((v) => {
        const R = rt(v, d);
        rows.push([
          v.plate,
          DAYS(d),
          cpDur(R.run),
          cpDur(R.idle),
          cpDur(R.stop),
          cpKm(R.dist),
          R.max + ' km/h',
        ]);
      }),
    );
  } else if (n === 'Vehicle Utilization Report') {
    cols = ['Vehicle', 'Group', 'Days', 'Running', 'Utilization'];
    fleet.forEach((v) => {
      const run = days.reduce((a, d) => a + rt(v, d).run, 0);
      rows.push([
        v.plate,
        v.grp,
        days.length,
        cpDur(run),
        Math.round((run / (days.length * 12 * 36e5)) * 100) + '%',
      ]);
    });
  } else if (n === 'Driver Behaviour Report') {
    cols = ['Driver', 'Vehicle', 'Overspeed', 'Harsh events', 'Score'];
    fleet.forEach((v) => {
      let os = 0;
      days.forEach((d) =>
        rt(v, d).pts.forEach((p) => {
          if (p.spd > v.lim) os++;
        }),
      );
      const hr = days.reduce((a, d) => a + (cpH(v.plate + 'h' + d) % 3), 0);
      rows.push([v.driver, v.plate, os, hr, Math.max(40, 100 - os * 2 - hr * 3)]);
    });
  } else if (n === 'Overspeed Report') {
    cols = ['Time', 'Vehicle', 'Driver', 'Speed', 'Limit', 'Location'];
    days.forEach((d) =>
      fleet.forEach((v) =>
        rt(v, d)
          .pts.filter((p) => p.spd > v.lim)
          .forEach((p) =>
            rows.push([
              DAYS(d) + ' ' + cpHM(z, p.t),
              v.plate,
              v.driver,
              p.spd + ' km/h',
              v.lim + ' km/h',
              cpArea(city, p.x, p.y),
            ]),
          ),
      ),
    );
  } else if (n === 'Harsh Driving Report') {
    cols = ['Time', 'Vehicle', 'Driver', 'Event', 'Location'];
    days.forEach((d) =>
      fleet.forEach((v) => {
        const R = rt(v, d);
        for (let i = 0; i < cpH(v.plate + 'h' + d) % 3 && R.pts.length; i++) {
          const p = R.pts[cpH(v.plate + d + 'p' + i) % R.pts.length]!;
          rows.push([
            DAYS(d) + ' ' + cpHM(z, p.t),
            v.plate,
            v.driver,
            i % 2 ? 'Harsh acceleration' : 'Harsh braking',
            cpArea(city, p.x, p.y),
          ]);
        }
      }),
    );
  } else if (n === 'Device Status Report') {
    cols = ['IMEI', 'Vehicle', 'Device status', 'Connectivity', 'Last message'];
    devices(s, [cid]).forEach((d) =>
      rows.push([
        d.imei,
        d.plate || 'Not mapped',
        d.status,
        nt(s, d),
        d.last ? devT(d.last) : 'No data received',
      ]),
    );
  } else if (n === 'No Transmission Report') {
    cols = ['IMEI', 'Vehicle', 'Last message', 'Silent for'];
    devices(s, [cid])
      .filter((d) => ['Not transmitting', 'Never'].includes(nt(s, d)))
      .forEach((d) =>
        rows.push([
          d.imei,
          d.plate || 'Not mapped',
          d.last ? devT(d.last) : 'Never',
          d.last ? cpDur(Date.now() - d.last) : '—',
        ]),
      );
  } else {
    cols = ['Vehicle', 'Group', 'Distance'];
    fleet.forEach((v) =>
      rows.push([v.plate, v.grp, cpKm(days.reduce((a, d) => a + rt(v, d).dist, 0))]),
    );
  }
  return {
    id,
    name: n,
    per: per === 'Custom range' ? (from || cpTodayIso(z)) + ' to ' + (to || cpTodayIso(z)) : per,
    grp: grp || 'All groups',
    cols,
    rows,
    at: Date.now(),
    tz: tzLabel(z.tz),
  };
}
/** Report export: audited, as in the design. */
export function cpRepAudit(s: State, cid: string, o: RepOut) {
  const co = coById(s, cid);
  if (co) audit(s, co.n, 'Reports', 'Exported ' + o.name + ' (' + o.per + ')');
}

/* ---------- the provider's brand as the customer sees it (cmBrand) ---------- */
export interface Brand {
  name: string;
  ini: string;
  color: string;
  email: string;
  phone: string;
  logo?: string;
}
export const BRAND0: Brand = {
  name: 'EIT Smart Track',
  ini: 'EIT',
  color: '#025EFE',
  email: 'support@eit.example',
  phone: '',
};
export function brandOf(s: State, co?: Company): Brand {
  const p = co && co.ptn && s.CM.ptns.find((x: any) => x.id === co.ptn);
  return p && p.own !== 'platform' && p.brand ? p.brand : BRAND0;
}
