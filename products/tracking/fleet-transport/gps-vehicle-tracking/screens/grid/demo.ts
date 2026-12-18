// Grid View: the Neon vehicles with the approved design's demo activity (root CLAUDE.md §8: shown
// with a "Demo data" label). From Neon: name, plate, vehicle type (picture), operator, odometer,
// group, fleet manager, supervisor, geofences and whether a device is fitted. From the design's 24
// demo vehicles (demoRecords.ts): status, speed, location, indicators, sensors, alerts, vehicle
// status, immobilizer and last update. A vehicle gets the demo record with its plate, otherwise the
// next record in order; a vehicle without a device has not transmitted yet.
import { ampmText, fmtDate, zoned } from '../shared/time';
import { DEMO_RECORDS } from './demoRecords';
import { NOT_ASSIGNED, type DemoRecord, type GridVehicle } from './model';
import { noTransmitMs } from '../shared/noTransmit';
import truckPicture from './pictures/truck.png';
import vanPicture from './pictures/van.png';
import pickupPicture from './pictures/pickup.png';
import type { Vehicle } from './useFleetData';

/** The design's own (cut-out) pictures for its three vehicle kinds. */
const DESIGN_PICTURES: Record<string, string> = {
  SMALL_TRUCK_COVERED: truckPicture,
  VAN: vanPicture,
  PICKUP_1_CABIN: pickupPicture,
};

/** The moment the design's demo times were taken ("Last report just now" = Nov 23, 2026, 02:13 PM). */
const DESIGN_NOW = Date.parse('Nov 23, 2026, 02:13 PM');

// In company time, as Tracking shows it (bug sheet 4 Dec 2026, #7: it used the browser's own clock).
// "23 Nov 2026, 02:13:05 PM": the one date look (9 Dec 2026, `fmtDate`), the time as before.
const TIME_FORMAT = zoned('en-US', {
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hour12: true,
});
const DATE_FORMAT = { format: (ms: number) => `${fmtDate(ms)}, ${ampmText(TIME_FORMAT.format(ms))}` };
/** Grid View's last-update text ("23 Nov 2026, 02:13:05 PM", company time), also for Map View and Centralized Tracking. */
export const updatedStamp = (ms: number) => DATE_FORMAT.format(ms);

/** A vehicle that has not transmitted yet (no device), as the design's "Yet to Transmit" vehicles. */
function notTransmitted(record: DemoRecord): DemoRecord {
  return {
    ...record,
    status: 'Yet to Transmit',
    speed: '—',
    location: '—',
    updated: '—',
    lastReport: 'No report yet',
    sensors: record.sensors.map((s) => ({ ...s, value: '—' })),
    gps: 'No data',
    gpsSat: null,
    gsm: 'No data',
    intBat: 'No data',
    extBat: 'No data',
    extV: null,
    engine: 'No data',
    ac: record.ac === 'Not configured' ? record.ac : 'No data',
    seatbelt: record.seatbelt === 'Not configured' ? record.seatbelt : 'No data',
    frontDoor: record.frontDoor === 'Not configured' ? record.frontDoor : 'No data',
    backDoor: record.backDoor === 'Not configured' ? record.backDoor : 'No data',
  };
}

const formatKm = (km: number) => `${Math.round(km).toLocaleString('en-IN')} km`;

const BY_PLATE = new Map(DEMO_RECORDS.map((r) => [r.plate, r]));

/**
 * The demo record a vehicle gets: the one with its plate, otherwise the next one in order; a
 * vehicle without a device has not transmitted yet. Shared with Map View (IT-0041, bug sheet
 * 23-11-2026 Map View #2/#3) so both pages show the same status, speed, GPS, GSM and battery.
 */
export function demoRecordFor(plate: string | null, index: number, hasDevice: boolean) {
  const matched = (plate && BY_PLATE.get(plate)) || DEMO_RECORDS[index % DEMO_RECORDS.length]!; // the list is never empty
  return hasDevice ? matched : notTransmitted(matched);
}

/** The design's update time, moved forward so it is as recent today as in the design. */
export function demoUpdatedAt(record: DemoRecord, now: number): number | null {
  const designTime = Date.parse(record.updated);
  return Number.isNaN(designTime) ? null : designTime + (now - DESIGN_NOW);
}

/**
 * Bug #58: a vehicle is No Transmit only when its last report is older than the company's No Transmission
 * threshold (Partner Portal, shared/noTransmit.ts). A design record marked No Transmit that reported within
 * the threshold shows its last state instead (engine on: Idle, else Stopped); any record older than the
 * threshold is No Transmit.
 */
export function liveGridStatus(record: DemoRecord, updatedAt: number | null, now: number): DemoRecord['status'] {
  if (record.status === 'Yet to Transmit' || updatedAt == null) return record.status;
  if (now - updatedAt > noTransmitMs()) return 'No Transmit';
  if (record.status === 'No Transmit') return record.engine === 'On' ? 'Idle' : 'Stopped';
  return record.status;
}

/**
 * UMAR sheet 09-12-26, #18: a vehicle whose digital inputs are set up in Manage › Vehicle › Tracking shows AC, Seat
 * belt, Front door and Back door as "Not configured" unless that input is set up (A/C, Seatbelt, Door Sensor). Before, the
 * demo record decided it, so a Yet to transmit vehicle showed "No data" for sensors it does not have. Vehicles with no
 * input set up keep the demo record.
 */
function withInputs(record: DemoRecord, inputs: string[] | undefined): DemoRecord {
  if (!inputs?.length) return record;
  const has = (re: RegExp) => inputs.some((s) => re.test(s));
  const nc = (on: boolean, value: string) => (on ? value : 'Not configured');
  const door = has(/door/i);
  return {
    ...record,
    ac: nc(has(/^a\/?c$|air ?con/i), record.ac),
    seatbelt: nc(has(/seat ?belt/i), record.seatbelt),
    frontDoor: nc(door, record.frontDoor),
    backDoor: nc(door, record.backDoor),
  };
}

export function withDemoActivity(
  vehicles: Vehicle[],
  fencesOf: Map<string, string[]>,
  now: number,
  inputsOf?: Map<string, string[]>,
): GridVehicle[] {
  return vehicles.map((v, i) => {
    const record = withInputs(demoRecordFor(v.plate, i, !!v.deviceId), inputsOf?.get(v.id));
    const updatedAt = demoUpdatedAt(record, now);
    const picture = DESIGN_PICTURES[v.type.id];
    // the design record's own plate is replaced by the Neon vehicle's
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { plate: _designPlate, ...activity } = record;
    return {
      ...activity,
      id: v.id,
      order: v.index,
      name: v.name,
      plate: v.plate ?? '—',
      operator: v.operator?.name.trim() || NOT_ASSIGNED,
      odometer: v.odometerKm != null && v.odometerKm > 0 ? formatKm(v.odometerKm) : '—',
      group: v.groupName ?? '',
      typeLabel: v.type.label,
      reportType: v.vehicleType || v.category || null,
      image: picture ?? v.type.image,
      imageFit: picture ? 'contain' : 'cover',
      fleetManager: v.fleetManager,
      supervisor: v.supervisor,
      geofenceIds: fencesOf.get(v.id) ?? [],
      updated: updatedAt == null ? '—' : DATE_FORMAT.format(updatedAt),
      updatedAt,
      status: liveGridStatus(record, updatedAt, now),
    };
  });
}
