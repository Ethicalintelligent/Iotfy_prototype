// IT-0036. The grid tiles (live and history), the empty "Add vehicle" slots, the replay bar and the
// vehicle track card, ported from the original page (BH, uc, GH, XH, fC, FH, AC).
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode, type Ref } from 'react';
import { Icon } from '../smart-track/kit';
import { fmtDate, fmtLocalDate, zoned } from '../shared/time';
import {
  analyse,
  clock12,
  clock12s,
  hm,
  isoDay,
  playedPath,
  positionAt,
  replayStatusAt,
  REPLAY_WORD,
  dayWindow,
  type Day,
  type LatLng,
  type Summary,
} from './analysis';
import { MapHistoryFilter, type MapFilter } from './historyPanels';
import { statusMarks } from './marks';
import {
  historyPoints,
  sensorsOf,
  type Profile,
  type Status,
  type Telemetry,
  type TrackPoint,
} from './demo';
import type { Row } from './fleet';
import { FleetMap } from './map';
import { Empty, Img, Pill, Share, SpeedGauge, cssVars } from './parts';
import { TileDetails } from './tileDetails';
import { dayRecord, fuelBadge, fuelTitle, levelAt, trayFuel } from './fuel';
import { litres2, litresShown } from '../shared/fuel';
import { stepEvents } from '../shared/playback';
import { ampm, ct, kmhText, kmText, statusText } from './locales';
import { tempBadge, tempLine } from '../map/temp';
import type { TempRec } from '../shared/temp';

/** A picked vehicle with its colour on the grid. */
export interface Item {
  row: Row;
  tone: string;
  code?: string;
  image?: string;
  /** 9 Dec 2026 (Split): one day of the vehicle per map: the map's own key (`${id}|${day}`), its
   *  day (yyyy-mm-dd) and that day's colour (the date chip's dot) */
  key?: string;
  day?: string;
  dot?: string;
}
/** The map's key: the vehicle id, or `${id}|${day}` for a Split map (one day of the vehicle). */
export const keyOf = (i: Item) => i.key ?? i.row.id;
export interface TileActions {
  onExpand?: (id: string) => void;
  onRemove: (id: string) => void;
  /** IT-0069: History tiles open this vehicle's Distance & Duration or Alerts drawer. */
  onDrawer?: (id: string, kind: DrawerKind) => void;
  /** The drawer that is open, and for which vehicle (its tile button shows the active look). */
  drawer?: { id: string | null; kind: DrawerKind | null };
  /** IT-0077: a click on a tile's vehicle pin (opens Grid View's vehicle popup). */
  /** 10 Dec 2026: figs = the mini map header figures, shown in the popup header */
  onPin?: (id: string, figs?: { distance: string; running: string }) => void;
  /** P-0087: the link Share gives for this map (opens the same vehicle, tab, dates and filters) */
  shareLink?: (key: string) => string;
}
/** IT-0077: a History tile's own History Filter (round 6/8). */
export interface TileFilter {
  value: MapFilter;
  defaults: MapFilter;
  /** the map has its own filter (a green dot on its button) */
  isSet: boolean;
  today: string;
  onApply: (f: MapFilter) => void;
}
export type DrawerKind = 'distance' | 'alerts';

/** IT-0077 (Heeba's mini maps) in company time (bug sheet 4 Dec 2026, #26, IT-0075; `../shared/time.ts`): the last
 *  update's date under the plate ("4 Dec 2026", `fmtDate`) and its time with seconds on the map chip ("09:05:12 AM"). */
const updDay = (ms: number) => fmtDate(ms);
const updClock = (ms: number) =>
  Number.isFinite(ms)
    ? ampm(zoned('en-US', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: true }).format(ms))
    : '—';
/** Bug sheet #6 (11 Dec 2026): an update from another day than today (company time) shows its date on
 *  the chip too ("1 Dec 2026, 03:05:13 PM"), so it does not look like today's. */
const updChip = (ms: number) =>
  Number.isFinite(ms) && fmtDate(ms) !== fmtDate(Date.now())
    ? `${fmtDate(ms)}, ${updClock(ms)}`
    : updClock(ms);

export const TONES = ['blue', 'red', 'green', 'purple', 'orange', 'teal'];
/** At most this many vehicles are picked (one per grid tile). */
export const MAX_PICKED = TONES.length;

