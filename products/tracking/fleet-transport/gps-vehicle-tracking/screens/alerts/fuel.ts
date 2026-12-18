// Fuel monitoring alerts for the Alerts page, from the same shared demo fuel data the Dashboard's
// Fuel tab and Grid View use (screens/shared/fuel.ts), so a vehicle shows the same events and
// levels everywhere. Rows follow the fuel design's Alerts page (`buildFuelRows`, `alertSeverity`):
// today's rows from each vehicle's events of today, earlier days from its fuel history. Only
// vehicles with a fuel sensor that have reported get rows. Demo activity, labelled on the page
// (root CLAUDE.md §8). The vehicle's own fuel price saves to gps.vehicle_details.cost_per_l.
import { useCallback, useMemo, useRef } from 'react';
import { useSaveBatch, useVehicleDetails } from '@iotify/data';
import { useFleetAssets } from '../fleet-rows';
import { vehicleType } from '../dash/vehicle-types';
import { fleetFuel, type FuelInput, type FuelRecord } from '../shared/fuel';
import { CENTER, seeded, type DemoAlert } from './demo';

/** What a fuel alert row carries for the table's fuel columns and the "Fuel at this alert" card. */
export interface FuelAlert {
  litres: number | null;
  before: number | null;
  after: number | null;
  /** Where it happened (station, depot or the vehicle's place). */
  at: string;
  hours: number | null;
  status: 'Active' | 'Cleared';
  /** Hour of the day of the event (the chart's alert line). */
  t: number;
  today: boolean;
  record: FuelRecord;
  vehicle: { id: string; plate: string; ownRate: number | null };
}
export interface FuelDemoAlert extends DemoAlert {
  fuel: FuelAlert;
}

/** The page's vehicle rows as this needs them (live status from the page's own demo feed). */
interface LiveVehicle {
  id: string;
  name?: string;
  plate: string;
  tracked: boolean;
  status: { id: string };
}

const obj = (x: unknown): Record<string, unknown> =>
  x && typeof x === 'object' && !Array.isArray(x) ? (x as Record<string, unknown>) : {};
const str = (x: unknown) => (typeof x === 'string' && x.trim() ? x.trim() : null);
const num = (x: unknown) =>
  x == null || x === '' || !Number.isFinite(Number(x)) ? null : Number(x);
/** Same heavy-vehicle rule as the Dashboard's fuel data (dash/fuel/data.ts). */
const HEAVY = /bus|truck|tanker|trailer|heavy|lorry|tipper|mixer|crane|dumper|prime mover/i;

/** The design's alert severity for a fuel alert (High / Medium / Low). */
export function fuelSeverity(type: string, f: Pick<FuelAlert, 'litres' | 'hours' | 'after'>) {
  switch (type) {
    case 'FUEL_THEFT':
      return 'High';
    case 'FUEL_LEAKAGE':
      return (f.litres ?? 0) >= 10 ? 'High' : 'Medium';
    case 'FUEL_DRAIN':
      return (f.hours ?? 0) >= 12 ? 'High' : 'Medium';
    case 'FUEL_MIN_THRESHOLD':
      return (f.after ?? 100) < 10 ? 'High' : 'Medium';
    case 'FUEL_SENSOR_OFFLINE':
      return 'Medium';
    case 'FUEL_MAX_THRESHOLD':
      return 'Low';
    case 'FUEL_HIGH_CONSUMPTION':
      return (f.litres ?? 0) > 5 ? 'Medium' : 'Low';
    default:
      return null;
  }
}

/** Fuel types whose litres are a loss (shown as "−N L" in red) or a gain ("+N L" in green). */
export const FUEL_LOSS = new Set(['FUEL_THEFT', 'FUEL_LEAKAGE', 'FUEL_DRAIN']);
export const FUEL_VALUED = new Set([
  'FUEL_FILLING',
  'FUEL_THEFT',
  'FUEL_LEAKAGE',
  'FUEL_DRAIN',
  'FUEL_HIGH_CONSUMPTION',
]);
/** Fuel High Consumption's default Consumption limit (%), as on the vehicle form (Fuel monitoring). */
export const CONSUMPTION_LIMIT_DEFAULT = 18;

