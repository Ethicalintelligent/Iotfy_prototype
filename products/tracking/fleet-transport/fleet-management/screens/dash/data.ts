// Demo data of the Fleet Overview Dashboard design (Downloads "Fleet Overview Dashboard – Mockup",
// page "Fleet Dashboard – matches VTS prototype"), copied unchanged. Expenses, documents,
// maintenance, incidents, EMIs and challans have no tables yet, so these figures stay demo and the
// screen says so (root CLAUDE.md §8). Plates and models are replaced by the company's real vehicles
// where the screen has them (see Screen.tsx).
import { P } from './paths';

export type Path = string;

/* ------------------------------------------------------------------ shared colours of the design */

export const GLOSS = 'inset 0 0 0 1.5px rgba(255,255,255,.35), 0 2px 6px rgba(1,29,50,.12)';
export const GRAD_BRAND = 'linear-gradient(90deg, #009863 0%, #005965 100%)';

export const DATES = ['This Month', 'Last Month', 'Quarter', 'Year to Date'] as const;
export type Period = (typeof DATES)[number];

/** Same small hash the design uses to vary demo figures per period. */
export const hash = (s: string) => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
};

/* ------------------------------------------------------------------ Alerts strip */

const T = {
  RED: ['linear-gradient(135deg,#F90507 0%,#FF8887 100%)', 'inset 0 0 0 1.5px #FF8887'],
  BLUE: ['linear-gradient(135deg,#0363FF 0%,#74AAFF 100%)', 'inset 0 0 0 1.5px #74AAFF'],
  ORANGE: ['linear-gradient(135deg,#FF5A14 0%,#FF9447 100%)', 'inset 0 0 0 1.5px #FFA36B'],
  AMBER: ['linear-gradient(135deg,#F5A70A 0%,#FFD15C 100%)', 'inset 0 0 0 1.5px #FFD978'],
  TEAL: ['linear-gradient(135deg,#2B98A5 0%,#86D0D6 100%)', 'inset 0 0 0 1.5px #4FB3BE'],
  VIOLET: [
    'linear-gradient(90deg,#7C4DFF 0%,#B96CE0 100%)',
    'inset 0 0 0 1.5px rgba(255,255,255,.35)',
  ],
  GREEN: ['linear-gradient(90deg,#009863 0%,#005965 100%)', 'inset 0 0 0 1.5px #03AD86'],
} as const;

export const CHIPS: { label: string; count: number; c: readonly [string, string]; d: Path }[] = [
  { label: 'Insurance Expired', count: 2, c: T.RED, d: P.shield },
  { label: 'Service Overdue', count: 7, c: T.RED, d: P.wrench },
  { label: 'Document Expired', count: 2, c: T.RED, d: P.doc },
  { label: 'Vehicle Breakdown', count: 3, c: T.RED, d: P.car },
  { label: 'Accident Reported', count: 2, c: T.RED, d: P.alert },
  { label: 'EMI Overdue', count: 2, c: T.RED, d: P.rupee },
  { label: 'Challan Overdue', count: 3, c: T.ORANGE, d: P.rupee },
  { label: 'Insurance Expiring', count: 5, c: T.ORANGE, d: P.shield },
  { label: 'Service Due', count: 23, c: T.AMBER, d: P.wrench },
  { label: 'PUC Expiring', count: 6, c: T.AMBER, d: P.doc },
  { label: 'Fitness Expiring', count: 4, c: T.AMBER, d: P.doc },
  { label: 'Open Incidents', count: 5, c: T.ORANGE, d: P.alert },
  { label: 'Tyre Due', count: 9, c: T.TEAL, d: P.tyre },
  { label: 'Licence Expiring', count: 2, c: T.BLUE, d: P.user },
  { label: 'Rental Expiring', count: 3, c: T.VIOLET, d: P.key },
  { label: 'EMI Due', count: 14, c: T.GREEN, d: P.rupee },
];

/* ------------------------------------------------------------------ Fleet Status Summary */

export const STATUSES = [
  {
    key: 'all',
    name: 'All',
    tile: 'linear-gradient(135deg,#4E5A6B 0%,#94A0AF 100%)',
    sub: '#748093',
    d: P.car,
  },
  {
    key: 'active',
    name: 'Active',
    tile: 'linear-gradient(135deg,#005965 0%,#009863 100%)',
    sub: '#009863',
    d: P.check,
  },
  {
    key: 'available',
    name: 'Available',
    tile: 'linear-gradient(135deg,#2B98A5 0%,#86D0D6 100%)',
    sub: '#2B98A5',
    d: P.play,
  },
  {
    key: 'assigned',
    name: 'Assigned',
    tile: 'linear-gradient(135deg,#0363FF 0%,#74AAFF 100%)',
    sub: '#0363FF',
    d: P.user,
  },
  {
    key: 'maintenance',
    name: 'Under Maintenance',
    tile: 'linear-gradient(135deg,#FF5A14 0%,#FF9447 100%)',
    sub: '#E8500F',
    d: P.wrench,
  },
  {
    key: 'oos',
    name: 'Out of Service',
    tile: 'linear-gradient(135deg,#F90507 0%,#FF8887 100%)',
    sub: '#F90507',
    d: P.square,
  },
  {
    key: 'inactive',
    name: 'Inactive',
    tile: 'linear-gradient(135deg,#1F2328 0%,#6B7280 100%)',
    sub: '#0B1B2B',
    d: P.power,
  },
  {
    key: 'rental',
    name: 'Rental / Lease',
    tile: 'linear-gradient(90deg,#7C4DFF 0%,#B96CE0 100%)',
    sub: '#7C4DFF',
    d: P.key,
  },
] as const;
export type StatusKey = (typeof STATUSES)[number]['key'];

export const STATUS_SAMPLE: Record<StatusKey, number> = {
  all: 248,
  active: 212,
  available: 96,
  assigned: 116,
  maintenance: 14,
  oos: 6,
  inactive: 16,
  rental: 62,
};

/* Fleet Status Summary tiles (Azeem, 27 Nov 2026): one tile per count. Status, Operators and
   Ownership values each get their own tile, with the group name as a small label on top. */
