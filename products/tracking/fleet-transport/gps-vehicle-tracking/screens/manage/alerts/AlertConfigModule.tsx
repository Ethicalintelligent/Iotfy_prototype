// IT-0036. Manage › Alert Configuration (original `EQ` list + `CQ` Add / Edit Alert): the rules
// grid, and the three-column form (alert names by category, vehicles, settings with the
// Settings / Escalation / Review views, one Submit per selected alert). Saved in
// gps.alert_configs, one row per vehicle and alert type.
// Saved: the alert_configs row (threshold, days with one start / end time, channels, escalation
// level 1 as escalate_after_min / escalate_to), plus gps.rule_settings and
// gps.notification_recipients for everything else (alerts/persist.ts, IT-0038).
import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type CSSProperties,
  type ReactNode,
} from 'react';
import {
  useAlertConfigs,
  useAlertRuleTemplates,
  useNotificationRecipients,
  useOperators,
  useRuleSettings,
  useUserProfiles,
  useVehicleDetails,
  useVehicleIo,
  type Batch,
  type NotificationRecipientsRow,
  type RuleSettingsRow,
} from '@iotify/data';
import { useManageSave } from '../activity';
import { useFleetGroups, useFleetUsers } from '../../fleet-rows';
import { ioHasFuelSensor } from '../modules/vehicleSections';
import { recipientsOf, saveRecipients } from '../modules/records';
import {
  ALERT_SOURCE,
  rebuild,
  recipientRowsFrom,
  settingsFrom,
  type AlertSettings,
} from './persist';
import { activeLanguage, intlLocale } from '@iotify/ui';
import { Icon } from '../../smart-track/kit';
import { fmtIsoDate, fmtLocalDate } from '../../shared/time';
import { noTransmitMinutes } from '../../shared/noTransmit';
import { catText, ta } from './locales';
import './alerts-rtl.css';
import { useVehicleAssets } from '../modules/vehicles';
import { DataGrid, type GridColumn, type GridLayout } from '../grid/DataGrid';
import { VehiclePicker, vehicleTree } from '../geo/GeoAssocModule';
import { Check, Confirm, Drawer, Select, ViewOnly, useToast } from '../ui';
import { ALERT_DATA } from './alertData';
import { REF_SEVERITY, alertSeverity, partnerSetSeverity, usePartnerSeverities } from './severity';
import { ALERT_COLORS, darkFirst } from './colors';
import { ALERT_NAMES } from './names';
import {
  FUEL_ALERTS,
  FUEL_CODES,
  fuelSuggestion,
  suggestionMissing,
  suggests,
  type VehicleFuel,
  VEHICLE_DETECTED,
} from './fuelAlerts';
import { useFuelMonitoring } from '../../shared/fuelAccess';
import { litres2 } from '../../shared/fuel';
import { DEFAULT_TEMP_ALERTS, TEMP_ALERTS, TEMP_CATEGORY, TEMP_CODES, tempAlertOf } from './tempAlerts';
import { TEMP_RULES as TEMP_SETUP_RULES, useTempSettingsVersion } from '../../shared/temp';
import { useTempSetupSync } from '../../shared/tempSetup';
/** The Fuel Monitoring category's title and codes (shown only to companies with Fuel Monitoring, N005). */
const FUEL_CATEGORY = 'Fuel Monitoring';
const FUEL_CODE_SET = new Set<string>(FUEL_CODES);
import {
  CHANNEL_LABEL,
  Checks,
  EscalationView,
  InitialRecipients,
  NO_ESCALATION,
  OCCURRENCE_HOURS,
  checkEscalation,
  defaultLevels,
  describe,
  keyOf,
  nameOf,
  recipientProblems,
  shownValue,
  thresholdOf,
  type AlertCtx,
  type Contact,
  type Escalation,
  type People,
  type Person,
  type Recipient,
} from './escalation';

/* ------------------------------------------------------------------ catalogue */

type Field = {
  key: string;
  label: string;
  kind: string;
  unit?: string;
  def?: string;
  help?: string;
  required?: boolean;
  api?: boolean;
  placeholder?: string;
  options?: readonly string[];
  liveOptions?: LiveOptions;
  unitChoice?: {
    unitKey: string;
    options: readonly string[];
    def: string;
    keyFor: Record<string, string>;
  };
  unitFrom?: { field: string; keyFor: Record<string, string>; unitFor: Record<string, string> };
  metricUnit?: boolean;
  /** A view-only value worked out when shown (kind 'info'), instead of the fixed def text. */
  text?: () => string;
  /** IT-0088: lowest / highest allowed value (fuel alerts, the design's "Minimum" / "Maximum"). */
  atLeast?: number;
  atMost?: number;
  /** A fuel level (fuel bug sheet row 17, 25 Dec 2026): at most 100 in %, at most the tank in L. */
  levelLimit?: boolean;
  /** Temperature Monitoring (15 Dec 2026): a temperature, may be below zero. */
  signed?: boolean;
  /** Temperature Monitoring: shown and checked only while another field has this value. */
  showWhen?: { key: string; is: string };
};
/** Whether a field is shown with these values (showWhen). */
const fieldShown = (f: Field, v: Record<string, string>) => !f.showWhen || v[f.showWhen.key] === f.showWhen.is;
/** A number field that may be negative: a temperature (°C) without a lower limit of its own. */
const signedField = (f: Field) => !!f.signed || (f.unit === '°C' && f.atLeast == null);
interface Rule {
  fields: Field[];
  ignoreDefault?: string;
  ignoreMinutes?: boolean;
  noInterval?: boolean;
  noIgnore?: boolean;
  buzzer?: boolean;
}
interface AlertType {
  code: string;
  label: string;
  icon: string;
  colors: readonly string[];
  desc: string;
  defaultSeverity: string;
  fields: {
    key: string;
    label: string;
    help?: string;
    type: string;
    suffix?: string;
    def?: string;
  }[];
}
// Bug #48: remove Maintenance category; move ENGINE_STATUS into Vehicle Movement.
// IT-0088: Fuel Monitoring holds the seven fuel alerts of the fuel design (fuelAlerts.ts).
const CATEGORIES = (ALERT_DATA.k0 as unknown as { title: string; codes: string[] }[])
  .filter((c) => c.title !== 'Maintenance')
  .map((c) =>
    c.title === 'Vehicle Movement'
      ? { ...c, codes: [...c.codes, 'ENGINE_STATUS'] }
      : c.title === 'Fuel Monitoring'
        ? { ...c, codes: FUEL_CODES }
        : c,
  )
  // Temperature Monitoring (15 Dec 2026): after Fuel Monitoring (tempAlerts.ts)
  .flatMap((c) => (c.title === 'Fuel Monitoring' ? [c, { title: TEMP_CATEGORY, codes: TEMP_CODES }] : [c]));
/** The original page's "Not available yet" alert (Unauthorized Operator); available since IT-0067. */
const UNAVAILABLE = ALERT_DATA.il as unknown as {
  key: string;
  name: string;
  icon: string;
  colors: string[];
};
/** Fills a field's choices from Neon (the design's demo choices are replaced by real data). */
type LiveOptions = 'operators';
/** Operator names of the company, for fields whose choices are the operators (IT-0067). */
const OperatorNames = createContext<string[]>([]);
// IT-0067 (the developer's request): Unauthorized Operator becomes a real alert with the fields of
// alert 27 in the MVTS - Configuration design ("Authorized Operators / Drivers", required multi
// choice; "Identification Timeout", optional, 2 minutes). Added here because alertData.ts is
// generated. The design's choices (Ravi K., Priya S., Anand M.) are demo names: the company's
// operators from Manage › Operator are offered instead.
const UNAUTHORIZED_OPERATOR: AlertType = {
  code: UNAVAILABLE.key,
  label: UNAVAILABLE.name,
  icon: UNAVAILABLE.icon,
  colors: UNAVAILABLE.colors,
  desc: 'Triggered when a vehicle is operated by a driver who is not in the authorized operators list.',
  defaultSeverity: 'MEDIUM',
  fields: [],
};
// Bug #48: exclude alerts that have no applicable category (Maintenance, temperature, raw movement, battery drain).
const _EXCL48 = new Set([
  'MOVEMENT', 'BATTERY_DRAIN',
  'MAINTENANCE_DUE', 'SCHEDULED_MAINTENANCE',
  // Per-probe temperature alerts: High / Low Temperature in Temperature Monitoring pick the probe (16 Dec 2026).
  'TEMP_1', 'TEMP_2', 'TEMP_3', 'TEMP_4', 'BT_TEMP_1', 'BT_TEMP_2', 'BT_TEMP_3', 'BT_TEMP_4',
  // Bug #57 (Jameel, 12 Dec 2026): Panel Alarm is not a vehicle alert; removed from Device & Security.
  'DEVICE_TAMPER',
  // Bug #79 (Jameel, 16 Dec 2026): SOS and Panic are the same alert; only Panic is offered.
  // Old SOS rules were moved to Panic (db/migrations/core/053_sos_to_panic.sql); one still saved as
  // SOS opens as Panic (typeOf).
  'SOS',
]);
/** IT-0088: the fuel note above a fuel alert's fields (first selected vehicle's suggestion). */
interface FuelHint {
  plate: string | null;
  many: boolean;
  values: Record<string, string> | null;
}
const NO_FUEL: VehicleFuel = {
  capacity: null,
  maxLevel: null,
  levelThreshold: null,
};
/** IT-0088: the fuel design's fuel alerts replace the generated four (same codes kept). Fuel High Consumption back since 16 Dec 2026. */
const FUEL_TYPES: AlertType[] = FUEL_ALERTS.map((a) => ({
  code: a.code,
  label: a.name,
  icon: a.icon,
  colors: a.colors,
  desc: a.desc,
  defaultSeverity: a.severity,
  fields: [],
}));
/** Temperature Monitoring (15 Dec 2026): the Temperature tab's alerts (tempAlerts.ts). */
const TEMP_TYPES: AlertType[] = TEMP_ALERTS.map((a) => ({
  code: a.code,
  label: a.name,
  icon: a.icon,
  colors: a.colors,
  desc: a.desc,
  defaultSeverity: a.severity,
  fields: [],
}));
const TEMP_RULES = Object.fromEntries(TEMP_ALERTS.map((a) => [a.code, { fields: a.fields as Field[] }]));
const GENERATED_RULES = ALERT_DATA.MK as unknown as Record<
  string,
  Omit<Rule, 'fields'> & { fields?: Field[] }
>;
const FUEL_RULES = Object.fromEntries(
  FUEL_ALERTS.map((a) => {
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { fields: _old, ...rest } = GENERATED_RULES[a.code] ?? {};
    return [a.code, { ...rest, fields: a.fields as Field[] }];
  }),
);
/** No Transmission (12 Dec 2026): the alert follows the vehicle status, no timeout of its own. */
const NO_TRANSMISSION_DESC = "Triggers when the vehicle's status changes to No transmit.";
const NO_TRANSMISSION_CONDITION = "Vehicle status changes to No transmit (the company's No Transmission threshold)";
const TYPES = [
  ...(ALERT_DATA.types as unknown as AlertType[]).filter(
    (t) => !_EXCL48.has(t.code) && !t.code.startsWith('FUEL_'),
  ),
  ...FUEL_TYPES,
  ...TEMP_TYPES,
  UNAUTHORIZED_OPERATOR,
] as AlertType[];
const LOOK = {
  ...(ALERT_DATA.TK as unknown as Record<string, { name?: string; kind?: string; desc?: string }>),
  ...Object.fromEntries(
    FUEL_ALERTS.map((a) => [a.code, { name: a.name, kind: a.kind, desc: a.desc }]),
  ),
  ...Object.fromEntries(TEMP_ALERTS.map((a) => [a.code, { name: a.name, kind: a.kind, desc: a.desc }])),
  [UNAVAILABLE.key]: { name: UNAVAILABLE.name, kind: 'Persisting state' },
  // 12 Dec 2026 (the developer's request): No Transmission fires on the status change.
  DEVICE_OFFLINE: {
    ...(ALERT_DATA.TK as unknown as Record<string, { name?: string; kind?: string }>).DEVICE_OFFLINE,
    desc: NO_TRANSMISSION_DESC,
  },
  // Bug #64 (Jameel, 12 Dec 2026): one name for this alert everywhere, "Operation Time"
  // (the generated data calls it "Optime" here and "Operation Time" in its type list).
  UNAUTHORIZED_USE: {
    ...(ALERT_DATA.TK as unknown as Record<string, { name?: string; kind?: string; desc?: string }>)
      .UNAUTHORIZED_USE,
    name: 'Operation Time',
  },
  // P-0098: the back door alert is "Door back" on every page (shared list `names.ts`).
  DOOR_OPEN_BACK: {
    ...(ALERT_DATA.TK as unknown as Record<string, { name?: string; kind?: string; desc?: string }>)
      .DOOR_OPEN_BACK,
    name: ALERT_NAMES.DOOR_OPEN_BACK!.en,
  },
} as Record<string, { name?: string; kind?: string; desc?: string }>;
// Bug #76 / #78 (Jameel, 16 Dec 2026): the colours are shared with the Alerts page (`colors.ts`).
const COLORS = {
  ...ALERT_COLORS,
  [UNAVAILABLE.key]: UNAVAILABLE.colors,
} as Record<string, readonly string[]>;
const RULES = {
  ...GENERATED_RULES,
  ...FUEL_RULES,
  ...TEMP_RULES,
  // Jameel's bug sheet #83 (17 Dec 2026): Fatigue's fields named for what they do. Same keys, units and
  // values as before (saved rules load unchanged): alertFrequency = the driving limit (hours, the rule's
  // threshold), activeDuration = the rest that resets it (minutes). How the alert engine uses them: #82.
  FATIGUE: {
    ...GENERATED_RULES.FATIGUE,
    fields: (GENERATED_RULES.FATIGUE?.fields ?? []).map((f) =>
      f.key === 'alertFrequency'
        ? {
            ...f,
            label: 'Continuous Driving Time Limit',
            help: 'The alert fires when the vehicle is driven this long without a rest, plus Seconds to ignore.',
          }
        : f.key === 'activeDuration'
          ? {
              ...f,
              label: 'Required Rest Time',
              help: 'Engine off for this long resets the driving time. It does not change when the alert fires.',
            }
          : f,
    ),
  },
  // Jameel's bug sheet #74 (16 Dec 2026): Seatbelt fires only above a speed, not on the belt alone.
  // The speed is the rule's threshold (alert_configs.threshold, km/h).
  SEATBELT: {
    ...GENERATED_RULES.SEATBELT,
    fields: [
      {
        key: 'info:Alert Condition',
        label: 'Alert Condition',
        kind: 'info',
        def: 'Seatbelt not fastened while the speed is above the Speed Threshold',
      },
      {
        key: 'beltSpeed',
        label: 'Speed Threshold',
        kind: 'num',
        unit: 'km/h',
        required: true,
        def: '10',
        atLeast: 1,
        atMost: 200,
        help: "The alert fires only when the seatbelt is not fastened and the vehicle's speed is above this value.",
      },
    ],
  },
  [UNAVAILABLE.key]: {
    fields: [
      {
        key: 'authList',
        label: 'Authorized Operators / Drivers',
        kind: 'multi',
        required: true,
        liveOptions: 'operators',
        def: '',
      },
      {
        key: 'idTimeout',
        label: 'Identification Timeout',
        kind: 'dur',
        unit: 'minutes',
        required: false,
        def: '2',
      },
    ],
  },
} as Record<string, Omit<Rule, 'fields'> & { fields?: Field[] }>;
const SEV_TONE = ALERT_DATA.severityTone as unknown as Record<string, string>;
const SEVERITIES = ALERT_DATA.severities as unknown as string[];
const METRIC_UNIT = ALERT_DATA.metricUnit as unknown as Record<string, string>;
const SEV_LABEL: Record<string, string> = {
  CRITICAL: 'Critical',
  HIGH: 'High',
  MEDIUM: 'Medium',
  LOW: 'Low',
};
/** IT-0063: starting field values that differ from the generated data (the MVTS - Configuration design). */
const REF_FIELD_DEFAULTS: Record<string, Record<string, string>> = {
  STOP: { stopDur: '' },
  IDLE: { idleDur: '' },
  UNAUTHORIZED_USE: { opStart: '00:00', opEnd: '23:59' },
  LOW_BATTERY: { battLevel: '40' },
  SCHEDULED_MAINTENANCE: { remindDays: '3' },
  FUEL_MAX: { fuelMax: '' },
  FUEL_MIN: { fuelMin: '' },
};
const ORDER = new Map(CATEGORIES.flatMap((c) => c.codes).map((c, i) => [c, i]));
const OTHER = 'Other Alerts';
// #37 — severity level → CSS modifier
const SEV_COLOR: Record<string, string> = {
  CRITICAL: 'critical',
  HIGH: 'high',
  MEDIUM: 'medium',
  LOW: 'low',
};

