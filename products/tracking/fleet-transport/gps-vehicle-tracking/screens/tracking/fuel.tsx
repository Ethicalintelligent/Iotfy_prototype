// Tracking fuel (8 Dec 2026, dev/irfan, the developer's request "implement tracking all modules … fuel
// related data"; reference: the developer's `Documents/fuel/EIT Fuel monitoring — Full Prototype.html`
// › Tracking (Live Track, Track History), only its fuel parts): the vehicle list's fuel tag and
// "Low fuel" chip (Vehicle List), the info card's Fuel figure and fuel sensor icon (Vehicle Telemetry
// Card), the marker's fuel badge (Live Vehicle Marker), the route's fuel pins (Track History Route
// Layer) and the Fuel Monitoring panel over the playback map (Playback Fuel Panel). Every number comes
// from the shared fuel data (screens/shared/fuel.ts: the design's demo cases run on the company's
// Neon vehicles, the same figures as Grid View and the Dashboard), labelled demo on the page.
import { createContext, useContext, type CSSProperties, type ReactNode } from 'react';
import type { Fuel, FuelEvent, FuelRecord, VehicleFuel } from '../shared/fuel';
import { litres2, litresShown, r2 } from '../shared/fuel';
import { fuelAlertText, fuelEventParts } from '../shared/fuelAlertText';
import { T, Tor } from './locales';
import { useFuelMonitoring } from '../shared/fuelAccess';

/** true when the company has Fuel Monitoring (N005); false = no fuel figure, badge, pins, panel or tag. */
export const useTrackFuelOn = () => useFuelMonitoring();

/** A fuel status from the shared data, in the language shown. */
const statusText = (s: string) => Tor('fuel.status.' + s.replace(/\s+/g, ''), s);

/** Each company vehicle's fuel (today and yesterday), set by Screen.tsx. */
export const TrackFuelContext = createContext<Map<string, VehicleFuel>>(new Map());
export const useFleetFuel = () => useContext(TrackFuelContext);
/** A vehicle's fuel today (live and playback views use today's record, as the design). */
export const useVehicleFuel = (id: string | number | null | undefined): Fuel | undefined => {
  const all = useContext(TrackFuelContext);
  return id == null ? undefined : all.get(String(id))?.today;
};

const hasData = (f: Fuel | undefined): f is FuelRecord => !!f && f.hasSensor && !f.noData;

/* ------------------------------------------------------------------ icons */

const PUMP_D = [
  'M3 22h12M4 9h10M14 22V4a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v18',
  'M14 13h2a2 2 0 0 1 2 2v2a2 2 0 0 0 4 0V9.83a2 2 0 0 0-.59-1.42L18 5',
];
/** The design's fuel pump icon. */
export function PumpIcon({ size = 12, width = 2 }: { size?: number; width?: number }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth={width}
      strokeLinecap="round"
      strokeLinejoin="round"
      style={{ display: 'block', flexShrink: 0 }}
      aria-hidden="true"
    >
      {PUMP_D.map((d) => (
        <path key={d} d={d} />
      ))}
    </svg>
  );
}

/* ------------------------------------------------------------------ vehicle list */

/** The list card's fuel (design `cardFuel`). */
export function listFuel(f: Fuel | undefined) {
  if (!f || !f.hasSensor)
    return { color: '#C9CFD6', tip: T('fuel.notFitted'), short: T('fuel.noSensor'), low: false };
  if (f.noData || f.offline)
    return {
      color: '#8A94A6',
      tip: f.offline ? T('fuel.offlineLast', { v: litresShown(f.levelText) }) : T('fuel.notReported'),
      short: f.noData ? T('common.noData') : litresShown(f.levelText),
      low: false,
    };
  const color = f.tone === 'red' ? '#E1181B' : f.tone === 'amber' ? '#E8590C' : '#12955F';
  return {
    color,
    tip: T('fuel.tip', { v: litresShown(f.levelText) }) + (f.status !== 'Normal' ? ' · ' + statusText(f.status) : ''),
    short: litresShown(f.levelText),
    low: f.tone === 'red',
  };
}