/** Map status ids to the tile marker's status words. */
export const MARKER_STATUS: Record<string, string> = {
  moving: 'running',
  stopped: 'stopped',
  idle: 'idle',
  overspeed: 'overspeed',
  towed: 'towed',
  offline: 'notrans',
  never: 'ytt',
};

export const liveChip = (stale: boolean, live: boolean) =>
  `td-trk__chip mt-live ${stale ? 'is-stale' : live ? 'is-live' : ''}`;

const SLOT_TONES: [string, string][] = [
  ['blue', 'var(--teal)'],
  ['green', 'color-mix(in srgb, var(--green) 55%, #fff)'],
  ['purple', 'var(--blue)'],
  ['teal', 'var(--blue)'],
  ['orange', 'var(--amber)'],
  ['teal', 'var(--green)'],
];

export function Slot({
  place,
  onPick,
  label = ct('tile.addVehicle'),
  hint = ct('tile.addHint'),
}: {
  place: number;
  onPick: () => void;
  label?: string;
  hint?: string;
}) {
  const [tone, tone2] = SLOT_TONES[place % SLOT_TONES.length]!;
  return (
    <button
      type="button"
      className={`mt-slot tone-${tone}`}
      style={cssVars({ '--tone-2': tone2 })}
      onClick={onPick}
    >
      <span className="mt-slot__art" aria-hidden="true">
        <Icon name="Truck" size={30} />
        <span className="mt-slot__plus">
          <Icon name="Plus" size={14} />
        </span>
      </span>
      <strong>{label}</strong>
      <small>{hint}</small>
    </button>
  );
}

export function Speed({ kmh, over, tone }: { kmh: number; over: boolean; tone?: string }) {
  return (
    <span className={`mt-speed ${tone ? `tone-${tone} has-tone` : ''} ${over ? 'is-over' : ''}`}>
      <b>{kmh}</b>
      <small>{ct('unit.kmhUnit')}</small>
    </span>
  );
}

/**
 * IT-0077 (Heeba's approved prototype iterations/IT-0077/prototype/in-shell.html): the mini map's
 * figures box at the header's right: distance, running time, speed (fixed width, so the box never
 * changes size as the values change; speed red over the limit).
 */
function Figures({
  distance,
  running,
  speed,
  warn,
}: {
  distance: string;
  running: string;
  speed: string;
  warn: boolean;
}) {
  return (
    <span className="mt-figs" aria-label={ct('tile.figures')}>
      <span title={ct('tile.distance')}>
        <Icon name="Route" size={12} />
        {distance}
      </span>
      <span title={ct('tile.running')}>
        <Icon name="Clock" size={12} />
        {running}
      </span>
      <span title={ct('tile.speed')} className={warn ? 'is-warn' : ''}>
        <Icon name="Gauge" size={12} />
        {speed}
      </span>
    </span>
  );
}

/** A button in the map controls' look, floating on the mini map (IT-0077). */
export function MapTool({
  title,
  icon,
  on,
  className = '',
  onClick,
  btnRef,
  label,
}: {
  title: string;
  icon: string;
  on?: boolean;
  className?: string;
  onClick: () => void;
  btnRef?: Ref<HTMLButtonElement>;
  label?: string;
}) {
  return (
    <button
      ref={btnRef}
      type="button"
      className={`mt-mtool ${on ? 'is-on' : ''} ${className}`}
      aria-pressed={on}
      aria-label={label ?? title}
      title={title}
      onClick={onClick}
    >
      <Icon name={icon} size={12} />
    </button>
  );
}

