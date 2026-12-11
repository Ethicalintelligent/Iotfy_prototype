// Dashboard › Fuel tab texts: registered in the Dashboard's namespace 'vts-dash', all under the key
// `fuel` (the rest of the Dashboard registers its own keys in dash/locales). Call the helpers at
// render time, never at module load.
import { activeLanguage, addTranslations, tr } from '@iotify/ui';
import { monthShort } from '../../../shared/time';
import { en } from './en';
import { ar } from './ar';

export const NS = 'vts-dash';

addTranslations(NS, en, ar);

type Opts = Parameters<typeof tr>[2];
/** A Fuel tab text: `ft('kpi.today')` reads `fuel.kpi.today`. */
export const ft = (key: string, opts?: Opts) => tr(NS, 'fuel.' + key, opts);

/** "Needs calibration" → "needsCalibration" (keys of the value maps). */
const vk = (v: string) =>
  v
    .replace(/[^A-Za-z0-9]+(.)?/g, (_, c: string | undefined) => (c ? c.toUpperCase() : ''))
    .replace(/^./, (c) => c.toLowerCase());
/** A stored / compared value shown in the language on screen (falls back to the value itself). */
export const fv = (v: string) => (v ? ft('val.' + vk(v), { defaultValue: v }) : v);

const ar_ = () => activeLanguage() === 'ar';
/** True while Arabic is shown. */
export const isAr = ar_;
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MON_RE = new RegExp(`\\b(${MON.join('|')})\\b`, 'g');
/** "09 Dec 2026" (shared/fuel.ts `dayStr`) with the month in the language shown. */
export const locDate = (s: string) =>
  ar_() ? s.replace(MON_RE, (m) => monthShort(MON.indexOf(m) + 1)) : s;
/** "07:30 AM" (shared/fuel.ts `hhmm`) with AM / PM in the language shown. */
export const locTime = (s: string) =>
  ar_() ? s.replace(/\bAM\b/g, 'ص').replace(/\bPM\b/g, 'م') : s;
/** "Monday" (English, as before) / "الاثنين". */
export const weekdayLong = (d: Date) =>
  d.toLocaleDateString(ar_() ? 'ar-SA-u-ca-gregory' : 'en-GB', { weekday: 'long' });
/** A short weekday tab label: "Mon" / the whole Arabic name (Arabic has no 3-letter form). */
export const weekdayShort = (d: Date) => (ar_() ? weekdayLong(d) : weekdayLong(d).slice(0, 3));
/** "09 Dec" (en-GB, as before) / "09 ديسمبر". */
export const dayMonth = (d: Date) =>
  ar_()
    ? `${String(d.getDate()).padStart(2, '0')} ${monthShort(d.getMonth() + 1)}`
    : d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short' });
/** Date and time together. */
export const locDT = (s: string) => locTime(locDate(s));
/** Units in the language shown: litres ("L" / "لتر"), km. */
export const uL = () => ft('unit.l');
export const uKm = () => ft('unit.km');
/** "3 vehicles" / "1 vehicle". */
export const vehN = (n: number) => ft(n === 1 ? 'n.vehicle' : 'n.vehicles', { n });
/** An event type's name (model.ts `T`), in the language shown. */
export const evName = (k: string, en: string) => ft('ev.' + k, { defaultValue: en });
