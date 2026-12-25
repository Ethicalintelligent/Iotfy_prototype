// IT-0036. Tracking › Tracking (follow one vehicle live on the map, or replay its history),
// rebuilt in React from the owner's page (Tracking.html, removed in IT-0037 (git history), the reference).
// - ported/: the page's own code, converted from the compiled bundle to TSX with the same markup,
//   class names, inline styles, texts and behaviour (see ported/README in the file headers).
// - runtime.tsx: what the original got from its app shell (query cache, URL state, live socket).
// - demo.ts: the original's demo generator (positions, live feed, tracks, telemetry, alerts),
//   applied to the company's vehicles from Neon. Labelled "Demo data" on the vehicle list card.
// Vehicles, operators, fleet managers, supervisors and groups come from Neon through @iotify/data.
import { useEffect, useMemo } from 'react';
import {
  useOperators,
  useVehicleDetails,
} from '@iotify/data';
import { useFleetAssets, useFleetDevices, useFleetGroups, useFleetUsers } from '../fleet-rows';
import type { ScreenContext } from '@iotify/app-kit';
import { SmartTrackPage } from '../smart-track/kit';
import { demoPositions, setDemoFleet } from './demo';
import { fleetFuel, type FuelInput, type VehicleFuel } from '../shared/fuel';
import { limitFields, useFuelLimits } from '../shared/fuelLimits';
import { TrackFuelContext } from './fuel';
import { TrackTempContext } from './temp';
import { useTempRecords } from '../map/temp';
import { useTempSetupSync } from '../shared/tempSetup';
import { DemoProvider, operatorNameOf, type Fleet, type FleetVehicle } from './runtime';
import { VehicleTracking } from './ported/vehicle-kind';
import { setTimeZone } from './ported/format';
import { COMPANY_ZONE } from '../shared/time';
import { useGridRecords } from '../shared/gridExtras';
import './icons';
import './tracking.css';
import './tracking.fix.css';
// IT-0055: redesigned info card, map chips, timeline, date field and history panels
import './it0055.css';
// Fuel (8 Dec 2026): list fuel tag and Low fuel chip, route fuel pins, Playback Fuel Panel
import './fuel.css';
// IT-0053: header search 26px, like Grid View and Map View
import '../shared/header-26.css';

// Times show in the one clock of every page: the user's own computer's time zone (11 Dec 2026, the
// developer's request; was Asia/Riyadh), so a filter's picked time is the time shown, no hours shifted.
setTimeZone(COMPANY_ZONE);

/** A user limited to a group sees its sub-groups' vehicles too. */
function groupScope(
  groups: { id: string; name: string; parent_id?: string | null }[],
  top: string | null,
) {
  if (!top) return null;
  const root = groups.find((g) => g.name === top);
  const names = new Set([top]);
  if (!root) return names;
  const ids = new Set([root.id]);
  for (let grew = true; grew;) {
    grew = false;
    for (const g of groups)
      if (g.parent_id && ids.has(g.parent_id) && !ids.has(g.id)) {
        ids.add(g.id);
        names.add(g.name);
        grew = true;
      }
  }
  return names;
}

/** The vehicle category id the original's pictures use, from the Neon category label. */
const categoryId = (label: string | null | undefined) =>
  label
    ? label
        .trim()
        .toUpperCase()
        .replace(/&/g, '_')
        .replace(/[^A-Z0-9]+/g, '_')
        .replace(/^_+|_+$/g, '')
    : null;

const obj = (x: unknown): Record<string, unknown> =>
  x && typeof x === 'object' && !Array.isArray(x) ? (x as Record<string, unknown>) : {};
const str = (x: unknown) => (typeof x === 'string' && x.trim() ? x.trim() : null);
const num = (x: unknown) => (x == null || x === '' || !Number.isFinite(Number(x)) ? null : Number(x));
const HEAVY = /bus|truck|tanker|trailer|heavy|lorry|tipper|mixer|crane|dumper|prime mover/i;
const DAY_MS = 864e5;

