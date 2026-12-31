// Tracking › Vehicle Filters › Fuel (30 Dec 2026, dev/irfan, the developer's request; prompt P-0149): replaces the
// list's "Low fuel" chip. Fuel level (All · Low · Normal · Max, the list card's level word), Litres (min – max) and
// Percentage (min – max) of the fuel in the tank now. Applied with the panel's Submit, cleared by Reset. Any set
// option keeps only vehicles with a fuel sensor that has a reading (offline sensors use their last reading).
// Since P-0157 (same day, the developer: "remove the litres option, show only percentage") no Litres row, and a
// Fuel sensor toggle (All · Online · Offline · No data · No sensor, the developer's pick of the extra filters).
// Since P-0160 (same day, the developer's screenshot) Fuel level and Fuel sensor are the panel's own multi-select
// dropdowns (as Fleet manager / Vehicle status), in the order Fuel level, Percentage, Fuel sensor.
// Since P-0163 (same day, the developer: "remove percentage option in filter") no Percentage row: Fuel level and
// Fuel sensor only.
import type React from 'react';
import type { Fuel } from '../shared/fuel';
import { FUEL_FULL_FROM_PCT, FUEL_LOW_BELOW_PCT, PumpIcon, fuelLevelWord, type FuelLevelKey } from './fuel';
import { Icon } from './icon';
import { MultiSelect } from './ported/kit';
import { T } from './locales';

/** The fuel sensor's state (P-0157), as Grid View's Fuel details names it. */
export type FuelSensorKey = 'online' | 'offline' | 'nodata' | 'none';
export function fuelSensorKey(f: Fuel | undefined): FuelSensorKey {
  if (!f || !f.hasSensor) return 'none';
  if (f.offline) return 'offline';
  if (f.noData) return 'nodata';
  return 'online';
}
const SENSOR_KEYS: FuelSensorKey[] = ['online', 'offline', 'nodata', 'none'];
const SENSOR_TEXT: Record<FuelSensorKey, string> = {
  online: 'fuelFilter.sOnline',
  offline: 'fuelFilter.sOffline',
  nodata: 'fuelFilter.sNoData',
  none: 'fuelFilter.sNone',
};

export interface FuelFilter {
  /** Level words ticked ([] = all). */
  level: FuelLevelKey[];
  /** Sensor states ticked ([] = all). */
  sensor: FuelSensorKey[];
}
export const NO_FUEL_FILTER: FuelFilter = { level: [], sensor: [] };

/** How many fuel options are set (level, sensor: one each) for the filter button's count. */
export const fuelFilterCount = (x: FuelFilter) => (x.level.length ? 1 : 0) + (x.sensor.length ? 1 : 0);

/** Does a vehicle's fuel now pass the fuel options? */
export function passesFuel(f: Fuel | undefined, x: FuelFilter): boolean {
  if (!fuelFilterCount(x)) return true;
  // the sensor state first: it is the only option that can keep vehicles without a reading or a sensor
  if (x.sensor.length && !x.sensor.includes(fuelSensorKey(f))) return false;
  if (!x.level.length) return true;
  // the level needs a reading
  if (!f || !f.hasSensor || f.noData) return false;
  const w = fuelLevelWord(f);
  return !!w && x.level.includes(w.key);
}

/** Short texts for the list's "Filtered:" line. */
export function fuelFilterValues(x: FuelFilter): string[] {
  const out: string[] = [];
  if (x.level.length) out.push(T('fuelFilter.xLevel', { v: x.level.map((k) => T(LEVEL_TEXT[k])).join(', ') }));
  if (x.sensor.length) out.push(T('fuelFilter.xSensor', { v: x.sensor.map((k) => T(SENSOR_TEXT[k])).join(', ') }));
  return out;
}

/** Each level's band of the tank %, after its name in the dropdown ("Low (below 15 %)"; P-0156, P-0160). */
const levelHint = (k: FuelLevelKey) =>
  T('fuelFilter.band_' + k, { low: FUEL_LOW_BELOW_PCT, full: FUEL_FULL_FROM_PCT, normalTo: FUEL_FULL_FROM_PCT - 1 });
const LEVEL_TEXT: Record<FuelLevelKey, string> = {
  low: 'fuel.levelLow',
  normal: 'fuel.levelNormal',
  full: 'fuel.levelFull',
};

/** The panel's Fuel section (its toggle-bar and row look). */
/** The dropdown the section uses; another page passes its own (Map View's panel, P-0162) with these props. */
export type FuelSelectProps = {
  id: string;
  value: string[];
  placeholder: string;
  searchPlaceholder: string;
  label: string;
  onChange: (v: string[]) => void;
  options: { value: string; label: string }[];
};
const TrackingSelect = ({ label, ...p }: FuelSelectProps) => <MultiSelect {...p} aria-label={label} />;

export function FuelFilterSection({
  id,
  value,
  set,
  Select = TrackingSelect,
}: {
  id: string;
  value: FuelFilter;
  set: (v: FuelFilter) => void;
  Select?: (p: FuelSelectProps) => React.ReactElement | null;
}) {
  /** One multi-select dropdown row (the panel's People / Vehicle row look); nothing ticked = all. */
  const select = <K extends string>(field: 'level' | 'sensor', label: string, icon: React.ReactNode, keys: K[], text: (k: K) => string, hint?: (k: K) => string) => {
    const rid = `td-trkf-${id}-fuel-${field}`;
    return (
      <div className="td-trkf__row">
        <span className="td-badge tone-brand" aria-hidden="true">
          {icon}
        </span>
        <label htmlFor={rid}>{label}</label>
        <Select
          id={rid}
          value={value[field]}
          placeholder={T(field === 'level' ? 'fuelFilter.selectLevel' : 'fuelFilter.selectSensor')}
          searchPlaceholder={T(field === 'level' ? 'fuelFilter.searchLevel' : 'fuelFilter.searchSensor')}
          label={label}
          onChange={(v) => set({ ...value, [field]: v as K[] })}
          options={keys.map((k) => ({ value: k, label: hint ? `${text(k)} (${hint(k)})` : text(k) }))}
        />
      </div>
    );
  };
  return (
    <section className="td-trkf__sec" aria-label={T('fuelFilter.title')}>
      <h4 className="td-trkf__sechead">{T('fuelFilter.title')}</h4>
      {select<FuelLevelKey>('level', T('fuelFilter.level'), <PumpIcon size={15} />, ['low', 'normal', 'full'], (k) => T(LEVEL_TEXT[k]), levelHint)}
      {select<FuelSensorKey>('sensor', T('fuelFilter.sensor'), <Icon name="RadioTower" size={15} />, SENSOR_KEYS, (k) => T(SENSOR_TEXT[k]))}
    </section>
  );
}
