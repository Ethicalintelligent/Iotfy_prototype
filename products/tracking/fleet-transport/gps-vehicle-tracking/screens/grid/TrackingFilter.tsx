// IT-0069 (Heeba's approved prototype iterations/IT-0069, ?page=grid): Grid View's filter button opens
// Tracking's own Vehicle Filters panel (the panel Map View and Tracking use: same look, layout, options
// and "All" wording) instead of Grid View's drawer. It is Map View's `FilterPanel`, rendered with Map
// View's stylesheet scope (`ScopeAs`, as Centralized Tracking reuses Map View's Nearby dialog), fed
// with Grid View's vehicles. Matching: Map View's `passes` on each vehicle's Grid View values, and the
// added options (Unassigned operator, Installed sensors, Out-of-range, Device, Location) with Grid
// View's own rule (`passesExtras`).
import type { RefObject } from 'react';
import { ScopeAs } from '../smart-track/kit';
import {
  FilterPanel,
  NO_FILTER,
  passes,
  STATUS_FIELD,
  type Applied,
  type FilterField,
  type FilterSection,
} from '../map/FilterPanel';
import { extrasCount, NO_EXTRAS, passesExtras, type Extras } from '../shared/gridExtras';
import { isUnassigned, statusText, type GridVehicle, type StatusChoice } from './model';
import { fuelBand } from './fuel';
import { gt } from './locales';
import '../map/map.css';
import '../map/map.fix.css';
import '../map/icons';
import { useFuelMonitoring } from '../shared/fuelAccess';

export interface TrackingFilterState {
  applied: Applied;
  extras: Extras;
}
export const NO_TRACKING_FILTER: TrackingFilterState = { applied: NO_FILTER, extras: NO_EXTRAS };

/** Map View's sections (People, Vehicle, Sensors), the same order as on Tracking. The titles stay English: the panel
 *  compares them ('Sensors', 'People') and shows them in the language in use itself. */
const sections = (): FilterSection[] => [
  { title: 'People', fields: ['manager', 'supervisor', 'operator'] },
  { title: 'Vehicle', fields: ['type', STATUS_FIELD] },
  { title: 'Sensors', fields: ['ac', 'ignition', 'seatbelt', 'door'], toggles: true },
];
const STATUS_ORDER: Exclude<StatusChoice, 'all'>[] = [
  'Running',
  'Stopped',
  'Idle',
  'No Transmit',
  'Overspeed',
  'Towed',
  'Yet to Transmit',
];

const sortedUnique = (values: string[]) =>
  [...new Set(values.filter(Boolean))].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
const operatorOf = (v: GridVehicle) => (isUnassigned(v.operator) ? '' : v.operator);
const doorOf = (v: GridVehicle) =>
  v.frontDoor === 'Open' || v.backDoor === 'Open'
    ? 'Open'
    : v.frontDoor === 'Closed' || v.backDoor === 'Closed'
      ? 'Closed'
      : '';

/** A vehicle's values for the panel's fields (Map View's field ids). */
function attrsOf(v: GridVehicle): Record<string, string> {
  return {
    manager: v.fleetManager,
    supervisor: v.supervisor,
    operator: operatorOf(v),
    type: v.typeLabel,
    ac: v.ac,
    seatbelt: v.seatbelt,
    door: doorOf(v),
    ignition: v.engine === 'On' || v.engine === 'Off' ? v.engine : 'Not reported',
  };
}

/** Does a vehicle pass the panel's filters? */
export function passesTrackingFilter(v: GridVehicle, s: TrackingFilterState): boolean {
  return (
    passes({ id: v.id, name: v.plate, code: v.name, attrs: attrsOf(v), status: v.status }, s.applied) &&
    passesExtras(v, s.extras) &&
    // fuel design (8 Dec 2026): any of the ticked "Fuel level" chips
    (!s.extras.fuel?.length || s.extras.fuel.some((b) => fuelBand(v.fuel, b)))
  );
}

