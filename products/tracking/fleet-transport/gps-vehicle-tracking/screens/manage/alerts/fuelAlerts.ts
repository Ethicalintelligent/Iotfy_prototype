// IT-0088. Fuel alerts of the approved "EIT Fuel monitoring — Full Prototype" design
// (Manage › Alert Configuration, its alert catalogue `AC_AL`, ids 22-25 and 28-31): seven fuel
// alerts with the design's names, kinds, default severities, fields, units, defaults, limits,
// help texts, tile colours and icons. They replace the four fuel alerts of the generated
// `alertData.ts` (which stays untouched) and keep those four codes, so saved configurations still
// open. `fuelSuggestion` is the design's `acFuelDef`: the starting threshold from the vehicle's
// own Fuel settings (Manage › Vehicle), else from its tank size.
// 14 Dec 2026 (dev/irfan, the developer's request): Fuel Filling, Fuel Theft and Fuel Drain have no
// detection fields here any more: they are set per vehicle in Manage › Vehicle › Fuel monitoring
// (beside Calibrate fuel). Their alert form keeps only Interval, Effective till, Notification
// period, Notification mode and Escalation.
import { registerIcons } from '../../smart-track/kit';

registerIcons({
  FuelFillDrop: [
    ['path', { d: 'M12 2.7s-6 6.5-6 11.3a6 6 0 0 0 12 0c0-4.8-6-11.3-6-11.3z' }],
    ['path', { d: 'M12 12v6M9 15h6' }],
  ],
  FuelLossDrop: [
    ['path', { d: 'M12 2.7s-6 6.5-6 11.3a6 6 0 0 0 12 0c0-4.8-6-11.3-6-11.3z' }],
    ['path', { d: 'M9 15h6' }],
  ],
  FuelLock: [
    ['rect', { x: '4', y: '11', width: '16', height: '10', rx: '2' }],
    ['path', { d: 'M8 11V7a4 4 0 0 1 8 0v4' }],
  ],
  FuelPump: [
    ['path', { d: 'M3 22h12M4 9h10M14 22V4a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v18' }],
    [
      'path',
      { d: 'M14 13h2a2 2 0 0 1 2 2v2a2 2 0 0 0 4 0V9.83a2 2 0 0 0-.59-1.42L18 5' },
    ],
  ],
  // the fuel design's "fuelHigh": pump with an up-right arrow (Fuel High Consumption, vehicle form)
  FuelHigh: [
    ['path', { d: 'M3 22h12M4 9h10M14 22V4a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v18' }],
    ['path', { d: 'M14 13h2a2 2 0 0 1 2 2v2a2 2 0 0 0 4 0V9.83' }],
    ['path', { d: 'M17 3h3v3M20 3l-4 4' }],
  ],
  FuelSignalOff: [
    ['path', { d: 'M2 2l20 20' }],
    [
      'path',
      { d: 'M8.5 16.5a5 5 0 0 1 7 0M5 13a10 10 0 0 1 5.17-2.83M2 8.82a15 15 0 0 1 4.17-2.65' },
    ],
    ['path', { d: 'M12 20h.01' }],
  ],
});

/** The design's tile palette (`AC_PAL`): gradient start and end. */
const PAL = {
  red: ['#F90507', '#FF8887'],
  blue: ['#0363FF', '#74AAFF'],
  orange: ['#FF5A14', '#FF9447'],
  amber: ['#F5A70A', '#FFD15C'],
  teal: ['#2B98A5', '#86D0D6'],
} as const;

export interface FuelField {
  key: string;
  label: string;
  kind: 'num' | 'dur' | 'sel';
  unit?: string;
  def?: string;
  help?: string;
  required?: boolean;
  options?: readonly string[];
  unitChoice?: {
    unitKey: string;
    options: readonly string[];
    def: string;
    keyFor: Record<string, string>;
  };
  /** The design's lowest and highest allowed value ("Minimum 0.1", "Maximum 300"). */
  atLeast?: number;
  atMost?: number;
  /** A fuel level (fuel bug sheet row 17, 25 Dec 2026): at most 100 in %, and in L at most the
   *  tank capacity of every selected vehicle (the smallest tank is named in the message). */
  levelLimit?: boolean;
}