// IT-0041 (bug sheet 23-11-2026, Alert configuration #5, rounds 1-2): no alert shows its kind
// label (Measured threshold, Persisting state, Instant event, Communication loss, Rate / change).
const look = (t: AlertType) => ({
  name: LOOK[t.code]?.name ?? t.label,
  desc: LOOK[t.code]?.desc ?? t.desc,
  colors: darkFirst(COLORS[t.code] ?? t.colors),
});
const grad = (c: readonly string[]) => ({ '--acx-c1': c[0], '--acx-c2': c[1] }) as CSSProperties;
/** The settings of a type: the page's own definition plus the catalogue's parameters (original `Xl`). */
function ruleOf(t: AlertType): Rule {
  const r = RULES[t.code];
  const own = new Map(t.fields.map((f) => [f.key, f]));
  const fields: Field[] = (r?.fields ?? []).map((f) =>
    f.api && !own.has(f.key) ? { ...f, api: false } : f,
  );
  const keys = new Set(fields.map((f) => f.key));
  for (const f of t.fields)
    if (!keys.has(f.key))
      fields.push({
        key: f.key,
        label: f.label,
        kind: f.type,
        unit: f.suffix,
        help: f.help,
        required: true,
        api: true,
      });
  // No Transmission (developer's request, 12 Dec 2026): no No-data timeout of its own. The alert
  // fires once when the vehicle's status changes to No transmit, so the status rule (the company's
  // No Transmission threshold) is the only timeout; an Alert condition line says so. Saved rules
  // keep loading; their old timeout (alert_configs.threshold) is no longer used or shown.
  if (t.code === 'DEVICE_OFFLINE')
    fields.splice(0, fields.length, {
      key: 'info:Alert Condition',
      label: 'Alert Condition',
      kind: 'info',
      def: NO_TRANSMISSION_CONDITION,
    } as Field,
    // Jameel's bug sheet #81 (17 Dec 2026): the company's No Transmission threshold from the Partner
    // Portal (Customers › company › Operations), view only; the alert fires when it is reached.
    {
      key: 'info:No Transmission threshold',
      label: 'No Transmission threshold',
      kind: 'info',
      help: 'Set in the Partner Portal. It cannot be changed here.',
      text: () => {
        const m = noTransmitMinutes();
        return m >= 60 && m % 60 === 0
          ? ta('form.ntHours', { h: m / 60, m })
          : ta('form.ntMinutes', { m });
      },
    } as Field);
  // 14 Dec 2026 (the developer's request): Fuel Filling, Fuel Theft and Fuel Drain are detected
  // with the vehicle's own settings (Manage › Vehicle › Fuel monitoring); their alert keeps only
  // Interval, Effective till, Notification period, Notification mode and Escalation.
  // Later the same day (the developer's request): no Interval on Fuel Filling and Fuel Theft
  // (one-off events, saved with no interval); Fuel Drain keeps it. Fuel High Consumption (16 Dec
  // 2026) is judged once per trip / day against the vehicle's Mileage target: no Interval either.
  if (VEHICLE_DETECTED.has(t.code))
    return {
      ...r,
      fields: [],
      noInterval: t.code === 'FUEL_FILL' || t.code === 'FUEL_THEFT' || t.code === 'FUEL_HIGH',
      noIgnore: true,
    };
  // IT-0063: No Transmission (DEVICE_OFFLINE) keeps its Interval field showing.
  // These fuel alerts fire on their own detection settings: no Interval field.
  const NO_INTERVAL = new Set(['FUEL_MAX', 'FUEL_MIN']);
  const noInterval = t.code === 'DEVICE_OFFLINE' ? false : NO_INTERVAL.has(t.code) ? true : r?.noInterval;
  // Bug #45: these alerts fire instantly or as a state — Seconds to Ignore does not apply.
  const NO_IGNORE = new Set([
    'HARSH_ACCELERATION', 'HARSH_BRAKING',
    'WOKEUP', 'DRIFT',
    'SOS', 'PANIC',
    'POWER_CUT', 'ANTI_THEFT', 'LOW_BATTERY',
    'DEVICE_OFFLINE',
    // 14 Dec 2026 (the developer's request): the Disconnect timeout already sets how long it waits.
    'FUEL_SENSOR_DISCONNECTED',
    // Temperature Monitoring: the alarm delay / durations replace Seconds to Ignore
    ...TEMP_ALERTS.map((a) => a.code),
  ]);
  if (NO_IGNORE.has(t.code)) return { ...r, fields, noInterval, noIgnore: true };
  return { ...r, fields, noInterval };
}
const squash = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');
const typeByLabel = new Map(TYPES.map((t) => [squash(t.label), t]));
// 28 Dec 2026: Critical Temperature was saved as "Caution Required" before
{
  const crit = TYPES.find((t) => t.code === 'TEMP_CAUTION');
  if (crit) typeByLabel.set(squash('Caution Required'), crit);
}
const typeOf = (stored: string): AlertType | undefined =>
  (squash(stored) === 'sos' ? TYPES.find((t) => t.code === 'PANIC') : undefined) ??
  TYPES.find((t) => t.code === stored) ??
  typeByLabel.get(squash(stored)) ??
  TYPES.find((t) => squash(look(t).name) === squash(stored));
const alertLabel = (stored: string) =>
  // P-0098: a name from the shared list wins over the saved catalogue label ("Door Open (Back)").
  (ALERT_NAMES[typeOf(stored)?.code ?? '']?.en ?? typeOf(stored)?.label) ??
  stored
    .replace(/_/g, ' ')
    .toLowerCase()
    .replace(/^\w/, (c) => c.toUpperCase());
/** Sentence case for display (capitalization standard, 10 Dec 2026): the generated alert names,
 *  field labels and categories stay as they are (saved / matched); only what is shown changes.
 *  Later words lower-case, acronyms (SOS, BT) kept. */
const sentence = (s: string) =>
  s
    .split(' ')
    .map((w, i) =>
      w.length > 1 && w === w.toUpperCase()
        ? w
        : i === 0
          ? w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()
          : w.toLowerCase(),
    )
    .join(' ');
/** A catalogue text as shown: sentence case in English, the Arabic catalogue text in Arabic. */
const show = (s: string) => (activeLanguage() === 'ar' ? catText(s) : sentence(s));
const alertText = (stored: string) => show(alertLabel(stored));
/** List separator and "leads to" arrow in the language shown. */
const sep = () => (activeLanguage() === 'ar' ? '، ' : ', ');
const arrow = () => (activeLanguage() === 'ar' ? '←' : '→');
/** Severity, day and unit names as shown (the stored values stay English). */
const sevText = (s: string) => ta(`severity.${s}`, { defaultValue: SEV_LABEL[s] ?? s });
/**
 * Jameel's bug sheet #77 (17 Dec 2026): an alert type's severity is the one set in the Partner Portal
 * (Setup › Default alerts), else Alert Configuration's default. It is shown view-only and saved with
 * every rule, so the alerts carry it; a rule's own stored severity is no longer used.
 */
const severityOfType = (t: Pick<AlertType, 'code' | 'defaultSeverity'>): string =>
  partnerSetSeverity(t.code)
    ? alertSeverity(t.code)!
    : (REF_SEVERITY[t.code] ?? t.defaultSeverity ?? 'MEDIUM');
const dayLong = (d: string) => ta(`days.long.${d}`, { defaultValue: DAY_LONG[d] ?? d });
const dayShort = (d: string) => ta(`days.short.${d}`, { defaultValue: DAY_SHORT[d] ?? d });
const unitText = (u: string) => ta(`units.${u}`, { defaultValue: u });
const unitLower = (u: string) => ta(`unitsLower.${u}`, { defaultValue: u.toLowerCase() });
const chText = (c: string) => ta(`channel.${c}`, { defaultValue: CHANNEL_LABEL[c] ?? c });
const EFFECTIVE_KEY: Record<string, string> = {
  'One Week': 'oneWeek',
  'One Month': 'oneMonth',
  Forever: 'forever',
  'Custom Date Range': 'customDateRange',
  'Custom Date': 'customDate',
};
const effectiveText = (e: string) =>
  EFFECTIVE_KEY[e] ? ta(`effective.${EFFECTIVE_KEY[e]}`, { defaultValue: sentence(e) }) : sentence(e);

/* ------------------------------------------------------------------ days and slots */

const DAYS = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];
const DAY_LONG: Record<string, string> = {
  SUN: 'Sunday',
  MON: 'Monday',
  TUE: 'Tuesday',
  WED: 'Wednesday',
  THU: 'Thursday',
  FRI: 'Friday',
  SAT: 'Saturday',
};
const DAY_SHORT: Record<string, string> = {
  SUN: 'Sun',
  MON: 'Mon',
  TUE: 'Tue',
  WED: 'Wed',
  THU: 'Thu',
  FRI: 'Fri',
  SAT: 'Sat',
};
const ALL_DAY = { from: '00:00', to: '23:59' };
const MAX_SLOTS = 6;
type Slot = { from: string; to: string };
const hm = (t?: string | null) => (t ? t.slice(0, 5) : '');
function clock(t: string) {
  const [h, m] = t.split(':').map(Number);
  return h == null || m == null || Number.isNaN(h) || Number.isNaN(m)
    ? ''
    : `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? ta('am') : ta('pm')}`;
}
const sortSlots = (l: Slot[]) =>
  [...l].sort(
    (a, b) =>
      (a.from || '~').localeCompare(b.from || '~') || (a.to || '~').localeCompare(b.to || '~'),
  );
const slotsText = (l: Slot[]) =>
  sortSlots(l.filter((s) => s.from && s.to))
    .map((s) => `${clock(s.from)} – ${clock(s.to)}`)
    .join(sep()) || ta('slots.none');
function daysText(days: string[]) {
  const ix = days
    .map((d) => DAYS.indexOf(d))
    .filter((i) => i >= 0)
    .sort((a, b) => a - b);
  if (ix.length === 7) return ta('days.everyDay');
  if (!ix.length) return '—';
  if (ix.length > 2 && ix.every((n, i) => i === 0 || n === ix[i - 1]! + 1))
    return `${dayShort(DAYS[ix[0]!]!)}–${dayShort(DAYS[ix[ix.length - 1]!]!)}`;
  return ix.map((i) => dayShort(DAYS[i]!)).join(sep());
}
/** One start/end for all days ("from > to" spans midnight), as the original stores it. */
const slotsFor = (from: string, to: string): Slot[] =>
  from > to
    ? [
        { from: '00:00', to },
        { from, to: '23:59' },
      ]
    : [{ from, to }];
const everyDay = (s: Slot[]) => Object.fromEntries(DAYS.map((d) => [d, s.map((x) => ({ ...x }))]));
function slotProblems(days: string[], slots: Record<string, Slot[]>) {
  const byDay: Record<string, { day: string; slots: string[] }> = {};
  let count = 0;
  for (const d of DAYS.filter((x) => days.includes(x))) {
    const list = slots[d] ?? [];
    const p = { day: '', slots: list.map(() => '') };
    if (!list.length) {
      p.day = ta('slots.addOrRemove', { day: dayLong(d) });
      count++;
    }
    list.forEach((s, i) => {
      const e =
        !s.from && !s.to
          ? ta('slots.bothRequired')
          : !s.from
            ? ta('slots.startRequired')
            : !s.to
              ? ta('slots.endRequired')
              : s.from === s.to
                ? ta('slots.same')
                : s.to < s.from
                  ? ta('slots.endEarlier')
                  : '';
      p.slots[i] = e;
      if (e) count++;
    });
    const ok = list
      .map((s, i) => ({ ...s, i }))
      .filter((s) => !p.slots[s.i])
      .sort((a, b) => a.from.localeCompare(b.from) || a.to.localeCompare(b.to));
    for (let i = 1; i < ok.length; i++) {
      const a = ok[i - 1]!;
      const b = ok[i]!;
      const e =
        a.from === b.from && a.to === b.to
          ? ta('slots.duplicate', { range: `${clock(a.from)} – ${clock(a.to)}` })
          : b.from < a.to
            ? ta('slots.overlaps', { range: `${clock(a.from)} – ${clock(a.to)}` })
            : '';
      if (e) {
        p.slots[b.i] = e;
        count++;
      }
    }
    if (p.day || p.slots.some(Boolean)) byDay[d] = p;
  }
  return { byDay, count };
}
/** The envelope stored in Neon (original `o7`). */
function envelope(days: string[], slots: Record<string, Slot[]>) {
  const lists = DAYS.filter((d) => days.includes(d)).map((d) => sortSlots(slots[d] ?? []));
  const key = (l: Slot[]) => l.map((s) => `${s.from}-${s.to}`).join(',');
  const first = lists[0] ?? [ALL_DAY];
  if (lists.every((l) => key(l) === key(first))) {
    if (first.length === 1) return { from: first[0]!.from, to: first[0]!.to };
    const [a, b] = first;
    if (first.length === 2 && a!.from === '00:00' && b!.to === '23:59' && a!.to < b!.from)
      return { from: b!.from, to: a!.to };
  }
  const all = lists.flat();
  return {
    from: all.map((s) => s.from).sort()[0] ?? ALL_DAY.from,
    to:
      all
        .map((s) => s.to)
        .sort()
        .pop() ?? ALL_DAY.to,
  };
}