export type SummaryKey = StatusKey | 'unassigned' | 'own' | 'rent' | 'lease';
export type SummaryCounts = Record<SummaryKey, number>;

const st = (k: StatusKey) => STATUSES.find((x) => x.key === k)!;
const tileOf = (k: StatusKey) => ({ tile: st(k).tile, sub: st(k).sub, d: st(k).d });
// Ownership tiles (Azeem, 27 Nov 2026): amber instead of the design's violet.
const AMBER = { tile: 'linear-gradient(135deg,#F5A70A 0%,#FFD15C 100%)', sub: '#B87A00' };

export const SUMMARY_TILES: {
  key: SummaryKey;
  group?: string;
  name: string;
  tile: string;
  sub: string;
  d: string;
}[] = [
  { key: 'all', group: 'Fleet', name: 'All', ...tileOf('all') },
  { key: 'active', group: 'Status', name: 'Active', ...tileOf('active') },
  { key: 'inactive', group: 'Status', name: 'Inactive', ...tileOf('inactive') },
  { key: 'assigned', group: 'Operators', name: 'Assigned', ...tileOf('assigned') },
  { key: 'unassigned', group: 'Operators', name: 'Un Assigned', ...tileOf('available'), d: P.user },
  { key: 'own', group: 'Ownership', name: 'Own', ...AMBER, d: P.shieldCheck },
  { key: 'rent', group: 'Ownership', name: 'Rent', ...AMBER, d: P.key },
  { key: 'lease', group: 'Ownership', name: 'Lease', ...AMBER, d: P.doc },
  { key: 'maintenance', group: 'Service', name: 'Under Maintenance', ...tileOf('maintenance') },
  { key: 'oos', group: 'Service', name: 'Out of Service', ...tileOf('oos') },
];

export const SUMMARY_SAMPLE: SummaryCounts = {
  ...STATUS_SAMPLE,
  unassigned: STATUS_SAMPLE.all - STATUS_SAMPLE.assigned,
  own: 186,
  rent: 22,
  lease: 40,
};

/* ------------------------------------------------------------------ Bar summary cards */

export const THEMES = {
  GREEN: {
    tile: 'linear-gradient(90deg, #009863 0%, #005965 100%)',
    tileRing: 'inset 0 0 0 1.5px #03AD86',
    accent: '#0E7F5E',
    statBg: 'var(--stx-bg-e7f8ef, #E7F8EF)',
    fills: [
      'linear-gradient(180deg,#0E7F5E 0%,#0A5C4A 100%)',
      'linear-gradient(180deg,#14A564 0%,#0E7F5E 100%)',
      '#5FC28D',
      '#9EDDBB',
      '#C6EBD8',
      '#C6EBD8',
      '#E7F8EF',
      '#E7F8EF',
    ],
  },
  BLUE: {
    tile: 'linear-gradient(135deg,#0363FF 0%,#74AAFF 100%)',
    tileRing: 'inset 0 0 0 1.5px #74AAFF',
    accent: '#025EFE',
    statBg: 'var(--stx-bg-ebf2ff, #EBF2FF)',
    fills: [
      'linear-gradient(180deg,#025EFE 0%,#0246B5 100%)',
      'linear-gradient(180deg,#2B7BFF 0%,#025EFE 100%)',
      '#74AAFF',
      '#9EC2FF',
      '#CFE0FF',
      '#CFE0FF',
      '#EBF2FF',
      '#EBF2FF',
    ],
  },
  // Fleet Expenses (Azeem, 27 Nov 2026): teal instead of the design's green.
  TEAL: {
    tile: 'linear-gradient(135deg,#1F7F8A 0%,#5CC0C9 100%)',
    tileRing: 'inset 0 0 0 1.5px #86D0D6',
    accent: '#1F7F8A',
    statBg: 'var(--stx-bg-e9f6f7, #E9F6F7)',
    fills: [
      'linear-gradient(180deg,#2B98A5 0%,#1F7F8A 100%)',
      'linear-gradient(180deg,#5CC0C9 0%,#2B98A5 100%)',
      '#86D0D6',
      '#B5E3E7',
      '#CBE9EC',
      '#CBE9EC',
      '#E9F6F7',
      '#E9F6F7',
    ],
  },
  RED: {
    tile: 'linear-gradient(135deg,#F90507 0%,#FF8887 100%)',
    tileRing: 'inset 0 0 0 1.5px #FF8887',
    accent: '#C3161A',
    statBg: 'var(--stx-bg-ffefef, #FFEFEF)',
    fills: [
      'linear-gradient(180deg,#F90507 0%,#C3161A 100%)',
      'linear-gradient(180deg,#FF4D4F 0%,#F90507 100%)',
      '#FF8887',
      '#FFB3B3',
      '#FFD3D3',
      '#FFD3D3',
      '#FFEFEF',
      '#FFEFEF',
    ],
  },
};

export type BarKind = 'monthly' | 'category' | 'incidents';
export interface BarKindDef {
  theme: (typeof THEMES)[keyof typeof THEMES];
  head: Path;
  title: string;
  subtitle: string;
  stats: [string, string, string, Path][];
  bars: [string, number, Path?][];
  barIcon?: Path;
  unit: string;
  rank: boolean;
  left: string;
  right: string;
  axis: string;
}

