// IT-0089. The Fuel tab's data: the company's vehicles from Neon (dashboard fleet, vehicle details,
// asset_info.fuelMonitoring) turned into the shared demo fuel records (screens/shared/fuel.ts),
// plus the fuel prices and today's fuel alert counts for the Today Alerts strip.
import { useCallback, useMemo, useRef } from 'react';
import { useAlertConfigs, useSaveBatch, useVehicleDetails } from '@iotify/data';
import { useFleetAssets } from '../../fleet-rows';
import {
  fleetFuel,
  fuelCost,
  useFuelRates,
  type FuelInput,
  type VehicleFuel,
} from '../../shared/fuel';
import type { Position, StatusId } from '../demo';
import type { Vehicle } from '../fleet';
import type { FleetVehicle } from './model';
import { ft } from './locales';

interface LiveRow {
  v: Vehicle;
  position: Position | null;
  status: { id: StatusId };
}

const obj = (x: unknown): Record<string, unknown> =>
  x && typeof x === 'object' && !Array.isArray(x) ? (x as Record<string, unknown>) : {};
const str = (x: unknown) => (typeof x === 'string' && x.trim() ? x.trim() : null);
const num = (x: unknown) =>
  x == null || x === '' || !Number.isFinite(Number(x)) ? null : Number(x);
const HEAVY = /bus|truck|tanker|trailer|heavy|lorry|tipper|mixer|crane|dumper|prime mover/i;

/** One fuel level threshold from Manage › Alert Configuration (gps.alert_configs `threshold`
 *  and `threshold_unit`, L or %). */
export interface FuelThreshold {
  value: number;
  unit: string;
}
/** A vehicle's Fuel Min Threshold / Fuel Max Threshold alert rules. */
export interface FuelLimits {
  min: FuelThreshold | null;
  max: FuelThreshold | null;
}
const squash = (s: unknown) => String(s ?? '').toLowerCase().replace(/[^a-z0-9]/g, '');
/** alert_configs.alert_type of the two rules (Alert Configuration saves the alert's label). */
const LIMIT_TYPE: Record<string, 'min' | 'max'> = {
  fuelminthreshold: 'min',
  fuelmaxthreshold: 'max',
};

export interface FuelData {
  /** Per vehicle id: Fuel Min / Max Threshold from Manage › Alert Configuration. */
  fuelLimits: Map<string, FuelLimits>;
  fleet: FleetVehicle[];
  inputs: FuelInput[];
  fuel: Map<string, VehicleFuel>;
  positions: Map<string, [number, number]>;
  costOf: (v: FleetVehicle, fuelType: string) => ReturnType<typeof fuelCost>;
  rates: ReturnType<typeof useFuelRates>;
  /** Today's fuel alerts, by the Today Alerts strip's labels. */
  today: Record<'theft' | 'drain' | 'fill' | 'low' | 'offline', number>;
  saveOwnRate: (vehicleId: string, rate: number | null) => Promise<void>;
}

