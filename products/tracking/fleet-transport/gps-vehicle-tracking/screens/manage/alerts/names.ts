// One name (and short description) per alert code, shared by every page that shows an alert: Grid
// View › Vehicle Details › Today's Alerts, the Alerts page, Alert Configuration and the reports
// (P-0064, Jameel's bug sheet S.No 85). Next to `colors.ts`, which gives the same alerts their colours.
// A name is never built from the code ("DOOR_OPEN_BACK" → "Door open back") and the raw code is never
// shown: an unknown code reads "Alert" and writes a console warning.
import { activeLanguage } from '@iotify/ui';
import { ALERT_DATA } from './alertData';
import { FUEL_ALERTS } from './fuelAlerts';
import { catText } from './locales';
import { configCode } from './colors';

interface Named {
  en: string;
  ar: string;
  /** The short description shown under the name (e.g. Today's Alerts), if any. */
  descEn?: string;
  descAr?: string;
}

/**
 * Names the pages disagreed on, fixed here once. The saved alert type (`gps.alert_configs.alert_type`,
 * the catalogue label) is not changed: only what is shown.
 */
export const ALERT_NAMES: Record<string, Named> = {
  DOOR_OPEN: { en: 'Door open', ar: 'باب مفتوح' },
  DOOR_OPEN_BACK: {
    en: 'Door back',
    ar: 'الباب الخلفي',
    descEn: 'Rear door was not closed after the engine started.',
    descAr: 'لم يُغلق الباب الخلفي بعد تشغيل المحرك.',
  },
  // Not set up in Alert Configuration, so not in its catalogue; the Alerts page's names.
  GEOFENCE_ENTER: { en: 'Geofence entry', ar: 'دخول السياج الجغرافي' },
  GEOFENCE_EXIT: { en: 'Geofence exit', ar: 'الخروج من السياج الجغرافي' },
};

type Look = { name?: string };
const CATALOGUE: Record<string, string> = {
  ...Object.fromEntries(
    (ALERT_DATA.types as unknown as { code: string; label: string }[]).map((t) => [t.code, t.label]),
  ),
  ...Object.fromEntries(
    Object.entries(ALERT_DATA.TK as unknown as Record<string, Look>)
      .filter(([, l]) => !!l.name)
      .map(([code, l]) => [code, l.name!]),
  ),
  ...Object.fromEntries(FUEL_ALERTS.map((a) => [a.code, a.name])),
};

/** Sentence case (capitalization standard, 10 Dec 2026); acronyms (SOS, BT) kept. */
const sentence = (s: string) =>
  s
    .split(' ')
    .map((w, i) =>
      w.length > 1 && w === w.toUpperCase()
        ? w
        : i === 0
          ? w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()
          : w.toLowerCase(),
    )
    .join(' ');

/** The shared English name of an alert code (Alerts page ids are mapped to their configuration code), or null. */
export function alertNameEn(code: string): string | null {
  const c = configCode(code);
  const own = ALERT_NAMES[code] ?? ALERT_NAMES[c];
  if (own) return own.en;
  const cat = CATALOGUE[code] ?? CATALOGUE[c];
  return cat ? sentence(cat) : null;
}

const warned = new Set<string>();
/** The alert's name in the language shown; an unknown code reads "Alert" (P-0064 rule 3). */
export function alertName(code: string): string {
  const c = configCode(code);
  const own = ALERT_NAMES[code] ?? ALERT_NAMES[c];
  const ar = activeLanguage() === 'ar';
  if (own) return ar ? own.ar : own.en;
  const cat = CATALOGUE[code] ?? CATALOGUE[c];
  if (cat) return ar ? catText(cat) : sentence(cat);
  if (!warned.has(code)) {
    warned.add(code);
    console.warn(`[alerts] No name for alert code "${code}"; showing "Alert".`);
  }
  return ar ? 'تنبيه' : 'Alert';
}

/** The alert's short description in the language shown, or null (then no subtitle is shown). */
export function alertDescription(code: string): string | null {
  const own = ALERT_NAMES[code] ?? ALERT_NAMES[configCode(code)];
  if (!own?.descEn) return null;
  return activeLanguage() === 'ar' ? (own.descAr ?? own.descEn) : own.descEn;
}