export const BAR_KINDS: Record<BarKind, BarKindDef> = {
  monthly: {
    theme: THEMES.TEAL,
    head: P.rupee,
    title: 'Fleet Expenses',
    subtitle: 'Posted fleet costs by month (₹ lakh)',
    stats: [
      ['18.6', 'L', 'Total (Nov)', P.rupee],
      ['8.9', 'L', 'Fuel', P.fuel],
      ['4.82', 'L', 'Maintenance', P.wrench],
      ['14.2', '₹/km', 'Cost per km', P.gauge],
    ],
    bars: [
      ['Jun', 15.2],
      ['Jul', 16.8],
      ['Aug', 17.1],
      ['Sep', 16.4],
      ['Oct', 19.3],
      ['Nov', 18.6],
    ],
    barIcon: P.rupee,
    unit: 'L',
    rank: false,
    left: 'Monthly spend',
    right: '-4% vs Oct',
    axis: 'Fleet Expenditure by Month (₹ lakh)',
  },
  category: {
    theme: THEMES.BLUE,
    head: P.chart,
    title: 'Expense by Category',
    subtitle: 'Where fleet money went this month (₹ lakh)',
    stats: [
      ['18.6', 'L', 'Total Expenses', P.rupee],
      ['6.3', 'L', 'EMI Due (Nov)', P.ticket],
      ['16,800', '₹', 'Outstanding Fines', P.alert],
      ['7.5', 'K', 'Avg per Vehicle', P.car],
    ],
    bars: [
      ['Fuel', 8.9, P.fuel],
      ['Maintenance', 4.8, P.wrench],
      ['Rental', 1.6, P.key],
      ['Tyre', 1.2, P.tyre],
      ['Documents', 0.9, P.shield],
      ['Misc', 0.9, P.box],
      ['Fines', 0.3, P.alert],
    ],
    unit: 'L',
    rank: true,
    left: 'Highest Category',
    right: 'Lowest Category',
    axis: 'Expenses by Category (₹ lakh)',
  },
  incidents: {
    theme: THEMES.RED,
    head: P.alert,
    title: 'Incident Summary',
    subtitle: 'Accidents, breakdowns and claims by month',
    stats: [
      ['5', '', 'Incidents (Nov)', P.alert],
      ['2', '', 'Accidents', P.car],
      ['3', '', 'Breakdowns', P.wrench],
      ['1.36', 'L', 'Repair Cost', P.rupee],
    ],
    bars: [
      ['Jun', 4],
      ['Jul', 6],
      ['Aug', 3],
      ['Sep', 5],
      ['Oct', 7],
      ['Nov', 5],
    ],
    barIcon: P.alert,
    unit: '',
    rank: false,
    left: 'Incidents per month',
    right: '3 open claims',
    axis: 'Incidents by Month',
  },
};
/** The stat boxes for one month of a monthly bar card (Fleet Expenses, Incident Summary).
 *  The design gives the figures for the last month (Nov) only; other months keep Nov's split,
 *  scaled to that month's bar (demo data). `right` is the month-on-month change line. */
export function monthStats(
  kind: BarKind,
  i: number,
  vals: number[],
): { stats: BarKindDef['stats']; right: string } {
  const k = BAR_KINDS[kind];
  const last = vals.length - 1;
  const month = k.bars[i]![0];
  const v = vals[i]!;
  const r = vals[last] ? v / vals[last]! : 1;
  const like = (orig: string, n: number) => {
    const dec = (orig.split('.')[1] ?? '').length;
    return n.toFixed(dec);
  };
  const label = (l: string) => l.replace(/\(([A-Z][a-z]{2})\)/, `(${month})`);
  let stats: BarKindDef['stats'];
  if (kind === 'incidents') {
    const [inc, acc, brk, cost] = k.stats as [
      BarKindDef['stats'][number],
      BarKindDef['stats'][number],
      BarKindDef['stats'][number],
      BarKindDef['stats'][number],
    ];
    const accidents = Math.round(v * (Number(acc[0]) / Number(inc[0])));
    stats = [
      [String(v), inc[1], label(inc[2]), inc[3]],
      [String(accidents), acc[1], acc[2], acc[3]],
      [String(v - accidents), brk[1], brk[2], brk[3]],
      [like(cost[0], Number(cost[0]) * r), cost[1], cost[2], cost[3]],
    ];
  } else {
    stats = k.stats.map(([val, unit, l, d], j) => [
      j === 0 ? like(val, v) : like(val, Number(val) * r),
      unit,
      label(l),
      d,
    ]);
  }
  let right = k.right;
  if (kind === 'monthly') {
    if (i === 0) right = 'First month shown';
    else {
      const prev = vals[i - 1]!;
      const pct = prev ? Math.round(((v - prev) / prev) * 100) : 0;
      right = `${pct > 0 ? '+' : ''}${pct}% vs ${k.bars[i - 1]![0]}`;
    }
  }
  return { stats, right };
}

export const BAR_MULT: Record<Period, number> = {
  'This Month': 1,
  'Last Month': 1.04,
  Quarter: 2.9,
  'Year to Date': 10.6,
};

/* ------------------------------------------------------------------ Monitor cards */

export const MONITOR_THEMES = {
  PURPLE: {
    tile: 'linear-gradient(90deg, #7C4DFF 0%, #B96CE0 100%)',
    tileRing: 'inset 0 0 0 1.5px var(--stx-ln-ffffff59, rgba(255,255,255,.35))',
    pillBg:
      'linear-gradient(90deg, var(--stx-bg-ede2fd, #EDE2FD) 0%, var(--stx-bg-efebfe, #EFEBFE) 50%, var(--stx-bg-f2f0fd, #F2F0FD) 100%)',
    pillSoft: 'var(--stx-bg-f2ecff, #F2ECFF)',
    pillRing: 'var(--stx-ln-e4dafb, #E4DAFB)',
    barFill: 'linear-gradient(90deg, #7C4DFF 0%, #B96CE0 100%)',
  },
  ORANGE: {
    tile: 'linear-gradient(135deg,#FF5A14 0%,#FF9447 100%)',
    tileRing: 'inset 0 0 0 1.5px #FFA36B',
    pillBg:
      'linear-gradient(90deg, var(--stx-bg-ffe9dc, #FFE9DC) 0%, var(--stx-bg-fff1e8, #FFF1E8) 50%, var(--stx-bg-fff6f0, #FFF6F0) 100%)',
    pillSoft: 'var(--stx-bg-fff1e8, #FFF1E8)',
    pillRing: 'var(--stx-ln-ffd9c2, #FFD9C2)',
    barFill: 'linear-gradient(90deg, #FF5A14 0%, #FF9447 100%)',
  },
};

