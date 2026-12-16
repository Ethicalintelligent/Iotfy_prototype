// Temperature Monitoring alerts (15 Dec 2026, dev/azeem, the developer's request: the alerts the
// Dashboard's Temperature tab shows, configurable in Manage › Alert Configuration). Modelled on
// fuelAlerts.ts. Temperature and humidity limits come from the vehicle's cargo profile
// (Manage › Cargo Profile, gps.cargo_profiles) unless "Use Cargo Profile Range" is No, then the
// alert's own limit is used. Saved like every alert (alert_configs + rule_settings).
import { registerIcons } from '../../smart-track/kit';

const THERMO = 'M14 4v10.54a4 4 0 1 1-4 0V4a2 2 0 0 1 4 0Z';
const DROP = 'M10 3.5S4.5 9.2 4.5 13.5a5.5 5.5 0 0 0 11 0C15.5 9.2 10 3.5 10 3.5Z';
registerIcons({
  TempHigh: [['path', { d: THERMO }], ['path', { d: 'M19 10V4M16 7l3-3 3 3' }]],
  TempLow: [['path', { d: THERMO }], ['path', { d: 'M19 4v6M16 7l3 3 3-3' }]],
  TempCaution: [['path', { d: THERMO }], ['path', { d: 'M19 4v5M19 12h.01' }]],
  HumidHigh: [['path', { d: DROP }], ['path', { d: 'M19.5 11V3.5M16.8 6.2l2.7-2.7 2.7 2.7' }]],
  HumidLow: [['path', { d: DROP }], ['path', { d: 'M19.5 3.5V11M16.8 8.3l2.7 2.7 2.7-2.7' }]],
  DewRisk: [
    ['path', { d: 'M12 3S6 9.5 6 14a6 6 0 0 0 12 0c0-4.5-6-11-6-11Z' }],
    ['path', { d: 'M9.5 15.5a2.5 2.5 0 0 0 2.5 2' }],
    ['path', { d: 'M3 21h18' }],
  ],
  ReeferOff: [['path', { d: 'M12 2v10' }], ['path', { d: 'M18.4 6.6a9 9 0 1 1-12.77.04' }]],
  TempSensorOff: [
    ['path', { d: 'm2 2 20 20' }],
    ['path', { d: 'M8.5 16.5a5 5 0 0 1 7 0' }],
    ['path', { d: 'M2 8.82a15 15 0 0 1 4.17-2.65' }],
    ['path', { d: 'M10.66 5c4.01-.36 8.14.9 11.34 3.76' }],
    ['path', { d: 'M16.85 11.25a10 10 0 0 1 2.22 1.68' }],
    ['path', { d: 'M5 13a10 10 0 0 1 5.24-2.76' }],
    ['path', { d: 'M12 20h.01' }],
  ],
  DoorReefer: [
    ['path', { d: 'M13 4h3a2 2 0 0 1 2 2v14' }],
    ['path', { d: 'M2 20h3' }],
    ['path', { d: 'M13 20h9' }],
    ['path', { d: 'M10 12v.01' }],
    ['path', { d: 'M13 4.56v16.22a1 1 0 0 1-1.24.97L5 20V5.56a2 2 0 0 1 1.51-1.94l4-1A2 2 0 0 1 13 4.56Z' }],
  ],
});

const PAL = {
  red: ['#F90507', '#FF8887'],
  blue: ['#0363FF', '#74AAFF'],
  orange: ['#FF5A14', '#FF9447'],
  amber: ['#F5A70A', '#FFD15C'],
  teal: ['#2B98A5', '#86D0D6'],
  violet: ['#7C4DFF', '#B39BFF'],
  grey: ['#5B6572', '#A3ADB8'],
  pink: ['#FF5398', '#FF8EBB'],
} as const;

export interface TempField {
  key: string;
  label: string;
  kind: 'num' | 'dur' | 'sel';
  unit?: string;
  def?: string;
  help?: string;
  required?: boolean;
  options?: readonly string[];
  atLeast?: number;
  atMost?: number;
  /** A temperature: may be below zero. */
  signed?: boolean;
  /** Shown (and checked) only while another field has this value. */
  showWhen?: { key: string; is: string };
}

export interface TempAlert {
  code: string;
  name: string;
  kind: string;
  severity: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';
  icon: string;
  colors: readonly [string, string];
  desc: string;
  fields: TempField[];
}