const TAG_BG: Record<string, string> = { '#12955F': '#E6F5EF', '#E8590C': '#FFF1E6', '#E1181B': '#FDECEC' };

/** The list card's fuel tag ("186 L · 62%", "No sensor", "No data"). */
export function FuelTag({ f }: { f: Fuel | undefined }) {
  const c = listFuel(f);
  const plain = !f || !f.hasSensor || f.noData || f.offline;
  return (
    <span
      title={c.tip}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 4,
        height: 17,
        boxSizing: 'border-box',
        padding: '0 7px',
        borderRadius: 999,
        background: TAG_BG[c.color] ?? '#F1F3F5',
        color: plain ? '#6B7685' : c.color === '#12955F' ? '#0B7A55' : c.color,
        fontSize: 10,
        fontWeight: 600,
        whiteSpace: 'nowrap',
      }}
    >
      <PumpIcon />
      <bdi>{c.short}</bdi>
    </span>
  );
}

/** The list's "Low fuel" toggle chip with its count. */
export function LowFuelChip({ on, count, onToggle }: { on: boolean; count: number; onToggle: () => void }) {
  return (
    <button
      type="button"
      onClick={onToggle}
      title={T(on ? 'fuel.lowOn' : 'fuel.lowOff')}
      aria-pressed={on}
      style={{
        height: 24,
        border: 'none',
        borderRadius: 6,
        background: on ? 'linear-gradient(135deg,#E1181B 0%,#FF6A6A 100%)' : '#fff',
        boxShadow: on ? 'inset 0 0 0 1.5px #FF8A8A' : 'inset 0 0 0 1px #F5C2C3',
        display: 'inline-flex',
        alignItems: 'center',
        gap: 4,
        padding: '0 7px',
        cursor: 'pointer',
        color: on ? '#fff' : '#C21416',
        fontFamily: 'inherit',
        fontSize: 10.5,
        fontWeight: 700,
        whiteSpace: 'nowrap',
      }}
    >
      <PumpIcon />
      {T('fuel.lowN', { n: count })}
    </button>
  );
}

/* ------------------------------------------------------------------ info card */

/** The level and litres used up to series index `i` (drops at refuel / theft / leak points left out). */
function usedUntil(f: FuelRecord, i: number) {
  const s = f.series;
  let used = 0;
  for (let k = 1; k <= i; k++)
    if (!f.events.some((e) => e.t === k && e.kind !== 'low'))
      used += Math.max(0, ((s[k - 1]! - s[k]!) / 100) * f.capacity);
  return r2(used);
}

export interface FuelTile {
  text: string;
  color: string;
  w: string;
  title: string;
  used: string;
}
/** The info card's Fuel figure (design `fuel`): live = now, playback = at `progress` (0..1). */
export function fuelTile(f: Fuel | undefined, progress: number | null = null, win?: FuelWindow): FuelTile {
  if (!f || !f.hasSensor)
    return { text: T('fuel.noSensor'), color: '#8A94A6', w: '0%', title: T('fuel.noSensorFitted'), used: '' };
  if (f.noData)
    return {
      text: '—',
      color: '#8A94A6',
      w: '0%',
      title: T('fuel.notReportedYet'),
      used: T('fuel.usedTodayNone'),
    };
  const hist = progress != null;
  let pct = f.levelPct;
  let used = f.consumed;
  if (hist && win && f.series.length) {
    // Track History: the reading at the playback's clock time (as its fuel chart)
    const idx = win.start + progress * win.span;
    pct = Math.round(levelAtIndex(f.series, idx));
    used = usedUntil(f, Math.max(0, Math.min(f.series.length - 1, Math.floor(idx))));
  } else if (hist && f.series.length) {
    const i = Math.max(0, Math.min(f.series.length - 1, Math.round(progress * (f.series.length - 1))));
    pct = f.series[i]!;
    used = usedUntil(f, i);
  }
  const L = litres2((f.capacity * pct) / 100);
  const color = f.offline ? '#8A94A6' : pct < f.threshold ? '#E1181B' : pct < 30 ? '#E8590C' : '#0B9467';
  return {
    text: litresShown(`${L} L · ${pct}%`),
    color,
    w: pct + '%',
    used: T(hist ? 'fuel.usedSoFar' : 'fuel.usedToday', { v: litres2(used) }),
    title:
      T('fuel.tileTitle', { l: L, cap: litres2(f.capacity), pct }) +
      (f.offline ? T('fuel.offlineLastReading') : '') +
      '\n' +
      T('fuel.threshold', { v: f.threshold, type: Tor('fuel.type.' + f.fuelType, f.fuelType) }),
  };
}

