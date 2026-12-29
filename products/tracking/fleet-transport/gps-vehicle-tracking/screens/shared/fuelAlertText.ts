// The fuel alert descriptions (25 Dec 2026, fuel bug sheet row 14): one wording, built here, for the Alerts
// page, the Dashboard's Today Fuel Alerts and Grid View's Fuel Details "Today Alerts". Levels and thresholds
// are shown in litres and % of the tank, percentages as whole numbers ("31%"), thresholds are the vehicle's
// own (shared/fuel.ts: Fuel Min / Max Threshold rules, Fuel Drain's Minimum fuel level).
//
//   Fuel Filling             {X} L filled · level {A} L → {B} L ({a}% → {b}%)
//   Fuel Theft               {X} L lost while the vehicle was stopped · level {A} L → {B} L ({a}% → {b}%)
//   Fuel Drain               Fuel level {X} L ({x}%) has stayed below the drain level of {Y} L for {N} min
//   Fuel Min Threshold       Fuel level low: {X} L ({x}%), below the minimum of {Y} L ({y}%)
//   Fuel Max Threshold       Fuel level {X} L ({x}%) is above the maximum of {Y} L ({y}%)
//   Fuel Sensor Disconnected No valid reading from the fuel sensor. Last level {X} L ({x}%). Check the sensor connection.
//   Fuel High Consumption    Mileage {X} km/L, below the minimum of {Y} km/L · {L} L used for {D} km ({E} L more than expected)
//
// The Alerts page keeps the English text as the alert's description (its search reads it) and shows it in
// the language on screen through `fuelAlertShown`.
import { tr, type Language } from '@iotify/ui';
import { NS } from './locales';
import { litres2, r2, type FuelEvent, type FuelRecord } from './fuel';

export type FuelAlertKind = 'fill' | 'fillShort' | 'theft' | 'theftShort' | 'drain' | 'min' | 'max' | 'disc' | 'high';
/** The values of one description (litres, %, km/L, km, minutes), already worked out. */
export interface FuelAlertParts {
  kind: FuelAlertKind;
  x?: number;
  xp?: number;
  a?: number;
  b?: number;
  ap?: number;
  bp?: number;
  y?: number;
  yp?: number;
  n?: number;
  l?: number;
  d?: number;
  e?: number;
}

/** A number as shown: at most one decimal ("12", "12.5"), Western digits in both languages. */
const num1 = (v: number | undefined) => {
  const r = Math.round((v ?? 0) * 10) / 10;
  return String(Object.is(r, -0) ? 0 : r);
};
/** A percentage as shown: a whole number. */
const pct = (v: number | undefined) => String(Math.round(v ?? 0));

/** English text → its parts, so a stored English description can be shown in Arabic. */
const known = new Map<string, FuelAlertParts>();

/** The description in the language on screen, or in `lng` ('en' for a stored, searchable description). */
export function fuelAlertText(p: FuelAlertParts, lng?: Language): string {
  // Litres with exactly 2 decimals (28 Dec 2026); High Consumption's x / y are km/L and d is km (one decimal).
  const kmL = p.kind === 'high';
  const opts = {
    x: kmL ? num1(p.x) : litres2(p.x),
    a: litres2(p.a),
    b: litres2(p.b),
    y: kmL ? num1(p.y) : litres2(p.y),
    l: litres2(p.l),
    d: num1(p.d),
    e: litres2(p.e),
    n: String(Math.round(p.n ?? 0)),
    xp: pct(p.xp),
    ap: pct(p.ap),
    bp: pct(p.bp),
    yp: pct(p.yp),
  };
  const s = tr(NS, `fuel.alertText.${p.kind}`, lng ? { ...opts, lng } : opts);
  if (lng === 'en') known.set(s, p);
  return s;
}

/** A stored English fuel description in the language on screen; null when it is not one of these texts. */
export function fuelAlertShown(english: string): string | null {
  const p = known.get(english);
  return p ? fuelAlertText(p) : null;
}

/** Litres of `p` % of the tank, rounded to 0.01 L. */
const litresOf = (f: Pick<FuelRecord, 'capacity'>, p: number) => r2(((f.capacity || 0) * p) / 100);

/** The parts of a refuel, theft, drain or low-fuel event of the shared fuel data; null for leakage. */
export function fuelEventParts(f: FuelRecord, e: FuelEvent): FuelAlertParts | null {
  const A = litresOf(f, e.before);
  const B = litresOf(f, e.after);
  if (e.kind === 'refuel')
    return { kind: 'fill', x: e.litres ?? Math.max(0, B - A), a: A, b: B, ap: e.before, bp: e.after };
  if (e.kind === 'theft')
    return { kind: 'theft', x: e.litres ?? Math.max(0, A - B), a: A, b: B, ap: e.before, bp: e.after };
  if (e.kind === 'drain')
    return { kind: 'drain', x: B, xp: e.after, y: f.drainMinL, n: (e.hours ?? 0) * 60 };
  if (e.kind === 'low') return minParts(f, e.after);
  return null;
}
/** Fuel Min Threshold at a level of `levelPct` % of the tank. */
export const minParts = (f: FuelRecord, levelPct: number): FuelAlertParts => ({
  kind: 'min',
  x: litresOf(f, levelPct),
  xp: levelPct,
  y: f.thresholdL,
  yp: f.threshold,
});
/** Fuel Max Threshold at a level of `levelPct` % of the tank. */
export const maxParts = (f: FuelRecord, levelPct: number): FuelAlertParts => ({
  kind: 'max',
  x: litresOf(f, levelPct),
  xp: levelPct,
  y: f.maxThresholdL,
  yp: f.maxThreshold,
});
/** Fuel Sensor Disconnected with the last good level. */
export const discParts = (f: FuelRecord): FuelAlertParts => ({ kind: 'disc', x: f.levelL, xp: f.levelPct });
/** Fuel High Consumption: the day's mileage against the minimum, litres used, distance and litres over. The
 *  minimum is rounded up to 0.1 km/L, so it never reads equal to (or below) the mileage it is compared with. */
export const highParts = (kmpl: number, minKmpl: number, used: number, dist: number, over: number): FuelAlertParts => ({
  kind: 'high',
  x: kmpl,
  y: Math.ceil(minKmpl * 10 - 1e-9) / 10,
  l: used,
  d: dist,
  e: over,
});
