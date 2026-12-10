// Map View fuel (8 Dec 2026, dev/irfan, the developer's request "tracking modules … fuel related data"; reference:
// the developer's `Documents/fuel/EIT Fuel monitoring — Full Prototype.html` › Map View, only its fuel parts: the
// Vehicle List card's fuel tag and the "Low fuel" chip (Grid View Cards Panel, side layout), the Live Vehicle Marker's
// fuel badge and the Vehicle Telemetry Card's Fuel tile, shown here in the details card (IT-0080)).
// Each vehicle's fuel is today's record of its Grid View record (grid/fuel.tsx withFuel on the shared demo fuel data,
// screens/shared/fuel.ts), so Map View shows the same numbers as Grid View and the Dashboard. Demo, labelled.
import { useMemo } from 'react';
import type { Fuel } from '../shared/fuel';
import { useFleetData } from '../grid/useFleetData';
import { withFuel } from '../grid/fuel';
import type { GridVehicle } from '../grid/model';

/** The company's Grid View records with today's fuel, by vehicle id (the whole list, as Grid View). */
export function useFuelRecords(
  companyId: string,
  assetGroup: string | null,
  records: Map<string, GridVehicle>,
): Map<string, GridVehicle> {
  // Same query as useGridRecords (shared cache), for the Neon fuel settings withFuel reads.
  const data = useFleetData(companyId, assetGroup);
  return useMemo(
    () => new Map(withFuel([...records.values()], data.vehicles).map((r) => [String(r.id), r])),
    [records, data.vehicles],
  );
}

/** The design's fuel colour for a vehicle (cardFuel in the Grid View Cards Panel). */
function cardFuel(f: Fuel | undefined) {
  if (!f?.hasSensor) return { color: '#C9CFD6', tip: 'Fuel sensor: not fitted', low: false };
  if (f.noData || f.offline)
    return {
      color: '#8A94A6',
      tip: `Fuel sensor ${f.offline ? 'offline' : 'not reported'}${f.offline ? ' · last ' + f.levelText : ''}`,
      low: false,
    };
  const color = f.tone === 'red' ? '#E1181B' : f.tone === 'amber' ? '#E8590C' : '#12955F';
  return {
    color,
    tip: `Fuel: ${f.levelText}${f.status !== 'Normal' ? ' · ' + f.status : ''}`,
    low: f.tone === 'red',
  };
}

/** Low fuel (or a fuel drain): the vehicles the "Low fuel" chip keeps. */
export const isLowFuel = (f: Fuel | undefined) => cardFuel(f).low;

const TAG_BG: Record<string, string> = { '#12955F': '#E6F5EF', '#E8590C': '#FFF1E6', '#E1181B': '#FDECEC' };

/** The list card's fuel tag: text, colours and tooltip. */
export function fuelTag(f: Fuel | undefined) {
  const c = cardFuel(f);
  const grey = !f?.hasSensor || f.noData || f.offline;
  return {
    text: !f?.hasSensor ? 'No sensor' : f.noData ? 'No data' : f.levelText,
    bg: TAG_BG[c.color] ?? '#F1F3F5',
    fg: grey ? '#6B7685' : c.color === '#12955F' ? '#0B7A55' : c.color,
    tip: c.tip,
  };
}

/** The "Low fuel" chip's look, off and on. */
export function lowFuelChip(on: boolean) {
  return {
    title: on ? 'Showing low fuel and fuel drain vehicles only' : 'Show only vehicles with low fuel or a fuel drain',
    background: on ? 'linear-gradient(135deg,#E1181B 0%,#FF6A6A 100%)' : '#fff',
    color: on ? '#fff' : '#C21416',
    boxShadow: on ? 'inset 0 0 0 1.5px #FF8A8A' : 'inset 0 0 0 1px #F5C2C3',
    countBg: on ? 'rgba(255,255,255,.25)' : '#FDECEC',
  };
}

/** The marker label's fuel badge (none without a sensor or a reading). */
export interface FuelBadge {
  pct: string;
  bg: string;
  fg: string;
}
export function fuelBadge(f: Fuel | undefined): FuelBadge | undefined {
  if (!f?.hasSensor || f.noData) return undefined;
  const low = f.tone === 'red';
  const off = f.offline;
  return {
    pct: `${f.levelPct}%`,
    bg: off ? '#EEF0F3' : low ? '#E1181B' : f.tone === 'amber' ? '#FFF0E8' : '#E6F5EF',
    fg: off ? '#6B7685' : low ? '#fff' : f.tone === 'amber' ? '#C2410C' : '#0B7A55',
  };
}
/** The marker tooltip's fuel words (" · Fuel 38 L · 47% (Low fuel)"), empty without a sensor or a reading. */
export function fuelWords(f: Fuel | undefined) {
  if (!f?.hasSensor || f.noData) return '';
  return ` · Fuel ${f.levelText}${f.status !== 'Normal' ? ` (${f.status})` : ''}`;
}

/** The Vehicle Telemetry Card's Fuel tile (live): level, colour, bar width, litres used today and tooltip. */
export function fuelTile(f: Fuel | undefined) {
  if (!f?.hasSensor)
    return { text: 'No sensor', color: '#8A94A6', w: 0, used: '', title: 'No fuel sensor fitted' };
  if (f.noData)
    return { text: '—', color: '#8A94A6', w: 0, used: 'Used today —', title: 'Fuel sensor has not reported yet' };
  const pct = f.levelPct;
  const litres = Math.round((f.capacity * pct) / 100);
  return {
    text: `${litres} L · ${pct}%`,
    color: f.offline ? '#8A94A6' : pct < f.threshold ? '#E1181B' : pct < 30 ? '#E8590C' : '#0B9467',
    w: pct,
    used: `Used today ${f.consumed} L`,
    title: `Fuel: ${litres} L of ${f.capacity} L (${pct}%)${f.offline ? ' · sensor offline, last reading' : ''}\nThreshold: ${f.threshold}% · ${f.fuelType}`,
  };
}
