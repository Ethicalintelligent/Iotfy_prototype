// IT-0053 (Heeba's approved prototype IT-0051): Grid View's filter options that Map View and Tracking
// lacked (Unassigned operator only, Installed sensors, Out-of-range readings only, GPS, External
// Battery, Watch Mode, GSM, Internal Battery, Geofence). Same labels, choices, defaults and matching as
// Grid View: each vehicle's Grid View record (Neon vehicle + Grid View's demo activity, the same one
// Map View's indicator icons already use) is matched with Grid View's own `matches` rule.
import { useMemo, useState } from 'react';
import { withDemoActivity } from '../grid/demo';
import { DEFAULT_FILTERS, INSTALLED_SENSORS, isSet, matches, type Filters, type GridVehicle } from '../grid/model';
import { useFleetData, type Fence } from '../grid/useFleetData';

export const EXTRA_KEYS = [
  'unassigned',
  'installed',
  'outOfRange',
  'gps',
  'extBat',
  'watch',
  'gsm',
  'intBat',
  'geofence',
] as const;
export type ExtraKey = (typeof EXTRA_KEYS)[number];
/**
 * What the Geofence choice means (bug sheet 4 Dec 2026, #20): Assigned = the vehicle is assigned to that geofence
 * (Grid View's rule, as before); Inside / Outside = where its current position is. A vehicle with no position is
 * neither inside nor outside.
 */
export type GeofenceWhere = 'assigned' | 'inside' | 'outside';
export const GEOFENCE_WHERE_CHOICES: [GeofenceWhere, string][] = [
  ['assigned', 'Assigned'],
  ['inside', 'Inside'],
  ['outside', 'Outside'],
];
export type Extras = Pick<Filters, ExtraKey> & {
  geofenceWhere: GeofenceWhere;
  /** Grid View only (fuel design, 8 Dec 2026): the "Fuel level" chips ticked (grid/fuel.tsx FUEL_BANDS keys). */
  fuel?: string[];
};

export const NO_EXTRAS: Extras = {
  unassigned: DEFAULT_FILTERS.unassigned,
  installed: [],
  outOfRange: DEFAULT_FILTERS.outOfRange,
  gps: DEFAULT_FILTERS.gps,
  extBat: DEFAULT_FILTERS.extBat,
  watch: DEFAULT_FILTERS.watch,
  gsm: DEFAULT_FILTERS.gsm,
  intBat: DEFAULT_FILTERS.intBat,
  geofence: DEFAULT_FILTERS.geofence,
  geofenceWhere: 'assigned',
};

/** How many of the added options are set (for the filter button's count). */
export const extrasCount = (x: Extras) =>
  EXTRA_KEYS.filter((k) => isSet({ ...DEFAULT_FILTERS, ...x }, k)).length;

/** Choices, in the panels' own toggle-bar and dropdown style ("All" = Grid View's "Any"). */
export const ON_OFF: [boolean, string][] = [
  [false, 'Off'],
  [true, 'On'],
];
export const INSTALLED_CHOICES = INSTALLED_SENSORS;
export const GPS_CHOICES: [string, string][] = [
  ['Any', 'All'],
  ['Available', 'Available'],
  ['Not available', 'Not available'],
];
export const EXTBAT_CHOICES: [string, string][] = [
  ['Any', 'All'],
  ['Connected', 'Connected'],
  ['Disconnected', 'Disconnected'],
];
export const WATCH_CHOICES: [string, string][] = [
  ['Any', 'All'],
  ['On', 'On'],
  ['Off', 'Off'],
];
/** Grid View's own dropdown texts. */
export const GSM_CHOICES: [string, string][] = [
  ['any', 'Any GSM'],
  ['strong', 'Strong signal'],
  ['weak', 'Weak signal'],
  ['none', 'No signal'],
  ['nodata', 'No data'],
];
export const INTBAT_CHOICES: [string, string][] = [
  ['any', 'Any internal battery'],
  ['Very High', 'Very high'],
  ['High', 'High'],
  ['Medium', 'Medium'],
  ['Low', 'Low'],
  ['No data', 'No data'],
];

/** Grid View's record for each vehicle (by vehicle id) and the company's geofences. */
export function useGridRecords(companyId: string, assetGroup: string | null) {
  const data = useFleetData(companyId, assetGroup);
  const [now] = useState(() => Date.now());
  const records = useMemo(
    () => withDemoActivity(data.vehicles, data.fencesOf, now),
    [data.vehicles, data.fencesOf, now],
  );
  const byId = useMemo(() => new Map(records.map((r) => [String(r.id), r])), [records]);
  const geofences = useMemo(
    () => [['any', 'Any geofence'] as [string, string], ...data.fences.map((f): [string, string] => [f.id, f.name])],
    [data.fences],
  );
  const shapes = useMemo(() => new Map(data.fences.map((f) => [f.id, f.shape])), [data.fences]);
  return { byId, geofences, shapes };
}

type Shape = NonNullable<Fence['shape']>;

/** A polygon point as [lat, lng], whether it is stored as a pair or as { lat, lng }. */
function latLng(p: unknown): [number, number] | null {
  if (Array.isArray(p) && p.length >= 2) return [Number(p[0]), Number(p[1])];
  const o = p as { lat?: number; lng?: number } | null;
  return o && o.lat != null && o.lng != null ? [Number(o.lat), Number(o.lng)] : null;
}

/** Is a point ([lat, lng]) inside a geofence (circle: within its radius; polygon: ray casting)? */
export function insideShape([lat, lng]: [number, number], s: Shape): boolean {
  if (s.kind === 'CIRCLE') {
    const r = Math.PI / 180;
    const [cLat, cLng] = s.center;
    const h =
      Math.sin(((lat - cLat) * r) / 2) ** 2 +
      Math.cos(lat * r) * Math.cos(cLat * r) * Math.sin(((lng - cLng) * r) / 2) ** 2;
    return 2 * 6371e3 * Math.asin(Math.sqrt(h)) <= Number(s.radius);
  }
  const raw: unknown = typeof s.points === 'string' ? JSON.parse(s.points) : s.points;
  const pts = (Array.isArray(raw) ? raw : []).map(latLng).filter((p): p is [number, number] => !!p);
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [yi, xi] = pts[i]!;
    const [yj, xj] = pts[j]!;
    if (yi > lat !== yj > lat && lng < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

/** Where a vehicle is, for Inside / Outside: its current position and the geofences' shapes. */
export interface Place {
  at: [number, number] | null;
  shapes: Map<string, Fence['shape']>;
}

/**
 * Does a vehicle pass the added options? (No record and options set: it can't be checked, so no.) With Inside /
 * Outside the geofence is checked against `place` (no position or no shape: neither inside nor outside).
 */
export function passesExtras(rec: GridVehicle | undefined, x: Extras, place?: Place): boolean {
  if (!extrasCount(x)) return true;
  const { geofenceWhere: where, ...rest } = x;
  const byPlace = rest.geofence !== DEFAULT_FILTERS.geofence && where !== 'assigned';
  if (byPlace) {
    const shape = place?.shapes.get(rest.geofence);
    if (!place?.at || !shape || insideShape(place.at, shape) !== (where === 'inside')) return false;
  }
  return !!rec && matches(rec, { ...DEFAULT_FILTERS, ...rest, ...(byPlace ? { geofence: DEFAULT_FILTERS.geofence } : {}) });
}
