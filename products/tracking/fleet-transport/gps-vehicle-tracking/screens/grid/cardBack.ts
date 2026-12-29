// Back of the Grid View card (IT-0055, 2 Dec 2026, Heeba's approved prototype): only the vehicle's own
// eligible sensors, grouped Temperature (max 4), Bluetooth (max 4), Humidity, Load, Other. GPS, GSM,
// internal / external battery or power, AC and the doors are never shown here (they stay on the front).
// Readings come from the vehicle's record (the same one the front and the Sensors popup use); Engine
// and Seatbelt come from the card's own inputs.
import { fuelStatusLabel, litres2, type Fuel } from '../shared/fuel';
import type { GridVehicle } from './model';
import { gt, sensorText, valueText } from './locales';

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

/** In range / Out of range from the range, Reporting without a range, No reading without a digit (texts in the language shown). */
export function fsStatus(value: string, range: string | null): [BackTone, string] {
  const text = String(value ?? '');
  if (!/\d/.test(text)) return ['na', gt('back.noReading')];
  const v = parseFloat(text.replace(/,/g, ''));
  const m = /(-?[\d.,]+)\s*[–-]\s*(-?[\d.,]+)/.exec(String(range ?? '').replace(/,/g, ''));
  if (!m || Number.isNaN(v)) return ['ok', gt('back.reporting')];
  const lo = parseFloat(m[1] ?? '');
  const hi = parseFloat(m[2] ?? '');
  return v < lo || v > hi ? ['bad', gt('back.outOfRange')] : ['ok', gt('back.inRange')];
}

function inputStatus(value: string): [BackTone, string] {
  if (/not configured|n\/c|no data/i.test(value)) return ['na', gt('back.noData')];
  if (/unfastened/i.test(value)) return ['bad', gt('back.alert')];
  if (/^off$/i.test(value.trim())) return ['off', gt('back.off')];
  return ['ok', gt('back.ok')];
}

function categoryOf(name: string, source: string): BackCategory {
  const n = name.toLowerCase();
  if (/^bt\s*\d/i.test(source) && /temp/.test(n)) return 'bt';
  if (/temp/.test(n)) return 'temp';
  if (/humid/.test(n)) return 'hum';
  if (/load/.test(n)) return 'load';
  return 'other';
}

const calibrationText = (c: string) =>
  c === 'Calibrated' ? gt('back.calibrated') : c === 'Not Calibrated' ? gt('back.notCalibrated') : c;

/** The back's tiles in display order (texts in the language shown: call at render time). */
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
        label: gt('back.fuelSensor'),
        value: gt('back.noSensor'),
        tone: 'na',
        status: gt('back.notFitted'),
        title: gt('back.noFuelSensor'),
      },
    ];
  const tile = (label: string, ok: boolean | 'nodata', value: string, okText: string, badText: string): BackTile => {
    const nd = !live || ok === 'nodata';
    const shown = nd ? gt('back.noData') : value;
    return {
      category: 'fuel',
      label,
      value: shown,
      tone: nd ? 'na' : ok ? 'ok' : 'bad',
      status: nd ? gt('back.noData') : ok ? okText : badText,
      title: `${label}: ${shown}`,
    };
  };
  const level = f.noData || f.offline ? 'nodata' : f.tone !== 'red';
  return [
    tile(gt('back.fuelLevel'), level, valueText(f.levelText), fuelStatusLabel(f.status), fuelStatusLabel(f.status)),
    tile(gt('back.usedToday'), f.noData ? 'nodata' : true, gt('fuel.litres', { n: litres2(f.consumed) }), gt('back.today'), gt('back.today')),
    tile(
      gt('back.fuelSensor'),
      f.offline ? false : f.noData ? 'nodata' : f.calibration === 'Calibrated',
      f.offline ? gt('back.offline') : calibrationText(f.calibration),
      gt('back.ok'),
      f.offline ? gt('back.offline') : gt('back.check'),
    ),
    tile(gt('back.lastRefuel'), f.noData ? 'nodata' : true, f.lastRefuel.time, '+' + gt('fuel.litres', { n: litres2(f.lastRefuel.litres) }), ''),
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
      label: sensorText(source && source.toLowerCase() !== name.toLowerCase() ? source : name),
      value,
      tone,
      status,
      title: sensorText(name) + (source ? ` · ${sensorText(source)}` : '') + (range ? ` · ${gt('label.range', { r: range })}` : ''),
    });
  }
  groups.temp = groups.temp.slice(0, 4);
  groups.bt = groups.bt.slice(0, 4);
  for (const [key, value] of [
    ['engine', v.engine],
    ['seatbelt', v.seatbelt],
  ] as const) {
    const [tone, status] = inputStatus(value);
    const label = gt('label.' + key);
    const shown = valueText(value);
    groups.other.push({ category: 'other', label, value: shown, tone, status, title: `${label}: ${shown}` });
  }
  return BACK_CATEGORIES.flatMap(([k]) => groups[k]);
}