/** The info card's fuel sensor icon colour and tooltip (design `sensors.fuel`). */
export function fuelSensor(f: Fuel | undefined) {
  if (!f || !f.hasSensor) return { color: '#C9CFD6', title: T('fuel.notFitted') };
  if (f.offline || f.noData)
    return { color: '#8A94A6', title: T(f.offline ? 'fuel.sensorOffline' : 'fuel.sensorNoData', { id: f.sensorId }) };
  return {
    color: f.tone === 'red' ? '#E0161A' : f.tone === 'amber' ? '#F76C09' : '#0E7F5E',
    title: T('fuel.sensorTitle', { type: f.sensorType, id: f.sensorId, v: litresShown(f.levelText) }),
  };
}

/* ------------------------------------------------------------------ map marker */

/** The marker's fuel badge (design Live Vehicle Marker); null without a sensor or a reading. */
export function fuelBadge(f: Fuel | undefined) {
  if (!hasData(f)) return null;
  const low = f.tone === 'red';
  const off = f.offline;
  return {
    pct: f.levelPct + '%',
    bg: off ? '#EEF0F3' : low ? '#E1181B' : f.tone === 'amber' ? '#FFF0E8' : '#E6F5EF',
    fg: off ? '#6B7685' : low ? '#fff' : f.tone === 'amber' ? '#C2410C' : '#0B7A55',
    text: T('fuel.badge', { v: litresShown(f.levelText) }) + (f.status !== 'Normal' ? ' (' + statusText(f.status) + ')' : ''),
  };
}
export function FuelBadge({ f }: { f: Fuel | undefined }) {
  const b = fuelBadge(f);
  if (!b) return null;
  return (
    <span
      className="td-fuelbadge"
      title={b.text}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 2,
        height: 16,
        padding: '0 5px',
        borderRadius: 4,
        background: b.bg,
        color: b.fg,
        fontWeight: 700,
        fontSize: 10,
      }}
    >
      <PumpIcon size={10} width={2.5} />
      {b.pct}
    </span>
  );
}

/* ------------------------------------------------------------------ route fuel pins */

const PIN_COLOR = (k: FuelEvent['kind']) => (k === 'refuel' ? '#0B9467' : '#E1181B');
/** Fuel Drain's colour on the fuel chart (the Fuel Drain colour of Grid View and the Dashboard). */
const DRAIN_COLOR = '#E8590C';

/** The playback window in clock hours (Track History): where the hourly series and the event times are read. */
export interface FuelWindow {
  start: number;
  span: number;
}
/** The level (%) at a fractional index of the hourly series (clamped to the series). */
export function levelAtIndex(s: number[], idx: number): number {
  if (!s.length) return 0;
  const i = Math.max(0, Math.min(s.length - 1, idx));
  const i0 = Math.floor(i);
  const i1 = Math.min(s.length - 1, i0 + 1);
  return s[i0]! + (s[i1]! - s[i0]!) * (i - i0);
}
/** Track History shows refuels and thefts only: leakage is never mentioned there (no pin, mark or note). */
const routeEvents = (f: Fuel | undefined) =>
  hasData(f) ? f.events.filter((e) => e.kind === 'refuel' || e.kind === 'theft') : [];