export const YES = 'Yes';
export const NO = 'No';
const PROBES = ['Any probe', 'Probe 1', 'Probe 2', 'Probe 3', 'Probe 4'] as const;
const probe = (key: string): TempField => ({ key, label: 'Probe', kind: 'sel', options: PROBES, def: 'Any probe' });
const profileChoice = (key: string, what: 'temperature' | 'humidity'): TempField => ({
  key,
  label: 'Use Cargo Profile Range',
  kind: 'sel',
  options: [YES, NO],
  def: YES,
  help:
    what === 'temperature'
      ? "Yes: the vehicle's cargo profile decides the allowed temperature (Manage › Cargo Profile)."
      : "Yes: the vehicle's cargo profile decides the allowed humidity (Manage › Cargo Profile).",
});
const delay = (key: string, def: string): TempField => ({
  key,
  label: 'Alarm Delay',
  kind: 'dur',
  unit: 'min',
  def,
  required: true,
  atMost: 240,
  help: 'How long the reading must stay outside the limit before the alert is raised.',
});

/** In the order of the Dashboard's Temperature Alert Summary (Temperature Monitoring category). */
export const TEMP_ALERTS: TempAlert[] = [
  {
    code: 'TEMP_HIGH',
    name: 'High Temperature',
    kind: 'Measured threshold',
    severity: 'HIGH',
    icon: 'TempHigh',
    colors: PAL.red,
    desc: 'Triggered when the cargo temperature stays above the maximum for longer than the alarm delay.',
    fields: [
      probe('highProbe'),
      profileChoice('highUseProfile', 'temperature'),
      {
        key: 'highTempMax',
        label: 'Maximum Temperature',
        kind: 'num',
        unit: '°C',
        def: '',
        required: true,
        signed: true,
        atLeast: -50,
        atMost: 60,
        showWhen: { key: 'highUseProfile', is: NO },
      },
      delay('highDelay', '10'),
      {
        key: 'highRecovery',
        label: 'Recovery Margin',
        kind: 'num',
        unit: '°C',
        def: '1',
        atLeast: 0,
        atMost: 20,
        help: 'The alert clears once the reading is this far back inside the limit.',
      },
    ],
  },
  {
    code: 'TEMP_LOW',
    name: 'Low Temperature',
    kind: 'Measured threshold',
    severity: 'HIGH',
    icon: 'TempLow',
    colors: PAL.blue,
    desc: 'Triggered when the cargo temperature stays below the minimum for longer than the alarm delay.',
    fields: [
      probe('lowProbe'),
      profileChoice('lowUseProfile', 'temperature'),
      {
        key: 'lowTempMin',
        label: 'Minimum Temperature',
        kind: 'num',
        unit: '°C',
        def: '',
        required: true,
        signed: true,
        atLeast: -50,
        atMost: 60,
        showWhen: { key: 'lowUseProfile', is: NO },
      },
      delay('lowDelay', '10'),
      {
        key: 'lowRecovery',
        label: 'Recovery Margin',
        kind: 'num',
        unit: '°C',
        def: '1',
        atLeast: 0,
        atMost: 20,
        help: 'The alert clears once the reading is this far back inside the limit.',
      },
    ],
  },
  {
    code: 'TEMP_CAUTION',
    name: 'Caution Required',
    kind: 'Measured threshold',
    severity: 'HIGH',
    icon: 'TempCaution',
    colors: PAL.orange,
    desc: 'Triggered when the cargo temperature goes far outside its range (a severe excursion).',
    fields: [
      probe('cautionProbe'),
      {
        key: 'cautionMargin',
        label: 'Margin Beyond the Limit',
        kind: 'num',
        unit: '°C',
        def: '5',
        required: true,
        atLeast: 0.1,
        atMost: 30,
        help: 'How far above the maximum or below the minimum counts as severe (range 10–15 °C and 5 °C: above 20 °C or below 5 °C).',
      },
    ],
  },
  {
    code: 'HUMIDITY_HIGH',
    name: 'High Humidity',
    kind: 'Measured threshold',
    severity: 'MEDIUM',
    icon: 'HumidHigh',
    colors: PAL.teal,
    desc: 'Triggered when the cargo humidity stays above the maximum for longer than the alarm delay.',
    fields: [
      profileChoice('hHighUseProfile', 'humidity'),
      {
        key: 'humMax',
        label: 'Maximum Humidity',
        kind: 'num',
        unit: '%',
        def: '',
        required: true,
        atLeast: 0,
        atMost: 100,
        showWhen: { key: 'hHighUseProfile', is: NO },
      },
      delay('hHighDelay', '15'),
      { key: 'hHighRecovery', label: 'Recovery Margin', kind: 'num', unit: '%', def: '3', atLeast: 0, atMost: 50 },
    ],
  },
  {
    code: 'HUMIDITY_LOW',
    name: 'Low Humidity',
    kind: 'Measured threshold',
    severity: 'MEDIUM',
    icon: 'HumidLow',
    colors: PAL.amber,
    desc: 'Triggered when the cargo humidity stays below the minimum for longer than the alarm delay.',
    fields: [
      profileChoice('hLowUseProfile', 'humidity'),
      {
        key: 'humMin',
        label: 'Minimum Humidity',
        kind: 'num',
        unit: '%',
        def: '',
        required: true,
        atLeast: 0,
        atMost: 100,
        showWhen: { key: 'hLowUseProfile', is: NO },
      },
      delay('hLowDelay', '15'),
      { key: 'hLowRecovery', label: 'Recovery Margin', kind: 'num', unit: '%', def: '3', atLeast: 0, atMost: 50 },
    ],
  },
  {
    code: 'DEW_RISK',
    name: 'Dew Risk',
    kind: 'Measured threshold',
    severity: 'MEDIUM',
    icon: 'DewRisk',
    colors: PAL.amber,
    desc: 'Triggered when the cargo stays close to its dew point, so water may form on it.',
    fields: [
      {
        key: 'dewGap',
        label: 'Gap to Dew Point',
        kind: 'num',
        unit: '°C',
        def: '2',
        required: true,
        atLeast: 0.1,
        atMost: 10,
        help: 'The alert counts while the cargo temperature is within this many degrees of the dew point.',
      },
      {
        key: 'dewDuration',
        label: 'Minimum Duration',
        kind: 'dur',
        unit: 'min',
        def: '30',
        required: true,
        atMost: 240,
      },
    ],
  },
  {
    code: 'REEFER_OFF',
    name: 'Reefer Off',
    kind: 'Persisting state',
    severity: 'HIGH',
    icon: 'ReeferOff',
    colors: PAL.violet,
    desc: 'Triggered when the reefer (cooling unit) stays off for longer than the delay.',
    fields: [
      {
        key: 'reeferDelay',
        label: 'Off Longer Than',
        kind: 'dur',
        unit: 'min',
        def: '10',
        required: true,
        atMost: 240,
      },
      {
        key: 'reeferApplyWhen',
        label: 'Apply When',
        kind: 'sel',
        options: ['Ignition ON only', 'Any state'],
        def: 'Ignition ON only',
      },
    ],
  },
  {
    code: 'TEMP_SENSOR_OFFLINE',
    name: 'Temperature Sensor Offline',
    kind: 'Communication loss',
    severity: 'MEDIUM',
    icon: 'TempSensorOff',
    colors: PAL.grey,
    desc: 'Triggered when the temperature sensor sends no reading for longer than the timeout.',
    fields: [
      {
        key: 'tempSensorTimeout',
        label: 'No Reading For',
        kind: 'dur',
        unit: 'min',
        def: '30',
        required: true,
        atLeast: 1,
        atMost: 1440,
      },
      {
        key: 'tempSensorApplyWhen',
        label: 'Apply When',
        kind: 'sel',
        options: ['Any state', 'Ignition ON only'],
        def: 'Any state',
      },
    ],
  },
  {
    code: 'DOOR_OPEN_REEFER',
    name: 'Door Open While Reefer On',
    kind: 'Persisting state',
    severity: 'MEDIUM',
    icon: 'DoorReefer',
    colors: PAL.pink,
    desc: 'Triggered when a cargo door stays open while the reefer is cooling.',
    fields: [
      {
        key: 'doorReeferDoor',
        label: 'Door',
        kind: 'sel',
        options: ['Rear door', 'Front door', 'Any door'],
        def: 'Rear door',
      },
      {
        key: 'doorReeferMax',
        label: 'Open Longer Than',
        kind: 'dur',
        unit: 'min',
        def: '5',
        required: true,
        atMost: 240,
      },
    ],
  },
];

/** The sensor alerts kept from the generated catalogue (per probe), after the new ones. */
export const SENSOR_TEMP_CODES = [
  'TEMP_1', 'TEMP_2', 'TEMP_3', 'TEMP_4',
  'BT_TEMP_1', 'BT_TEMP_2', 'BT_TEMP_3', 'BT_TEMP_4',
];
export const TEMP_CATEGORY = 'Temperature Monitoring';
export const TEMP_CODES = [...TEMP_ALERTS.map((a) => a.code), ...SENSOR_TEMP_CODES];
export const tempAlertOf = (code: string) => TEMP_ALERTS.find((a) => a.code === code);
/** Created with a new vehicle that has a temperature sensor (15 Dec 2026, the developer's request). */
export const DEFAULT_TEMP_ALERTS = ['TEMP_HIGH', 'TEMP_LOW', 'REEFER_OFF', 'TEMP_SENSOR_OFFLINE'] as const;
