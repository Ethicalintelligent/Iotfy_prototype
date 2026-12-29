// IT-0036. The custom parts of the Add / Edit Vehicle form (original `e8`, `CJ`, `YJ` with its
// tracker panes, fuel monitoring and calibration matrix, `OJ`): category details, the geofence
// picker with its map, and the Tracking Options tabs (tracker, dashcam, trailers).
import { useEffect, useRef, useState, type ReactNode } from 'react';
import L from 'leaflet';
import { Icon } from '../../smart-track/kit';
// registers the fuel alert icons used by the Fuel alert detection groups
import '../alerts/fuelAlerts';
import { AddLink, Check, Fieldset, FormCols, Fx, Pill, Portal, Select } from '../ui';
import {
  MapControls,
  SHAPES,
  fitTo,
  useLeaflet,
  zoneComplete,
  zoneLayer,
  type ZoneGeometry,
  type ZoneShape,
} from '../map';
import { str, type FormContext, type ListItem } from '../form/types';
import {
  blankRow,
  changeRow,
  findModel,
  isBus,
  isEarlier,
  isFilled,
  isFuelRow,
  isKept,
  kindName,
  modelKey,
  offeredList,
  rowProblem,
  rowsFromStored,
  sensorsFor,
  usedOn,
  withEngine,
  withPorts,
  type HwIface,
  type HwModel,
  type IoKind,
  type SensorRow,
} from './deviceCatalogue';
import { choice, keyOf, t } from '../locales';
import { CONS_LIMIT, DRAIN_WINDOW_MIN } from '../../dash/fuel/model';
import { DEFAULT_THEFT_THRESHOLD_L, THEFT_STABLE_MIN } from '../../shared/fuelTheft';
import { litres2 } from '../../shared/fuel';

/* ------------------------------------------------------------------ category details */

const CATEGORY_GROUP: Record<string, string> = {
  ...Object.fromEntries(
    [
      'SMALL_TRUCK_COVERED',
      'SMALL_TRUCK_UNCOVERED',
      'PICKUP_1_CABIN',
      'PICKUP_2_CABIN',
      'TANKER',
      'DUMPER_TRUCK',
      'HOOKLIFT',
      'CONCRETE_CARRIER',
      'CONCRETE_MIXER',
      'HEAVY_TRUCK',
      'CEMENT_BULKER',
      'FLATBED_TRUCK',
      'GARBAGE_COMPACTOR',
    ].map((k) => [k, 'Goods Carrier']),
  ),
  ...Object.fromEntries(['BUS', 'SMALL_BUS'].map((k) => [k, 'Staff Transport'])),
  ...Object.fromEntries(['AUTO', 'VAN'].map((k) => [k, 'Passenger'])),
  ...Object.fromEntries(
    [
      'STREET_SWEEPER',
      'TOWED_STREET_SWEEPER',
      'FIRE_RESCUE_TRUCK',
      'FORKLIFT',
      'BOBCAT',
      'LOADER',
      'ROAD_ROLLER_COMPACTOR',
      'CONCRETE_PUMP',
      'CRAWLER_EXCAVATOR',
    ].map((k) => [k, 'Service Vehicle']),
  ),
  ...Object.fromEntries(['BIKE', 'SCOOTY', 'VAN_DELIVERY'].map((k) => [k, 'Last Mile'])),
};
const CATEGORY_FIELDS: Record<string, { key: string; label: string; number?: boolean }[]> = {
  'Goods Carrier': [
    { key: 'loadCapacity', label: 'Load capacity (kg)', number: true },
    { key: 'bodyType', label: 'Body type' },
  ],
  'Staff Transport': [
    { key: 'seatingCapacity', label: 'Seating capacity', number: true },
    { key: 'routeName', label: 'Route name' },
  ],
  Passenger: [
    { key: 'seatingCapacity', label: 'Seating capacity', number: true },
    { key: 'permitType', label: 'Permit type' },
  ],
  'Service Vehicle': [
    { key: 'serviceKitId', label: 'Service kit ID' },
    { key: 'coverageArea', label: 'Coverage area' },
  ],
  'Last Mile': [
    { key: 'parcelCapacity', label: 'Parcel capacity', number: true },
    { key: 'deliveryZone', label: 'Delivery zone' },
  ],
};
export const CATEGORY_DETAIL_KEYS = [
  ...new Set(
    Object.values(CATEGORY_FIELDS)
      .flat()
      .map((f) => f.key),
  ),
];

export function CategoryDetails({ values, set, can }: FormContext) {
  const group = CATEGORY_GROUP[str(values.category)];
  if (!group) return null;
  return (
    <div className="vc-cat">
      <h4>{t(`veh.catDetails.${keyOf(group)}`)}</h4>
      <FormCols cols={3}>
        {CATEGORY_FIELDS[group]!.map((f) => (
          <Fx key={f.key} label={t(`veh.cat.${f.key}`)} id={`td-f-${f.key}`} field={f.key}>
            <input
              type={f.number ? 'number' : 'text'}
              min={f.number ? 0 : undefined}
              step={f.number ? 'any' : undefined}
              value={str(values[f.key])}
              onChange={(e) => set(f.key, e.target.value)}
              disabled={!can(f.key)}
            />
          </Fx>
        ))}
      </FormCols>
    </div>
  );
}

/* ------------------------------------------------------------------ geofence picker */

export interface ZoneItem extends ListItem {
  shape?: ZoneShape;
  geometry?: ZoneGeometry;
}

export function GeofencePicker({
  zones,
  value,
  onChange,
  onAdd,
  locked,
}: {
  zones: ZoneItem[];
  value: string[];
  onChange: (v: string[]) => void;
  onAdd?: () => void;
  /** The user may view but not change the geofences (P-0096): groups still expand. */
  locked?: boolean;
}) {
  // Groups holding a ticked zone start open (P-0096), as does the first group.
  const withTicked = () =>
    new Set<string>(zones.filter((z) => value.includes(z.id)).map((z) => z.shape ?? 'freeform'));
  const [closed, setClosed] = useState<Set<string>>(() => {
    const open = withTicked();
    return new Set(SHAPES.slice(1).map((s) => s.id).filter((s) => !open.has(s)));
  });
  // The zone list can arrive after the form opened: open the ticked zones' groups then too.
  const zoneSig = zones.map((z) => z.id).join(',');
  useEffect(() => {
    const open = withTicked();
    if (open.size)
      setClosed((c) => ([...c].some((s) => open.has(s)) ? new Set([...c].filter((s) => !open.has(s))) : c));
  }, [zoneSig, value.join(',')]); // eslint-disable-line react-hooks/exhaustive-deps
  const lockHint = locked ? t('veh.geofenceViewOnly') : undefined;
  const el = useRef<HTMLDivElement>(null);
  const { map, ready } = useLeaflet(el);
  const drawn = useRef<L.FeatureGroup | null>(null);
  const picked = zones.filter((z) => value.includes(z.id));
  const sig = value.join(',');
  useEffect(() => {
    const m = map.current;
    drawn.current?.remove();
    drawn.current = null;
    if (!ready || !m || !picked.length) return;
    const g = L.featureGroup();
    picked.forEach(
      (z) =>
        z.shape && zoneComplete(z.shape, z.geometry) && zoneLayer(z.shape, z.geometry).addTo(g),
    );
    drawn.current = g.addTo(m);
    const b = g.getBounds();
    if (b.isValid()) m.fitBounds(b.pad(0.35), { maxZoom: 16, animate: false });
  }, [ready, sig, zones]); // eslint-disable-line react-hooks/exhaustive-deps
  const toggle = (id: string) =>
    onChange(value.includes(id) ? value.filter((v) => v !== id) : [...value, id]);
  return (
    <div className="td-gpick">
      <Fx
        label={t('veh.geofence')}
        group
        hint={lockHint}
        extra={
          onAdd ? (
            <AddLink name={t('veh.geofence')} onOpen={onAdd} />
          ) : locked ? (
            <AddLink name={t('veh.geofence')} disabled title={lockHint} />
          ) : null
        }
      >
        <div className="td-gpick__list">
          {SHAPES.map((s) => {
            const list = zones.filter((z) => z.shape === s.id);
            const open = !closed.has(s.id);
            return (
              <div key={s.id} className="td-gpick__group">
                <button
                  type="button"
                  className="td-gpick__head"
                  aria-expanded={open}
                  onClick={() =>
                    setClosed((c) => {
                      const n = new Set(c);
                      if (n.has(s.id)) n.delete(s.id);
                      else n.add(s.id);
                      return n;
                    })
                  }
                >
                  <Icon name={open ? 'ChevronDown' : 'ChevronRight'} size={13} />
                  <span>{s.label}</span>
                  <em>{list.length}</em>
                </button>
                {open &&
                  list.map((z) => (
                    <Check
                      key={z.id}
                      className="td-gpick__item"
                      checked={value.includes(z.id)}
                      onChange={() => toggle(z.id)}
                      disabled={locked}
                    >
                      {z.label}
                    </Check>
                  ))}
              </div>
            );
          })}
        </div>
      </Fx>
      <Fx label={t('veh.fenceMapArea')} group>
        <div className="td-gpick__map">
          <div ref={el} className="td-gpick__leaflet" />
          <MapControls map={map} fit={() => map.current && fitTo(map.current, drawn.current)} />
          {!picked.length && (
            <div className="td-gpick__empty">
              <strong>{t('veh.noGeofence')}</strong>
              <span>{t('veh.tickFence')}</span>
            </div>
          )}
        </div>
      </Fx>
    </div>
  );
}

