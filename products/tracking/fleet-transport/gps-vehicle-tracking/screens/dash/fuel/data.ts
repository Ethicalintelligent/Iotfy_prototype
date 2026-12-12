// IT-0089. The Fuel tab's data: the company's vehicles from Neon (dashboard fleet, vehicle details,
// asset_info.fuelMonitoring) turned into the shared demo fuel records (screens/shared/fuel.ts),
// plus the fuel prices and today's fuel alert counts for the Today Alerts strip.
import { useCallback, useMemo, useRef } from 'react';
import { useSaveBatch, useVehicleDetails, useVehicleIo } from '@iotify/data';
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

/** The fuel level sensor's Analog I/O row in Manage › Vehicle (gps.vehicle_io): Min (Act),
 *  Max (Act) and the unit picked in "Analog input" (V, mA, Ω, L, °C, Kg or %). */
export interface AnalogFuel {
  min: number | null;
  max: number | null;
  unit: string;
}
/** Manage › Vehicle's analog type for a fuel level sensor (vehicleSections.tsx FUEL_ANALOG). */
const FUEL_ANALOG = 'Fuel Level Sensor (analog)';

export interface FuelData {
  /** Per vehicle id: its fuel sensor's Min (Act) / Max (Act) from Manage › Vehicle › Analog I/O. */
  analogFuel: Map<string, AnalogFuel>;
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
  const io = useVehicleIo(
    { asset_id: ids.map(Number), kind: 'Analog' },
    { enabled: ids.length > 0 },
  );
  const save = useSaveBatch();
  const rates = useFuelRates();

  // First fuel level sensor port per vehicle (lowest port number).
  const analogFuel = useMemo(() => {
    const m = new Map<string, AnalogFuel>();
    const rows = (io.data ?? [])
      .filter((r) => r.kind === 'Analog' && r.analog_type === FUEL_ANALOG)
      .sort((a, b) => (a.port_no ?? 0) - (b.port_no ?? 0));
    for (const r of rows) {
      const id = String(r.asset_id);
      if (!m.has(id))
        m.set(id, { min: num(r.min_value), max: num(r.max_value), unit: str(r.signal) ?? '' });
    }
    return m;
  }, [io.data]);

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
    () => ({ ...base, analogFuel, fuel, costOf, rates, today, saveOwnRate }),
    [base, analogFuel, fuel, costOf, rates, today, saveOwnRate],
  );
}