/** Each route fuel pin: its share of the playback window (0..1), kind and hover text. */
export function fuelPinPoints(f: Fuel | undefined) {
  if (!hasData(f)) return [];
  const n = f.series.length - 1 || 12;
  return routeEvents(f).map((e) => ({
    fr: e.t / n,
    kind: e.kind,
    title: `${T(e.kind === 'refuel' ? 'fuel.pinRefuel' : 'fuel.pinTheft')}${litresShown(litres2(e.litres) + ' L')} · ${e.before}% → ${e.after}%${e.at ? ' · ' + e.at : ''}`,
  }));
}

/** The route fuel pin as HTML (Grid View's popup maps draw Leaflet icons, not React markers). */
export const fuelPinSvg = (kind: FuelEvent['kind']) =>
  `<svg viewBox="0 0 24 30" width="26" height="32" style="display:block" aria-hidden="true"><path d="M12 29s9-9.2 9-16A9 9 0 0 0 3 13c0 6.8 9 16 9 16Z" fill="${PIN_COLOR(kind)}" stroke="#fff" stroke-width="2"/><path d="M12 6.5c-.3 1.6-1.3 3-2.5 4S8 12.5 8 13.6a4 4 0 0 0 8 0c0-1.1-.5-2.2-1.5-3.1S12.3 8.1 12 6.5z" fill="#fff"/></svg>`;

/** The marker's fuel badge as HTML (Grid View's popup pin tooltip); '' without a sensor or a reading. */
export function fuelBadgeHtml(f: Fuel | undefined) {
  const b = fuelBadge(f);
  if (!b) return '';
  const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
  return `<span class="td-fuelbadge" title="${esc(b.text)}" style="display:inline-flex;align-items:center;gap:2px;height:16px;padding:0 5px;border-radius:4px;background:${b.bg};color:${b.fg};font-weight:700;font-size:10px"><svg viewBox="0 0 24 24" width="10" height="10" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" style="display:block;flex-shrink:0" aria-hidden="true">${PUMP_D.map((d) => `<path d="${d}"/>`).join('')}</svg>${b.pct}</span>`;
}

/**
 * The route's fuel pins (design Track History Route Layer): each refuel / theft at its share
 * of the playback window, reached (opacity 1) or ahead (0.55). `at(fr)` gives the route point.
 */
export function fuelPins(
  f: Fuel | undefined,
  progress: number,
  at: (fr: number) => [number, number],
  /** Track History: pins at each event's own start time within the playback window (fuel bug sheet row 10). */
  win?: FuelWindow,
) {
  if (!hasData(f)) return [];
  const n = f.series.length - 1 || 12;
  const frOf = (e: FuelEvent) => (win ? (e.hour - win.start) / win.span : e.t / n);
  return routeEvents(f).filter((e) => !win || (frOf(e) >= 0 && frOf(e) <= 1)).map((e, i) => {
    const fr = frOf(e);
    const title = `${T(e.kind === 'refuel' ? 'fuel.pinRefuel' : 'fuel.pinTheft')}${litresShown(litres2(e.litres) + ' L')} · ${e.before}% → ${e.after}%${e.at ? ' · ' + e.at : ''}`;
    return {
      id: `fuel-${i}`,
      at: at(fr),
      className: `td-fuelpin ${fr <= progress ? '' : 'is-ahead'}`,
      children: (
        <span title={title} style={{ display: 'block' }}>
          <svg viewBox="0 0 24 30" width="26" height="32" style={{ display: 'block' }} aria-hidden="true">
            <path
              d="M12 29s9-9.2 9-16A9 9 0 0 0 3 13c0 6.8 9 16 9 16Z"
              fill={PIN_COLOR(e.kind)}
              stroke="#fff"
              strokeWidth="2"
            />
            <path
              d="M12 6.5c-.3 1.6-1.3 3-2.5 4S8 12.5 8 13.6a4 4 0 0 0 8 0c0-1.1-.5-2.2-1.5-3.1S12.3 8.1 12 6.5z"
              fill="#fff"
            />
          </svg>
        </span>
      ),
    };
  });
}

/* ------------------------------------------------------------------ Playback Fuel Panel */