export type MonitorKind = 'documents' | 'maintenance';
export interface MonitorKindDef {
  theme: (typeof MONITOR_THEMES)[keyof typeof MONITOR_THEMES];
  head: Path;
  title: string;
  subtitle: string;
  pillMain: string;
  pills: string[];
  /** label, value, icon, colour, dot, alert opened on click */
  boxes: [string, number | string, Path, string, boolean, string | null][];
  rows: [string, number, Path][];
  rowNote: string;
}

export const MONITOR_KINDS: Record<MonitorKind, MonitorKindDef> = {
  documents: {
    theme: MONITOR_THEMES.PURPLE,
    head: P.docCheck,
    title: 'Document Compliance (Today)',
    subtitle: 'Expiry and verification of vehicle documents',
    pillMain: 'Documents Tracked - 1,240',
    pills: ['Expired - 4', 'Expiring (30 d) - 30'],
    boxes: [
      ['Expired Documents', 4, P.docX, '#FF4D4F', true, 'Document Expired'],
      ['Expiring in 7 Days', 8, P.docClock, '#FF4D4F', false, 'Insurance Expiring'],
      ['Expiring in 30 Days', 30, P.docClock, '#7C4DFF', false, 'PUC Expiring'],
      ['Pending Verification', 7, P.docCheck, '#7C4DFF', false, 'Verification Pending'],
    ],
    rows: [
      ['Insurance', 12, P.shield],
      ['Pollution / PUC', 11, P.wind],
      ['Fitness Certificate', 7, P.heart],
      ['Registration / RC', 4, P.id],
      ['Permit', 4, P.route],
    ],
    rowNote: 'expired or expiring within 30 days',
  },
  maintenance: {
    theme: MONITOR_THEMES.ORANGE,
    head: P.wrench,
    title: 'Service & Maintenance',
    subtitle: 'Schedules and work orders this month',
    pillMain: 'On-time Service - 88%',
    pills: ['Completed - 57', 'Open WOs - 21'],
    boxes: [
      ['Service Due (7 days)', 23, P.cal, '#FF5A14', false, 'Service Due'],
      ['Service Overdue', 7, P.cal, '#FF4D4F', true, 'Service Overdue'],
      ['Maintenance Overdue', 5, P.wrench, '#FF4D4F', false, 'Maintenance Overdue'],
      ['Avg Repair Time', '1.8 d', P.clock, '#FF5A14', false, null],
    ],
    rows: [
      ['Submitted', 4, P.send],
      ['Approved', 3, P.check],
      ['Assigned', 5, P.user],
      ['In Progress', 6, P.wrench],
      ['Pending Verification', 3, P.clip],
      ['Completed (Nov)', 57, P.check],
    ],
    rowNote: 'work orders',
  },
};

/* ------------------------------------------------------------------ Fleet Alert Summary */

export const PERIODS = ['Overdue', 'Today', 'Next 7 days', 'Next 30 days'];
export const ALERT_RGB: Record<
  'green' | 'blue' | 'amber' | 'teal' | 'red',
  [number, number, number]
> = {
  green: [20, 165, 100],
  blue: [43, 123, 255],
  amber: [245, 167, 10],
  teal: [43, 152, 165],
  red: [255, 36, 36],
};
export const ALERT_CATS: {
  name: string;
  alerts: [string, string];
  c: keyof typeof ALERT_RGB;
  hue: string;
  v: number[];
  d: Path;
}[] = [
  {
    name: 'Insurance',
    alerts: ['Insurance Expired', 'Insurance Expiring'],
    c: 'red',
    hue: '#FF1F1F',
    v: [2, 1, 3, 5],
    d: P.shield,
  },
  {
    name: 'Registration',
    alerts: ['Registration Expired', 'Registration Expiring'],
    c: 'blue',
    hue: '#0363FF',
    v: [1, 0, 1, 3],
    d: P.id,
  },
  {
    name: 'Fitness & Permit',
    alerts: ['Document Expired', 'Fitness Expiring'],
    c: 'teal',
    hue: '#2B98A5',
    v: [1, 0, 2, 6],
    d: P.docCheck,
  },
  {
    name: 'Pollution (PUC)',
    alerts: ['Document Expired', 'PUC Expiring'],
    c: 'green',
    hue: '#0E7F5E',
    v: [1, 1, 2, 6],
    d: P.wind,
  },
  {
    name: 'Service',
    alerts: ['Service Overdue', 'Service Due'],
    c: 'amber',
    hue: '#FF5A14',
    v: [7, 3, 23, 41],
    d: P.wrench,
  },
  {
    name: 'EMI & Challans',
    alerts: ['EMI Overdue', 'EMI Due'],
    c: 'red',
    hue: '#C3161A',
    v: [5, 2, 9, 18],
    d: P.rupee,
  },
  {
    name: 'Rental Contracts',
    alerts: ['Rental Return Overdue', 'Rental Expiring'],
    c: 'blue',
    hue: '#7C4DFF',
    v: [1, 0, 1, 3],
    d: P.key,
  },
  {
    name: 'Driver Licence',
    alerts: ['Licence Expired', 'Licence Expiring'],
    c: 'teal',
    hue: '#2B98A5',
    v: [1, 0, 1, 2],
    d: P.user,
  },
];
export const ALERT_ALPHA = [0.34, 0.25, 0.18, 0.13];
export const TOTAL_COLORS = ['#C3161A', '#0E7F5E', '#025EFE', '#2B98A5'];

/* ------------------------------------------------------------------ Maintenance Distribution */

