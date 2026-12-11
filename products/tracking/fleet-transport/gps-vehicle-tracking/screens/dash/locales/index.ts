// Dashboard texts (namespace 'vts-dash'; the Fuel tab adds its keys under `fuel`, dash/fuel/locales).
// Call the helpers at render time, never at module load.
import { activeLanguage, addTranslations, tr } from '@iotify/ui';
import { en } from './en';
import { ar } from './ar';

export const NS = 'vts-dash';

addTranslations(NS, en, ar);

type Opts = Parameters<typeof tr>[2];
/** A Dashboard text outside components. */
export const dt = (key: string, opts?: Opts) => tr(NS, key, opts);
export const isRtl = () => activeLanguage() === 'ar';

/** "Small truck covered" → "smallTruckCovered" (keys of the value maps). */
const vk = (v: string) =>
  v
    .replace(/[^A-Za-z0-9]+(.)?/g, (_, c: string | undefined) => (c ? c.toUpperCase() : ''))
    .replace(/^./, (c) => c.toLowerCase());
/** A vehicle type label (catalogue value, stored / compared in English) in the language shown. */
export const vehicleTypeText = (v: string) =>
  v ? dt('vehicleType.' + vk(v), { defaultValue: v }) : v;