const hhmm = (t: number) => {
  const m = Math.round(t * 60) % 1440;
  return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
};
const GRAD = 'linear-gradient(90deg,#005965,#009863)';
const closeBtn: CSSProperties = {
  width: 28,
  height: 28,
  border: 'none',
  borderRadius: 8,
  background: 'rgba(255,255,255,.16)',
  color: '#fff',
  display: 'grid',
  placeItems: 'center',
  cursor: 'pointer',
  flexShrink: 0,
  padding: 0,
};

function Shell({ head, children }: { head: ReactNode; children: ReactNode }) {
  return (
    <div style={{ minHeight: 0, maxHeight: '100%', display: 'flex', flexDirection: 'column' }}>
      <div
        style={{
          minHeight: 0,
          maxHeight: '100%',
          display: 'flex',
          flexDirection: 'column',
          background: '#fff',
          borderRadius: 14,
          overflow: 'hidden',
          boxShadow: '0 10px 30px rgba(1,29,50,.18),inset 0 0 0 1px #E3E9EE',
        }}
      >
        {head}
        <div
          style={{
            flex: 1,
            minHeight: 0,
            overflow: 'auto',
            padding: 8,
            display: 'flex',
            flexDirection: 'column',
            gap: 8,
            background: '#F7F9FA',
          }}
        >
          {children}
        </div>
      </div>
    </div>
  );
}

/** "N L · N%" at the playback moment (`progress` 0..1), or "—" without a reading. */
function playbackLevelText(f: Fuel | undefined, progress: number, win?: FuelWindow): string {
  if (!hasData(f)) return '—';
  const s = f.series;
  const p = Math.min(1, Math.max(0, progress || 0));
  const lvl = Math.round(levelAtIndex(s, win ? win.start + p * win.span : p * (s.length - 1)));
  return litresShown(`${litres2((f.capacity * lvl) / 100)} L · ${lvl}%`);
}

/**
 * The closed panel's "Fuel · <level>" button. 11 Dec 2026 (the developer's request): it sits in the
 * map's top-right tool column, on the left of the Alerts button (`MapControlRow besideAlerts`),
 * instead of the panel's bottom-right corner.
 */
export function PlaybackFuelButton({
  f,
  progress,
  win,
  onOpen,
}: {
  f: Fuel | undefined;
  progress: number;
  /** Track History: read the level at the playback's clock time (as the chart). */
  win?: FuelWindow;
  onOpen: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onOpen}
      title={T('fuel.showPanel')}
      aria-label={T('fuel.showPanel')}
      style={{
        height: 32,
        padding: '0 12px',
        border: 'none',
        borderRadius: 8,
        background: GRAD,
        color: '#fff',
        fontFamily: 'inherit',
        fontSize: 11,
        fontWeight: 600,
        display: 'flex',
        alignItems: 'center',
        gap: 6,
        whiteSpace: 'nowrap',
        cursor: 'pointer',
        boxShadow: '0 4px 12px rgba(1,29,50,.18)',
      }}
    >
      <PumpIcon size={14} />
      {T('fuel.btn', { v: playbackLevelText(f, progress, win) })}
    </button>
  );
}

/**
 * The design's Fuel Monitoring panel over the Track History map: the 12 h fuel series laid over the
 * playback window (which starts at `startHour`), the level following the playback `progress` (0..1),
 * refuel / theft marks (no leakage), and "has not reported" / "no fuel sensor" states. Close hides it;
 * `PlaybackFuelButton` (beside the map's Alerts button) opens it again.
 */
