// Temperature Monitoring (22 Dec 2026, the developer's request): whether a vehicle has a temperature
// sensor, and its reefer mileage. The vehicle form asks "Temperature sensor installed: Yes / No"
// (Manage › Vehicle › Temperature Monitoring); Temperature Setup lists only the "Yes" vehicles and sets
// their mileage with the reefer on / off. Both live in core.tracked_asset.asset_info.temperature
// (the vehicle's own settings field, as fuel monitoring), so no new column was needed.
// A vehicle saved before the question existed counts as "Yes" when it already has a temperature setup
// row (gps.vehicle_temp_settings) or a temperature input on its tracker (1-Wire "Temperature Sensor" or
// Bluetooth "Temperature / Humidity").

/** A probe's own range (29 Dec 2026, P-0152): multi-compartment reefers, each probe its own cargo. */
export interface ProbeRange {
  /** gps.cargo_profiles id the range was taken from (null: typed by hand) */
  profile: string | null;
  min: number;
  max: number;
}
export interface TempInfo {
  sensor?: 'Yes' | 'No';
  /** km/L while the reefer is running */
  mileageOn?: number | null;
  /** km/L while the reefer is off */
  mileageOff?: number | null;
  /** Per probe (index 0 = probe 1): its own range, or null = the vehicle's range (Cargo). Kept in
   *  asset_info.temperature.probeRanges (29 Dec 2026), so no new column was needed. */
  probeRanges?: (ProbeRange | null)[];
}

const obj = (v: unknown): Record<string, unknown> =>
  v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {};
const pos = (v: unknown) => (v == null || v === '' || !(Number(v) > 0) ? null : Number(v));

/** asset_info → the vehicle's temperature info. */
export function tempInfoOf(attributes: unknown): TempInfo {
  const t = obj(obj(attributes).temperature);
  return {
    sensor: t.sensor === 'Yes' || t.sensor === 'No' ? t.sensor : undefined,
    mileageOn: pos(t.mileageOn),
    mileageOff: pos(t.mileageOff),
    probeRanges: Array.isArray(t.probeRanges)
      ? t.probeRanges.map((x) => {
          const r = obj(x);
          const min = Number(r.min);
          const max = Number(r.max);
          return r.min != null && r.max != null && Number.isFinite(min) && Number.isFinite(max) && min < max
            ? { profile: typeof r.profile === 'string' && r.profile ? r.profile : null, min, max }
            : null;
        })
      : undefined,
  };
}

/** The tracker inputs that are a temperature sensor. */
export const ioHasTempSensor = (rows: readonly { kind?: string | null; signal?: string | null }[]) =>
  rows.some(
    (r) =>
      // on 1-Wire, or since 29 Dec 2026 a catalogue temperature sensor on a serial port
      (r.kind !== 'Analog' && r.signal === 'Temperature Sensor') ||
      (r.kind === 'Bluetooth' && r.signal === 'Temperature / Humidity'),
  );

/** Yes / No for a vehicle: its saved answer, else the fallback for vehicles saved before the question. */
export function hasTempSensorAnswer(attributes: unknown, fallback: () => boolean): boolean {
  const s = tempInfoOf(attributes).sensor;
  return s ? s === 'Yes' : fallback();
}
