// Vehicle status names in the language shown (namespace 'vts-shared', `status.*`). Every page shows the same
// statuses; the stored / compared values stay English, so translate only where the text is rendered:
// `statusLabel('Yet to Transmit')` → "Yet to Transmit" in English (unchanged), "لم يُرسل بعد" in Arabic.
import { activeLanguage, tr } from '@iotify/ui';
import { NS } from './locales';

/** The `status.*` keys of 'vts-shared'. */
export type StatusKey =
  | 'all'
  | 'running'
  | 'idle'
  | 'stopped'
  | 'overspeed'
  | 'towed'
  | 'noTransmit'
  | 'yetToTransmit'
  | 'notAssigned'
  | 'inactive'
  | 'offline'
  | 'parked'
  | 'moving';

const ALIASES: Record<string, StatusKey> = {
  all: 'all',
  running: 'running',
  idle: 'idle',
  stopped: 'stopped',
  stop: 'stopped',
  overspeed: 'overspeed',
  'over speed': 'overspeed',
  over: 'overspeed',
  towed: 'towed',
  'no transmit': 'noTransmit',
  'no transmission': 'noTransmit',
  'no trans': 'noTransmit',
  notrans: 'noTransmit',
  notransmit: 'noTransmit',
  'yet to transmit': 'yetToTransmit',
  ytt: 'yetToTransmit',
  yettotransmit: 'yetToTransmit',
  'not assigned': 'notAssigned',
  notassigned: 'notAssigned',
  unassigned: 'notAssigned',
  inactive: 'inactive',
  offline: 'offline',
  parked: 'parked',
  moving: 'moving',
};

/** The status key of a stored / displayed status value (any case, short ids like 'notrans' / 'ytt' too), or null. */
export function statusKey(value: string | null | undefined): StatusKey | null {
  if (!value) return null;
  return ALIASES[value.trim().toLowerCase().replace(/[_-]+/g, ' ')] ?? null;
}

/**
 * A status value as shown in the language on screen. English: the value exactly as given (its own
 * capitalisation); Arabic: the translated name; unknown values come back unchanged. Call at render time.
 */
export function statusLabel(value: string | null | undefined): string {
  const v = value ?? '';
  if (activeLanguage() !== 'ar') return v;
  const key = statusKey(v);
  return key ? tr(NS, `status.${key}`) : v;
}

const VTYPE: Record<string, string> = {
  truck: 'truck', car: 'car', van: 'van', bus: 'bus', pickup: 'pickup', trailer: 'trailer', bike: 'bike',
  heavy: 'heavy', medium: 'medium', light: 'light',
  'heavy duty': 'heavyDuty', 'medium duty': 'mediumDuty', 'light duty': 'lightDuty',
};

/** A vehicle type / class value (stored in English: Truck, Heavy, Light Duty…) as shown; English and unknown values unchanged. */
export function vehicleTypeLabel(value: string | null | undefined): string {
  const v = value ?? '';
  if (activeLanguage() !== 'ar') return v;
  const key = VTYPE[v.trim().toLowerCase().replace(/[_-]+/g, ' ')];
  return key ? tr(NS, `vtype.${key}`) : v;
}

/** The namespace, for `useT(SHARED_NS)` / `tr(SHARED_NS, …)` elsewhere. */
export { NS as SHARED_NS };
