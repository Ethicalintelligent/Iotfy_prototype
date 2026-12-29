// The vehicle form's devices and sensors come from the Admin Console's Hardware Catalogue
// (29 Dec 2026, prompt P-0139; replaces the fixed lists of IT-0036). Nothing is set up per customer:
//   which devices  = device models linked to a product the company has (core.product_devices);
//   which inputs   = the model's interfaces and ports (core.device_interfaces, device_channels);
//   which sensors  = its compatible sensor models (core.device_sensor_compatibility), under the
//                    interfaces of the sensor model (core.sensor_interfaces). A model without any is
//                    offered on every interface: the platform does not ask, the customer chooses.
// This file holds the rules only (no React, no database): the source fills it, the form shows it.
import { t } from '../locales';

/** gps.vehicle_io.kind: the inputs and outputs a vehicle's tracker can have. */
export type IoKind =
  'Digital input' | 'Digital output' | 'Analog' | '1-Wire' | 'Bluetooth' | 'RS232' | 'RS485';
/** Interfaces master name → the vehicle's input kind. Others (CAN, LoRaWAN) take no sensor here. */
const KIND_OF: Record<string, IoKind> = {
  DI: 'Digital input',
  DO: 'Digital output',
  AI: 'Analog',
  '1-WIRE': '1-Wire',
  BLE: 'Bluetooth',
  RS232: 'RS232',
  RS485: 'RS485',
};
/** The form's order. */
export const IO_KINDS = Object.values(KIND_OF);
/** Several sensors may share one port. */
export const isBus = (k: IoKind) => k === '1-Wire' || k === 'Bluetooth' || k === 'RS485';
/** Sensors per port of a bus whose limit is not set in the Hardware Catalogue. */
export const DEFAULT_PER_PORT = 4;
/** The model specification that says a device needs no external sensors (Admin Console switch). */
export const NO_SENSORS_SPEC = { name: 'External sensors', value: 'Not needed' };

export interface HwSensor {
  id: string;
  category: string;
  make: string;
  model: string;
  /** Set when the sensor fits one port of the device only. */
  port?: number;
}
export interface HwIface {
  kind: IoKind;
  ports: number;
  perPort: number;
  sensors: HwSensor[];
}
export interface HwModel {
  id: string;
  make: string;
  model: string;
  dashcam: boolean;
  /** Linked to a product the company has: it can be chosen. */
  offered: boolean;
  /** Works without external sensors. */
  noSensors: boolean;
  ifaces: HwIface[];
}

type Id = string | number | null | undefined;
export interface HardwareRows {
  models: {
    id: Id;
    maker?: string | null;
    model?: string | null;
    type?: string | null;
    status?: string | null;
  }[];
  interfaces: { id: string; name?: string | null }[];
  deviceInterfaces: { device_model_id?: Id; interface_id?: string | null; count?: number | null }[];
  channels: {
    id: string;
    device_model_id?: Id;
    interface_id?: string | null;
    channel_no: number;
    settings?: unknown;
  }[];
  compatibility: {
    device_model_id?: Id;
    sensor_model_id?: string | null;
    interface_id?: string | null;
    channel_id?: string | null;
  }[];
  sensors: {
    id: string;
    maker?: string | null;
    model?: string | null;
    category?: string | null;
    status?: string | null;
  }[];
  sensorInterfaces: { sensor_model_id?: string | null; interface_id?: string | null }[];
  specs: { device_model_id?: Id; name: string; value?: string | null }[];
  productDevices: { product_id?: string | null; device_model_id?: Id }[];
  /** The vehicle products the company has. */
  products: ReadonlySet<string>;
}
const live = (status?: string | null) => status !== 'Inactive' && status !== 'Deferred';