export const MAINT_TYPES = [
  {
    name: 'Preventive',
    tile: 'linear-gradient(135deg,#005965 0%,#009863 100%)',
    text: 'var(--stx-fg-009863, #009863)',
    tint: 'var(--stx-bg-e7f8ef, #E7F8EF)',
    ring: 'var(--stx-ln-c6ebd8, #C6EBD8)',
    bar: '#009863',
    glow: 'rgba(0,152,99,.14)',
    d: P.shieldCheck,
  },
  {
    name: 'Corrective',
    tile: 'linear-gradient(135deg,#0363FF 0%,#74AAFF 100%)',
    text: 'var(--stx-fg-0363ff, #0363FF)',
    tint: 'var(--stx-bg-ebf2ff, #EBF2FF)',
    ring: 'var(--stx-ln-cfe0ff, #CFE0FF)',
    bar: '#0363FF',
    glow: 'rgba(3,99,255,.14)',
    d: P.wrench,
  },
  {
    name: 'Breakdown',
    tile: 'linear-gradient(135deg,#F90507 0%,#FF8887 100%)',
    text: 'var(--stx-fg-f90507, #F90507)',
    tint: 'var(--stx-bg-ffefef, #FFEFEF)',
    ring: 'var(--stx-ln-ffd3d3, #FFD3D3)',
    bar: '#F90507',
    glow: 'rgba(249,5,7,.14)',
    d: P.alert,
  },
  {
    name: 'Inspection',
    tile: 'linear-gradient(135deg,#2B98A5 0%,#86D0D6 100%)',
    text: 'var(--stx-fg-2b98a5, #2B98A5)',
    tint: 'var(--stx-bg-e9f6f7, #E9F6F7)',
    ring: 'var(--stx-ln-cbe9ec, #CBE9EC)',
    bar: '#2B98A5',
    glow: 'rgba(43,152,165,.14)',
    d: P.checkSquare,
  },
];
/** Cost in ₹ lakh; jobs = work orders closed in the period. */
export const MAINT_SAMPLE = {
  totalCost: 4.82,
  workOrders: 78,
  jobs: [34, 22, 9, 13],
  cost: [1.83, 1.64, 1.05, 0.3],
  pct: [38, 34, 21.8, 6.2],
};
export const MAINT_MULT: Record<Period, number> = {
  'This Month': 1,
  'Last Month': 1.05,
  Quarter: 2.9,
  'Year to Date': 10.6,
};

/* ------------------------------------------------------------------ Renewal Due */

export const BUCKETS = [
  {
    range: 'Overdue',
    text: 'var(--stx-fg-c3161a, #C3161A)',
    tint: 'var(--stx-bg-ffefef, #FFEFEF)',
    ring: 'var(--stx-ln-ffd3d3, #FFD3D3)',
    wave: 'rgba(195,22,26,.10)',
  },
  {
    range: '0–7 days',
    text: 'var(--stx-fg-e0161a, #E0161A)',
    tint: 'var(--stx-bg-ffecec, #FFECEC)',
    ring: 'var(--stx-ln-ffd3d3, #FFD3D3)',
    wave: 'rgba(255,36,36,.10)',
  },
  {
    range: '8–15 days',
    text: 'var(--stx-fg-e8500f, #E8500F)',
    tint: 'var(--stx-bg-fff1e8, #FFF1E8)',
    ring: 'var(--stx-ln-ffd9c2, #FFD9C2)',
    wave: 'rgba(255,90,20,.12)',
  },
  {
    range: '16–30 days',
    text: 'var(--stx-fg-ff2424, #FF2424)',
    tint: 'var(--stx-bg-ffefef, #FFEFEF)',
    ring: 'var(--stx-ln-ffd3d3, #FFD3D3)',
    wave: 'rgba(255,36,36,.12)',
  },
  {
    range: '31–45 days',
    text: 'var(--stx-fg-7c4dff, #7C4DFF)',
    tint: 'var(--stx-bg-f2ecff, #F2ECFF)',
    ring: 'var(--stx-ln-e4dafb, #E4DAFB)',
    wave: 'rgba(124,77,255,.12)',
  },
  {
    range: '46–60 days',
    text: 'var(--stx-fg-025efe, #025EFE)',
    tint: 'var(--stx-bg-ebf2ff, #EBF2FF)',
    ring: 'var(--stx-ln-cfe0ff, #CFE0FF)',
    wave: 'rgba(43,123,255,.12)',
  },
  {
    range: '61–90 days',
    text: 'var(--stx-fg-2b98a5, #2B98A5)',
    tint: 'var(--stx-bg-e9f6f7, #E9F6F7)',
    ring: 'var(--stx-ln-cbe9ec, #CBE9EC)',
    wave: 'rgba(43,152,165,.14)',
  },
  {
    range: '90+ days',
    text: '#C98A00',
    tint: 'var(--stx-bg-fff3e0, #FFF3E0)',
    ring: 'var(--stx-ln-ffe2a8, #FFE2A8)',
    wave: 'rgba(245,167,10,.16)',
  },
];
export const RENEWAL_SAMPLE = [6, 9, 12, 18, 24, 21, 37, 1113];

/* ------------------------------------------------------------------ Vehicles (Top 10 and ranking) */

/** Picture keys; mapped to the VTS vehicle pictures in images.ts. */
export type VehImg = 'tanker' | 'pickup' | 'van' | 'dump' | 'minibus' | 'sedan' | 'box' | 'mixer';

export interface DemoVehicle {
  plate: string;
  model: string;
  type: string;
  img: VehImg;
  cost: number;
  svc: number;
  inc: number;
}