/* ------------------------------------------------------------------ tracking options */

const ANALOG_UNITS = ['V', 'mA', 'Ω', 'L', '°C', 'Kg', '%'];
const DEBUG = ['Enabled', 'Disabled'];
const CHANNELS = ['2', '4', '8'];
/** Fuel tank shapes offered in the vehicle form (more can be added with "+ Add"). */
export const TANK_SHAPES = [
  'Rectangle Tank',
  'Fuel Sensor',
  'Co-Efficient',
  'Oval Tank',
  'Vertical Cylinder',
  'Vertical Capsule',
  'Horizontal Cylinder',
  'Horizontal Capsule',
];
const FUEL_SENSORS: Record<string, string[]> = {
  Teltonika: ['Capacitive Fuel Probe (Analog)', 'Capacitive Fuel Probe (RS-485)'],
  Mechatronics: ['Eurosens Dominator', 'Eurosens Dominator BT', 'Eurosens Dominator Mini'],
};
// The Fuel Monitoring block: these fields plus Device Manufacturer / Model (after Fuel Sensor
// Type) and Calibrate Fuel (switch and calibration matrix). The thresholds and the reporting
// interval were removed on 8 Dec 2026 and put back on 10 Dec 2026 (the developer's requests).
// Fuel level threshold (%) removed again on 11 Dec 2026 (the developer's request); a stored
// value stays in asset_info.fuelMonitoring. The theft / refuelling thresholds moved into the
// Fuel Theft / Fuel Filled detection groups below on 14 Dec 2026 (same stored keys).
const FUEL_FIELDS: { key: string; label: string; options?: string[]; unit?: string }[] = [
  {
    key: 'sensorType',
    label: 'Fuel sensor type',
    options: ['Ultrasonic', 'Capacitive', 'Float', 'OEM Sensor'],
  },
  { key: 'sensorId', label: 'Device model ID' },
  { key: 'tankShape', label: 'Fuel tank shape / type', options: TANK_SHAPES },
  {
    key: 'consumptionSource',
    label: 'Fuel consumption source',
    options: ['Fuel Sensor', 'ECU / CAN Bus', 'Calculated from Mileage'],
  },
  {
    key: 'reportInterval',
    label: 'Fuel level reporting interval',
    options: ['30 sec', '1 min', '5 min', '10 min', '30 min'],
  },
  {
    key: 'calibration',
    label: 'Fuel sensor calibration status',
    options: ['Not Calibrated', 'In Progress', 'Calibrated'],
  },
];

/**
 * Fuel alert detection (14 Dec 2026, dev/irfan, the developer's request): the settings of the Fuel
 * Filling, Fuel Theft and Fuel Drain alerts, moved here from Manage › Alert Configuration and shown
 * beside Calibrate fuel. Stored with the vehicle in asset_info.fuelMonitoring; an empty value means
 * the default (shown greyed in the field), the thresholds' default being suggested from the tank.
 */
interface DetectField {
  key: string;
  unit?: 'L' | 'min' | '%' | 'km/L';
  def?: string;
  atLeast?: number;
  /** Highest allowed value (Consumption threshold: 100 %). */
  atMost?: number;
  options?: string[];
  /** Locale key (under veh.fdet) of a help line under the field. */
  hint?: string;
}
/**
 * Detection keys no longer shown, saved values kept unchanged (18 Dec 2026): Fuel Filled's Minimum fill
 * quantity (refuelThreshold) and Wait time after filling (fillWindow), prompt P-0023; Fuel Theft's
 * Detection window (drainWindow), prompt P-0024; Fuel High Consumption's Minimum mileage (minMileage),
 * prompt P-0025; Fuel Drain's Apply when (drainApplyWhen), prompt P-0026; Fuel Theft's Apply when
 * (theftApplyWhen), 21 Dec 2026, prompt P-0042 (Fuel decrease threshold back in its place).
 */
export const RETIRED_DETECTION_KEYS = [
  'refuelThreshold',
  'fillWindow',
  'drainWindow',
  'minMileage',
  'drainApplyWhen',
  'theftApplyWhen',
];
export const FUEL_DETECTION: { code: string; icon: string; fields: DetectField[] }[] = [
  {
    code: 'FUEL_FILL',
    icon: 'FuelFillDrop',
    // 18 Dec 2026 (the developer's request; prompt P-0023): one field, the wait before a fill is
    // confirmed. Detection only while Idle or Stopped; the rule is `detectFuelFills` in
    // shared/fuelFill.ts. Minimum fill quantity and Wait time after filling were removed.
    fields: [{ key: 'fillConfirmWait', unit: 'min', def: '5', atLeast: 0 }],
  },
  {
    code: 'FUEL_THEFT',
    icon: 'FuelLock',
    // 21 Dec 2026 (the developer's screenshot; prompt P-0042): only Fuel decrease threshold (L), empty =
    // 5 L shown greyed; "Apply when" (P-0024) removed, Idle and Stopped are always watched. The theft
    // rule (second reading after Running = baseline, total drop until the level is stable, raised only
    // when the total drop is at least this threshold) is `detectFuelThefts` in shared/fuelTheft.ts.
    // 22 Dec 2026 (the developer's screenshot; prompt P-0046): + Theft settle time (min), the minutes the
    // level must stop falling before the theft is counted (THEFT_STABLE_MIN, `theftSettleOf`).
    fields: [
      { key: 'theftThreshold', unit: 'L', def: String(DEFAULT_THEFT_THRESHOLD_L), atLeast: 0 },
      { key: 'theftSettleTime', unit: 'min', def: String(THEFT_STABLE_MIN), atLeast: 0 },
    ],
  },
  {
    code: 'FUEL_DRAIN',
    icon: 'FuelLossDrop',
    fields: [
      // 16 Dec 2026 (the developer's request): Fuel Drain = the tank's level reaches this minimum
      // level (e.g. 1 L); replaces the former Flat duration (min) / Level tolerance (%) (old saved
      // values are kept, no longer shown). No detection window (removed the same day, same request).
      // Apply when (drainApplyWhen) removed 18 Dec 2026 (the developer's request; prompt P-0026).
      { key: 'drainMinLevel', unit: 'L', def: '1', atLeast: 0 },
      // 22 Dec 2026 (the developer's screenshot; prompt P-0046): Detection window (min), the minutes the
      // level must stay at or below the Minimum fuel level before a Fuel Drain is raised (default 60).
      // A new key: the retired `drainWindow` was Fuel Theft's window (P-0024), its old values stay unused.
      { key: 'drainDetectWindow', unit: 'min', def: String(DRAIN_WINDOW_MIN), atLeast: 0 },
    ],
  },
  // Fuel High Consumption (18 Dec 2026, the developer's request; prompt P-0025; replaces the same
  // day's Minimum mileage (km/L)): a percentage below the vehicle's Mileage (km/L). Minimum acceptable
  // mileage = Mileage × (1 − % / 100), worked out per vehicle (`minKmplOf` in dash/fuel/model.ts);
  // a day under it is High Fuel Consumption. 0–100; empty = 18 % (CONS_LIMIT), shown greyed. Saved as
  // `consumptionLimit`, the key the 14 Dec percentage used.
  {
    code: 'FUEL_HIGH',
    icon: 'FuelHigh',
    fields: [{ key: 'consumptionLimit', unit: '%', def: String(CONS_LIMIT), atLeast: 0, atMost: 100 }],
  },
];
/** The starting threshold when none is set (the alerts' former suggestion: 10 % / 8 % of the tank). */
function suggestedDetection(key: string, capacity: number | null) {
  if (key === 'refuelThreshold') return capacity ? Math.round(capacity * 0.1) : 10;
  return null;
}
/**
 * A detection value's problem, or null (the alert form's former checks: a number, at least its minimum).
 * Every field is mandatory since 22 Dec 2026 (the developer's screenshot; prompt P-0046): `required`
 * reports an empty one (on save only, so an untouched form is not red).
 */
function detectionProblem(f: DetectField, raw: unknown, required = false) {
  const s = str(raw).trim();
  if (f.options) return null;
  if (s === '') return required ? t('veh.fdet.required') : null;
  const n = Number(s);
  if (!Number.isFinite(n) || n < 0) return t('veh.fdet.number');
  if (f.atLeast != null && n < f.atLeast) return t('veh.fdet.atLeast', { n: f.atLeast });
  if (f.atMost != null && n > f.atMost) return t('veh.fdet.atMost', { n: f.atMost });
  return null;
}
/** The first fuel alert detection problem of a vehicle's fuel monitoring values, or null; `required`:
 *  an empty field is a problem too (a vehicle with a fuel sensor, P-0046). */
export function detectionError(fuel: Record<string, unknown>, required = false) {
  for (const g of FUEL_DETECTION)
    for (const f of g.fields) {
      const e = detectionProblem(f, fuel[f.key], required);
      if (e) return `${t(`veh.fdet.${g.code}`)} › ${t(`veh.fdet.${f.key}`)}: ${e}`;
    }
  return null;
}