/** The Hardware Catalogue as the vehicle form uses it. */
export function buildHardware(r: HardwareRows): HwModel[] {
  const s = (v: Id) => String(v ?? '');
  const offered = new Set(
    r.productDevices
      .filter((p) => r.products.has(p.product_id ?? ''))
      .map((p) => s(p.device_model_id)),
  );
  const kindOf = new Map(r.interfaces.map((i) => [i.id, KIND_OF[(i.name ?? '').toUpperCase()]]));
  const known = new Map<string, Set<string>>();
  for (const x of r.sensorInterfaces) {
    const at = known.get(x.sensor_model_id ?? '') ?? new Set<string>();
    known.set(x.sensor_model_id ?? '', at.add(x.interface_id ?? ''));
  }
  const fits = (sensor: string, iface: string) => known.get(sensor)?.has(iface) ?? true;
  const sensorById = new Map(r.sensors.map((x) => [x.id, x]));
  return r.models
    .filter((m) => m.maker && m.model)
    .map((m) => {
      const id = s(m.id);
      const compatible = [
        ...new Set(
          r.compatibility
            .filter((c) => s(c.device_model_id) === id)
            .map((c) => c.sensor_model_id ?? ''),
        ),
      ]
        .map((x) => sensorById.get(x))
        .filter((x) => !!x && live(x.status))
        .map((x) => x!);
      const ifaces = r.deviceInterfaces
        .filter((d) => s(d.device_model_id) === id)
        .flatMap((d): HwIface[] => {
          const kind = kindOf.get(d.interface_id ?? '');
          if (!kind) return [];
          const chs = r.channels
            .filter((c) => s(c.device_model_id) === id && c.interface_id === d.interface_id)
            .sort((a, b) => a.channel_no - b.channel_no);
          const count = Math.max(1, Number(d.count) || chs.length || 1);
          const limit = Number((chs[0]?.settings as { max_devices?: unknown } | null)?.max_devices);
          return [
            {
              kind,
              // A radio is one port; its count is the number of connections.
              ports: kind === 'Bluetooth' ? 1 : count,
              perPort:
                kind === 'Bluetooth'
                  ? count
                  : !isBus(kind)
                    ? 1
                    : limit > 0
                      ? limit
                      : DEFAULT_PER_PORT,
              sensors: compatible
                .filter((x) => fits(x.id, d.interface_id ?? ''))
                .map((x): HwSensor => {
                  // Older data may tie the sensor to one port of this interface.
                  const tied = r.compatibility.find(
                    (c) =>
                      s(c.device_model_id) === id &&
                      c.sensor_model_id === x.id &&
                      c.interface_id === d.interface_id,
                  )?.channel_id;
                  const at = chs.findIndex((ch) => ch.id === tied);
                  return {
                    id: x.id,
                    category: x.category?.trim() || OTHER,
                    make: x.maker?.trim() || GENERIC,
                    model: x.model ?? x.id,
                    ...(at >= 0 && kind !== 'Bluetooth' ? { port: at + 1 } : {}),
                  };
                }),
            },
          ];
        })
        .sort((a, b) => IO_KINDS.indexOf(a.kind) - IO_KINDS.indexOf(b.kind));
      return {
        id,
        make: m.maker!,
        model: m.model!,
        dashcam: m.type === 'Dashcam',
        offered: offered.has(id) && live(m.status),
        noSensors: r.specs.some(
          (x) =>
            s(x.device_model_id) === id &&
            x.name === NO_SENSORS_SPEC.name &&
            x.value === NO_SENSORS_SPEC.value,
        ),
        ifaces,
      };
    })
    .sort((a, b) => a.make.localeCompare(b.make) || a.model.localeCompare(b.model));
}
/** Shown for a sensor model saved without a category or maker. */
export const OTHER = 'Other';
export const GENERIC = 'Generic';

export const findModel = (hw: readonly HwModel[], make: string, model: string) =>
  model ? hw.find((m) => m.model === model && (!make || m.make === make)) : undefined;
export const modelKey = (make: string, model: string) => (model ? `${make}|${model}` : '');

