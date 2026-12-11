// Grid View fuel (8 Dec 2026, dev/irfan, the developer's request; reference: the developer's
// `Documents/fuel/EIT Fuel monitoring — Full Prototype.html` › Grid View, only its fuel parts): each
// vehicle's fuel for today from the shared fuel data (screens/shared/fuel.ts, the design's demo cases run
// on the Neon vehicles, labelled demo), and the design's fuel colours, filter bands, event names and
// level chart. Tank size, mileage, own price and fuel type come from gps.vehicle_details, the sensor
// type / ID / calibration from asset_info.fuelMonitoring when set.
import { createContext, useContext, useEffect, useRef, useState } from 'react';
import {
  FUEL_TYPE,
  fleetFuel,
  hhmm,
  type Fuel,
  type FuelEvent,
  type FuelEventKind,
  type FuelInput,
  type FuelRecord,
  type FuelTone,
} from '../shared/fuel';
import type { PriceVehicle } from '../shared/FuelPriceDialog';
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
  ['theft', 'Theft detected', '#B42318'],
  ['leak', 'Fuel leakage', '#00849E'],
  ['drain', 'Fuel drain', '#E8590C'],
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

/** "25 L · 31%" or "No sensor" (card, list). */
export const fuelText = (f: Fuel | undefined) => (f?.hasSensor ? unitText(f.levelText) : gt('fuel.noSensor'));
export const fuelFg = (f: Fuel | undefined) => (f?.hasSensor && !f.noData ? TONE[f.tone] : '#4B5563');

/** Fuel event names and colours (alerts list, events today); names in English, `fevName` shows them. */
export const FEV: Record<FuelEventKind, [string, string]> = {
  refuel: ['Fuel Filling', '#0B9467'],
  theft: ['Fuel Theft', '#E1181B'],
  leak: ['Fuel Leakage', '#00849E'],
  drain: ['Fuel Drain', '#E8590C'],
  low: ['Fuel Min Threshold', '#E8590C'],
};
/** A fuel event's name in the language shown (render time). */
export const fevName = (kind: FuelEventKind) => gt('fuel.event.' + kind, { defaultValue: FEV[kind][0] });
export function fevDesc(f: FuelRecord, e: FuelEvent, short = false): string {
  const at = e.at;
  if (e.kind === 'low')
    return gt(short ? 'fuel.descLowShort' : 'fuel.descLow', { after: e.after, threshold: f.threshold });
  if (e.kind === 'leak')
    return gt('fuel.descLeak', { litres: e.litres, hours: e.hours, expected: e.expected, before: e.before, after: e.after, at });
  if (e.kind === 'drain')
    return gt('fuel.descDrain', { after: e.after, threshold: f.threshold, since: e.since, hours: e.hours, at });
  return gt('fuel.descMove', { sign: e.kind === 'refuel' ? '+' : '−', litres: e.litres, before: e.before, after: e.after, at });
}
/** Today's fuel events as alerts, newest first (prepended to the Vehicle Details alerts). */
export function fuelAlerts(f: Fuel | undefined) {
  if (!f?.hasSensor || f.noData) return [];
  return f.events
    .slice()
    .reverse()
    .map((e) => ({ title: fevName(e.kind), desc: fevDesc(f, e), hue: FEV[e.kind][1], time: hhmm(e.t) }));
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
  };
}

/** The company's Grid View records with today's fuel (the whole list, so every vehicle keeps its figures). */
export function withFuel(records: GridVehicle[], vehicles: Vehicle[]): GridVehicle[] {
  const byId = new Map(vehicles.map((v) => [v.id, v]));
  const fuel = fleetFuel(records.map((r) => inputOf(r, byId.get(r.id))));
  return records.map((r) => ({
    ...r,
    fuel: fuel.get(r.id)?.today,
    fuelOwnRate: byId.get(r.id)?.costPerL ?? null,
  }));
}

/** The design's "Fuel level today (%)" chart: level line and area, low threshold, refuel / theft / leak marks. */
export function FuelChart({ f }: { f: FuelRecord }) {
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
  const H = 200;
  const L = 34;
  const R = 14;
  const T = 18;
  const B = 26;
  const n = Math.max(2, f.series.length);
  const x = (i: number) => L + ((W - L - R) * i) / (n - 1);
  const y = (p: number) => T + (H - T - B) * (1 - p / 100);
  const pts = f.series.map((p, i) => `${x(i).toFixed(1)},${y(p).toFixed(1)}`).join(' ');
  return (
    <div ref={box} style={{ width: '100%' }}>
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" height={H} style={{ display: 'block' }}>
      {[0, 25, 50, 75, 100].map((p) => (
        <g key={'g' + p}>
          <line x1={L} x2={W - R} y1={y(p)} y2={y(p)} stroke="#E3E7EC" strokeWidth={1} />
          <text x={L - 6} y={y(p) + 4} fontSize={12} textAnchor="end" fill="#4B5563">
            {p}
          </text>
        </g>
      ))}
      {[0, 3, 6, 9, 12].map((t) => (
        <text
          key={'t' + t}
          x={x(t)}
          y={H - 6}
          fontSize={12}
          textAnchor={x(t) > W - R - 20 ? 'end' : 'middle'}
          fill="#4B5563"
        >
          {String(t).padStart(2, '0')}:00
        </text>
      ))}
      <line
        x1={L}
        x2={W - R}
        y1={y(f.threshold)}
        y2={y(f.threshold)}
        stroke="#E1181B"
        strokeWidth={1.5}
        strokeDasharray="5 4"
      />
      <polygon points={`${L},${y(0)} ${pts} ${x(n - 1)},${y(0)}`} fill="rgba(3,173,134,.12)" />
      <polyline points={pts} fill="none" stroke="#009863" strokeWidth={2.5} strokeLinejoin="round" />
      {f.events
        .filter((e) => e.kind === 'leak')
        .map((e, i) => {
          const end = e.tEnd ?? e.t;
          return (
            <g key={'l' + i}>
              <rect x={x(e.t)} y={T} width={x(end) - x(e.t)} height={H - T - B} fill="#00849E" opacity={0.08} />
              <line
                x1={x(e.t)}
                x2={x(end)}
                y1={y(e.before)}
                y2={y(e.after)}
                stroke="#00849E"
                strokeWidth={3}
                strokeDasharray="6 3"
              />
              <text x={(x(e.t) + x(end)) / 2} y={T + 12} fontSize={12} fontWeight={700} textAnchor="middle" fill="#00849E">
                {gt('fuel.leakage', { litres: e.litres })}
              </text>
            </g>
          );
        })}
      {f.events
        .filter((e) => e.kind === 'refuel' || e.kind === 'theft')
        .map((e, i) => {
          const c = e.kind === 'refuel' ? '#0B9467' : '#E1181B';
          return (
            <g key={'m' + i}>
              <circle cx={x(e.t)} cy={y(e.after)} r={6} fill="#fff" stroke={c} strokeWidth={3} />
              <text x={x(e.t)} y={y(e.after) - 11} fontSize={12} fontWeight={700} textAnchor="middle" fill={c}>
                {e.kind === 'refuel' ? '+' : '−'}
                {gt('fuel.litres', { n: e.litres })}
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

/** The price pop-up's vehicle list from the Grid View records. */
export const priceVehiclesOf = (list: GridVehicle[]): PriceVehicle[] =>
  list.map((v) => ({ id: v.id, plate: v.plate, fuelType: v.fuel?.fuelType ?? FUEL_TYPE, ownRate: v.fuelOwnRate ?? null }));