export interface TrackerConfig {
  make: string;
  model: string;
  /** The device saved on the vehicle (`make|model`): its saved sensors stay whatever the catalogue says. */
  savedModel: string;
  debugMode: string;
  imei: string;
  /** The inputs and outputs in use, each with its sensor from the Hardware Catalogue. */
  sensors: SensorRow[];
  fuelMonitoring: Record<string, unknown>;
}
export const emptyTracker = (): TrackerConfig => ({
  make: '',
  model: '',
  savedModel: '',
  debugMode: '',
  imei: '',
  sensors: [],
  fuelMonitoring: {},
});
/** Whether the tracker has a fuel sensor set up, on any interface. */
export const hasFuelSensor = (t: TrackerConfig) => t.sensors.some(isFuelRow);
export { ioHasFuelSensor } from './deviceCatalogue';
const listOf = <T,>(v: unknown, f: (x: Record<string, unknown>) => T): T[] =>
  Array.isArray(v) ? v.map((x) => f((x ?? {}) as Record<string, unknown>)) : [];
/** A tracker configuration from stored values (original `SA`). */
export function trackerFrom(v: Record<string, unknown>): TrackerConfig {
  return {
    make: str(v.make),
    model: str(v.model),
    savedModel: str(v.savedModel),
    debugMode: str(v.debugMode),
    imei: str(v.imei),
    sensors: rowsFromStored(v),
    fuelMonitoring:
      v.fuelMonitoring && typeof v.fuelMonitoring === 'object'
        ? (v.fuelMonitoring as Record<string, unknown>)
        : {},
  };
}
/** Choices saved as text: the value stays, the shown label is translated (unknown ones as they are). */
const opts = (l: string[], current = '') =>
  [...(current && !l.includes(current) ? [current] : []), ...l].map((x) => ({
    value: x,
    label: choice(x),
  }));
const positive = (v: unknown) => {
  const n = Number(v);
  return v !== '' && v != null && n > 0 ? n : null;
};

/** The calibration matrix check (original `GN`). */
function checkMatrix(rows: string[][], capacity: number | null) {
  const errors: string[] = [];
  const bad = new Set<string>();
  const pts = rows
    .map((r, i) => ({
      i,
      x: r[0] === '' ? null : Number(r[0]),
      y: r[1] === '' ? null : Number(r[1]),
    }))
    .filter((p): p is { i: number; x: number; y: number } => p.x !== null && p.y !== null);
  if (pts.length < 2) errors.push(t('veh.cal.atLeast2'));
  pts.forEach((p, k) => {
    const prev = pts[k - 1];
    if (prev && p.x <= prev.x) {
      bad.add(`${p.i}:0`);
      errors.push(t('veh.cal.readingHigher', { n: p.i + 1 }));
    }
    if (prev && p.y <= prev.y) {
      bad.add(`${p.i}:1`);
      errors.push(t('veh.cal.litresHigher', { n: p.i + 1 }));
    }
    if (capacity && p.y > capacity) {
      bad.add(`${p.i}:1`);
      errors.push(t('veh.cal.overCapacity', { n: p.i + 1, y: litres2(p.y), capacity: litres2(capacity) }));
    }
  });
  return { ok: errors.length === 0, points: pts.length, errors: errors.slice(0, 4), bad };
}
const matrixOf = (v: unknown): string[][] =>
  Array.isArray(v)
    ? v
        .filter(Array.isArray)
        .map((r) => [r[0] == null ? '' : String(r[0]), r[1] == null ? '' : String(r[1])])
    : [];
/** The error shown when "Calibrated" is chosen without a valid matrix (original `p0`). */
export function calibrationError(fuel: Record<string, unknown>, capacity: number | null) {
  return fuel.calibration !== 'Calibrated' ||
    (fuel.calibrate === true && checkMatrix(matrixOf(fuel.matrix), capacity).ok)
    ? null
    : t('veh.cal.fillFirst');
}

function Switch({
  on,
  onChange,
  label,
  showState = true,
}: {
  on: boolean;
  onChange: (v: boolean) => void;
  label: string;
  showState?: boolean;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      className={`ui-switch ${on ? 'is-on' : ''}`}
      onClick={() => onChange(!on)}
    >
      <span className="ui-switch__track">
        <span className="ui-switch__knob" />
      </span>
      {showState && <span>{on ? t('veh.on') : t('veh.off')}</span>}
    </button>
  );
}

function Sub({ title, icon, children }: { title: string; icon: string; children: ReactNode }) {
  return (
    <div className="vt-sub">
      <h4>
        <Icon name={icon} size={14} />
        {title}
      </h4>
      {children}
    </div>
  );
}
function ReadOnly({ label, value }: { label: string; value: string }) {
  return (
    <Fx label={label}>
      <input className="vt-ro" value={value} readOnly tabIndex={-1} />
    </Fx>
  );
}
/** The Hardware Catalogue for this company (deviceCatalogue.ts). */
export type Catalogue = readonly HwModel[];

export function TrackingOptions(
  ctx: FormContext & { catalogue: Catalogue },
) {
  const { values, set, lists, multi, catalogue } = ctx;
  const type = str(values.trackingType);
  const trailers = listOf(values.trailers, (t) => ({ ...trackerFrom(t), plate: str(t.plate) }));
  const dash = {
    make: '',
    model: '',
    channels: '',
    imei: '',
    ...(values.dashcam as Record<string, string> | undefined),
  };
  /** Adding a vehicle: a chosen device starts with Engine on Digital input 1. */
  const isNew = !str(values.vehicleId) && !multi;
  const tracking = type !== 'Dashcam';
  const dashcam = type === 'Dashcam' || type === 'Tracking + Dashcam';
  const [tab, setTab] = useState('tracking');
  // A save error on the device fields opens the Tracking tab so the field can be seen.
  const deviceErr = !!(
    ctx.errors?.trackerMake ||
    ctx.errors?.trackerModel ||
    ctx.errors?.sensors
  );
  const badTrailer = Object.keys(ctx.errors ?? {}).find(
    (k) => k.startsWith('trailers.') && !!ctx.errors?.[k],
  );
  const dashErr = Object.entries(ctx.errors ?? {}).some(
    ([k, e]) => k.startsWith('dashcam.') && !!e,
  );
  useEffect(() => {
    if (deviceErr) setTab('tracking');
    else if (dashErr) setTab('dashcam');
    else if (badTrailer) setTab(`trailer-${badTrailer.slice(9)}`);
  }, [deviceErr, dashErr, badTrailer]);
  const cfg = trackerFrom({
    ...values,
    make: values.trackerMake,
    model: values.trackerModel,
    imei: values.deviceImei,
    savedModel: values.trackerSaved,
  });
  const setCfg = (patch: Partial<TrackerConfig>) =>
    Object.entries(patch).forEach(([k, v]) =>
      set(k === 'make' ? 'trackerMake' : k === 'model' ? 'trackerModel' : k, v),
    );
  const setTrailer = (i: number, patch: Record<string, unknown>) =>
    set(
      'trailers',
      trailers.map((t, j) => (j === i ? { ...t, ...patch } : t)),
    );
  // A trailer's device fills its make / model (original X / rT).
  const pickTrailerDevice = (i: number, id: string) => {
    const spec = id ? (lists.deviceSpecs ?? []).find((x) => x.id === id) : undefined;
    setTrailer(
      i,
      spec ? { imei: id, make: spec.parent ?? '', model: spec.label } : { imei: id },
    );
  };
  const addTrailer = () => {
    set('trailers', [...trailers, { ...emptyTracker(), plate: '' }]);
    setTab(`trailer-${trailers.length}`);
  };
  const removeTrailer = (i: number) => {
    set(
      'trailers',
      trailers.filter((_, j) => j !== i),
    );
    setTab('tracking');
  };
  const imei = str(values.deviceImei);
  const shapes = (lists.tankShapes ?? []).map((x) => x.label);
  // Picking a device fills the tracker make / model from it (original behaviour).
  const specs = lists.deviceSpecs ?? [];
  const lastImei = useRef(imei);
  useEffect(() => {
    if (imei === lastImei.current) return;
    const spec = specs.find((s) => s.id === imei);
    if (imei && !spec) return;
    lastImei.current = imei;
    if (spec)
      setCfg({
        make: spec.parent ?? '',
        model: spec.label,
        sensors: isNew
          ? withEngine(findModel(catalogue, spec.parent ?? '', spec.label), cfg.sensors)
          : cfg.sensors.filter(isFilled),
      });
  }, [imei, specs]); // eslint-disable-line react-hooks/exhaustive-deps
  // Bug sheet #7 / #24 (the developer's rule): the IMEI lists offer only devices that are free:
  // not on another vehicle (tracker, dashcam or trailer) and not picked elsewhere in this form.
  // A device that is in use is not listed at all, so it can't be taken from another vehicle here.
  const devices = lists.devices ?? [];
  const self = str(values.vehicleId);
  const taken = [imei, dash.imei, ...trailers.map((t) => t.imei)].filter(Boolean);
  const deviceOpts = (own: string) =>
    devices
      .filter(
        (d) => d.id === own || ((!d.usedBy || d.usedBy === self) && !taken.includes(d.id)),
      )
      .map((d) => ({ value: d.id, label: d.label }));
  const imeiPick = {
    value: imei,
    onChange: (v: string) => set('deviceImei', v),
    disabled: !ctx.can('deviceImei'),
    onAdd:
      ctx.can('deviceImei') && ctx.canNest('device')
        ? () => ctx.openNested('device', 'deviceImei')
        : undefined,
    options: deviceOpts(imei),
  };
  const tabs = [
    ...(tracking ? [{ id: 'tracking', label: t('veh.tracking'), icon: 'Cpu' }] : []),
    ...(dashcam ? [{ id: 'dashcam', label: t('veh.dashcam'), icon: 'Camera' }] : []),
    ...trailers.map((_, i) => ({
      id: `trailer-${i}`,
      label: t('veh.trailerN', { n: i + 1 }),
      icon: 'Truck',
      remove: () => removeTrailer(i) as void,
    })),
  ] as { id: string; label: string; icon: string; remove?: () => void }[];
  const active = tabs.some((t) => t.id === tab) ? tab : tabs[0]?.id;
  const trailerAt = active?.startsWith('trailer-') ? Number(active.slice(8)) : -1;
  return (
    <div className={type ? 'vt' : 'vt is-off'}>
      {!type && <p className="gp-hint">{t('veh.pickTrackingType')}</p>}
      <Fieldset disabled={!type}>
        <div className="vt-tabs" role="tablist" aria-label={t('veh.trackingDevices')}>
          {tabs.map((tb) => (
            <span key={tb.id} className={tb.id === active ? 'vt-tab is-on' : 'vt-tab'}>
              <button
                type="button"
                role="tab"
                aria-selected={tb.id === active}
                onClick={() => setTab(tb.id)}
              >
                <Icon name={tb.icon} size={14} />
                {tb.label}
              </button>
              {tb.remove && (
                <button
                  type="button"
                  className="vt-tab__x"
                  onClick={tb.remove}
                  aria-label={t('veh.removeTab', { label: tb.label })}
                >
                  <Icon name="X" size={11} />
                </button>
              )}
            </span>
          ))}
          {!multi && (
            <button type="button" className="vt-tabs__add" onClick={addTrailer}>
              <Icon name="Plus" size={12} />
              {t('veh.addTrailer')}
            </button>
          )}
        </div>
        {active === 'tracking' && (
          <TrackerPane
            cfg={cfg}
            catalogue={catalogue}
            onChange={setCfg}
            tankShapes={shapes}
            tankCapacity={positive(values.fuelCapacity)}
            mileageTarget={positive(values.mileage)}
            imei={multi ? undefined : imeiPick}
            multi={multi}
            isNew={isNew}
            field="sensors"
            tried={!!ctx.errors?.sensors}
            errors={{ make: ctx.errors?.trackerMake, model: ctx.errors?.trackerModel }}
          />
        )}
        {active === 'dashcam' && (
          <DashcamPane
            catalogue={catalogue}
            value={dash}
            onChange={(p) => set('dashcam', { ...dash, ...p })}
            devices={multi ? undefined : deviceOpts(dash.imei)}
            errors={{
              make: ctx.errors?.['dashcam.make'],
              model: ctx.errors?.['dashcam.model'],
              channels: ctx.errors?.['dashcam.channels'],
              imei: ctx.errors?.['dashcam.imei'],
            }}
          />
        )}
        {trailerAt >= 0 && trailers[trailerAt] && (
          <TrackerPane
            key={trailerAt}
            cfg={trailers[trailerAt]!}
            field={`trailers.${trailerAt}`}
            tried={!!ctx.errors?.[`trailers.${trailerAt}`]}
            catalogue={catalogue}
            onChange={(p) => setTrailer(trailerAt, p)}
            tankShapes={shapes}
            imei={{
              value: trailers[trailerAt]!.imei,
              options: deviceOpts(trailers[trailerAt]!.imei),
              onChange: (v) => pickTrailerDevice(trailerAt, v),
            }}
            head={
              <Sub title={t('veh.trailerN', { n: trailerAt + 1 })} icon="Truck">
                <FormCols cols={3}>
                  <Fx label={t('veh.trailerPlate')} id={`vt-tr${trailerAt + 1}-plate`}>
                    <input
                      value={trailers[trailerAt]!.plate}
                      placeholder={t('veh.trailerPlatePh')}
                      onChange={(e) => setTrailer(trailerAt, { plate: e.target.value })}
                    />
                  </Fx>
                </FormCols>
              </Sub>
            }
          />
        )}
      </Fieldset>
    </div>
  );
}