export function PlaybackFuelPanel({
  f,
  plate,
  progress,
  startHour,
  spanHours = 12,
  clock = false,
  open,
  setOpen,
}: {
  f: Fuel | undefined;
  plate: string;
  progress: number;
  startHour: number;
  /** P-0107: the playback window's length in hours (first to last record); the 12 h series is stretched over it */
  spanHours?: number;
  /** Read the series and place events by clock time over the window (Track History; fuel bug sheet row 10). */
  clock?: boolean;
  open: boolean;
  setOpen: (open: boolean) => void;
}) {
  if (!open) return null;
  const pct = Math.min(1, Math.max(0, progress || 0));
  const at = (t: number) => hhmm(startHour + (t * (spanHours > 0 ? spanHours : 12)) / 12);
  const axis = [0, 3, 6, 9, 12].map(at);
  let panel: ReactNode;
  if (!hasData(f)) {
    panel = (
      <Shell
        head={
          <div
            style={{
              flexShrink: 0,
              display: 'flex',
              alignItems: 'center',
              gap: 10,
              padding: '14px 14px 14px 16px',
              background: GRAD,
              color: '#fff',
            }}
          >
            <span style={{ fontSize: 13, fontWeight: 700 }}>{T('fuel.title')}</span>
            <span style={{ marginInlineStart: 'auto', fontSize: 12, fontWeight: 700 }}>{plate}</span>
            <button type="button" aria-label={T('fuel.closePanel')} style={closeBtn} onClick={() => setOpen(false)}>
              ✕
            </button>
          </div>
        }
      >
        <div
          style={{
            padding: '28px 16px',
            textAlign: 'center',
            color: '#6B7685',
            fontSize: 12,
            background: '#fff',
            borderRadius: 12,
            boxShadow: 'inset 0 0 0 1px #E9ECEF',
          }}
        >
          {T(f?.hasSensor ? 'fuel.panelNotReported' : 'fuel.panelNoSensor')}
        </div>
      </Shell>
    );
  } else {
    // Positions are shares of the playback window (0..1). With `clock` (Track History) the hourly series is
    // read at the clock time of each share and each event sits at its own start time (FuelEvent.hour), so a
    // marker shows the same time as the Alerts page and Fuel Details (25 Dec 2026, fuel bug sheet row 10);
    // without it the 12 h series is stretched over the window as before (Grid View's popup).
    const s = f.series;
    const n = s.length;
    const win = clock ? { start: startHour, span: spanHours > 0 ? spanHours : 12 } : null;
    const levelAtFr = (fr: number) => levelAtIndex(s, win ? win.start + fr * win.span : fr * (n - 1));
    const frOf = (e: FuelEvent) => (win ? (e.hour - win.start) / win.span : e.t / (n - 1));
    const timeOf = (e: FuelEvent) => (win ? hhmm(e.hour) : at(e.t));
    const lvl = Math.round(levelAtFr(pct));
    const W = 400;
    const H = 86;
    const X = (fr: number) => 4 + fr * (W - 8);
    const Y = (p: number) => 4 + ((100 - p) / 100) * (H - 8);
    const STEPS = 48;
    const curve = Array.from({ length: STEPS + 1 }, (_, k) => [k / STEPS, levelAtFr(k / STEPS)] as const);
    const pts = curve.map(([fr, p]) => `${X(fr).toFixed(1)},${Y(p).toFixed(1)}`).join(' ');
    const donePts = curve
      .filter(([fr]) => fr <= pct)
      .map(([fr, p]) => `${X(fr).toFixed(1)},${Y(p).toFixed(1)}`)
      .concat([`${X(pct).toFixed(1)},${Y(lvl).toFixed(1)}`])
      .join(' ');
    // refuels and thefts inside the window; a Fuel Drain is a state, so it is marked from its start or
    // from the window's start when it began before (fuel bug sheet row 27)
    const evs = routeEvents(f).filter((e) => {
      const fr = frOf(e);
      return fr >= 0 && fr <= 1;
    });
    const drains = f.events.filter((e) => e.kind === 'drain' && frOf(e) <= 1);
    const drainFr = (e: FuelEvent) => Math.max(0, frOf(e));
    const L = litres2((f.capacity * lvl) / 100);
    const passed = evs.filter((e) => frOf(e) <= pct);
    const last = passed[passed.length - 1];
    const word = (e: FuelEvent, past: boolean) =>
      T(e.kind === 'refuel' ? (past ? 'fuel.refuelled' : 'fuel.pinRefuel') : 'fuel.theft');
    const evNote = last
      ? `${word(last, true)}${T('fuel.litresAt', { l: litres2(last.litres), t: timeOf(last) })}`
      : evs.length
        ? T(evs.length > 1 ? 'fuel.eventsAhead' : 'fuel.eventAhead', { n: evs.length })
        : T('fuel.noEvents');
    const tNowText = win ? hhmm(win.start + pct * win.span) : at(pct * (n - 1));
    const col = f.offline ? '#8A94A6' : lvl < f.threshold ? '#E1181B' : lvl < 30 ? '#E8590C' : '#0B9467';
    const thY = Y(f.threshold);
    const legend = (mark: ReactNode, label: string) => (
      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
        {mark}
        {label}
      </span>
    );
    const dot = (c: string) => <span style={{ width: 8, height: 8, borderRadius: '50%', background: c }} />;
    panel = (
      <Shell
        head={
          <div
            style={{
              flexShrink: 0,
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              padding: '9px 10px 9px 12px',
              background: GRAD,
              color: '#fff',
            }}
          >
            <PumpIcon size={18} />
            <span style={{ fontSize: 13, fontWeight: 700 }}>{T('fuel.title')}</span>
            <span
              style={{
                marginInlineStart: 'auto',
                paddingInlineStart: 12,
                borderInlineStart: '1px solid rgba(255,255,255,.35)',
                fontSize: 12,
                fontWeight: 700,
                whiteSpace: 'nowrap',
              }}
            >
              {plate}
            </span>
            <button
              type="button"
              title={T('common.close')}
              aria-label={T('fuel.closePanel')}
              style={closeBtn}
              onClick={() => setOpen(false)}
            >
              <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" aria-hidden="true">
                <path d="M18 6 6 18M6 6l12 12" />
              </svg>
            </button>
          </div>
        }
      >
        <div style={{ background: '#fff', borderRadius: 12, padding: '10px 12px', boxShadow: 'inset 0 0 0 1px #E9ECEF' }}>
          <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10 }}>
            <div style={{ minWidth: 0 }}>
              <div style={{ fontSize: 12, fontWeight: 700 }}>{T('fuel.levelDuring')}</div>
              <div style={{ fontSize: 10.5, color: '#6B7685', marginTop: 2 }}>
                {Tor('fuel.type.' + f.fuelType, f.fuelType)} · {T('fuel.tank', { v: litres2(f.capacity) })}
                {f.offline ? T('fuel.offlineShort') : ''}
              </div>
            </div>
            <div style={{ textAlign: 'end', flexShrink: 0 }}>
              <div style={{ fontSize: 14, fontWeight: 800, color: col, whiteSpace: 'nowrap' }}>
                <bdi>
                  {litresShown(`${L} L · ${lvl}%`)}
                </bdi>
              </div>
              <div style={{ fontSize: 10, color: '#6B7685' }}>{T('fuel.at', { t: tNowText })}</div>
            </div>
          </div>
          <div
            style={{
              position: 'relative',
              height: 84,
              borderRadius: 8,
              boxShadow: 'inset 0 0 0 1px #EEF0F3',
              overflow: 'hidden',
              marginTop: 8,
            }}
          >
            <svg
              viewBox={`0 0 ${W} ${H}`}
              width="100%"
              height="100%"
              preserveAspectRatio="none"
              style={{ position: 'absolute', inset: 0, display: 'block' }}
              aria-hidden="true"
            >
              {[25, 50, 75].map((p) => (
                <line key={p} x1="0" x2={W} y1={Y(p)} y2={Y(p)} stroke="#EEF0F3" vectorEffect="non-scaling-stroke" />
              ))}
              <rect x="0" y={thY} width={W} height={H - thY} fill="#FDECEC" opacity=".6" />
              <line x1="0" x2={W} y1={thY} y2={thY} stroke="#E1181B" strokeDasharray="5 4" vectorEffect="non-scaling-stroke" />
              <polyline points={pts} fill="none" stroke="#B3B9C0" strokeWidth="2" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
              <polyline points={donePts} fill="none" stroke="#0B1B2B" strokeWidth="2.5" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
              {evs.map((e, k) => (
                <g key={k}>
                  <line
                    x1={X(frOf(e))}
                    x2={X(frOf(e))}
                    y1="0"
                    y2={H}
                    stroke={PIN_COLOR(e.kind)}
                    strokeWidth="1.5"
                    strokeDasharray="3 3"
                    vectorEffect="non-scaling-stroke"
                  />
                </g>
              ))}
              {drains.map((e, k) => (
                <line
                  key={`d${k}`}
                  x1={X(drainFr(e))}
                  x2={X(drainFr(e))}
                  y1="0"
                  y2={H}
                  stroke={DRAIN_COLOR}
                  strokeWidth="1.5"
                  strokeDasharray="3 3"
                  vectorEffect="non-scaling-stroke"
                />
              ))}
              <line x1={X(pct)} x2={X(pct)} y1="0" y2={H} stroke="#03AD86" strokeWidth="2" vectorEffect="non-scaling-stroke" />
            </svg>
            {drains.map((e, k) => {
              const parts = fuelEventParts(f, e);
              return (
                <span
                  key={`d${k}`}
                  title={`${T('fuel.lgDrain')} · ${win ? hhmm(Math.max(e.hour, win.start)) : at(e.t)}${parts ? ' · ' + fuelAlertText(parts) : ''}`}
                  style={{
                    position: 'absolute',
                    left: `${(X(drainFr(e)) / W) * 100}%`,
                    top: `${(Y(e.after) / H) * 100}%`,
                    width: 10,
                    height: 10,
                    margin: '-5px 0 0 -5px',
                    borderRadius: '50%',
                    background: DRAIN_COLOR,
                    boxShadow: '0 0 0 2px #fff',
                  }}
                />
              );
            })}
            {evs.map((e, k) => (
              <span
                key={k}
                title={`${word(e, false)}${T('fuel.litresAt', { l: litres2(e.litres), t: timeOf(e) })} (${e.before}% → ${e.after}%)`}
                style={{
                  position: 'absolute',
                  left: `${(X(frOf(e)) / W) * 100}%`,
                  top: `${(Y(e.after) / H) * 100}%`,
                  width: 10,
                  height: 10,
                  margin: '-5px 0 0 -5px',
                  borderRadius: '50%',
                  background: PIN_COLOR(e.kind),
                  boxShadow: '0 0 0 2px #fff',
                }}
              />
            ))}
            <span
              style={{
                position: 'absolute',
                left: `${(X(pct) / W) * 100}%`,
                top: `${(Y(lvl) / H) * 100}%`,
                width: 12,
                height: 12,
                margin: '-6px 0 0 -6px',
                borderRadius: '50%',
                background: '#fff',
                boxShadow: '0 0 0 3px #03AD86',
              }}
            />
          </div>
          <div style={{ display: 'flex', direction: 'ltr', justifyContent: 'space-between', fontSize: 10, color: '#6B7685', marginTop: 4 }}>
            {axis.map((a, k) => (
              <span key={k}>{a}</span>
            ))}
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, fontSize: 10, color: '#4B5563', marginTop: 6 }}>
            {legend(<span style={{ width: 12, borderTop: '2px solid #0B1B2B' }} />, T('fuel.lgLevel'))}
            {legend(dot('#0B9467'), T('fuel.lgRefuel'))}
            {legend(dot('#E1181B'), T('fuel.lgTheft'))}
            {legend(dot(DRAIN_COLOR), T('fuel.lgDrain'))}
            {legend(<span style={{ width: 12, borderTop: '2px dashed #E1181B' }} />, T('fuel.lgThreshold', { v: f.threshold }))}
          </div>
          <div
            style={{
              borderTop: '1px dashed #E3E6EA',
              marginTop: 8,
              paddingTop: 7,
              fontSize: 10,
              color: '#4B5563',
              fontWeight: 600,
            }}
          >
            {evNote}
          </div>
        </div>
      </Shell>
    );
  }
  return (
    <div className="td-fuelpanel">
      <div
        style={{
          position: 'absolute',
          right: 0,
          top: 0,
          width: 300,
          maxWidth: '100%',
          maxHeight: '100%',
          minHeight: 0,
          display: 'flex',
          flexDirection: 'column',
          pointerEvents: 'auto',
        }}
      >
        {panel}
      </div>
    </div>
  );
}