/** Makes → models that can be chosen. */
export function offeredList(hw: readonly HwModel[], dashcam?: boolean): Record<string, string[]> {
  const out: Record<string, string[]> = {};
  for (const m of hw)
    if (m.offered && (dashcam === undefined || m.dashcam === dashcam))
      (out[m.make] ??= []).push(m.model);
  return out;
}

/* ------------------------------------------------------------------ the vehicle's sensors */

/** One sensor (or an empty port) of a vehicle's tracker. */
export interface SensorRow {
  kind: IoKind;
  port: number;
  category: string;
  make: string;
  /** core.sensor_models id; empty = not chosen, or saved before sensors came from the catalogue. */
  sensorId: string;
  model: string;
  /** The input's name in gps.vehicle_io, which alerts, Grid, Map and Tracking read. */
  signal: string;
  reverse: boolean;
  unit: string;
  min: string;
  max: string;
  /** Already saved on this vehicle. */
  saved?: boolean;
}
export const blankRow = (kind: IoKind, port = 1): SensorRow => ({
  kind,
  port,
  category: '',
  make: '',
  sensorId: '',
  model: '',
  signal: '',
  reverse: false,
  unit: '',
  min: '',
  max: '',
});
export const FUEL_ANALOG = 'Fuel Level Sensor (analog)';
const digital = (k?: string | null) => k === 'Digital input' || k === 'Digital output';

/**
 * The input name saved for a catalogue sensor. The rest of the app knows inputs by these names
 * (ignition, fuel level, temperature…), so a catalogue sensor saves the same name as before; any
 * other sensor saves its category.
 */
export function signalOf(kind: IoKind, category: string, model: string): string {
  const x = `${category} ${model}`;
  const first = (list: [RegExp, string][]) =>
    (list.find(([re]) => re.test(category)) ?? list.find(([re]) => re.test(x)))?.[1];
  const known =
    kind === 'Digital input'
      ? first([
          [/engine|ignition/i, 'Engine'],
          [/panic|\bsos\b/i, 'Panic Button'],
          [/door/i, 'Door Sensor'],
          [/seat.?belt/i, 'Seatbelt'],
          [/\ba\/?c\b/i, 'A/C'],
        ])
      : kind === 'Digital output'
        ? first([
            [/immobili|cut.?off/i, 'Immobilizer / Engine Cut-off'],
            [/buzzer/i, 'Buzzer'],
            [/\bled\b/i, 'LED Indicator'],
          ])
        : /fuel/i.test(category)
          ? kind === 'Analog'
            ? FUEL_ANALOG
            : kind === 'RS485'
              ? 'Fuel Level Sensor (LLS)'
              : 'Fuel Level Sensor'
          : first([
              [/temp/i, kind === 'Bluetooth' ? 'Temperature / Humidity' : 'Temperature Sensor'],
              [/ibutton/i, 'iButton (Driver ID)'],
              [/rfid/i, kind === 'RS232' ? 'RFID Reader (serial)' : 'RFID Reader'],
              [/camera/i, 'Camera'],
              [
                /load|weight|weigh/i,
                kind === 'Analog' ? 'Load / Weight Sensor (analog)' : 'Load / Weight Sensor',
              ],
            ]);
  return known ?? (category === OTHER ? model : category);
}

/** A row with something in it (an empty port is shown but never saved). */
export const isFilled = (r: SensorRow) =>
  !!(r.sensorId || r.signal || r.category || (r.saved && (r.unit || r.min || r.max)));
/** Saved before sensors came from the catalogue: no make or model, kept as it is. */
export const isEarlier = (r: SensorRow) => isFilled(r) && !r.sensorId && !r.category;
export const isFuelRow = (r: SensorRow) =>
  !digital(r.kind) && (/fuel/i.test(r.category) || r.signal.startsWith('Fuel Level Sensor'));