function Tile({
  item,
  kind,
  date,
  actions,
  figures,
  bar,
  children,
  selected,
  onSelect,
}: {
  item: Item;
  kind: 'live' | 'hist';
  /** the date under the plate */
  date?: string;
  actions: TileActions;
  figures?: ReactNode;
  /** History: the playback row under the map */
  bar?: ReactNode;
  children: ReactNode;
  /** Split maps: the selected map (green ring) and a click on the map selects it */
  selected?: boolean;
  onSelect?: () => void;
}) {
  const { row, code, image } = item;
  const split = !!item.day;
  return (
    <article
      className={`mt-tile is-${kind} ${split ? 'is-split' : ''} ${selected ? 'is-selected' : ''}`}
      style={cssVars({ '--st': `var(--${row.status.tone})` })}
      onClickCapture={onSelect}
      aria-current={selected || undefined}
    >
      <header className="mt-tile__head">
        <Img
          src={image}
          alt=""
          width={40}
          height={27}
          className="td-entity-media"
          fallback={
            <span className="td-badge">
              <Icon name="Truck" size={16} />
            </span>
          }
        />
        {/* Plate as the vehicle's chip (bug sheet 4 Dec 2026, #23), the date under it (IT-0077); P-0079: "plate · Tag ID" on hover. */}
        <span className="td-gv-card__who" title={row.vehicle.tag ? `${code || row.name} · ${row.vehicle.tag}` : code || row.name}>
          <strong>{code || row.name}</strong>
          {date && !split && <small>{date}</small>}
        </span>
        {/* 9 Dec 2026 (Split, Heeba's approved preview): the map's day as a chip with its colour dot */}
        {split && date && (
          <span className="mt-dchip" title={ct('tile.dateChip', { date })}>
            <i style={{ background: item.dot }} aria-hidden="true" />
            {date}
          </span>
        )}
        {figures}
        <button
          type="button"
          className="mt-tile__x"
          onClick={() => actions.onRemove(row.id)}
          aria-label={split ? ct('tile.removeEvery', { name: row.name }) : ct('screen.removeName', { name: row.name })}
          title={split ? ct('tile.removeVehicleEvery') : ct('tile.remove')}
        >
          <Icon name="X" size={11} />
        </button>
      </header>
      <div className="mt-tile__map">{children}</div>
      {bar && <div className="mt-tile__bar">{bar}</div>}
    </article>
  );
}

const startOfToday = () => dayWindow(isoDay(new Date())).from;