export const FLEET: DemoVehicle[] = [
  {
    plate: 'TN-32 AR 4532',
    model: 'Tata Prima 4028',
    type: 'Heavy Truck',
    img: 'tanker',
    cost: 1.42,
    svc: 9,
    inc: 3,
  },
  {
    plate: 'TN-09 BX 4412',
    model: 'Ashok Leyland Dost',
    type: 'Light Truck',
    img: 'pickup',
    cost: 1.18,
    svc: 7,
    inc: 1,
  },
  {
    plate: 'KA-05 MJ 1123',
    model: 'Eicher Pro 2049',
    type: 'Delivery Truck',
    img: 'box',
    cost: 1.06,
    svc: 8,
    inc: 2,
  },
  {
    plate: 'TN-22 GH 5518',
    model: 'Tata Signa 2823',
    type: 'Dump Truck',
    img: 'dump',
    cost: 0.97,
    svc: 6,
    inc: 4,
  },
  {
    plate: 'AP-39 KL 2290',
    model: 'BharatBenz 1617',
    type: 'Tanker',
    img: 'tanker',
    cost: 0.91,
    svc: 5,
    inc: 1,
  },
  {
    plate: 'TN-18 VW 6602',
    model: 'Schwing Stetter',
    type: 'Concrete Mixer',
    img: 'mixer',
    cost: 0.88,
    svc: 6,
    inc: 2,
  },
  {
    plate: 'TN-07 AC 9087',
    model: 'Force Traveller',
    type: 'Passenger Van',
    img: 'van',
    cost: 0.74,
    svc: 4,
    inc: 2,
  },
  {
    plate: 'TN-11 PQ 3301',
    model: 'Tata Winger',
    type: 'Minibus',
    img: 'minibus',
    cost: 0.66,
    svc: 5,
    inc: 1,
  },
  {
    plate: 'KL-08 TU 1140',
    model: 'Honda City',
    type: 'Sedan',
    img: 'sedan',
    cost: 0.41,
    svc: 3,
    inc: 1,
  },
  {
    plate: 'TN-02 ZE 7765',
    model: 'Mahindra Bolero',
    type: 'Pickup',
    img: 'pickup',
    cost: 0.38,
    svc: 3,
    inc: 0,
  },
];

export type TopKind = 'cost' | 'service' | 'incident';
export const TOP_KINDS: Record<
  TopKind,
  {
    key: 'cost' | 'svc' | 'inc';
    unit: string;
    title: string;
    subtitle: string;
    tile: string;
    tileRing: string;
    fmt: (v: number) => string;
  }
> = {
  cost: {
    key: 'cost',
    unit: 'L',
    title: 'Top 10 High-Cost Vehicles',
    subtitle: 'Highest total running cost (₹ lakh)',
    tile: 'linear-gradient(90deg, #009863 0%, #005965 100%)',
    tileRing: 'inset 0 0 0 1.5px #03AD86',
    fmt: (v) => '₹' + v.toFixed(2),
  },
  service: {
    key: 'svc',
    unit: 'jobs',
    title: 'Top 10 Service-Frequency Vehicles',
    subtitle: 'Most work orders raised this period',
    tile: 'linear-gradient(135deg,#FF5A14 0%,#FF9447 100%)',
    tileRing: 'inset 0 0 0 1.5px #FFA36B',
    fmt: (v) => String(v),
  },
  incident: {
    key: 'inc',
    unit: 'cases',
    title: 'Top 10 Incident-Prone Vehicles',
    subtitle: 'Accidents, breakdowns and claims',
    tile: 'linear-gradient(135deg,#F90507 0%,#FF8887 100%)',
    tileRing: 'inset 0 0 0 1.5px #FF8887',
    fmt: (v) => String(v),
  },
};
export const TOP_MULT: Record<Period, number> = {
  'This Month': 1,
  'Last Month': 1.05,
  Quarter: 2.9,
  'Year to Date': 10.6,
};

/* ------------------------------------------------------------------ Ranking tables */

export interface RankSource {
  name: string;
  vid: string;
  model: string;
  /** drivers: licence days left; vehicles: open alerts */
  days: number;
  /** drivers: incidents; vehicles: overdue services */
  a: number;
  /** drivers: challans; vehicles: pending documents */
  b: number;
  score: number;
  /** driver photo index, or vehicle picture key */
  photo: number | VehImg;
}

export const DRIVERS: RankSource[] = [
  {
    name: 'Daniel Cho',
    vid: 'DRV-1042',
    model: 'TN-32 AR 4532 · Tata Prima',
    days: 412,
    a: 0,
    b: 0,
    score: 98,
    photo: 0,
  },
  {
    name: 'Maria Okeke',
    vid: 'DRV-1017',
    model: 'KA-05 MJ 1123 · Eicher Pro',
    days: 236,
    a: 0,
    b: 1,
    score: 95,
    photo: 1,
  },
  {
    name: 'James Rivera',
    vid: 'DRV-1088',
    model: 'TN-09 BX 4412 · AL Dost',
    days: 188,
    a: 1,
    b: 0,
    score: 92,
    photo: 2,
  },
  {
    name: 'Arjun Mehta',
    vid: 'DRV-1103',
    model: 'TN-07 AC 9087 · Traveller',
    days: 24,
    a: 1,
    b: 2,
    score: 86,
    photo: 0,
  },
  {
    name: 'Priya Nair',
    vid: 'DRV-1121',
    model: 'AP-39 KL 2290 · BharatBenz',
    days: 9,
    a: 2,
    b: 1,
    score: 79,
    photo: 1,
  },
];

export const ATTENTION: RankSource[] = [
  {
    name: 'Tata Signa 2823',
    vid: 'TN-22 GH 5518',
    model: 'Dump Truck · Depot North',
    days: 6,
    a: 2,
    b: 2,
    score: 48,
    photo: 'dump',
  },
  {
    name: 'Tata Prima 4028',
    vid: 'TN-32 AR 4532',
    model: 'Heavy Truck · Depot South',
    days: 5,
    a: 1,
    b: 2,
    score: 55,
    photo: 'tanker',
  },
  {
    name: 'BharatBenz 1617',
    vid: 'AP-39 KL 2290',
    model: 'Tanker · Depot East',
    days: 4,
    a: 1,
    b: 1,
    score: 61,
    photo: 'tanker',
  },
  {
    name: 'Schwing Stetter',
    vid: 'TN-18 VW 6602',
    model: 'Concrete Mixer · Depot North',
    days: 3,
    a: 1,
    b: 1,
    score: 66,
    photo: 'mixer',
  },
  {
    name: 'Eicher Pro 2049',
    vid: 'KA-05 MJ 1123',
    model: 'Delivery Truck · Depot West',
    days: 3,
    a: 0,
    b: 2,
    score: 70,
    photo: 'box',
  },
  {
    name: 'Force Traveller',
    vid: 'TN-07 AC 9087',
    model: 'Passenger Van · Depot South',
    days: 2,
    a: 1,
    b: 0,
    score: 74,
    photo: 'van',
  },
];