/** The same rule on saved gps.vehicle_io rows. */
export const ioHasFuelSensor = (
  rows: readonly { kind?: string | null; analog_type?: string | null; signal?: string | null }[],
) =>
  rows.some(
    (r) =>
      !digital(r.kind) &&
      ((r.kind === 'Analog' ? r.analog_type : r.signal) ?? '').startsWith('Fuel Level Sensor'),
  );

/** The sensors that fit a row's port. */
export const sensorsFor = (i: HwIface | undefined, port: number) =>
  (i?.sensors ?? []).filter((x) => !x.port || x.port === port);

/** Fills make and model when only one choice is left. */
export function autoPick(i: HwIface | undefined, row: SensorRow): SensorRow {
  const r = { ...row };
  const list = sensorsFor(i, r.port).filter((x) => x.category === r.category);
  const makes = [...new Set(list.map((x) => x.make))];
  if (!r.make && makes.length === 1) r.make = makes[0]!;
  const models = list.filter((x) => x.make === r.make);
  if (r.make && !r.sensorId && models.length === 1) {
    r.sensorId = models[0]!.id;
    r.model = models[0]!.model;
  }
  r.signal = r.sensorId ? signalOf(r.kind, r.category, r.model) : '';
  return r;
}
/** A changed row: a new category clears make and model, a new make clears the model. */
export function changeRow(
  i: HwIface | undefined,
  row: SensorRow,
  p: Partial<SensorRow>,
): SensorRow {
  const r = { ...row, ...p };
  if ('category' in p) Object.assign(r, { make: '', sensorId: '', model: '' });
  if ('make' in p) Object.assign(r, { sensorId: '', model: '' });
  if ('sensorId' in p) r.model = i?.sensors.find((x) => x.id === p.sensorId)?.model ?? '';
  if ('category' in p || 'make' in p || 'sensorId' in p || 'port' in p) {
    r.saved = false;
    return autoPick(i, r);
  }
  return r;
}

/** Other filled rows on the same port. */
export const usedOn = (
  rows: readonly SensorRow[],
  r: Pick<SensorRow, 'kind' | 'port'>,
  self?: SensorRow,
) => rows.filter((x) => x !== self && x.kind === r.kind && x.port === r.port && isFilled(x)).length;

/** The rows the form shows: every wired port has a row; a bus starts with one. */
export function withPorts(m: HwModel | undefined, rows: readonly SensorRow[]): SensorRow[] {
  const out = [...rows];
  for (const i of m && !m.noSensors ? m.ifaces : []) {
    if (!i.sensors.length) continue;
    if (isBus(i.kind)) {
      if (!out.some((r) => r.kind === i.kind)) out.push(blankRow(i.kind));
    } else
      for (let p = 1; p <= i.ports; p++)
        if (!out.some((r) => r.kind === i.kind && r.port === p)) out.push(blankRow(i.kind, p));
  }
  return out;
}
/** A new vehicle's Digital input 1 starts as Engine when the device has such a sensor (as before). */
export function withEngine(m: HwModel | undefined, rows: readonly SensorRow[]): SensorRow[] {
  const filled = rows.filter(isFilled);
  const i = m?.noSensors ? undefined : m?.ifaces.find((x) => x.kind === 'Digital input');
  const s = sensorsFor(i, 1).find(
    (x) => signalOf('Digital input', x.category, x.model) === 'Engine',
  );
  if (
    !s ||
    filled.some((r) => r.signal === 'Engine') ||
    usedOn(filled, { kind: 'Digital input', port: 1 })
  )
    return filled;
  return [
    {
      ...blankRow('Digital input'),
      category: s.category,
      make: s.make,
      sensorId: s.id,
      model: s.model,
      signal: 'Engine',
    },
    ...filled,
  ];
}

export const kindName = (k: IoKind) => t(`veh.hw.kind.${k.replace(/\W/g, '')}`);
const nameOf = (m: { make: string; model: string }) => `${m.make} ${m.model}`.trim();

