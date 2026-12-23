// IT-0036. Tracking › Centralized Tracking, rebuilt in React from the owner's page
// (Centralized-Tracking.html, removed in IT-0037 (git history), the reference; root component NJ). Several vehicles on
// one screen: Live / History, status chips, picked-vehicle chips, map layouts (1, 2, 4 or 6 maps),
// vehicle and history filters, replay with playback, drawers and the vehicle overview.
// Vehicles come from Neon (fleet.ts); positions, tracks, telemetry and alerts are the original's
// demo generator applied to those vehicles (demo.ts), labelled "Demo data".
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ScreenContext } from '@iotify/app-kit';
import { ErrorState, Icon, Loading, SmartTrackPage } from '../smart-track/kit';
import './central.css';
import './central.fix.css';
import './central.rtl.css';
import '../shared/header-26.css';
import { FilterCount } from '../shared/FilterCount';
import { fmtIsoDate } from '../shared/time';
import './icons';
import { ct, kmText } from './locales';
import { analyse, dayWindow, daysBetween, hm, isoDay, shortDay, type Day } from './analysis';
import { rangeChip } from '../tracking/ported/history';
import { historyPoints, PROFILE } from './demo';
import { AlertsDrawer, DistanceDrawer, type VehicleStep } from './drawers';
import { useFleetRows } from './fleet';
import { CentralHeader, CHIP_OF, PILL_OF } from './header-controls';
import type { PillKey } from '../shared/StatusPills';
import { HistoryFleet, LiveFleet, noVehicleIn } from './fleetViews';
import {
  DEFAULT_STATUSES,
  HistoryFilter,
  STOP_LIMITS,
  VehicleFilter,
  type FieldValues,
  type HistoryValue,
} from './filters';
import { CentralPopups } from './gridPopup';
import { MapLayerButton } from './map';
import { BarDates } from './barDates';
import { choiceWindow, modeOf, type MapFilter } from './historyPanels';
import type { OpenPopup } from '../grid/popups';
import { Overview } from './overview';
import { Confirm, Share, shareUrl, useToast } from './parts';
import { Pagination } from '../grid/Pagination';
import { formatClock } from '../tracking/ported/format';
import { HistoryTimeline } from '../tracking/ported/timeline';
import {
  HistoryTile,
  keyOf,
  LiveTile,
  MAX_PICKED,
  MapTool,
  Slot,
  TONES,
  usePlayback,
  type DrawerKind,
  type Item,
  type Span,
} from './tiles';

type Mode = 'live' | 'history';
type Layout = '1' | '2' | '4' | '6';

// label / sub: text keys (screen.layout.*), read at render
const LAYOUTS: { id: Layout; label: string; sub: string; cols: number; rows: number }[] = [
  { id: '1', label: 'one', sub: 'oneSub', cols: 1, rows: 1 },
  { id: '2', label: 'two', sub: 'twoSub', cols: 2, rows: 1 },
  { id: '4', label: 'four', sub: 'fourSub', cols: 2, rows: 2 },
  { id: '6', label: 'six', sub: 'sixSub', cols: 3, rows: 2 },
];
const layoutFor = (n: number): Layout => (n <= 2 ? '2' : n <= 4 ? '4' : '6');
/** 9 Dec 2026 (Heeba's approved preview): Clear stays in the 6-map layout (empty "Add vehicle"
 *  places) instead of going back to 1 Map. */
const CLEAR_LAYOUT: Layout = '6';
/** 9 Dec 2026 (Split, Heeba's approved preview): each day's colour, in date order (repeats). */
const SPLIT_COLOURS = ['#7C3AED', '#0284C7', '#DB2777', '#CA8A04', '#4F46E5', '#65A30D', '#B45309', '#0F766E'];
/** A Split map's key is `${vehicle id}|${day}`; every other map's key is the vehicle id. */
const idOf = (key: string) => key.split('|')[0]!;
const splitDayOf = (key: string) => key.split('|')[1];
/**
 * P-0053: the page state a shared link describes (`shareLink` writes it): one vehicle in 1 Map, Live or History with
 * fixed dates (at most 7 days, not in the future, day inside the range), "HH:MM" times, a known stop limit and known
 * statuses. Null when there is no link or any value is wrong (the page then opens as normal).
 */
