// Grid View: what a vehicle's card and list row show (colours, indicators, chips), from the
// design's cardData() rules.
import type { IndicatorIcon } from './icons';
import {
  acColor,
  batteryColor,
  beltColor,
  doorColor,
  engineColor,
  extColor,
  gpsColor,
  gsmColor,
  GREEN,
  NEUTRAL,
  num,
  ORANGE,
  outOfRange,
  RED,
  STATUS_LOOK,
  STATUS_PILL,
  type GridVehicle,
  isUnassigned,
  statusText,
} from './model';
import { FUEL_OFF, TONE } from './fuel';
import { gt, sensorText, unitText, valueText } from './locales';
import { fuelStatusLabel } from '../shared/fuel';

export interface IndicatorLook {
  key: string;
  /** the tooltip, in the language shown */
  title: string;
  /** the indicator's English name and stored value (popups read them; the title is translated) */
  name?: string;
  value?: string;
  color: string;
  icon: IndicatorIcon;
  badge?: string;
}
export interface SensorLook {
  name: string;
  source: string;
  value: string;
  range: string;
  bg: string;
  line: string;
  fg: string;
}
export interface DeviceLook {
  label: string;
  value: string;
  color: string;
  icon: IndicatorIcon;
}
export interface InputChip {
  label: string;
  value: string;
  short: string;
  shortValue: string;
  dot: string;
  bg: string;
  fg: string;
}
export interface SensorChip {
  text: string;
  bg: string;
  fg: string;
}
export interface CardLook {
  vehicle: GridVehicle;
  grad: string;
  speedFg: string;
  opFg: string;
  vsFg: string;
  dateShort: string;
  timeShort: string;
  pillSpace: string;
  pillColor: string;
  pillSoft: string;
  maintenance: boolean;
  indicators: IndicatorLook[];
  sensors: SensorLook[];
  device: DeviceLook[];
  inputs: InputChip[];
  sensorChips: SensorChip[];
}

const SHORT_LABEL: Record<string, string> = {
  Ignition: 'Engine',
  'Seat belt': 'Belt',
  'Front door': 'Front',
  'Back door': 'Back',
};

/** An input chip; `label` is the English name (its `label.` key gives the text shown). */
function chip(label: string, value: string, color: string): InputChip {
  /* dark-vars: bg, fg (tools/design-import/dark-vars.cjs) */
  const [bg, fg] =
    color === GREEN
      ? ['var(--stx-bg-e6f5ef, #E6F5EF)', 'var(--stx-fg-0a6b4b, #0A6B4B)']
      : color === ORANGE
        ? ['var(--stx-bg-fff1e6, #FFF1E6)', 'var(--stx-fg-b4530a, #B4530A)']
        : color === RED
          ? ['var(--stx-bg-fdecec, #FDECEC)', 'var(--stx-fg-c70406, #C70406)']
          : ['var(--stx-bg-f1f3f5, #F1F3F5)', 'var(--stx-fg-6b7685, #6B7685)'];
  return {
    label: gt('label.' + LABEL_KEY[label], { defaultValue: label }),
    value: valueText(value),
    short: SHORT_LABEL[label] ? gt('label.' + LABEL_KEY[SHORT_LABEL[label]], { defaultValue: SHORT_LABEL[label] }) : gt('label.' + LABEL_KEY[label], { defaultValue: label }),
    shortValue: value === 'Not configured' ? gt('value.nc') : value === 'No data' ? gt('value.na') : valueText(value),
    dot: color,
    bg,
    fg,
  };
}

const LABEL_KEY: Record<string, string> = {
  Ignition: 'ignition',
  AC: 'ac',
  'Seat belt': 'seatBelt',
  'Front door': 'frontDoor',
  'Back door': 'backDoor',
  Engine: 'engine',
  Belt: 'belt',
  Front: 'front',
  Back: 'back',
};

type IndicatorFields =
  | 'gps'
  | 'gpsSat'
  | 'intBat'
  | 'extBat'
  | 'extV'
  | 'gsm'
  | 'engine'
  | 'ac'
  | 'seatbelt'
  | 'frontDoor'
  | 'backDoor'
  | 'alerts';

/**
 * The card's indicator icons (GPS, battery, power, GSM, ignition, AC, seat belt, doors, alerts) for
 * a vehicle's demo record. Map View's vehicle list and marker tooltips use the same ones (IT-0044).
 */
export function indicatorsOf(v: Pick<GridVehicle, IndicatorFields>): IndicatorLook[] {
  const gps = v.gps + (v.gpsSat ? ` · ${v.gpsSat}` : '');
  const ext = v.extBat + (v.extV ? ` · ${v.extV}` : '');
  // titles in the language shown (render time); name / value keep the English for the popups (toPV)
  const ind = (key: string, name: string, value: string) => ({ key, name, value, title: gt('ind.' + key, { v: valueText(value) }) });
  return [
    { ...ind('gps', 'GPS', gps), color: gpsColor(v.gps), icon: { line: 'gps' } },
    {
      ...ind('battery', 'Internal battery', v.intBat),
      color: batteryColor(v.intBat),
      icon: { filled: 'battery' },
    },
    {
      ...ind('power', 'External power', ext),
      color: extColor(v.extBat),
      icon: { filled: 'power' },
    },
    { ...ind('gsm', 'GSM', v.gsm), color: gsmColor(v.gsm), icon: { filled: 'gsm' } },
    {
      ...ind('ignition', 'Ignition', v.engine),
      key: 'key',
      color: engineColor(v.engine),
      icon: { line: 'key' },
    },
    { ...ind('ac', 'AC', v.ac), color: acColor(v.ac), icon: { line: 'ac' } },
    {
      ...ind('belt', 'Seat belt', v.seatbelt),
      color: beltColor(v.seatbelt),
      icon: { line: 'belt' },
    },
    {
      ...ind('front', 'Front door', v.frontDoor),
      color: doorColor(v.frontDoor),
      icon: { filled: 'front' },
    },
    {
      ...ind('back', 'Back door', v.backDoor),
      color: doorColor(v.backDoor),
      icon: { filled: 'back' },
    },
    {
      key: 'alert',
      title: v.alerts ? gt(v.alerts > 1 ? 'ind.alertsN' : 'ind.alerts1', { n: v.alerts }) : gt('ind.noAlerts'),
      color: v.alerts ? ORANGE : NEUTRAL,
      icon: { line: 'alert' },
      badge: v.alerts ? String(v.alerts) : undefined,
    },
  ];
}

