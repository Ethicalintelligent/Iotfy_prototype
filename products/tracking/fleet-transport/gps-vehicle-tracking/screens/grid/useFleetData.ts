// IT-0036. The Grid View's vehicles from Neon (core.tracked_asset + vehicle_details, operators, devices,
// users, groups, geofences), read through @iotify/data only.
import { useMemo } from 'react';
import {
  useGeofences,
  useOperators,
  useVehicleDetails,
  useVehicleGeofences,
  useVehicleIo,
} from '@iotify/data';
import { useFleetAssets, useFleetDevices, useFleetGroups, useFleetUsers } from '../fleet-rows';
import { vehicleType, type VehicleType } from './vehicleTypes';
import { consPctOf } from '../dash/fuel/model';
import type { FuelInput } from '../shared/fuel';
import { limitFields, useFuelLimits } from '../shared/fuelLimits';

export interface Operator {
  id: string;
  name: string;
  tagId: string | null;
  contactNo: string | null;
}

export interface Vehicle {
  id: string;
  index: number;
  /** P-0079: the assigned operator's Tag ID ('' when none), never the call sign. */
  name: string;
  plate: string | null;
  groupName: string | null;
  make: string | null;
  model: string | null;
  vehicleType: string | null;
  fuelType: string | null;
  year: number | null;
  color: string | null;
  odometerKm: number | null;
  speedLimitKmh: number | null;
  operatorId: string | null;
  operator: Operator | null;
  fleetManager: string;
  supervisor: string;
  deviceId: string | null;
  deviceImei: string | null;
  type: VehicleType;
  /** Fuel (8 Dec 2026, the fuel design's Grid View): vehicle_details and asset_info.fuelMonitoring. */
  category: string | null;
  tankCapacityL: number | null;
  mileageKmL: number | null;
  costPerL: number | null;
  fuelSensor: { sensorType: string | null; sensorId: string | null; calibration: string | null } | null;
  /** Fuel High Consumption's Consumption threshold (%) (Manage › Vehicle › Fuel data configuration; empty = the default); null = the default. */
  consPct: number | null;
  /** The vehicle's Fuel Min / Max Threshold rules and Fuel Drain level for the shared fuel data (25 Dec 2026). */
  fuelLimits?: Pick<FuelInput, 'minLimit' | 'maxLimit' | 'drainMinL'>;
}

const text = (x: unknown) => (typeof x === 'string' && x.trim() ? x.trim() : null);
/** The vehicle form's Fuel Monitoring block (asset_info.fuelMonitoring), when it has any value. */
function fuelSensorOf(attributes: unknown): Vehicle['fuelSensor'] {
  const at = attributes && typeof attributes === 'object' ? (attributes as Record<string, unknown>) : {};
  const fm =
    at.fuelMonitoring && typeof at.fuelMonitoring === 'object'
      ? (at.fuelMonitoring as Record<string, unknown>)
      : null;
  if (!fm) return null;
  const s = { sensorType: text(fm.sensorType), sensorId: text(fm.sensorId), calibration: text(fm.calibration) };
  return s.sensorType || s.sensorId || s.calibration ? s : null;
}
/** The vehicle form's Consumption threshold (%) (asset_info.fuelMonitoring.consumptionLimit), when valid. */
function vehicleConsPct(attributes: unknown): number | null {
  const at = attributes && typeof attributes === 'object' ? (attributes as Record<string, unknown>) : {};
  return consPctOf(at.fuelMonitoring) ?? null;
}

export interface Group {
  id: string;
  name: string;
  parentId: string | null;
}

export interface Fence {
  id: string;
  name: string;
  shape:
    | { kind: 'CIRCLE'; center: [number, number]; radius: number }
    | { kind: 'POLYGON'; points: [number, number][] }
    | null;
}

/** Groups below a group (a user limited to a group also sees its sub-groups). */
function withSubGroups(groups: Group[], name: string): Set<string> {
  const names = new Set([name]);
  for (let grew = true; grew;) {
    grew = false;
    for (const g of groups) {
      const parent = groups.find((p) => p.id === g.parentId);
      if (parent && names.has(parent.name) && !names.has(g.name)) {
        names.add(g.name);
        grew = true;
      }
    }
  }
  return names;
}