export type RankKind = 'drivers' | 'vehicles';
export const RANK_KINDS: Record<
  RankKind,
  {
    rows: RankSource[];
    title: string;
    subtitle: string;
    asc: boolean;
    tile: string;
    tileRing: string;
    cols: string[];
  }
> = {
  drivers: {
    rows: DRIVERS,
    title: 'Driver Compliance',
    subtitle: 'Ranked by compliance score',
    asc: false,
    tile: 'linear-gradient(135deg,#1360F5 0%,#79AEFF 100%)',
    tileRing: 'inset 0 0 0 1.5px #8BB8FF',
    cols: ['Rank', 'Driver Details', 'Licence Valid', 'Incidents', 'Challans', 'Compliance'],
  },
  vehicles: {
    rows: ATTENTION,
    title: 'Vehicles Needing Attention',
    subtitle: 'Lowest health score first',
    asc: true,
    tile: 'linear-gradient(135deg,#FF5A14 0%,#FF9447 100%)',
    tileRing: 'inset 0 0 0 1.5px #FFA36B',
    cols: [
      'Rank',
      'Vehicle Details',
      'Open Alerts',
      'Overdue Service',
      'Pending Docs',
      'Health Score',
    ],
  },
};
export const RANK_MULT: Record<Period, number> = {
  'This Month': 1,
  'Last Month': 1,
  Quarter: 3,
  'Year to Date': 11,
};
/* dark-vars: skip, fg, bg (tools/design-import/dark-vars.cjs) */
export const grade = (s: number): [string, string, string] =>
  s >= 95
    ? ['Excellent', 'var(--stx-fg-0e8a3a, #0E8A3A)', 'var(--stx-bg-e7f8ef, #E7F8EF)']
    : s >= 90
      ? ['Very Good', 'var(--stx-fg-009863, #009863)', 'var(--stx-bg-e7f8ef, #E7F8EF)']
      : s >= 80
        ? ['Good', 'var(--stx-fg-b86e00, #B86E00)', 'var(--stx-bg-fff3e0, #FFF3E0)']
        : s >= 65
          ? ['Needs Review', 'var(--stx-fg-c3161a, #C3161A)', 'var(--stx-bg-ffecec, #FFECEC)']
          : ['Critical', 'var(--stx-fg-c3161a, #C3161A)', 'var(--stx-bg-ffecec, #FFECEC)'];

/* ------------------------------------------------------------------ Affected-vehicles panel */

const SEV_RING = 'inset 0 0 0 1.5px rgba(255,255,255,.35), 0 2px 6px rgba(1,29,50,.12)';
export const SEV = {
  crit: {
    color: 'var(--stx-fg-c3161a, #C3161A)',
    tint: 'var(--stx-bg-ffefef, #FFEFEF)',
    tile: 'linear-gradient(135deg,#F90507 0%,#FF8887 100%)',
    tileRing: SEV_RING,
    label: 'Critical',
  },
  warn: {
    color: 'var(--stx-fg-e8500f, #E8500F)',
    tint: 'var(--stx-bg-fff1e8, #FFF1E8)',
    tile: 'linear-gradient(135deg,#FF5A14 0%,#FF9447 100%)',
    tileRing: SEV_RING,
    label: 'Warning',
  },
  info: {
    color: 'var(--stx-fg-025efe, #025EFE)',
    tint: 'var(--stx-bg-ebf2ff, #EBF2FF)',
    tile: 'linear-gradient(135deg,#0363FF 0%,#74AAFF 100%)',
    tileRing: SEV_RING,
    label: 'Info',
  },
};

export const GROUP_ICON: Record<string, Path> = {
  Documents: P.doc,
  'Service & Maintenance': P.wrench,
  'Safety & Incidents': P.alert,
  'Finance & Contracts': P.rupee,
  'Tyres & Accessories': P.tyre,
  Drivers: P.user,
};

export const DEMO_PLATES = [
  'TN-32 AR 4532',
  'KA-05 MJ 1123',
  'TN-09 BX 4412',
  'TN-22 GH 5518',
  'AP-39 KL 2290',
  'TN-18 VW 6602',
  'TN-07 AC 9087',
  'TN-11 PQ 3301',
  'KL-08 TU 1140',
  'TN-02 ZE 7765',
  'KA-51 RT 4402',
  'MH-12 QX 5521',
];

