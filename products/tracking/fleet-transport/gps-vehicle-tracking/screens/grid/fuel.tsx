// Grid View fuel (8 Dec 2026, dev/irfan, the developer's request; reference: the developer's
// `Documents/fuel/EIT Fuel monitoring — Full Prototype.html` › Grid View, only its fuel parts): each
// vehicle's fuel for today from the shared fuel data (screens/shared/fuel.ts, the design's demo cases run
// on the Neon vehicles, labelled demo), and the design's fuel colours, filter bands, event names and
// level chart. Tank size, mileage, own price and fuel type come from gps.vehicle_details, the sensor
// type / ID / calibration from asset_info.fuelMonitoring when set.
import { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { fmtLocalDate } from '../shared/time';
import {
  FUEL_TYPE,
  fleetFuel,
  hhmm,
  litres2,
  type Fuel,
  type FuelEvent,
  type FuelEventKind,
  type FuelInput,
  type FuelRecord,
  type FuelTone,
} from '../shared/fuel';
import type { PriceVehicle } from '../shared/FuelPriceDialog';
import { fuelAlertText, fuelEventParts } from '../shared/fuelAlertText';
import type { GridVehicle } from './model';
import type { Vehicle } from './useFleetData';
import { gt, unitText } from './locales';

/** The design's tone colours. */
export const TONE: Record<FuelTone, string> = {
  red: '#E1181B',
  amber: '#E8590C',
  green: '#0B9467',
  grey: '#8A94A6',
};
/** The design's indicator "off" grey. */
export const FUEL_OFF = '#B3B9C0';

/** The filter's "Fuel level" chips: key, label, dot colour (labels in English; `fuelBandText` shows them). */
export const FUEL_BANDS: [string, string, string][] = [
  ['low', 'Low fuel', '#E1181B'],
  // P-0190: theft and drain in the Day-wise Overall Fuel Status colours
  ['theft', 'Theft detected', '#F90507'],
  ['leak', 'Fuel leakage', '#00849E'],
  ['drain', 'Fuel drain', '#FF5A14'],
  ['0-25', '0–25%', '#E8590C'],
  ['25-50', '25–50%', '#F59E0B'],
  ['50-75', '50–75%', '#3AA7B5'],
  ['75-100', '75–100%', '#0B9467'],
];
/** A "Fuel level" chip's label in the language shown (render time). */
export const fuelBandText = (key: string, label: string) =>
  /^\d/.test(key) ? label : gt('fuel.band.' + key, { defaultValue: label });
/** Is a vehicle's fuel in a band? (No sensor or no reading: never.) */
export function fuelBand(f: Fuel | undefined, b: string): boolean {
  if (!f || !f.hasSensor || f.noData) return false;
  const p = f.levelPct;
  if (b === 'low') return p < f.threshold;
  if (b === 'theft') return f.theft > 0;
  if (b === 'leak') return f.leak > 0;
  if (b === 'drain') return !!f.drainFlat;
  const [lo = 0, hi = 0] = b.split('-').map(Number);
  return p >= lo && p < (hi === 100 ? 101 : hi);
}

/** "25.00 L (31%)" or "No sensor" (card, list). The percentage in brackets since prompt P-0158 (30 Dec 2026, the
 *  developer: "in grid view vehicle card show percentage in bracket"; it was "25.00 L · 31%"). */
export const fuelText = (f: Fuel | undefined) =>
  f?.hasSensor ? unitText(f.levelText.replace(/ · (\d+%)$/, ' ($1)')) : gt('fuel.noSensor');
export const fuelFg = (f: Fuel | undefined) => (f?.hasSensor && !f.noData ? TONE[f.tone] : '#4B5563');

/** Fuel event names and colours (alerts list, events today); names in English, `fevName` shows them. */
export const FEV: Record<FuelEventKind, [string, string]> = {
  // P-0190: filling green, theft red, drain orange of the Day-wise Overall Fuel Status
  refuel: ['Fuel Filling', '#009863'],
  theft: ['Fuel Theft', '#F90507'],
  leak: ['Fuel Leakage', '#00849E'],
  drain: ['Fuel Drain', '#FF5A14'],
  low: ['Fuel Min Threshold', '#E8590C'],
};
/** A fuel event's name in the language shown (render time). */
export const fevName = (kind: FuelEventKind) => gt('fuel.event.' + kind, { defaultValue: FEV[kind][0] });
export function fevDesc(f: FuelRecord, e: FuelEvent, short = false): string {
  const at = e.at;
  if (e.kind === 'low')
    return gt(short ? 'fuel.descLowShort' : 'fuel.descLow', { after: e.after, threshold: f.threshold });
  if (e.kind === 'leak')
    return gt('fuel.descLeak', { litres: litres2(e.litres), hours: e.hours, expected: litres2(e.expected), before: e.before, after: e.after, at });
  if (e.kind === 'drain')
    return gt('fuel.descDrain', { after: e.after, threshold: f.threshold, since: e.since, hours: e.hours, at });
  return gt('fuel.descMove', { sign: e.kind === 'refuel' ? '+' : '−', litres: litres2(e.litres), before: e.before, after: e.after, at });
}
/** Today's fuel events as alerts, newest first (prepended to the Vehicle Details alerts). */
export function fuelAlerts(f: Fuel | undefined) {
  if (!f?.hasSensor || f.noData) return [];
  return f.events
    .slice()
    .reverse()
    .map((e) => {
      // the one fuel alert wording and the event's own start time (25 Dec 2026, fuel bug sheet rows 10 and 14)
      const parts = fuelEventParts(f, e);
      return {
        kind: e.kind,
        title: fevName(e.kind),
        desc: parts ? fuelAlertText(parts) : fevDesc(f, e),
        hue: FEV[e.kind][1],
        time: hhmm(e.hour),
      };
    });
}

const HEAVY = /bus|truck|tanker|heavy|lorry|trailer|mixer|dumper|tipper|loader|excavator|compactor|roller|crane|lift|sweeper/i;

/** The fuel data's input for a vehicle (its Neon record and its Grid View status / location). */
function inputOf(r: GridVehicle, v: Vehicle | undefined): FuelInput {
  return {
    id: r.id,
    plate: r.plate,
    heavy: HEAVY.test([v?.category, v?.vehicleType, r.typeLabel].filter(Boolean).join(' ')),
    status: r.status === 'No Transmit' ? 'notrans' : r.status === 'Yet to Transmit' ? 'ytt' : null,
    loc: r.location && r.location !== '—' ? r.location : null,
    fuelType: v?.fuelType ?? null,
    capacity: v?.tankCapacityL ?? null,
    mileage: v?.mileageKmL ?? null,
    ownRate: v?.costPerL ?? null,
    sensorType: v?.fuelSensor?.sensorType ?? null,
    sensorId: v?.fuelSensor?.sensorId ?? null,
    calibration: v?.fuelSensor?.calibration ?? null,
    ...v?.fuelLimits,
  };
}

/** The company's Grid View records with today's fuel (the whole list, so every vehicle keeps its figures). */
export function withFuel(records: GridVehicle[], vehicles: Vehicle[]): GridVehicle[] {
  const byId = new Map(vehicles.map((v) => [v.id, v]));
  const fuel = fleetFuel(records.map((r) => inputOf(r, byId.get(r.id))));
  return records.map((r) => ({
    ...r,
    fuel: fuel.get(r.id)?.today,
    fuelYesterday: fuel.get(r.id)?.yesterday,
    fuelOwnRate: byId.get(r.id)?.costPerL ?? null,
    fuelConsPct: byId.get(r.id)?.consPct ?? null,
  }));
}

/** The Fuel Level chart's periods (11 Dec 2026, the developer's request: the Dashboard widgets' filter). */
export type LevelPeriod = 'today' | 'yesterday' | 'last7' | 'last30';
export const LEVEL_PERIODS: LevelPeriod[] = ['today', 'yesterday', 'last7', 'last30'];
interface LevelMark {
  i: number;
  kind: 'refuel' | 'theft';
  litres: number;
  after: number;
}
/** What the chart draws: hourly points of one day, or one end-of-day point per day for 7 / 30 days. */
function levelView(f: FuelRecord, y: FuelRecord | undefined, period: LevelPeriod) {
  if (period === 'today' || period === 'yesterday') {
    const d = period === 'today' ? f : y && y.hasSensor && !y.noData ? y : null;
    if (!d) return null;
    const n = Math.max(2, d.series.length);
    const ticks: [number, string][] = [];
    for (let h = 0; h <= n - 1; h += 3) ticks.push([h, String(h).padStart(2, '0') + ':00']);
    const marks: LevelMark[] = d.events
      .filter((e) => (e.kind === 'refuel' || e.kind === 'theft') && e.litres)
      .map((e) => ({ i: e.t, kind: e.kind as 'refuel' | 'theft', litres: e.litres!, after: e.after }));
    return { series: d.series, ticks, marks, leaks: d.events.filter((e) => e.kind === 'leak'), tips: null, threshold: d.threshold };
  }
  // Last 7 / 30 days: today so far and the days before (as the Dashboard); each day's last reading.
  const N = period === 'last7' ? 7 : 30;
  const series: number[] = [];
  const marks: LevelMark[] = [];
  const tips: string[] = [];
  const ticks: [number, string][] = [];
  const every = N > 7 ? 5 : 1;
  for (let i = 0; i < N; i++) {
    const back = N - 1 - i;
    const day = new Date();
    day.setDate(day.getDate() - back);
    const h = back ? f.history30[back - 1] : undefined;
    const pct = back ? (h?.endPct ?? 0) : (f.series[f.series.length - 1] ?? f.levelPct);
    series.push(pct);
    tips.push(fmtLocalDate(day) + ' · ' + pct + '%');
    if (back % every === 0) ticks.push([i, fmtLocalDate(day)]);
    const refuel = back
      ? (h?.refuelled ?? 0)
      : f.events.reduce((t, e) => t + (e.kind === 'refuel' ? (e.litres ?? 0) : 0), 0);
    const theft = back
      ? (h?.theft ?? 0)
      : f.events.reduce((t, e) => t + (e.kind === 'theft' ? (e.litres ?? 0) : 0), 0);
    if (refuel) marks.push({ i, kind: 'refuel', litres: refuel, after: pct });
    if (theft) marks.push({ i, kind: 'theft', litres: theft, after: pct });
  }
  return { series, ticks, marks, leaks: [], tips, threshold: f.threshold };
}

/** The design's "Fuel level today (%)" chart: level line and area, low threshold, refuel / theft / leak marks;
 *  since 11 Dec 2026 also yesterday or the last 7 / 30 days (`period`, default today). */
export function FuelChart({ f, y, period = 'today' }: { f: FuelRecord; y?: FuelRecord; period?: LevelPeriod }) {
  // 11 Dec 2026: drawn at the width it is shown at (was 620 stretched, which widened the text once the
  // chart took a whole row in the Fuel Details popup).
  const box = useRef<HTMLDivElement>(null);
  const [W, setW] = useState(620);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setW(Math.max(320, Math.round(el.clientWidth))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const view = useMemo(() => levelView(f, y, period), [f, y, period]);
  // 11 Dec 2026 (the developer's request): axis titles, Y "Fuel level (%)" and X "Time (hours)" / "Date",
  // and solid axis lines; the chart grew 24px and its left / bottom margins make room for the titles.
  const H = 224;
  const L = 54;
  const R = 14;
  const T = 18;
  const B = 46;
  const dayView = period === 'today' || period === 'yesterday';
  if (!view)
    return (
      <div ref={box} style={{ width: '100%', padding: '24px 8px', textAlign: 'center', fontSize: 13, color: 'var(--stx-fg-4b5563, #4B5563)' }}>
        {gt('fuel.noLevel')}
      </div>
    );
  const n = Math.max(2, view.series.length);
  const x = (i: number) => L + ((W - L - R) * i) / (n - 1);
  const yv = (p: number) => T + (H - T - B) * (1 - p / 100);
  const pts = view.series.map((p, i) => `${x(i).toFixed(1)},${yv(p).toFixed(1)}`).join(' ');
  return (
    <div ref={box} style={{ width: '100%' }}>
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" height={H} style={{ display: 'block' }}>
      {[0, 25, 50, 75, 100].map((p) => (
        <g key={'g' + p}>
          <line x1={L} x2={W - R} y1={yv(p)} y2={yv(p)} style={{ stroke: 'var(--stx-ln-e3e7ec, #E3E7EC)' }} strokeWidth={1} />
          <text x={L - 6} y={yv(p) + 4} fontSize={12} textAnchor="end" style={{ fill: 'var(--stx-fg-4b5563, #4B5563)' }}>
            {p}
          </text>
        </g>
      ))}
      {view.ticks.map(([t, text]) => (
        <text
          key={'t' + t}
          x={x(t)}
          y={H - B + 18}
          fontSize={12}
          textAnchor={x(t) > W - R - 40 ? 'end' : x(t) < L + 30 ? 'start' : 'middle'}
          style={{ fill: 'var(--stx-fg-4b5563, #4B5563)' }}
        >
          {text}
        </text>
      ))}
      {/* axis lines and titles */}
      <line x1={L} x2={L} y1={T} y2={yv(0)} stroke="#9AA3AE" strokeWidth={1} />
      <line x1={L} x2={W - R} y1={yv(0)} y2={yv(0)} stroke="#9AA3AE" strokeWidth={1} />
      <text
        x={14}
        y={(T + yv(0)) / 2}
        fontSize={12}
        fontWeight={600}
        textAnchor="middle"
        style={{ fill: 'var(--stx-fg-4b5563, #4B5563)' }}
        transform={`rotate(-90 14 ${(T + yv(0)) / 2})`}
      >
        {gt('fuel.axisLevel')}
      </text>
      <text x={(L + W - R) / 2} y={H - 6} fontSize={12} fontWeight={600} textAnchor="middle" style={{ fill: 'var(--stx-fg-4b5563, #4B5563)' }}>
        {gt(dayView ? 'fuel.axisTime' : 'fuel.axisDate')}
      </text>
      <line
        x1={L}
        x2={W - R}
        y1={yv(view.threshold)}
        y2={yv(view.threshold)}
        stroke="#E1181B"
        strokeWidth={1.5}
        strokeDasharray="5 4"
      />
      <polygon points={`${L},${yv(0)} ${pts} ${x(view.series.length - 1)},${yv(0)}`} fill="rgba(3,173,134,.12)" />
      <polyline points={pts} fill="none" stroke="#009863" strokeWidth={2.5} strokeLinejoin="round" />
      {view.tips &&
        view.series.map((p, i) => (
          <circle key={'p' + i} cx={x(i)} cy={yv(p)} r={view.series.length > 7 ? 2.5 : 3.5} fill="#009863">
            <title>{view.tips![i]}</title>
          </circle>
        ))}
      {view.leaks.map((e, i) => {
          const end = e.tEnd ?? e.t;
          return (
            <g key={'l' + i}>
              <rect x={x(e.t)} y={T} width={x(end) - x(e.t)} height={H - T - B} fill="#00849E" opacity={0.08} />
              <line
                x1={x(e.t)}
                x2={x(end)}
                y1={yv(e.before)}
                y2={yv(e.after)}
                stroke="#00849E"
                strokeWidth={3}
                strokeDasharray="6 3"
              />
              <text x={(x(e.t) + x(end)) / 2} y={T + 12} fontSize={12} fontWeight={700} textAnchor="middle" fill="#00849E">
                {gt('fuel.leakage', { litres: litres2(e.litres) })}
              </text>
            </g>
          );
        })}
      {view.marks.map((e, i) => {
          const c = e.kind === 'refuel' ? '#009863' : '#F90507'; // P-0190
          // a theft on a day that also has a refuel (7 / 30 days) puts its label under the point
          const below = e.kind === 'theft' && view.marks.some((m) => m.i === e.i && m.kind === 'refuel');
          const big = view.series.length <= 25;
          return (
            <g key={'m' + i}>
              <circle cx={x(e.i)} cy={yv(e.after)} r={big ? 6 : 5} fill="#fff" stroke={c} strokeWidth={3}>
                {view.tips && <title>{view.tips[e.i]}</title>}
              </circle>
                <text
                  x={x(e.i)}
                  y={below ? yv(e.after) + 20 : yv(e.after) - 11}
                  fontSize={view.series.length > 7 ? 10 : 12}
                  fontWeight={700}
                  textAnchor={x(e.i) > W - R - 20 ? 'end' : x(e.i) < L + 20 ? 'start' : 'middle'}
                  fill={c}
                >
                  {e.kind === 'refuel' ? '+' : '−'}
                  {gt('fuel.litres', { n: litres2(e.litres) })}
                </text>
            </g>
          );
        })}
    </svg>
    </div>
  );
}

/** What the popups need for the fuel price pop-up: the company's vehicles and the own-price save. */
export interface FuelPrice {
  vehicles: PriceVehicle[];
  saveOwn: (vehicleId: string, rate: number | null) => Promise<void>;
}
export const FuelPriceContext = createContext<FuelPrice | null>(null);
export const useFuelPrice = () => useContext(FuelPriceContext);
/** Opens the Alerts page searching a vehicle's plate (Grid View only: popups opened from Map View or
 *  Centralized Tracking have no page switch, so their Alerts card has no "View all"). */
export const ViewAlertsContext = createContext<((plate: string) => void) | null>(null);
export const useViewAlerts = () => useContext(ViewAlertsContext);

/** The price pop-up's vehicle list from the Grid View records. */
export const priceVehiclesOf = (list: GridVehicle[]): PriceVehicle[] =>
  list.map((v) => ({ id: v.id, plate: v.plate, fuelType: v.fuel?.fuelType ?? FUEL_TYPE, ownRate: v.fuelOwnRate ?? null }));