/** The design's fuel rows for every vehicle with a working fuel sensor, newest first. */
function fuelRows(
  inputs: FuelInput[],
  records: Map<string, FuelRecord>,
  midnight: Date,
  now: number,
  /** Each vehicle's Consumption limit (%) from Manage › Vehicle › Fuel monitoring. */
  limits: Map<string, number>,
): FuelDemoAlert[] {
  const out: FuelDemoAlert[] = [];
  inputs.forEach((v, vi) => {
    const f = records.get(v.id);
    if (!f) return;
    const mm = (v.plate.length * 7 + vi * 11) % 50;
    const ss = (vi * 13) % 60;
    let k = 0;
    const add = (
      type: string,
      t: number,
      daysAgo: number,
      fuel: Omit<FuelAlert, 't' | 'today' | 'record' | 'vehicle'>,
      message: string,
    ) => {
      let at =
        midnight.getTime() -
        daysAgo * 86_400_000 +
        Math.floor(t) * 3_600_000 +
        mm * 60_000 +
        ss * 1000;
      // Today's design times run to 12:xx; early in the day they are moved to just before now.
      if (at > now) at = now - (k + 1) * 60_000;
      const r = seeded(`fuel:${v.id}:${daysAgo}:${type}:${k}`);
      out.push({
        id: `fuel-${v.id}-${daysAgo}-${k++}`,
        assetId: v.id,
        type,
        ts: new Date(at).toISOString(),
        lat: +(CENTER.lat + (r() - 0.5) * 0.25).toFixed(6),
        lng: +(CENTER.lng + (r() - 0.5) * 0.3).toFixed(6),
        speed: type === 'FUEL_LEAKAGE' ? 30 + Math.round(r() * 40) : 0,
        message,
        fuel: {
          ...fuel,
          t,
          today: daysAgo === 0,
          record: f,
          vehicle: { id: v.id, plate: v.plate, ownRate: v.ownRate ?? null },
        },
      });
    };
    for (const e of f.events) {
      const base = { litres: e.litres, before: e.before, after: e.after, at: e.at || '—', hours: e.hours ?? null };
      if (e.kind === 'refuel') {
        add('FUEL_FILLING', e.t, 0, { ...base, status: 'Cleared' }, `+${e.litres} L filled · ${e.before}% → ${e.after}%`);
        if (e.after >= 95)
          add('FUEL_MAX_THRESHOLD', e.t, 0, { ...base, status: 'Cleared' }, `Level ${e.after}%, above the 95% maximum`);
      } else if (e.kind === 'theft') {
        add('FUEL_THEFT', e.t, 0, { ...base, status: 'Active' }, `−${e.litres} L sudden drop · ${e.before}% → ${e.after}%`);
      } else if (e.kind === 'drain') {
        add(
          'FUEL_DRAIN',
          6,
          0,
          { ...base, litres: null, status: 'Active' },
          `Level flat at ${e.after}% below the ${f.threshold}% threshold since ${e.since} (${e.hours} h)`,
        );
      } else if (e.kind === 'low') {
        add(
          'FUEL_MIN_THRESHOLD',
          e.t,
          0,
          { ...base, litres: null, status: 'Active' },
          `Level ${e.after}% (${f.levelL} L), below the ${f.threshold}% threshold`,
        );
      }
    }
    // Fuel High Consumption (16 Dec 2026; the fuel design's `hcAdd`): the day's mileage (km/L) is
    // more than the vehicle's Consumption limit below its Mileage target; litres = fuel used over
    // what the target allows for the distance driven.
    const factor = 1 - (limits.get(v.id) ?? CONSUMPTION_LIMIT_DEFAULT) / 100;
    const hcAdd = (
      kmpl: number | null,
      dist: number,
      used: number,
      t: number,
      daysAgo: number,
      status: FuelAlert['status'],
    ) => {
      if (!kmpl || kmpl >= f.mileageTarget * factor) return;
      const over = Math.round((used - dist / f.mileageTarget) * 10) / 10;
      if (over > 0)
        add(
          'FUEL_HIGH_CONSUMPTION',
          t,
          daysAgo,
          { litres: over, before: null, after: null, at: v.loc || '—', hours: null, status },
          `${kmpl} km/L against the ${f.mileageTarget} km/L target · +${over} L over`,
        );
    };
    hcAdd(f.kmpl, f.distToday, f.consumed, 11, 0, 'Active');
    if (f.offline)
      add(
        'FUEL_SENSOR_OFFLINE',
        9,
        0,
        { litres: null, before: null, after: null, at: v.loc || 'Last known position', hours: null, status: 'Active' },
        `No fuel reading since 09:00 · last level ${f.levelPct}%`,
      );
    f.history.forEach((h, d) => {
      const old = { before: null, after: null, status: 'Cleared' as const };
      if (h.refuelled)
        add('FUEL_FILLING', 8 + ((d * 3 + vi) % 9), d + 1, { ...old, litres: h.refuelled, at: 'Refuel station', hours: null }, `+${h.refuelled} L filled`);
      hcAdd(h.kmpl, h.distance, h.consumed, 18, d + 1, 'Cleared');
      if (h.theft)
        add('FUEL_THEFT', 2 + ((d + vi) % 4), d + 1, { ...old, litres: h.theft, at: v.loc || '—', hours: null }, `−${h.theft} L sudden drop`);
    });
  });
  return out.sort((a, b) => Date.parse(b.ts) - Date.parse(a.ts));
}

