// Grid View popups' texts (namespace 'vts-grid-popups'): Vehicle Details, Fuel Details, Live Monitor /
// Track History, Nearby Vehicles, Vehicle Report, Immobilizer and Settings (also opened from Map View
// and Centralized Tracking). Helpers translate at render time.
import { activeLanguage, addTranslations, tr } from '@iotify/ui';
import { en } from './en';
import { ar } from './ar';

type TOptions = Parameters<typeof tr>[2];

export const NS = 'vts-grid-popups';
addTranslations(NS, en, ar);

/** A popup text outside components (render time). */
export const pt = (key: string, opts?: TOptions) => tr(NS, key, opts);

export const isArabic = () => activeLanguage() === 'ar';

/** A duration "1 h 05 m" in the language shown ("1 س 05 د"). */
export const hmText = (s: string) => (isArabic() ? s.replace(/(\d+) h (\d+) m/, '$1 س $2 د') : s);
