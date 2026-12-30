// Grid View's texts (namespace 'vts-grid') and the helpers that show stored English values in the
// language on screen. Call every helper at render time (never at module load).
import { activeLanguage, addTranslations, tr } from '@iotify/ui';

import { en } from './en';
import { ar } from './ar';
import { VEHICLE_TYPES } from '../vehicleTypes';

type TOptions = Parameters<typeof tr>[2];

export const NS = 'vts-grid';
addTranslations(NS, en, ar);

/** A Grid View text outside components (render time). */
export const gt = (key: string, opts?: TOptions) => tr(NS, key, opts);

const ar_ = () => activeLanguage() === 'ar';

/** Stored English value → its key under `value.` (demo values on the cards, filters). */
const VALUE_KEY: Record<string, string> = {
  Available: 'available',
  'Strong signal': 'strongSignalOnly',
  'Weak signal': 'weakSignalOnly',
  'No signal': 'noSignalOnly',
  'Not available': 'notAvailable',
  'No data': 'noData',
  Connected: 'connected',
  Disconnected: 'disconnected',
  On: 'on',
  Off: 'off',
  Fastened: 'fastened',
  Unfastened: 'unfastened',
  Closed: 'closed',
  Open: 'open',
  'Not configured': 'notConfigured',
  'Very High': 'veryHigh',
  High: 'high',
  Medium: 'medium',
  Low: 'low',
  Operational: 'operational',
  Maintenance: 'maintenance',
  'Not reported': 'notReported',
  'No sensor': 'noSensor',
  'No report yet': 'noReportYet',
  'Last report just now': 'lastReportNow',
};

/**
 * A demo / stored value as shown ("Strong signal (4/5)", "6 satellites", "Connected · 12.6 V", "On"…).
 * English: the value unchanged. Unknown values (names, places, numbers) are returned as they are.
 */
export function valueText(v: string | null | undefined): string {
  const s = v == null ? '' : String(v);
  if (!ar_() || !s) return s;
  if (s.includes(' · ')) return s.split(' · ').map(valueText).join(' · ');
  const key = VALUE_KEY[s];
  if (key) return gt('value.' + key);
  let m = /^(Strong|Weak|No) signal \((\d\/\d)\)$/.exec(s);
  if (m) return gt(m[1] === 'Strong' ? 'value.strongSignal' : m[1] === 'Weak' ? 'value.weakSignal' : 'value.noSignal', { n: m[2] });
  m = /^(\d+) satellites$/.exec(s);
  if (m) return gt('value.satellites', { n: m[1] });
  m = /^Last report (.+) ago$/.exec(s);
  if (m) return gt('value.lastReportAgo', { n: unitText(m[1]!) });
  return unitText(s);
}

/** Units inside a figure ("82 km/h", "12,345 km", "1 d", "2 min", "40 L") in the language shown. */
export function unitText(s: string | null | undefined): string {
  const t = s == null ? '' : String(s);
  if (!ar_() || !t) return t;
  return t
    .replace(/(\d)\s?km\/h\b/g, '$1 كم/س')
    .replace(/(\d)\s?km\/L\b/g, '$1 كم/لتر')
    .replace(/(\d)\s?km\b/g, '$1 كم')
    .replace(/(\d)\s?min\b/g, '$1 د')
    .replace(/(\d)\s?h\b/g, '$1 س')
    .replace(/(\d)\s?d\b/g, '$1 ي')
    .replace(/(\d)\s?m\b/g, '$1 م')
    .replace(/(\d)\s?L\b/g, '$1 لتر');
}

const SENSOR_KEY: Record<string, string> = {
  Temperature: 'temperature',
  'Bluetooth temp.': 'bluetoothTemp',
  Humidity: 'humidity',
  'Load sensor': 'loadSensor',
  Load: 'load',
  'Load weight': 'loadWeight',
  // 29 Dec 2026 (P-0152): the probes of a multi-probe vehicle
  'Probe 1': 'probe1',
  'Probe 2': 'probe2',
  'Probe 3': 'probe3',
  'Probe 4': 'probe4',
};
/** A sensor name / source from the demo records (Temp 1, BT 1… stay as they are). */
export const sensorText = (s: string) => (SENSOR_KEY[s] ? gt('sensor.' + SENSOR_KEY[s]) : s);

/** A vehicle type label (Neon / vehicleTypes.ts) in the language shown; unknown labels unchanged. */
export function vtypeText(label: string | null | undefined): string {
  const s = label == null ? '' : String(label);
  const t = VEHICLE_TYPES.find((x) => x.label === s);
  return t ? gt('vtype.' + t.id, { defaultValue: s }) : s;
}
