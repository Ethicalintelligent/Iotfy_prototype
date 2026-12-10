// Back of the Grid View card (IT-0055, 2 Dec 2026, Heeba's approved prototype): only the vehicle's own
// eligible sensors, grouped Temperature (max 4), Bluetooth (max 4), Humidity, Load, Other. GPS, GSM,
// internal / external battery or power, AC and the doors are never shown here (they stay on the front).
// Readings come from the vehicle's record (the same one the front and the Sensors popup use); Engine
// and Seatbelt come from the card's own inputs.
import type { Fuel } from '../shared/fuel';
import type { GridVehicle } from './model';

export type BackCategory = 'temp' | 'bt' | 'hum' | 'load' | 'fuel' | 'other';
export type BackTone = 'ok' | 'bad' | 'off' | 'na';

export interface BackTile {
  category: BackCategory;
  /** the header's second part ("· source"): the source, or the name when they are the same */
  label: string;
  value: string;
  tone: BackTone;
  status: string;
  title: string;
}

export const BACK_CATEGORIES: [BackCategory, string][] = [
  ['temp', 'Temperature'],
  ['bt', 'Bluetooth'],
  ['hum', 'Humidity'],
  ['load', 'Load'],
  ['fuel', 'Fuel'],
  ['other', 'Other'],
];

const EXCLUDE = /^(gps|gsm|gms|internal battery|external (battery|power)|ac|front door|back door)$/i;

/** In range / Out of range from the range, Reporting without a range, No reading without a digit. */
export function fsStatus(value: string, range: string | null): [BackTone, string] {
  const text = String(value ?? '');
  if (!/\d/.test(text)) return ['na', 'No reading'];
  const v = parseFloat(text.replace(/,/g, ''));
  const m = /(-?[\d.,]+)\s*[–-]\s*(-?[\d.,]+)/.exec(String(range ?? '').replace(/,/g, ''));
  if (!m || Number.isNaN(v)) return ['ok', 'Reporting'];
  const lo = parseFloat(m[1] ?? '');
  const hi = parseFloat(m[2] ?? '');
  return v < lo || v > hi ? ['bad', 'Out of range'] : ['ok', 'In range'];
}

function inputStatus(value: string): [BackTone, string] {
  if (/not configured|n\/c|no data/i.test(value)) return ['na', 'No data'];
  if (/unfastened/i.test(value)) return ['bad', 'Alert'];
  if (/^off$/i.test(value.trim())) return ['off', 'Off'];
  return ['ok', 'OK'];
}

function categoryOf(name: string, source: string): BackCategory {
  const n = name.toLowerCase();
  if (/^bt\s*\d/i.test(source) && /temp/.test(n)) return 'bt';
  if (/temp/.test(n)) return 'temp';
  if (/humid/.test(n)) return 'hum';
  if (/load/.test(n)) return 'load';
  return 'other';
}

/** The back's tiles in display order. */
/**
 * The fuel design's FUEL section (8 Dec 2026) as tiles: Fuel Level, Used Today, Fuel Sensor, Last Refuel, or one
 * "No sensor" tile. A vehicle that is not transmitting, or a sensor without a reading, shows No data (the design's rule).
 */
function fuelTiles(f: Fuel | undefined, live: boolean): BackTile[] {
  if (!f) return [];
  if (!f.hasSensor)
    return [
      {
        category: 'fuel',
        label: 'Fuel Sensor',
        value: 'No sensor',
        tone: 'na',
        status: 'Not fitted',
        title: 'No fuel sensor fitted on this vehicle',
      },
    ];
  const tile = (label: string, ok: boolean | 'nodata', value: string, okText: string, badText: string): BackTile => {
    const nd = !live || ok === 'nodata';
    const shown = nd ? 'No data' : value;
    return {
      category: 'fuel',
      label,
      value: shown,
      tone: nd ? 'na' : ok ? 'ok' : 'bad',
      status: nd ? 'No data' : ok ? okText : badText,
      title: `${label}: ${shown}`,
    };
  };
  const level = f.noData || f.offline ? 'nodata' : f.tone !== 'red';
  return [
    tile('Fuel Level', level, f.levelText, f.status, f.status),
    tile('Used Today', f.noData ? 'nodata' : true, `${f.consumed} L`, 'Today', 'Today'),
    tile(
      'Fuel Sensor',
      f.offline ? false : f.noData ? 'nodata' : f.calibration === 'Calibrated',
      f.offline ? 'Offline' : f.calibration,
      'OK',
      f.offline ? 'Offline' : 'Check',
    ),
    tile('Last Refuel', f.noData ? 'nodata' : true, f.lastRefuel.time, `+${f.lastRefuel.litres} L`, ''),
  ];
}

export function backTiles(
  v: Pick<GridVehicle, 'sensors' | 'engine' | 'seatbelt' | 'fuel' | 'status'>,
): BackTile[] {
  const groups: Record<BackCategory, BackTile[]> = { temp: [], bt: [], hum: [], load: [], fuel: [], other: [] };
  groups.fuel = fuelTiles(v.fuel, v.status !== 'No Transmit' && v.status !== 'Yet to Transmit');
  for (const s of v.sensors) {
    const name = String(s.name ?? '').trim();
    if (EXCLUDE.test(name)) continue;
    const source = String(s.source ?? '');
    const range = s.range == null ? '' : String(s.range).replace(/^Range\s*/, '');
    const value = s.value == null || s.value === '' ? '—' : String(s.value);
    const [tone, status] = fsStatus(value, range);
    groups[categoryOf(name, source)].push({
      category: categoryOf(name, source),
      label: source && source.toLowerCase() !== name.toLowerCase() ? source : name,
      value,
      tone,
      status,
      title: name + (source ? ` · ${source}` : '') + (range ? ` · Range ${range}` : ''),
    });
  }
  groups.temp = groups.temp.slice(0, 4);
  groups.bt = groups.bt.slice(0, 4);
  for (const [label, value] of [
    ['Engine', v.engine],
    ['Seatbelt', v.seatbelt],
  ] as const) {
    const [tone, status] = inputStatus(value);
    groups.other.push({ category: 'other', label, value, tone, status, title: `${label}: ${value}` });
  }
  return BACK_CATEGORIES.flatMap(([k]) => groups[k]);
}
