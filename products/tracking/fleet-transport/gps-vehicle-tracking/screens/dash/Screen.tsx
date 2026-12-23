// IT-0036. Dashboard, rebuilt in React from the owner's page (Dashboard.html, removed in IT-0037 (git history), the
// reference): the same 14 widgets, texts, period pickers, map, filters and pop-ups. Vehicles,
// operators, groups and geofences come from Neon (fleet.ts); positions, trips, report figures and
// alerts are the original's demo generators applied to those vehicles (demo.ts), labelled demo.
import { useMemo, useState } from 'react';
import { HeaderSlot, type ScreenContext } from '@iotify/app-kit';
import { ErrorState, Loading, SmartTrackPage, registerIcons, stTheme } from '../smart-track/kit';
import { PAGE_ICONS } from './page-icons';
import { fmtLocalDate } from '../shared/time';
import { zoneAtRaise } from '../shared/alertZones';
import {
  ALERT_TYPES,
  DEFAULT_LIMIT,
  STATUS,
  STATUS_ORDER,
  ago,
  alertHistory,
  daySegments,
  executiveSummary,
  type Position,
  type Status,
  type StatusId,
  type SummaryRow,
} from './demo';
import { inZone, useFleet, type Vehicle } from './fleet';
import { useFleetLive } from '../map/useFleetLive';
import { statusOf as liveStatusOf } from '../map/model';
import { TrackingWidget, type FilterField, type Marker } from './tracking';
import { RANK_IMAGES as RANK, UNUSED_IMAGES } from './vehicle-types';
import {
  BarChartWidget,
  BucketsWidget,
  CarouselWidget,
  DistributionWidget,
  HBarsWidget,
  HeatTableWidget,
  KpiBarsWidget,
  RankTableWidget,
  StatsWidget,
  Ticker,
  TimelineWidget,
  Unavailable,
  type CarouselItem,
  type Period,
  type RankRow,
  type TimelineRow,
  type WidgetHead,
} from './widgets';
import { fmt } from './controls';
import { useFuelData } from './fuel/data';
import { FuelTab, type PriceFor } from './fuel/FuelTab';
import { FUEL_TICKER_ICONS, TabIcon } from './fuel/tabIcons';
import { useTempData } from './temp/data';
import { TempTab } from './temp/TempTab';
import { TEMP_TICKER_ICONS, TempTabIcon } from './temp/tickerIcons';
import { dayStr } from '../shared/fuel';
import { useFuelMonitoring } from '../shared/fuelAccess';
import { statusLabel, vehicleTypeLabel } from '../shared/status';
import { dt, vehicleTypeText } from './locales';
import { locDate } from './fuel/locales';
import './dash.css';
import './dash.fix.css';
import { useTempSetupSync } from '../shared/tempSetup';
import '../shared/header-26.css';

registerIcons(PAGE_ICONS);
registerIcons(FUEL_TICKER_ICONS);
registerIcons(TEMP_TICKER_ICONS);

const HOUR = 3_600_000;
const DAY = 86_400_000;

/* ------------------------------------------------------------------ dates and periods */

const midnight = (offsetDays = 0, from = new Date()) => {
  const d = new Date(from);
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() + offsetDays);
  return d.getTime();
};

interface Range {
  from: number;
  to: number;
  days: number;
}

// Functions, so the labels are read in the language shown at render time.
const PERIODS = () => [
  { id: 'YESTERDAY', label: dt('period.yesterday') },
  { id: 'LAST_7', label: dt('period.last7') },
  { id: 'LAST_30', label: dt('period.last30') },
  { id: 'LAST_MONTH', label: dt('period.lastMonth') },
];
const DIST_PERIODS = () => [
  { id: 'TODAY', label: dt('period.today') },
  { id: 'YESTERDAY', label: dt('period.yesterday') },
  { id: 'LAST_7', label: dt('period.last7') },
  { id: 'LAST_30', label: dt('period.last30') },
];
const LIVE = 'LIVE';

function rangeOf(id: string, now = Date.now()): Range | null {
  if (id === LIVE) return null;
  const today = midnight(0);
  if (id === 'TODAY') {
    const q = 15 * 60_000;
    return { from: today, to: Math.max(today + 60_000, Math.floor(now / q) * q), days: 1 };
  }
  if (id === 'LAST_MONTH') {
    const first = new Date(today);
    first.setDate(1);
    const prev = new Date(first);
    prev.setMonth(prev.getMonth() - 1);
    return {
      from: prev.getTime(),
      to: first.getTime(),
      days: Math.round((first.getTime() - prev.getTime()) / DAY),
    };
  }
  const days = id === 'YESTERDAY' ? 1 : id === 'LAST_7' ? 7 : 30;
  return { from: midnight(-days), to: today, days };
}

/** The original's period picker: "Live" (when allowed) and the past periods. */
function usePeriod(live: boolean, initial = 'YESTERDAY', options = PERIODS()) {
  const [value, setValue] = useState(initial);
  const control: Period = {
    options: [...(live ? [{ id: LIVE, label: dt('period.live') }] : []), ...options],
    value,
    onChange: setValue,
    liveId: live ? LIVE : undefined,
  };
  return { value, isLive: value === LIVE, range: rangeOf(value), control };
}

/* ------------------------------------------------------------------ report totals */

interface Totals {
  id: string;
  days: number;
  distanceKm: number;
  maxSpeed: number;
  odometerKm: number | null;
  runningS: number;
  idleS: number;
  stopS: number;
  towedS: number;
}
const emptyTotals = (id: string): Totals => ({
  id,
  days: 0,
  distanceKm: 0,
  maxSpeed: 0,
  odometerKm: null,
  runningS: 0,
  idleS: 0,
  stopS: 0,
  towedS: 0,
});

function totalsOf(rows: SummaryRow[]): Map<string, Totals> {
  const out = new Map<string, Totals>();
  for (const r of rows) {
    const t = out.get(r.assetId) ?? emptyTotals(r.assetId);
    t.days += 1;
    t.distanceKm += r.distanceKm;
    t.maxSpeed = Math.max(t.maxSpeed, r.maxSpeed);
    t.odometerKm = Math.max(t.odometerKm ?? 0, r.odometerKm);
    t.runningS += r.runningSeconds;
    t.idleS += r.idleSeconds;
    t.stopS += r.stopSeconds;
    t.towedS += r.towedSeconds;
    out.set(r.assetId, t);
  }
  return out;
}

/* ------------------------------------------------------------------ formatting */

/** "5h 51m" / "24m" */
const duration = (s: number) => {
  const m = Math.round(s / 60);
  return m >= 60
    ? dt('dur.hm', { h: Math.floor(m / 60), m: String(m % 60).padStart(2, '0') })
    : dt('dur.m', { m });
};
/** "1d 17h" / "5h" */
const sinceHours = (h: number) => {
  const d = Math.floor(h / 24);
  return d ? dt('dur.dh', { d, h: h % 24 }) : dt('dur.h', { h });
};
const thousands = (n: number) => (n >= 1000 ? `${Number((n / 1000).toFixed(1))}k` : String(n));
const pct = (part: number, total: number) => (total ? Math.round((part / total) * 1000) / 10 : 0);
const shareOf = (n: number, total: number) =>
  dt('status.shareOf', { n: total ? Math.round((n / total) * 1000) / 10 : 0 });