/**
 * soft: only something is still missing (shown after Save); gone: the catalogue does not offer this on
 * the device; full: more sensors on the port than its limit.
 */
export interface RowProblem {
  text: string;
  soft?: boolean;
  gone?: boolean;
  full?: boolean;
}
/** Why a row cannot be saved, or null. */
export function rowProblem(
  m: HwModel | undefined,
  rows: readonly SensorRow[],
  r: SensorRow,
): RowProblem | null {
  if (!isFilled(r)) return null;
  const range =
    r.min !== '' && r.max !== '' && Number(r.min) >= Number(r.max)
      ? { text: t('veh.minLower') }
      : null;
  if (isEarlier(r)) return range;
  if (!m) return { text: t('veh.hw.err.noDevice'), gone: true };
  const device = nameOf(m);
  const iface = kindName(r.kind);
  const i = m.ifaces.find((x) => x.kind === r.kind);
  if (!i || m.noSensors)
    return { text: t('veh.hw.err.noInterface', { device, iface }), gone: true };
  if (r.port > i.ports)
    return { text: t('veh.hw.err.noPort', { device, iface, n: r.port }), gone: true };
  if (r.sensorId && !sensorsFor(i, r.port).some((x) => x.id === r.sensorId))
    return {
      text: t('veh.hw.err.notCompatible', { sensor: nameOf(r), device, iface }),
      gone: true,
    };
  if (usedOn(rows, r, r) >= i.perPort)
    return {
      text: t('veh.hw.err.full', { iface: `${iface} ${r.port}`, n: i.perPort }),
      full: true,
    };
  if (!r.make) return { text: t('veh.hw.err.make'), soft: true };
  if (!r.sensorId) return { text: t('veh.hw.err.model'), soft: true };
  return range;
}
/**
 * A sensor already saved on this same device stays even when the catalogue no longer offers it:
 * existing vehicles are never blocked by a catalogue change.
 */
export const isKept = (r: SensorRow, sameDevice: boolean) => !!r.saved && sameDevice;

/** The first problem that stops saving, or null. */
export function sensorsProblem(hw: readonly HwModel[], c: SensorSet): string | null {
  const m = findModel(hw, c.make, c.model);
  const same = modelKey(c.make, c.model) === c.savedModel;
  for (const r of c.sensors) {
    const p = rowProblem(m, c.sensors, r);
    if (p && !((p.gone || p.full) && isKept(r, same)))
      return `${kindName(r.kind)} ${r.port}: ${p.text}`;
  }
  return null;
}
export interface SensorSet {
  make: string;
  model: string;
  /** The device saved on the vehicle (`make|model`). */
  savedModel: string;
  sensors: SensorRow[];
}

/* ------------------------------------------------------------------ saved form */

type Rec = Record<string, unknown>;
const txt = (v: unknown) => (v == null ? '' : String(v));
const numOrNull = (v: string) => (v === '' ? null : Number(v));
export interface IoRecord {
  id: string;
  kind: string;
  port_no?: number | null;
  signal?: string | null;
  analog_type?: string | null;
  reverse?: boolean | null;
  min_value?: number | null;
  max_value?: number | null;
}
/** Which catalogue sensor each input is, by gps.vehicle_io id (core.tracked_asset.asset_info.trackerSensors). */
export type SensorMap = Record<
  string,
  { id: string; category: string; make: string; model: string }
>;

