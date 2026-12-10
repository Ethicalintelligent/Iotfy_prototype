// IT-0085. Fuel alerts of the approved "EIT Fuel monitoring — Full Prototype" design
// (Manage › Alert Configuration, its alert catalogue `AC_AL`, ids 22-25 and 28-31): seven fuel
// alerts with the design's names, kinds, default severities, fields, units, defaults, limits,
// help texts, tile colours and icons. They replace the four fuel alerts of the generated
// `alertData.ts` (which stays untouched) and keep those four codes, so saved configurations still
// open. `fuelSuggestion` is the design's `acFuelDef`: the starting threshold from the vehicle's
// own Fuel settings (Manage › Vehicle), else from its tank size.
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
    fields: [
      {
        key: 'fillVol',
        label: 'Minimum Fill Quantity',
        kind: 'num',
        unit: 'L',
        def: '',
        required: true,
        atLeast: 0.1,
      },
      {
        key: 'fillWindow',
        label: 'Fill Detection Window',
        kind: 'dur',
        unit: 'min',
        def: '5',
      },
    ],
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
    fields: [
      {
        key: 'drainVol',
        label: 'Fuel Decrease Threshold',
        kind: 'num',
        unit: 'L',
        def: '',
        required: true,
        atLeast: 0.1,
        help: 'Smallest sudden drop in tank level counted as theft (fuel removed from the tank while parked or stopped). A steady loss while moving is Fuel Leakage.',
      },
      {
        key: 'drainWindow',
        label: 'Detection Window',
        kind: 'dur',
        unit: 'min',
        def: '5',
        required: true,
      },
      {
        key: 'theftApplyWhen',
        label: 'Apply When',
        kind: 'sel',
        options: ['Engine OFF only', 'Any state'],
        def: 'Engine OFF only',
      },
    ],
  },
  {
    code: 'FUEL_DRAIN',
    name: 'Fuel Drain',
    kind: 'Measured threshold',
    severity: 'MEDIUM',
    icon: 'FuelLossDrop',
    colors: PAL.amber,
    desc: "Triggered when the tank level stays flat after falling below the vehicle's low fuel threshold.",
    fields: [
      {
        key: 'flatDuration',
        label: 'Flat Duration',
        kind: 'dur',
        unit: 'min',
        def: '60',
        required: true,
        help: "How long the tank level must stay flat after falling below the vehicle's low fuel threshold (Fuel tab) before the alert is raised.",
      },
      {
        key: 'levelTolerance',
        label: 'Level Tolerance',
        kind: 'num',
        unit: '%',
        def: '2',
        atLeast: 0.1,
        help: 'Changes smaller than this are treated as flat (sensor noise).',
      },
      {
        key: 'drainApplyWhen',
        label: 'Apply When',
        kind: 'sel',
        options: ['Any state', 'Engine OFF only'],
        def: 'Any state',
      },
    ],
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
        unitChoice: level('fuelMax', 'L'),
      },
      {
        key: 'fuelMaxDuration',
        label: 'Minimum Duration',
        kind: 'dur',
        unit: 's',
        def: '60',
      },
      {
        key: 'fuelMaxRecovery',
        label: 'Recovery Threshold',
        kind: 'num',
        def: '',
        atLeast: 0,
        unitChoice: level('fuelMaxRecovery', 'L'),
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
        unitChoice: level('fuelMin', '%'),
      },
      {
        key: 'fuelMinDuration',
        label: 'Minimum Duration',
        kind: 'dur',
        unit: 's',
        def: '60',
      },
      {
        key: 'fuelMinRecovery',
        label: 'Recovery Threshold',
        kind: 'num',
        def: '',
        atLeast: 0,
        unitChoice: level('fuelMinRecovery', '%'),
      },
    ],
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
export const fuelAlertOf = (code: string) => FUEL_ALERTS.find((a) => a.code === code);

/* ------------------------------------------------------------------ suggested thresholds */

/** A vehicle's own fuel settings: Manage › Vehicle (tank, max level, Fuel Monitoring). */
export interface VehicleFuel {
  capacity: number | null;
  maxLevel: number | null;
  levelThreshold: number | null;
  theftThreshold: number | null;
  refuelThreshold: number | null;
}

/** Which field each alert suggests, and in which unit (design `AC_FUELMAP`). */
const SUGGESTS: Record<string, { key: string; unitKey?: string; unit?: string; pick: (d: Defaults) => number | '' }> = {
  FUEL_FILL: { key: 'fillVol', pick: (d) => d.fill },
  FUEL_THEFT: { key: 'drainVol', pick: (d) => d.drain },
  FUEL_MAX: { key: 'fuelMaxLitres', unitKey: 'fuelMaxUnit', unit: 'L', pick: (d) => d.max },
  FUEL_MIN: { key: 'fuelMin', unitKey: 'fuelMinUnit', unit: '%', pick: (d) => d.min },
};
interface Defaults {
  min: number;
  drain: number;
  fill: number;
  max: number | '';
}
/** The design's `acFuelDef`. */
function defaultsOf(f: VehicleFuel): Defaults {
  const cap = f.capacity ?? 0;
  return {
    min: f.levelThreshold ?? 15,
    drain: f.theftThreshold ?? (cap ? Math.round(cap * 0.08) : 10),
    fill: f.refuelThreshold ?? (cap ? Math.round(cap * 0.1) : 10),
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