export interface FuelAlert {
  code: string;
  name: string;
  kind: string;
  severity: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';
  icon: string;
  colors: readonly [string, string];
  desc: string;
  fields: FuelField[];
  /** Escalation can step on this field's value (design `p`: "… reaches" / "… falls to"). */
  threshold?: { key: string; label: string; up: boolean };
  /** Escalation offers only event conditions (design `t` without "active"). */
  eventOnly?: boolean;
}

const LEVEL_UNITS = ['L', '%'] as const;
const level = (key: string, def: 'L' | '%') => ({
  unitKey: `${key}Unit`,
  options: LEVEL_UNITS,
  def,
  keyFor: { '%': key, L: `${key}Litres` },
});

/** In the design's order (Fuel Monitoring category). */
export const FUEL_ALERTS: FuelAlert[] = [
  {
    code: 'FUEL_FILL',
    name: 'Fuel Filling',
    kind: 'Instant event',
    severity: 'MEDIUM',
    icon: 'FuelFillDrop',
    colors: PAL.teal,
    desc: "Triggered when fuel is added to the vehicle's fuel tank and the increase satisfies the configured refueling detection condition.",
    eventOnly: true,
    // Detection settings are set on each vehicle (Manage › Vehicle › Fuel monitoring, 14 Dec 2026).
    fields: [],
  },
  {
    code: 'FUEL_THEFT',
    name: 'Fuel Theft',
    kind: 'Rate / change',
    severity: 'HIGH',
    icon: 'FuelLock',
    colors: PAL.red,
    desc: 'Triggered when the fuel level decreases unexpectedly beyond the configured fuel drop threshold, indicating possible fuel theft.',
    eventOnly: true,
    // Detection settings are set on each vehicle (Manage › Vehicle › Fuel monitoring, 14 Dec 2026).
    fields: [],
  },
  {
    code: 'FUEL_DRAIN',
    name: 'Fuel Drain',
    kind: 'Measured threshold',
    severity: 'MEDIUM',
    icon: 'FuelLossDrop',
    colors: PAL.amber,
    desc: "Triggered when the fuel level falls to the vehicle's minimum fuel level.",
    // Detection settings are set on each vehicle (Manage › Vehicle › Fuel monitoring, 14 Dec 2026).
    fields: [],
  },
  {
    code: 'FUEL_MAX',
    name: 'Fuel Max Threshold',
    kind: 'Measured threshold',
    severity: 'MEDIUM',
    icon: 'FuelPump',
    colors: PAL.teal,
    desc: 'Triggered when the fuel level rises to or above the maximum threshold.',
    threshold: { key: 'fuelMax', label: 'Fuel Level Maximum Threshold', up: true },
    fields: [
      {
        key: 'fuelMax',
        label: 'Fuel Level Maximum Threshold',
        kind: 'num',
        def: '',
        required: true,
        atLeast: 0,
        levelLimit: true,
        unitChoice: level('fuelMax', 'L'),
      },
    ],
  },
  {
    code: 'FUEL_MIN',
    name: 'Fuel Min Threshold',
    kind: 'Measured threshold',
    severity: 'MEDIUM',
    icon: 'FuelPump',
    colors: PAL.amber,
    desc: 'Triggered when the fuel level falls to or below the minimum threshold.',
    threshold: { key: 'fuelMin', label: 'Fuel Level Minimum Threshold', up: false },
    fields: [
      {
        key: 'fuelMin',
        label: 'Fuel Level Minimum Threshold',
        kind: 'num',
        def: '',
        required: true,
        atLeast: 0,
        levelLimit: true,
        unitChoice: level('fuelMin', '%'),
      },
    ],
  },
  // 16 Dec 2026 (dev/irfan, the developer's request "Add Fuel High consumption alert"; reverses the
  // 9 Dec removal): the fuel design's "Fuel Consumption High" (its name, rule, icon `fuelHigh` and
  // amber #B45309), named "Fuel High Consumption" as on the vehicle form. Its one setting, the
  // Consumption threshold (%) (18 Dec 2026, P-0025; briefly a Minimum mileage (km/L)), is set per vehicle in Manage ›
  // Vehicle › Fuel monitoring (empty = 82 % of the Mileage target).
  {
    code: 'FUEL_HIGH',
    name: 'Fuel High Consumption',
    kind: 'Measured threshold',
    severity: 'MEDIUM',
    icon: 'FuelHigh',
    colors: ['#B45309', '#F5A70A'],
    desc: "Triggered when the vehicle's mileage (km/L) falls below its Mileage less the Consumption threshold (%) set on the vehicle.",
    eventOnly: true,
    fields: [],
  },
  {
    code: 'FUEL_SENSOR_DISCONNECTED',
    name: 'Fuel Sensor Disconnected',
    kind: 'Communication loss',
    severity: 'HIGH',
    icon: 'FuelSignalOff',
    colors: PAL.blue,
    desc: 'Triggered when the fuel sensor sends no reading, or reports a wiring fault, for longer than the timeout.',
    fields: [
      {
        key: 'disconnectTimeout',
        label: 'Disconnect Timeout',
        kind: 'dur',
        unit: 'min',
        def: '10',
        required: true,
        // fuel bug sheet row 18 (25 Dec 2026): 0 minutes would fire on any single missing reading.
        atLeast: 1,
        help: 'How long the fuel sensor must send no reading (or a wiring fault) before the alert is raised.',
      },
      {
        key: 'sensorApplyWhen',
        label: 'Apply When',
        kind: 'sel',
        options: ['Any state', 'Ignition ON only'],
        def: 'Ignition ON only',
      },
    ],
  },
];