function DashcamPane({
  catalogue,
  value,
  onChange,
  devices,
  errors,
}: {
  catalogue: Catalogue;
  /** Errors by part (make / model / channels / imei): bug sheet #46. */
  errors?: Record<string, string | null | undefined>;
  value: { make: string; model: string; channels: string; imei: string };
  onChange: (p: Partial<{ make: string; model: string; channels: string; imei: string }>) => void;
  devices?: { value: string; label: string; disabled?: boolean }[];
}) {
  const list = offeredList(catalogue, true);
  const models = value.make ? (list[value.make] ?? []) : Object.values(list).flat();
  const none = !Object.keys(list).length;
  return (
    <Sub title={t('veh.dashcamDevice')} icon="Camera">
      {none && <HwNote>{t('veh.hw.noDashcams')}</HwNote>}
      {!none && !!value.model && !models.includes(value.model) && (
        <HwNote tone="amber">{t('veh.hw.notOffered')}</HwNote>
      )}
      <FormCols cols={3}>
        <Fx
          label={t('veh.deviceManufacturer')}
          id="vt-dc-make"
          required
          error={errors?.make}
          field="dashcam.make"
        >
          <Select
            value={value.make}
            onChange={(v) =>
              onChange({ make: v, model: list[v]?.includes(value.model) ? value.model : '' })
            }
            options={opts(Object.keys(list), value.make)}
            placeholder={t('veh.selectManufacturer')}
          />
        </Fx>
        <Fx
          label={t('veh.deviceModel')}
          id="vt-dc-model"
          required
          error={errors?.model}
          field="dashcam.model"
        >
          <Select
            value={value.model}
            onChange={(v) => onChange({ model: v })}
            options={opts(models, value.model)}
            placeholder={t('veh.selectModel')}
          />
        </Fx>
        <Fx
          label={t('veh.channels')}
          id="vt-dc-ch"
          required
          error={errors?.channels}
          field="dashcam.channels"
        >
          <Select
            value={value.channels}
            onChange={(v) => onChange({ channels: v })}
            options={opts(CHANNELS, value.channels)}
            placeholder={t('veh.selectChannels')}
          />
        </Fx>
        {devices && (
          <Fx
            label={t('veh.imeiNo')}
            id="vt-dc-imei"
            required
            error={errors?.imei}
            field="dashcam.imei"
          >
            <Select
              value={value.imei}
              onChange={(v) => onChange({ imei: v })}
              options={devices}
              placeholder={t('veh.selectImeiNumber')}
            />
          </Fx>
        )}
      </FormCols>
    </Sub>
  );
}

/** A line of plain information in the tracking panes. */
function HwNote({ tone, children }: { tone?: 'amber' | 'red'; children: ReactNode }) {
  return <p className={tone ? `vt-note vt-note--${tone}` : 'vt-note'}>{children}</p>;
}

/** The form's sections, each with the interfaces it shows. */
const IO_SECTIONS: { title: string; icon: string; kinds: IoKind[] }[] = [
  { title: 'veh.digitalIo', icon: 'CircleDot', kinds: ['Digital input', 'Digital output'] },
  { title: 'veh.analogIo', icon: 'SlidersVertical', kinds: ['Analog'] },
  { title: 'veh.oneWire', icon: 'CircleDot', kinds: ['1-Wire'] },
  { title: 'veh.bluetoothSensor', icon: 'Satellite', kinds: ['Bluetooth'] },
  { title: '', icon: 'Cpu', kinds: ['RS232'] },
  { title: '', icon: 'Cpu', kinds: ['RS485'] },
];