/**
 * The company's fuel alerts (demo) for the page's vehicles, made once per day and whenever a
 * vehicle's offline / never-reported state changes (as the Dashboard's fuel data does).
 */
export function useFuelAlerts(companyId: string, vehicles: LiveVehicle[], midnight: Date) {
  const assets = useFleetAssets(companyId);
  // Same query as the page's vehicle rows (shared cache).
  const details = useVehicleDetails();
  const save = useSaveBatch();

  const statusKey = vehicles.map((v) => `${v.id}:${v.status.id}`).join('|');
  const vehiclesRef = useRef(vehicles);
  vehiclesRef.current = vehicles;
  const day = midnight.getTime();
  const alerts = useMemo(() => {
    const det = new Map((details.data ?? []).map((d) => [String(d.asset_id), d] as const));
    const attrs = new Map((assets.data ?? []).map((a) => [a.id, obj(a.attributes)] as const));
    const inputs: FuelInput[] = vehiclesRef.current.map((v) => {
      const d = det.get(v.id);
      const fm = obj(attrs.get(v.id)?.fuelMonitoring);
      const type = vehicleType({ category: d?.category, make: d?.make, model: d?.model, name: v.name ?? v.plate });
      const st = v.status.id;
      return {
        id: v.id,
        plate: v.plate,
        heavy: HEAVY.test(`${type.label} ${d?.vehicle_type || d?.category || ''}`),
        status: st === 'offline' ? 'notrans' : st === 'never' || !v.tracked ? 'ytt' : null,
        loc: null,
        fuelType: str(d?.fuel_type),
        capacity: num(d?.tank_capacity_l),
        mileage: num(d?.mileage_km_l),
        ownRate: num(d?.cost_per_l),
        sensorType: str(fm.sensorType),
        sensorId: str(fm.sensorId),
        calibration: str(fm.calibration),
      };
    });
    // Each vehicle's Consumption limit (%) for Fuel High Consumption (empty = the default).
    const limits = new Map<string, number>();
    for (const v of vehiclesRef.current) {
      const lim = num(obj(attrs.get(v.id)?.fuelMonitoring).consumptionLimit);
      if (lim != null && lim > 0) limits.set(v.id, lim);
    }
    const records = new Map<string, FuelRecord>();
    for (const [id, f] of fleetFuel(inputs)) {
      const t = f.today;
      if (t.hasSensor && !t.noData) records.set(id, t);
    }
    // The design numbers its rows in the order of its vehicle list (id order, as fleetFuel).
    const ordered = [...inputs].sort((a, b) => a.id.localeCompare(b.id, undefined, { numeric: true }));
    return fuelRows(ordered, records, new Date(day), Date.now(), limits);
  }, [details.data, assets.data, statusKey, day]); // eslint-disable-line react-hooks/exhaustive-deps

  const saveRef = useRef({ save, details });
  saveRef.current = { save, details };
  const saveOwnRate = useCallback(async (vehicleId: string, rate: number | null) => {
    await saveRef.current.save.mutateAsync({
      upserts: [{ table: 'vehicle_details', rows: [{ asset_id: Number(vehicleId), cost_per_l: rate }] }],
    });
    await saveRef.current.details.refetch();
  }, []);

  return { alerts, saveOwnRate };
}