type Mode = 'left' | 'since' | 'over' | 'today';
export const ALERT_DEFS: [string, string, keyof typeof SEV, number, string, Mode, string[]][] = [
  [
    'Insurance Expiring',
    'Documents',
    'warn',
    5,
    'Expiry Date',
    'left',
    ['Policy NI-48211', 'Policy NI-50937', 'Policy NI-51102'],
  ],
  ['Insurance Expired', 'Documents', 'crit', 2, 'Expired On', 'since', ['Policy NI-40218']],
  ['Registration Expiring', 'Documents', 'warn', 3, 'Expiry Date', 'left', ['RC renewal']],
  ['Registration Expired', 'Documents', 'crit', 1, 'Expired On', 'since', ['RC']],
  ['Fitness Expiring', 'Documents', 'warn', 4, 'Expiry Date', 'left', ['Fitness certificate']],
  [
    'Permit Expiring',
    'Documents',
    'warn',
    2,
    'Expiry Date',
    'left',
    ['National permit', 'Route permit'],
  ],
  ['PUC Expiring', 'Documents', 'warn', 6, 'Expiry Date', 'left', ['PUC certificate']],
  ['Document Expired', 'Documents', 'crit', 2, 'Expired On', 'since', ['PUC', 'Fitness']],
  [
    'Verification Pending',
    'Documents',
    'info',
    7,
    'Uploaded On',
    'since',
    ['Insurance', 'RC', 'Permit'],
  ],
  [
    'Document Rejected',
    'Documents',
    'warn',
    2,
    'Checked On',
    'since',
    ['Insurance · name mismatch', 'PUC · illegible copy'],
  ],
  [
    'Service Due',
    'Service & Maintenance',
    'warn',
    23,
    'Next Due',
    'left',
    ['PM 10,000 km', 'Oil change', 'Brake check', 'Air filter'],
  ],
  [
    'Service Overdue',
    'Service & Maintenance',
    'crit',
    7,
    'Due Date',
    'over',
    ['Oil change', '20,000 km service', 'Brake check'],
  ],
  [
    'Maintenance Overdue',
    'Service & Maintenance',
    'warn',
    5,
    'Planned Completion',
    'over',
    ['WO-1043 · Sri Auto Works', 'WO-1038 · City Motors'],
  ],
  [
    'Open Incidents',
    'Safety & Incidents',
    'warn',
    5,
    'Incident Date',
    'since',
    ['Collision · Critical', 'Breakdown · High', 'Breakdown · Medium'],
  ],
  [
    'Vehicle Breakdown',
    'Safety & Incidents',
    'crit',
    3,
    'Reported On',
    'since',
    ['Engine overheating', 'Clutch failure', 'Battery dead'],
  ],
  [
    'Accident Reported',
    'Safety & Incidents',
    'crit',
    2,
    'Incident Date',
    'since',
    ['Collision · claim open', 'Third-party · claim open'],
  ],
  [
    'Critical Defect',
    'Safety & Incidents',
    'crit',
    1,
    'Reported On',
    'since',
    ['Brake pedal / parking brake · WO-1043'],
  ],
  [
    'Inspection Issue (O.T.S)',
    'Safety & Incidents',
    'warn',
    14,
    'Inspection Date',
    'today',
    ['Brake lights', 'Tyres', 'Wipers / washer', 'Seat belts'],
  ],
  [
    'Safety Restriction',
    'Safety & Incidents',
    'crit',
    1,
    'Since',
    'since',
    ['Brake defect · not cleared'],
  ],
  [
    'EMI Due',
    'Finance & Contracts',
    'info',
    14,
    'Due Date',
    'left',
    ['HDFC · ₹42,600', 'Tata Capital · ₹55,600', 'ICICI · ₹38,900'],
  ],
  [
    'EMI Overdue',
    'Finance & Contracts',
    'crit',
    2,
    'Due Date',
    'over',
    ['HDFC #22 · ₹62,400', 'Tata Capital #14 · ₹55,600'],
  ],
  [
    'Challan Due',
    'Finance & Contracts',
    'warn',
    4,
    'Due Date',
    'left',
    ['Signal jump · ₹1,500', 'No parking · ₹500', 'Overspeed · ₹2,000'],
  ],
  [
    'Challan Overdue',
    'Finance & Contracts',
    'crit',
    3,
    'Due Date',
    'over',
    ['Overspeed · ₹2,000', 'Seatbelt · ₹1,000'],
  ],
  [
    'Rental Expiring',
    'Finance & Contracts',
    'warn',
    3,
    'End Date',
    'left',
    ['Orix · notice sent', 'Zoomcar Fleet', 'Myles'],
  ],
  ['Rental Return Overdue', 'Finance & Contracts', 'crit', 1, 'Contract End', 'over', ['Orix']],
  [
    'Tyre Due',
    'Tyres & Accessories',
    'warn',
    9,
    'Last Checked',
    'since',
    ['Rear left · tread 1.8 mm', 'Front right · pressure low', 'Rear right · 48,000 km'],
  ],
  [
    'Warranty Expiring',
    'Tyres & Accessories',
    'info',
    4,
    'Warranty End',
    'left',
    ['Fire extinguisher FE-2231', 'Dash camera DC-0912', 'Beacon light BL-0447'],
  ],
  [
    'Licence Expiring',
    'Drivers',
    'warn',
    2,
    'Expiry Date',
    'left',
    ['Suresh P. · LMV-TR', 'Imran S. · HMV'],
  ],
  ['Licence Expired', 'Drivers', 'crit', 1, 'Expired On', 'since', ['Ramesh K. · HMV']],
];
export const DAYS_LABEL: Record<Mode, string> = {
  left: 'Days Left',
  since: 'Days Since',
  over: 'Overdue By',
  today: 'Shift',
};

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const fmtDate = (d: Date) =>
  String(d.getDate()).padStart(2, '0') + ' ' + MONTHS[d.getMonth()] + ' ' + d.getFullYear();

export interface PanelAlert {
  idx: number;
  name: string;
  group: string;
  n: number;
  dateLabel: string;
  daysLabel: string;
  rows: { veh: string; detail: string; date: string; days: string }[];
  color: string;
  tint: string;
  tile: string;
  tileRing: string;
  sevLabel: string;
  iconD: Path;
}

/** The design's alert list with its affected vehicles; `plates` are the company's vehicles. */
export function buildAlerts(plates: string[], today: Date): PanelAlert[] {
  const list = plates.length ? plates : DEMO_PLATES;
  return ALERT_DEFS.map(([name, group, sev, n, dateLabel, mode, det], idx) => {
    const s = SEV[sev];
    const rows = Array.from({ length: n }, (_, i) => {
      const k = i * 3 + 1 + (idx % 4);
      let off = 0;
      let days: string;
      if (mode === 'left') {
        off = Math.min(k + i, 59);
        days = off + ' days';
      } else if (mode === 'over') {
        off = -(k + 1);
        days = k + 1 + ' days';
      } else if (mode === 'since') {
        off = -k;
        days = k + ' days';
      } else days = i % 2 ? 'Evening' : 'Morning';
      const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() + off);
      return {
        veh: list[(i + idx) % list.length]!,
        detail: det[i % det.length]!,
        date: fmtDate(d),
        days,
      };
    });
    return {
      idx,
      name,
      group,
      n,
      dateLabel,
      daysLabel: DAYS_LABEL[mode],
      rows,
      ...s,
      sevLabel: s.label,
      iconD: GROUP_ICON[group]!,
    };
  });
}

export function findAlert(alerts: PanelAlert[], label: string) {
  const l = label.toLowerCase();
  return (
    alerts.find((a) => a.name.toLowerCase() === l) ||
    alerts.find(
      (a) => a.name.toLowerCase().includes(l) || l.includes(a.name.toLowerCase().split(' ')[0]!),
    )
  );
}