function readShareLink(search: string, today: string): Partial<View> & { ids: string[] } | null {
  const q = new URLSearchParams(search);
  const tab = q.get('tab');
  const vehicle = q.get('vehicle')?.trim();
  if (!vehicle || (tab !== 'live' && tab !== 'history')) return null;
  if (tab === 'live') return { tab: 'live', ids: [vehicle], focus: vehicle, layout: '1', split: false };
  const isDay = (s: string | null): s is string =>
    !!s && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s + 'T00:00')) && isoDay(new Date(s + 'T00:00')) === s;
  const isTime = (s: string | null) => s == null || /^([01]\d|2[0-3]):[0-5]\d$/.test(s);
  const from = q.get('from');
  const to = q.get('to') ?? from;
  const day = q.get('day') ?? to;
  const ft = q.get('ft');
  const tt = q.get('tt');
  if (!isDay(from) || !isDay(to) || !isDay(day) || from > to || to > today) return null;
  const span = daysBetween(from, to);
  if (span[span.length - 1] !== to || !span.includes(day) || !isTime(ft) || !isTime(tt)) return null;
  const stop = q.has('stop') ? Number(q.get('stop')) : 0;
  if (!STOP_LIMITS.includes(stop)) return null;
  const known = ['stopped', 'idle', 'running', 'overspeed', 'towed'];
  const st = q.has('st') ? (q.get('st') ?? '').split(',').filter(Boolean) : DEFAULT_STATUSES;
  if (st.some((s) => !known.includes(s))) return null;
  return {
    tab: 'history',
    ids: [vehicle],
    focus: vehicle,
    layout: '1',
    from,
    to,
    date: day,
    ft,
    tt,
    stop,
    st,
    split: false,
  };
}
/** Split + 1 Map: one shared header clock for every day (by time of day). */
const SPLIT_CLOCK = '__split';
const hhmm = (d: Date) =>
  `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
/**
 * IT-0041 (bug sheet 23-11-2026, Centralized Tracking #4/#6): after a filter picks several
 * vehicles, the page shows the multi-map grid with a map for each of them (never fewer maps than
 * picked vehicles, e.g. 6 vehicles in a 4-map layout became 6 maps). One vehicle, or none, keeps
 * the current layout.
 */
const fitLayout = (n: number, current: Layout): Layout => {
  const want = Math.min(n, MAX_PICKED);
  return want <= 1 || (current !== '1' && Number(current) >= want) ? current : layoutFor(want);
};

interface View {
  tab: Mode;
  layout: Layout;
  ids: string[];
  chip: string;
  focus: string | null;
  from: string | null;
  to: string | null;
  date: string | null;
  /** IT-0077: Custom From / To times of the history filter ("HH:MM"), null = whole day */
  ft: string | null;
  tt: string | null;
  stop: number;
  st: string[];
  /** 9 Dec 2026: the History Filter's Split (applies to one vehicle over several days; Live
   *  ignores it, it stays in the state) */
  split: boolean;
}
const START: View = {
  tab: 'live',
  layout: '1',
  ids: [],
  chip: 'all',
  focus: null,
  from: null,
  to: null,
  date: null,
  ft: null,
  tt: null,
  stop: 0,
  st: DEFAULT_STATUSES,
  split: false,
};

export default function CentralizedTrackingScreen({ companyId, assetGroup }: ScreenContext) {
  const fleet = useFleetRows(companyId, assetGroup ?? null);
  const toast = useToast();
  const [v, setV] = useState<View>(START);
  const set = useCallback((p: Partial<View>) => setV((x) => ({ ...x, ...p })), []);
  const [liveFilter, setLiveFilter] = useState(false);
  const [histFilter, setHistFilter] = useState(false);
  const [fields, setFields] = useState<FieldValues>({});
  const [clearing, setClearing] = useState(false);
  const [overview, setOverview] = useState<string | null>(null);
  const [drawer, setDrawer] = useState<'distance' | 'alerts' | null>(null);
  const closeHist = useCallback(() => setHistFilter(false), []);
  const closeLive = useCallback(() => setLiveFilter(false), []);
  // IT-0077: each History mini map's own filter (date range, stop limit, statuses), by vehicle id
  const [maps, setMaps] = useState<Record<string, MapFilter>>({});
  // IT-0082: the day each History mini map replays, picked with the date pills in its details strip
  const [tileDay, setTileDay] = useState<Record<string, string>>({});
  const [popup, setPopup] = useState<OpenPopup | null>(null);
  // 11 Dec 2026 (Heeba): the map the Track History popup was last on gets a ring for about 3 s, then it fades
  const [flashKey, setFlashKey] = useState<string | null>(null);
  useEffect(() => {
    if (!flashKey) return;
    const t = window.setTimeout(() => setFlashKey(null), 2400);
    return () => window.clearTimeout(t);
  }, [flashKey]);
  // IT-0082: which page of maps shows when more vehicles are picked than the layout has maps
  const [mapPage, setMapPage] = useState(0);

  const mode = v.tab;
  const picked = v.ids;
  const shownIds = useMemo(() => picked.slice(0, MAX_PICKED), [picked]);
  const today = isoDay(new Date());
  const from = v.from ?? today;
  const to = v.to ?? from;
  const days = useMemo(() => daysBetween(from, to), [from, to]);
  const date = v.date && days.includes(v.date) ? v.date : days[days.length - 1]!;
  const stopLimit = STOP_LIMITS.includes(v.stop) ? v.stop : 0;
  // 9 Dec 2026 (Split): ONE vehicle's days side by side: a map per day (2 / 4 / 6 Maps) or every
  // day on the one map (1 Map); each day is a map key `${id}|${day}` with its own analysis and
  // playback. Split off = the vehicle ids as before.
  const split = mode === 'history' && v.split && shownIds.length === 1 && days.length > 1;
  const keys = useMemo(
    () => (split ? days.map((d) => `${shownIds[0]}|${d}`) : shownIds),
    [split, days, shownIds],
  );

  // Each picked vehicle keeps its colour while it stays picked.
  const tones = useRef(new Map<string, string>());
  const toneOf = useMemo(() => {
    const m = new Map([...tones.current].filter(([id]) => shownIds.includes(id)));
    for (const id of shownIds)
      if (!m.has(id)) m.set(id, TONES.find((t) => ![...m.values()].includes(t)) ?? TONES[0]!);
    tones.current = m;
    return m;
  }, [shownIds]);

  const rowsById = useMemo(() => new Map(fleet.rows.map((r) => [r.id, r])), [fleet.rows]);
  // IT-0077: Custom From / To times trim the first and the last day of the replay.
  const window_ = useMemo(
    () =>
      choiceWindow({
        from: date,
        to: date,
        ft: date === from ? v.ft : null,
        tt: date === to ? v.tt : null,
      }),
    [date, from, to, v.ft, v.tt],
  );
  // IT-0077: a map with its own History Filter replays its own window (From day + time to To day +
  // time, one continuous replay); the others replay the page's selected day.
  // IT-0082: each map replays ONE day of its range (its date pills switch the day): the page's
  // selected day, or the last day of its own History Filter range, unless a pill picked another.
  const daysOfMap = useCallback(
    (id: string) => {
      const f = mode === 'history' ? maps[id] : undefined;
      return f ? daysBetween(f.from, f.to) : days;
    },
    [maps, mode, days],
  );
  const dayOfMap = useCallback(
    (id: string) => {
      const sd = splitDayOf(id);
      if (sd) return sd;
      const list = daysOfMap(id);
      const picked = tileDay[id];
      if (picked && list.includes(picked)) return picked;
      return maps[id] && mode === 'history' ? list[list.length - 1]! : date;
    },
    [daysOfMap, tileDay, maps, mode, date],
  );
  const windowOf = useCallback(
    (id: string) => {
      const f = mode === 'history' ? maps[id] : undefined;
      const d = dayOfMap(id);
      if (f)
        return choiceWindow({
          from: d,
          to: d,
          ft: d === f.from ? f.ft : null,
          tt: d === f.to ? f.tt : null,
        });
      return d === date
        ? window_
        : choiceWindow({
            from: d,
            to: d,
            ft: d === from ? v.ft : null,
            tt: d === to ? v.tt : null,
          });
    },
    [maps, window_, mode, dayOfMap, date, from, to, v.ft, v.tt],
  );
  const mapsKey = JSON.stringify(maps) + JSON.stringify(tileDay);
  const histDays = useMemo(() => {
    const m = new Map<string, Day | null>();
    if (mode !== 'history') return m;
    for (const id of keys) {
      const r = rowsById.get(idOf(id));
      const w = windowOf(id);
      m.set(
        id,
        analyse(historyPoints(idOf(id), w.from.getTime(), w.to.getTime()), {
          rangeEnd: w.to.getTime(),
          profile: r?.vehicle.profile ?? PROFILE,
        }),
      );
    }
    return m;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, keys.join(','), window_, rowsById.size, mapsKey]);
  // 9 Dec 2026 (Split, 1 Map, Heeba): every day plays together on one clock by time of day, from
  // the earliest start to the latest end (on the first day's calendar date)
  const splitAll = split && v.layout === '1';
  const splitBase = dayWindow(days[0]!).from.getTime();
  const spans = useMemo(() => {
    const m = new Map<string, Span>();
    keys.forEach((id) => {
      const d = histDays.get(id);
      const trips = d?.trips ?? [];
      // times: the recorded events the replay steps through (shared/playback.ts)
      if (trips.length)
        m.set(id, { start: trips[0]!.start, end: trips[trips.length - 1]!.end, times: d!.points.map((p) => p.t) });
    });
    if (splitAll) {
      let lo = Infinity;
      let hi = -Infinity;
      // Merged into main 10 Dec 2026: the shared clock also goes event by event (shared/playback.ts):
      // every day's recorded events, moved onto the one clock, in time order.
      const times: number[] = [];
      keys.forEach((k) => {
        const sp = m.get(k);
        if (!sp) return;
        const d0 = dayWindow(splitDayOf(k)!).from.getTime();
        lo = Math.min(lo, sp.start - d0);
        hi = Math.max(hi, sp.end - d0);
        sp.times?.forEach((t) => times.push(splitBase + (t - d0)));
      });
      times.sort((a, b) => a - b);
      if (lo <= hi)
        m.set(SPLIT_CLOCK, {
          start: splitBase + lo,
          end: splitBase + hi,
          times: times.filter((t, i) => i === 0 || t !== times[i - 1]),
        });
    }
    return m;
  }, [keys, histDays, splitAll, splitBase]);
  // Every History playback starts at 1×, the "1 Map" layout too (7 Dec 2026, dev/irfan; it started at 4× since IT-0077)
  const playOf = usePlayback(spans, 1);

  // 9 Dec 2026 (Heeba): Split off, "1 Map", several days: which days have data (the card's
  // "Selected History Dates", as Tracking › Track History)
  const dayData = useMemo(() => {
    const m = new Map<string, boolean[]>();
    if (mode !== 'history' || v.layout !== '1' || split || days.length < 2) return m;
    for (const id of shownIds)
      m.set(
        id,
        days.map((d) => {
          const w = choiceWindow({ from: d, to: d, ft: d === from ? v.ft : null, tt: d === to ? v.tt : null });
          return historyPoints(id, w.from.getTime(), w.to.getTime()).length > 0;
        }),
      );
    return m;
  }, [mode, v.layout, split, days, shownIds, from, to, v.ft, v.tt]);
  useEffect(() => setDrawer(null), [mode]);
  // 9 Dec 2026 (Heeba): entering the module picks the first 6 vehicles and shows them in the 3 × 2
  // (6 maps) layout. Only once, on entry: Clear empties the 6 maps (CLEAR_LAYOUT).
  const landed = useRef(false);
  useEffect(() => {
    if (landed.current || fleet.isPending || !fleet.rows.length) return;
    landed.current = true;
    // P-0053: a shared link shows that one vehicle (tab, dates, filters) instead of the first six; a vehicle the
    // user may not see gives the no-access message and the normal page; wrong values give the normal page
    const shared = readShareLink(window.location.search, today);
    if (shared && fleet.rows.some((r) => r.id === shared.ids[0])) {
      setV((x) => ({ ...x, ...shared }));
      return;
    }
    if (shared) toast.show(ct('share.noAccess'));
    setV((x) =>
      x.ids.length
        ? x
        : { ...x, ids: fleet.rows.slice(0, MAX_PICKED).map((r) => r.id), layout: '6' },
    );
    // once, on entry (today and the toast are read then)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fleet.isPending, fleet.rows]);

  if (fleet.isPending)
    return (
      <SmartTrackPage scope="st-central">
        <Loading label={ct('screen.loading')} />
      </SmartTrackPage>
    );
  if (fleet.isError && !fleet.rows.length)
    return (
      <SmartTrackPage scope="st-central">
        <ErrorState
          message={fleet.error?.message ?? ct('screen.error')}
          onRetry={fleet.refetch}
        />
      </SmartTrackPage>
    );

  // the picked vehicles (their chips); with Split the maps are that vehicle's days
  const vehicleItems: Item[] = shownIds.flatMap((id) => {
    const r = rowsById.get(id);
    return r
      ? [{ row: r, tone: toneOf.get(id)!, code: r.vehicle.code, image: r.vehicle.image }]
      : [];
  });
  const items: Item[] =
    split && vehicleItems[0]
      ? days.map((d, i) => ({
          ...vehicleItems[0]!,
          // the day's colour as a route tone (tone-sd0 … tone-sd7 in central.fix.css)
          tone: `sd${i % SPLIT_COLOURS.length}`,
          key: `${vehicleItems[0]!.row.id}|${d}`,
          day: d,
          dot: SPLIT_COLOURS[i % SPLIT_COLOURS.length],
        }))
      : vehicleItems;
  const inView = picked.length ? picked.flatMap((id) => rowsById.get(id) ?? []) : fleet.rows;
  const byChip = v.chip === 'all' ? inView : inView.filter((r) => r.status.id === v.chip);
  const tiles = Number(v.layout);
  // IT-0082: more vehicles than maps: pages of `tiles` maps (Grid View's pager under the maps)
  const pageCount = v.layout === '1' ? 1 : Math.max(1, Math.ceil(items.length / tiles));
  const pg = Math.min(mapPage, pageCount - 1);
  const onGrid = v.layout === '1' ? items : items.slice(pg * tiles, pg * tiles + tiles);
  const pageOf = (id: string) => {
    const i = items.findIndex((it) => keyOf(it) === id);
    return i < 0 || v.layout === '1' ? pg : Math.floor(i / tiles);
  };
  const onGridByChip = v.chip === 'all' ? onGrid : onGrid.filter((i) => i.row.status.id === v.chip);
  const focusLive = v.focus && byChip.some((r) => r.id === v.focus) ? v.focus : null;
  // Split: the selected day (default: the first day with trips)
  const focusHist =
    v.focus && keys.includes(v.focus)
      ? v.focus
      : split
        ? (keys.find((k) => (histDays.get(k)?.trips.length ?? 0) > 0) ?? keys[0] ?? null)
        : (shownIds[0] ?? null);
  const focusedItem = items.find((i) => keyOf(i) === focusHist) ?? null;
  const focusedDay = focusHist ? (histDays.get(focusHist) ?? null) : null;
  // The drawers' ‹ ›: the previous / next shown vehicle, keeping the date and the open drawer (bug sheet 4 Dec 2026, #22).
  const at = focusedItem ? items.indexOf(focusedItem) : -1;
  const labelOf = (i: Item | undefined) =>
    i ? (i.day ? `${i.code || i.row.name} · ${fmtIsoDate(i.day)}` : i.code || i.row.name) : null;
  const step: VehicleStep | undefined =
    items.length > 1 && at >= 0
      ? {
          prev: labelOf(items[at - 1]),
          next: labelOf(items[at + 1]),
          go: (dir) => {
            const to = items[at + dir];
            if (to) set({ focus: keyOf(to) });
          },
        }
      : undefined;
  const canClear =
    picked.length > 0 || v.chip !== 'all' || !!v.focus || v.from !== null || v.layout !== CLEAR_LAYOUT;
  const overviewRow = overview ? rowsById.get(overview) : undefined;
  const tileActions = {
    onExpand: setOverview,
    onRemove: (id: string) => set({ ids: picked.filter((x) => x !== id), split: false }),
    // IT-0069: each History tile opens its own vehicle's Distance & Duration / Alerts drawer.
    onDrawer: (id: string, kind: DrawerKind) => {
      if (drawer === kind && focusHist === id) return setDrawer(null);
      set({ focus: id });
      setDrawer(kind);
    },
    drawer: { id: drawer ? focusHist : null, kind: drawer },
    // IT-0077: a vehicle pin opens Grid View's vehicle popup (Live Tracking / Track History)
    onPin: (id: string, figs?: { distance: string; running: string }) => openPopup(id, figs),
    shareLink: (key: string) => shareLink(key),
  };
  // P-0053: the link of a shared map: the tab, the vehicle and (History) that map's fixed dates, times, stop limit and
  // statuses (its own History Filter when it has one, else the page's); opening it shows the same (readShareLink)
  const shareLink = (key: string) => {
    const id = idOf(key);
    if (mode === 'live') return shareUrl({ tab: 'live', vehicle: id });
    const f = maps[key];
    const d = dayOfMap(key);
    const sd = splitDayOf(key);
    return shareUrl({
      tab: 'history',
      vehicle: id,
      from: sd ?? f?.from ?? from,
      to: sd ?? f?.to ?? to,
      day: d,
      ft: f ? f.ft : sd ? null : v.ft,
      tt: f ? f.tt : sd ? null : v.tt,
      stop: f?.stop ?? stopLimit,
      st: (f?.st ?? v.st).join(','),
    });
  };
  const openPopup = (id: string, figures?: { distance: string; running: string }) =>
    setPopup(
      mode === 'history'
        ? { kind: 'history', id: idOf(id), key: id, day: isoDay(windowOf(id).from), figures, statuses: (maps[id]?.st ?? v.st).map((s) => s.charAt(0).toUpperCase() + s.slice(1)) }
        : { kind: 'live', id, figures },
    );
  // 11 Dec 2026 (Heeba): the Track History popup's ‹ › step through the shown maps (same order as the
  // drawers' ‹ ›), each with its own day, figures and filter statuses; closing it leaves that map selected
  // and on its page.
  const figsOf = (key: string) => {
    const s = histDays.get(key)?.summary;
    return s ? { distance: kmText(s.distanceKm), running: hm(s.runningMin) } : undefined;
  };
  const popupAt = popup?.kind === 'history' && popup.key ? items.findIndex((it) => keyOf(it) === popup.key) : -1;
  const popupStep =
    popupAt >= 0 && items.length > 1
      ? {
          prev: labelOf(items[popupAt - 1]),
          next: labelOf(items[popupAt + 1]),
          go: (dir: -1 | 1) => {
            const to = items[popupAt + dir];
            if (to) openPopup(keyOf(to), figsOf(keyOf(to)));
          },
        }
      : undefined;
  const closePopup = () => {
    const k = popup?.kind === 'history' ? popup.key : undefined;
    if (k && items.some((it) => keyOf(it) === k)) {
      set({ focus: k });
      setMapPage(pageOf(k));
      setFlashKey(k);
    }
    setPopup(null);
  };
  /** IT-0077: the page's own filter as a map filter (where every map's own filter starts). */
  const pageFilter: MapFilter = {
    mode: modeOf(date, date, today, !!(v.ft || v.tt)),
    from: date,
    to: date,
    ft: date === from ? v.ft : null,
    tt: date === to ? v.tt : null,
    stop: stopLimit,
    st: v.st,
  };
  const mapDefaults: MapFilter = {
    mode: 'today',
    from: today,
    to: today,
    ft: null,
    tt: null,
    stop: 0,
    st: DEFAULT_STATUSES,
  };
  const sameFilter = (a: MapFilter, b: MapFilter) =>
    a.from === b.from &&
    a.to === b.to &&
    a.ft === b.ft &&
    a.tt === b.tt &&
    a.stop === b.stop &&
    a.st.join() === b.st.join();
  const tileFilter = (id: string, code: string) => ({
    value: maps[id] ?? pageFilter,
    defaults: mapDefaults,
    isSet: !!maps[id],
    today,
    onApply: (f: MapFilter) => {
      setTileDay((d) => {
        const next = { ...d };
        delete next[id];
        return next;
      });
      setMaps((m) => {
        const next = { ...m };
        if (sameFilter(f, pageFilter)) delete next[id];
        else next[id] = f;
        return next;
      });
      toast.show(ct('screen.toast.mapFilter', { code }));
    },
  });
  // IT-0069: header status pills (counts of the vehicles in view) and the Live / History switch.
  const pillCounts: Partial<Record<PillKey, number>> = { all: inView.length };
  inView.forEach((r) => {
    const k = PILL_OF[r.status.id];
    if (k) pillCounts[k] = (pillCounts[k] ?? 0) + 1;
  });
  const switchMode = (t: Mode) => {
    set({ tab: t, focus: null });
    setDrawer(null);
    setHistFilter(false);
    setLiveFilter(false);
  };

  const applyHistory = (h: HistoryValue) => {
    set({
      ids: h.ids,
      from: h.from === today ? null : h.from,
      to: h.to === h.from ? null : h.to,
      date: null,
      ft: h.ft,
      tt: h.tt,
      focus: null,
      stop: h.stopLimit,
      st: h.statuses,
      // 9 Dec 2026 (Heeba): Split Individual → 4 Maps (≤ 4 dates) or 6 Maps; Grouped → 1 Map
      layout: h.split
        ? h.splitMode === 'grouped'
          ? '1'
          : daysBetween(h.from, h.to).length <= 4
            ? '4'
            : '6'
        : fitLayout(h.ids.length, v.layout),
      split: h.split,
    });
    if (h.split) setMapPage(0);
    setHistFilter(false);
    setMaps({});
    setTileDay({});
    toast.show(
      h.ids.length
        ? ct(h.ids.length === 1 ? 'screen.toast.historyOne' : 'screen.toast.historyMany', { n: h.ids.length })
        : ct('screen.toast.historyReset'),
    );
  };
  // Back to the default view (bug sheet 4 Dec 2026, #27, went to one map with every vehicle); since 9 Dec 2026
  // (Heeba's approved preview) Clear stays in the 6-map layout with empty "Add vehicle" places.
  const clearAll = () => {
    setFields({});
    set({
      ids: [],
      layout: CLEAR_LAYOUT,
      split: false,
      chip: 'all',
      focus: null,
      from: null,
      to: null,
      date: null,
      ft: null,
      tt: null,
      stop: 0,
      st: DEFAULT_STATUSES,
    });
    setMaps({});
    setTileDay({});
    setClearing(false);
    setDrawer(null);
    toast.show(ct('screen.toast.cleared'));
  };
  const pickDate = (d: string) => {
    if (!d || d > today) return;
    // IT-0082: the page's day buttons switch every map that follows the page (their own pills reset)
    setTileDay((t) => Object.fromEntries(Object.entries(t).filter(([id]) => maps[id])));
    if (days.includes(d)) set({ date: d === days[days.length - 1] ? null : d });
    else
      set({ from: d === today ? null : d, to: null, date: null, ft: null, tt: null, split: false });
  };
  // the drawers' date: with Split, a day of the range selects that day's map
  const drawerDate = (d: string) => {
    const k = split ? `${shownIds[0]}|${d}` : '';
    if (k && keys.includes(k)) return set({ focus: k });
    pickDate(d);
  };
  const focusDate = focusedItem?.day ?? date;
  // 11 Dec 2026 (Heeba): the drawers' date lists the History Filter's range (Split: its days; a map with its own
  // filter: that range; else the page's); picking a day shows it on that map (its own range) or the page.
  const drawerDates = focusedItem ? (split ? days : daysOfMap(focusedItem.row.id)) : days;
  const pickDrawerDate = (d: string) => {
    if (!split && focusedItem && maps[focusedItem.row.id]) setTileDay((t) => ({ ...t, [focusedItem.row.id]: d }));
    else drawerDate(d);
  };

  return (
    <SmartTrackPage scope="st-central">
      {/* IT-0069: status pills and the Live / History switch in the IoTIFY header row, as Tracking */}
      <CentralHeader
        mode={mode}
        active={v.chip === 'all' ? 'all' : (PILL_OF[v.chip] ?? 'all')}
        counts={pillCounts}
        onPick={(k) => {
          const c = CHIP_OF[k];
          set({ chip: c === v.chip && c !== 'all' ? 'all' : c, focus: null });
        }}
        onMode={switchMode}
      />
      {/* IT-0082 (7 Dec 2026, Heeba): History "1 Map": Tracking › Track History's own header
          timeline, unchanged (tracking/ported/timeline.tsx), for the selected vehicle */}
      {mode === 'history' &&
        v.layout === '1' &&
        focusedItem &&
        (() => {
          const p = playOf(splitAll ? SPLIT_CLOCK : keyOf(focusedItem));
          return (
            p && (
              <HistoryTimeline
                playing={p.playing}
                t={p.t}
                start={p.start}
                end={p.end}
                rate={p.rate}
                now={formatClock(p.t)}
                endText={formatClock(p.end)}
                onToggle={p.toggle}
                onRestart={p.stop}
                onSeek={p.seek}
                onRate={p.setRate}
              />
            )
          );
        })()}
      {/* IT-0069: landing (no vehicle picked): the tools float on the map's top-right; once a filter
          picks vehicles, a slim bar holds only the picked-vehicle chips and the tools. */}
      <div
        className={`mt-page vh-multitrack is-${mode} is-layout-${v.layout} ${picked.length ? 'is-picked' : 'is-landing'}`}
      >
        <div className="td-card mt-bar">
          {/* IT-0077: in the 2/4/6-map layouts the selected date shows at the left end of the
              vehicle bar (several days: the day buttons, which still switch the day) */}
          {mode === 'history' && shownIds.length > 0 && !split && (
            // 11 Dec 2026 (Heeba): a dropdown (one day: disabled; several: the list), plus how many maps have their own date
            <BarDates
              date={date}
              days={days.length ? days : [date]}
              own={shownIds.filter((id) => maps[id] || tileDay[id]).length}
              onPick={pickDate}
            />
          )}
          <ul className="mt-chips" aria-label={ct('screen.pickedVehicles')}>
            {picked.length > MAX_PICKED ? (
              <li className="mt-chip mt-chip--sum">
                <Icon name="Truck" size={13} />
                <span className="mt-chip__pick">
                  <bdi className="mt-chip__name">{ct('screen.nVehicles', { n: picked.length })}</bdi>
                </span>
                <button
                  type="button"
                  onClick={() => {
                    set({ ids: [], layout: START.layout });
                    setFields({});
                  }}
                  aria-label={ct('screen.showEvery')}
                >
                  <Icon name="X" size={12} />
                </button>
              </li>
            ) : (
              vehicleItems.map(({ row, tone }) => {
                const shown = onGrid.some((i) => i.row.id === row.id);
                return (
                  <li
                    key={row.id}
                    className={`mt-chip tone-${tone} ${row.id === (mode === 'history' ? focusHist && idOf(focusHist) : focusLive) ? 'is-focus' : ''} ${shown ? '' : 'is-off'}`}
                    title={shown ? undefined : ct('screen.otherPage')}
                  >
                    <button
                      type="button"
                      className="mt-chip__pick"
                      onClick={() => {
                        // Split: the chip is the one vehicle; its selected day stays
                        if (split) return;
                        set({ focus: row.id });
                        setMapPage(pageOf(row.id));
                      }}
                      title={ct('screen.selectName', { name: row.name })}
                    >
                      <bdi className="mt-chip__name">{row.vehicle.code || row.name}</bdi>
                    </button>
                    <button
                      type="button"
                      onClick={() => set({ ids: picked.filter((x) => x !== row.id), split: false })}
                      aria-label={ct('screen.removeName', { name: row.name })}
                    >
                      <Icon name="X" size={12} />
                    </button>
                  </li>
                );
              })
            )}
            {/* 9 Dec 2026 (Heeba's approved preview): "Split · N dates" after the vehicle chip */}
            {split && (
              <li className="mt-chip mt-chip--split" title={ct('screen.splitTitle')}>
                <span className="mt-chip__pick">
                  <bdi className="mt-chip__name">{ct('screen.splitChip', { n: days.length })}</bdi>
                </span>
              </li>
            )}
          </ul>
          {/* IT-0069: with picked vehicles the "Demo data" label (root CLAUDE.md §8) sits in the slim
              bar, so it never covers a tile's figures */}
          {picked.length > 0 && <span className="mt-demo-note mt-demo-note--bar">{ct('common.demoData')}</span>}
          <span className="mt-bar__tools">
            <LayoutPicker value={v.layout} onChange={(l) => set({ layout: l })} />
            {/* 9 Dec 2026 (Heeba): one Map layer button for every Live and History map of the page;
                each mini map's own layer button then changes only that map */}
            <MapLayerButton
              className="mt-tool-btn mt-layer-btn"
              center={(() => {
                const p = (items[0]?.row ?? fleet.rows[0])?.position;
                return p ? ([p.lat, p.lng] as [number, number]) : null;
              })()}
            />
            <span className="mt-hf-anchor">
              <button
                type="button"
                className={`mt-tool-btn mt-filter-btn ${histFilter || liveFilter || picked.length ? 'is-on' : ''}`}
                aria-haspopup="dialog"
                aria-expanded={histFilter || liveFilter}
                aria-label={picked.length ? ct('screen.filtersPicked', { n: picked.length }) : ct('screen.filters')}
                title={mode === 'history' ? ct('screen.historyFilter') : ct('screen.vehicleFilters')}
                onClick={() =>
                  mode === 'history' ? setHistFilter((o) => !o) : setLiveFilter((o) => !o)
                }
              >
                <Icon name="Funnel" size={15} />
                <FilterCount n={picked.length} />
              </button>
              {histFilter && mode === 'history' && (
                <HistoryFilter
                  value={{
                    ids: shownIds,
                    from,
                    to,
                    ft: v.ft,
                    tt: v.tt,
                    stopLimit,
                    statuses: v.st,
                    split: v.split,
                    // the radio follows the layout (1 Map = Grouped, 2 / 4 / 6 = Individual)
                    splitMode: v.layout === '1' ? 'grouped' : 'individual',
                  }}
                  rows={fleet.rows}
                  onApply={applyHistory}
                  onClose={closeHist}
                />
              )}
              {liveFilter && mode === 'live' && (
                <VehicleFilter
                  rows={fleet.rows}
                  value={{ fields, ids: picked.length ? picked : null }}
                  onClose={closeLive}
                  onApply={(f) => {
                    setFields(f.fields);
                    set({ ids: f.ids ?? [], layout: fitLayout(f.ids?.length ?? 0, v.layout) });
                    toast.show(
                      f.ids
                        ? ct(f.ids.length === 1 ? 'screen.toast.vehicleOne' : 'screen.toast.vehicleMany', { n: f.ids.length })
                        : ct('screen.toast.everyVehicle'),
                    );
                  }}
                />
              )}
            </span>
            <button
              type="button"
              className="td-btn td-btn--ghost mt-clear"
              disabled={!canClear}
              onClick={() => setClearing(true)}
            >
              <Icon name="RotateCcw" size={14} />
              {ct('common.clear')}
            </button>
          </span>
        </div>

        {/* IT-0082: no date + tools row in the "1 Map" layout either: the date is in the vehicle bar,
            Distance & Duration, Alerts and Share are on the map (as on the mini maps) */}
        <div className={`mt-work td-card ${v.layout === '1' ? 'is-single' : ''}`}>
          {!picked.length && <span className="mt-demo-note">{ct('common.demoData')}</span>}
          {mode === 'history' && !shownIds.length ? (
            <div className="mt-empty">
              <span className="mt-slot__art" aria-hidden="true">
                <Icon name="History" size={28} />
              </span>
              <strong>{ct('screen.emptyTitle')}</strong>
              <small>{ct('screen.emptyText', { max: MAX_PICKED })}</small>
              <button
                type="button"
                className="td-btn td-btn--primary"
                onClick={() => setHistFilter(true)}
              >
                <Icon name="Funnel" size={14} />
                {ct('screen.openHistoryFilter')}
              </button>
            </div>
          ) : v.layout === '1' ? (
            mode === 'live' ? (
              <LiveFleet
                toneOf={(id) => toneOf.get(id)}
                rows={byChip}
                chip={v.chip}
                focusId={focusLive}
                onFocus={(id) => set({ focus: id })}
                fitKey={`fleet:${v.chip}:${picked.join(',')}`}
                telemetryOf={fleet.telemetry}
                onPin={openPopup}
                shareLink={shareLink}
              />
            ) : (
              <HistoryFleet
                items={items}
                days={histDays}
                date={date}
                playOf={playOf}
                focusId={focusHist}
                onFocus={(id) => set({ focus: id })}
                timeOf={
                  splitAll
                    ? (k) => {
                        const p = playOf(SPLIT_CLOCK);
                        return p
                          ? dayWindow(splitDayOf(k)!).from.getTime() + (p.t - splitBase)
                          : undefined;
                      }
                    : undefined
                }
                cardDates={
                  focusedItem && dayData.get(focusedItem.row.id)
                    ? {
                        dates: days.map((d) => {
                          const w = choiceWindow({
                            from: d,
                            to: d,
                            ft: d === from ? v.ft : null,
                            tt: d === to ? v.tt : null,
                          });
                          return rangeChip(
                            { day: d, fromTime: hhmm(w.from), toTime: hhmm(new Date(w.to.getTime() - 6e4)) },
                            dayData.get(focusedItem.row.id)![days.indexOf(d)],
                          );
                        }),
                        active: days.indexOf(date),
                        onDate: (i) => days[i] && pickDate(days[i]!),
                      }
                    : undefined
                }
                statuses={v.st}
                stopLimit={stopLimit}
                telemetryOf={fleet.telemetry}
                onPin={openPopup}
                tools={
                  focusedItem && (
                    <>
                      <MapTool
                        title={ct('screen.distanceOf', { name: focusedItem.code || focusedItem.row.name })}
                        label={ct('screen.distanceLabel')}
                        icon="Timer"
                        on={drawer === 'distance'}
                        className="mt-tile__dbtn"
                        onClick={() => setDrawer(drawer === 'distance' ? null : 'distance')}
                      />
                      <MapTool
                        title={ct('screen.alertsOf', { name: focusedItem.code || focusedItem.row.name })}
                        label={ct('common.alerts')}
                        icon="Bell"
                        on={drawer === 'alerts'}
                        className="mt-tile__dbtn"
                        onClick={() => setDrawer(drawer === 'alerts' ? null : 'alerts')}
                      />
                    </>
                  )
                }
                share={
                  focusedItem && (
                    <Share
                      subject={focusedItem.code || focusedItem.row.name}
                      mode="history"
                      float
                      link={shareLink(keyOf(focusedItem))}
                    />
                  )
                }
              />
            )
          ) : (
            <div className={`mt-grid mt-grid--${v.layout}`}>
              {(mode === 'history' ? onGrid : onGridByChip).map((it) =>
                mode === 'history' ? (
                  <HistoryTile
                    key={keyOf(it)}
                    item={it}
                    profile={it.row.vehicle.profile}
                    // IT-0077: that map's own date under the plate
                    // IT-0082: the day it replays (its date pills switch it)
                    // 9 Dec 2026 (Split): the map's day as a chip with its colour dot
                    date={shortDay(dayOfMap(keyOf(it)))}
                    day={histDays.get(keyOf(it)) ?? null}
                    // IT-0082: the details strip's time range and date pills
                    range={{
                      from: windowOf(keyOf(it)).from.getTime(),
                      to: windowOf(keyOf(it)).to.getTime(),
                    }}
                    // Split maps ARE a date: no date pills and no own History Filter
                    days={split ? undefined : daysOfMap(it.row.id)}
                    dayOn={dayOfMap(keyOf(it))}
                    onDay={split ? undefined : (d) => setTileDay((t) => ({ ...t, [it.row.id]: d }))}
                    play={playOf(keyOf(it))}
                    actions={tileActions}
                    small={tiles >= 4}
                    statuses={maps[keyOf(it)]?.st ?? v.st}
                    stopLimit={maps[keyOf(it)]?.stop ?? stopLimit}
                    filter={split ? undefined : tileFilter(it.row.id, it.code || it.row.name)}
                    // 11 Dec 2026: also, for about 3 s, the map the Track History popup was last on
                    selected={split ? keyOf(it) === focusHist : flashKey === keyOf(it)}
                    onSelect={
                      split
                        ? () => {
                            if (keyOf(it) !== focusHist) set({ focus: keyOf(it) });
                          }
                        : undefined
                    }
                  />
                ) : (
                  <LiveTile
                    key={it.row.id}
                    item={it}
                    profile={it.row.vehicle.profile}
                    actions={tileActions}
                    small={tiles >= 4}
                  />
                ),
              )}
              {(mode === 'history' || v.chip === 'all') &&
                Array.from(
                  {
                    // IT-0082: only as many empty places as vehicles can still be added
                    // Split: empty places only when there are fewer dates than maps
                    length: Math.max(
                      0,
                      Math.min(
                        tiles - (mode === 'history' ? onGrid : onGridByChip).length,
                        pageCount > 1 ? (split ? 0 : MAX_PICKED - items.length) : tiles,
                      ),
                    ),
                  },
                  (_, i) => (
                    <Slot
                      key={`slot-${i}`}
                      place={onGrid.length + i}
                      onPick={() =>
                        mode === 'history' ? setHistFilter(true) : setLiveFilter(true)
                      }
                    />
                  ),
                )}
              {mode === 'live' && v.chip !== 'all' && !onGridByChip.length && (
                // bug #24 (11 Dec 2026): the same message as the "1 Map" layout, naming the status
                <p className="mt-grid__none">{noVehicleIn(v.chip)}</p>
              )}
            </div>
          )}
          {v.layout !== '1' && pageCount > 1 && (mode === 'live' || shownIds.length > 0) && (
            <div className="mt-pager">
              <Pagination
                page={pg}
                pageCount={pageCount}
                total={items.length}
                pageSize={tiles}
                demo={false}
                onPage={setMapPage}
              />
            </div>
          )}
        </div>

        {/* The drawers are Tracking's own side panels (their own scrim and panel, portaled). An extra
            empty wrapper panel used to sit on top of them, so they looked empty (fixed 7 Dec 2026). */}
        {drawer === 'distance' && focusedItem && focusedDay && (
          <DistanceDrawer
            day={focusedDay}
            row={focusedItem.row}
            profile={focusedItem.row.vehicle.profile}
            image={focusedItem.image}
            date={focusDate}
            today={today}
            onDate={drawerDate}
            dates={drawerDates}
            onPickDate={pickDrawerDate}
            step={step}
            onClose={() => setDrawer(null)}
          />
        )}
        {drawer === 'alerts' && focusedItem && (
          <AlertsDrawer
            from={windowOf(keyOf(focusedItem)).from}
            to={windowOf(keyOf(focusedItem)).to}
            row={focusedItem.row}
            profile={focusedItem.row.vehicle.profile}
            image={focusedItem.image}
            date={focusDate}
            today={today}
            onDate={drawerDate}
            dates={drawerDates}
            onPickDate={pickDrawerDate}
            step={step}
            onClose={() => setDrawer(null)}
          />
        )}
        {clearing && (
          <Confirm
            title={ct('screen.confirmTitle')}
            icon="RotateCcw"
            confirmLabel={ct('screen.confirmLabel')}
            message={ct('screen.confirmMessage')}
            onConfirm={clearAll}
            onCancel={() => setClearing(false)}
          />
        )}
        {overviewRow && (
          <Overview
            row={overviewRow}
            tab={mode}
            date={mode === 'history' ? date : undefined}
            operators={[
              ...new Set(
                fleet.rows.map((r) => r.vehicle.operator?.name.trim() ?? '').filter(Boolean),
              ),
            ].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))}
            rows={fleet.rows}
            onClose={() => setOverview(null)}
          />
        )}
        <CentralPopups
          open={popup}
          rows={fleet.rows}
          telemetryOf={fleet.telemetry}
          onOpen={setPopup}
          onClose={closePopup}
          step={popupStep}
        />
        {toast.node}
      </div>
    </SmartTrackPage>
  );
}

function LayoutPicker({ value, onChange }: { value: Layout; onChange: (l: Layout) => void }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const down = (e: MouseEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    const key = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', down);
    window.addEventListener('keydown', key);
    return () => {
      document.removeEventListener('mousedown', down);
      window.removeEventListener('keydown', key);
    };
  }, [open]);
  const cur = LAYOUTS.find((l) => l.id === value)!;
  return (
    <div ref={box} className="mt-layout">
      <button
        type="button"
        className={`mt-tool-btn ${open || value !== '1' ? 'is-on' : ''}`}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={ct('screen.layout.title', { label: ct(`screen.layout.${cur.label}`) })}
        title={ct('screen.layout.title', { label: ct(`screen.layout.${cur.label}`) })}
        onClick={() => setOpen((o) => !o)}
      >
        <Icon name="LayoutGrid" size={15} />
      </button>
      {open && (
        <div className="mt-layout__menu" role="menu">
          {LAYOUTS.map((l) => {
            const on = l.id === value;
            return (
              <button
                key={l.id}
                type="button"
                role="menuitemradio"
                aria-checked={on}
                className={`mt-layout__item ${on ? 'is-on' : ''}`}
                onClick={() => {
                  onChange(l.id);
                  setOpen(false);
                }}
              >
                <span
                  className="mt-layout__mini"
                  style={{
                    gridTemplateColumns: `repeat(${l.cols}, 1fr)`,
                    gridTemplateRows: `repeat(${l.rows}, 1fr)`,
                  }}
                  aria-hidden="true"
                >
                  {Array.from({ length: l.cols * l.rows }, (_, i) => (
                    <i key={i} />
                  ))}
                </span>
                <span className="mt-layout__text">
                  <strong>{ct(`screen.layout.${l.label}`)}</strong>
                  <small>{ct(`screen.layout.${l.sub}`)}</small>
                </span>
                {on && <Icon name="Check" size={14} />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