export function useFleetData(companyId: string, assetGroup: string | null) {
  const assets = useFleetAssets(companyId);
  const ids = useMemo(() => (assets.data ?? []).map((a) => a.id), [assets.data]);
  const details = useVehicleDetails({ asset_id: ids.map(Number) }, { enabled: ids.length > 0 });
  const operators = useOperators({ company_id: Number(companyId) });
  const devices = useFleetDevices(companyId);
  const users = useFleetUsers(companyId);
  const groupRows = useFleetGroups(companyId);
  const fenceRows = useGeofences({ company_id: Number(companyId) });
  const links = useVehicleGeofences();
  // UMAR sheet 09-12-26, #18: the digital inputs set up in Manage › Vehicle › Tracking (gps.vehicle_io)
  const io = useVehicleIo({ kind: 'Digital input' });
  // Fuel Min / Max Threshold rules per vehicle (the shared fuel data's low / high levels, 25 Dec 2026)
  const limits = useFuelLimits(companyId);

  const groups: Group[] = useMemo(
    () =>
      (groupRows.data ?? []).map((g) => ({
        id: g.id,
        name: g.name,
        parentId: g.parent_id ?? null,
      })),
    [groupRows.data],
  );

  const vehicles: Vehicle[] = useMemo(() => {
    const det = new Map((details.data ?? []).map((d) => [String(d.asset_id), d] as const));
    const ops = new Map((operators.data ?? []).map((o) => [o.id, o]));
    const userName = new Map((users.data ?? []).map((u) => [u.id, u.name?.trim() ?? '']));
    const dev = new Map(
      (devices.data ?? []).filter((d) => d.asset_id).map((d) => [d.asset_id!, d]),
    );
    const allowed = assetGroup ? withSubGroups(groups, assetGroup) : null;
    return (
      (assets.data ?? [])
        .filter((a) => a.status !== 'Inactive')
        // Vehicles: assets with vehicle details (all assets when none have details yet).
        .filter((a) => !det.size || det.has(a.id))
        .filter((a) => !allowed || (a.asset_group != null && allowed.has(a.asset_group)))
        // P-0079: sorted by plate, in natural order (2 before 10).
        .sort((a, b) =>
          (a.plate_serial ?? '').localeCompare(b.plate_serial ?? '', undefined, { numeric: true }),
        )
        .map((a, index) => {
          const d = det.get(a.id);
          const o = d?.operator_id ? ops.get(d.operator_id) : undefined;
          // P-0079: the call sign (tracked_asset.name) is no longer shown outside Manage; `name` is the
          // Tag ID of the operator assigned to the vehicle ('' when none), the vehicle's second text.
          const name = o?.tag_id?.trim() || '';
          return {
            id: a.id,
            index,
            name,
            plate: a.plate_serial ?? null,
            groupName: a.asset_group ?? null,
            make: d?.make ?? null,
            model: d?.model ?? null,
            vehicleType: d?.vehicle_type ?? null,
            fuelType: d?.fuel_type ?? null,
            year: d?.year ?? null,
            color: d?.color ?? null,
            odometerKm: d?.odometer_km ?? null,
            speedLimitKmh: d?.speed_limit_kmh ?? null,
            operatorId: d?.operator_id ?? null,
            operator: o
              ? { id: o.id, name: o.name, tagId: o.tag_id ?? null, contactNo: o.contact_no ?? null }
              : null,
            fleetManager: (d?.fleet_manager_id && userName.get(String(d.fleet_manager_id))) || '',
            supervisor: (d?.supervisor_id && userName.get(String(d.supervisor_id))) || '',
            deviceId: dev.get(a.id)?.id ?? null,
            deviceImei: dev.get(a.id)?.imei ?? null,
            // P-0079: the picture is never guessed from the name (category, make and model only).
            type: vehicleType({ category: d?.category, make: d?.make, model: d?.model }),
            category: d?.category ?? null,
            tankCapacityL: d?.tank_capacity_l ?? null,
            mileageKmL: d?.mileage_km_l ?? null,
            costPerL: d?.cost_per_l ?? null,
            fuelSensor: fuelSensorOf(a.attributes),
            consPct: vehicleConsPct(a.attributes),
            fuelLimits: limitFields(
              a.id,
              limits,
              (a.attributes as Record<string, unknown> | null | undefined)?.fuelMonitoring,
            ),
          };
        })
    );
  }, [assets.data, details.data, operators.data, devices.data, users.data, groups, assetGroup, limits]);

  const fences: Fence[] = useMemo(
    () =>
      (fenceRows.data ?? []).map((f) => {
        let shape: Fence['shape'] = null;
        if (
          f.shape === 'Circle' &&
          f.center_lat != null &&
          f.center_lng != null &&
          f.radius_m != null
        )
          shape = { kind: 'CIRCLE', center: [f.center_lat, f.center_lng], radius: f.radius_m };
        else if (Array.isArray(f.points))
          shape = { kind: 'POLYGON', points: f.points as [number, number][] };
        return { id: f.id, name: f.name, shape };
      }),
    [fenceRows.data],
  );

  const fencesOf = useMemo(() => {
    const m = new Map<string, string[]>();
    for (const l of links.data ?? [])
      m.set(String(l.asset_id), [...(m.get(String(l.asset_id)) ?? []), l.geofence_id]);
    return m;
  }, [links.data]);

  /** #18: each vehicle's digital input signals (A/C, Seatbelt, Door Sensor…), for vehicles that have any set up. */
  const inputsOf = useMemo(() => {
    const m = new Map<string, string[]>();
    for (const r of io.data ?? [])
      if (r.signal) m.set(String(r.asset_id), [...(m.get(String(r.asset_id)) ?? []), r.signal]);
    return m;
  }, [io.data]);

  const pending = assets.isPending || (ids.length > 0 && details.isPending);
  const error = assets.error ?? details.error ?? null;
  return {
    vehicles,
    groups,
    groupsError: groupRows.error,
    fences,
    fencesOf,
    inputsOf,
    isPending: pending,
    error,
    refetch: () => {
      void assets.refetch();
      void details.refetch();
    },
  };
}