export function useFuelData(companyId: string, vehicles: Vehicle[], rows: LiveRow[]): FuelData {
  const assets = useFleetAssets(companyId);
  const ids = useMemo(() => vehicles.map((v) => v.id), [vehicles]);
  // Same query as the dashboard's fleet (shared cache).
  const details = useVehicleDetails({ asset_id: ids.map(Number) }, { enabled: ids.length > 0 });
  // Same query as Alert Configuration (shared cache).
  const configs = useAlertConfigs({ company_id: Number(companyId) });
  const save = useSaveBatch();
  const rates = useFuelRates();

  // Fuel Min / Max Threshold per vehicle. A turned-on rule wins over a turned-off one.
  const fuelLimits = useMemo(() => {
    const m = new Map<string, FuelLimits>();
    const on = new Set<string>();
    for (const c of configs.data ?? []) {
      const k = LIMIT_TYPE[squash(c.alert_type)];
      const value = num(c.threshold);
      if (!k || value == null) continue;
      const id = String(c.asset_id);
      const key = `${id}:${k}`;
      const enabled = c.enabled !== false;
      const cur = m.get(id) ?? { min: null, max: null };
      if (cur[k] && (on.has(key) || !enabled)) continue;
      cur[k] = { value, unit: str(c.threshold_unit) ?? '' };
      if (enabled) on.add(key);
      m.set(id, cur);
    }
    return m;
  }, [configs.data]);

  // The live demo positions move every few seconds; the fuel records only follow the status
  // (offline / never reported) and keep the position they first saw, so their figures stay put.
  const statusKey = rows.map((r) => `${r.v.id}:${r.status.id}`).join('|');
  const rowsRef = useRef(rows);
  rowsRef.current = rows;
  const base = useMemo(() => {
    const live = new Map(rowsRef.current.map((r) => [r.v.id, r] as const));
    const det = new Map((details.data ?? []).map((d) => [String(d.asset_id), d] as const));
    const attrs = new Map((assets.data ?? []).map((a) => [a.id, obj(a.attributes)] as const));
    const fleet: FleetVehicle[] = [];
    const inputs: FuelInput[] = [];
    const positions = new Map<string, [number, number]>();
    for (const v of vehicles) {
      const r = live.get(v.id);
      const d = det.get(v.id);
      const fm = obj(attrs.get(v.id)?.fuelMonitoring);
      const p = r?.position ?? null;
      const loc = p ? p.locationName || `${p.lat.toFixed(5)}, ${p.lng.toFixed(5)}` : '';
      if (p) positions.set(v.id, [p.lat, p.lng]);
      const st = r?.status.id;
      fleet.push({
        id: v.id,
        plate: v.plate,
        name: v.name,
        driver: v.operator?.name || ft('val.notAssigned'),
        group: v.group || ft('val.ungrouped'),
        vtype: v.typeLabel,
        vstatus:
          st === 'moving' || st === 'overspeed' ? 'Moving' : st === 'idle' ? 'Idle' : 'Stopped',
        loc,
        image: v.image,
        // Fuel High Consumption's Minimum mileage (km/L); empty = the default (18 Dec 2026).
        minKmpl: (() => {
          const n = Number(fm.minMileage);
          return fm.minMileage != null && fm.minMileage !== '' && n > 0 ? n : undefined;
        })(),
        // Fuel Drain's Minimum fuel level (L), 0 allowed; empty = the default (16 Dec 2026).
        drainMin: (() => {
          const n = Number(fm.drainMinLevel);
          return fm.drainMinLevel != null && fm.drainMinLevel !== '' && n >= 0 ? n : undefined;
        })(),
      });
      inputs.push({
        id: v.id,
        plate: v.plate,
        heavy: HEAVY.test(`${v.typeLabel} ${v.kind ?? ''}`),
        status: st === 'offline' ? 'notrans' : st === 'never' ? 'ytt' : null,
        loc,
        fuelType: str(d?.fuel_type),
        capacity: num(d?.tank_capacity_l),
        mileage: num(d?.mileage_km_l),
        ownRate: num(d?.cost_per_l),
        sensorType: str(fm.sensorType),
        sensorId: str(fm.sensorId),
        calibration: str(fm.calibration),
      });
    }
    return { fleet, inputs, positions };
  }, [vehicles, details.data, assets.data, statusKey]); // eslint-disable-line react-hooks/exhaustive-deps

  const fuel = useMemo(() => fleetFuel(base.inputs), [base.inputs]);
  const own = useMemo(
    () => new Map(base.inputs.map((i) => [i.id, i.ownRate ?? null])),
    [base.inputs],
  );
  const costOf = useCallback(
    (v: FleetVehicle, fuelType: string) =>
      fuelCost({ id: v.id, plate: v.plate, ownRate: own.get(v.id) }, fuelType, rates),
    [own, rates],
  );

  const today = useMemo(() => {
    const c = { theft: 0, drain: 0, fill: 0, low: 0, offline: 0 };
    for (const f of fuel.values()) {
      const t = f.today;
      if (!t.hasSensor) continue;
      if (t.offline) c.offline++;
      for (const e of t.events) {
        if (e.kind === 'theft') c.theft++;
        else if (e.kind === 'drain') c.drain++;
        else if (e.kind === 'refuel') c.fill++;
        else if (e.kind === 'low') c.low++;
      }
    }
    return c;
  }, [fuel]);

  const saveRef = useRef({ save, details });
  saveRef.current = { save, details };
  const saveOwnRate = useCallback(async (vehicleId: string, rate: number | null) => {
    await saveRef.current.save.mutateAsync({
      upserts: [
        { table: 'vehicle_details', rows: [{ asset_id: Number(vehicleId), cost_per_l: rate }] },
      ],
    });
    await saveRef.current.details.refetch();
  }, []);

  return useMemo(
    () => ({ ...base, fuelLimits, fuel, costOf, rates, today, saveOwnRate }),
    [base, fuelLimits, fuel, costOf, rates, today, saveOwnRate],
  );
}