/** The fuel design's fuel indicator (colour by the fuel tone, grey without a sensor or a reading). */
export function fuelIndicator(v: Pick<GridVehicle, 'fuel'>): IndicatorLook {
  const f = v.fuel;
  return {
    key: 'fuel',
    name: 'Fuel',
    value: !f?.hasSensor ? 'No sensor fitted' : f.noData ? 'No data' : `${f.levelText} (${f.status})`,
    title: gt('ind.fuel', {
      v: !f?.hasSensor
        ? gt('ind.noFuelSensor')
        : f.noData
          ? gt('value.noData')
          : `${unitText(f.levelText)} (${fuelStatusLabel(f.status)})`,
    }),
    color: !f?.hasSensor || f.noData || f.offline ? FUEL_OFF : TONE[f.tone],
    icon: { line: 'fuel' },
  };
}

export function cardLook(v: GridVehicle): CardLook {
  const look = STATUS_LOOK[v.status] ?? STATUS_LOOK['Yet to Transmit'];
  const [pillColor, pillSoft] = STATUS_PILL[v.status] ?? STATUS_PILL['Yet to Transmit'];
  const gps = v.gps + (v.gpsSat ? ` · ${v.gpsSat}` : '');
  const ext = v.extBat + (v.extV ? ` · ${v.extV}` : '');
  // Grid View only (Map View keeps indicatorsOf): the fuel indicator before the alert bell
  const base = indicatorsOf(v);
  const indicators = v.fuel ? [...base.slice(0, -1), fuelIndicator(v), ...base.slice(-1)] : base;
  return {
    vehicle: v,
    grad: look.grad,
    speedFg: (num(v.speed) ?? 0) > 0 ? 'var(--stx-fg-009863, #009863)' : 'var(--stx-fg-3d4a5c, #3D4A5C)',
    opFg: isUnassigned(v.operator) ? 'var(--stx-fg-748093, #748093)' : 'var(--stx-fg-4b5563, #4B5563)',
    vsFg: v.vstatus === 'Maintenance' ? 'var(--stx-fg-b4530a, #B4530A)' : 'var(--stx-fg-0e7f5e, #0E7F5E)',
    // '' = no update yet (the card shows "No update" in the language shown); \S+ = the month in either language
    dateShort: (/^(\d{1,2} \S+ \d{4})/.exec(v.updated) ?? ['', ''])[1],
    timeShort: (/(\d{1,2}:\d{2}(?::\d{2})? (?:[AP]M|ص|م))$/.exec(v.updated) ?? ['', ''])[1],
    pillSpace: `${(statusText(v.status).length * 6 + 30).toFixed(0)}px`,
    pillColor,
    pillSoft,
    maintenance: v.vstatus === 'Maintenance',
    indicators,
    sensors: v.sensors.map((s) => {
      const bad = outOfRange(s);
      return {
        name: sensorText(s.name),
        source: sensorText(s.source),
        value: s.value,
        range: gt('label.range', { r: s.range ?? '' }),
        bg: bad ? 'var(--stx-bg-fff4f4, #FFF4F4)' : 'var(--stx-bg-f6fbf8, #F6FBF8)',
        line: bad ? '#FBD0D0' : '#D5EEE2',
        fg: bad ? 'var(--stx-fg-c70406, #C70406)' : 'var(--stx-fg-0b1b2b, #0B1B2B)',
      };
    }),
    device: [
      { label: gt('label.gps'), value: valueText(gps), color: gpsColor(v.gps), icon: { line: 'gps' } },
      { label: gt('label.gsm'), value: valueText(v.gsm), color: gsmColor(v.gsm), icon: { filled: 'gsm' } },
      {
        label: gt('label.internalBattery'),
        value: valueText(v.intBat),
        color: batteryColor(v.intBat),
        icon: { filled: 'battery' },
      },
      { label: gt('label.externalPower'), value: valueText(ext), color: extColor(v.extBat), icon: { filled: 'power' } },
    ],
    inputs: [
      chip('Ignition', v.engine, engineColor(v.engine)),
      chip('AC', v.ac, acColor(v.ac)),
      chip('Seat belt', v.seatbelt, beltColor(v.seatbelt)),
      chip('Front door', v.frontDoor, doorColor(v.frontDoor)),
      chip('Back door', v.backDoor, doorColor(v.backDoor)),
    ],
    sensorChips: v.sensors.map((s) => {
      const bad = outOfRange(s);
      return {
        text: `${sensorText(s.name)} ${s.value}`,
        bg: bad ? 'var(--st-tint-red, #FDECEC)' : 'var(--st-tint-green, #E6F5EF)', // visible tint in dark (dark-theme.css)
        fg: bad ? 'var(--stx-fg-c70406, #C70406)' : 'var(--stx-fg-0a6b4b, #0A6B4B)',
      };
    }),
  };
}
