// IT-0077 (Heeba's approved prototype, round 10): a vehicle pin on a Centralized Tracking map opens
// Grid View's own vehicle popup (screens/grid/popups, the same product): a Live map opens Live
// Tracking, a History map Track History on the selected date. The popup is exactly Grid View's
// (header actions, map, vehicle info card), fed with Centralized Tracking's own vehicle data through
// the adapter below. Fields Centralized Tracking does not have (indicators, sensors, alerts,
// immobilizer, vehicle status) come from the vehicle's Grid View demo record, as on Grid View
// (demo activity, labelled on the page).
import { useMemo } from 'react';
import { demoRecordFor } from '../grid/demo';
import type { GridVehicle, Status as GridStatus } from '../grid/model';
import { VehiclePopups, type OpenPopup } from '../grid/popups';
import type { PopupStep } from '../grid/popups/Frame';
import { clock12s, latLngText } from './analysis';
import { fmtLocalDate } from '../shared/time';
import type { StatusId, Telemetry } from './demo';
import type { Row } from './fleet';
import { ct, kmhText, kmText } from './locales';

const GRID_STATUS: Record<StatusId, GridStatus> = {
  moving: 'Running',
  stopped: 'Stopped',
  idle: 'Idle',
  overspeed: 'Overspeed',
  towed: 'Towed',
  offline: 'No Transmit',
  never: 'Yet to Transmit',
};
// "3 Dec 2026" (the one date look, 9 Dec 2026), on the browser's calendar like clock12s beside it.
const DATE = { format: (ms: number) => fmtLocalDate(new Date(ms)) };

function ago(ms: number) {
  const min = Math.round((Date.now() - ms) / 6e4);
  if (min < 1) return ct('popup.justNow');
  if (min < 60) return ct('popup.minAgo', { n: min });
  const h = Math.round(min / 60);
  return h < 48 ? ct('popup.hAgo', { n: h }) : ct('popup.daysAgo', { n: Math.round(h / 24) });
}

/** Centralized Tracking's row → the vehicle Grid View's popups show. */
export function toGridVehicle(r: Row, telemetry?: Telemetry): GridVehicle {
  const p = r.position;
  const rec = demoRecordFor(r.vehicle.code ?? null, r.vehicle.index, !!p);
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { plate: _designPlate, ...activity } = rec;
  const ts = p ? Date.parse(p.ts) : null;
  const odo = telemetry?.odometerKm ?? r.vehicle.odometerKm;
  return {
    ...activity,
    id: r.id,
    order: r.vehicle.index,
    name: r.name,
    plate: r.vehicle.code ?? '—',
    status: GRID_STATUS[r.status.id],
    speed: p ? kmhText(Math.round(p.speed ?? 0)) : '—',
    location: p ? (p.locationName ?? latLngText([p.lat, p.lng])) : '—',
    updated: ts == null ? '—' : `${DATE.format(ts)}, ${clock12s(ts)}`,
    lastReport: ts == null ? ct('popup.noReport') : ago(ts),
    engine: p?.ignition == null ? rec.engine : p.ignition ? 'On' : 'Off',
    operator: r.vehicle.operator?.name.trim() || 'Not assigned',
    odometer: odo != null && odo > 0 ? kmText(Math.round(odo).toLocaleString('en-IN')) : '—',
    group: r.vehicle.group ?? '',
    typeLabel: r.vehicle.typeLabel,
    image: r.vehicle.image ?? '',
    imageFit: 'contain',
    fleetManager: r.vehicle.manager,
    supervisor: r.vehicle.supervisor,
    geofenceIds: [],
    updatedAt: ts,
    home: p ? [p.lat, p.lng] : undefined,
    // Fuel design (8 Dec 2026): the same fuel as on the page (and Grid View)
    fuel: r.fuel,
    fuelYesterday: r.fuelYesterday,
  };
}

export function CentralPopups({
  open,
  rows,
  telemetryOf,
  onOpen,
  onClose,
  step,
}: {
  open: OpenPopup | null;
  rows: Row[];
  telemetryOf: (id: string) => Telemetry | undefined;
  onOpen: (o: OpenPopup) => void;
  onClose: () => void;
  /** 11 Dec 2026: previous / next shown vehicle in Track History */
  step?: PopupStep;
}) {
  // only built while a popup is open (the popups switch between these vehicles)
  const vehicles = useMemo(
    () => (open ? rows.map((r) => toGridVehicle(r, telemetryOf(r.id))) : []),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [open?.id, open?.kind, rows.length],
  );
  return (
    <VehiclePopups
      open={open}
      vehicles={vehicles}
      // Nearby's candidates: the whole fleet (bug sheet 4 Dec 2026, #8); here the popups already get every vehicle
      fleet={vehicles}
      onOpen={(o) => onOpen({ ...o, day: o.day ?? open?.day })}
      onClose={onClose}
      step={step}
      // IT-0082 (7 Dec 2026, Heeba): a pin shows only Live (from Live) or only Track History (from
      // History), a full-screen-like view without Grid View's header tabs
      bare
    />
  );
}