function useNeonFleet(
  companyId: string,
  assetGroup: string | null,
): Fleet & { fuel: Map<string, VehicleFuel> } {
  const assets = useFleetAssets(companyId);
  const details = useVehicleDetails();
  const operators = useOperators({ company_id: Number(companyId) });
  const users = useFleetUsers(companyId);
  const devices = useFleetDevices(companyId);
  const groups = useFleetGroups(companyId);
  // Fuel Min / Max Threshold rules per vehicle (the shared fuel data's low / high levels, 25 Dec 2026)
  const limits = useFuelLimits(companyId);

  return useMemo(() => {
    const scope = groupScope(groups.data ?? [], assetGroup);
    const det = new Map((details.data ?? []).map((d) => [String(d.asset_id), d] as const));
    const groupId = new Map((groups.data ?? []).map((g) => [g.name, g.id]));
    const people = new Map((users.data ?? []).map((u) => [u.id, u.name?.trim() ?? '']));
    const fitted = new Map(
      (devices.data ?? []).filter((d) => d.asset_id).map((d) => [d.asset_id!, d.id]),
    );
    const list = (assets.data ?? [])
      .filter((a) => det.has(a.id) && (!scope || (a.asset_group && scope.has(a.asset_group))))
      // P-0079: sorted by plate, in natural order (2 before 10)
      .sort((a, b) => (a.plate_serial ?? '').localeCompare(b.plate_serial ?? '', undefined, { numeric: true }));
    const opTag = new Map((operators.data ?? []).map((o) => [o.id, o.tag_id?.trim() || ''] as const));
    const vehicles: FleetVehicle[] = list.map((a) => {
      const d = det.get(a.id)!;
      return {
        id: a.id,
        // P-0079: the call sign (tracked_asset.name) is no longer shown here: the page's vehicle
        // "name" is the plate ("—" without one) and the assigned operator's Tag ID is the second text.
        name: a.plate_serial?.trim() || '—',
        tagId: (d.operator_id && opTag.get(d.operator_id)) || '',
        plateNo: a.plate_serial ?? null,
        make: d.make ?? null,
        model: d.model ?? null,
        category: categoryId(d.category),
        odometerKm: d.odometer_km ?? null,
        speedLimitKmh: d.speed_limit_kmh ?? null,
        groupId: (a.asset_group && groupId.get(a.asset_group)) || null,
        deviceId: fitted.get(a.id) ?? null,
        details: {
          ...(d.operator_id ? { operatorId: d.operator_id } : {}),
          fleetManager: (d.fleet_manager_id && people.get(String(d.fleet_manager_id))) || '',
          supervisor: (d.supervisor_id && people.get(String(d.supervisor_id))) || '',
        },
      };
    });
    // Same rule as the original demo: vehicles with a tracker report, every 11th stays "Yet to Transmit".
    setDemoFleet(
      vehicles.map((v, index) => ({
        id: v.id,
        index,
        odometerKm: v.odometerKm,
        reporting: !!v.deviceId && index % 11 !== 10,
      })),
      (id) => vehicles.find((v) => v.id === id)?.groupId ?? null,
    );
    // Fuel (8 Dec 2026): each vehicle's demo fuel from the shared fuel data, with its tank, mileage,
    // own price and fuel type from vehicle_details and its sensor from asset_info.fuelMonitoring.
    // Never reported → "Yet to Transmit", no report for a day → "No Transmit" (sensor offline).
    const pos = new Map(demoPositions().map((p) => [p.assetId, p] as const));
    const attrsOf = new Map(list.map((a) => [a.id, obj(a.attributes)] as const));
    const inputs: FuelInput[] = vehicles.map((v) => {
      const d = det.get(v.id)!;
      const fm = obj(attrsOf.get(v.id)?.fuelMonitoring);
      const p = pos.get(v.id);
      return {
        id: v.id,
        plate: v.plateNo ?? v.name,
        heavy: HEAVY.test(`${d.category ?? ''} ${v.make ?? ''} ${v.model ?? ''}`),
        status: !p ? 'ytt' : Date.now() - Date.parse(p.ts) > DAY_MS ? 'notrans' : null,
        loc: p?.locationName ?? null,
        fuelType: str(d.fuel_type),
        capacity: num(d.tank_capacity_l),
        mileage: num(d.mileage_km_l),
        ownRate: num(d.cost_per_l),
        sensorType: str(fm.sensorType),
        sensorId: str(fm.sensorId),
        calibration: str(fm.calibration),
        ...limitFields(v.id, limits, fm),
      };
    });
    const fuel = fleetFuel(inputs);
    const error = assets.error ?? details.error ?? operators.error ?? null;
    return {
      fuel,
      vehicles,
      operators: (operators.data ?? []).map((o) => ({
        id: o.id,
        name: o.name,
        tagId: o.tag_id ?? '',
        contactNo: o.contact_no ?? '',
      })),
      groups: (groups.data ?? []).map((g) => ({ id: g.id, name: g.name })),
      isPending: assets.isPending || details.isPending,
      error: error ? new Error(error.message) : null,
      refetch: () => {
        void assets.refetch();
        void details.refetch();
        void operators.refetch();
      },
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    assets.data,
    details.data,
    operators.data,
    users.data,
    devices.data,
    groups.data,
    assetGroup,
    limits,
    assets.isPending,
    details.isPending,
    assets.error,
    details.error,
    operators.error,
  ]);
}

export default function TrackingScreen({ companyId, assetGroup }: ScreenContext) {
  const fleet = useNeonFleet(companyId, assetGroup);
  // IT-0053: Grid View's record per vehicle, for the filter options added from Grid View
  const gridExtras = useGridRecords(companyId, assetGroup);
  // Temperature Monitoring (22 Dec 2026): today's temperature of each vehicle, the same records as Map View
  useTempSetupSync(companyId);
  const tempRecs = useTempRecords(gridExtras.byId);
  useEffect(() => {
    const operatorOf = new Map(fleet.operators.map((o) => [o.id, o.name]));
    operatorNameOf.current = (id) => {
      const op = fleet.vehicles.find((v) => v.id === id)?.details.operatorId;
      return (op && operatorOf.get(op)) || null;
    };
  }, [fleet]);
  return (
    <SmartTrackPage scope="st-tracking">
      <DemoProvider value={fleet}>
        <TrackFuelContext.Provider value={fleet.fuel}>
          <TrackTempContext.Provider value={tempRecs}>
            <VehicleTracking gridExtras={gridExtras} />
          </TrackTempContext.Provider>
        </TrackFuelContext.Provider>
      </DemoProvider>
    </SmartTrackPage>
  );
}
