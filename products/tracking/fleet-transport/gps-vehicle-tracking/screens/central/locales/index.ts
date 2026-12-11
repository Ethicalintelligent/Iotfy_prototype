// Centralized Tracking's texts (namespace 'vts-central'), registered once at module load, and small
// helpers for the page's units and status names (all read at render time).
import { activeLanguage, addTranslations, tr } from '@iotify/ui';
import { ar } from './ar';
import { en } from './en';

export const NS = 'vts-central';
addTranslations(NS, en, ar);

/** A text of this page (render time). */
export const ct = (key: string, opts?: Parameters<typeof tr>[2]): string => tr(NS, key, opts);

/** "12.4 km" / "12.4 كم" */
export const kmText = (n: number | string) => ct('unit.km', { n });
/** "45 km/h" / "45 كم/س" */
export const kmhText = (n: number | string) => ct('unit.kmh', { n });
/** "15 min" / "15 د" */
export const minText = (n: number | string) => ct('unit.min', { n });

/** A status id (moving, stopped, idle, overspeed, towed, offline, never; marker words running,
 *  notrans, ytt, stop) as the page shows it; unknown ids come back as given. */
export const statusText = (id: string, fallback?: string) =>
  ct(`status.${id}`, { defaultValue: fallback ?? id });
/** A status shown by its English label (Running, No transmit…): back to the language shown. */
export const statusLabelText = (label: string) => {
  const id: Record<string, string> = {
    running: 'running',
    stopped: 'stopped',
    idle: 'idle',
    overspeed: 'overspeed',
    towed: 'towed',
    'no transmit': 'offline',
    'yet to transmit': 'never',
  };
  const k = id[label.trim().toLowerCase()];
  return k ? statusText(k) : label;
};

/** "09:05 AM" → "09:05 ص" in Arabic (English unchanged). */
export const ampm = (text: string) =>
  activeLanguage() === 'ar'
    ? text.replace(/\bAM\b/g, ct('unit.am')).replace(/\bPM\b/g, ct('unit.pm'))
    : text;
