// Map View's texts (namespace 'vts-map'), registered at module load. Also used by the Vehicle Filters panel that
// Grid View borrows (FilterPanel / FilterExtras) and the Nearby dialog Centralized Tracking borrows.
import { addTranslations, tr } from '@iotify/ui';
import { en } from './en';
import { ar } from './ar';

export const NS = 'vts-map';
addTranslations(NS, en, ar);

/** English text → key, for texts the pages pass in (filter labels, options, section titles, vehicle categories). */
const REV = new Map<string, string>();
for (const [k, v] of Object.entries(en.words)) REV.set(v, `words.${k}`);
for (const [k, v] of Object.entries(en.category)) REV.set(v, `category.${k}`);
for (const [k, v] of Object.entries(en.layer)) REV.set(v, `layer.${k}`);

/**
 * A filter / category text in the language on screen: known English texts are translated, anything else (names,
 * plates, data) comes back unchanged. Call at render time.
 */
export const word = (s: string): string => {
  const k = REV.get(s);
  return k ? tr(NS, k) : s;
};

/** Fuel status words from the shared fuel data ("Low fuel", "Normal"…), translated where shown. */
export const fuelStatusText = (s: string): string => tr(NS, `fuel.status.${s}`, { defaultValue: s });