function TrackerPane({
  cfg,
  catalogue,
  onChange,
  head,
  tankCapacity,
  mileageTarget,
  tankShapes = TANK_SHAPES,
  imei,
  errors,
  field,
  tried = false,
  isNew = false,
  multi = false,
}: {
  errors?: { make?: string | null; model?: string | null };
  /** The error key of the sensors (a failed Save scrolls to it). */
  field: string;
  /** Save was refused: missing choices are marked too. */
  tried?: boolean;
  isNew?: boolean;
  /** Multi-Edit: the Fuel data configuration is not shown (it belongs to each vehicle). */
  multi?: boolean;
  cfg: TrackerConfig;
  catalogue: Catalogue;
  onChange: (p: Partial<TrackerConfig>) => void;
  head?: ReactNode;
  tankCapacity?: number | null;
  /** The Fuel section's Mileage (km/L). */
  mileageTarget?: number | null;
  tankShapes?: string[];
  imei?: {
    value: string;
    onChange: (v: string) => void;
    options: { value: string; label: string; disabled?: boolean }[];
    disabled?: boolean;
    onAdd?: () => void;
  };
}) {
  // One interface at a time, or all of them; only a view, nothing is saved.
  const [only, setOnly] = useState('all');
  const list = offeredList(catalogue, false);
  const makes = Object.keys(list);
  const models = cfg.make ? (list[cfg.make] ?? []) : [...new Set(Object.values(list).flat())];
  const hw = findModel(catalogue, cfg.make, cfg.model);
  const kinds = hw && !hw.noSensors ? hw.ifaces.map((i) => i.kind) : [];
  const shown = (kinds as string[]).includes(only) ? only : 'all';
  const pick = (make: string, model: string) => {
    const next = findModel(catalogue, make, model);
    onChange({
      make: next?.make ?? make,
      model,
      sensors: isNew ? withEngine(next, cfg.sensors) : cfg.sensors.filter(isFilled),
    });
  };
  return (
    <div className="vt-pane">
      {head}
      <Sub title={t('veh.device')} icon="Cpu">
        {!makes.length && <HwNote>{t('veh.hw.noDevices')}</HwNote>}
        <FormCols cols={3}>
          <Fx
            label={t('veh.deviceManufacturer')}
            id="vt-make"
            required
            error={errors?.make}
            field={errors ? 'trackerMake' : undefined}
          >
            <Select
              value={cfg.make}
              onChange={(v) => pick(v, list[v]?.includes(cfg.model) ? cfg.model : '')}
              options={opts(makes, cfg.make)}
              placeholder={t('veh.selectDeviceManufacturer')}
            />
          </Fx>
          <Fx
            label={t('veh.deviceModel')}
            id="vt-model"
            required
            error={errors?.model}
            field={errors ? 'trackerModel' : undefined}
          >
            <Select
              value={cfg.model}
              onChange={(v) => pick(cfg.make, v)}
              options={opts(models, cfg.model)}
              placeholder={t('veh.selectDeviceModel')}
            />
          </Fx>
          {imei && (
            <Fx
              label={t('veh.imeiNo')}
              id="vt-imei"
              extra={imei.onAdd && <AddLink name={t('veh.device')} onOpen={imei.onAdd} />}
            >
              <Select
                value={imei.value}
                onChange={imei.onChange}
                options={imei.options}
                disabled={imei.disabled}
                placeholder={t('veh.selectImeiNo')}
              />
            </Fx>
          )}
          <Fx label={t('veh.debuggingMode')} id="vt-debug">
            <Select
              value={cfg.debugMode}
              onChange={(v) => onChange({ debugMode: v })}
              options={opts(DEBUG, cfg.debugMode)}
              placeholder={t('veh.selectDebuggingMode')}
            />
          </Fx>
          {kinds.length > 0 && (
            <Fx
              label={t('veh.hw.interface')}
              id="vt-iface"
              hint={shown === 'all' ? undefined : t('veh.hw.onlyThis')}
            >
              <Select
                value={shown}
                onChange={setOnly}
                options={[
                  { value: 'all', label: t('veh.hw.allInterfaces') },
                  ...kinds.map((k) => ({ value: k, label: kindName(k) })),
                ]}
              />
            </Fx>
          )}
        </FormCols>
        {!!hw && !hw.offered && <HwNote tone="amber">{t('veh.hw.notOffered')}</HwNote>}
      </Sub>
      <div data-field={field}>
        <Sensors
          cfg={cfg}
          hw={hw}
          only={shown}
          tried={tried}
          onChange={(sensors) => onChange({ sensors })}
          fuel={(r) => (
            <FuelMonitoring
              value={cfg.fuelMonitoring}
              unit={r.unit}
              sensor={r.sensorId ? { make: r.make, model: r.model } : undefined}
              capacity={tankCapacity ?? null}
              target={mileageTarget ?? null}
              tankShapes={tankShapes}
              multi={multi}
              onChange={(f) => onChange({ fuelMonitoring: f })}
            />
          )}
        />
      </div>
    </div>
  );
}