/* ------------------------------------------------------------------ form values */

const EFFECTIVE = ['One Week', 'One Month', 'Forever', 'Custom Date Range'];
const UNITS = [
  { label: 'Minutes', s: 60 },
  { label: 'Hours', s: 3600 },
  { label: 'Days', s: 86400 },
];
interface Values {
  fields: Record<string, string>;
  interval: string;
  unit: string;
  effective: string;
  customDate: string;
  rangeFrom: string;
  rangeTo: string;
  enabled: boolean;
  days: string[];
  slots: Record<string, Slot[]>;
  modes: string[];
  buzzer: boolean;
  ignore: string;
  severity: string;
  recipients: Recipient[];
  escalation: Escalation;
}
function defaults(t: AlertType): Values {
  const r = ruleOf(t);
  const fields: Record<string, string> = {};
  for (const f of r.fields)
    if (f.kind !== 'info') {
      if (f.unitChoice) fields[f.unitChoice.unitKey] = f.unitChoice.def;
      if (!f.api && fields[f.key] == null) fields[f.key] = f.def ?? '';
    }
  for (const f of t.fields) fields[f.key] = f.def ?? '';
  Object.assign(fields, REF_FIELD_DEFAULTS[t.code]);
  return {
    fields,
    interval: '10',
    unit: 'Minutes',
    effective: 'Forever',
    customDate: '',
    rangeFrom: '',
    rangeTo: '',
    enabled: true,
    days: [...DAYS],
    slots: everyDay([ALL_DAY]),
    modes: ['PUSH'],
    buzzer: false,
    ignore: r.ignoreDefault ?? '30',
    severity: severityOfType(t),
    recipients: [],
    escalation: NO_ESCALATION,
  };
}
/** The field that holds the measured threshold (stored in alert_configs.threshold). */
const mainField = (r: Rule) => r.fields.find((f) => f.kind === 'num' || f.kind === 'dur');
const fieldKey = (f: Field, v: Record<string, string>) =>
  f.unitChoice
    ? (f.unitChoice.keyFor[v[f.unitChoice.unitKey] || f.unitChoice.def] ?? f.key)
    : f.unitFrom
      ? (f.unitFrom.keyFor[v[f.unitFrom.field] ?? ''] ?? f.key)
      : f.key;
const fieldUnit = (f: Field, v: Record<string, string>) =>
  f.metricUnit
    ? (METRIC_UNIT[v.maintenanceMetric ?? ''] ?? '')
    : f.unitFrom
      ? (f.unitFrom.unitFor[v[f.unitFrom.field] ?? ''] ?? '')
      : (f.unit ?? '');

interface ConfigRow {
  id: string;
  vehicleId: string;
  plateNo: string;
  type: string;
  enabled: boolean;
  severity: string;
  threshold: number | null;
  thresholdUnit: string | null;
  ignoreSeconds: number | null;
  intervalValue: number | null;
  intervalUnit: string | null;
  validUntil: string | null;
  days: string[];
  from: string;
  to: string;
  modes: string[];
  escalateAfter: number | null;
  escalateTo: string | null;
}
function valuesOf(row: ConfigRow, t: AlertType | undefined): Values {
  const base = t ? defaults(t) : ({} as Values);
  const r = t ? ruleOf(t) : { fields: [] };
  const fields = { ...base.fields };
  const main = mainField(r);
  if (main && row.threshold != null) fields[fieldKey(main, fields)] = String(row.threshold);
  return {
    ...base,
    fields,
    // Fuel Filling / Theft / Drain saved before 14 Dec 2026 had no interval: start from the default.
    interval:
      row.intervalValue == null
        ? t && VEHICLE_DETECTED.has(t.code)
          ? base.interval
          : ''
        : String(row.intervalValue),
    unit: row.intervalUnit ?? 'Minutes',
    effective: row.validUntil ? 'Custom Date Range' : 'Forever',
    rangeFrom: '',
    rangeTo: row.validUntil ?? '',
    customDate: '',
    enabled: row.enabled,
    days: row.days,
    slots: everyDay(slotsFor(row.from, row.to)),
    modes: row.modes,
    ignore:
      row.ignoreSeconds == null
        ? (base.ignore ?? '30')
        : String(
            r && (r as Rule).ignoreMinutes
              ? Number((row.ignoreSeconds / 60).toFixed(2))
              : row.ignoreSeconds,
          ),
    severity: t ? severityOfType(t) : row.severity,
    recipients: [],
    escalation: storedEscalation(row),
  };
}
/** A rule saved before IT-0038 has only escalate_after_min / escalate_to: rebuilt as Level 1. */
function storedEscalation(row: ConfigRow): Escalation {
  if (row.escalateAfter == null && !row.escalateTo) return NO_ESCALATION;
  const to = (row.escalateTo ?? '').trim();
  const contact = to
    ? to.includes('@')
      ? { name: to, email: to }
      : /^\+?[0-9 ()-]{6,}$/.test(to)
        ? { name: to, mobile: to }
        : { name: to }
    : null;
  return {
    enabled: true,
    occurrenceHours: OCCURRENCE_HOURS,
    levels: [
      {
        enabled: true,
        conditions: [{ type: 'NOT_ACKNOWLEDGED', value: row.escalateAfter ?? 15 }],
        recipients: contact ? [{ contact }] : [],
        channels: ['PUSH', 'EMAIL'],
      },
    ],
  };
}
function addMonth(d: Date) {
  const day = d.getDate();
  d.setDate(1);
  d.setMonth(d.getMonth() + 1);
  d.setDate(Math.min(day, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()));
  return d;
}
function until(v: Values): string | null {
  if (v.effective === 'One Week')
    return new Date(Date.now() + 7 * 864e5).toISOString().slice(0, 10);
  if (v.effective === 'One Month') return addMonth(new Date()).toISOString().slice(0, 10);
  if (v.effective === 'Custom Date Range') return v.rangeTo || null;
  if (v.effective === 'Custom Date') return v.customDate || null;
  return null;
}
/** The smallest tank of the selected vehicles (fuel bug sheet row 17): the litre limit of a fuel level. */
export interface TankLimit {
  litres: number;
  plate: string;
  many: boolean;
}
function problems(t: AlertType, v: Values, tank?: TankLimit | null) {
  const e: Record<string, string> = {};
  const r = ruleOf(t);
  for (const f of r.fields) {
    if (f.kind === 'info' || f.kind === 'tog' || !fieldShown(f, v.fields)) continue;
    const k = fieldKey(f, v.fields);
    const s = (v.fields[k] ?? '').trim();
    if ((f.kind === 'num' || f.kind === 'dur') && f.required !== false && f.required) {
      if (s === '' || !Number.isFinite(Number(s)) || (!signedField(f) && Number(s) < 0))
        e[f.key] = ta('errors.numberZero');
    } else if (f.required && f.kind === 'multi' && !s) e[f.key] = ta('errors.selectOne');
    else if (f.required && !s) e[f.key] = ta('errors.required');
    // IT-0067: an optional number (Identification Timeout) may be empty, but not text.
    else if ((f.kind === 'num' || f.kind === 'dur') && s && !(signedField(f) ? Number.isFinite(Number(s)) : Number(s) >= 0))
      e[f.key] = ta('errors.numberZero');
    // IT-0088: the fuel design's limits (its messages "Minimum 0.1", "Maximum 300").
    if (!e[f.key] && s !== '' && Number.isFinite(Number(s))) {
      if (f.atLeast != null && Number(s) < f.atLeast)
        // fuel bug sheet row 18: a timeout in minutes says "Minimum 1 minute".
        e[f.key] =
          f.unit === 'min' && t.code === 'FUEL_SENSOR_DISCONNECTED'
            ? ta(f.atLeast === 1 ? 'errors.minimumMinutes_one' : 'errors.minimumMinutes_other', { n: f.atLeast })
            : ta('errors.minimum', { n: f.atLeast });
      else if (f.atMost != null && Number(s) > f.atMost) e[f.key] = ta('errors.maximum', { n: f.atMost });
    }
    // fuel bug sheet row 17 (25 Dec 2026): a fuel level that can never be reached is refused.
    if (!e[f.key] && f.levelLimit && s !== '' && Number.isFinite(Number(s))) {
      const unit = f.unitChoice ? v.fields[f.unitChoice.unitKey] || f.unitChoice.def : '%';
      if (unit === '%' && Number(s) > 100) e[f.key] = ta('errors.maxPercent');
      else if (unit === 'L' && tank && Number(s) > tank.litres)
        e[f.key] = ta(tank.many ? 'errors.maxTank_many' : 'errors.maxTank_one', {
          n: litres2(tank.litres),
          plate: tank.plate,
        });
    }
  }
  if (!r.noInterval) {
    const u = UNITS.find((x) => x.label === v.unit) ?? UNITS[0]!;
    if (!/^\d+$/.test(v.interval) || Number(v.interval) < 1)
      e.interval = ta('errors.wholeOne');
    else if (Number(v.interval) * u.s > 30 * 86400) e.interval = ta('errors.max30');
  }
  if (v.effective === 'Custom Date' && !v.customDate) e.effective = ta('errors.lastDay');
  if (v.effective === 'Custom Date Range') {
    if (!v.rangeFrom || !v.rangeTo) e.effective = ta('errors.pickRange');
    else if (v.rangeTo < v.rangeFrom)
      e.effective = ta('errors.endBeforeStart');
  }
  if (!v.days.length) e.days = ta('errors.selectDay');
  const n = slotProblems(v.days, v.slots).count;
  if (n) e.time = ta(n === 1 ? 'errors.slotProblems_one' : 'errors.slotProblems_other', { n });
  if (!r.noIgnore && !(r.ignoreMinutes ? /^\d+(\.\d+)?$/ : /^\d+$/).test(v.ignore))
    e.ignore = r.ignoreMinutes ? ta('errors.minutesZero') : ta('errors.secondsZero');
  return e;
}

/* ------------------------------------------------------------------ default alerts of a new vehicle */

/**
 * Temperature Monitoring (15 Dec 2026, the developer's request): created with a new vehicle that
 * has a temperature sensor: High / Low Temperature (from its cargo profile), Reefer Off and
 * Temperature Sensor Offline, with the form's starting values.
 */
export function defaultTempAlertRows(companyId: string, assetNo: number) {
  return alertConfigRows(companyId, assetNo, DEFAULT_TEMP_ALERTS.map((code) => ({ code })));
}

/**
 * The alert_configs and rule_settings rows of alerts created automatically for one new vehicle:
 * what Add Alert would submit with the form's starting values, with the given field values and
 * severity on top. Only the Partner Portal's default alerts use it: the customer app has no
 * default alert list of its own (the fixed fuel defaults were removed, 15 Dec 2026).
 */
export function alertConfigRows(
  companyId: string,
  assetNo: number,
  picks: readonly { code: string; fields?: Record<string, string>; severity?: string }[],
) {
  const now = new Date().toISOString();
  const configs: Record<string, unknown>[] = [];
  const settings: Record<string, unknown>[] = [];
  for (const pick of picks) {
    const code = pick.code;
    const t = TYPES.find((x) => x.code === code);
    if (!t) continue;
    const r = ruleOf(t);
    const base = defaults(t);
    const v: Values = {
      ...base,
      fields: { ...base.fields, ...(pick.fields ?? {}) },
      severity: pick.severity && SEV_LABEL[pick.severity] ? pick.severity : base.severity,
    };
    const main = mainField(r);
    const unit = UNITS.find((u) => u.label === v.unit) ?? UNITS[0]!;
    const env = envelope(v.days, v.slots);
    const value = main ? (v.fields[fieldKey(main, v.fields)] ?? '') : '';
    const id = `AC-${companyId}-${crypto.randomUUID().slice(0, 8)}`;
    configs.push({
      id,
      company_id: Number(companyId),
      asset_id: assetNo,
      alert_type: t.label,
      enabled: v.enabled,
      severity: SEV_LABEL[v.severity] ?? 'Medium',
      threshold: value !== '' ? Number(value) : null,
      threshold_unit: main
        ? fieldUnit(main, v.fields) ||
          (main.unitChoice ? v.fields[main.unitChoice.unitKey] || main.unitChoice.def : null)
        : null,
      ignore_seconds: r.noIgnore
        ? null
        : r.ignoreMinutes
          ? Math.round(Number(v.ignore) * 60)
          : Number(v.ignore),
      interval_value: r.noInterval ? null : Number(v.interval),
      interval_unit: r.noInterval ? null : unit.label === 'Days' ? 'Hours' : unit.label,
      effective_till: until(v),
      days: DAYS.filter((d) => v.days.includes(d)).map((d) => DAY_SHORT[d]),
      start_time: env.from,
      end_time: env.to,
      notify_push: v.modes.includes('PUSH'),
      notify_sms: v.modes.includes('SMS'),
      notify_email: v.modes.includes('EMAIL'),
      escalate_after_min: null,
      escalate_to: null,
      updated_at: now,
    });
    settings.push({
      source_table: ALERT_SOURCE,
      source_id: id,
      company_id: Number(companyId),
      settings: settingsFrom(v),
    });
  }
  return { configs, settings };
}

/* ------------------------------------------------------------------ global default alerts */

