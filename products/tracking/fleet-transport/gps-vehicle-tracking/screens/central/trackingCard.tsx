// IT-0082 (7 Dec 2026, Heeba): the "1 Map" layout's vehicle info card is Tracking's own card
// (tracking/ported/live-panel.tsx PlaybackPanel, the IT-0055 design: status-coloured date tab,
// picture + Plate Number, Operator, location, speedometer, Odometer, Vehicle Sensors, Running /
// Stopped / Idle), fed with Centralized Tracking's row, telemetry and day summary.
import type { Fuel } from '../shared/fuel';
import { fuelSensor, fuelTile } from '../tracking/fuel';
import { LivePanel, PANEL_STATUS } from '../tracking/ported/live-panel';
import { doorState } from '../tracking/ported/vehicle-kind';
import type { Summary } from './analysis';
import type { StatusId, Telemetry } from './demo';
import type { Row } from './fleet';
import { ct } from './locales';

export function TrackingCard({
  mode,
  row,
  status,
  speed,
  at,
  location,
  ignition,
  odometerKm,
  telemetry,
  summary,
  onExpand,
  openKey = 0,
  dates,
  activeDate,
  onDate,
  legend = false,
  fuelPct,
  fuel,
  fuelProgress = null,
}: {
  mode: 'live' | 'history';
  row: Row;
  /** Central's status id (moving, stopped, idle, overspeed, towed, offline, never) */
  status: StatusId;
  speed: number;
  /** the moment the card shows (live: last report, history: playback time) */
  at: number | null;
  location: [number, number] | null;
  ignition: boolean | null;
  odometerKm: number | null;
  telemetry?: Telemetry;
  summary: Summary | null;
  /** IT-0082: "Open full view" (the vehicle's full-screen Live Tracking / Track History popup) */
  onExpand?: () => void;
  /** IT-0082: a pin click changes it: the card opens again even when it was minimised */
  openKey?: number;
  /** 9 Dec 2026: the card's "Selected History Dates" (Tracking's own list: each day, the active one,
   *  a pick); with `legend` (Split, 1 Map) a legend only: colour dots from central.fix.css in date
   *  order, no selection */
  dates?: { day: string; range: string; noData: boolean }[];
  activeDate?: number;
  onDate?: (i: number) => void;
  legend?: boolean;
  /** Fuel design (8 Dec 2026): the tank level (live: now, history: at the replay moment); lights
   *  the card's fuel sensor icon. None without a sensor or a reading. */
  fuelPct?: number;
  /** The vehicle's fuel record for the shown day: Tracking's Fuel figure and pump icon (same
   *  card as Tracking). Undefined = no figure (e.g. a History day the shared data has no record for). */
  fuel?: Fuel;
  /** History: how far through the day the replay is (0–1); live: null */
  fuelProgress?: number | null;
}) {
  const k = telemetry;
  const op = row.vehicle.operator;
  return (
    // IT-0082: Tracking's own LivePanel, so minimise / expand work as on Tracking (minimised: the
    // small speed pill in the status colour with its expand button)
    <div className={legend ? 'mt-trkcard is-split' : 'mt-trkcard'}>
      <LivePanel
        key={openKey}
        tone="gray"
        speed={speed}
        status={PANEL_STATUS[status]}
        panel={{
          noVehicle: true,
          mode,
          plate: row.vehicle.code || row.name,
          img: row.vehicle.image,
          operator: op?.name.trim() || ct('common.notAssigned'),
          operatorId: op?.tagId || undefined,
          date: at ?? undefined,
          status: PANEL_STATUS[status],
          speed: speed,
          ignition: ignition ?? undefined,
          odometerKm: odometerKm ?? undefined,
          location: location ?? undefined,
          runningMin: summary?.runningMin,
          stoppedMin: summary?.stopMin,
          idleMin: summary?.idleMin,
          gpsSatellites: k ? (k.gps === false ? 0 : (k.satellites ?? undefined)) : undefined,
          batteryLevel: k?.internalBattery ?? undefined,
          vehicleBatteryV: k?.externalPowerV ?? undefined,
          externalPower: k?.externalPower ?? undefined,
          ac: k && k.inputs.includes('AC') ? (k.ac ?? undefined) : undefined,
          frontDoor: doorState(k, 'FRONT_DOOR', k?.frontDoor),
          backDoor: doorState(k, 'BACK_DOOR', k?.backDoor),
          ...(dates && dates.length > 1
            ? legend
              ? { historyDates: dates, mergedDates: true }
              : { historyDates: dates, activeDateIndex: activeDate ?? 0, onSelectDate: onDate }
            : {}),
          fuelPct,
          fuel: fuel ? fuelTile(fuel, fuelProgress) : undefined,
          fuelSensor: fuel ? fuelSensor(fuel) : undefined,
        }}
      />
      {onExpand && (
        // IT-0082: under the card's minimise button; a pin click only selects the vehicle
        <button
          type="button"
          className="mt-trkcard__open"
          onClick={onExpand}
          title={ct('common.openFullView')}
          aria-label={ct('common.openFullViewOf', { name: row.vehicle.code || row.name })}
        >
          <svg
            viewBox="0 0 24 24"
            width="11"
            height="11"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M15 3h6v6" />
            <path d="M9 21H3v-6" />
            <path d="M21 3l-7 7" />
            <path d="M3 21l7-7" />
          </svg>
        </button>
      )}
    </div>
  );
}