/** Today's track so far plus the live reports received since the page opened (original: GH / TU). */
export function useTodayTrack(row: Row, profile: Profile) {
  const [to] = useState(() => new Date());
  const base = useMemo(
    () => historyPoints(row.id, startOfToday().getTime(), to.getTime()),
    [row.id, to],
  );
  const extra = useRef<TrackPoint[]>([]);
  const [n, setN] = useState(0);
  const p = row.position;
  useEffect(() => {
    if (!p) return;
    const last = extra.current[extra.current.length - 1];
    if (Date.parse(p.ts) <= to.getTime() || (last && last.ts >= p.ts)) return;
    extra.current = [
      ...extra.current,
      {
        ts: p.ts,
        lat: p.lat,
        lng: p.lng,
        speed: p.speed ?? 0,
        heading: p.heading,
        ignition: p.ignition ?? false,
        flags: 0,
      },
    ];
    setN((x) => x + 1);
  }, [p, to]);
  return useMemo(() => {
    const now = Date.now();
    return analyse([...base, ...extra.current], { now, rangeEnd: now, profile });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [base, n, profile]);
}

export function LiveTile({
  item,
  profile,
  actions,
}: {
  item: Item;
  profile: Profile;
  actions: TileActions;
  /** IT-0082: no longer used (the map controls are always the small size) */
  small?: boolean;
}) {
  const { row } = item;
  const day = useTodayTrack(row, profile);
  const p = row.position;
  const expand = actions.onExpand && (
    <MapTool
      title={ct('tile.openLarge')}
      label={ct('tile.openNameLarge', { name: row.name })}
      icon="Maximize2"
      className="is-expand"
      onClick={() => actions.onExpand?.(row.id)}
    />
  );
  if (!p)
    return (
      <Tile item={item} kind="live" actions={actions}>
        <Empty
          icon="Hourglass"
          title={ct('tile.noLive')}
          text={ct('tile.noLiveText', { name: row.name })}
        />
        {expand}
      </Tile>
    );
  const st = row.status;
  const kmh = Math.round(p.speed ?? 0);
  const at: LatLng = [p.lat, p.lng];
  const ts = Date.parse(p.ts);
  const liveFigs = { distance: kmText(day.summary.distanceKm), running: hm(day.summary.runningMin) };
  return (
    <Tile
      item={item}
      kind="live"
      // IT-0077: the last update's date only ("04 Dec 2026"); its time (with seconds) is the chip on the map
      date={updDay(ts)}
      actions={actions}
      figures={
        // IT-0056: Running Hr instead of Trips (trips are not used in live tracking).
        <Figures
          distance={kmText(day.summary.distanceKm)}
          running={hm(day.summary.runningMin)}
          speed={kmhText(kmh)}
          warn={kmh > profile.overspeedKmh}
        />
      }
    >
      <FleetMap
        // IT-0077: each live mini map opens zoomed out to today's whole route and the vehicle
        fitKey={`live:${row.id}`}
        follow={at}
        // IT-0082: the map controls in the small (24px) size in every layout, as the tools on the right
        small
        // 9 Dec 2026 (Heeba): this map's layer button changes only this map
        ownLayer
        // IT-0082 (7 Dec 2026, Heeba): the expand button in the map controls (as on the single map)
        // opens the vehicle's popup (Live Tracking); it replaces the "Open large" corner button
        onExpand={actions.onPin ? () => actions.onPin?.(row.id, liveFigs) : undefined}
        expandTitle={ct('common.openFullViewOf', { name: item.code ?? row.name })}
        lines={[
          { id: 'trail', tone: 'slate', variant: 'done', points: day.points.map((x) => x.at) },
        ]}
        pins={[
          {
            id: 'vehicle',
            at,
            plate: item.code ?? row.name,
            status: MARKER_STATUS[st.id],
            speed: kmh,
            img: item.image,
            title: row.name,
            sub: [`${statusText(st.id, st.label)} · ${kmhText(kmh)}`, fuelTitle(row.fuel)].filter(Boolean).join(' · '),
            // fuel bug sheet row 26 (25 Dec 2026): the tank level badge, as Map View and Live Track
            fuel: fuelBadge(row.fuel),
            onClick: actions.onPin ? () => actions.onPin?.(row.id, liveFigs) : undefined,
          },
        ]}
        overlay={
          <>
            <span className="mt-upd" title={ct('tile.lastUpdate')} aria-label={ct('tile.lastUpdate')}>
              <Icon name="Clock" size={12} />
              {updChip(ts)}
              {/* Temperature Monitoring (22 Dec 2026): the reading now, coloured by its state, after the update time
                  (in the header it squeezed the plate) */}
              <TempPill t={row.temp} />
            </span>
            {/* IT-0082 (the reference): Share in the map's right-hand tool stack, under the
                last-update chip; the vehicle details strip at the bottom */}
            <span className="mt-mtools is-live">
              <span className="mt-tile__tshare">
                <Share subject={item.code ?? row.name} mode="live" float link={actions.shareLink?.(row.id)} />
              </span>
            </span>
            <TileDetails
              operator={row.vehicle.operator ?? null}
              odometerKm={row.vehicle.odometerKm ?? null}
              // fuel bug sheet row 26: the "Fuel:" line with the last reading (vehicles with a sensor)
              fuel={row.fuel?.hasSensor ? trayFuel(row.fuel) : undefined}
            />
          </>
        }
      />
    </Tile>
  );
}
/* ------------------------------------------------------------------ replay */

// IT-0056 (bug sheet 16-11-2026, MultiTrack #59): 1x, 2x, 4x and 8x, as in the Live Monitor's
// history player and the design reference (was 1x, 4x, 16x).
export const RATES = [1, 2, 4, 8];
// 7 Dec 2026 (dev/irfan, the developer's choice): the replay goes event by event, as every History playback
// (shared/playback.ts): 1× shows the recorded events one after another at a steady pace, 2× / 4× / 8× exactly
// 2 / 4 / 8 times that (was 2 minutes of the day per second at 1×).

export interface Span {
  start: number;
  end: number;
  /** the replay's recorded event times (ms, sorted) */
  times?: readonly number[];
}
export interface Play {
  t: number;
  playing: boolean;
  rate: number;
  start: number;
  end: number;
  toggle: () => void;
  stop: () => void;
  seek: (t: number) => void;
  setRate: (r: number) => void;
}
interface PlayState {
  t: number;
  playing: boolean;
  rate: number;
  span: Span;
}
const same = (a: Span, b: Span) => a.start === b.start && a.end === b.end;
const fresh = (span: Span, rate: number): PlayState => ({
  t: span.start,
  playing: false,
  rate,
  span,
});

/** Replay state per vehicle (original: FH). IT-0077: the mini maps start at 1× (`initialRate`). */
export function usePlayback(spans: Map<string, Span>, initialRate = RATES[0]!) {
  const rateRef = useRef(initialRate);
  rateRef.current = initialRate;
  const [state, setState] = useState(() => new Map<string, PlayState>());
  const spansRef = useRef(spans);
  spansRef.current = spans;
  const key = [...spans].map(([id, s]) => `${id}:${s.start}:${s.end}`).join('|');
  useEffect(() => {
    setState((prev) => {
      const next = new Map<string, PlayState>();
      spansRef.current.forEach((s, id) => {
        const p = prev.get(id);
        if (p && same(p.span, s)) next.set(id, p);
      });
      return next.size === prev.size ? prev : next;
    });
  }, [key]);
  const anyPlaying = [...state.values()].some((p) => p.playing);
  useEffect(() => {
    if (!anyPlaying) return;
    let last = performance.now();
    let raf = 0;
    const step = (now: number) => {
      const dt = (now - last) / 1e3;
      last = now;
      setState((prev) => {
        let changed = false;
        const next = new Map(prev);
        prev.forEach((p, id) => {
          if (!p.playing) return;
          const t = Math.min(p.span.end, stepEvents(spansRef.current.get(id)?.times ?? p.span.times ?? [], p.t, dt, p.rate));
          next.set(id, { ...p, t, playing: t < p.span.end });
          changed = true;
        });
        return changed ? next : prev;
      });
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [anyPlaying]);
  const update = useCallback((id: string, f: (p: PlayState) => PlayState) => {
    setState((prev) => {
      const span = spansRef.current.get(id);
      if (!span) return prev;
      const p = prev.get(id);
      const next = new Map(prev);
      next.set(id, f(p && same(p.span, span) ? p : fresh(span, rateRef.current)));
      return next;
    });
  }, []);
  return useCallback(
    (id: string): Play | null => {
      const span = spans.get(id);
      if (!span) return null;
      const p0 = state.get(id);
      const p = p0 && same(p0.span, span) ? p0 : fresh(span, initialRate);
      return {
        t: p.t,
        playing: p.playing,
        rate: p.rate,
        start: span.start,
        end: span.end,
        toggle: () =>
          update(id, (x) => ({
            ...x,
            t: !x.playing && x.t >= x.span.end ? x.span.start : x.t,
            playing: !x.playing,
          })),
        stop: () => update(id, (x) => ({ ...x, t: x.span.start, playing: false })),
        seek: (t) =>
          update(id, (x) => ({ ...x, t: Math.min(x.span.end, Math.max(x.span.start, t)) })),
        setRate: (r) => update(id, (x) => ({ ...x, rate: r })),
      };
    },
    [spans, state, update, initialRate],
  );
}

export function PlaybackBar({
  play,
  name,
  lead,
  compact = false,
}: {
  play: Play;
  name: string;
  lead?: ReactNode;
  /** IT-0077 (mini maps): times with seconds and ONE speed button that cycles 1× → 2× → 4× → 8× → 1× */
  compact?: boolean;
}) {
  const len = play.end - play.start;
  const pct = len > 0 ? ((play.t - play.start) / len) * 100 : 0;
  const atStart = play.t <= play.start;
  const clock = compact ? clock12s : clock12;
  const next = RATES[(RATES.indexOf(play.rate) + 1) % RATES.length] ?? RATES[0]!;
  return (
    <div
      className={`mt-pb ${play.playing ? 'is-playing' : ''}`}
      role="group"
      aria-label={ct('playback.group', { name })}
    >
      {lead}
      <button
        type="button"
        className="mt-pb__btn is-main"
        onClick={play.toggle}
        aria-label={play.playing ? ct('playback.pauseName', { name }) : ct('playback.playName', { name })}
        title={play.playing ? ct('playback.pause') : ct('playback.play')}
      >
        <Icon name={play.playing ? 'Pause' : 'Play'} size={compact ? 15 : 13} />
      </button>
      <button
        type="button"
        className="mt-pb__btn"
        onClick={play.stop}
        disabled={atStart && !play.playing}
        aria-label={ct('playback.stopName', { name })}
        title={ct('playback.stop')}
      >
        <Icon name="Square" size={11} />
      </button>
      <span className="mt-pb__time">{clock(play.t)}</span>
      <input
        className="td-play__bar mt-pb__bar"
        type="range"
        min={play.start}
        max={play.end}
        step={compact ? 1e3 : 15e3}
        value={play.t}
        aria-label={ct('playback.time', { name })}
        onChange={(e) => play.seek(Number(e.target.value))}
        style={cssVars({ '--pct': `${pct}%` })}
      />
      <span className="mt-pb__time is-end">{clock(play.end)}</span>
      <span className="mt-pb__rates" role="group" aria-label={ct('playback.speedGroup', { name })}>
        {compact ? (
          <button
            type="button"
            className="is-on"
            onClick={() => play.setRate(next)}
            aria-label={ct('playback.speedAria', { rate: play.rate, next })}
            title={ct('playback.speedTitle', { rate: play.rate, next })}
          >
            {play.rate}×
          </button>
        ) : (
          RATES.map((r) => (
            <button
              key={r}
              type="button"
              className={r === play.rate ? 'is-on' : ''}
              aria-pressed={r === play.rate}
              onClick={() => play.setRate(r)}
            >
              {r}×
            </button>
          ))
        )}
      </span>
    </div>
  );
}

/** IT-0077: the History tile's own filter button (top of the map's right stack) and its panel. */
function FilterTool({ item, filter }: { item: Item; filter: TileFilter }) {
  const [open, setOpen] = useState(false);
  const btn = useRef<HTMLButtonElement>(null);
  const plate = item.code || item.row.name;
  return (
    <>
      <MapTool
        btnRef={btn}
        title={ct('tile.historyFilter')}
        label={ct('tile.historyFilterOf', { plate })}
        icon="Funnel"
        on={open}
        className={`is-filter ${filter.isSet ? 'is-set' : ''}`}
        onClick={() => setOpen((o) => !o)}
      />
      {open && (
        <MapHistoryFilter
          anchor={btn}
          plate={plate}
          value={filter.value}
          defaults={filter.defaults}
          today={filter.today}
          onApply={(f) => {
            filter.onApply(f);
            setOpen(false);
          }}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  );
}

export function HistoryTile({
  item,
  profile,
  date,
  day,
  play,
  actions,
  statuses,
  stopLimit,
  filter,
  range,
  days,
  dayOn,
  onDay,
  selected,
  onSelect,
}: {
  item: Item;
  profile: Profile;
  /** the date text under the plate (that map's own date) */
  date: string;
  day: Day | null;
  /** IT-0082: the details strip: the replay window, the range's days, the one replayed, a pill pick */
  range?: { from: number; to: number };
  days?: string[];
  dayOn?: string;
  onDay?: (d: string) => void;
  play: Play | null;
  actions: TileActions;
  /** IT-0082: no longer used (the map controls are always the small size) */
  small?: boolean;
  statuses: string[];
  stopLimit: number;
  filter?: TileFilter;
  /** 9 Dec 2026 (Split maps): the selected map, and a click on the map selects it */
  selected?: boolean;
  onSelect?: () => void;
}) {
  const { row } = item;
  const name = item.code || row.name;
  // 9 Dec 2026 (Split): the map's own key (a vehicle can have one map per day)
  const key = keyOf(item);
  const sel = { selected, onSelect };
  const expand = actions.onExpand && (
    <button
      type="button"
      className="mt-tile__expand"
      onClick={() => actions.onExpand?.(row.id)}
      aria-label={ct('tile.openNameLarge', { name: row.name })}
      title={ct('tile.openLarge')}
    >
      <Icon name="Maximize2" size={14} />
    </button>
  );
  const filterTool = filter && <FilterTool item={item} filter={filter} />;
  if (!day || !day.trips.length)
    return (
      <Tile item={item} kind="hist" date={date} actions={actions} {...sel}>
        <Empty
          icon="Route"
          title={ct('common.noTripsOnDay')}
          text={ct('tile.noTripsText', { name: row.name, date })}
        />
        <span className="mt-mtools">{filterTool}</span>
        {expand && <span className="mt-tile__expand-corner">{expand}</span>}
      </Tile>
    );
  const s = day.summary;
  const histFigs = { distance: kmText(s.distanceKm), running: hm(s.runningMin) };
  const t = play?.t ?? day.trips[0]!.start;
  const at = positionAt(day, t);
  const status = replayStatusAt(day, at, t, profile.overspeedKmh);
  // fuel bug sheet row 26 (25 Dec 2026): the tank level at the replay moment, as the "1 Map" replay
  // (the shared fuel data has today and yesterday only, so older days show no fuel)
  const fuelRec = dayRecord(row.fuel, row.fuelYesterday, dayOn ?? isoDay(new Date(day.trips[0]!.start)));
  const fuelLevel = levelAt(fuelRec, day, t);
  const marks = statusMarks(day, {
    key,
    name,
    statuses,
    stopLimit,
    tone: 'green',
    overspeedKmh: profile.overspeedKmh,
  });
  const lines = [
    ...marks.lines,
    ...day.trips.map((tr) => ({
      id: tr.id,
      tone: 'slate',
      variant: 'route' as const,
      points: tr.points.map((x) => x.at),
    })),
    {
      id: 'played',
      tone: 'slate',
      variant: 'done' as const,
      points: playedPath(day.trips, t, at.at),
    },
  ];
  const drawerBtn = (kind: DrawerKind, icon: string, label: string) => {
    const on = actions.drawer?.id === key && actions.drawer?.kind === kind;
    return (
      <MapTool
        title={ct('tile.toolOf', { label, name })}
        label={ct('tile.toolOf', { label, name: row.name })}
        icon={icon}
        on={on}
        className="mt-tile__dbtn"
        onClick={() => actions.onDrawer?.(key, kind)}
      />
    );
  };
  return (
    <Tile
      item={item}
      kind="hist"
      {...sel}
      date={date}
      actions={actions}
      figures={
        <Figures
          distance={kmText(s.distanceKm)}
          running={hm(s.runningMin)}
          speed={kmhText(at.moving ? at.speed : 0)}
          warn={at.speed > profile.overspeedKmh}
        />
      }
      bar={play && <PlaybackBar play={play} name={name} compact />}
    >
      <FleetMap
        fitKey={`hist:${key}:${date}`}
        lines={lines}
        // IT-0082: the map controls in the small (24px) size in every layout, as the tools on the right
        small
        // 9 Dec 2026 (Heeba): this map's layer button changes only this map
        ownLayer
        // IT-0082 (7 Dec 2026, Heeba): the expand button in the map controls (as on the single map)
        // opens the vehicle's popup (Track History); it replaces the playback row's "Open large"
        onExpand={actions.onPin ? () => actions.onPin?.(key, histFigs) : undefined}
        expandTitle={ct('common.openFullViewOf', { name })}
        pins={[
          ...marks.pins,
          {
            id: 'vehicle',
            at: at.at,
            plate: item.code ?? row.name,
            status,
            speed: at.speed,
            img: item.image,
            title: row.name,
            sub: [
              `${statusText(status, REPLAY_WORD[status])} · ${kmhText(at.speed)}`,
              fuelRec && fuelLevel != null
                ? ct('fleet.fuelAt', { l: litres2((fuelRec.capacity * fuelLevel) / 100), pct: fuelLevel })
                : '',
            ]
              .filter(Boolean)
              .join(' · '),
            fuel: fuelRec ? fuelBadge(fuelRec, fuelLevel) : undefined,
            onClick: actions.onPin ? () => actions.onPin?.(key, histFigs) : undefined,
          },
        ]}
        overlay={
          <>
            <span className="mt-mtools">
              {filterTool}
              {actions.onDrawer && (
                <>
                  {drawerBtn('distance', 'Timer', ct('common.distanceDuration'))}
                  {drawerBtn('alerts', 'Bell', ct('common.alerts'))}
                </>
              )}
              {/* IT-0082 (the reference): Share in the tool stack, after Alerts (always shown) */}
              <span className="mt-tile__tshare">
                <Share subject={name} mode="history" float link={actions.shareLink?.(key)} />
              </span>
            </span>
            <TileDetails
              operator={row.vehicle.operator ?? null}
              odometerKm={row.vehicle.odometerKm ?? null}
              range={range}
              days={days}
              day={dayOn}
              onDay={onDay}
              fuel={
                fuelRec && fuelLevel != null
                  ? {
                      text: litresShown(`${litres2((fuelRec.capacity * fuelLevel) / 100)} L · ${fuelLevel}%`),
                      color: trayFuel(fuelRec).color,
                    }
                  : undefined
              }
            />
          </>
        }
      />
    </Tile>
  );
}

/* ------------------------------------------------------------------ track card (original: AC) */

const CARD_SENSORS = ['gps', 'gsm', 'internalBattery', 'externalBattery', 'engine'];
function stamp(ms: number | null) {
  if (ms == null) return { day: '—', time: '' };
  return {
    day: fmtLocalDate(new Date(ms)),
    time: new Intl.DateTimeFormat('en-GB', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: true,
    })
      .format(ms)
      .toUpperCase(),
  };
}

export function TrackCard(p: {
  mode: 'live' | 'history';
  name: string;
  code?: string;
  image?: string;
  status: Pick<Status, 'label' | 'tone'>;
  speed: number;
  at: number | null;
  odometerKm: number | null;
  telemetry?: Telemetry;
  ignition: boolean | null;
  summary: Summary | null;
  operator?: { name: string; tagId: string } | null;
  onMinimize: () => void;
  actions?: ReactNode;
}) {
  const t = stamp(p.at);
  const sensors = p.telemetry
    ? sensorsOf(p.telemetry, p.ignition).filter((s) => CARD_SENSORS.includes(s.key))
    : [];
  const times = [
    { key: 'running', label: 'Running', tone: 'green', min: p.summary?.runningMin },
    { key: 'stopped', label: 'Stopped', tone: 'red', min: p.summary?.stopMin },
    { key: 'idle', label: 'Idle', tone: 'blue', min: p.summary?.idleMin },
  ];
  return (
    <section className={`mt-tcard tone-${p.status.tone}`} aria-label={`${p.name} details`}>
      <div className="mt-tcard__id">
        <Img
          src={p.image}
          alt=""
          width={64}
          height={44}
          className="mt-tcard__img"
          fallback={
            <span className="mt-tcard__img mt-tcard__img--ph">
              <Icon name="Truck" size={22} />
            </span>
          }
        />
        <div className="mt-tcard__field">
          <small>{p.mode === 'live' ? 'Last update' : 'Replay time'}</small>
          <strong>
            {t.day} <span>{t.time}</span>
          </strong>
        </div>
        <div className="mt-tcard__field">
          <small>Plate number</small>
          <strong>
            <bdi>{p.code || p.name}</bdi>
          </strong>
        </div>
        <div className="mt-tcard__field">
          <small>Operator</small>
          {/* The original always shows "—" here (no operator wired); the Neon operator is shown when assigned. */}
          <strong className={p.operator ? '' : 'is-muted'}>{p.operator?.name || '—'}</strong>
          <small>
            <b>ID:</b> {p.operator?.tagId || '—'}
          </small>
        </div>
      </div>
      <div className="mt-tcard__gauge" title={`${p.status.label} · ${p.speed} km/h`}>
        <SpeedGauge speed={p.speed} status={p.status.label} width={108} />
        <Pill tone={p.status.tone} solid>
          {p.status.label}
        </Pill>
      </div>
      <div className="mt-tcard__right">
        <div className="mt-tcard__top">
          <div className="mt-tcard__field">
            <small>Odometer</small>
            <strong>
              {p.odometerKm != null
                ? `${Math.round(p.odometerKm).toLocaleString('en-US')} km`
                : '—'}
            </strong>
          </div>
          <span className="mt-tcard__sep" aria-hidden="true" />
          <div className="mt-tcard__field">
            <small>Vehicle sensors</small>
            {sensors.length ? (
              <span className="mt-tcard__sensors">
                {sensors.map((s) => (
                  <span
                    key={s.key}
                    className={`mt-tcard__sensor tone-${s.tone} is-${s.state}`}
                    role="img"
                    aria-label={`${s.label}: ${s.value}`}
                    title={`${s.label}: ${s.value}`}
                  >
                    <Icon name={s.icon} size={13} />
                  </span>
                ))}
              </span>
            ) : (
              <strong className="is-muted">{p.mode === 'live' ? 'No reading' : '—'}</strong>
            )}
          </div>
        </div>
        <div className="mt-tcard__times">
          {times.map((x) => (
            <div
              key={x.key}
              className={`mt-tcard__time tone-${x.tone}`}
              title={`${x.label}: ${x.min != null ? hm(x.min) : '—'}`}
            >
              <b>{x.min != null ? hm(x.min) : '—'}</b>
              <small>{x.label}</small>
            </div>
          ))}
        </div>
      </div>
      <div className="mt-tcard__acts">
        {p.actions}
        <button
          type="button"
          className="mt-icon-btn mt-icon-btn--sm"
          onClick={p.onMinimize}
          aria-label="Minimize details"
          title="Minimize"
        >
          <Icon name="Minus" size={12} />
        </button>
      </div>
    </section>
  );
}

/** The Live mini map's temperature reading (none without a sensor or a reading; 22 Dec 2026). */
function TempPill({ t }: { t: TempRec | undefined }) {
  const b = tempBadge(t);
  if (!b) return null;
  return (
    <span
      title={tempLine(t)?.title}
      style={{ display: 'inline-flex', alignItems: 'center', gap: 3, height: 16, padding: '0 5px', marginInlineStart: 2, borderRadius: 4, background: b.bg, color: b.fg, fontSize: 10.5, fontWeight: 700, whiteSpace: 'nowrap', flexShrink: 0 }}
    >
      <svg viewBox="0 0 24 24" width="10" height="10" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ display: 'block' }}>
        <path d="M14 4v10.54a4 4 0 1 1-4 0V4a2 2 0 0 1 4 0Z" />
      </svg>
      <bdi>{b.text}</bdi>
    </span>
  );
}