/** gps.vehicle_io rows + the sensor map → the form's rows. */
export function rowsFromIo(io: readonly IoRecord[], map: unknown): SensorRow[] {
  const by = (map && typeof map === 'object' ? map : {}) as SensorMap;
  return io
    .filter((r) => (IO_KINDS as string[]).includes(r.kind))
    .map((r): SensorRow => {
      const s = by[r.id];
      const analog = r.kind === 'Analog';
      return {
        kind: r.kind as IoKind,
        port: r.port_no ?? 1,
        category: txt(s?.category),
        make: txt(s?.make),
        sensorId: txt(s?.id),
        model: txt(s?.model),
        signal: txt(analog ? r.analog_type : r.signal),
        reverse: !!r.reverse,
        unit: analog ? txt(r.signal) : '',
        min: txt(r.min_value),
        max: txt(r.max_value),
        saved: true,
      };
    })
    .filter(isFilled)
    .sort((a, b) => IO_KINDS.indexOf(a.kind) - IO_KINDS.indexOf(b.kind) || a.port - b.port);
}
/** The form's rows → gps.vehicle_io rows and the sensor map. Empty ports are left out. */
export function ioFromRows(assetId: string, rows: readonly SensorRow[]) {
  const io: Rec[] = [];
  const map: SensorMap = {};
  const nth: Record<string, number> = {};
  for (const r of rows.filter(isFilled)) {
    // The first sensor of a port keeps the id the port always had.
    const base = `${assetId}-${r.kind.replace(/\W/g, '')}-${r.port}`;
    const n = (nth[base] = (nth[base] ?? 0) + 1);
    const id = n === 1 ? base : `${base}-${n}`;
    const analog = r.kind === 'Analog';
    const on = digital(r.kind);
    io.push({
      id,
      asset_id: Number(assetId),
      kind: r.kind,
      port_no: r.port,
      signal: (analog ? r.unit : r.signal) || null,
      analog_type: analog ? r.signal || null : null,
      reverse: on ? r.reverse : null,
      min_value: on ? null : numOrNull(r.min),
      max_value: on ? null : numOrNull(r.max),
    });
    if (r.sensorId)
      map[id] = { id: r.sensorId, category: r.category, make: r.make, model: r.model };
  }
  return { io, map };
}

/** Rows saved inside a trailer: the new list, or the lists used before 29 Dec 2026. */
export function rowsFromStored(v: Rec): SensorRow[] {
  const list = (k: string) => (Array.isArray(v[k]) ? (v[k] as unknown[]) : []);
  const o = (x: unknown) => (x && typeof x === 'object' ? (x as Rec) : {});
  if (Array.isArray(v.sensors))
    return list('sensors').map((x) => {
      const r = o(x);
      return {
        ...blankRow(r.kind as IoKind, Number(r.port) || 1),
        ...Object.fromEntries(
          (['category', 'make', 'sensorId', 'model', 'signal', 'unit', 'min', 'max'] as const).map(
            (k) => [k, txt(r[k])],
          ),
        ),
        reverse: !!r.reverse,
        saved: !!r.saved,
      };
    });
  const old = (kind: IoKind, k: string, f: (r: Rec, x: unknown) => Partial<SensorRow>) =>
    list(k).map((x, n): SensorRow => ({ ...blankRow(kind, n + 1), ...f(o(x), x), saved: true }));
  const rng = (r: Rec) => ({ min: txt(r.min), max: txt(r.max) });
  return [
    ...old('Digital input', 'digitalInputs', (r) => ({
      signal: txt(r.sensor),
      reverse: !!r.reverse,
    })),
    ...old('Digital output', 'digitalOutputs', (r) => ({
      signal: txt(r.sensor),
      reverse: !!r.reverse,
    })),
    ...old('Analog', 'analog', (r) => ({ signal: txt(r.type), unit: txt(r.unit), ...rng(r) })),
    ...old('1-Wire', 'oneWire', (r) => ({ signal: txt(r.input), ...rng(r) })),
    ...old('Bluetooth', 'bluetooth', (r) => ({ signal: txt(r.input), ...rng(r) })),
    ...old('RS232', 'rs232', (_, x) => ({ signal: txt(x) })),
    ...old('RS485', 'rs485', (_, x) => ({ signal: txt(x) })),
  ].filter(isFilled);
}