/** The tracker's inputs and outputs, from the chosen device's interfaces in the Hardware Catalogue. */
function Sensors({
  cfg,
  hw,
  only,
  tried,
  onChange,
  fuel,
}: {
  cfg: TrackerConfig;
  hw: HwModel | undefined;
  only: string;
  tried: boolean;
  onChange: (r: SensorRow[]) => void;
  fuel: (r: SensorRow) => ReactNode;
}) {
  const rows = withPorts(hw, cfg.sensors);
  const same = modelKey(cfg.make, cfg.model) === cfg.savedModel;
  const patch = (r: SensorRow, next: SensorRow) => onChange(rows.map((x) => (x === r ? next : x)));
  const remove = (r: SensorRow) => onChange(rows.filter((x) => x !== r));
  const problems = new Map(rows.map((r) => [r, rowProblem(hw, rows, r)]));
  // Sensors the form's rows cannot show: saved without make / model, or not offered on this device.
  const apart = rows.filter((r) => isEarlier(r) || problems.get(r)?.gone);
  const fuelRow = rows.find(isFuelRow);
  const fuelPart = (r: SensorRow) =>
    !isFuelRow(r) ? null : r === fuelRow ? (
      fuel(r)
    ) : (
      <p className="gp-hint">{t('veh.hw.sharedFuel')}</p>
    );
  const device = `${cfg.make} ${cfg.model}`.trim();
  const live = hw && !hw.noSensors ? hw.ifaces : [];
  return (
    <>
      {apart.map((r, i) => {
        const kept = isKept(r, same) || isEarlier(r);
        const p = problems.get(r);
        return (
          <div key={`apart-${i}`}>
            <div className={kept ? 'vt-saved' : 'vt-saved is-bad'}>
              <span>
                <b>
                  {kindName(r.kind)} {r.port}:{' '}
                  {r.model ? `${r.make} ${r.model}` : choice(r.signal || r.category) || r.unit}
                </b>{' '}
                {isEarlier(r) && <Pill tone="gray">{t('veh.hw.savedEarlier')}</Pill>}
                <small>
                  {isEarlier(r)
                    ? (p?.text ?? t('veh.hw.savedEarlierHint'))
                    : kept
                      ? t('veh.hw.keptGone')
                      : p?.text}
                </small>
              </span>
              <button
                type="button"
                className="vt-rm"
                onClick={() => remove(r)}
                aria-label={t('veh.deleteRow', { label: kindName(r.kind), n: r.port })}
              >
                <Icon name="Trash" size={14} />
              </button>
            </div>
            {fuelPart(r)}
          </div>
        );
      })}
      {hw?.noSensors && <HwNote>{t('veh.hw.noneNeeded', { device })}</HwNote>}
      {hw && !hw.noSensors && !live.length && (
        <HwNote tone="amber">{t('veh.hw.noInterfaces', { device })}</HwNote>
      )}
      {!hw && <HwNote>{t('veh.hw.chooseModel')}</HwNote>}
      {IO_SECTIONS.map((sec) => {
        const on = sec.kinds.flatMap((k) =>
          only === 'all' || only === k ? live.filter((i) => i.kind === k) : [],
        );
        if (!on.length) return null;
        return (
          <Sub key={sec.kinds[0]} title={sec.title ? t(sec.title) : sec.kinds[0]!} icon={sec.icon}>
            {on.map((i) => {
              const mine = rows
                .filter((r) => r.kind === i.kind && !apart.includes(r))
                .sort((a, b) => a.port - b.port);
              const total = i.ports * i.perPort;
              const count = rows.filter((r) => r.kind === i.kind).length;
              const free = Array.from({ length: i.ports }, (_, n) => n + 1).find(
                (port) => usedOn(rows, { kind: i.kind, port }) < i.perPort,
              );
              return (
                <div key={i.kind}>
                  {sec.kinds.length > 1 && <p className="vt-cap">{kindName(i.kind)}</p>}
                  {!i.sensors.length && (
                    <HwNote>{t('veh.hw.noSensors', { iface: kindName(i.kind) })}</HwNote>
                  )}
                  {mine.map((r, n) => {
                    const p = problems.get(r);
                    return (
                      <div key={n}>
                        <SensorFields
                          row={r}
                          rows={rows}
                          iface={i}
                          at={n}
                          error={p && (!p.soft || tried) && !(p.full && isKept(r, same)) ? p.text : null}
                          onChange={(x) => patch(r, x)}
                          onRemove={isBus(i.kind) && mine.length > 1 ? () => remove(r) : undefined}
                        />
                        {fuelPart(r)}
                      </div>
                    );
                  })}
                  {isBus(i.kind) && !!i.sensors.length && (
                    <div className="vt-more">
                      <span className="gp-hint">
                        {count >= total
                          ? t('veh.hw.busFull', { iface: kindName(i.kind), n: total })
                          : ''}
                      </span>
                      <button
                        type="button"
                        className="td-btn td-btn--primary"
                        disabled={count >= total || !free}
                        onClick={() => onChange([...rows, blankRow(i.kind, free)])}
                      >
                        {t('veh.addMore')}
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </Sub>
        );
      })}
    </>
  );
}

/** One port: sensor category, make and model, then the settings that input needs. */
function SensorFields({
  row: r,
  rows,
  iface: i,
  at,
  error,
  onChange,
  onRemove,
}: {
  row: SensorRow;
  rows: readonly SensorRow[];
  iface: HwIface;
  at: number;
  error: string | null;
  onChange: (r: SensorRow) => void;
  onRemove?: () => void;
}) {
  const id = `vt-${r.kind.replace(/\W/g, '')}${at}`;
  const all = sensorsFor(i, r.port);
  const cats = [...new Set(all.map((x) => x.category))];
  const inCat = all.filter((x) => x.category === r.category);
  const makes = [...new Set(inCat.map((x) => x.make))];
  const models = inCat
    .filter((x) => x.make === r.make)
    .map((x) => ({ value: x.id, label: x.model }));
  const up = (p: Partial<SensorRow>) => onChange(changeRow(i, r, p));
  const digital = r.kind === 'Digital input' || r.kind === 'Digital output';
  const portName = (n: number) =>
    r.kind === 'Digital input'
      ? t('veh.digital.inputN', { n })
      : r.kind === 'Digital output'
        ? t('veh.digital.outputN', { n })
        : r.kind === 'Analog'
          ? t('veh.analogN', { n })
          : `${kindName(r.kind)} ${n}`;
  const portLabel =
    r.kind === 'Digital input'
      ? t('veh.digital.inputNo')
      : r.kind === 'Digital output'
        ? t('veh.digital.outputNo')
        : r.kind === 'Analog'
          ? t('veh.analogNo')
          : t('veh.serialNo', { name: kindName(r.kind) });
  const range = r.kind === '1-Wire' ? ['minC', 'maxC'] : r.kind === 'Analog' ? ['minAct', 'maxAct'] : ['min', 'max'];
  const hasRange = r.kind === 'Analog' || r.kind === '1-Wire' || r.kind === 'Bluetooth';
  return (
    <div className={error ? 'vt-sensor is-bad' : 'vt-sensor'}>
      <div className="vt-row vt-row--sensor">
        {isBus(r.kind) && i.ports > 1 ? (
          <Fx label={portLabel} id={`${id}-port`}>
            <Select
              value={String(r.port)}
              onChange={(v) => up({ port: Number(v) })}
              options={Array.from({ length: i.ports }, (_, n) => ({
                value: String(n + 1),
                label: portName(n + 1),
                disabled: n + 1 !== r.port && usedOn(rows, { kind: r.kind, port: n + 1 }) >= i.perPort,
              }))}
            />
          </Fx>
        ) : (
          <ReadOnly label={portLabel} value={portName(r.port)} />
        )}
        <Fx label={t('veh.hw.category')} id={`${id}-cat`}>
          <Select
            value={r.category}
            onChange={(v) => up({ category: v })}
            options={opts(cats, r.category)}
            placeholder={t('veh.hw.selectCategory')}
          />
        </Fx>
        <Fx label={t('veh.hw.make')} id={`${id}-make`}>
          <Select
            value={r.make}
            onChange={(v) => up({ make: v })}
            options={opts(makes, r.make)}
            disabled={!r.category}
            placeholder={t('veh.hw.selectMake')}
          />
        </Fx>
        <Fx label={t('veh.hw.model')} id={`${id}-model`}>
          <Select
            value={r.sensorId}
            onChange={(v) => up({ sensorId: v })}
            options={models}
            disabled={!r.make}
            placeholder={t('veh.hw.selectModel')}
          />
        </Fx>
        {digital ? (
          <Fx label={t('veh.reverse')} group>
            <span className={r.signal === 'Engine' ? 'vt-rev is-hidden' : 'vt-rev'}>
              <Check checked={r.reverse} onChange={(v) => up({ reverse: v })}>
                <span className="vt-sr">
                  {t(`veh.digital.${r.kind === 'Digital input' ? 'input' : 'output'}Reverse`, { n: r.port })}
                </span>
              </Check>
            </span>
          </Fx>
        ) : onRemove ? (
          <button
            type="button"
            className="vt-rm"
            onClick={onRemove}
            aria-label={t('veh.deleteRow', { label: kindName(r.kind), n: at + 1 })}
          >
            <Icon name="Trash" size={14} />
          </button>
        ) : (
          <span />
        )}
      </div>
      {hasRange && !!r.category && (
        <div className="vt-row vt-row--limits">
          {r.kind === 'Analog' && (
            <Fx label={t('veh.analogInput')} id={`${id}-unit`}>
              <Select
                value={r.unit}
                onChange={(v) => up({ unit: v })}
                options={opts(ANALOG_UNITS, r.unit)}
                placeholder={t('veh.selectAnalogInput')}
              />
            </Fx>
          )}
          {(['min', 'max'] as const).map((k, n) => (
            <Fx key={k} label={t(`veh.${range[n]}`)} id={`${id}-${k}`}>
              <input
                type="number"
                step="any"
                value={r[k]}
                placeholder={r.kind === 'Analog' ? undefined : n ? '40' : '-20'}
                onChange={(e) => up({ [k]: e.target.value })}
              />
            </Fx>
          ))}
        </div>
      )}
      {error && <p className="td-fx__err">{error}</p>}
    </div>
  );
}

function MatrixPill({ rows, capacity }: { rows: string[][]; capacity: number | null }) {
  const c = checkMatrix(rows, capacity);
  return (
    <Pill tone={c.ok ? 'green' : 'amber'}>
      {c.ok ? t('veh.cal.validPoints', { n: c.points }) : t('veh.cal.incomplete')}
    </Pill>
  );
}

export function FuelMonitoring({
  value,
  unit,
  capacity,
  target,
  tankShapes,
  multi = false,
  sensor,
  onChange,
}: {
  value: Record<string, unknown>;
  /** The vehicle's fuel sensor from the Hardware Catalogue: its make and model are shown, not typed. */
  sensor?: { make: string; model: string };
  unit: string;
  capacity: number | null;
  target: number | null;
  tankShapes: string[];
  multi?: boolean;
  onChange: (v: Record<string, unknown>) => void;
}) {
  const [editing, setEditing] = useState<'first' | 'edit' | null>(null);
  const rows = matrixOf(value.matrix);
  const on = value.calibrate === true;
  const up = (p: Record<string, unknown>) => onChange({ ...value, ...p });
  const make = sensor?.make ?? str(value.sensorMake);
  const model = sensor?.model ?? str(value.sensorModel);
  const models = make ? (FUEL_SENSORS[make] ?? []) : [];
  const calErr = calibrationError(value, capacity);
  const field = (f: (typeof FUEL_FIELDS)[number]) => {
    const v = str(value[f.key]);
    return (
      <Fx
        key={f.key}
        label={t(`veh.fuel.${f.key}`)}
        id={`vt-fuel-${f.key}`}
        error={f.key === 'calibration' ? calErr : undefined}
        extra={
          f.key === 'tankShape' && (
            <AddLink
              name={t('veh.fuel.tankShapeName')}
              onAdd={async (x) => {
                const v = x.trim();
                if (!v) throw new Error(t('veh.fuel.enterTankShape'));
                up({ tankShape: v });
              }}
            />
          )
        }
      >
        {f.options ? (
          <Select
            value={v}
            onChange={(x) => up({ [f.key]: x })}
            options={opts(f.key === 'tankShape' ? tankShapes : f.options, v)}
            placeholder={t('veh.select')}
          />
        ) : (
          <input
            type={f.unit ? 'number' : 'text'}
            step="any"
            min={f.unit ? 0 : undefined}
            value={v}
            placeholder={f.unit ? choice(f.unit) : t('veh.fuel.sensorIdPh')}
            onChange={(e) => up({ [f.key]: e.target.value })}
          />
        )}
      </Fx>
    );
  };
  const byKey = (k: string) => field(FUEL_FIELDS.find((f) => f.key === k)!);
  return (
    <div className="vt-fuel">
      <h4>
        <Icon name="Fuel" size={14} />
        {t('veh.fuel.title')}
      </h4>
      <FormCols cols={3}>
        {/* Order (18 Dec 2026, the developer's request; prompt P-0022): row 1 tank shape, sensor
            type, Model ID; row 2 manufacturer, model, consumption source; row 3 unchanged. */}
        {byKey('tankShape')}
        {byKey('sensorType')}
        {byKey('sensorId')}
        <Fx
          label={t('veh.deviceManufacturer')}
          id="vt-fuel-make"
          hint={sensor && t('veh.hw.fromSensor')}
        >
          <Select
            value={make}
            disabled={!!sensor}
            options={opts(Object.keys(FUEL_SENSORS), make)}
            placeholder={t('veh.selectDeviceManufacturer')}
            onChange={(x) =>
              up({ sensorMake: x, sensorModel: FUEL_SENSORS[x]?.includes(model) ? model : '' })
            }
          />
        </Fx>
        <Fx
          label={t('veh.deviceModel')}
          id="vt-fuel-model"
          hint={sensor && t('veh.hw.fromSensor')}
        >
          <Select
            value={model}
            options={opts(models, model)}
            disabled={!make || !!sensor}
            placeholder={make ? t('veh.selectDeviceModel') : t('veh.selectManufacturerFirst')}
            onChange={(x) => up({ sensorModel: x })}
          />
        </Fx>
        {byKey('consumptionSource')}
        {byKey('reportInterval')}
        {byKey('calibration')}
        <Fx label={t('veh.fuel.calibrate')} group>
          <span className="vt-cal__sum">
            <Switch
              on={on}
              showState={false}
              label={t('veh.fuel.calibrate')}
              onChange={(v) => {
                up({ calibrate: v });
                if (v) setEditing('first');
              }}
            />
            {on && <MatrixPill rows={rows} capacity={capacity} />}
            {on && (
              <button
                type="button"
                className="td-btn td-btn--primary vt-cal__edit"
                onClick={() => setEditing('edit')}
              >
                {t('veh.cal.editMatrix')}
              </button>
            )}
          </span>
        </Fx>
      </FormCols>
      {!multi && <FuelDetection value={value} capacity={capacity} target={target} onChange={up} />}
      {editing && (
        <MatrixEditor
          rows={rows}
          capacity={capacity}
          unit={unit}
          onSave={(m) => {
            up({ matrix: m, calibrate: true });
            setEditing(null);
          }}
          onCancel={() => {
            if (editing === 'first' && !rows.some((r) => r[0] !== '' && r[1] !== ''))
              up({ calibrate: false });
            setEditing(null);
          }}
        />
      )}
    </div>
  );
}

const blankMatrix = () => [
  ['', ''],
  ['', ''],
];
const decimal = (s: string) => s.replace(/[^0-9.]/g, '').replace(/(\..*)\./g, '$1');
const r1 = (n: number) => String(Math.round(n * 10) / 10);
function steps(empty: number, full: number, step: number, capacity: number | null) {
  if (!(full > empty)) throw new Error(t('veh.cal.emptyLower'));
  if (!capacity || !(capacity > 0)) throw new Error(t('veh.cal.capacityFirst'));
  if (!(step > 0)) throw new Error(t('veh.cal.stepAbove0'));
  if (capacity / step > 500) throw new Error(t('veh.cal.tooManyRows'));
  const out: string[][] = [];
  for (let l = 0; l < capacity - 1e-9; l += step)
    out.push([r1(empty + ((full - empty) * l) / capacity), r1(l)]);
  out.push([r1(full), r1(capacity)]);
  return out;
}

/** Fuel Filled, Fuel Theft and Fuel Drain detection, beside Calibrate fuel (14 Dec 2026). */
function FuelDetection({
  value,
  capacity,
  onChange,
}: {
  value: Record<string, unknown>;
  capacity: number | null;
  target: number | null;
  onChange: (p: Record<string, unknown>) => void;
}) {
  return (
    <div className="vt-fdet">
      <p className="vt-cap">{t('veh.fdet.title')}</p>
      {/* Three FIELDS per row (22 Dec 2026, the developer's request; prompt P-0048; was three groups per
          row, P-0039): Fuel Filled (1) + Fuel Theft (2), then Fuel Drain (2) + Fuel High Consumption (1);
          a two-field group spans two of the three columns. */}
      <div className="vt-fdet__grid">
      {FUEL_DETECTION.map((g) => (
        <section
          key={g.code}
          className={g.fields.length > 1 ? 'vt-fdet__grp vt-fdet__grp--2' : 'vt-fdet__grp'}
          aria-label={t(`veh.fdet.${g.code}`)}
        >
          <h5 className="vt-fdet__hd">
            <Icon name={g.icon} size={14} />
            {t(`veh.fdet.${g.code}`)}
          </h5>
          {/* A group's fields side by side (Fuel Theft, Fuel Drain: two; P-0046). */}
          <FormCols cols={g.fields.length}>
            {g.fields.map((f) => {
              const v = str(value[f.key]);
              const id = `vt-fdet-${f.key}`;
              const label = t(`veh.fdet.${f.key}`);
              if (f.options)
                return (
                  <Fx key={f.key} label={label} id={id}>
                    <Select
                      value={v || f.def || ''}
                      onChange={(x) => onChange({ [f.key]: x })}
                      options={opts(f.options, v)}
                    />
                  </Fx>
                );
              const sug = suggestedDetection(f.key, capacity);
              return (
                <Fx
                  key={f.key}
                  label={label}
                  id={id}
                  required
                  error={detectionProblem(f, value[f.key])}
                  hint={f.hint ? t(`veh.fdet.${f.hint}`) : undefined}
                >
                  <input
                    type="number"
                    step="any"
                    min={0}
                    value={v}
                    // Mandatory since 22 Dec 2026 (P-0046): no greyed default, the box stays empty
                    // until a value is typed (the developer's screenshot).
                    placeholder={sug != null ? t('veh.fdet.suggested', { n: sug }) : undefined}
                    onChange={(e) => onChange({ [f.key]: e.target.value })}
                  />
                </Fx>
              );
            })}
          </FormCols>
        </section>
      ))}
      </div>
    </div>
  );
}

/** The Fuel Calibration Matrix pop-up (original `IJ`). */
function MatrixEditor({
  rows: start,
  capacity,
  unit,
  onSave,
  onCancel,
}: {
  rows: string[][];
  capacity: number | null;
  unit: string;
  onSave: (r: string[][]) => void;
  onCancel: () => void;
}) {
  const [rows, setRows] = useState(() => (start.length ? start.map((r) => [...r]) : blankMatrix()));
  const [gen, setGen] = useState({
    open: false,
    empty: '',
    full: '',
    step: '10',
    error: null as string | null,
  });
  const body = useRef<HTMLDivElement>(null);
  const check = checkMatrix(rows, capacity);
  useEffect(() => {
    body.current?.querySelector('input')?.focus();
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onCancel();
      }
    };
    window.addEventListener('keydown', key, true);
    return () => window.removeEventListener('keydown', key, true);
  }, [onCancel]);
  const cell = (i: number, c: number, v: string) =>
    setRows((rs) =>
      rs.map((r, j) => (j === i ? (c === 0 ? [decimal(v), r[1]!] : [r[0]!, decimal(v)]) : r)),
    );
  return (
    <Portal>
      <div className="td-modal">
        <div className="td-modal__scrim" onClick={onCancel} />
        <div
          className="td-modal__panel vt-cal"
          role="dialog"
          aria-modal="true"
          aria-labelledby="vt-cal-title"
          style={{ width: 'min(640px, 100%)' }}
        >
          <header className="gp-modal__head">
            <strong className="gp-modal__title" id="vt-cal-title">
              {t('veh.cal.title')}
            </strong>
            <MatrixPill rows={rows} capacity={capacity} />
            <button
              type="button"
              className="td-icon-btn td-icon-btn--sm td-modal__close"
              onClick={onCancel}
              aria-label={t('ui.close')}
            >
              <Icon name="X" size={15} />
            </button>
          </header>
          <div className="td-modal__body" ref={body}>
            <p className="gp-hint">{t('veh.cal.help')}</p>
            <table className="vt-cal__table">
              <thead>
                <tr>
                  <th aria-label={t('veh.cal.row')} />
                  <th>
                    {t('veh.cal.sensorReading')}
                    {unit ? ` (${unit})` : ''}
                  </th>
                  <th>{t('veh.cal.fuelLitre')}</th>
                  <th aria-label={t('ui.remove')} />
                </tr>
              </thead>
              <tbody>
                {rows.map((r, i) => (
                  <tr key={i}>
                    <td className="vt-cal__n">{i + 1}</td>
                    {[0, 1].map((c) => (
                      <td key={c}>
                        <input
                          inputMode="decimal"
                          placeholder="0"
                          value={r[c]}
                          aria-label={t(c === 0 ? 'veh.cal.rowReading' : 'veh.cal.rowLitres', {
                            n: i + 1,
                          })}
                          aria-invalid={check.bad.has(`${i}:${c}`)}
                          className={check.bad.has(`${i}:${c}`) ? 'vt-cal__bad' : undefined}
                          onChange={(e) => cell(i, c, e.target.value)}
                        />
                      </td>
                    ))}
                    <td>
                      <button
                        type="button"
                        className="vt-cal__del"
                        onClick={() =>
                          setRows((rs) =>
                            rs.length > 1 ? rs.filter((_, j) => j !== i) : blankMatrix(),
                          )
                        }
                        aria-label={t('veh.cal.removeRow', { n: i + 1 })}
                      >
                        <Icon name="X" size={14} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="vt-cal__acts">
              <button
                type="button"
                className="td-btn td-btn--primary"
                onClick={() => setRows((rs) => [...rs, ['', '']])}
              >
                <Icon name="Plus" size={14} />
                {t('veh.cal.addRow')}
              </button>
              <button
                type="button"
                className="td-btn td-btn--ghost"
                aria-expanded={gen.open}
                onClick={() => setGen((g) => ({ ...g, open: !g.open, error: null }))}
              >
                {t('veh.cal.generateSteps')}
              </button>
              <button
                type="button"
                className="td-btn td-btn--ghost"
                onClick={() => setRows(blankMatrix())}
              >
                {t('grid.clear')}
              </button>
            </div>
            {gen.open && (
              <div className="vt-cal__gen">
                <Fx label={t('veh.cal.emptyReading')} id="vt-cal-r0">
                  <input
                    inputMode="decimal"
                    placeholder="0"
                    value={gen.empty}
                    onChange={(e) => setGen((g) => ({ ...g, empty: decimal(e.target.value) }))}
                  />
                </Fx>
                <Fx label={t('veh.cal.fullReading')} id="vt-cal-r1">
                  <input
                    inputMode="decimal"
                    placeholder="0"
                    value={gen.full}
                    onChange={(e) => setGen((g) => ({ ...g, full: decimal(e.target.value) }))}
                  />
                </Fx>
                <Fx label={t('veh.cal.stepLitre')} id="vt-cal-st">
                  <input
                    inputMode="decimal"
                    placeholder="10"
                    value={gen.step}
                    onChange={(e) => setGen((g) => ({ ...g, step: decimal(e.target.value) }))}
                  />
                </Fx>
                <button
                  type="button"
                  className="td-btn td-btn--primary"
                  onClick={() => {
                    try {
                      setRows(
                        steps(
                          Number(gen.empty),
                          Number(gen.full),
                          Number(gen.step) || 10,
                          capacity,
                        ),
                      );
                      setGen((g) => ({ ...g, open: false, error: null }));
                    } catch (e) {
                      setGen((g) => ({
                        ...g,
                        error: e instanceof Error ? e.message : t('veh.cal.couldNotCreate'),
                      }));
                    }
                  }}
                >
                  {t('veh.cal.createRows')}
                </button>
                {gen.error && (
                  <p className="td-fx__err" role="alert">
                    {gen.error}
                  </p>
                )}
              </div>
            )}
            {!check.ok && (
              <p className="td-fx__err vt-cal__errs" role="status">
                {check.errors.map((e) => (
                  <span key={e}>{e}</span>
                ))}
              </p>
            )}
          </div>
          <footer className="gp-modal__foot">
            <button type="button" className="td-btn td-btn--ghost" onClick={onCancel}>
              {t('ui.cancel')}
            </button>
            <button type="button" className="td-btn td-btn--primary" onClick={() => onSave(rows)}>
              {t('veh.save')}
            </button>
          </footer>
        </div>
      </div>
    </Portal>
  );
}


/* ------------------------------------------------------------------ additional devices (Device form) */

export interface ExtraDevice {
  id?: string;
  deviceName: string;
  imei: string;
  serialNo: string;
  simNo: string;
  manufacturer: string;
  model: string;
  purchaseDate: string;
  warrantyExpiry: string;
  extendedWarranty: string;
  expiryReminder: string;
  status: string;
}
export const PRIMARY = 'Primary device';
export const SECONDARY = 'Secondary device';
export const blankExtra = (): ExtraDevice => ({
  deviceName: '',
  imei: '',
  serialNo: '',
  simNo: '',
  manufacturer: '',
  model: '',
  purchaseDate: '',
  warrantyExpiry: '',
  extendedWarranty: '',
  expiryReminder: '',
  status: 'Active',
});
export const extrasOf = (v: unknown): ExtraDevice[] =>
  Array.isArray(v)
    ? v.map((x) => {
        const r = blankExtra() as unknown as Record<string, string>;
        const src = (x ?? {}) as Record<string, unknown>;
        Object.keys(r).forEach((k) => (r[k] = str(src[k]) || r[k]!));
        return (src.id ? { ...r, id: str(src.id) } : r) as unknown as ExtraDevice;
      })
    : [];
const imeiKey = (s: unknown) => str(s).replace(/\s/g, '').toUpperCase();
const IMEI_RE = /^[0-9A-Za-z]{8,20}$/;
/** Checks of the additional devices (original `mC`). */
export function extraErrors(
  values: Record<string, unknown>,
  list: ExtraDevice[],
  others: { id: string; imei: string; simId?: string }[] = [],
  ownId: string | null = null,
) {
  const elsewhere = (d: ExtraDevice) => others.filter((o) => o.id !== ownId && o.id !== d.id);
  return list.map((d, i) => {
    const e: Record<string, string> = {};
    const k = imeiKey(d.imei);
    if (!d.deviceName.trim()) e.deviceName = t('veh.extra.nameRequired');
    if (!k) e.imei = t('veh.extra.imeiRequired');
    else if (!IMEI_RE.test(k)) e.imei = t('veh.extra.imeiPattern');
    else if (k === imeiKey(values.imei)) e.imei = t('veh.extra.imeiPrimary');
    else if (list.some((x, j) => j < i && imeiKey(x.imei) === k))
      e.imei = t('veh.extra.imeiOtherExtra');
    else if (elsewhere(d).some((o) => imeiKey(o.imei) === k))
      e.imei = t('veh.extra.imeiOtherDevice');
    if (!d.manufacturer) e.manufacturer = t('veh.extra.manufacturerRequired');
    if (!d.model) e.model = t('veh.extra.modelRequired');
    if (d.simNo) {
      if (d.simNo === str(values.simNo)) e.simNo = t('veh.extra.simPrimary');
      else if (list.some((x, j) => j < i && x.simNo === d.simNo))
        e.simNo = t('veh.extra.simOtherExtra');
      else if (elsewhere(d).some((o) => o.simId === d.simNo))
        e.simNo = t('veh.extra.simOtherDevice');
    }
    return e;
  });
}
const REMINDERS = () => [
  { value: '1-weekbefore', label: choice('1 week before') },
  { value: '2-weekbefore', label: choice('2 weeks before') },
  { value: '1-monthbefore', label: choice('1 month before') },
  { value: '2-monthbefore', label: choice('2 months before') },
];

export function AdditionalDevices({ values, set, lists, can }: FormContext) {
  if (values.deviceType && values.deviceType !== PRIMARY) {
    const of = values.primaryImei
      ? t('veh.extra.isAdditionalOf', { imei: String(values.primaryImei) })
      : '';
    return (
      <p className="gp-hint">
        {t('veh.extra.addedOnPrimary')}
        {of}
      </p>
    );
  }
  const list = extrasOf(values.additionalDevices);
  const off = !can('additionalDevices');
  const errs = extraErrors(values, list).map((e, i) =>
    Object.fromEntries(
      Object.entries(e).filter(([k]) => (list[i] as unknown as Record<string, string>)[k]),
    ),
  );
  const up = (i: number, p: Partial<ExtraDevice>) =>
    set(
      'additionalDevices',
      list.map((d, j) => (j === i ? { ...d, ...p } : d)),
    );
  const items = (k: string, f?: (x: ListItem) => boolean) =>
    (lists[k] ?? []).filter((x) => !f || f(x));
  return (
    <div className="iot-adddev">
      {list.map((d, i) => {
        const e = errs[i]!;
        const fid = (k: string) => `iot-adddev-${i}-${k}`;
        const text = (k: keyof ExtraDevice, label: string, ph: string, req?: boolean) => (
          <Fx label={label} id={fid(k)} required={req} error={e[k]}>
            <input
              value={d[k] ?? ''}
              placeholder={ph}
              onChange={(ev) => up(i, { [k]: ev.target.value })}
            />
          </Fx>
        );
        const date = (k: keyof ExtraDevice, label: string) => (
          <Fx label={label} id={fid(k)}>
            <input
              type="date"
              value={d[k] ?? ''}
              onChange={(ev) => up(i, { [k]: ev.target.value })}
            />
          </Fx>
        );
        const sims = items('sims').map((s) => ({
          value: s.id,
          label: s.usedBy && s.usedBy !== d.id ? `${s.label}${t('form.inUse')}` : s.label,
          disabled: !!s.usedBy && s.usedBy !== d.id,
        }));
        return (
          <fieldset key={d.id ?? `new-${i}`} className="iot-adddev__card" disabled={off}>
            <div className="iot-adddev__head">
              <b>{t('veh.extra.cardTitle', { n: i + 1 })}</b>
              <button
                type="button"
                className="td-link iot-adddev__rm"
                onClick={() =>
                  set(
                    'additionalDevices',
                    list.filter((_, j) => j !== i),
                  )
                }
              >
                <Icon name="Trash" size={13} />
                {t('ui.remove')}
              </button>
            </div>
            <FormCols cols={3}>
              <Fx label={t('defs.f.deviceType')} id={fid('type')}>
                <input value={choice(SECONDARY)} readOnly tabIndex={-1} />
              </Fx>
              {text('deviceName', t('defs.f.deviceName'), t('veh.extra.namePh'), true)}
              {text('imei', t('defs.f.imeiNo'), t('defs.hint.820LettersOrDigits'), true)}
              {text('serialNo', t('defs.f.serialNumber'), '—')}
              <Fx label={t('defs.f.simCardNumber')} id={fid('simNo')} error={e.simNo}>
                <Select
                  value={d.simNo}
                  onChange={(v) => up(i, { simNo: v })}
                  options={sims}
                  placeholder={t('defs.ph.selectSIMNumber')}
                />
              </Fx>
              <Fx label={t('defs.f.manufacturerName')} id={fid('manufacturer')} required>
                <Select
                  value={d.manufacturer}
                  placeholder={t('defs.ph.selectManufacturer')}
                  options={items('manufacturers').map((x) => ({ value: x.id, label: x.label }))}
                  onChange={(v) =>
                    up(i, {
                      manufacturer: v,
                      model: items('deviceModels', (x) => x.parent === v && x.id === d.model).length
                        ? d.model
                        : '',
                    })
                  }
                />
              </Fx>
              <Fx label={t('defs.f.model')} id={fid('model')} required>
                <Select
                  value={d.model}
                  disabled={!d.manufacturer}
                  placeholder={
                    d.manufacturer ? t('defs.ph.selectModel') : t('veh.selectManufacturerFirst')
                  }
                  options={items('deviceModels', (x) => x.parent === d.manufacturer).map((x) => ({
                    value: x.id,
                    label: x.label,
                  }))}
                  onChange={(v) => up(i, { model: v })}
                />
              </Fx>
              {date('purchaseDate', t('defs.f.dateOfPurchase'))}
              {date('warrantyExpiry', t('defs.f.warrantyExpiryDate'))}
              {date('extendedWarranty', t('defs.f.extendedWarrantyDate'))}
              <Fx label={t('defs.f.expiryReminder')} id={fid('reminder')}>
                <Select
                  value={d.expiryReminder}
                  onChange={(v) => up(i, { expiryReminder: v })}
                  options={REMINDERS()}
                  placeholder={t('defs.ph.selectReminder')}
                />
              </Fx>
              <Fx label={t('defs.f.status')} group>
                <div
                  className="td-radios"
                  role="radiogroup"
                  aria-label={t('veh.extra.statusOf', { n: i + 1 })}
                >
                  {['Active', 'Inactive'].map((s) => (
                    <label key={s}>
                      <input
                        type="radio"
                        name={fid('status')}
                        value={s}
                        checked={d.status === s}
                        onChange={() => up(i, { status: s })}
                      />
                      {choice(s)}
                    </label>
                  ))}
                </div>
              </Fx>
            </FormCols>
          </fieldset>
        );
      })}
      {!off && (
        <button
          type="button"
          className="td-btn td-btn--primary iot-adddev__add"
          onClick={() => set('additionalDevices', [...list, blankExtra()])}
        >
          <Icon name="Plus" size={14} />
          {t('defs.mod.addDevice')}
        </button>
      )}
    </div>
  );
}