const utilisation = (s: number) =>
  dt(
    s >= 90
      ? 'rating.excellent'
      : s >= 75
        ? 'rating.veryGood'
        : s >= 50
          ? 'rating.good'
          : s >= 25
            ? 'rating.fair'
            : 'rating.low',
  );
const safety = (s: number) =>
  dt(
    s >= 95
      ? 'rating.excellent'
      : s >= 90
        ? 'rating.veryGood'
        : s >= 80
          ? 'rating.good'
          : 'rating.needsReview',
  );
// "3 Dec 2026" (the one date look, 9 Dec 2026), on the browser's calendar like the page's day boundaries.
const dateMeta = () => dt('todayOn', { d: fmtLocalDate(new Date()) });
const dayLabel = (t: number) => fmtLocalDate(new Date(t));

function axisStep(max: number, parts: number) {
  const n = Math.max(1, max / parts);
  const p = 10 ** Math.floor(Math.log10(n));
  const s = n / p;
  return (s <= 1 ? 1 : s <= 2 ? 2 : s <= 2.5 ? 2.5 : s <= 5 ? 5 : 10) * p;
}
/** Vehicles without a figure are counted in the first bucket (as in the original). */
const withMissing = (counts: number[], missing: number) =>
  counts.map((c, i) => (i === 0 ? c + Math.max(0, missing) : c));


/* ------------------------------------------------------------------ constants of the original */

const SIZES = { tracking: 318, alerts: 460, ranked: 400, summary: 400, top: 380, pair: 340 };
const PER_PAGE = 5;
const UNUSED_BUCKETS: [string, number, number][] = [
  ['48+ hrs', 48, Infinity],
  ['24-48 hrs', 24, 48],
  ['20-24 hrs', 20, 24],
  ['16-20 hrs', 16, 20],
  ['12-16 hrs', 12, 16],
  ['8-12 hrs', 8, 12],
  ['4-8 hrs', 4, 8],
  ['1-4 hrs', 1, 4],
];
const UNUSED_TONES = ['pink', 'pink', 'orange', 'red', 'purple', 'blue', 'teal', 'amber'];
const SPEED_BUCKETS: [string, number, number][] = [
  ['0-10', 0, 10],
  ['10-20', 10, 20],
  ['20-30', 20, 30],
  ['30-40', 30, 40],
  ['40-50', 40, 50],
  ['50-60', 50, 60],
  ['60+', 60, Infinity],
];
const TICKER_TYPES = [
  'IDLE',
  'HARSH_ACCELERATION',
  'HARSH_BRAKING',
  'POWER_CUT',
  'OVERSPEED',
  'TOWED',
  'SOS',
];
/** The option values stay English (compared with the vehicles' readings); only the text shown changes. */
const SENSOR_TEXT: Record<string, string> = {
  On: 'tracking.on',
  Off: 'tracking.off',
  Fastened: 'tracking.fastened',
  Unfastened: 'tracking.unfastened',
  Open: 'tracking.open',
  Closed: 'tracking.closed',
};
const sensorText = (v: string) => (SENSOR_TEXT[v] ? dt(SENSOR_TEXT[v]!) : v);
const SENSOR_FIELDS = (): FilterField[] => [
  { id: 'ac', label: dt('tracking.ac'), icon: 'Snowflake', options: ['On', 'Off'], optionLabel: sensorText },
  {
    id: 'seatbelt',
    label: dt('tracking.seatBelt'),
    icon: 'Armchair',
    options: ['Fastened', 'Unfastened'],
    optionLabel: sensorText,
  },
  { id: 'door', label: dt('tracking.door'), icon: 'DoorOpen', options: ['Open', 'Closed'], optionLabel: sensorText },
];

/* ------------------------------------------------------------------ live demo positions */

interface Row {
  v: Vehicle;
  position: Position | null;
  status: Status;
}

/**
 * Live status of each vehicle (UMAR sheet 09-12-26, #1): the same demo positions as Grid View and Map View
 * (`map/useFleetLive`, built on each vehicle's Grid View record), so the Vehicle Status Summary, the map and
 * the other live widgets show the same counts as those pages' status pills. Before, the Dashboard had its own
 * random positions (`startPosition` / `step`), so its counts differed (e.g. No transmit and Yet to transmit 0
 * here, 2 and 2 on Grid View).
 */
function useLive(vehicles: Vehicle[], companyId: string, assetGroup: string | null) {
  const live = useFleetLive(companyId, assetGroup);
  const { now } = live;
  const rows = useMemo(() => {
    const at = new Map(live.positions.map((p) => [p.assetId, p] as const));
    const limit = new Map(live.vehicles.map((v) => [v.id, v.speedLimitKmh] as const));
    return vehicles.map((v): Row => {
      const p = at.get(v.id);
      if (!p) return { v, position: null, status: STATUS.never };
      const position: Position = {
        assetId: p.assetId,
        ts: p.ts,
        lat: p.lat,
        lng: p.lng,
        speed: p.speed ?? 0,
        heading: p.heading ?? 0,
        ignition: p.ignition,
        locationName: live.records.get(v.id)?.location ?? '',
      };
      return { v, position, status: STATUS[liveStatusOf(p, now, limit.get(v.id) ?? v.limitKmh).id] };
    });
  }, [vehicles, live.positions, live.vehicles, live.records, now]);
  return { rows, now };
}

/* ------------------------------------------------------------------ screen */

export default function DashboardScreen({ companyId, assetGroup, onNavigate }: ScreenContext) {
  const fleet = useFleet(companyId, assetGroup);
  // Temperature tab: the company's cargo profiles, vehicle setup and rules from Manage
  useTempSetupSync(companyId);
  return (
    <SmartTrackPage scope="st-dash" scroll>
      {fleet.isPending ? (
        <Loading label={dt('loading')} />
      ) : fleet.error ? (
        <ErrorState message={fleet.error.message} onRetry={fleet.refetch} />
      ) : (
        <Dashboard fleet={fleet} companyId={companyId} assetGroup={assetGroup} onNavigate={onNavigate} />
      )}
    </SmartTrackPage>
  );
}

/** The Overview / Fuel / Temperature tabs (IT-0089, the fuel design's Dashboard module; Temperature:
 * the Temperature Monitoring add-on's design); remembered per browser tab. */
const TAB_KEY = 'iotify-dash-tab';
type DashTab = 'overview' | 'fuel' | 'temp';
const readTab = (): DashTab => {
  try {
    const t = sessionStorage.getItem(TAB_KEY);
    return t === 'fuel' || t === 'temp' ? t : 'overview';
  } catch {
    return 'overview';
  }
};