export const FUEL_CODES = FUEL_ALERTS.map((a) => a.code);
/** Alerts whose detection settings live on the vehicle (Manage › Vehicle › Fuel monitoring). */
export const VEHICLE_DETECTED = new Set(['FUEL_FILL', 'FUEL_THEFT', 'FUEL_DRAIN', 'FUEL_HIGH']);
export const fuelAlertOf = (code: string) => FUEL_ALERTS.find((a) => a.code === code);

/* ------------------------------------------------------------------ suggested thresholds */

/** A vehicle's own fuel settings: Manage › Vehicle (tank, max level, Fuel Monitoring). */
export interface VehicleFuel {
  capacity: number | null;
  maxLevel: number | null;
  levelThreshold: number | null;
  /** A fuel level sensor is configured (Manage › Vehicle › Tracking; not for Dashcam). */
  sensor?: boolean;
}

/** Which field each alert suggests, and in which unit (design `AC_FUELMAP`). */
const SUGGESTS: Record<string, { key: string; unitKey?: string; unit?: string; pick: (d: Defaults) => number | '' }> = {
  FUEL_MAX: { key: 'fuelMaxLitres', unitKey: 'fuelMaxUnit', unit: 'L', pick: (d) => d.max },
  FUEL_MIN: { key: 'fuelMin', unitKey: 'fuelMinUnit', unit: '%', pick: (d) => d.min },
};
interface Defaults {
  min: number;
  max: number | '';
}
/** The design's `acFuelDef`. */
function defaultsOf(f: VehicleFuel): Defaults {
  const cap = f.capacity ?? 0;
  return {
    min: f.levelThreshold ?? 15,
    max: f.maxLevel ?? (cap ? Math.round(cap * 0.95) : ''),
  };
}
export const suggests = (code: string) => code in SUGGESTS;
/** The field values the suggestion sets (value, and the unit where the field has a unit choice). */
export function fuelSuggestion(code: string, f: VehicleFuel): Record<string, string> | null {
  const s = SUGGESTS[code];
  if (!s) return null;
  const v = s.pick(defaultsOf(f));
  const out: Record<string, string> = { [s.key]: v === '' || v === 0 ? '' : String(v) };
  if (s.unitKey && s.unit) out[s.unitKey] = s.unit;
  return out;
}
/** Whether the suggested field is still empty (the design fills it in only then). */
export function suggestionMissing(code: string, values: Record<string, string>) {
  const s = SUGGESTS[code];
  if (!s) return false;
  const unit = s.unitKey ? values[s.unitKey] : undefined;
  const key = s.unitKey && unit && unit !== s.unit ? null : s.key;
  return key ? (values[key] ?? '').trim() === '' : false;
}