/** How many filters are set (for the filter button's count, as Map View). */
export const trackingFilterCount = (s: TrackingFilterState) =>
  (s.applied.statuses?.length ? 1 : 0) +
  Object.values(s.applied.fields).filter((v) => v.length > 0).length +
  (s.applied.picked !== null ? 1 : 0) +
  extrasCount(s.extras) +
  (s.extras.fuel?.length ? 1 : 0);

export function TrackingFilter({
  vehicles,
  geofences,
  state,
  status,
  anchor,
  onApply,
  onReset,
  onClose,
}: {
  vehicles: GridVehicle[];
  /** The company's geofences as [id, name]. */
  geofences: [string, string][];
  state: TrackingFilterState;
  /** The header pill's status (a single status chosen in the panel goes back to the pills). */
  status: StatusChoice;
  anchor: RefObject<HTMLElement>;
  onApply: (s: TrackingFilterState, status: StatusChoice) => void;
  onReset: () => void;
  onClose: () => void;
}) {
  // the Fuel sensor and Fuel level chips only for companies with Fuel Monitoring (N005)
  const fuelOn = useFuelMonitoring();
  const person = (id: string, label: string, icon: string, values: string[], placeholder: string): FilterField => ({
    id,
    label,
    icon,
    options: values,
    placeholder: values.length ? placeholder : gt('filter.noneYet'),
  });
  const fields: FilterField[] = [
    person('manager', gt('filter.fleetManager'), 'Network', sortedUnique(vehicles.map((v) => v.fleetManager)), gt('filter.selectFleetManager')),
    person('supervisor', gt('filter.supervisor'), 'Users', sortedUnique(vehicles.map((v) => v.supervisor)), gt('filter.selectSupervisor')),
    person('operator', gt('filter.vehicleOperator'), 'UserRound', sortedUnique(vehicles.map(operatorOf)), gt('filter.selectVehicleOperator')),
    { id: 'type', label: gt('filter.vehicleType'), icon: 'Box', options: sortedUnique(vehicles.map((v) => v.typeLabel)) },
    { id: 'ac', label: gt('filter.ac'), icon: 'Snowflake', options: ['On', 'Off'] },
    { id: 'seatbelt', label: gt('filter.seatBelt'), icon: 'Armchair', options: ['Fastened', 'Unfastened'] },
    { id: 'door', label: gt('filter.door'), icon: 'DoorOpen', options: ['Open', 'Closed'] },
    { id: 'ignition', label: gt('filter.ignition'), icon: 'KeyRound', options: ['On', 'Off', 'Not reported'] },
  ];
  const statuses = STATUS_ORDER.map((id) => ({
    id,
    label: `${statusText(id)} (${vehicles.filter((v) => v.status === id).length.toLocaleString()})`,
  }));
  // Tracking's place: the panel's top 8px inside the cards area, its right edge 16px from the window's
  // right edge, down to 8px above the window's bottom (at most Tracking's 833px).
  const placeAt = () => {
    const vw = document.documentElement.clientWidth;
    const vh = document.documentElement.clientHeight;
    // Arabic (right to left): the filter button is at the header's left, so the panel's left edge is 16px
    // from the window's left edge (the panel keeps its own width)
    const rtl = document.documentElement.dir === 'rtl';
    const w = rtl ? ((document.querySelector('.td-trkf.is-floating') as HTMLElement | null)?.offsetWidth ?? 0) : 0;
    return { right: rtl ? 16 + w : vw - 16, top: 55, height: Math.min(833, vh - 63) };
  };
  return (
    <ScopeAs scope="st-map">
      <FilterPanel
        id="vgv-trkf"
        title={gt('filter.title')}
        entity="Vehicle"
        fields={fields}
        statuses={statuses}
        markers={vehicles.map((v) => ({ id: v.id, name: v.plate, code: v.name || undefined, group: v.group || undefined }))}
        applied={state.applied}
        status={status}
        sections={sections()}
        anchor={anchor}
        section={() => anchor.current}
        placeAt={placeAt}
        extras={{ applied: state.extras, geofences, fuel: fuelOn }}
        onApply={(f, s, x) => onApply({ applied: f, extras: x }, s as StatusChoice)}
        onReset={onReset}
        onClose={onClose}
      />
    </ScopeAs>
  );
}