function Dashboard({
  fleet,
  companyId,
  assetGroup,
  onNavigate,
}: {
  fleet: ReturnType<typeof useFleet>;
  companyId: string;
  assetGroup: string | null;
  onNavigate?: (key: string) => void;
}) {
  const { vehicles, zones, zoneLinks, hasGroups } = fleet;
  const { rows, now } = useLive(vehicles, companyId, assetGroup);
  const fuel = useFuelData(companyId, vehicles, rows);
  const temp = useTempData(fuel, vehicles);
  // Fuel Monitoring (N005) only: a Vehicle Solution company has no Fuel tab or fuel alerts.
  const fuelOn = useFuelMonitoring(companyId);
  const [tabState, setTabState] = useState<DashTab>(readTab);
  // Without Fuel Monitoring the Fuel tab is hidden; Overview and Temperature stay.
  const tab: DashTab = !fuelOn && tabState === 'fuel' ? 'overview' : tabState;
  const setTab = (t: DashTab) => {
    try {
      sessionStorage.setItem(TAB_KEY, t);
    } catch {
      /* storage blocked: the tab is not remembered */
    }
    setTabState(t);
  };
  const [price, setPrice] = useState<PriceFor>(null);
  const [statusFilter, setStatusFilter] = useState('all');

  // Period pickers (Live allowed where the original allows it).
  const topVehiclesP = usePeriod(false);
  const driversP = usePeriod(false);
  const unusedTopP = usePeriod(true);
  const overspeedP = usePeriod(true);
  const odoTopP = usePeriod(true);
  const distP = usePeriod(false, 'YESTERDAY', DIST_PERIODS());
  const odoP = usePeriod(true);
  const speedP = usePeriod(true);

  const all = vehicles.map((v) => v.id);
  const today = midnight(0);
  const summaryCache = useMemo(() => new Map<string, Map<string, Totals>>(), [vehicles]);
  const totalsFor = (r: Range | null) => {
    if (!r) return new Map<string, Totals>();
    const k = `${r.from}|${r.to}`;
    let t = summaryCache.get(k);
    if (!t) summaryCache.set(k, (t = totalsOf(executiveSummary(all, r.from, r.to))));
    return t;
  };
  const listOf = (t: Map<string, Totals>) => vehicles.map((v) => t.get(v.id) ?? emptyTotals(v.id));
  const message = (r: Range | null) => (r && !vehicles.length ? dt('widget.noVehicles') : null);

  // Demo alert history (vehicles that report), regenerated each day.
  const reporting = rows.filter((r) => r.position).map((r) => r.v.id);
  const alerts = useMemo(() => alertHistory(reporting, today), [reporting.join('|'), today]); // eslint-disable-line react-hooks/exhaustive-deps
  const countIn = (from: number, to: number) => {
    const c: Record<string, number> = {};
    for (const a of alerts) if (a.ts >= from && a.ts < to) c[a.type] = (c[a.type] ?? 0) + 1;
    return c;
  };
  const todayCounts = countIn(today, now + 1);

  const plateOf = (id: string) => vehicles.find((v) => v.id === id)?.plate ?? id;
  const byId = new Map(vehicles.map((v) => [v.id, v]));
  const lines = (id: string): string[] => {
    const v = byId.get(id);
    return [[v?.make, v?.model].filter(Boolean).join(' ') || '--', (v?.kind ? vehicleTypeLabel(v.kind) : '') || '--'];
  };
  const count = (s: StatusId) => rows.filter((r) => r.status.id === s).length;
  const reportingNow = rows.filter((r) => r.position && r.status.id !== 'offline');
  const never = new Set(rows.filter((r) => r.status.id === 'never').map((r) => r.v.id));
  const hoursSince = (r: Row | undefined) =>
    r?.position ? (now - Date.parse(r.position.ts)) / HOUR : Infinity;

  /* ---------- 1. status tiles */
  const tile = (s: StatusId, filter?: string) => ({
    // "Yet to trans" in the tile (Heeba, 11 Dec 2026: fits beside the bigger text); full name on hover
    label: s === 'never' ? dt('status.yttShort') : statusLabel(STATUS[s].label),
    full: s === 'never' ? statusLabel(STATUS[s].label) : undefined,
    value: count(s),
    caption: shareOf(count(s), rows.length),
    tone: STATUS[s].tone,
    icon: STATUS[s].icon,
    filter,
  });
  const statusW: WidgetHead = {
    id: 'vehicle-status',
    className: 'vs-status',
    icon: 'ClipboardList',
    title: dt('status.title'),
    meta: `${dateMeta()} · ${dt('demoData')}`,
  };

  /* ---------- 2. tracking map */
  const markers: Marker[] = rows
    .filter((r) => r.position)
    .map((r) => ({
      id: r.v.id,
      name: r.v.name,
      code: r.v.plate,
      status: r.status.id,
      lat: r.position!.lat,
      lng: r.position!.lng,
      location:
        r.position!.locationName || `${r.position!.lat.toFixed(5)}, ${r.position!.lng.toFixed(5)}`,
      metric: `${Math.round(r.position!.speed)} ${dt('unit.kmh')}`,
      updated: ago(r.position!.ts, now),
      group: hasGroups ? r.v.group || dt('tracking.ungrouped') : undefined,
      attrs: {
        manager: r.v.manager,
        supervisor: r.v.supervisor,
        operator: r.v.operator?.name ?? '',
        type: r.v.typeLabel,
      },
    }));
  const options = (pick: (v: Vehicle) => string) =>
    [...new Set(vehicles.map(pick).filter(Boolean))].sort((a, b) =>
      a.localeCompare(b, undefined, { numeric: true }),
    );
  const field = (
    id: string,
    label: string,
    icon: string,
    opts: string[],
    placeholder: string,
  ): FilterField => ({
    id,
    label,
    icon,
    options: opts,
    placeholder: opts.length ? placeholder : dt('tracking.noneAssigned'),
  });
  const filterFields: FilterField[] = [
    field(
      'manager',
      dt('tracking.fleetManager'),
      'Network',
      options((v) => v.manager),
      dt('tracking.selectFleetManager'),
    ),
    field(
      'supervisor',
      dt('tracking.supervisor'),
      'Users',
      options((v) => v.supervisor),
      dt('tracking.selectSupervisor'),
    ),
    field(
      'operator',
      dt('tracking.vehicleOperator'),
      'UserRound',
      options((v) => v.operator?.name ?? ''),
      dt('tracking.selectVehicleOperator'),
    ),
    {
      id: 'type',
      label: dt('tracking.vehicleType'),
      icon: 'Box',
      options: [...new Set(vehicles.map((v) => v.typeLabel))].sort(),
      optionLabel: vehicleTypeText,
    },
    ...SENSOR_FIELDS(),
  ];
  const trackStatuses = STATUS_ORDER.filter((s) => s !== 'never').map((s) => ({
    id: s,
    label: statusLabel(STATUS[s].label),
    tone: STATUS[s].tone,
  }));

  /* ---------- 3. geofences */
  const activeZones = zones.filter((z) => z.active);
  const restricted = activeZones.filter((z) => z.type === 'Restricted');
  const preferred = activeZones.filter((z) => z.type === 'Preferred');
  const zoneType = new Map(zones.map((z) => [z.id, z.type]));
  const linksOf = (type: string) => zoneLinks.filter((l) => zoneType.get(l.zoneId) === type);
  const prefLinks = linksOf('Preferred');
  const at = (r: Row): [number, number] => [r.position!.lat, r.position!.lng];
  const outsidePreferred = reportingNow.filter((r) => {
    const mine = activeZones.filter((z) =>
      prefLinks.some((l) => l.vehicleId === r.v.id && l.zoneId === z.id),
    );
    return mine.length > 0 && !mine.some((z) => inZone(z, at(r)));
  }).length;
  const insideRestricted = reportingNow.filter((r) =>
    restricted.some((z) => inZone(z, at(r))),
  ).length;
  // UMAR sheet 09-12-26, #9: the demo alerts carry no geofence, so entries and exits always stayed at 0. A
  // geofence entry / exit alert now belongs to one of the active zones its vehicle is associated with (Manage ›
  // Geo Association; the same alert always gets the same zone), and is counted for that zone's type. A vehicle
  // with no associated zone adds nothing (its alert still counts in the Alert Summary).
  const zonesOfVehicle = new Map<string, string[]>();
  for (const l of zoneLinks)
    if (activeZones.some((z) => z.id === l.zoneId))
      zonesOfVehicle.set(l.vehicleId, [...(zonesOfVehicle.get(l.vehicleId) ?? []), l.zoneId]);
  const zoneOf = (a: { assetId: string; ts: number; geofenceId?: string }) => {
    if (a.geofenceId) return a.geofenceId;
    const mine = zonesOfVehicle.get(a.assetId);
    return mine?.length ? mine[Math.floor(a.ts / 60_000) % mine.length] : undefined;
  };
  // P-0099: each alert counts under the zone type it was raised with (kept the first time the alert is
  // made, `shared/alertZones.ts`), not the zone's type now; nothing is kept before the zones are loaded.
  const zoneById = new Map(zones.map((z) => [z.id, z]));
  const zonesLoaded = !fleet.zonesPending;
  const zoneEvents = (type: string, zoneType: 'Preferred' | 'Restricted') =>
    alerts.filter((a) => {
      if (a.ts < today || a.type !== type || !zonesLoaded) return false;
      const kept = zoneAtRaise('dash', a.assetId, a.ts, () => {
        const z = zoneById.get(zoneOf(a) ?? '');
        return z ? { name: z.name, type: z.type } : null;
      });
      return kept?.type === zoneType;
    }).length;
  const zoneBars = [
    {
      label: dt('geofence.prefEntries'),
      value: zoneEvents('GEOFENCE_ENTER', 'Preferred'),
      icon: 'LogIn',
    },
    { label: dt('geofence.prefExits'), value: zoneEvents('GEOFENCE_EXIT', 'Preferred'), icon: 'LogOut' },
    {
      label: dt('geofence.restrEntries'),
      value: zoneEvents('GEOFENCE_ENTER', 'Restricted'),
      icon: 'Ban',
    },
    { label: dt('geofence.restrExits'), value: zoneEvents('GEOFENCE_EXIT', 'Restricted'), icon: 'Ban' },
  ];

  /* ---------- 4. alert summary */
  const heatPeriods: [string, number, number][] = [
    [dt('period.yesterday'), midnight(-1), today],
    [dt('period.last7'), midnight(-6), now + 1],
    [dt('period.last30'), midnight(-29), now + 1],
  ];
  const heat = heatPeriods.map(([, f, t]) => countIn(f, t));

  /* ---------- 5. activity timeline */
  const [day, setDay] = useState('Yesterday');
  const [who, setWho] = useState('all');
  const days = useMemo(
    () => [
      { id: 'Yesterday', label: dt('period.yesterday') },
      ...Array.from({ length: 28 }, (_, i) => {
        const t = midnight(-(i + 2));
        return { id: String(t), label: dayLabel(t) };
      }),
    ],
    [today], // eslint-disable-line react-hooks/exhaustive-deps
  );
  const dayFrom = day === 'Yesterday' ? midnight(-1) : Number(day);
  const dayTo = day === 'Yesterday' ? today : dayFrom + DAY;
  const timelineRows: TimelineRow[] = useMemo(() => {
    const picked =
      who !== 'all'
        ? rows.filter((r) => r.v.id === who)
        : [...rows.filter((r) => r.position), ...rows.filter((r) => !r.position)];
    return picked.map((r) => ({
      id: r.v.id,
      // P-0079: plate bold, the operator's tag ID under it ("—" when none); never the call sign.
      name: r.v.plate,
      code: r.v.name || '—',
      image: r.v.image,
      segments: daySegments(r.v.id, dayFrom, dayTo).map((s) => ({
        status: s.status,
        start: (s.start - dayFrom) / HOUR,
        end: (s.end - dayFrom) / HOUR,
      })),
    }));
  }, [who, dayFrom, dayTo, rows.map((r) => `${r.v.id}${r.position ? 1 : 0}`).join('|')]); // eslint-disable-line react-hooks/exhaustive-deps

  /* ---------- 6. odometer */
  const total = rows.length;
  const odoTotals = totalsFor(odoP.range);
  const odoReadings = (
    odoP.isLive
      ? vehicles
          .filter((v) => v.odometerKm != null && v.odometerKm > 0)
          .map((v) => ({ id: v.id, km: v.odometerKm! }))
      : listOf(odoTotals)
          .filter((t) => t.odometerKm != null)
          .map((t) => ({ id: t.id, km: t.odometerKm! }))
  ).filter((r) => !never.has(r.id));
  const kms = odoReadings.map((r) => r.km);
  const highest = Math.max(0, ...kms);
  const odoStep = axisStep(highest || 80000, 8);
  const odoBuckets = Array.from({ length: 8 }, (_, i) => ({
    from: i * odoStep,
    to: (i + 1) * odoStep,
  }));
  const bucketLabel = (b: { from: number; to: number }) =>
    `${thousands(b.from)} - ${thousands(b.to)}`;
  const odoW: WidgetHead = {
    id: 'odometer',
    className: 'vs-odo',
    icon: 'Gauge',
    title: dt('odo.title'),
    subtitle: dt('odo.subtitle'),
    // 10 Dec 2026 (Heeba): no "Yet to transmit · No reading" line under the date dropdown
    period: odoP.control,
    fixedHeight: SIZES.summary,
  };

  /* ---------- 7. speedometer */
  const speedTotals = totalsFor(speedP.range);
  const speeds = (
    speedP.isLive
      ? reportingNow.map((r) => ({ id: r.v.id, speed: r.position!.speed }))
      : listOf(speedTotals)
          .filter((t) => t.days > 0)
          .map((t) => ({ id: t.id, speed: t.maxSpeed }))
  ).filter((s) => !never.has(s.id));
  const speedW: WidgetHead = {
    id: 'speedometer',
    className: 'vs-speed',
    tone: 'orange',
    icon: 'Gauge',
    title: dt('speed.title'),
    subtitle: dt('speed.subtitle'),
    // 10 Dec 2026 (Heeba): no "Yet to transmit · No report" line under the date dropdown
    period: speedP.control,
    fixedHeight: SIZES.summary,
  };
  const speedCounts = withMissing(
    SPEED_BUCKETS.map(([, lo, hi]) => speeds.filter((s) => s.speed >= lo && s.speed < hi).length),
    total - speeds.length,
  );

  /* ---------- 8. distribution */
  const distList = listOf(totalsFor(distP.range));
  const run = distList.reduce((s, t) => s + t.runningS, 0);
  const idle = distList.reduce((s, t) => s + t.idleS, 0);
  const stop = distList.reduce((s, t) => s + t.stopS, 0);
  const towed = distList.reduce((s, t) => s + t.towedS, 0);
  const all4 = run + idle + stop + towed;
  const hrs = (s: number) => dt('unit.hrsN', { n: fmt(Math.round(s / 3600)) });

  /* ---------- 9. unused buckets */
  const unusedItems = UNUSED_BUCKETS.map(([range, lo, hi], i) => ({
    range: dt('unused.hrsRange', { r: range.replace(/ hrs$/, '') }),
    value: rows.filter((r) => hoursSince(r) >= lo && hoursSince(r) < hi).length,
    tone: UNUSED_TONES[i]!,
    image: UNUSED_IMAGES[i]!,
  }));

  /* ---------- 10. top odometer */
  const odoTop = (
    odoTopP.isLive
      ? vehicles
          .filter((v) => v.odometerKm != null && v.odometerKm > 0)
          .map((v) => ({ id: v.id, km: v.odometerKm! }))
      : listOf(totalsFor(odoTopP.range))
          .filter((t) => t.distanceKm > 0)
          .map((t) => ({ id: t.id, km: t.distanceKm }))
  )
    .sort((a, b) => b.km - a.km)
    .slice(0, 10);

  /* ---------- 11. top overspeed */
  const limitOf = (id: string) => byId.get(id)?.limitKmh ?? DEFAULT_LIMIT;
  const osRange = overspeedP.range ?? rangeOf('TODAY')!;
  const overspeed = new Map<string, { n: number; max: number; now: boolean }>();
  for (const a of alerts)
    if (
      a.type === 'OVERSPEED' &&
      a.ts >= osRange.from &&
      a.ts < (overspeedP.range ? osRange.to : now + 1)
    ) {
      const o = overspeed.get(a.assetId) ?? { n: 0, max: 0, now: false };
      overspeed.set(a.assetId, { ...o, n: o.n + 1, max: Math.max(o.max, a.speed) });
    }
  if (overspeedP.isLive)
    for (const r of reportingNow) {
      const s = r.position!.speed;
      if (s <= limitOf(r.v.id)) continue;
      const o = overspeed.get(r.v.id) ?? { n: 0, max: 0, now: false };
      overspeed.set(r.v.id, { ...o, max: Math.max(o.max, s), now: true });
    }
  const osTotals = totalsFor(overspeedP.range ?? rangeOf('TODAY'));
  for (const [id, o] of overspeed) {
    const m = osTotals.get(id)?.maxSpeed ?? 0;
    if (m > o.max) overspeed.set(id, { ...o, max: m });
  }
  const osTop = [...overspeed.entries()]
    .sort((a, b) => b[1].max - a[1].max || b[1].n - a[1].n)
    .slice(0, 10);

  /* ---------- 12. top unused */
  const rowById = new Map(rows.map((r) => [r.v.id, r]));
  const inactiveSince = (id: string) => {
    const h = hoursSince(rowById.get(id));
    return Number.isFinite(h)
      ? h < 1
        ? dt('unusedTop.justNow')
        : sinceHours(Math.floor(h))
      : dt('unusedTop.noReport');
  };
  let unusedTop: CarouselItem[];
  if (unusedTopP.isLive) {
    unusedTop = rows
      .filter((r) => r.status.id === 'offline' || r.status.id === 'never')
      .sort((a, b) => hoursSince(b) - hoursSince(a))
      .slice(0, 10)
      .map((r) => {
        const h = hoursSince(r);
        const whole = Math.floor(h);
        const mins = Math.floor((h - whole) * 60);
        return {
          name: r.v.plate,
          image: r.v.image,
          highlight: Number.isFinite(h)
            ? {
                label: dt('unusedTop.unusedFor'),
                icon: 'Clock',
                value: whole,
                unit: dt('unit.hrs'),
                ...(mins ? { value2: mins, unit2: dt('unit.mins') } : {}),
              }
            : { label: dt('unusedTop.unusedFor'), icon: 'Clock', value: dt('unusedTop.never'), unit: '' },
          footer: {
            label: dt('unusedTop.inactiveSince'),
            value: Number.isFinite(h) ? sinceHours(whole) : dt('unusedTop.noReport'),
            icon: 'CalendarDays',
          },
        };
      });
  } else {
    const span = (unusedTopP.range?.days ?? 1) * 24 * 3600;
    unusedTop = listOf(totalsFor(unusedTopP.range))
      .map((t) => ({ t, unusedS: Math.max(0, span - t.runningS) }))
      .sort((a, b) => b.unusedS - a.unusedS || a.t.distanceKm - b.t.distanceKm)
      .slice(0, 10)
      .map(({ t, unusedS }) => {
        const h = Math.floor(unusedS / 3600);
        const m = Math.floor((unusedS % 3600) / 60);
        return {
          name: plateOf(t.id),
          image: byId.get(t.id)?.image,
          highlight: {
            label: dt('unusedTop.unusedFor'),
            icon: 'Clock',
            value: h,
            unit: dt('unit.hrs'),
            ...(m ? { value2: m, unit2: dt('unit.mins') } : {}),
          },
          footer: { label: dt('unusedTop.inactiveSince'), value: inactiveSince(t.id), icon: 'CalendarDays' },
        };
      });
  }

  /* ---------- 13. top drivers */
  // UMAR sheet 09-12-26, #10: the figures come from the same demo data as the rest of the page: driving hours
  // from the period's trip summaries (as Distribution Summary / Top Performing Vehicles), harsh braking and
  // overspeed from the period's alerts (as Alert Summary / Top 10 Overspeed Vehicles), per operator over the
  // vehicles they drive. Before, a separate generator gave counts that matched nothing else on the page.
  // Safety score: 100 minus 2 per harsh braking / acceleration and 1 per overspeed, per day driven.
  const driverRows: RankRow[] = useMemo(() => {
    const r = driversP.range!;
    const totals = totalsFor(r);
    const per = new Map<
      string,
      { name: string; days: number; runningS: number; harsh: number; acc: number; over: number }
    >();
    const opOf = new Map<string, string>();
    for (const v of vehicles) {
      const name = v.operator?.name?.trim();
      if (!name) continue;
      const k = name.toLowerCase();
      opOf.set(v.id, k);
      const t = totals.get(v.id);
      const p = per.get(k) ?? { name, days: 0, runningS: 0, harsh: 0, acc: 0, over: 0 };
      if (t) {
        p.days += t.runningS > 0 ? t.days : 0;
        p.runningS += t.runningS;
      }
      per.set(k, p);
    }
    for (const al of alerts) {
      if (al.ts < r.from || al.ts >= r.to) continue;
      const p = per.get(opOf.get(al.assetId) ?? '');
      if (!p) continue;
      if (al.type === 'HARSH_BRAKING') p.harsh += 1;
      else if (al.type === 'HARSH_ACCELERATION') p.acc += 1;
      else if (al.type === 'OVERSPEED') p.over += 1;
    }
    const contact = (name: string) => {
      const op = vehicles.find(
        (v) => v.operator?.name.toLowerCase() === name.toLowerCase(),
      )?.operator;
      const bits = [
        op?.tagId?.trim() ? dt('drivers.id', { id: op.tagId.trim() }) : null,
        op?.contact?.trim() || null,
      ].filter(Boolean);
      return bits.length ? bits.join(' · ') : undefined;
    };
    return [...per.values()]
      .filter((p) => p.runningS > 0)
      .map((p) => ({
        ...p,
        score: Math.max(0, 100 - (2 * (p.harsh + p.acc) + p.over) / Math.max(1, p.days)),
      }))
      .sort((a, b) => b.score - a.score || a.harsh - b.harsh || a.name.localeCompare(b.name))
      .map((p, i) => {
        const s = Math.round(p.score);
        return {
          rank: i + 1,
          name: p.name,
          sub: contact(p.name),
          person: true,
          cells: {
            hours: duration(p.runningS),
            harsh: p.harsh,
            over: p.over,
            score: { v: s, badge: safety(s) },
          },
        };
      });
  }, [vehicles, driversP.value, alerts]); // eslint-disable-line react-hooks/exhaustive-deps

  /* ---------- 14. top performing vehicles */
  const scored = listOf(totalsFor(topVehiclesP.range))
    .filter((t) => t.runningS + t.idleS + t.stopS > 0)
    .map((t) => ({ t, score: Math.round((t.runningS / (t.runningS + t.idleS + t.stopS)) * 100) }))
    .sort((a, b) => b.score - a.score || b.t.distanceKm - a.t.distanceKm);
  const ranks: number[] = [];
  scored.forEach((s, i) =>
    ranks.push(i === 0 ? 1 : s.score === scored[i - 1]!.score ? ranks[i - 1]! : ranks[i - 1]! + 1),
  );
  const vehicleRows: RankRow[] = scored.map(({ t, score }, i) => ({
    rank: ranks[i]!,
    name: plateOf(t.id),
    sub:
      lines(t.id)
        .filter((l) => l !== '--')
        .join(' · ') || undefined,
    image: byId.get(t.id)?.image,
    cells: {
      running: { v: duration(t.runningS), tone: 'green' },
      idle: { v: duration(t.idleS), tone: 'orange' },
      stopped: { v: duration(t.stopS), tone: 'red' },
      towed: { v: duration(t.towedS), tone: 'teal' },
      score: { v: score, badge: utilisation(score) },
    },
  }));

  /* ---------- heads */
  const head = {
    geofence: {
      id: 'geofence',
      className: 'vs-geo',
      tone: 'purple',
      icon: 'LocateFixed',
      title: dt('geofence.title'),
      subtitle: dt('geofence.subtitle'),
      fixedHeight: SIZES.tracking,
    },
    alerts: {
      id: 'alerts',
      className: 'vs-alerts',
      tone: 'red',
      icon: 'TriangleAlert',
      title: dt('alerts.title'),
      subtitle: dt('alerts.subtitle'),
      fixedHeight: SIZES.alerts,
    },
    activity: {
      id: 'activity',
      className: 'vs-act',
      tone: 'blue',
      icon: 'Activity',
      title: dt('activity.title'),
      subtitle: dt('activity.subtitle'),
      fixedHeight: SIZES.alerts,
    },
    dist: {
      id: 'distribution',
      className: 'vs-dist',
      fixedHeight: SIZES.pair,
      tone: 'amber',
      icon: 'ChartPie',
      title: dt('dist.title'),
      subtitle: dt('dist.subtitle'),
      period: distP.control,
    },
    unused: {
      id: 'unused',
      className: 'vs-unused',
      fixedHeight: SIZES.pair,
      tone: 'orange',
      icon: 'TimerOff',
      title: dt('unused.title'),
      subtitle: dt('unused.subtitle'),
    },
    odoTop: {
      id: 'top-odometer',
      className: 'vs-top vs-top--odo',
      icon: 'Trophy',
      title: dt('odoTop.title'),
      subtitle: dt('odoTop.subtitle'),
      period: odoTopP.control,
      fixedHeight: SIZES.top,
    },
    osTop: {
      id: 'top-overspeed',
      className: 'vs-top vs-top--over',
      tone: 'red',
      icon: 'Gauge',
      title: dt('osTop.title'),
      subtitle: dt('osTop.subtitle'),
      period: overspeedP.control,
      fixedHeight: SIZES.top,
    },
    unusedTop: {
      id: 'top-unused',
      className: 'vs-top vs-top--unused',
      tone: 'blue',
      icon: 'Trophy',
      title: dt('unusedTop.title'),
      subtitle: dt('unusedTop.subtitle'),
      period: unusedTopP.control,
      fixedHeight: SIZES.top,
    },
    drivers: {
      id: 'top-drivers',
      className: 'vs-rank',
      tone: 'blue',
      icon: 'Trophy',
      title: dt('drivers.title'),
      subtitle: dt('drivers.subtitle'),
      period: driversP.control,
      fixedHeight: SIZES.top,
    },
    vehicles: {
      id: 'top-vehicles',
      className: 'vs-rank',
      tone: 'blue',
      icon: 'Trophy',
      title: dt('vehiclesTop.title'),
      subtitle: dt('vehiclesTop.subtitle'),
      period: topVehiclesP.control,
      fixedHeight: SIZES.ranked,
    },
  } satisfies Record<string, WidgetHead>;

  const cell = (key: string, span: number, body: React.ReactNode) => (
    <div
      key={key}
      className="td-grid__cell"
      style={{ '--span-lg': span, '--span-md': 12 } as React.CSSProperties}
    >
      {body}
    </div>
  );
  const odoMsg = message(odoP.range);
  const speedMsg = message(speedP.range);
  const distMsg = message(distP.range);

  return (
    <>
      <Ticker
        label={dt('ticker.label')}
        items={TICKER_TYPES.map((id) => {
          const t = ALERT_TYPES.find((a) => a.id === id)!;
          return {
            label: dt('alertType.' + t.id, { defaultValue: t.label }),
            value: todayCounts[id] ?? 0,
            tone: t.tone,
            icon: t.icon,
          };
        }).concat(fuelOn ? [
          // IT-0089: the fuel design's fuel alerts (today's demo fuel events). Since 14 Dec 2026 each takes
          // the Fuel tab's colour and icon for that alert (theft red, drain orange, filling green, low fuel
          // amber, sensor offline grey; icons in fuel/tabIcons.tsx).
          { label: dt('ticker.fuelTheft'), value: fuel.today.theft, tone: 'red', icon: 'FuelTheft' },
          { label: dt('ticker.fuelDrain'), value: fuel.today.drain, tone: 'orange', icon: 'FuelDrain' },
          { label: dt('ticker.fuelFilling'), value: fuel.today.fill, tone: 'green', icon: 'FuelFill' },
          { label: dt('ticker.lowFuel'), value: fuel.today.low, tone: 'amber', icon: 'FuelLow' },
          { label: dt('ticker.fuelSensorOffline'), value: fuel.today.offline, tone: 'gray', icon: 'FuelOffline' },
        ] : []).concat([
          // Temperature add-on: today's demo temperature and humidity alerts.
          { label: dt('ticker.highTemp'), value: temp.today['High Temperature'], tone: 'red', icon: 'TempHigh' },
          { label: dt('ticker.lowTemp'), value: temp.today['Low Temperature'], tone: 'blue', icon: 'TempLow' },
          { label: dt('ticker.coolingOff'), value: temp.today['Cooling Off'], tone: 'purple', icon: 'TempCoolOff' },
          { label: dt('ticker.highHum'), value: temp.today['High Humidity'], tone: 'teal', icon: 'HumHigh' },
          { label: dt('ticker.lowHum'), value: temp.today['Low Humidity'], tone: 'amber', icon: 'HumLow' },
          // 15 Dec 2026 (the developer's request): today's dew-risk alerts
          { label: dt('ticker.dewRisk'), value: temp.today['Condensation Risk'], tone: 'orange', icon: 'DewRisk' },
          { label: dt('ticker.tempOffline'), value: temp.today['Temp Sensor Offline'], tone: 'gray', icon: 'TempOffline' },
        ])}
        onPick={() => onNavigate?.('alerts')}
      />
      {/* 18 Dec 2026 (dev/irfan, the developer's request): the Overview / Fuel / Temperature tabs, the
          note sit in the IoTIFY header row after "Dashboard" (the Avg fuel price chip was removed on
          18 Dec 2026, prompt P-0032; the recorded
          HeaderSlot exception), wrapped in the page's scope so dash.fix.css applies. The hidden stub keeps
          the Today Alerts strip's full-width look (`.td-ticker:has(+ .dft-tabrow)`). */}
      <div className="dft-tabrow" style={{ display: 'none' }} aria-hidden="true" />
      <HeaderSlot side="left">
      <section className="st-dash dft-head" data-st="" data-theme={stTheme()} aria-label={dt('tabs.aria')}>
      <div className="dft-tabrow">
        <div className="dft-tabs" role="tablist" aria-label={dt('tabs.aria')}>
          {(
            [
              ['overview', dt('tabs.overview')],
              ['fuel', dt('tabs.fuel')],
              ['temp', dt('tabs.temp')],
            ] as const
          )
            // Fuel Monitoring (N005) only; Overview and Temperature always.
            .filter(([id]) => id !== 'fuel' || fuelOn)
            .map(([id, label]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={tab === id}
              className={tab === id ? 'is-on' : undefined}
              onClick={() => setTab(id)}
            >
              {id === 'temp' ? <TempTabIcon /> : <TabIcon k={id} />}
              {label}
            </button>
          ))}
        </div>
        <span className="dft-tabnote">
          {tab === 'fuel' || tab === 'temp'
            ? dt('demoData')
            : dt('tabs.overviewNote', { d: locDate(dayStr(0)) })}
        </span>
      </div>
      </section>
      </HeaderSlot>
      {tab === 'temp' ? (
        <TempTab data={temp} onNavigate={onNavigate} />
      ) : tab === 'fuel' ? (
        <FuelTab data={fuel} price={price} setPrice={setPrice} onNavigate={onNavigate} />
      ) : (
      <div className="td-grid">
        {cell(
          'vehicle-status',
          12,
          <StatsWidget
            w={statusW}
            minTile={124}
            statusFilter={statusFilter}
            onFilter={setStatusFilter}
            tiles={[
              {
                label: dt('status.all'),
                value: Math.max(vehicles.length, rows.length),
                caption: dt('status.totalVehicles'),
                tone: 'gray',
                icon: 'Truck',
                filter: 'all',
              },
              tile('moving', 'moving'),
              tile('stopped', 'stopped'),
              tile('idle', 'idle'),
              tile('offline', 'offline'),
              tile('overspeed', 'overspeed'),
              tile('towed', 'towed'),
              tile('never'),
            ]}
          />,
        )}
        {cell(
          'tracking',
          6,
          <TrackingWidget
            w={{
              id: 'tracking',
              className: 'vs-track',
              icon: 'Navigation',
              title: dt('tracking.title'),
              subtitle: dt('tracking.subtitle'),
              fixedHeight: SIZES.tracking,
            }}
            markers={markers}
            statuses={trackStatuses}
            filterTitle={dt('tracking.filterTitle')}
            filterFields={filterFields}
            statusFilter={statusFilter}
            onFilter={setStatusFilter}
          />,
        )}
        {cell(
          'geofence',
          6,
          <KpiBarsWidget
            w={head.geofence}
            headline={dt('geofence.active', { n: activeZones.length })}
            badges={[
              dt('geofence.preferred', { n: preferred.length }),
              dt('geofence.restricted', { n: restricted.length }),
            ]}
            kpis={[
              {
                label: dt('geofence.prefMapped'),
                value: new Set(prefLinks.map((l) => l.vehicleId)).size,
                tone: 'purple',
                icon: 'Truck',
              },
              {
                label: dt('geofence.outsidePref'),
                value: outsidePreferred,
                tone: 'red',
                icon: 'Truck',
              },
              {
                label: dt('geofence.restrMapped'),
                value: new Set(linksOf('Restricted').map((l) => l.vehicleId)).size,
                tone: 'purple',
                icon: 'Truck',
              },
              {
                label: dt('geofence.insideRestr'),
                value: insideRestricted,
                tone: 'red',
                icon: 'Truck',
              },
            ]}
            bars={zoneBars}
            max={Math.max(1, ...zoneBars.map((b) => b.value))}
          />,
        )}
        {cell(
          'alerts',
          6,
          <HeatTableWidget
            w={head.alerts}
            periods={heatPeriods.map(([l]) => l)}
            rows={ALERT_TYPES.map((t) => ({
              label: dt('alertType.' + t.id, { defaultValue: t.label }),
              icon: t.icon,
              tone: t.tone,
              values: heat.map((c) => c[t.id] ?? 0),
            }))}
          />,
        )}
        {cell(
          'activity',
          6,
          <TimelineWidget
            w={head.activity}
            days={days}
            day={day}
            onDay={setDay}
            picker={{
              label: dt('activity.vehicle'),
              value: who,
              onChange: setWho,
              options: [
                { value: 'all', label: dt('activity.allVehicles') },
                ...vehicles.map((v) => ({
                  value: v.id,
                  // P-0079: "plate · tag ID", only the plate when there is no tag ID.
                  label: v.name ? `${v.plate} · ${v.name}` : v.plate,
                })),
              ],
            }}
            statuses={STATUS_ORDER.map((s) => ({
              id: s,
              label: statusLabel(STATUS[s].label),
              tone: STATUS[s].tone,
            }))}
            rows={timelineRows}
            pageSize={7}
            entity={dt('activity.vehicle')}
            note={dt('activity.noVehicles')}
            onVisible={() => undefined}
          />,
        )}
        {cell(
          'odometer',
          6,
          odoMsg ? (
            <Unavailable w={odoW} message={odoMsg} />
          ) : (
            <BarChartWidget
              w={odoW}
              kpis={[
                { label: dt('odo.totalVehicles'), value: total, icon: 'Truck' },
                {
                  label: dt('odo.avg'),
                  value: kms.length ? Math.round(kms.reduce((s, k) => s + k, 0) / kms.length) : '—',
                  unit: dt('unit.km'),
                  icon: 'Gauge',
                },
                {
                  label: dt('odo.lowest'),
                  value: kms.length ? Math.round(Math.min(...kms)) : '—',
                  unit: dt('unit.km'),
                  icon: 'ArrowDown',
                },
                {
                  label: dt('odo.highest'),
                  value: kms.length ? Math.round(highest) : '—',
                  unit: dt('unit.km'),
                  icon: 'ArrowUp',
                },
              ]}
              edges={[dt('odo.edgeHigh'), dt('odo.edgeLow')]}
              markerIcon="Truck"
              height={244}
              tip={{ unit: dt('unit.km'), one: dt('odo.vehicle'), other: dt('odo.vehicles') }}
              xTitle={dt('odo.xTitle')}
              categories={odoBuckets.map((b) => ({
                label: bucketLabel(b),
                short: thousands(b.from),
              }))}
              values={withMissing(
                odoBuckets.map(
                  (b, i) =>
                    kms.filter((k) => k >= b.from && (k < b.to || (i === 7 && k <= b.to))).length,
                ),
                total - odoReadings.length,
              )}
              tone="green"
            />
          ),
        )}
        {cell(
          'speedometer',
          6,
          speedMsg ? (
            <Unavailable w={speedW} message={speedMsg} />
          ) : (
            <HBarsWidget
              w={speedW}
              heading={
                speedP.isLive
                  ? dt('speed.current')
                  : dt('speed.highest')
              }
              axis={[dt('speed.lower'), dt('speed.higher')]}
              rowIcon="Gauge"
              rows={SPEED_BUCKETS.map(([label], i) => ({ label, value: speedCounts[i]! }))}
            />
          ),
        )}
        {cell(
          'distribution',
          6,
          distMsg ? (
            <Unavailable w={head.dist} message={distMsg} />
          ) : (
            <DistributionWidget
              w={head.dist}
              summary={[
                { label: dt('dist.totalHours'), value: hrs(all4), icon: 'Clock' },
                {
                  label: dt('dist.totalVehicles'),
                  value: `${distList.filter((t) => t.days > 0).length}`,
                  icon: 'Users',
                },
              ]}
              note={dt('dist.note')}
              items={[
                {
                  label: statusLabel('Running'),
                  sub: hrs(run),
                  pct: pct(run, all4),
                  tone: STATUS.moving.tone,
                  icon: 'Play',
                },
                {
                  label: statusLabel('Idle'),
                  sub: hrs(idle),
                  pct: pct(idle, all4),
                  tone: STATUS.idle.tone,
                  icon: 'Clock',
                },
                {
                  label: statusLabel('Stopped'),
                  sub: hrs(stop),
                  pct: pct(stop, all4),
                  tone: STATUS.stopped.tone,
                  icon: 'Square',
                },
                {
                  label: statusLabel('Towed'),
                  sub: hrs(towed),
                  pct: pct(towed, all4),
                  tone: STATUS.towed.tone,
                  icon: 'Truck',
                },
              ]}
            />
          ),
        )}
        {cell(
          'unused',
          6,
          <BucketsWidget w={head.unused} unit={dt('unused.unit')} columns={4} items={unusedItems} />,
        )}
        {cell(
          'top-odometer',
          6,
          message(odoTopP.range) ? (
            <Unavailable w={head.odoTop} message={message(odoTopP.range)!} />
          ) : (
            <CarouselWidget
              w={head.odoTop}
              accent="blue"
              medal
              rankImages={RANK}
              perPage={PER_PAGE}
              parts={['highlight', 'media', 'title']}
              items={odoTop.map(({ id, km }) => ({
                name: plateOf(id),
                image: byId.get(id)?.image,
                highlight: { value: Math.round(km).toLocaleString('en-IN'), unit: dt('unit.km') },
                lines: lines(id),
              }))}
            />
          ),
        )}
        {cell(
          'top-overspeed',
          6,
          <CarouselWidget
            w={head.osTop}
            accent="red"
            highlightFirst
            perPage={PER_PAGE}
            parts={['highlight', 'media', 'title', 'footer']}
            items={osTop.map(([id, o]) => ({
              name: plateOf(id),
              image: byId.get(id)?.image,
              highlight: {
                label: dt('osTop.maxSpeed'),
                icon: 'TriangleAlert',
                value: Math.round(o.max),
                unit: dt('unit.kmh'),
                caption: dt('osTop.limit', { n: limitOf(id) }),
              },
              footer:
                o.n || !o.now
                  ? { label: dt('osTop.occurrences'), value: o.n, icon: 'ChartColumn' }
                  : { label: dt('osTop.overspeeding'), value: dt('osTop.now'), icon: 'ChartColumn' },
            }))}
          />,
        )}
        {cell(
          'top-unused',
          6,
          <CarouselWidget
            w={head.unusedTop}
            accent="blue"
            highlightFirst
            perPage={PER_PAGE}
            parts={['highlight', 'media', 'title', 'footer']}
            items={unusedTop}
          />,
        )}
        {cell(
          'top-drivers',
          6,
          driverRows.length ? (
            <RankTableWidget
              w={head.drivers}
              topRanks={3}
              columns={[
                { key: 'rank', label: dt('drivers.rank'), type: 'rank' },
                { key: 'driver', label: dt('drivers.details'), type: 'entity' },
                { key: 'hours', label: dt('drivers.hours') },
                { key: 'harsh', label: dt('drivers.harsh') },
                { key: 'over', label: dt('drivers.over') },
                { key: 'score', label: dt('drivers.score'), type: 'score' },
              ]}
              rows={driverRows}
            />
          ) : (
            <Unavailable
              w={head.drivers}
              message={
                vehicles.length
                  ? dt('drivers.noOperator')
                  : dt('drivers.noActivity')
              }
            />
          ),
        )}
        {cell(
          'top-vehicles',
          6,
          vehicleRows.length ? (
            <RankTableWidget
              w={head.vehicles}
              topRanks={3}
              columns={[
                { key: 'rank', label: dt('vehiclesTop.rank'), type: 'rank' },
                { key: 'vehicle', label: dt('vehiclesTop.details'), type: 'entity' },
                { key: 'running', label: dt('vehiclesTop.running') },
                { key: 'idle', label: dt('vehiclesTop.idle') },
                { key: 'stopped', label: dt('vehiclesTop.stopped') },
                { key: 'towed', label: dt('vehiclesTop.towed') },
                { key: 'score', label: dt('vehiclesTop.score'), type: 'score' },
              ]}
              rows={vehicleRows}
            />
          ) : (
            <Unavailable w={head.vehicles} message={dt('vehiclesTop.noActivity')} />
          ),
        )}
      </div>
      )}
    </>
  );
}
