// Temperature Monitoring add-on (N006). The Temperature tab's data: the dashboard's vehicles (the
// Fuel tab's fleet: Neon vehicles with the dashboard's live demo status and positions) turned into
// the shared demo temperature records (screens/shared/temp.ts), plus each vehicle's fuel price for
// the Cooling Expense Monitor and today's temperature / humidity alert counts for the Today Alerts
// strip.
import { useCallback, useEffect, useMemo, useState } from 'react';
import type { FuelData } from '../fuel/data';
import type { FleetVehicle } from '../fuel/model';
import {
  fleetTemp,
  nowSlot,
  useTempSettingsVersion,
  type TempAlertType,
  type TempFleet,
  type TempInput,
} from '../../shared/temp';
import { FUEL_TYPE } from '../../shared/fuel';
import type { Vehicle } from '../fleet';

export interface TempData {
  temp: TempFleet;
  /** Every dashboard vehicle (with or without a temperature sensor), as the Fuel tab lists them. */
  fleet: FleetVehicle[];
  byId: Map<string, FleetVehicle>;
  /** Demo map positions of the dashboard. */
  positions: Map<string, [number, number]>;
  /** The vehicle's fuel price per litre (own price, else its region's). */
  rateOf: (id: string) => number;
  /** Where the vehicle's price comes from ("Riyadh average fuel price" / own price), in the language shown. */
  basisOf: (id: string) => string;
  /** The operator's tag ID (Manage › Operator), null when none or no operator. */
  tagOf: (id: string) => string | null;
  /** Changes when a temperature setting changes (for memo keys). */
  version: number;
  /** Today's alerts by type, for the Today Alerts strip. */
  today: Record<TempAlertType, number>;
  /** 15 Dec 2026: only one vehicle (Grid View's Temperature Details shows the Dashboard cards for it). */
  single?: boolean;
}

export function useTempData(fuel: FuelData, vehicles: Vehicle[] = []): TempData {
  const version = useTempSettingsVersion();
  // The demo clock follows the company's time; re-read every minute so "now" moves on.
  const [now, setNow] = useState(nowSlot);
  useEffect(() => {
    const t = window.setInterval(() => setNow(nowSlot()), 60_000);
    return () => window.clearInterval(t);
  }, []);
  const inputs = useMemo<TempInput[]>(
    () => fuel.inputs.map((i) => ({ id: i.id, plate: i.plate, heavy: i.heavy, status: i.status, loc: i.loc })),
    [fuel.inputs],
  );
  const temp = useMemo(() => fleetTemp(inputs, now, version), [inputs, now, version]);
  const byId = useMemo(() => new Map(fuel.fleet.map((v) => [v.id, v] as const)), [fuel.fleet]);
  const rateOf = useMemo(() => {
    const cache = new Map<string, number>();
    return (id: string) => {
      const hit = cache.get(id);
      if (hit != null) return hit;
      const v = byId.get(id);
      const r = v ? fuel.costOf(v, FUEL_TYPE).rate || 1.7 : 1.7;
      cache.set(id, r);
      return r;
    };
  }, [byId, fuel]);
  const basisOf = useCallback(
    (id: string) => {
      const v = byId.get(id);
      return v ? fuel.costOf(v, FUEL_TYPE).basis || '' : '';
    },
    [byId, fuel],
  );
  const tagOf = useMemo(() => {
    const m = new Map(vehicles.map((v) => [v.id, v.operator?.tagId ?? null] as const));
    return (id: string) => m.get(id) ?? null;
  }, [vehicles]);
  const today = useMemo(() => {
    const c: Record<TempAlertType, number> = {
      'High Temperature': 0,
      'Low Temperature': 0,
      'High Humidity': 0,
      'Low Humidity': 0,
      'Cooling Off': 0,
      'Condensation Risk': 0,
      'Temp Sensor Offline': 0,
    };
    for (const a of temp.alerts()) c[a.type]++;
    return c;
  }, [temp]);
  return useMemo(
    () => ({ temp, fleet: fuel.fleet, byId, positions: fuel.positions, rateOf, basisOf, tagOf, version, today }),
    [temp, fuel.fleet, byId, fuel.positions, rateOf, basisOf, tagOf, version, today],
  );
}