/** One alert type as the platform's Default Alert Configuration shows it. */
export interface DefaultAlertType {
  code: string;
  name: string;
  desc: string;
  category: string;
  severity: string;
  colors: readonly string[];
  fields: {
    key: string;
    label: string;
    kind: string;
    unit?: string;
    help?: string;
    options?: readonly string[];
    def: string;
  }[];
}

/** Every alert type of Manage › Alert Configuration with its starting values, in its groups' order. */
export function defaultAlertTypes(): DefaultAlertType[] {
  const cat = (code: string) => CATEGORIES.find((c) => c.codes.includes(code))?.title ?? OTHER;
  return TYPES.slice()
    .sort((a, b) => (ORDER.get(a.code) ?? 999) - (ORDER.get(b.code) ?? 999))
    .map((t) => {
      const r = ruleOf(t);
      const base = defaults(t);
      const l = look(t);
      return {
        code: t.code,
        name: l.name,
        desc: l.desc,
        category: cat(t.code),
        severity: base.severity,
        colors: l.colors,
        fields: r.fields
          .filter((f) => f.kind !== 'info' && !f.liveOptions && !f.unitFrom)
          .map((f) => ({
            key: f.key,
            label: f.label,
            kind: f.kind,
            unit: f.unit,
            help: f.help,
            options: f.options,
            def: base.fields[f.key] ?? '',
          })),
      };
    });
}

/* ------------------------------------------------------------------ module */

export function AlertConfigModule({
  companyId,
  readOnly,
  picker,
}: {
  companyId: string;
  readOnly: boolean;
  picker: ReactNode;
  layout?: GridLayout;
  onLayout?: (l: GridLayout) => void;
}) {
  const canEdit = !readOnly;
  usePartnerSeverities();
  // 28 Dec 2026: the company's Temperature rules, shown on Critical Temperature, Dew Risk and Sensor Offline
  useTempSetupSync(companyId);
  useTempSettingsVersion();
  // Fuel Monitoring (N005) only: a Vehicle Solution company sees no fuel alerts or Fuel Monitoring category
  const fuelOn = useFuelMonitoring(companyId);
  const configs = useAlertConfigs({ company_id: Number(companyId) });
  const settingsQ = useRuleSettings({ source_table: ALERT_SOURCE });
  const recipientsQ = useNotificationRecipients({ source_table: ALERT_SOURCE });
  const assets = useVehicleAssets(companyId);
  // IT-0088: each vehicle's fuel settings, for the fuel alerts' suggested thresholds.
  const detailsQ = useVehicleDetails();
  // 14 Dec 2026: which vehicles have a fuel sensor (fuel alerts need one, and a tank capacity)
  const ioQ = useVehicleIo();
  const fuelOf = useMemo(() => {
    const det = new Map((detailsQ.data ?? []).map((d) => [String(d.asset_id), d]));
    const io = new Map<string, NonNullable<typeof ioQ.data>>();
    for (const r of ioQ.data ?? []) {
      const k = String(r.asset_id);
      io.set(k, [...(io.get(k) ?? []), r]);
    }
    const n = (x: unknown) => (x === '' || x == null || !(Number(x) > 0) ? null : Number(x));
    return new Map(
      (assets.data ?? []).map((a): [string, VehicleFuel] => {
        const d = det.get(a.id);
        const fm = ((a.attributes as Record<string, unknown> | null)?.fuelMonitoring ??
          {}) as Record<string, unknown>;
        return [
          a.id,
          {
            capacity: n(d?.tank_capacity_l),
            maxLevel: n(d?.max_fuel_level_l),
            levelThreshold: n(fm.levelThreshold),
            sensor: d?.tracking_type !== 'Dashcam' && ioHasFuelSensor(io.get(a.id) ?? []),
          },
        ];
      }),
    );
  }, [assets.data, detailsQ.data, ioQ.data]);
  const groups = useFleetGroups(companyId);
  const operatorsQ = useOperators({ company_id: Number(companyId) });
  const operatorNames = useMemo(
    () =>
      [...new Set((operatorsQ.data ?? []).map((o) => o.name).filter(Boolean))].sort((a, b) =>
        a.localeCompare(b),
      ),
    [operatorsQ.data],
  );
  const save = useManageSave(companyId, 'alertconfig');
  const toast = useToast();
  const [editing, setEditing] = useState<ConfigRow | 'new' | null>(null);
  // IT-0041: the row's View action opens the same form read-only.
  const [viewing, setViewing] = useState(false);
  const [deleting, setDeleting] = useState<ConfigRow | null>(null);
  // Bug #39 (Jameel, 12 Dec 2026, his choice): a default alert (its type switched on in the Partner Portal's
  // Setup › Default alerts, gps.alert_rule_templates for this product) cannot be deleted, so a vehicle never loses
  // a critical default alert by mistake; it can still be edited and turned Off.
  const templatesQ = useAlertRuleTemplates({ product_id: 'N004' });
  const defaultCodes = useMemo(
    () =>
      new Set(
        (templatesQ.data ?? []).filter((t) => t.enabled_default !== false).map((t) => t.event_type),
      ),
    [templatesQ.data],
  );
  const isDefaultAlert = (r: ConfigRow) => defaultCodes.has(typeOf(r.type)?.code ?? r.type);
  // #47 — category filter
  const [catFilter, setCatFilter] = useState('');
  const plate = useMemo(
    () => new Map((assets.data ?? []).map((a) => [a.id, a.plate_serial || '—'])),
    [assets.data],
  );
  const rows: ConfigRow[] = useMemo(
    () =>
      (configs.data ?? [])
        // alert_configs.asset_id is the gps vehicle id (a number); the page uses text ids.
        .map((c) => ({ ...c, asset_id: String(c.asset_id) }))
        .filter((c) => plate.has(c.asset_id))
        .filter((c) => fuelOn || !FUEL_CODE_SET.has(typeOf(c.alert_type)?.code ?? ''))
        .map((c) => ({
          id: c.id,
          vehicleId: c.asset_id,
          plateNo: plate.get(c.asset_id)!,
          type: c.alert_type,
          enabled: c.enabled !== false,
          severity: (() => {
            const ty = typeOf(c.alert_type);
            return ty ? severityOfType(ty) : (c.severity ?? 'Medium').toUpperCase();
          })(),
          threshold: c.threshold == null ? null : Number(c.threshold),
          thresholdUnit: c.threshold_unit ?? null,
          ignoreSeconds: c.ignore_seconds == null ? null : Number(c.ignore_seconds),
          intervalValue: c.interval_value == null ? null : Number(c.interval_value),
          intervalUnit: c.interval_unit ?? null,
          validUntil: c.effective_till ? String(c.effective_till).slice(0, 10) : null,
          days: (c.days ?? []).map((d) => d.toUpperCase()),
          from: hm(c.start_time) || ALL_DAY.from,
          to: hm(c.end_time) || ALL_DAY.to,
          modes: [
            c.notify_push !== false && 'PUSH',
            c.notify_email && 'EMAIL',
            c.notify_sms && 'SMS',
          ].filter(Boolean) as string[],
          escalateAfter: c.escalate_after_min == null ? null : Number(c.escalate_after_min),
          escalateTo: c.escalate_to ?? null,
        })),
    [configs.data, plate, fuelOn],
  );
  // #47 — apply category filter
  const catOptions = useMemo(
    () => [
      { value: '', label: ta('list.allCategories') },
      ...CATEGORIES.filter((c) => fuelOn || c.title !== FUEL_CATEGORY).map((c) => ({ value: c.title, label: show(c.title) })),
      { value: OTHER, label: ta('list.otherAlerts') },
    ],
    [fuelOn],
  );
  const visibleRows = useMemo(
    () =>
      catFilter
        ? rows.filter((r) => {
            const t = typeOf(r.type);
            if (!t) return catFilter === OTHER;
            const cat = CATEGORIES.find((c) => c.codes.includes(t.code));
            return cat ? cat.title === catFilter : catFilter === OTHER;
          })
        : rows,
    [rows, catFilter],
  );
  const columns: GridColumn<ConfigRow>[] = [
    { key: 'plate', label: ta('list.colPlate'), width: 160, strong: true, value: (r) => r.plateNo },
    {
      key: 'type',
      label: ta('list.colAlert'),
      width: 190,
      value: (r) => alertText(r.type),
      render: (r) => {
        const t = typeOf(r.type);
        return (
          <span className="vm-type">
            <span
              className="vm-type__icon"
              style={
                {
                  '--grad': t
                    ? `linear-gradient(135deg, ${t.colors[0]} 0%, ${t.colors[1]} 100%)`
                    : 'var(--brand)',
                  // the outline in the alert's light tone (Heeba, 9 Dec 2026)
                  '--ring': t ? t.colors[1] : '#03AD86',
                } as CSSProperties
              }
            >
              <Icon name={t?.icon ?? 'Bell'} size={13} />
            </span>
            {alertText(r.type)}
          </span>
        );
      },
    },
    {
      key: 'severity',
      label: ta('list.colSeverity'),
      width: 100,
      value: (r) => sevText(r.severity),
      render: (r) => (
        <span className={`vm-sev vm-sev--${SEV_COLOR[r.severity] ?? 'low'}`}>
          {sevText(r.severity)}
        </span>
      ),
    },
    {
      key: 'interval',
      label: ta('list.colInterval'),
      width: 130,
      value: (r) =>
        r.intervalValue == null ? '——' : `${r.intervalValue} ${unitLower(r.intervalUnit ?? 'Minutes')}`,
      sortValue: (r) =>
        (r.intervalValue ?? 0) * (UNITS.find((u) => u.label === r.intervalUnit)?.s ?? 60),
    },
    {
      key: 'effective',
      label: ta('list.colEffective'),
      width: 140,
      value: (r) =>
        r.validUntil ? fmtLocalDate(new Date(r.validUntil)) : ta('list.forever'),
      sortValue: (r) => r.validUntil ?? '9999',
    },
    { key: 'days', label: ta('list.colDays'), width: 130, value: (r) => daysText(r.days) },
    { key: 'start', label: ta('list.colStart'), width: 110, value: (r) => r.from },
    { key: 'end', label: ta('list.colEnd'), width: 110, value: (r) => r.to },
    {
      key: 'mode',
      label: ta('list.colMode'),
      width: 170,
      value: (r) =>
        ['PUSH', 'EMAIL', 'SMS']
          .filter((k) => r.modes.includes(k))
          .map((k) => chText(k))
          .join(sep()) || '——',
    },
  ];
  const remove = (r: ConfigRow) =>
    isDefaultAlert(r) ? toast.show(ta('list.defaultNoDelete')) :
    save.mutate(
      {
        deletes: [
          { table: 'alert_configs', keys: [{ id: r.id }] },
          ...(settingsQ.data ?? [])
            .filter((x) => x.source_id === r.id)
            .map(() => ({
              table: 'rule_settings' as const,
              keys: [{ source_table: ALERT_SOURCE, source_id: r.id }],
            })),
          ...(recipientsOf(recipientsQ.data, ALERT_SOURCE, r.id).length
            ? [
                {
                  table: 'notification_recipients' as const,
                  keys: recipientsOf(recipientsQ.data, ALERT_SOURCE, r.id).map((x) => ({
                    id: x.id,
                  })),
                },
              ]
            : []),
        ],
      },
      {
        onSuccess: () => {
          toast.show(ta('list.deleted'));
          setDeleting(null);
        },
      },
    );
  return (
    <DataGrid
      picker={picker}
      rows={visibleRows}
      rowKey={(r) => r.id}
      rowLabel={(r) => `${r.plateNo} · ${alertText(r.type)}`}
      columns={columns}
      plural={ta('list.plural')}
      searchPlaceholder={ta('list.search')}
      addLabel={ta('list.add')}
      actions={
        <div className="vm-acx-filter">
          <Select
            small
            value={catFilter}
            onChange={setCatFilter}
            options={catOptions}
            aria-label={ta('list.filterByCategory')}
          />
        </div>
      }
      onAdd={
        canEdit
          ? () => {
              setViewing(false);
              setEditing('new');
            }
          : undefined
      }
      onView={(r) => {
        setViewing(true);
        setEditing(r);
      }}
      onEdit={
        canEdit
          ? (r) => {
              setViewing(false);
              setEditing(r);
            }
          : undefined
      }
      onDelete={canEdit ? (r) => setDeleting(r) : undefined}
      deleteBlocked={(r) => (isDefaultAlert(r) ? ta('list.defaultNoDelete') : null)}
      loading={configs.isPending || assets.isPending}
      error={configs.error ?? assets.error}
      onRetry={() => void configs.refetch()}
    >
      {editing && (
        <ViewOnly title={viewing ? ta('list.viewTitle') : null}>
        <OperatorNames.Provider value={operatorNames}>
        {editing !== 'new' && (settingsQ.isPending || recipientsQ.isPending) ? (
          <div style={{ padding: '32px', textAlign: 'center', color: 'var(--eit-text-2)' }}>
            {ta('list.loadingSettings')}
          </div>
        ) : (
        <AlertForm
          key={`${editing === 'new' ? 'new' : editing.id}:${viewing}`}
          companyId={companyId}
          settings={settingsQ.data}
          recipientRows={recipientsQ.data}
          rule={editing === 'new' ? null : editing}
          existing={rows}
          vehicles={(assets.data ?? []).map((a) => ({
            id: a.id,
            plate: a.plate_serial || '—',
            group: a.asset_group ?? null,
          }))}
          fuelOf={fuelOf}
          groups={(groups.data ?? []).map((g) => ({
            id: g.id,
            name: g.name,
            parentId: g.parent_id ?? null,
          }))}
          onClose={() => setEditing(null)}
          onEditExisting={(r) => {
            setViewing(false);
            setEditing(r);
          }}
          onSaved={(n) => {
            setEditing(null);
            toast.show(n === 1 ? ta('list.configuredOne') : ta('list.configuredMany', { n }));
          }}
        />
        )}
        </OperatorNames.Provider>
        </ViewOnly>
      )}
      {deleting && (
        <Confirm
          title={ta('list.deleteTitle')}
          busy={save.isPending}
          error={save.error ? save.error.message : null}
          message={ta('list.deleteMsg', { alert: alertText(deleting.type), plate: deleting.plateNo })}
          onCancel={() => {
            setDeleting(null);
            save.reset();
          }}
          onConfirm={() => remove(deleting)}
        />
      )}
      {toast.node}
    </DataGrid>
  );
}

