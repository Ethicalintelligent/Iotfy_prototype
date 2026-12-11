// Tracking (Live Track and Track History) texts in English and Arabic: namespace 'vts-tracking'.
// Every helper reads the language at render time (call them while rendering, never at module load).
import { activeLanguage, addTranslations, tr } from '@iotify/ui';
type TOptions = Parameters<typeof tr>[2];
import { en } from './en';
import { ar } from './ar';

export const NS = 'vts-tracking';

addTranslations(NS, en, ar);

/** A text of this namespace in the language shown. */
export const T = (key: string, opts?: TOptions): string => tr(NS, key, opts);

/** A text of this namespace, or `fallback` (as it comes) when there is none. */
export const Tor = (key: string, fallback: string): string => tr(NS, key, { defaultValue: fallback });

/** True while the page is shown right to left (Arabic). */
export const isRtl = () => activeLanguage() === 'ar';

/** "08:15 AM" → "08:15 ص" in Arabic; unchanged in English. */
export const ampm = (s: string): string =>
  isRtl() ? s.replace(/\bAM\b/g, 'ص').replace(/\bPM\b/g, 'م') : s;

/** "97.5 km" / "97.5 كم". */
export const km = (v: string | number): string => T('units.km', { v });
/** "64 km/h" / "64 كم/س". */
export const kmh = (v: string | number): string => T('units.kmh', { v });
/** "1h 07m" / "1س 07د". */
export const hm = (h: string | number, m: string | number): string => T('units.hm', { h, m });

/** Stored option values shown in the language on screen (the values themselves never change). */
const VAL_KEYS: Record<string, string> = {
  On: 'on',
  Off: 'off',
  'Not reported': 'notReported',
  Temperature: 'temperature',
  Load: 'load',
  Door: 'door',
  AC: 'ac',
  'Stationary (0 km/h)': 'still',
  '1–40 km/h': 'slow',
  '40–80 km/h': 'mid',
  '80+ km/h': 'fast',
  Fastened: 'fastened',
  Unfastened: 'unfastened',
  Open: 'open',
  Closed: 'closed',
  'Not configured': 'notConfigured',
};
export const val = (v: string): string => {
  const k = VAL_KEYS[v];
  return k ? T('vals.' + k) : v;
};
