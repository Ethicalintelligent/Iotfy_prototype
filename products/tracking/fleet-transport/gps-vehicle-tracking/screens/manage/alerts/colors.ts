// One colour per alert type (gradient start and end), shared by Manage › Alert Configuration (its alert
// tiles) and the Alerts page (the alert name and icon in Live Alerts), so an alert looks the same on both
// (Jameel's bug sheet #76, #78, 16 Dec 2026).
import { ALERT_DATA } from './alertData';
import { FUEL_ALERTS } from './fuelAlerts';
import { TEMP_ALERTS } from './tempAlerts';

/**
 * Bug #78: Seatbelt had the grey of "not available" (#5D6B80 → #8B97A8), so it looked disabled.
 * It now has its own clear colour (indigo), not used by any other alert type.
 */
const OWN: Record<string, readonly [string, string]> = {
  SEATBELT: ['#4338CA', '#818CF8'],
};

/** Alert Configuration's colours by its alert code. */
export const ALERT_COLORS: Record<string, readonly string[]> = {
  ...(ALERT_DATA.SK as unknown as Record<string, string[]>),
  ...Object.fromEntries(FUEL_ALERTS.map((a) => [a.code, [...a.colors]])),
  // Temperature Monitoring alerts (merge of dev/jameel, 23 Dec 2026: main had them in AlertConfigModule)
  ...Object.fromEntries(TEMP_ALERTS.map((a) => [a.code, [...a.colors]])),
  ...OWN,
};

const luminance = (hex: string) => {
  const n = parseInt(hex.replace('#', ''), 16);
  return 0.2126 * ((n >> 16) & 255) + 0.7152 * ((n >> 8) & 255) + 0.0722 * (n & 255);
};
/** The pair with its darker colour first (the tiles' gradient start). */
export const darkFirst = ([a, b]: readonly string[]): [string, string] =>
  luminance(a!) <= luminance(b!) ? [a!, b!] : [b!, a!];

/** The Alerts page's type ids that Alert Configuration calls by another code. */
const PAGE_TO_CONFIG: Record<string, string> = {
  OPERATION_TIME: 'UNAUTHORIZED_USE',
  FUEL_FILLING: 'FUEL_FILL',
  FUEL_MAX_THRESHOLD: 'FUEL_MAX',
  FUEL_MIN_THRESHOLD: 'FUEL_MIN',
  FUEL_SENSOR_OFFLINE: 'FUEL_SENSOR_DISCONNECTED',
  TEMPERATURE_1: 'TEMP_1',
  TEMPERATURE_2: 'TEMP_2',
  TEMPERATURE_3: 'TEMP_3',
  TEMPERATURE_4: 'TEMP_4',
  BT_TEMPERATURE_1: 'BT_TEMP_1',
  BT_TEMPERATURE_2: 'BT_TEMP_2',
  BT_TEMPERATURE_3: 'BT_TEMP_3',
  BT_TEMPERATURE_4: 'BT_TEMP_4',
};

/** Alert Configuration's code for an Alerts page type id. */
export const configCode = (type: string): string => PAGE_TO_CONFIG[type] ?? type;

/**
 * Alert Configuration's colours (dark first) for an Alerts page type id, or null for a type Alert
 * Configuration does not set up (geofence entry / exit, harsh cornering…), which keep the page's own tone.
 */
export function alertColors(type: string): [string, string] | null {
  const c = ALERT_COLORS[configCode(type)];
  return c ? darkFirst(c) : null;
}