/* ------------------------------------------------------------------ form */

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
      {showState && <span>{on ? ta('form.on') : ta('form.off')}</span>}
    </button>
  );
}
function Row({
  label,
  help,
  error,
  required,
  children,
}: {
  label: string;
  help?: string;
  error?: string;
  required?: boolean;
  children: ReactNode;
}) {
  return (
    <div className="vm-acx__row">
      <div className="vm-acx__lbl">
        <b>
          {label}
          {required && (
            <span className="vm-acx__req" aria-hidden="true">
              {' '}
              *
            </span>
          )}
        </b>
        {help && <small>{help}</small>}
        {error && <em>{error}</em>}
      </div>
      <div className="vm-acx__ctl">{children}</div>
    </div>
  );
}

function FieldInput({
  f,
  values,
  error,
  onChange,
}: {
  f: Field;
  values: Record<string, string>;
  error?: string;
  onChange: (p: Record<string, string>) => void;
}) {
  const operators = useContext(OperatorNames);
  const k = fieldKey(f, values);
  const v = values[k] ?? '';
  const unit = fieldUnit(f, values);
  let ctl: ReactNode;
  if (f.kind === 'info') ctl = <span className="vm-acx__ro">{f.text ? f.text() : catText(f.def)}</span>;
  else if (f.kind === 'num' || f.kind === 'dur')
    ctl = (
      <>
        <input
          type="number"
          min={signedField(f) ? undefined : 0}
          step="any"
          value={v}
          placeholder={f.placeholder ? catText(f.placeholder) : ta('form.value')}
          aria-label={catText(f.label)}
          aria-invalid={!!error}
          onChange={(e) => onChange({ [k]: e.target.value })}
        />
        {f.unitChoice ? (
          <Select
            small
            value={values[f.unitChoice.unitKey] || f.unitChoice.def}
            aria-label={ta('form.unitOf', { label: catText(f.label) })}
            options={f.unitChoice.options.map((u) => ({ value: u, label: catText(u) }))}
            onChange={(u) => onChange({ [f.unitChoice!.unitKey]: u })}
          />
        ) : (
          unit && <span className="vm-acx__unit">{catText(unit)}</span>
        )}
      </>
    );
  else if (f.kind === 'time' || f.kind === 'date')
    ctl = (
      <input
        type={f.kind}
        value={v}
        aria-label={catText(f.label)}
        aria-invalid={!!error}
        onChange={(e) => onChange({ [k]: e.target.value })}
      />
    );
  else if (f.kind === 'sel')
    ctl = (
      <Select
        value={v}
        aria-label={catText(f.label)}
        options={(f.options ?? []).map((o) => ({ value: o, label: catText(o) }))}
        onChange={(o) => onChange({ [k]: o })}
      />
    );
  else if (f.kind === 'multi') {
    const on = v.split(',').filter(Boolean);
    // Live choices (IT-0067): the company's operators, plus any saved name no longer in the list.
    const opts = f.liveOptions
      ? [...operators, ...on.filter((o) => !operators.includes(o))]
      : (f.options ?? []);
    ctl = !opts.length ? (
      <span className="vm-acx__ro">{ta('form.noOperators')}</span>
    ) : (
      <div className="vm-acx__multi" role="group" aria-label={catText(f.label)}>
        {opts.map((o) => {
          const sel = on.includes(o);
          return (
            <button
              key={o}
              type="button"
              aria-pressed={sel}
              className={`vm-acx__opt ${sel ? 'is-on' : ''}`}
              onClick={() =>
                onChange({
                  [k]: opts.filter((x) => (x === o ? !sel : on.includes(x))).join(','),
                })
              }
            >
              {f.liveOptions ? o : catText(o)}
            </button>
          );
        })}
      </div>
    );
  } else {
    const on = v === 'true';
    ctl = (
      <>
        <Switch
          on={on}
          label={catText(f.label)}
          showState={false}
          onChange={(b) => onChange({ [k]: String(b) })}
        />
        <span className="vm-acx__unit">{on ? ta('form.enabled') : ta('form.disabled')}</span>
      </>
    );
  }
  return (
    <Row label={show(f.label)} help={f.help ? catText(f.help) : undefined} error={error} required={!!f.required && f.kind !== 'info'}>
      {ctl}
    </Row>
  );
}

