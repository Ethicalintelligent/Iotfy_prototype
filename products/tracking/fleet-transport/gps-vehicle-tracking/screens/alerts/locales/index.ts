// Alerts texts (namespace 'vts-alerts'), registered at module load, and helpers that translate the page's stored /
// generated values where they are shown (alert type names, descriptions, places). Values stay English in the data.
import { activeLanguage, addTranslations, tr } from '@iotify/ui';
import { fuelAlertShown } from '../../shared/fuelAlertText';
import { en } from './en';
import { ar } from './ar';

export const NS = 'vts-alerts';
addTranslations(NS, en, ar);

const isAr = () => activeLanguage() === 'ar';
const TYPE_IDS = new Set(Object.keys(en.type));
const ABOUT_IDS = new Set(Object.keys(en.about));

/** An alert type's name in the language shown (English: the label as given; unknown types unchanged). */
export function typeText(id: string, label: string): string {
  return isAr() && TYPE_IDS.has(id) ? tr(NS, `type.${id}`) : label;
}

/** What an alert type means (the alert card's line); English: as given. */
export function aboutText(id: string, about: string): string {
  return isAr() && ABOUT_IDS.has(id) && about ? tr(NS, `about.${id}`) : about;
}

/** The demo descriptions (alerts/demo.ts and alerts/fuel.ts) and their parts, by pattern. */
const PATTERNS: [RegExp, (m: RegExpExecArray) => string][] = [
  [/^(\d+) km\/h in a (\d+) km\/h limit$/, (m) => tr(NS, 'desc.overspeed', { v: m[1], limit: m[2] })],
  [/^Engine on, not moving for (\d+) min$/, (m) => tr(NS, 'desc.idle', { n: m[1] })],
  [
    /^Entered (.+) \((Preferred|Restricted|General) zone\)$/,
    (m) => tr(NS, 'desc.enteredZone', { name: m[1], zone: tr(NS, `zone.${m[2]}`) }),
  ],
  [
    /^Left (.+) \((Preferred|Restricted|General) zone\)$/,
    (m) => tr(NS, 'desc.leftZone', { name: m[1], zone: tr(NS, `zone.${m[2]}`) }),
  ],
  [/^Entered (.+)$/, (m) => tr(NS, 'desc.entered', { name: m[1] })],
  [/^Left (.+)$/, (m) => tr(NS, 'desc.left', { name: m[1] })],
  [/^External power disconnected$/, () => tr(NS, 'desc.powerCut')],
  [/^No report for (\d+) h$/, (m) => tr(NS, 'desc.noReport', { n: m[1] })],
  [
    /^\+([\d.,]+) L filled · (\d+)% → (\d+)%$/,
    (m) => tr(NS, 'desc.filledLevels', { l: m[1], b: m[2], a: m[3] }),
  ],
  [/^\+([\d.,]+) L filled$/, (m) => tr(NS, 'desc.filled', { l: m[1] })],
  [/^Level (\d+)%, above the 95% maximum$/, (m) => tr(NS, 'desc.aboveMax', { a: m[1] })],
  [
    /^−([\d.,]+) L sudden drop · (\d+)% → (\d+)%$/,
    (m) => tr(NS, 'desc.dropLevels', { l: m[1], b: m[2], a: m[3] }),
  ],
  [/^−([\d.,]+) L sudden drop$/, (m) => tr(NS, 'desc.drop', { l: m[1] })],
  [
    /^Level flat at (\d+)% below the (\d+)% threshold since (.+) \(([\d.]+) h\)$/,
    (m) => tr(NS, 'desc.flat', { a: m[1], t: m[2], since: m[3], h: m[4] }),
  ],
  [
    /^Level (\d+)% \(([\d.,]+) L\), below the (\d+)% threshold$/,
    (m) => tr(NS, 'desc.low', { a: m[1], l: m[2], t: m[3] }),
  ],
  [
    /^([\d.]+) km\/L against the ([\d.]+) km\/L target · \+([\d.,]+) L over$/,
    (m) => tr(NS, 'desc.highUse', { k: m[1], target: m[2], l: m[3] }),
  ],
  [
    /^No fuel reading since (\S+) · last level (\d+)%$/,
    (m) => tr(NS, 'desc.noReading', { time: m[1], p: m[2] }),
  ],
];

/** A demo alert description in the language shown (English unchanged; unknown texts unchanged). */
export function descText(s: string): string {
  if (!isAr() || !s) return s;
  // fuel alert descriptions (shared/fuelAlertText.ts, fuel bug sheet row 14)
  const fuel = fuelAlertShown(s);
  if (fuel) return fuel;
  for (const [re, fn] of PATTERNS) {
    const m = re.exec(s);
    if (m) return fn(m);
  }
  return s;
}

/** The demo place names the fuel alerts use when there is no address. */
export function placeText(s: string): string {
  if (!isAr()) return s;
  return s === 'Last known position'
    ? tr(NS, 'place.lastKnown')
    : s === 'Refuel station'
      ? tr(NS, 'place.refuelStation')
      : s;
}

/** A map layer's name in the language shown. */
const LAYER_KEY = new Map(Object.entries(en.layer).map(([k, v]) => [v, k]));
export function layerText(name: string): string {
  const k = LAYER_KEY.get(name);
  return k ? tr(NS, `layer.${k}`) : name;
}

/** Units inside a figure ("42 L", "12 km") in the language shown. */
export function litresText(s: string): string {
  return isAr() ? s.replace(/(\d) L\b/g, '$1 لتر') : s;
}