function Period({
  name,
  days,
  slots,
  tried,
  onChange,
}: {
  name: string;
  days: string[];
  slots: Record<string, Slot[]>;
  tried: boolean;
  onChange: (p: Partial<Values>) => void;
}) {
  const [open, setOpen] = useState<Set<string>>(() => new Set());
  const check = slotProblems(days, slots);
  const quiet = (m: string) =>
    !tried &&
    [ta('slots.bothRequired'), ta('slots.startRequired'), ta('slots.endRequired')].includes(m);
  const on = DAYS.filter((d) => days.includes(d));
  const off = DAYS.filter((d) => !days.includes(d));
  const setSlots = (d: string, l: Slot[]) => onChange({ slots: { ...slots, [d]: l } });
  const setOpenDay = (d: string, o: boolean) =>
    setOpen((s) => {
      const n = new Set(s);
      if (o) n.add(d);
      else n.delete(d);
      return n;
    });
  return (
    <div className="vm-acx__period">
      <div className="vm-acx__daybox" role="group" aria-label={ta('form.daysOf', { name })}>
        {on.length ? (
          on.map((d) => (
            <button
              key={d}
              type="button"
              className="vm-acx__day"
              aria-label={ta('form.removeDay', { day: dayLong(d) })}
              onClick={() => onChange({ days: days.filter((x) => x !== d) })}
            >
              × {dayLong(d)}
            </button>
          ))
        ) : (
          <span className="vm-acx__hint">{ta('form.noDays')}</span>
        )}
      </div>
      {off.length > 0 && (
        <div className="vm-acx__dayadd">
          {off.map((d) => (
            <button
              key={d}
              type="button"
              aria-label={ta('form.addDay', { day: dayLong(d) })}
              onClick={() => {
                onChange({
                  days: DAYS.filter((x) => x === d || days.includes(x)),
                  ...(slots[d]?.length ? {} : { slots: { ...slots, [d]: [{ ...ALL_DAY }] } }),
                });
                setOpenDay(d, true);
              }}
            >
              + {dayShort(d)}
            </button>
          ))}
        </div>
      )}
      {on.length > 0 && (
        <div className="vm-acx__dws">
          {on.map((d) => {
            const list = slots[d] ?? [];
            const p = check.byDay[d];
            const bad = !!(p && (p.day || p.slots.some((m) => m && !quiet(m))));
            const isOpen = open.has(d) || (tried && !!p);
            const count = ta(list.length === 1 ? 'form.slotCount_one' : 'form.slotCount_other', {
              n: list.length,
            });
            return (
              <div
                key={d}
                className={`vm-acx__dw ${isOpen ? 'is-open' : ''} ${bad ? 'is-bad' : ''}`}
              >
                <button
                  type="button"
                  className="vm-acx__dwh"
                  aria-expanded={isOpen}
                  aria-label={`${dayLong(d)}${activeLanguage() === 'ar' ? '، ' : ', '}${count}${bad ? ta('form.needsAttentionSuffix') : ''}`}
                  onClick={() => {
                    if (isOpen) setSlots(d, sortSlots(list));
                    setOpenDay(d, !isOpen);
                  }}
                >
                  <span className="vm-acx__dwn">{dayLong(d)}</span>
                  <span className="vm-acx__dwc">{count}</span>
                  <span className="vm-acx__dws-sum" title={slotsText(list)}>
                    {slotsText(list)}
                  </span>
                  {bad && (
                    <span className="vm-acx__dwx" aria-hidden="true">
                      !
                    </span>
                  )}
                  <Icon name="ChevronRight" size={12} className="vm-acx__dwv" />
                </button>
                {isOpen && (
                  <div className="vm-acx__dwb">
                    {list.map((s, i) => {
                      const m = p?.slots[i] ?? '';
                      const show = !!m && !quiet(m);
                      const up = (x: Partial<Slot>) =>
                        setSlots(
                          d,
                          list.map((y, j) => (j === i ? { ...y, ...x } : y)),
                        );
                      return (
                        <div key={i} className={`vm-acx__dslot ${show ? 'is-bad' : ''}`}>
                          <input
                            type="time"
                            value={s.from}
                            aria-label={ta('form.slotStart', { day: dayLong(d), n: i + 1 })}
                            aria-invalid={show}
                            onChange={(e) => up({ from: e.target.value })}
                          />
                          <span>{ta('form.to')}</span>
                          <input
                            type="time"
                            value={s.to}
                            aria-label={ta('form.slotEnd', { day: dayLong(d), n: i + 1 })}
                            aria-invalid={show}
                            onChange={(e) => up({ to: e.target.value })}
                          />
                          <button
                            type="button"
                            className="vm-acx__slx"
                            aria-label={ta('form.deleteSlot', { day: dayLong(d), n: i + 1 })}
                            title={ta('form.deleteSlotTitle')}
                            onClick={() =>
                              setSlots(
                                d,
                                list.filter((_, j) => j !== i),
                              )
                            }
                          >
                            <Icon name="Trash" size={14} />
                          </button>
                          {show && <em>{m}</em>}
                        </div>
                      );
                    })}
                    {p?.day && (
                      <em className="vm-acx__err">
                        {p.day}{' '}
                        <button
                          type="button"
                          className="td-link"
                          onClick={() => onChange({ days: days.filter((x) => x !== d) })}
                        >
                          {ta('form.removeDay', { day: dayLong(d) })}
                        </button>
                      </em>
                    )}
                    {list.length < MAX_SLOTS && (
                      <button
                        type="button"
                        className="vm-acx__sladd"
                        onClick={() => setSlots(d, [...list, { from: '', to: '' }])}
                      >
                        {ta('form.addSlot')}
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function EffectiveTill({
  v,
  error,
  onChange,
}: {
  v: Values;
  error?: string;
  onChange: (p: Partial<Values>) => void;
}) {
  const options = EFFECTIVE.includes(v.effective) ? EFFECTIVE : [...EFFECTIVE, v.effective];
  const hint =
    v.effective === 'One Week' || v.effective === 'One Month'
      ? ta('form.activeUntil', {
          date: fmtIsoDate(until(v)),
          time: new Date(`${until(v)}T23:59:00`).toLocaleTimeString(
            activeLanguage() === 'ar' ? intlLocale() : 'en-GB',
            { hour: 'numeric', minute: '2-digit', hour12: true },
          ),
        })
      : '';
  const fmt = (d: string) => fmtIsoDate(d);
  return (
    <div className="vm-acx__till">
      <Select
        value={v.effective}
        onChange={(o) => onChange({ effective: o })}
        aria-label={ta('form.effectiveTill')}
        options={options.map((o) => ({ value: o, label: effectiveText(o) }))}
      />
      {hint && <span className="vm-acx__hint">{hint}</span>}
      {v.effective === 'Custom Date Range' && (
        <div className="vm-acx__tillr">
          <label>
            <span>{ta('form.startDate')}</span>
            <input
              type="date"
              value={v.rangeFrom}
              aria-label={ta('form.effectiveStart')}
              aria-invalid={!!error}
              onChange={(e) => onChange({ rangeFrom: e.target.value })}
            />
          </label>
          <label>
            <span>{ta('form.endDate')}</span>
            <input
              type="date"
              value={v.rangeTo}
              min={v.rangeFrom || undefined}
              aria-label={ta('form.effectiveEnd')}
              aria-invalid={!!error}
              onChange={(e) => onChange({ rangeTo: e.target.value })}
            />
          </label>
        </div>
      )}
      {v.effective === 'Custom Date Range' && v.rangeFrom && v.rangeTo && !error && (
        <span className="vm-acx__hint">
          {ta('form.active')}{' '}
          <b>
            {fmt(v.rangeFrom)} – {fmt(v.rangeTo)}
          </b>
        </span>
      )}
      {v.effective === 'Custom Date' && (
        <input
          type="date"
          value={v.customDate}
          min={new Date().toISOString().slice(0, 10)}
          aria-label={ta('form.lastDay')}
          aria-invalid={!!error}
          onChange={(e) => onChange({ customDate: e.target.value })}
        />
      )}
    </div>
  );
}

function Settings({
  t,
  v,
  errors,
  tried,
  people,
  recipientErrors,
  onAddContact,
  onChange,
  onEscalation,
  fuelHint,
  onUseSuggested,
}: {
  t: AlertType;
  v: Values;
  errors: Record<string, string>;
  tried: boolean;
  people: People;
  recipientErrors: string[];
  onAddContact: (c: Contact) => void;
  onChange: (p: Partial<Values>) => void;
  onEscalation: () => void;
  fuelHint?: FuelHint | null;
  onUseSuggested?: () => void;
}) {
  const levelsOn = v.escalation.levels.filter((l) => l.enabled).length;
  const r = ruleOf(t);
  const lk = look(t);
  const l = { ...lk, name: catText(lk.name), desc: catText(lk.desc) };
  const units = UNITS.slice(0, 2).map((u) => u.label);
  const unitOpts = units.includes(v.unit) ? units : [...units, v.unit];
  return (
    <div className="vm-acx__alert">
      <header className="vm-acx__hd">
        <span className="vm-acx__tile" style={grad(l.colors)} aria-hidden="true">
          <Icon name={t.icon} size={14} />
        </span>
        <b>{l.name}</b>
        <Switch
          on={v.enabled}
          label={ta('form.alertOnOff', { name: l.name })}
          onChange={(b) => onChange({ enabled: b })}
        />
        <span className={`vm-acx__sev tone-${SEV_TONE[v.severity]}`} title={ta('form.severityFixed')}>
          <span>{ta('form.severity')}</span>
          <Select
            small
            value={v.severity}
            onChange={(s) => onChange({ severity: s })}
            aria-label={ta('form.severityAria')}
            disabled
            options={SEVERITIES.map((s) => ({ value: s, label: sevText(s) }))}
          />
        </span>
      </header>
      {l.desc && (
        <p className="vm-acx__desc" title={l.desc}>
          {l.desc}
        </p>
      )}
      {tempAlertOf(t.code)?.rule && (
        <div className="vm-acx__fuelnote">
          <Icon name="Info" size={14} />
          <span>
            {ta('form.tempRule.' + tempAlertOf(t.code)!.rule, {
              m: TEMP_SETUP_RULES.caution,
              g: TEMP_SETUP_RULES.dewGap,
              d: TEMP_SETUP_RULES.dewMin,
              o: TEMP_SETUP_RULES.offlineAfter,
            })}
          </span>
        </div>
      )}
      {VEHICLE_DETECTED.has(t.code) && (
        <div className="vm-acx__fuelnote">
          <Icon name="Fuel" size={14} />
          <span>{ta('form.fuelOnVehicle')}</span>
        </div>
      )}
      {fuelHint && (
        <div className="vm-acx__fuelnote">
          <Icon name="Fuel" size={14} />
          <span>
            {fuelHint.plate ? (
              <>
                {ta('form.fuelSuggestedA')}
                <b>{fuelHint.plate}</b>
                {fuelHint.many ? ta('form.fuelFirst') : ''}
                {ta('form.fuelSuggestedB')}
              </>
            ) : (
              ta('form.fuelPick')
            )}
          </span>
          {fuelHint.plate && (
            <button type="button" className="vm-acx__fuellink" onClick={onUseSuggested}>
              {ta('form.useSuggested')}
            </button>
          )}
        </div>
      )}
      {r.fields.filter((f) => fieldShown(f, v.fields)).map((f) => (
        <FieldInput
          key={f.key}
          f={f}
          values={v.fields}
          error={errors[f.key]}
          onChange={(p) => onChange({ fields: { ...v.fields, ...p } })}
        />
      ))}
      {!r.noIgnore && (
        <Row
          label={r.ignoreMinutes ? ta('form.minutesToIgnore') : ta('form.secondsToIgnore')}
          help={
            // IT-0065: Overspeed's own description (the developer's request); other alerts unchanged.
            t.code === 'OVERSPEED'
              ? ta('form.overspeedIgnoreHelp')
              : ta('form.ignoreHelp')
          }
          error={errors.ignore}
        >
          <input
            type="number"
            min={0}
            step={r.ignoreMinutes ? 'any' : 1}
            value={v.ignore}
            aria-label={r.ignoreMinutes ? ta('form.minutesToIgnore') : ta('form.secondsToIgnore')}
            aria-invalid={!!errors.ignore}
            onChange={(e) => onChange({ ignore: e.target.value })}
          />
          <span className="vm-acx__unit">{r.ignoreMinutes ? ta('form.minutes') : ta('form.seconds')}</span>
        </Row>
      )}
      {!r.noInterval && (
        <Row
          label={ta('form.interval')}
          help={ta('form.intervalHelp')}
          error={errors.interval}
        >
          <input
            type="number"
            min={1}
            step={1}
            value={v.interval}
            placeholder={ta('form.notSet')}
            aria-label={ta('form.interval')}
            aria-invalid={!!errors.interval}
            onChange={(e) => onChange({ interval: e.target.value })}
          />
          <Select
            value={v.unit}
            onChange={(u) => onChange({ unit: u })}
            aria-label={ta('form.intervalUnit')}
            options={unitOpts.map((u) => ({ value: u, label: unitText(u) }))}
          />
        </Row>
      )}
      <Row
        label={ta('form.effectiveTill')}
        help={ta('form.effectiveHelp')}
        error={errors.effective}
      >
        <EffectiveTill v={v} error={errors.effective} onChange={onChange} />
      </Row>
      <Row
        label={ta('form.period')}
        help={ta('form.periodHelp')}
        error={errors.days ?? errors.time}
      >
        <Period name={l.name} days={v.days} slots={v.slots} tried={tried} onChange={onChange} />
      </Row>
      <Row label={ta('form.mode')} help={ta('form.modeHelp')}>
        <div className="vm-acx__modes">
          {['PUSH', 'EMAIL', 'SMS'].map((id) => [id, chText(id)]).map(([id, label]) => (
            <Check
              key={id}
              checked={v.modes.includes(id!)}
              onChange={(b) =>
                onChange({ modes: b ? [...v.modes, id!] : v.modes.filter((m) => m !== id) })
              }
            >
              {label}
            </Check>
          ))}
          {r.buzzer && (
            <Check checked={v.buzzer} onChange={(b) => onChange({ buzzer: b })}>
              {ta('form.buzzer')}
            </Check>
          )}
        </div>
      </Row>
      {needsPeople(v) && (
        <InitialRecipients
          people={people}
          recipients={v.recipients}
          modes={v.modes}
          errors={recipientErrors}
          onChange={(r) => onChange({ recipients: r })}
          onAddContact={onAddContact}
        />
      )}
      <Row
        label={ta('form.escalation')}
        help={ta('form.escalationHelp')}
        error={errors.escalation}
      >
        <span className={`vm-acx__state ${v.escalation.enabled ? 'is-on' : ''}`}>
          {v.escalation.enabled
            ? ta(levelsOn === 1 ? 'form.levelsOn_one' : 'form.levelsOn_other', { n: levelsOn })
            : ta('form.off')}
        </span>
        <button type="button" className="td-link" onClick={onEscalation}>
          {v.escalation.enabled ? ta('form.openEscalation') : ta('form.configureEscalation')}
        </button>
      </Row>
    </div>
  );
}

/** Email or SMS among the modes: the first alert needs its recipients (original `rm`). */
const needsPeople = (v: Values) => v.modes.includes('EMAIL') || v.modes.includes('SMS');

type CheckList = Parameters<typeof Checks>[0]['checks'];
function Review({
  title,
  rows,
  checks,
}: {
  title: string;
  rows: [string, ReactNode][];
  checks: { state: string; text: string }[];
}) {
  const cant = checks.some((c) => c.state === 'bad');
  return (
    <div className="vm-acx__review">
      <section className="vm-acx__level">
        <h4>
          <Icon name="Check" size={15} />
          {ta('review.title', { name: title })}
        </h4>
        <dl className="vm-acx__dl">
          {rows.map(([k, v]) => (
            <div key={k}>
              <dt>{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
      </section>
      <section className="vm-acx__level">
        <h4>{ta('review.validation')}</h4>
        <Checks checks={checks as CheckList} />
        {cant && <small className="vm-acx__hint">{ta('review.fixMarked')}</small>}
      </section>
    </div>
  );
}

type PillItem = { kind: 'type'; type: AlertType };
const VIEWS: [string, string][] = [
  ['cfg', 'Settings'],
  ['esc', 'Escalation'],
  ['rev', 'Review'],
];

function AlertForm({
  companyId,
  settings,
  recipientRows,
  rule,
  existing,
  vehicles,
  fuelOf,
  groups,
  onClose,
  onEditExisting,
  onSaved,
}: {
  companyId: string;
  settings: RuleSettingsRow[] | undefined;
  recipientRows: NotificationRecipientsRow[] | undefined;
  rule: ConfigRow | null;
  existing: ConfigRow[];
  vehicles: { id: string; plate: string; group: string | null }[];
  /** IT-0088: each vehicle's fuel settings (suggested fuel thresholds). */
  fuelOf: Map<string, VehicleFuel>;
  groups: { id: string; name: string; parentId: string | null }[];
  onClose: () => void;
  /** Opens an already-saved configuration in Edit Alert (duplicate check). */
  onEditExisting: (r: ConfigRow) => void;
  onSaved: (n: number) => void;
}) {
  const save = useManageSave(companyId, 'alertconfig');
  // the Fuel Monitoring category only for companies with Fuel Monitoring (N005)
  const fuelOn = useFuelMonitoring(companyId);
  // The directory: the company's users (core.app_user + gps.user_profiles), as the original's recipients list.
  const usersQ = useFleetUsers(companyId);
  const profilesQ = useUserProfiles();
  const users: Person[] = useMemo(() => {
    const prof = new Map((profilesQ.data ?? []).map((p) => [String(p.user_id), p]));
    return (usersQ.data ?? []).map((u) => ({
      id: u.id,
      name: u.name ?? u.email ?? u.id,
      email: u.email ?? null,
      mobile: prof.get(u.id)?.mobile ?? null,
      active: !prof.get(u.id)?.suspended,
    }));
  }, [usersQ.data, profilesQ.data]);
  const ruleType = rule ? typeOf(rule.type) : undefined;
  const first = TYPES.find((t) => t.code === CATEGORIES[0]!.codes[0]) ?? TYPES[0]!;
  const startCode = ruleType?.code ?? first.code;
  const [picked, setPicked] = useState<string[]>([startCode]);
  const [chosen, setChosen] = useState<Set<string>>(() => new Set(rule ? [rule.vehicleId] : []));
  const [values, setValues] = useState<Record<string, Values>>(() =>
    rule && ruleType
      ? {
          // Everything comes back from Neon: the row, its rule_settings and its recipients.
          [ruleType.code]: rebuild(
            valuesOf(rule, ruleType),
            settings?.find((s) => s.source_id === rule.id)?.settings as AlertSettings | undefined,
            recipientsOf(recipientRows, ALERT_SOURCE, rule.id),
            users,
          ),
        }
      : {},
  );
  // External contacts typed in this form, offered again in every picker (original `SQ`).
  const [contacts, setContacts] = useState<Contact[]>(() => {
    const m = new Map<string, Contact>();
    for (const x of Object.values(values))
      for (const r of [...x.recipients, ...x.escalation.levels.flatMap((l) => l.recipients)])
        if (r.contact) m.set(keyOf(r), r.contact);
    return [...m.values()];
  });
  const people: People = { users, contacts, loading: usersQ.isPending };
  const addContact = (c: Contact) =>
    setContacts((l) =>
      l.some((x) => keyOf({ contact: x }) === keyOf({ contact: c })) ? l : [...l, c],
    );
  const [initial] = useState(values);
  const [q, setQ] = useState('');
  const [touched, setTouched] = useState<Set<string>>(() => new Set());
  const [saved, setSavedMap] = useState<Record<string, string>>({});
  const [errorsOf, setErrorsOf] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<string | null>(null);
  // Rows this form wrote itself (they may be submitted again; not duplicates).
  const [mine, setMine] = useState<Set<string>>(() => new Set());
  const [resetting, setResetting] = useState(false);
  const [tried, setTried] = useState(false);
  const [focus, setFocus] = useState(startCode);
  const [view, setView] = useState('cfg');
  const fullTree = useMemo(() => vehicleTree(vehicles, groups), [vehicles, groups]);
  const tree = useMemo(
    () =>
      rule
        ? vehicleTree(
            vehicles.filter((v) => v.id === rule.vehicleId),
            groups,
          )
        : fullTree,
    [rule, vehicles, groups, fullTree],
  );
  const plates = useMemo(() => new Map(vehicles.map((v) => [v.id, v.plate])), [vehicles]);
  // fuel bug sheet row 17: the smallest tank of the ticked vehicles caps a fuel level in litres.
  const tank = useMemo<TankLimit | null>(() => {
    let best: TankLimit | null = null;
    for (const id of chosen) {
      const cap = fuelOf.get(id)?.capacity;
      if (cap && (!best || cap < best.litres))
        best = { litres: cap, plate: plates.get(id) ?? id, many: chosen.size > 1 };
    }
    return best;
  }, [chosen, fuelOf, plates]);
  const text = q.trim().toLowerCase();
  const shown = TYPES.filter(
    (t) =>
      !text ||
      look(t).name.toLowerCase().includes(text) ||
      t.label.toLowerCase().includes(text) ||
      catText(look(t).name).toLowerCase().includes(text),
  );
  const shownOn = shown.filter((t) => picked.includes(t.code)).length;
  const allShown = shown.length > 0 && shownOn === shown.length;
  const valueOf = (t: AlertType) => values[t.code] ?? defaults(t);
  const baseOf = (t: AlertType) =>
    saved[t.code] ? (JSON.parse(saved[t.code]!) as Values) : (initial[t.code] ?? defaults(t));
  const dirty = (t: AlertType) => JSON.stringify(valueOf(t)) !== JSON.stringify(baseOf(t));
  const isSaved = (t: AlertType) => saved[t.code] === JSON.stringify(valueOf(t));
  const update = (t: AlertType, p: Partial<Values>) =>
    setValues((all) => ({ ...all, [t.code]: { ...(all[t.code] ?? defaults(t)), ...p } }));
  /** The alert's threshold, unit and directory for the escalation checks (original `F`). */
  const ctxOf = (t: AlertType, x: Values): AlertCtx => {
    const th = thresholdOf(t.code);
    const f = th ? ruleOf(t).fields.find((y) => y.key === th.key) : undefined;
    const raw = f ? (x.fields[fieldKey(f, x.fields)] ?? '').trim() : '';
    const unit = f
      ? f.unitChoice
        ? x.fields[f.unitChoice.unitKey] || f.unitChoice.def
        : fieldUnit(f, x.fields)
      : '';
    return {
      code: t.code,
      base: f && raw !== '' && Number.isFinite(Number(raw)) ? Number(raw) : null,
      unit,
      users,
    };
  };
  const peopleCheck = (t: AlertType, x: Values) => ({
    recipients: needsPeople(x) ? recipientProblems(x.recipients, x.modes, users) : [],
    escalation: checkEscalation(x.escalation, needsPeople(x) ? x.recipients : [], ctxOf(t, x)),
  });
  /** Settings problems plus recipients and escalation (original `ie`). */
  const allProblems = (t: AlertType, x: Values) => {
    const e = problems(t, x, tank);
    const pc = peopleCheck(t, x);
    if (pc.recipients.length) e.recipients = pc.recipients[0]!;
    if (pc.escalation.problems)
      e.escalation = ta(
        pc.escalation.problems === 1 ? 'errors.escProblems_one' : 'errors.escProblems_other',
        { n: pc.escalation.problems },
      );
    return e;
  };
  const errs = (t: AlertType) => (touched.has(t.code) ? allProblems(t, valueOf(t)) : {});
  const triggerText = (t: AlertType, x: Values) => {
    const th = thresholdOf(t.code);
    const c = ctxOf(t, x);
    if (th)
      return c.base == null
        ? ta('drawer.notSetTrigger', { label: show(th.label) })
        : ta('drawer.firesWhen', {
            label: activeLanguage() === 'ar' ? catText(th.label) : th.label.toLowerCase(),
            op: th.up ? '>' : '<',
            value: `${shownValue(c.base, c.unit)}${c.unit ? ` ${catText(c.unit)}` : ''}`,
          });
    const kind = LOOK[t.code]?.kind;
    return kind
      ? ta('drawer.firesOn', {
          kind: activeLanguage() === 'ar' ? catText(kind) : kind.toLowerCase(),
        })
      : ta('drawer.firesOnCondition');
  };
  const rank = (t: AlertType) => ORDER.get(t.code) ?? ORDER.size + TYPES.indexOf(t);
  const selected = TYPES.filter((t) => picked.includes(t.code)).sort((a, b) => rank(a) - rank(b));
  const current = selected.find((t) => t.code === focus) ?? selected[0];
  // IT-0088: fuel alerts start from the first selected vehicle's fuel settings (design
  // `acFuelFill`): the suggested value fills an empty field; "Use suggested value" puts it back.
  const fuelVehicle = [...chosen][0];
  const fuelHint: FuelHint | null =
    current && suggests(current.code)
      ? {
          plate: fuelVehicle ? (plates.get(fuelVehicle) ?? fuelVehicle) : null,
          many: chosen.size > 1,
          values: fuelVehicle
            ? fuelSuggestion(current.code, fuelOf.get(fuelVehicle) ?? NO_FUEL)
            : null,
        }
      : null;
  useEffect(() => {
    if (!current || !fuelHint?.values) return;
    const f = valueOf(current).fields;
    if (suggestionMissing(current.code, f)) update(current, { fields: { ...f, ...fuelHint.values } });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [current?.code, fuelVehicle]);
  const byCode = new Map(shown.map((t) => [t.code, t]));
  const groupsList = [
    ...CATEGORIES.filter((c) => fuelOn || c.title !== FUEL_CATEGORY).map((c) => ({
      title: c.title,
      items: c.codes.flatMap((code): PillItem[] =>
        byCode.get(code) ? [{ kind: 'type' as const, type: byCode.get(code)! }] : [],
      ),
    })),
    {
      title: OTHER,
      items: shown
        .filter((t) => !ORDER.has(t.code))
        .map((t): PillItem => ({ kind: 'type', type: t })),
    },
  ].filter((g) => g.items.length > 0);
  const vehicleError = touched.size && !chosen.size ? ta('drawer.selectVehicle') : undefined;
  /** Add Alert only: the checked vehicles that already have this alert configured. */
  const dupesOf = (t: AlertType) =>
    rule
      ? []
      : existing.filter(
          (x) => chosen.has(x.vehicleId) && typeOf(x.type)?.code === t.code && !mine.has(x.id),
        );
  /**
   * Add and Edit Alert, fuel alerts only (14 Dec 2026, the developer's request): the checked vehicles that
   * are not set up for fuel (no fuel sensor in Manage › Vehicle › Tracking, or no tank capacity in
   * its Fuel section). Such a vehicle can't get a fuel alert: the tab shows "!", the reason shows
   * and Submit stays off until it is set up or unchecked.
   */
  const unfitOf = (t: AlertType) =>
    !FUEL_CODE_SET.has(t.code)
      ? []
      : [...chosen]
          .map((id) => {
            const f = fuelOf.get(id);
            const miss = [
              ...(f?.sensor ? [] : [ta('drawer.noFuelSensor')]),
              ...(f?.capacity ? [] : [ta('drawer.noTankCapacity')]),
            ];
            return { plate: plates.get(id) ?? id, miss };
          })
          .filter((x) => x.miss.length > 0);
  const unfitText = (u: { plate: string; miss: string[] }[]) =>
    u.length === 1
      ? ta(rule ? 'drawer.notFuelReadyEdit' : 'drawer.notFuelReadyOne', { plate: u[0]!.plate, missing: u[0]!.miss.join(sep()) })
      : ta('drawer.notFuelReadyMany', {
          list: u.map((x) => `${x.plate} (${x.miss.join(sep())})`).join(sep()),
        });
  const dupeText = (d: ConfigRow[]) =>
    d.length === 1
      ? ta('drawer.dupeOne', { plate: d[0]!.plateNo })
      : ta('drawer.dupeMany', { plates: d.map((x) => x.plateNo).join(sep()) });

  const clickType = (code: string) => {
    if (rule) return;
    if (!picked.includes(code)) {
      setPicked((p) => [...p, code]);
      setFocus(code);
      setView('cfg');
    } else if (current?.code !== code) setFocus(code);
    else if (selected.length > 1 && busy !== code) {
      const i = selected.findIndex((t) => t.code === code);
      const rest = selected.filter((t) => t.code !== code);
      setPicked((p) => p.filter((c) => c !== code));
      setFocus(rest[Math.min(i, rest.length - 1)]!.code);
    }
  };
  const selectAll = (on: boolean) =>
    setPicked((p) => {
      const next = on
        ? [...new Set([...p, ...shown.map((t) => t.code)])]
        : p.filter((c) => c === current?.code || c === busy || !shown.some((t) => t.code === c));
      return next.length ? next : p;
    });
  const nextUnsaved = (code: string, done: Record<string, string>) => {
    const i = selected.findIndex((t) => t.code === code);
    for (let k = 1; k < selected.length; k++) {
      const t = selected[(i + k) % selected.length]!;
      if (done[t.code] !== JSON.stringify(valueOf(t))) return t.code;
    }
    return null;
  };
  const submit = async () => {
    if (!current || busy) return;
    setTried(true);
    const t = current;
    const v = valueOf(t);
    setTouched((s) => new Set(s).add(t.code));
    const p = allProblems(t, v);
    // No second configuration of the same alert for the same vehicle; no fuel alert for a
    // vehicle without a fuel sensor or tank capacity.
    if (dupesOf(t).length || unfitOf(t).length) {
      setView('cfg');
      return;
    }
    if (Object.keys(p).length || !chosen.size) {
      setView(
        !chosen.size || Object.keys(p).some((k) => k !== 'escalation' && k !== 'recipients')
          ? 'cfg'
          : 'rev',
      );
      return;
    }
    setErrorsOf((e) => ({ ...e, [t.code]: '' }));
    setBusy(t.code);
    const r = ruleOf(t);
    const main = mainField(r);
    const unit = UNITS.find((u) => u.label === v.unit) ?? UNITS[0]!;
    const env = envelope(v.days, v.slots);
    const now = new Date().toISOString();
    // Neon keeps the first level only: its first timed condition and its first recipient.
    const lvl = v.escalation.enabled ? v.escalation.levels.find((l) => l.enabled) : undefined;
    const timed = lvl?.conditions.find(
      (c) => c.type === 'NOT_ACKNOWLEDGED' || c.type === 'UNRESOLVED' || c.type === 'ACTIVE_FOR',
    );
    const who = lvl?.recipients[0];
    const person = who?.userId ? users.find((u) => u.id === who.userId) : undefined;
    const step = {
      after: lvl
        ? (timed?.value ?? (lvl.conditions.some((c) => c.type === 'IMMEDIATELY') ? 1 : null))
        : null,
      to: who
        ? who.contact
          ? who.contact.email || who.contact.mobile || who.contact.name
          : person?.email || person?.mobile || person?.name || null
        : null,
    };
    const rows = [...chosen].map((asset) => {
      const same = existing.find((x) => x.vehicleId === asset && typeOf(x.type)?.code === t.code);
      return {
        id:
          rule && asset === rule.vehicleId && typeOf(rule.type)?.code === t.code
            ? rule.id
            : (same?.id ?? `AC-${companyId}-${crypto.randomUUID().slice(0, 8)}`),
        company_id: Number(companyId),
        asset_id: Number(asset),
        alert_type: t.label,
        enabled: v.enabled,
        severity: SEV_LABEL[v.severity] ?? 'Medium',
        threshold:
          main && (v.fields[fieldKey(main, v.fields)] ?? '') !== ''
            ? Number(v.fields[fieldKey(main, v.fields)])
            : null,
        threshold_unit: main
          ? fieldUnit(main, v.fields) ||
            (main.unitChoice ? v.fields[main.unitChoice.unitKey] || main.unitChoice.def : null)
          : null,
        ignore_seconds: r.noIgnore
          ? null
          : r.ignoreMinutes
            ? Math.round(Number(v.ignore) * 60)
            : Number(v.ignore),
        interval_value: r.noInterval ? null : Number(v.interval),
        interval_unit: r.noInterval ? null : unit.label === 'Days' ? 'Hours' : unit.label,
        effective_till: until(v),
        days: DAYS.filter((d) => v.days.includes(d)).map((d) => DAY_SHORT[d]),
        start_time: env.from,
        end_time: env.to,
        notify_push: v.modes.includes('PUSH'),
        notify_sms: v.modes.includes('SMS'),
        notify_email: v.modes.includes('EMAIL'),
        escalate_after_min: step.after,
        escalate_to: step.to,
        updated_at: now,
      };
    });
    const snapshot = JSON.stringify(v);
    // The rest of the form: rule_settings and recipients, in the same transaction.
    const batch: Batch = {
      upserts: [
        { table: 'alert_configs', rows },
        {
          table: 'rule_settings',
          rows: rows.map((x) => ({
            source_table: ALERT_SOURCE,
            source_id: x.id,
            company_id: Number(companyId),
            settings: settingsFrom(v),
          })),
        },
      ],
    };
    const people = recipientRowsFrom(v);
    rows.forEach((x) =>
      saveRecipients(batch, recipientRows, {
        companyId,
        sourceTable: ALERT_SOURCE,
        sourceId: x.id,
        rows: people,
      }),
    );
    // Bug #71 (Jameel, 12 Dec 2026): mark the rows as this form's own BEFORE saving. The save
    // reloads the configurations before it returns; the new rows then briefly looked like
    // duplicates and flashed the "already configured" error on a successful submit.
    const before = mine;
    setMine((s) => new Set([...s, ...rows.map((x) => x.id)]));
    try {
      await save.mutateAsync(batch);
      const done = { ...saved, [t.code]: snapshot };
      setSavedMap(done);
      if (rule || selected.length === 1) return onSaved(1);
      const next = nextUnsaved(t.code, done);
      if (next) {
        setFocus(next);
        setView('cfg');
      }
    } catch (x) {
      setMine(before);
      setErrorsOf((e) => ({
        ...e,
        [t.code]: x instanceof Error ? x.message : ta('errors.requestFailed'),
      }));
    } finally {
      setBusy(null);
    }
  };

  const count = picked.length;
  const doneCount = selected.filter(isSaved).length;
  const allDone = selected.length > 1 && doneCount === selected.length;
  const name = current ? catText(look(current).name) : '';
  const v = current ? valueOf(current) : null;
  const curErrors = current ? errs(current) : {};
  const saveError = current ? errorsOf[current.code] : '';
  const curDupes = current ? dupesOf(current) : [];
  const curUnfit = current ? unfitOf(current) : [];
  const reviewOf = (t: AlertType, x: Values) => {
    const lk = look(t);
    const l = { ...lk, name: catText(lk.name), desc: catText(lk.desc) };
    const r = ruleOf(t);
    const p = problems(t, x, tank);
    const pc = peopleCheck(t, x);
    const ctx = ctxOf(t, x);
    const hours = x.escalation.occurrenceHours ?? OCCURRENCE_HOURS;
    const levelsOn = x.escalation.levels.filter((l) => l.enabled).length;
    const env = envelope(x.days, x.slots);
    const fmt = (d: string) => fmtIsoDate(d);
    const plateList = [...chosen].map((id) => plates.get(id) ?? id);
    const rows: [string, ReactNode][] = [
      [ta('review.alert'), l.name],
      [ta('review.severity'), sevText(x.severity)],
      [ta('review.onOff'), x.enabled ? ta('form.on') : ta('form.off')],
      [
        ta('review.vehicles'),
        plateList.length ? (
          plateList.join(sep())
        ) : (
          <span className="vm-acx__bad">{ta('review.noneSelected')}</span>
        ),
      ],
      ...(l.desc ? ([[ta('review.description'), l.desc]] as [string, ReactNode][]) : []),
      ...r.fields.filter((f) => fieldShown(f, x.fields)).map((f): [string, ReactNode] => [
        show(f.label),
        f.kind === 'info'
          ? f.text
            ? f.text()
            : catText(f.def ?? '')
          : `${(f.kind === 'sel' ? catText(x.fields[fieldKey(f, x.fields)]) : shownValue(x.fields[fieldKey(f, x.fields)], fieldUnit(f, x.fields))) || '—'}${fieldUnit(f, x.fields) ? ` ${catText(fieldUnit(f, x.fields))}` : ''}`,
      ]),
      ...(r.noIgnore
        ? []
        : ([
            [
              r.ignoreMinutes ? ta('form.minutesToIgnore') : ta('form.secondsToIgnore'),
              `${x.ignore} ${r.ignoreMinutes ? ta('form.minutes') : ta('form.seconds')}`,
            ],
          ] as [string, ReactNode][])),
      ...(r.noInterval
        ? []
        : ([[ta('form.interval'), `${x.interval} ${unitLower(x.unit)}`]] as [string, ReactNode][])),
      [
        ta('form.effectiveTill'),
        x.effective === 'Custom Date'
          ? x.customDate
            ? ta('review.until', { date: fmt(x.customDate) })
            : ta('review.customDateNotSet')
          : x.effective === 'Custom Date Range'
            ? x.rangeFrom && x.rangeTo
              ? `${fmt(x.rangeFrom)} – ${fmt(x.rangeTo)}`
              : ta('review.customRangeNotSet')
            : effectiveText(x.effective),
      ],
      [ta('form.period'), `${daysText(x.days)} · ${clock(env.from)} – ${clock(env.to)}`],
      [
        ta('form.mode'),
        [
          ...x.modes.map((m) => chText(m)),
          ...(r.buzzer && x.buzzer ? [ta('form.buzzer')] : []),
        ].join(sep()) || '—',
      ],
      [
        ta('review.initialRecipients'),
        needsPeople(x) ? (
          x.recipients.length ? (
            <>
              {x.recipients.map((rc) => (
                <div key={keyOf(rc)}>
                  {arrow()} {nameOf(rc, users)} ({rc.contact ? ta('review.external') : ta('review.user')}) ·{' '}
                  {(rc.channels ?? [])
                    .filter((c) => x.modes.includes(c))
                    .map((c) => chText(c))
                    .join(sep()) || ta('review.noChannel')}
                </div>
              ))}
            </>
          ) : (
            '—'
          )
        ) : (
          ta('review.notNeeded')
        ),
      ],
      [
        ta('form.escalation'),
        x.escalation.enabled ? (
          <>
            {x.escalation.levels.map(
              (lv, i) =>
                lv.enabled && (
                  <div key={i}>
                    {ta('review.level', { n: i + 1 })}{' '}
                    {lv.conditions.map((c) => describe(c, ctx, hours)).join(' · ') ||
                      ta('review.noCondition')}{' '}
                    {arrow()} {lv.recipients.map((rc) => nameOf(rc, users)).join(sep()) || ta('review.nobody')} (
                    {lv.channels.map((c) => chText(c)).join(sep()) || ta('review.noChannel')})
                  </div>
                ),
            )}
          </>
        ) : (
          ta('form.off')
        ),
      ],
    ];
    const triggers = Object.keys(p).filter(
      (k) => !['days', 'time', 'effective', 'escalation'].includes(k),
    ).length;
    const mark = (label: string, n: number, ok = label) =>
      n ? { state: 'bad', text: ta('review.toFix', { label, n }) } : { state: 'ok', text: ok };
    const checks = [
      mark(ta('review.triggerConditions'), triggers),
      mark(ta('form.period'), (p.days ? 1 : 0) + (p.time ? 1 : 0)),
      mark(ta('form.effectiveTill'), p.effective ? 1 : 0),
      chosen.size
        ? { state: 'ok', text: ta('review.vehiclesN', { n: chosen.size }) }
        : { state: 'bad', text: ta('review.vehiclesNone') },
      mark(ta('review.recipientsChannels'), pc.recipients.length),
      x.escalation.enabled
        ? mark(
            ta(levelsOn === 1 ? 'review.escLevels_one' : 'review.escLevels_other', { n: levelsOn }),
            pc.escalation.problems,
          )
        : { state: 'ok', text: ta('review.escOff') },
      ...(pc.escalation.warnings.length
        ? [
            {
              state: 'warn',
              text: ta(
                pc.escalation.warnings.length === 1 ? 'review.warnings_one' : 'review.warnings_other',
                { n: pc.escalation.warnings.length, first: pc.escalation.warnings[0] },
              ),
            },
          ]
        : []),
    ];
    return { rows, checks };
  };

  return (
    <Drawer
      title={rule ? ta('drawer.editTitle') : ta('drawer.addTitle')}
      icon={rule ? 'Pencil' : 'BellPlus'}
      onClose={onClose}
      subtitle={
        rule
          ? `${rule.plateNo} · ${catText(ruleType ? look(ruleType).name : alertLabel(rule.type))}`
          : ta('drawer.selected', {
              alerts: ta(count === 1 ? 'drawer.alertNames_one' : 'drawer.alertNames_other', {
                n: count,
              }),
              vehicles: ta(chosen.size === 1 ? 'drawer.vehicles_one' : 'drawer.vehicles_other', {
                n: chosen.size,
              }),
            })
      }
      footer={
        <>
          <button
            type="button"
            className="td-btn td-btn--ghost td-drawerx__reset"
            onClick={() => setResetting(true)}
            disabled={!!busy || !current || !dirty(current)}
            title={current && !dirty(current) ? ta('drawer.noUnsaved', { name }) : undefined}
          >
            {selected.length > 1 ? ta('drawer.resetName', { name }) : ta('drawer.reset')}
          </button>
          <button
            type="button"
            className="td-btn td-drawerx__submit"
            onClick={() => void submit()}
            // Bug #72 (Jameel, 12 Dec 2026): an alert already submitted with these exact values
            // can't be submitted again (changing a value enables Submit to save the change).
            disabled={
              !!busy ||
              !current ||
              curDupes.length > 0 ||
              curUnfit.length > 0 ||
              (selected.length > 1 && isSaved(current))
            }
            title={
              curDupes.length
                ? dupeText(curDupes)
                : curUnfit.length
                  ? unfitText(curUnfit)
                  : undefined
            }
          >
            {busy
              ? ta('drawer.submitting', {
                  name: catText(look(TYPES.find((t) => t.code === busy)!).name),
                })
              : rule
                ? ta('drawer.saveChanges')
                : selected.length > 1
                  ? ta('drawer.submitName', { name })
                  : ta('drawer.submit')}
          </button>
        </>
      }
    >
      <div className="vm-acx">
        <div className="vm-acx__body">
          <section className="vm-acx__col vm-acx__alerts" aria-label={ta('drawer.alerts')}>
            <h3>
              <Icon name="Bell" size={16} />
              {ta('drawer.alerts')}
            </h3>
            <label className="vm-pick__search">
              <Icon name="Search" size={15} />
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder={ta('drawer.searchAlert')}
                aria-label={ta('drawer.searchAlert')}
              />
            </label>
            {!rule && (
              <div className="vm-acx__selrow">
                <label>
                  <input
                    type="checkbox"
                    checked={allShown}
                    ref={(el) => {
                      if (el) el.indeterminate = shownOn > 0 && !allShown;
                    }}
                    onChange={() => selectAll(!allShown)}
                  />
                  {picked.length} / {TYPES.length}
                </label>
                <button type="button" className="td-link" onClick={() => selectAll(!allShown)}>
                  {allShown ? ta('drawer.clearAll') : ta('drawer.selectAll')}
                </button>
              </div>
            )}
            <div className="vm-acx__list" role="group" aria-label={ta('drawer.alertNames')}>
              {!groupsList.length && (
                <p className="vm-pick__empty">
                  <b>{ta('drawer.noMatchTitle')}</b>
                  {ta('drawer.noMatchText')}
                </p>
              )}
              {groupsList.map((g) => (
                <div key={g.title} className="vm-acx__group" role="group" aria-label={catText(g.title)}>
                  <div className="vm-acx__group-title" aria-hidden="true">
                    {g.title === OTHER ? ta('list.otherAlerts', { defaultValue: sentence(g.title) }) : show(g.title)}
                  </div>
                  {g.items.map((it) => {
                    const t = it.type;
                    const l = look(t);
                    const on = picked.includes(t.code);
                    const isFocus = current?.code === t.code;
                    const title = rule
                      ? catText(l.name)
                      : on
                        ? isFocus
                          ? selected.length > 1
                            ? ta('drawer.clickAgain')
                            : ta('drawer.oneStays')
                          : ta('drawer.selectedEdit')
                        : ta('drawer.clickSelect');
                    return (
                      <button
                        key={t.code}
                        type="button"
                        aria-pressed={on}
                        disabled={!!rule && !on}
                        className={`vm-acx__pill ${isFocus ? 'is-focus' : ''}`}
                        style={grad(l.colors)}
                        title={title}
                        onClick={() => clickType(t.code)}
                      >
                        <Icon name={t.icon} size={15} />
                        <span>{show(l.name)}</span>
                        {on && (
                          <i className="vm-acx__pill-check" aria-hidden="true">
                            <Icon name="Check" size={11} strokeWidth={3.4} />
                          </i>
                        )}
                      </button>
                    );
                  })}
                </div>
              ))}
            </div>
          </section>
          <section className="vm-acx__col vm-acx__veh" aria-label={ta('drawer.vehiclesTitle')}>
            <h3>
              <Icon name="Truck" size={16} />
              {ta('drawer.vehiclesTitle')}
            </h3>
            <p className="vm-acx__note">{ta('drawer.vehiclesNote')}</p>
            <VehiclePicker groups={tree} selected={chosen} disabled={!!rule} onChange={setChosen} />
            {vehicleError && (
              <small className="td-fx__err" role="alert">
                {vehicleError}
              </small>
            )}
          </section>
          <section className="vm-acx__col vm-acx__cfg" aria-label={ta('drawer.alertSettings')}>
            <div className="vm-acx__tabbar">
              <div className="vm-acx__tabhead">
                {ta('drawer.selectedAlerts')}
                <b>{selected.length}</b>
                {ta('drawer.submittedOf')}
                <b>{doneCount}</b>
                {ta('drawer.of')}
                {selected.length}
              </div>
              <div className="vm-acx__tabs" role="tablist" aria-label={ta('drawer.selectedAlertsAria')}>
                {selected.map((t) => {
                  const lk = look(t);
                  const l = { ...lk, name: catText(lk.name) };
                  const on = t.code === current?.code;
                  const bad =
                    !!errorsOf[t.code] ||
                    Object.keys(errs(t)).length > 0 ||
                    ((dupesOf(t).length > 0 || unfitOf(t).length > 0) && !isSaved(t));
                  const ok = isSaved(t);
                  const changed = !ok && dirty(t);
                  const state =
                    busy === t.code
                      ? ta('drawer.saving')
                      : bad
                        ? ta('drawer.needsAttention')
                        : ok
                          ? ta('drawer.submitted')
                          : changed
                            ? ta('drawer.unsaved')
                            : ta('drawer.notSubmitted');
                  return (
                    <button
                      key={t.code}
                      type="button"
                      role="tab"
                      aria-selected={on}
                      className={`vm-acx__tab ${on ? 'is-on' : ''}`}
                      title={`${l.name} · ${state}`}
                      onClick={() => setFocus(t.code)}
                    >
                      <span className="vm-acx__tab-dot" style={grad(l.colors)} aria-hidden="true" />
                      <span className="vm-acx__tab-name">{l.name}</span>
                      {busy === t.code ? (
                        <span className="vm-acx__spin" aria-label={ta('drawer.savingAria')} />
                      ) : bad ? (
                        <span className="vm-acx__tab-bad" aria-label={ta('drawer.needsAttention')}>
                          !
                        </span>
                      ) : ok ? (
                        <span className="vm-acx__tab-ok" aria-label={ta('drawer.submitted')}>
                          ✓
                        </span>
                      ) : changed ? (
                        <span className="vm-acx__tab-dirty" aria-label={ta('drawer.unsaved')} />
                      ) : null}
                    </button>
                  );
                })}
              </div>
            </div>
            {current && (
              <div className="vm-acx__navrow">
                <span className="vm-acx__eyebrow">
                  {selected.length > 1
                    ? ta('drawer.nOfM', { name, i: selected.indexOf(current) + 1, n: selected.length })
                    : ''}
                </span>
                <nav className="vm-acx__views" aria-label={ta('drawer.sections')}>
                  {VIEWS.map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      aria-pressed={view === id}
                      className={view === id ? 'is-on' : ''}
                      onClick={() => setView(id)}
                    >
                      {ta(`views.${id}`, { defaultValue: label })}
                    </button>
                  ))}
                </nav>
              </div>
            )}
            <div
              className="vm-acx__settings"
              role="tabpanel"
              aria-label={current ? ta('drawer.settingsOf', { name }) : undefined}
            >
              {allDone && (
                <div className="vm-acx__done" role="status">
                  <Icon name="CircleCheck" size={15} />
                  <span>{ta('drawer.allDone')}</span>
                  <button
                    type="button"
                    className="td-btn td-btn--primary"
                    onClick={() => onSaved(selected.length)}
                  >
                    {ta('drawer.done')}
                  </button>
                </div>
              )}
              {current && curDupes.length > 0 && !isSaved(current) ? (
                <div className="vm-acx__vbar" role="alert">
                  <Icon name="CircleAlert" size={14} />
                  <span>
                    {dupeText(curDupes)}{' '}
                    {curDupes.length === 1 ? (
                      <button
                        type="button"
                        className="td-link"
                        onClick={() => onEditExisting(curDupes[0]!)}
                      >
                        {ta('drawer.editExisting')}
                      </button>
                    ) : (
                      ta('drawer.uncheck')
                    )}
                  </span>
                </div>
              ) : current && curUnfit.length > 0 && !isSaved(current) ? (
                <div className="vm-acx__vbar" role="alert">
                  <Icon name="CircleAlert" size={14} />
                  <span>{unfitText(curUnfit)}</span>
                </div>
              ) : current && saveError ? (
                <div className="vm-acx__vbar" role="alert">
                  <Icon name="CircleAlert" size={14} />
                  <span>
                    {ta('drawer.couldNotSaveA')}
                    <b>{name}</b>
                    {ta('drawer.couldNotSaveB', { error: saveError })}
                  </span>
                </div>
              ) : (
                current &&
                Object.keys(curErrors).length > 0 && (
                  <div className="vm-acx__vbar" role="alert">
                    <Icon name="CircleAlert" size={14} />
                    <span>
                      {ta('drawer.fixFieldsA')}
                      <b>{name}</b>
                      {ta('drawer.fixFieldsB')}
                    </span>
                  </div>
                )
              )}
              {!current || !v ? (
                <p className="vm-pick__empty">{ta('drawer.pickAlert')}</p>
              ) : view === 'esc' ? (
                <EscalationView
                  key={current.code}
                  name={name}
                  severity={v.severity}
                  severityLabel={sevText(v.severity)}
                  severityTone={SEV_TONE[v.severity] ?? 'amber'}
                  vehicles={chosen.size}
                  trigger={triggerText(current, v)}
                  escalation={v.escalation}
                  first={v.recipients}
                  firstNeeded={needsPeople(v)}
                  ctx={ctxOf(current, v)}
                  check={peopleCheck(current, v).escalation}
                  people={people}
                  onAddContact={addContact}
                  onEditTrigger={() => setView('cfg')}
                  onChange={(e) => update(current, { escalation: e })}
                  onTurnOn={() =>
                    update(current, {
                      escalation: {
                        ...v.escalation,
                        enabled: true,
                        occurrenceHours: v.escalation.occurrenceHours ?? OCCURRENCE_HOURS,
                        levels: v.escalation.levels.length
                          ? v.escalation.levels
                          : defaultLevels(v.severity, ctxOf(current, v)),
                      },
                    })
                  }
                />
              ) : view === 'rev' ? (
                <Review key={current.code} title={name} {...reviewOf(current, v)} />
              ) : (
                <Settings
                  key={current.code}
                  t={current}
                  v={v}
                  errors={curErrors}
                  tried={tried}
                  people={people}
                  recipientErrors={peopleCheck(current, v).recipients}
                  onAddContact={addContact}
                  onChange={(p) => update(current, p)}
                  onEscalation={() => setView('esc')}
                  fuelHint={fuelHint}
                  onUseSuggested={() =>
                    fuelHint?.values &&
                    update(current, { fields: { ...v.fields, ...fuelHint.values } })
                  }
                />
              )}
            </div>
          </section>
        </div>
        {resetting && current && (
          <Confirm
            title={ta('drawer.resetTitle', { name })}
            confirmLabel={ta('drawer.reset')}
            busyLabel={ta('drawer.resetting')}
            message={ta('drawer.resetMsg', { name })}
            onCancel={() => setResetting(false)}
            onConfirm={() => {
              setValues((all) => ({ ...all, [current.code]: baseOf(current) }));
              setTouched((s) => {
                const n = new Set(s);
                n.delete(current.code);
                return n;
              });
              setErrorsOf((e) => ({ ...e, [current.code]: '' }));
              setResetting(false);
            }}
          />
        )}
      </div>
    </Drawer>
  );
}
