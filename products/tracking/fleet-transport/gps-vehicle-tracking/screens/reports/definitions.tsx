// The reports of the original page (2 common, 20 vehicle, 7 fuel (IT-0088), 9 temperature (15 Dec 2026)): labels, icons,
// sub-titles, conditions (params) and columns, copied from the original.
import type { ReactNode } from 'react';
import { duration, type Formats } from './dates';
import type { Column, Row } from './grid/model';
import { Pill } from './ui';
import { codeText, rt, tx } from './locales';
import { litres2, regionLabel, SAR } from '../shared/fuel';
import { tr } from '@iotify/ui';
import { alertNameEn } from '../manage/alerts/names';

/** A unit after a number in the language shown (" km" → " كم"). */
const unitText = (unit: string) =>
  unit === ' km' ? rt('unit.km') : unit === ' L' ? rt('unit.l') : unit === ' h' ? rt('unit.hours') : unit;

/* eslint-disable @typescript-eslint/no-explicit-any */
type Get<T> = (r: any) => T;

export interface Param {
  key: string;
  label: string;
  type: 'number' | 'time' | 'select';
  unit?: string;
  placeholder?: string;
  initial?: string;
  required?: boolean;
  pairedWith?: string;
  options?: { id: string; label: string }[];
}

export interface Report {
  id: string;
  code: string;
  label: string;
  icon: string;
  group: string;
  subtitle: string;
  /** Company-wide report (users), not per vehicle. */
  scope?: 'company';
  singleDay?: boolean;
  noDates?: boolean;
  /** The period the report opens on when the page's period is still untouched (default Yesterday). */
  startQuick?: string;
  /** No "Today" in Report Filters › Quick range (bug sheet Report #20, 15 Dec 2026). */
  noToday?: boolean;
  /** No Time format choice in Report Filters; its From / To times are 24-hour (bug sheet Report #6). */
  noTimeFormat?: boolean;
  params?: Param[];
  columns: (f: Formats) => Column[];
}

/** A report name (stored in sentence case, as a picker option: "Trip summary report") as a heading
 *  in Title Case ("Trip Summary Report"): the report's title row (capitalization standard, 10 Dec 2026). */
const SMALL = new Set(['a', 'an', 'the', 'and', 'or', 'of', 'for', 'to', 'in', 'on', 'by', 'with', 'at', 'per']);
export const titleCase = (s: string) =>
  s.replace(/[A-Za-z][A-Za-z'-]*/g, (w, at: number) =>
    at > 0 && SMALL.has(w) ? w : w.charAt(0).toUpperCase() + w.slice(1),
  );

/** "LOGGED_OUT" → "Logged out". */
export const humanize = (s?: string | null) =>
  s ? s.charAt(0) + s.slice(1).toLowerCase().replace(/_/g, ' ') : '';

const SEVERITY_TONES = { CRITICAL: 'red', HIGH: 'orange', MEDIUM: 'amber', LOW: 'blue' };
const TONES: Record<string, string> = {
  NORMAL: 'green',
  AUTHORIZED: 'green',
  OVERSPEED: 'red',
  EXCESSIVE: 'red',
  UNAUTHORIZED: 'red',
  EXTENDED: 'amber',
  RUNNING: 'green',
  IDLE: 'amber',
  STOP: 'red',
  TOWED: 'blue',
  OFFLINE: 'gray',
  NO_DATA: 'gray',
  ACTIVE: 'green',
  LOGGED_OUT: 'gray',
  EXPIRED: 'amber',
  REVOKED: 'red',
  SENT: 'blue',
  DELIVERED: 'green',
  QUEUED: 'amber',
  FAILED: 'red',
  ...SEVERITY_TONES,
};

/** Column builders (the original's own set). */
const col = {
  text: (
    key: string,
    label: string,
    width: number,
    get: Get<string | null | undefined>,
    extra: Partial<Column> = {},
  ): Column => ({
    key,
    label: tx('col', label),
    width,
    value: (r: Row) => get(r) ?? '',
    ...(extra === words ? { render: (r: Row) => textCell(tx('values', get(r) ?? '')) } : extra),
  }),
  num: (
    key: string,
    label: string,
    width: number,
    get: Get<number | null | undefined>,
    unit = '',
  ): Column => ({
    key,
    label: tx('col', label),
    width,
    value: (r: Row) => {
      const v = get(r);
      return v == null ? '' : `${v.toLocaleString('en-IN')}${unitText(unit)}`;
    },
    sortValue: (r: Row) => get(r) ?? -Infinity,
  }),
  dur: (
    key: string,
    label: string,
    width: number,
    get: Get<number | null | undefined>,
  ): Column => ({
    key,
    label: tx('col', label),
    width,
    value: (r: Row) => duration(get(r)),
    sortValue: (r: Row) => get(r) ?? -1,
  }),
  at: (
    key: string,
    label: string,
    width: number,
    get: Get<string | null | undefined>,
    fmt: (s: string) => string,
    none = '',
  ): Column => ({
    key,
    label: tx('col', label),
    width,
    time: true,
    value: (r: Row) => {
      const v = get(r);
      return v ? fmt(v) : tx('values', none);
    },
    sortValue: (r: Row) => get(r) ?? '',
  }),
  day: (
    key: string,
    label: string,
    width: number,
    get: Get<string | null | undefined>,
    f: Formats,
  ): Column => ({
    key,
    label: tx('col', label),
    width,
    value: (r: Row) => f.day(get(r)),
    sortValue: (r: Row) => get(r) ?? '',
  }),
  pill: (
    key: string,
    label: string,
    width: number,
    get: Get<string | null | undefined>,
  ): Column => ({
    key,
    label: tx('col', label),
    width,
    value: (r: Row) => humanize(get(r)),
    render: (r: Row): ReactNode => {
      const v = get(r);
      return v ? <Pill tone={TONES[v] ?? 'gray'}>{codeText(v)}</Pill> : '—';
    },
  }),
};

/** A text cell whose words are fixed vocabulary: shown translated, kept as is for search and export. */
const words: Partial<Column> = {};
/** The grid's own text cell markup, for a translated text. */
const textCell = (s: string) => (
  <span className="td-mg__text" title={s}>
    {s || '—'}
  </span>
);
const asset = (f: Formats): Column => ({
  key: 'asset',
  label: f.assetLabel,
  width: 150,
  strong: true,
  value: (r: Row) => String(r.asset ?? ''),
});
const group = () => col.text('group', 'Group', 150, (r) => r.group);
const vehicleType = () => col.text('vehicleType', 'Vehicle type', 130, (r) => r.vehicleType);
const operator = (label = 'Operator') => col.text('operator', label, 150, (r) => r.operator);
const coords = (key: string, label: string, get: Get<string | null | undefined>) =>
  col.text(key, label, 200, get);
const place = (key: string, label: string, get: Get<string | null | undefined>) =>
  col.text(key, label, 220, get);
const km = (key: string, label: string, get: Get<number | null | undefined>) =>
  col.num(key, label, 120, get, ' km');

const param = {
  minMinutes: (label = 'Time exceeds', initial?: string): Param => ({
    key: 'minMinutes',
    label,
    type: 'number',
    unit: 'min',
    initial,
    placeholder: 'Minutes',
  }),
  fromTime: (label = 'From time'): Param => ({ key: 'fromTime', label, type: 'time' }),
  toTime: (label = 'To time'): Param => ({ key: 'toTime', label, type: 'time' }),
  comparison: (key = 'op', label = 'Condition'): Param => ({
    key,
    label,
    type: 'select',
    options: [
      { id: 'GT', label: 'Higher than (>)' },
      { id: 'LT', label: 'Lesser than (<)' },
      { id: 'GE', label: 'Higher than or equal to (>=)' },
      { id: 'LE', label: 'Lesser than or equal to (<=)' },
    ],
  }),
};

/** "Limit Exceeds" column of the Speed Report: a coloured number. */
const exceeds = (): Column => {
  const tone = (n: number) => (n <= 0 ? 'tone-green' : n <= 10 ? 'tone-orange' : 'tone-red');
  return {
    key: 'exceeds',
    label: tx('col', 'Limit exceeds (km/h)'),
    width: 160,
    value: (r: Row) => String(r.exceeds),
    sortValue: (r: Row) => r.exceeds as number,
    render: (r: Row) => (
      <b className={`vr-exceeds ${tone(r.exceeds as number)}`}>{r.exceeds as number}</b>
    ),
  };
};

/* ------------------------------------------------------------------ common reports */

const COMMON = 'Common reports';
// Only what core.user_activity records (bug sheet Report #3, #11, #13, #14, 15 Dec 2026): Manage
// adds, edits, deletes, imports and views, My Profile edits and password changes, reports shown,
// Tracking live track and track history views, sign-outs. Add a module or action here when
// something new starts writing it.
// No "Auth" module and no Logout (bug sheet "Abdul Razack" S.No 24, 16 Dec 2026, Jameel's P-0055): sign-ins
// and sign-outs are in the separate User Logs report (activityReportRows leaves them out too).
const MODULES = ['Manage', 'Profile', 'Reports', 'Tracking'];
const ACTIONS = [
  'RECORD_ADDED',
  'RECORD_EDITED',
  'RECORD_DELETED',
  'RECORDS_IMPORTED',
  'RECORD_VIEWED',
  'PROFILE_CHANGED',
  'PASSWORD_CHANGED',
  'REPORT_RUN',
  'LIVE_TRACK_VIEWED',
  'LOCATION_HISTORY_VIEWED',
];

/** "Report run · Speed report": a Report run names the report that was run (S.No 25). */
function actionText(r: Row): string {
  const text = codeText(r.action as string);
  const run = r.reportCode ? REPORTS.find((x) => x.code === r.reportCode) : undefined;
  return run ? `${text} · ${reportLabel(run)}` : text;
}

const COMMON_REPORTS: Report[] = [
  {
    id: 'user_activity_report',
    code: 'USER_ACTIVITY',
    label: 'User activity report',
    icon: 'Activity',
    group: COMMON,
    scope: 'company',
    subtitle: 'Who changed what in the company, and when',
    // Opens on today's activity (bug sheet Report #12, 15 Dec 2026).
    startQuick: 'Today',
    params: [
      {
        key: 'module',
        label: 'Module',
        type: 'select',
        options: MODULES.map((m) => ({ id: m, label: m })),
      },
      {
        key: 'action',
        label: 'Action',
        type: 'select',
        options: ACTIONS.map((a) => ({ id: a, label: humanize(a) })),
      },
    ],
    columns: (f) => [
      col.text('companyCode', 'Company ID', 120, (r) => r.companyCode),
      // "Manage › Vehicle": the module and, for Manage, which of its modules.
      col.text(
        'module',
        'Module name',
        170,
        (r) => (r.section && r.section !== r.module ? `${r.module} › ${r.section}` : r.module),
        {
          strong: true,
          render: (r: Row) =>
            textCell(
              [r.module, r.section && r.section !== r.module ? r.section : null]
                .filter(Boolean)
                .map((x) => tx('options', String(x)))
                .join(' › '),
            ),
        },
      ),
      col.text('action', 'Action', 220, (r) => actionText(r), {
        render: (r: Row) => textCell(actionText(r)),
      }),
      // Bug sheet "Abdul Razack" S.No 34 (17 Dec 2026): whose user record the action changed (roles,
      // details, scope, password); empty for actions that are not about a user.
      col.text('affectedUser', 'Affected user', 170, (r) => r.affectedUser),
      col.text('oldValue', 'Old value', 300, (r) => r.oldValue),
      col.text('newValue', 'New value', 300, (r) => r.newValue),
      col.at('at', 'Activity date & time', 190, (r) => r.at, f.stamp),
      col.text('performedBy', 'Performed by', 170, (r) => r.performedBy),
      col.text('ipDevice', 'Device & IP address', 260, (r) =>
        [r.ip, r.device].filter(Boolean).join(' · '),
      ),
    ],
  },
  {
    id: 'user_logs_report',
    code: 'USER_LOGS',
    label: 'User logs report',
    icon: 'LogIn',
    group: COMMON,
    scope: 'company',
    subtitle: "Sign-ins and sign-outs of the company's users",
    params: [param.fromTime('Login from'), param.toTime('Login to')],
    columns: (f) => [
      col.text('userId', 'User ID', 150, (r) => r.userId),
      col.text('userName', 'User name', 170, (r) => r.userName, { strong: true }),
      col.text('role', 'Role', 150, (r) => r.role),
      col.at('loginAt', 'Login date & time', 190, (r) => r.loginAt, f.stamp),
      col.at('logoutAt', 'Logout date & time', 190, (r) => r.logoutAt, f.stamp, '—'),
      col.dur('seconds', 'Session duration', 140, (r) => r.seconds),
      col.pill('status', 'Session status', 140, (r) => r.status),
      col.text('ipDevice', 'Device & IP address', 260, (r) =>
        [r.client, r.ip, r.device].filter(Boolean).join(' · '),
      ),
    ],
  },
];

/* ------------------------------------------------------------------ vehicle reports */

const VEHICLE = 'Vehicle reports';
const FENCE_ALERTS = ['GEOFENCE_ENTER', 'GEOFENCE_EXIT', 'RESTRICTED_ENTER', 'RESTRICTED_EXIT'];

const VEHICLE_REPORTS: Omit<Report, 'group'>[] = [
  {
    id: 'executive_summary_report',
    code: 'VEHICLE_EXECUTIVE_SUMMARY',
    label: 'Executive summary report',
    icon: 'ClipboardList',
    subtitle: 'Day summary of every vehicle: begin and end, running, idle, stop and distance',
    // Opens on Yesterday (bug sheet Report #16, 15 Dec 2026; the default, written out).
    startQuick: 'Yesterday',
    columns: (f) => [
      asset(f),
      vehicleType(),
      col.day('day', 'Date', 120, (r) => r.day, f),
      col.at('begin', 'Begin time', 110, (r) => r.begin, f.time),
      place('beginLocation', 'Begin location', (r) => r.beginLocation),
      col.at('end', 'End time', 110, (r) => r.end, f.time),
      place('endLocation', 'End location', (r) => r.endLocation),
      col.dur('totalSeconds', 'Total duration', 120, (r) => r.totalSeconds),
      col.dur('runningSeconds', 'Running', 100, (r) => r.runningSeconds),
      col.dur('idleSeconds', 'Idle', 100, (r) => r.idleSeconds),
      col.dur('stopSeconds', 'Stop', 100, (r) => r.stopSeconds),
      col.dur('towedSeconds', 'Towed', 100, (r) => r.towedSeconds ?? 0),
      km('distanceKm', 'Distance (km)', (r) => r.distanceKm),
      col.num('maxSpeed', 'Max speed (km/h)', 130, (r) => r.maxSpeed),
      col.num('alerts', 'Alerts count', 110, (r) => r.alerts),
      group(),
      // IT-0088: the fuel design adds Fuel Used and Mileage for each plate ("KMPL", 29 Dec 2026).
      col.text('fuelUsed', 'Fuel Used', 110, (r) => r.fuelUsed, words),
      col.text('kmpl', 'Mileage (KMPL)', 130, (r) => r.kmpl),
    ],
  },
  {
    id: 'status_summary_report',
    code: 'VEHICLE_STATUS_SUMMARY',
    label: 'Status summary report',
    icon: 'ClipboardList',
    subtitle: 'Running, idle, stop and towed time of each vehicle per day',
    columns: (f) => [
      group(),
      asset(f),
      vehicleType(),
      col.at('start', 'Start date & time', 190, (r) => r.start, f.stamp),
      place('startAddress', 'Start location', (r) => r.startAddress),
      col.at('end', 'End date & time', 190, (r) => r.end, f.stamp),
      place('endAddress', 'End location', (r) => r.endAddress),
      col.dur('totalSeconds', 'Total duration', 120, (r) => r.totalSeconds),
      col.dur('runningSeconds', 'Running', 100, (r) => r.runningSeconds),
      col.dur('idleSeconds', 'Idle', 100, (r) => r.idleSeconds),
      col.dur('stopSeconds', 'Stop', 100, (r) => r.stopSeconds),
      col.dur('towedSeconds', 'Towed', 100, (r) => r.towedSeconds ?? 0),
      km('distanceKm', 'Distance (km)', (r) => r.distanceKm),
    ],
  },
  {
    id: 'overspeed_duration_report',
    code: 'VEHICLE_OVERSPEED',
    label: 'Overspeed duration report',
    icon: 'TriangleAlert',
    subtitle: "Each stretch above the vehicle's speed limit and how long it lasted",
    columns: (f) => [
      asset(f),
      vehicleType(),
      col.num('limit', 'Speed limit (km/h)', 140, (r) => r.limit),
      col.dur('seconds', 'Overspeed duration', 140, (r) => r.seconds),
      col.at('start', 'Start date & time', 190, (r) => r.start, f.stamp),
      place('startLocation', 'Start location', (r) => r.startLocation ?? r.startCoords),
      col.at('end', 'End date & time', 190, (r) => r.end, f.stamp),
      place('endLocation', 'End location', (r) => r.endLocation ?? r.endCoords),
      col.num('minSpeed', 'Min overspeed (km/h)', 160, (r) => r.minSpeed),
      col.num('avgSpeed', 'Avg overspeed (km/h)', 160, (r) => r.avgSpeed),
      col.num('maxSpeed', 'Max overspeed (km/h)', 160, (r) => r.maxSpeed),
      group(),
    ],
  },
  {
    id: 'speed_report',
    code: 'VEHICLE_SPEED',
    label: 'Speed report',
    icon: 'Gauge',
    singleDay: true,
    subtitle: 'Speed readings of the day that match the speed condition',
    params: [
      { ...param.comparison('op', 'Speed condition'), pairedWith: 'speed' },
      {
        key: 'speed',
        label: 'Speed',
        type: 'number',
        unit: 'km/h',
        placeholder: 'e.g. 60',
        pairedWith: 'op',
      },
    ],
    columns: (f) => [
      asset(f),
      vehicleType(),
      operator(),
      col.at('at', 'Date & time', 190, (r) => r.at, f.stamp),
      coords('coords', 'Location (lat, long)', (r) => r.coords),
      col.num('speed', 'Speed (km/h)', 120, (r) => r.speed),
      col.num('limit', 'Speed limit (km/h)', 140, (r) => r.limit),
      exceeds(),
      group(),
    ],
  },
  {
    id: 'stop_report',
    code: 'VEHICLE_STOP',
    label: 'Stop report',
    icon: 'OctagonX',
    subtitle: 'Where and how long each vehicle stopped',
    params: [param.minMinutes()],
    columns: (f) => [
      asset(f),
      vehicleType(),
      col.at('stoppedAt', 'Stopped date & time', 190, (r) => r.stoppedAt, f.stamp),
      place('stoppedLocation', 'Stopped at location', (r) => r.stoppedLocation ?? r.stoppedCoords),
      col.at('resumedAt', 'Resumed date & time', 190, (r) => r.resumedAt, f.stamp, 'Still stopped'),
      place('resumedLocation', 'Resumed at location', (r) => r.resumedLocation ?? r.resumedCoords),
      col.dur('seconds', 'Stop duration', 120, (r) => r.seconds),
      col.text('stoppedBy', 'Stopped by', 150, (r) => r.stoppedBy),
      col.text('resumedBy', 'Resumed by', 150, (r) => r.resumedBy),
      group(),
    ],
  },
  {
    id: 'alert_report',
    code: 'VEHICLE_ALERT',
    label: 'Alert report',
    icon: 'Siren',
    subtitle: 'Every alert raised for the vehicles',
    params: [{ key: 'alertType', label: 'Alert type', type: 'select', options: [] }],
    columns: (f) => [
      asset(f),
      vehicleType(),
      operator(),
      col.text('alertName', 'Alert type', 170, (r) => r.alertName, words),
      col.at('at', 'Date & time', 190, (r) => r.at, f.stamp),
      coords('coords', 'Location (lat, long)', (r) => r.coords ?? r.location),
      col.text('details', 'Alert details', 260, (r) => r.details),
      col.pill('severity', 'Severity', 110, (r) => r.severity),
      group(),
    ],
  },
  {
    id: 'vehicle_movement_report',
    code: 'VEHICLE_MOVEMENT',
    label: 'Vehicle movement report',
    icon: 'Route',
    subtitle: 'Each running, idle, stop and towed stretch, one after another',
    columns: (f) => [
      asset(f),
      vehicleType(),
      operator(),
      col.pill('status', 'Status', 110, (r) => r.status),
      col.at('start', 'Event start date & time', 190, (r) => r.start, f.stamp),
      col.at('end', 'Event end date & time', 190, (r) => r.end, f.stamp),
      col.dur('seconds', 'Duration', 110, (r) => r.seconds),
      km('distanceKm', 'Distance (km)', (r) => r.distanceKm),
      coords('beginCoords', 'Begin location (lat, long)', (r) => r.beginCoords),
      coords('endCoords', 'End location (lat, long)', (r) => r.endCoords),
      group(),
    ],
  },
  {
    id: 'vehicle_activity_consolidate_report',
    code: 'VEHICLE_ACTIVITY_CONSOLIDATE',
    label: 'Vehicle activity consolidate report',
    icon: 'ChartColumn',
    subtitle: 'Running, idle, stop and towed time per day inside a time window',
    params: [param.fromTime(), param.toTime()],
    columns: (f) => [
      asset(f),
      vehicleType(),
      col.day('day', 'Date', 120, (r) => r.day, f),
      col.dur('runningSeconds', 'Running duration', 130, (r) => r.runningSeconds),
      col.dur('idleSeconds', 'Idle duration', 120, (r) => r.idleSeconds),
      col.dur('stopSeconds', 'Stop duration', 120, (r) => r.stopSeconds),
      col.dur('towedSeconds', 'Towed duration', 120, (r) => r.towedSeconds),
      km('distanceKm', 'Distance (km)', (r) => r.distanceKm),
      col.num('alerts', 'Alert count', 110, (r) => r.alerts),
      coords('beginCoords', 'Begin location (lat, long)', (r) => r.beginCoords),
      coords('endCoords', 'End location (lat, long)', (r) => r.endCoords),
      group(),
    ],
  },
  {
    id: 'no_transmission_report',
    code: 'VEHICLE_NO_TRANSMISSION',
    label: 'No transmission report',
    icon: 'WifiOff',
    subtitle: 'Gaps when a vehicle sent no data, with its device details',
    params: [param.minMinutes('No data for at least', '60'), param.fromTime(), param.toTime()],
    columns: (f) => [
      asset(f),
      vehicleType(),
      operator(),
      col.at('lastAt', 'Last transmission date & time', 210, (r) => r.lastAt, f.stamp),
      col.dur('seconds', 'No transmission duration', 180, (r) => r.seconds),
      col.pill('lastStatus', 'Last known status', 140, (r) => r.lastStatus),
      coords(
        'lastCoords',
        'Last known location (lat, long)',
        (r) => r.lastCoords ?? r.lastLocation,
      ),
      col.text('deviceMake', 'Device make', 130, (r) => r.deviceMake),
      col.text('deviceModel', 'Device model', 130, (r) => r.deviceModel),
      col.text('imei', 'IMEI no', 160, (r) => r.imei),
      col.text('simNo', 'SIM no', 150, (r) => r.simNo),
      col.day('purchaseDate', 'Date of purchase', 140, (r) => r.purchaseDate, f),
      group(),
    ],
  },
  {
    id: 'idle_violation_report',
    code: 'VEHICLE_IDLE_VIOLATION',
    label: 'Idle violation report',
    icon: 'Pause',
    subtitle: 'Engine-on idle sessions longer than the limit',
    params: [param.minMinutes()],
    columns: (f) => [
      asset(f),
      vehicleType(),
      col.dur('seconds', 'Idle duration', 120, (r) => r.seconds),
      col.at('start', 'Begin date & time', 190, (r) => r.start, f.stamp),
      coords('startCoords', 'Begin location (lat, long)', (r) => r.startCoords ?? r.location),
      col.at('end', 'End date & time', 190, (r) => r.end, f.stamp, 'Still idling'),
      coords('endCoords', 'End location (lat, long)', (r) => r.endCoords),
      col.pill('status', 'Status', 120, (r) => r.status),
      group(),
    ],
  },
  {
    id: 'fleet_summary_report',
    code: 'VEHICLE_FLEET_SUMMARY',
    label: 'Fleet summary report',
    icon: 'LayoutGrid',
    noDates: true,
    subtitle: 'Where each vehicle is now, its status and who drives it',
    columns: (f) => [
      asset(f),
      vehicleType(),
      col.pill('status', 'Current status', 130, (r) => r.status),
      place('location', 'Current / last known location', (r) => r.location ?? r.coords),
      col.at('lastAt', 'Last transmission date & time', 210, (r) => r.lastAt, f.stamp, 'Never'),
      operator('Current operator'),
      col.at('associatedAt', 'Vehicle association date', 180, (r) => r.associatedAt, f.stamp),
      col.day('purchaseDate', 'Date of purchase', 140, (r) => r.purchaseDate, f),
      group(),
    ],
  },
  {
    id: 'consolidate_summary_report',
    code: 'VEHICLE_CONSOLIDATE_SUMMARY',
    label: 'Consolidate summary report',
    icon: 'ClipboardCheck',
    subtitle: 'First on to last off of each vehicle per day, with time in each state',
    columns: (f) => [
      asset(f),
      group(),
      vehicleType(),
      col.day('day', 'Date', 120, (r) => r.day, f),
      col.at('firstOn', 'First on time', 120, (r) => r.firstOn, f.time, '—'),
      coords('beginCoords', 'Begin location (lat, long)', (r) => r.beginCoords),
      col.at('lastOff', 'Last off time', 120, (r) => r.lastOff, f.time, '—'),
      coords('endCoords', 'End location (lat, long)', (r) => r.endCoords),
      col.dur('runningSeconds', 'Running duration', 130, (r) => r.runningSeconds),
      col.dur('idleSeconds', 'Idle duration', 120, (r) => r.idleSeconds),
      col.dur('stopSeconds', 'Stop duration', 120, (r) => r.stopSeconds),
      col.dur('towedSeconds', 'Towed duration', 120, (r) => r.towedSeconds),
      km('towedKm', 'Towed distance (km)', (r) => r.towedKm),
      km('distanceKm', 'Distance (km)', (r) => r.distanceKm),
      col.num('maxSpeed', 'Max speed (km/h)', 130, (r) => r.maxSpeed),
      col.num('alerts', 'Alert count', 110, (r) => r.alerts),
    ],
  },
  {
    id: 'engine_hours_summary_report',
    code: 'VEHICLE_ENGINE_HOURS',
    label: 'Engine hours summary report',
    icon: 'Timer',
    subtitle: 'Each ignition-on session: how long the engine ran, moving and idle',
    params: [param.fromTime(), param.toTime()],
    columns: (f) => [
      asset(f),
      vehicleType(),
      col.at('start', 'Start date & time', 190, (r) => r.start, f.stamp),
      coords('startCoords', 'Start location (lat, long)', (r) => r.startCoords),
      col.at('end', 'End date & time', 190, (r) => r.end, f.stamp),
      coords('endCoords', 'End location (lat, long)', (r) => r.endCoords),
      col.dur('engineSeconds', 'Engine hours', 120, (r) => r.engineSeconds),
      col.dur('runningSeconds', 'Vehicle running duration', 170, (r) => r.runningSeconds),
      col.dur('idleSeconds', 'Vehicle idle duration', 160, (r) => r.idleSeconds),
      km('distanceKm', 'Distance (km)', (r) => r.distanceKm),
      group(),
    ],
  },
  {
    id: 'driver_behaviour_report',
    code: 'VEHICLE_DRIVER_BEHAVIOUR',
    label: 'Driver behaviour report',
    icon: 'ShieldCheck',
    singleDay: true,
    subtitle: 'Driving score of the day with harsh driving, overspeed and seat belt events',
    columns: (f) => [
      group(),
      asset(f),
      operator(),
      col.num('score', 'Overall score', 120, (r) => r.score),
      col.num('harshBraking', 'Harsh braking events', 150, (r) => r.harshBraking),
      col.num('harshAcceleration', 'Harsh acceleration events', 180, (r) => r.harshAcceleration),
      col.num('overspeed', 'Overspeed events', 140, (r) => r.overspeed),
      col.num('seatBelt', 'Seat belt violations', 150, (r) => r.seatBelt),
      col.num('drift', 'Drift events', 110, (r) => r.drift),
      col.dur(
        'excessiveIdleSeconds',
        'Excessive idle duration',
        170,
        (r) => r.excessiveIdleSeconds,
      ),
      km('distanceKm', 'Distance (km)', (r) => r.distanceKm),
      col.dur('engineSeconds', 'Engine on duration', 150, (r) => r.engineSeconds),
      col.dur('runningSeconds', 'Vehicle running duration', 170, (r) => r.runningSeconds),
      col.num('avgSpeed', 'Average speed (km/h)', 150, (r) => r.avgSpeed),
      col.num('maxSpeed', 'Max speed (km/h)', 130, (r) => r.maxSpeed),
    ],
  },
  {
    id: 'fence_report',
    code: 'VEHICLE_FENCE',
    label: 'Fence report',
    icon: 'Hexagon',
    subtitle: 'Zone entries and exits with the time spent inside',
    params: [
      {
        key: 'alertType',
        label: 'Alert type',
        type: 'select',
        options: FENCE_ALERTS.map((a) => ({
          id: a,
          label: a.charAt(0) + a.slice(1).toLowerCase().replace('_', ' '),
        })),
      },
    ],
    columns: (f) => [
      asset(f),
      vehicleType(),
      operator(),
      col.text('geofence', 'Zone / fence name', 180, (r) => r.geofence),
      col.dur('insideSeconds', 'Time inside zone', 130, (r) => r.insideSeconds),
      col.text('alertName', 'Alert type', 150, (r) => r.alertName, words),
      col.text('details', 'Alert details', 240, (r) => r.details),
      col.at('at', 'Alert date & time', 190, (r) => r.at, f.stamp),
      coords('coords', 'Entry / exit location', (r) => r.location ?? r.coords),
      group(),
    ],
  },
  {
    id: 'daily_movement_report',
    code: 'VEHICLE_DAILY_MOVEMENT',
    label: 'Daily movement report',
    icon: 'CalendarDays',
    subtitle: 'Where each vehicle started and ended the day, and how far it went',
    columns: (f) => [
      asset(f),
      col.text('vehicleModel', 'Vehicle model', 150, (r) => r.vehicleModel),
      operator('Operator name'),
      col.text('operatorContact', 'Operator contact no', 150, (r) => r.operatorContact),
      col.day('day', 'Date', 120, (r) => r.day, f),
      col.at('begin', 'Begin time', 110, (r) => r.begin, f.time),
      place('beginLocation', 'Begin location', (r) => r.beginLocation),
      col.at('end', 'End time', 110, (r) => r.end, f.time),
      place('endLocation', 'End location', (r) => r.endLocation),
      col.dur('runningSeconds', 'Running duration', 130, (r) => r.runningSeconds),
      km('distanceKm', 'Daily distance (km)', (r) => r.distanceKm),
      km('odometerKm', 'Total odometer (km)', (r) => r.odometerKm),
      group(),
    ],
  },
  {
    id: 'trip_report',
    code: 'VEHICLE_TRIP',
    label: 'Trip report',
    icon: 'Waypoints',
    subtitle: 'Each trip with where it started and ended',
    params: [
      {
        key: 'minKm',
        label: 'Distance at least',
        type: 'number',
        unit: 'km',
        placeholder: 'e.g. 5',
      },
    ],
    columns: (f) => [
      asset(f),
      vehicleType(),
      operator(),
      col.text('trip', 'Trip ID / trip name', 190, (r) =>
        r.tripName ? `${r.tripId} · ${r.tripName}` : r.tripId,
      ),
      col.at('start', 'Trip start date & time', 190, (r) => r.start, f.stamp),
      coords('startCoords', 'Start location (lat, long)', (r) => r.startCoords),
      col.at('end', 'Trip end date & time', 190, (r) => r.end, f.stamp, 'In progress'),
      coords('endCoords', 'End location (lat, long)', (r) => r.endCoords),
      col.dur('runningSeconds', 'Running duration', 130, (r) => r.runningSeconds),
      km('distanceKm', 'Distance (km)', (r) => r.distanceKm),
      group(),
    ],
  },
  {
    id: 'operator_report',
    code: 'VEHICLE_OPERATOR',
    label: 'Operator report',
    icon: 'IdCard',
    subtitle: 'Operator sign-in and sign-out on each vehicle',
    columns: (f) => [
      col.text('tagId', 'Tag ID', 120, (r) => r.tagId),
      operator('Operator name'),
      col.text('contact', 'Contact no', 140, (r) => r.contact),
      col.text('branch', 'Branch location', 150, (r) => r.branch),
      asset(f),
      vehicleType(),
      col.at('signIn', 'Sign in date & time', 190, (r) => r.signIn, f.stamp),
      coords('signInCoords', 'Sign in location (lat, long)', (r) => r.signInCoords),
      col.at('signOut', 'Sign out date & time', 190, (r) => r.signOut, f.stamp, 'Signed in'),
      coords('signOutCoords', 'Sign out location (lat, long)', (r) => r.signOutCoords),
      col.dur('seconds', 'Sign in duration', 130, (r) => r.seconds),
    ],
  },
  {
    id: 'alert_mail_report',
    code: 'VEHICLE_ALERT_MAIL',
    label: 'Alert mail report',
    icon: 'Mail',
    subtitle: 'Alert emails sent for the vehicles and whether they arrived',
    columns: (f) => [
      asset(f),
      col.text('alertName', 'Alert type', 170, (r) => r.alertName, words),
      col.text('details', 'Alert details', 240, (r) => r.details),
      col.at('at', 'Alert date & time', 190, (r) => r.at, f.stamp),
      col.text('recipient', 'Recipient email', 220, (r) => r.recipient),
      col.pill('status', 'Email status', 120, (r) => r.status),
      group(),
    ],
  },
  {
    id: 'utilization_report',
    code: 'VEHICLE_UTILIZATION',
    label: 'Utilization report',
    icon: 'ChartPie',
    subtitle: 'How much of the available hours each vehicle was used',
    // Bug sheet Report #6 (15 Dec 2026): no Time format choice (the columns are durations).
    noTimeFormat: true,
    params: [param.fromTime('Available from'), param.toTime('Available to')],
    columns: (f) => [
      asset(f),
      col.num('days', 'Selected days', 120, (r) => r.days),
      col.dur('availableSeconds', 'Available hours', 130, (r) => r.availableSeconds),
      col.dur('utilizedSeconds', 'Utilized hours', 130, (r) => r.utilizedSeconds),
      col.dur('unusedSeconds', 'Unused hours', 120, (r) => r.unusedSeconds),
      col.num('utilizationPct', 'Utilization (%)', 120, (r) => r.utilizationPct, '%'),
      col.num('unusedPct', 'Unused (%)', 110, (r) => r.unusedPct, '%'),
      group(),
    ],
  },
];

/* ------------------------------------------------------------------ fuel reports */
// IT-0088: the "Fuel Reports" category of the approved "EIT Fuel monitoring — Full Prototype"
// design: its seven reports with the design's labels, sub-titles, columns and status colours.
// Rows: `fuelDemo.ts` (demo, labelled), completed days only, vehicles with a fuel sensor.

const FUEL = 'Fuel Reports';
/** The design's status colours (success / warning / danger / info). */
const FUEL_TONES: Record<string, string> = {
  'Within limits': 'green',
  'Below Min': 'red',
  'Above Max': 'blue',
  'No data': 'amber',
  Normal: 'green',
  'Sensor offline': 'amber',
  'Fuel drain': 'amber',
  'Fuel leakage': 'red',
  'Low fuel': 'red',
  'Theft detected': 'red',
  // Fuel Pricing Change Report actions
  // 15 Dec 2026: the six new fuel reports
  Refuel: 'green',
  Theft: 'red',
  Drain: 'amber',
  // Fuel Event Log events by the alerts' names (fuel bug sheet row 9, 25 Dec 2026)
  'Fuel Filling': 'green',
  'Fuel Theft': 'red',
  'Fuel Drain': 'amber',
  'Fuel Min Threshold': 'amber',
  'Fuel Max Threshold': 'blue',
  'Fuel Sensor Disconnected': 'gray',
  Online: 'green',
  Offline: 'red',
  'No sensor': 'gray',
  Calibrated: 'green',
  'Not calibrated': 'amber',
  Added: 'green',
  Edited: 'blue',
  Deleted: 'red',
  'On target': 'green',
  'Below target': 'amber',
  Excessive: 'red',
  High: 'red',
  Medium: 'amber',
};
const fuelPill = (key: string, label: string, width: number, get: Get<string | null | undefined>) =>
  ({
    key,
    label: tx('col', label),
    width,
    value: (r: Row) => get(r) ?? '',
    render: (r: Row): ReactNode => {
      const v = get(r);
      return v ? <Pill tone={FUEL_TONES[v] ?? 'gray'}>{tx('values', v)}</Pill> : '—';
    },
  }) as Column;
/** A number shown with its unit, "—" when missing (the design's cells). */
const qty = (key: string, label: string, width: number, get: Get<number | null | undefined>, unit: string) => {
  const c = col.num(key, label, width, get, unit);
  return { ...c, value: (r: Row) => (get(r) == null ? '—' : c.value(r)) } as Column;
};
/** Fuel litres with exactly 2 decimals ("100.24 L", "92.00 L", "1,250.50 L"), "—" when missing (28 Dec
 *  2026, the developer's request). Sorting stays on the number. */
const litreQty = (key: string, label: string, width: number, get: Get<number | null | undefined>, unit: string) => {
  const c = col.num(key, label, width, get, unit);
  return {
    ...c,
    value: (r: Row) => {
      const v = get(r);
      return v == null ? '—' : `${litres2(v, 'en-IN')}${unitText(unit)}`;
    },
  } as Column;
};
/** A distance with one decimal ("0.4 km"), "—" when missing: the same rounding on every fuel screen (fuel
 *  bug sheet row 4, 25 Dec 2026). */
const dist1 = (key: string, label: string, width: number, get: Get<number | null | undefined>, unit = ' km') => {
  const c = col.num(key, label, width, get, unit);
  return {
    ...c,
    value: (r: Row) => {
      const v = get(r);
      return v == null
        ? '—'
        : `${v.toLocaleString('en-IN', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}${unitText(unit)}`;
    },
  } as Column;
};
/** A tank level as "120.50 L · 40%" in the shown language ("120.50 لتر · 40%"; litres with 2 decimals, 28 Dec 2026), "—" when missing (fuel bug
 *  sheet rows 12 and 32). */
const levelCell = (
  key: string,
  label: string,
  width: number,
  litres: Get<number | null | undefined>,
  pct: Get<number | null | undefined>,
  paren = false,
): Column => ({
  key,
  label: tx('col', label),
  width,
  value: (r: Row) => {
    const l = litres(r);
    const p = pct(r);
    if (l == null || p == null) return '—';
    const L = `${litres2(l, 'en-IN')}${unitText(' L')}`;
    return paren ? `${L} (${p}%)` : `${L} · ${p}%`;
  },
  sortValue: (r: Row) => litres(r) ?? -1,
});
/** A price per litre in the company's currency ("SAR 1.66 / L"), "—" when there is none. */
const price = (key: string, label: string, get: Get<number | null | undefined>): Column => ({
  key,
  label: tx('col', label),
  width: 140,
  value: (r: Row) => {
    const v = get(r);
    return v == null ? '—' : tr('vts-shared', 'fuel.perL', { v: SAR(v) });
  },
  sortValue: (r: Row) => get(r) ?? -Infinity,
});
/** An amount in the company's currency ("SAR 12.40"), "—" when there is no price. */
const cost = (key: string, label: string, get: Get<number | null | undefined>, width = 130): Column => ({
  key,
  label: tx('col', label),
  width,
  value: (r: Row) => {
    const v = get(r);
    return v == null ? '—' : SAR(v);
  },
  sortValue: (r: Row) => get(r) ?? -Infinity,
});
/** The Fuel Pricing Change Report's code (its rows come from the browser's change log, not a generator). */
export const PRICE_LOG_CODE = 'FUEL_PRICE_CHANGE';
const plateNo = (f: Formats, label = 'Plate no') => ({ ...asset(f), label: tx('col', label) });
const fuelDay = (f: Formats) => col.day('day', 'Date', 120, (r) => r.day, f);
// Fuel Reports Format 1 (28 Dec 2026, the developer's sheet, its "Final" column): the columns every
// fuel report shares, in sentence case.
const opName = () => col.text('operator', 'Operator name', 150, (r) => r.operator, words);
const opContact = () => col.text('operatorContact', 'Operator contact no', 150, (r) => r.operatorContact || '—');
const tankCap = () => litreQty('capacity', 'Tank capacity', 130, (r) => r.capacity, ' L');
const fuelStamp = (f: Formats) => col.at('at', 'Date & time', 190, (r) => r.at, f.stamp);
/** A tank level in litres only ("120.50 L"), Fuel Reports Format 1 ("liters only"). */
const levelL = (key: string, label: string, get: Get<number | null | undefined>, width = 130) =>
  litreQty(key, label, width, get, ' L');

const FUEL_REPORTS: Report[] = [
  {
    id: 'fuel_report',
    code: 'VEHICLE_FUEL',
    label: 'Fuel Summary Report',
    icon: 'Gauge',
    group: FUEL,
    singleDay: true,
    subtitle:
      'Per vehicle: tank level at the start and end of the day, fuel used, added and stolen, mileage, and whether the level is below the Min or above the Max threshold',
    columns: (f) => [
      // Fuel Reports Format 1 (28 Dec 2026): the sheet's Final column, in its order. Levels and the
      // thresholds in litres only; Begin + Fuel refilled − Fuel consumed − Theft = End level.
      plateNo(f),
      opName(),
      opContact(),
      tankCap(),
      levelL('beginL', 'Begin level', (r) => r.beginL),
      levelL('endL', 'End level', (r) => r.endL),
      litreQty('refuel', 'Fuel refilled', 120, (r) => r.refuel, ' L'),
      cost('refuelCost', 'Refilled cost', (r) => r.refuelCost),
      litreQty('consumed', 'Fuel consumed', 120, (r) => r.consumed, ' L'),
      cost('consumedCost', 'Consumed cost', (r) => r.consumedCost),
      // P-0211 / P-0213: Standard consumed = Fuel consumed − theft − idle − high consumption
      litreQty('stdCons', 'Standard consumed', 150, (r) => r.stdCons, ' L'),
      cost('stdConsCost', 'Standard consumed cost', (r) => r.stdConsCost, 180),
      dist1('distance', 'Distance', 110, (r) => r.distance),
      col.text('limits', 'Min / max threshold', 190, (r) => {
        const L = (n: number) => `${litres2(n, 'en-IN')}${unitText(' L')}`;
        return `${L(r.minL)} / ${L(r.maxL)}`;
      }),
      fuelPill('thresholdStatus', 'Threshold status', 150, (r) => r.thresholdStatus),
      qty('kmpl', 'Avg KMPL', 110, (r) => r.kmpl, ''),
      litreQty('theft', 'Theft', 100, (r) => r.theft, ' L'),
      cost('theftCost', 'Theft cost', (r) => r.theftCost),
      litreQty('drainL', 'Drain', 100, (r) => r.drainL, ' L'),
      litreQty('highCons', 'High consumption', 150, (r) => r.highCons, ' L'),
      cost('highConsCost', 'High consumption cost', (r) => r.highConsCost, 180),
      litreQty('idleL', 'Idle consumption', 150, (r) => r.idleL, ' L'),
      cost('idleCost', 'Idle consumption cost', (r) => r.idleCost, 180),
      fuelDay(f),
    ],
  },
  {
    id: 'fuel_consumption_report',
    code: 'FUEL_CONSUMPTION',
    label: 'Fuel Consumption Report',
    icon: 'FileText',
    group: FUEL,
    subtitle: 'Fuel used per vehicle against the Mileage set on the vehicle',
    columns: (f) => [
      // Fuel Reports Format 1 (28 Dec 2026): the sheet's Final column, in its order.
      plateNo(f),
      opName(),
      opContact(),
      tankCap(),
      // the sheet's name (29 Dec 2026): the price per litre in force on the row's day
      price('price', 'Yesterday fuel cost', (r) => r.price),
      litreQty('consumed', 'Fuel consumed', 120, (r) => r.consumed, ' L'),
      cost('consumedCost', 'Consumed cost', (r) => r.consumedCost),
      litreQty('stdCons', 'Standard consumed', 150, (r) => r.stdCons, ' L'), // P-0211
      cost('stdConsCost', 'Standard consumed cost', (r) => r.stdConsCost, 180),
      dist1('distance', 'Distance', 110, (r) => r.distance),
      qty('kmpl', 'Avg KMPL', 110, (r) => r.kmpl, ''),
      litreQty('theft', 'Theft', 100, (r) => r.theft, ' L'),
      cost('theftCost', 'Theft cost', (r) => r.theftCost),
      litreQty('highCons', 'High consumption', 150, (r) => r.highCons, ' L'),
      cost('highConsCost', 'High consumption cost', (r) => r.highConsCost, 180),
      litreQty('idleL', 'Idle consumption', 150, (r) => r.idleL, ' L'),
      cost('idleCost', 'Idle consumption cost', (r) => r.idleCost, 180),
      fuelDay(f),
    ],
  },
  {
    id: 'refuel_report',
    code: 'FUEL_REFUEL',
    label: 'Refuel Report',
    icon: 'Gauge',
    group: FUEL,
    subtitle: 'Every refuel the fuel sensor detected',
    columns: (f) => [
      // Fuel Reports Format 1 (28 Dec 2026): levels in litres; Begin / End level = the day's.
      plateNo(f),
      opName(),
      opContact(),
      tankCap(),
      levelL('beginL', 'Begin level', (r) => r.beginL),
      levelL('beforeL', 'Level before', (r) => r.beforeL),
      litreQty('litres', 'Refilled litres', 130, (r) => r.litres, ' L'),
      cost('cost', 'Refilled cost', (r) => r.cost),
      levelL('afterL', 'Level after', (r) => r.afterL),
      levelL('endL', 'End level', (r) => r.endL),
      fuelStamp(f),
    ],
  },
  {
    id: 'idle_fuel_report',
    code: 'FUEL_IDLE',
    label: 'Idle Fuel Report',
    icon: 'Pause',
    group: FUEL,
    subtitle: 'Fuel burnt while the engine was idling',
    columns: (f) => [
      // Fuel Reports Format 1 (28 Dec 2026): a row per day, so "Date" (a day total has no time).
      plateNo(f),
      opName(),
      opContact(),
      levelL('beginL', 'Begin level', (r) => r.beginL),
      litreQty('idleL', 'Idle fuel consumed', 150, (r) => r.idleL, ' L'),
      cost('idleCost', 'Idle fuel consumed cost', (r) => r.idleCost, 180),
      levelL('endL', 'End level', (r) => r.endL),
      fuelDay(f),
    ],
  },
  {
    id: 'fuel_theft_report',
    code: 'FUEL_THEFT',
    label: 'Fuel Theft Report',
    icon: 'TriangleAlert',
    group: FUEL,
    subtitle: 'Sudden drops in tank level: fuel removed from the tank',
    columns: (f) => [
      // Fuel Reports Format 1 (28 Dec 2026): levels in litres; no Location or Severity column.
      plateNo(f),
      opName(),
      opContact(),
      levelL('beginL', 'Begin level', (r) => r.beginL),
      levelL('beforeL', 'Level before', (r) => r.beforeL),
      levelL('afterL', 'Level after', (r) => r.afterL),
      litreQty('litres', 'Theft litres', 120, (r) => r.litres, ' L'),
      cost('cost', 'Theft cost', (r) => r.cost),
      levelL('endL', 'End level', (r) => r.endL),
      col.text('vehicleStatus', 'Vehicle status', 130, (r) => r.vehicleStatus, words),
      fuelStamp(f),
    ],
  },
  // The Fuel Leakage Report was removed (fuel design of 10 Dec 2026).
  {
    id: 'fuel_drain_report',
    code: 'FUEL_DRAIN',
    label: 'Fuel Drain Report',
    icon: 'Gauge',
    group: FUEL,
    subtitle: 'Vehicles whose tank level stayed flat after falling below the low fuel threshold',
    columns: (f) => [
      // Fuel Reports Format 1 (28 Dec 2026): the sheet's Final column, in its order.
      plateNo(f),
      opName(),
      opContact(),
      tankCap(),
      // the vehicle's Fuel Drain Minimum fuel level (Fuel Configuration), as the alert and the Dashboard
      // (fuel bug sheet row 6): "1 L (1%)", never a fixed 15 %
      levelCell('threshold', 'Assigned drain threshold', 180, (r) => r.thresholdL, (r) => r.thresholdPct, true),
      // the flat level the tank stayed at
      levelL('litres', 'Actual drained level', (r) => r.litres, 160),
      col.at('since', 'Drained from', 120, (r) => r.since, f.time),
      col.at('until', 'Drained until', 120, (r) => r.until, f.time),
      qty('hours', 'Drained duration', 140, (r) => r.hours, ' h'),
      col.at('at', 'Date & time', 190, (r) => r.since, f.stamp),
    ],
  },
  // 15 Dec 2026 (dev/irfan, the developer's request): six more fuel reports, from the same demo fuel
  // data as the reports above (fuelDemo.ts, labelled "Demo data"). Prices: the vehicle's own Cost/Liter,
  // else its region's price in Manage › Fuel Pricing ("—" when neither is set).
  {
    id: 'fuel_cost_report',
    code: 'FUEL_COST',
    label: 'Fuel Cost Report',
    icon: 'Wallet',
    group: FUEL,
    subtitle: 'Cost of the fuel each vehicle used per day, and of the fuel lost to idling and theft',
    columns: (f) => [
      // 22 Dec 2026 (dev/irfan, the developer's request; prompt P-0044): no Group or Total cost
      // column, this order, and Total loss cost = theft cost only.
      // Fuel Reports Format 1 (28 Dec 2026): the sheet's Final column, in its order. Company fuel price
      // = Manage › Fuel Pricing's price (the costs use the vehicle's own price when it has one, as
      // everywhere); Total spent = fuel consumed + theft. P-0199 (30 Dec 2026): no Total spent columns: Fuel consumed
      // holds the theft since P-0198, so they only repeated the Fuel consumed figures.
      plateNo(f),
      opName(),
      opContact(),
      tankCap(),
      price('companyPrice', 'Company fuel price', (r) => r.companyPrice),
      cost('refuelCost', 'Fuel refilled cost', (r) => r.refuelCost, 150),
      cost('fuelCost', 'Fuel consumed cost', (r) => r.fuelCost, 150),
      cost('stdConsCost', 'Standard consumed cost', (r) => r.stdConsCost, 180), // P-0211
      cost('idleCost', 'Idle fuel consumed cost', (r) => r.idleCost, 180),
      cost('theftCost', 'Theft cost', (r) => r.theftCost),
      cost('highConsCost', 'High consumption cost', (r) => r.highConsCost, 180),
      fuelDay(f),
    ],
  },
  {
    id: 'fuel_high_consumption_report',
    code: 'FUEL_HIGH_CONSUMPTION',
    label: 'High Fuel Consumption Report',
    icon: 'TriangleAlert',
    group: FUEL,
    subtitle: 'Days a vehicle used more fuel than its Mileage target allows for the distance driven',
    params: [
      { key: 'minExcess', label: 'Excess at least', type: 'number', unit: '%', placeholder: 'e.g. 10' },
    ],
    columns: (f) => [
      // Fuel Reports Format 1 (28 Dec 2026): the sheet's Final column, in its order. High consumption =
      // the litres over the Mileage target for the distance (the former Excess fuel).
      plateNo(f),
      opName(),
      opContact(),
      tankCap(),
      price('price', 'Yesterday fuel cost per litre', (r) => r.price),
      dist1('distance', 'Distance', 110, (r) => r.distance),
      qty('kmpl', 'Avg KMPL', 110, (r) => r.kmpl, ''),
      litreQty('excess', 'High consumption', 150, (r) => r.excess, ' L'),
      cost('excessCost', 'High consumption cost', (r) => r.excessCost, 180),
      fuelDay(f),
    ],
  },
  // Fuel Level Threshold Report removed 22 Dec 2026 (dev/irfan, the developer's request; prompt P-0043).
  // Fuel Sensor Health Report removed 15 Dec 2026 (dev/irfan, the developer's request).
  {
    id: 'fuel_events_report',
    code: 'FUEL_EVENTS',
    label: 'Fuel Event Log Report',
    icon: 'ClipboardList',
    group: FUEL,
    subtitle:
      'Every fuel event in one list: fuel filling, theft, drain, min and max threshold, and fuel sensor disconnected',
    params: [
      {
        key: 'fuelEvent',
        label: 'Event',
        type: 'select',
        // the alerts' names (fuel bug sheet row 9)
        options: [
          'Fuel Filling',
          'Fuel Theft',
          'Fuel Drain',
          'Fuel Min Threshold',
          'Fuel Max Threshold',
          'Fuel Sensor Disconnected',
        ].map((x) => ({ id: x, label: x })),
      },
    ],
    columns: (f) => [
      // 22 Dec 2026 (prompt P-0044): Operator right after Plate no, no Duration column.
      // Fuel Reports Format 1 (28 Dec 2026): Date & time moved to the end.
      plateNo(f),
      col.text('operator', 'Operator', 150, (r) => r.operator, words),
      // wide enough for the longest event pill, "Fuel Sensor Disconnected" (29 Dec 2026)
      fuelPill('event', 'Event', 220, (r) => r.event),
      litreQty('litres', 'Litres', 100, (r) => r.litres, ' L'),
      litreQty('beforeL', 'Level before (L)', 140, (r) => r.beforeL, ''),
      litreQty('afterL', 'Level after (L)', 130, (r) => r.afterL, ''),
      qty('before', 'Level before (%)', 140, (r) => r.before, ''),
      qty('after', 'Level after (%)', 130, (r) => r.after, ''),
      place('location', 'Location', (r) => r.location),
      fuelStamp(f),
    ],
  },
  // 15 Dec 2026 (dev/irfan, the developer's request): every Add, Edit and Delete of a region price in
  // Manage › Fuel Pricing (and the Fuel Price per Litre pop-up), from the change log kept beside the
  // prices in this browser (shared/fuelPriceLog.ts; rows built in priceLog.ts). Real actions, not demo.
  // Since 22 Dec 2026 (prompt P-0045) also a vehicle's own price changed in the vehicle form
  // (core.user_activity, "Vehicle form" in Changed in, the plate in Vehicle).
  {
    id: 'fuel_price_change_report',
    code: PRICE_LOG_CODE,
    label: 'Fuel Pricing Change Report',
    icon: 'Receipt',
    group: FUEL,
    scope: 'company',
    startQuick: 'Today',
    subtitle: 'Every fuel price added, edited or deleted: what changed, who changed it and when',
    params: [
      {
        key: 'action',
        label: 'Action',
        type: 'select',
        options: ['Added', 'Edited', 'Deleted'].map((a) => ({ id: a, label: a })),
      },
      {
        key: 'source',
        label: 'Changed in',
        type: 'select',
        options: ['Fuel Pricing', 'Fuel price pop-up', 'Vehicle form'].map((a) => ({ id: a, label: a })),
      },
    ],
    // Fuel Reports Format 1 (28 Dec 2026): the sheet's Final column, in its order: old value → new
    // value for the price and the effective date; a vehicle's own price shows its plate as the region.
    // The Action and Changed in conditions stay.
    columns: (f) => {
      const arrow = (a: string | null, b: string | null) => (a && b && a !== b ? `${a} → ${b}` : (b ?? a ?? '—'));
      const money = (n: number | null | undefined) => (n == null ? null : tr('vts-shared', 'fuel.perL', { v: SAR(n) }));
      return [
        col.text(
          'region',
          'Region name',
          180,
          (r) =>
            r.vehicle
              ? `${tx('col', 'Vehicle')} ${r.vehicle}`
              : !r.region
                ? '—'
                : r.oldRegion && r.oldRegion !== r.region
                  ? `${regionLabel(r.oldRegion)} → ${regionLabel(r.region)}`
                  : regionLabel(r.region),
          { strong: true },
        ),
        {
          key: 'rate',
          label: tx('col', 'Price per litre'),
          width: 220,
          value: (r: any) =>
            r.action === 'Deleted'
              ? `${money(r.oldRate) ?? '—'} → —`
              : r.action === 'Added'
                ? (money(r.newRate) ?? '—')
                : arrow(money(r.oldRate), money(r.newRate)),
          sortValue: (r: any) => r.newRate ?? r.oldRate ?? -Infinity,
        } as Column,
        col.text('byName', 'Modified by', 170, (r) => r.byName),
        col.at('at', 'Modified time', 190, (r) => r.at, f.stamp),
        {
          key: 'from',
          label: tx('col', 'Effective from'),
          width: 220,
          value: (r: any) => arrow(r.oldFrom ? f.day(r.oldFrom) : null, r.newFrom ? f.day(r.newFrom) : null),
          sortValue: (r: any) => r.newFrom ?? r.oldFrom ?? '',
        } as Column,
      ];
    },
  },
];

/* ------------------------------------------------------------------ temperature monitoring reports */
// 15 Dec 2026 (dev/azeem): the Temperature Monitoring group. Rows: `tempDemo.ts` (demo, labelled), the
// shared temperature generator of the Dashboard's Temperature tab, so the figures match it.

const TEMP = 'Temperature monitoring';
const TEMP_TONES: Record<string, string> = {
  'In range': 'green',
  'High range': 'red',
  'Low range': 'blue',
  'Reefer off': 'amber',
  'No reading': 'gray',
  On: 'green',
  Off: 'amber',
  Good: 'green',
  Fair: 'amber',
  Poor: 'red',
  'No data': 'gray',
  Online: 'green',
  Gaps: 'amber',
  'Sensor offline': 'red',
  Calibrated: 'green',
  Due: 'amber',
  Excellent: 'green',
  'Very good': 'green',
  'Needs review': 'red',
};
const tempPill = (key: string, label: string, width: number, get: Get<string | null | undefined>) =>
  ({
    key,
    label: tx('col', label),
    width,
    value: (r: Row) => get(r) ?? '',
    render: (r: Row): ReactNode => {
      const v = get(r);
      return v ? <Pill tone={TEMP_TONES[v] ?? 'gray'}>{tx('values', v)}</Pill> : '—';
    },
  }) as Column;
const deg = (key: string, label: string, width: number, get: Get<number | null | undefined>) => qty(key, label, width, get, ' °C');
const tempDay = (f: Formats) => col.day('day', 'Date', 120, (r) => r.day, f);
const profile = () => col.text('profile', 'Cargo profile', 130, (r) => r.profile);
const allowed = () => col.text('range', 'Allowed range', 140, range);

const range = (r: { low?: number | null; high?: number | null }) =>
  r.low == null && r.high == null ? '' : rt('unit.rangeTo', { low: r.low ?? '—', high: r.high ?? '—' });

const TEMP_REPORTS: Report[] = [
  {
    id: 'temperature_report',
    code: 'VEHICLE_TEMPERATURE',
    label: 'Temperature Report',
    icon: 'Thermometer',
    group: TEMP,
    subtitle: 'Lowest, mean and highest temperature of each probe per day, and time out of range',
    columns: (f) => [
      asset(f),
      vehicleType(),
      col.text('sensor', 'Sensor', 110, (r) => r.sensor),
      tempDay(f),
      profile(),
      deg('minTemp', 'Min temp', 110, (r) => r.minTemp),
      deg('meanTemp', 'Mean temp', 110, (r) => r.meanTemp),
      deg('maxTemp', 'Max temp', 110, (r) => r.maxTemp),
      allowed(),
      col.dur('outOfRangeSeconds', 'Time out of range', 140, (r) => r.outOfRangeSeconds),
      col.at('begin', 'Begin date & time', 190, (r) => r.begin, f.stamp),
      col.text('beginLocation', 'Begin location', 200, (r) => r.beginLocation),
      col.at('end', 'End date & time', 190, (r) => r.end, f.stamp),
      col.text('endLocation', 'End location', 200, (r) => r.endLocation),
      group(),
    ],
  },
  {
    id: 'temperature_log_report',
    code: 'TEMP_LOG',
    label: 'Temperature Log Report',
    icon: 'FileText',
    group: TEMP,
    singleDay: true,
    subtitle: 'Every reading of the day (one every 5 minutes): probes, humidity, dew point and reefer',
    columns: (f) => [
      asset(f),
      col.at('at', 'Time', 110, (r) => r.at, f.time),
      profile(),
      deg('probe1', 'Probe 1', 100, (r) => r.probe1),
      col.text('otherProbes', 'Other probes', 150, (r) => r.otherProbes),
      qty('humidity', 'Humidity', 100, (r) => r.humidity, ' %'),
      deg('dew', 'Dew point', 100, (r) => r.dew),
      tempPill('reefer', 'Reefer', 100, (r) => r.reefer),
      tempPill('state', 'Status', 120, (r) => r.state),
      allowed(),
      place('location', 'Location', (r) => r.location),
    ],
  },
  {
    id: 'temperature_excursion_report',
    code: 'TEMP_EXCURSION',
    label: 'Temperature Excursion Report',
    icon: 'TriangleAlert',
    group: TEMP,
    subtitle: 'Every time the cargo went above its maximum or below its minimum temperature',
    columns: (f) => [
      asset(f),
      tempDay(f),
      profile(),
      tempPill('side', 'Excursion', 120, (r) => r.side),
      col.at('start', 'Start time', 110, (r) => r.start, f.time),
      col.at('end', 'End time', 110, (r) => r.end, f.time, 'Ongoing'),
      col.dur('durationSeconds', 'Duration', 110, (r) => r.durationSeconds),
      deg('peak', 'Peak', 100, (r) => r.peak),
      deg('limit', 'Limit', 100, (r) => r.limit),
      deg('overBy', 'Over by', 100, (r) => r.overBy),
      place('location', 'Location', (r) => r.location),
      operator(),
    ],
  },
  {
    id: 'temperature_in_range_report',
    code: 'TEMP_IN_RANGE',
    label: 'Time in Range Report',
    icon: 'Thermometer',
    group: TEMP,
    subtitle: 'Per vehicle and day: how much of the time the cargo stayed at its allowed temperature',
    columns: (f) => [
      asset(f),
      tempDay(f),
      profile(),
      allowed(),
      col.dur('monitoredSeconds', 'Time monitored', 130, (r) => r.monitoredSeconds),
      qty('inRangePct', 'Time in range', 120, (r) => r.inRangePct, ' %'),
      col.dur('aboveSeconds', 'Above max', 110, (r) => r.aboveSeconds),
      col.dur('belowSeconds', 'Below min', 110, (r) => r.belowSeconds),
      col.num('excursions', 'Excursions', 100, (r) => r.excursions),
      tempPill('status', 'Status', 110, (r) => r.status),
      operator(),
    ],
  },
  {
    id: 'humidity_report',
    code: 'TEMP_HUMIDITY',
    label: 'Humidity Report',
    icon: 'Droplets',
    group: TEMP,
    subtitle: 'Lowest, mean and highest humidity per day, time outside the allowed humidity and dew risk',
    columns: (f) => [
      asset(f),
      tempDay(f),
      profile(),
      qty('hMin', 'Min humidity', 120, (r) => r.hMin, ' %'),
      qty('hMean', 'Mean humidity', 120, (r) => r.hMean, ' %'),
      qty('hMax', 'Max humidity', 120, (r) => r.hMax, ' %'),
      col.text('hRange', 'Allowed humidity', 140, (r) => r.hRange),
      qty('hInRangePct', 'Time in range', 120, (r) => r.hInRangePct, ' %'),
      col.dur('hOutSeconds', 'Time out of range', 140, (r) => r.hOutSeconds),
      col.dur('dewRiskSeconds', 'Dew risk time', 120, (r) => r.dewRiskSeconds),
    ],
  },
  {
    id: 'reefer_running_report',
    code: 'REEFER_RUNNING',
    label: 'Reefer Running Report',
    icon: 'Snowflake',
    group: TEMP,
    subtitle: 'Per vehicle and day: reefer running hours and km, the fuel it used and its cost',
    columns: (f) => [
      asset(f),
      tempDay(f),
      profile(),
      col.at('from', 'Running from', 120, (r) => r.from, f.time),
      col.at('to', 'Running to', 120, (r) => r.to, f.time),
      qty('runningH', 'Running hours', 120, (r) => r.runningH, ' h'),
      qty('runningKm', 'Running km', 110, (r) => r.runningKm, ' km'),
      qty('use', 'Reefer fuel use (L/h)', 150, (r) => r.use, ''),
      litreQty('fuelL', 'Fuel used', 110, (r) => r.fuelL, ' L'),
      qty('rate', 'Fuel price (SAR/L)', 140, (r) => r.rate, ''),
      qty('cost', 'Running cost (SAR)', 150, (r) => r.cost, ''),
    ],
  },
  {
    id: 'reefer_off_report',
    code: 'REEFER_OFF',
    label: 'Reefer Off Report',
    icon: 'Power',
    group: TEMP,
    subtitle: 'Every time the reefer was switched off, with the cargo temperature before, during and after',
    columns: (f) => [
      asset(f),
      tempDay(f),
      profile(),
      col.at('start', 'Start time', 110, (r) => r.start, f.time),
      col.at('end', 'End time', 110, (r) => r.end, f.time, 'Ongoing'),
      col.dur('durationSeconds', 'Duration', 110, (r) => r.durationSeconds),
      deg('before', 'Temp before', 110, (r) => r.before),
      deg('peak', 'Highest temp', 110, (r) => r.peak),
      deg('after', 'Temp after', 110, (r) => r.after),
      allowed(),
      place('location', 'Location', (r) => r.location),
      operator(),
    ],
  },
  {
    id: 'temperature_sensor_health_report',
    code: 'TEMP_SENSOR_HEALTH',
    label: 'Temperature Sensor Health Report',
    icon: 'WifiOff',
    group: TEMP,
    subtitle: 'Per sensor and day: readings received, gaps, battery and calibration',
    columns: (f) => [
      asset(f),
      tempDay(f),
      col.text('sensorId', 'Sensor ID', 110, (r) => r.sensorId),
      col.text('sensorModel', 'Sensor model', 190, (r) => r.sensorModel),
      col.num('probes', 'Probes', 80, (r) => r.probes),
      col.num('received', 'Readings received', 140, (r) => r.received),
      col.num('expected', 'Readings expected', 140, (r) => r.expected),
      qty('missingPct', 'Missing', 100, (r) => r.missingPct, ' %'),
      col.num('gaps', 'Gaps', 80, (r) => r.gaps),
      col.dur('longestGapSeconds', 'Longest gap', 110, (r) => r.longestGapSeconds),
      qty('battery', 'Battery', 90, (r) => r.battery, ' %'),
      tempPill('calibration', 'Calibration', 120, (r) => r.calibration),
      tempPill('status', 'Status', 120, (r) => r.status),
    ],
  },
  {
    id: 'operator_temperature_report',
    code: 'TEMP_OPERATOR',
    label: 'Operator Temperature Performance Report',
    icon: 'Trophy',
    group: TEMP,
    subtitle: 'Operators ranked by how long their cargo stayed at its allowed temperature in the period',
    columns: () => [
      col.num('rank', 'Rank', 70, (r) => r.rank),
      { ...col.text('operator', 'Operator', 170, (r) => r.operator), strong: true },
      col.text('tagId', 'Tag ID', 110, (r) => r.tagId),
      col.text('vehicles', 'Vehicles', 170, (r) => r.vehicles),
      col.dur('monitoredSeconds', 'Time monitored', 130, (r) => r.monitoredSeconds),
      col.num('high', 'Above max', 100, (r) => r.high),
      col.num('low', 'Below min', 100, (r) => r.low),
      col.num('reeferOff', 'Reefer off', 100, (r) => r.reeferOff),
      col.dur('reeferSeconds', 'Reefer off time', 130, (r) => r.reeferSeconds),
      col.dur('outSeconds', 'Time out of range', 140, (r) => r.outSeconds),
      qty('inRangePct', 'Time in range', 120, (r) => r.inRangePct, ' %'),
      tempPill('rating', 'Rating', 130, (r) => r.rating),
    ],
  },
];

/** Vehicle alert types offered in the Alert Report's "Alert type" (the original's event types). */
const ALERT_TYPES: [string, string][] = [
  ['MOVEMENT', 'Movement'],
  ['OVERSPEED', 'Overspeed'],
  ['STOP', 'Stop'],
  ['IDLE', 'Idle'],
  ['ENGINE_STATUS', 'Engine status'],
  ['DEVICE_OFFLINE', 'No transmission'],
  ['SEATBELT', 'Seatbelt'],
  ['WOKEUP', 'Woke up'],
  ['DRIFT', 'Drift'],
  ['UNAUTHORIZED_USE', 'Operation time'],
  ['PANIC', 'Panic'],
  ['DEVICE_TAMPER', 'Panel alarm'],
  // ['SOS', 'SOS'] removed: bug #79 (Jameel, 16 Dec 2026), SOS is the Panic alert.
  ['HARSH_ACCELERATION', 'Harsh acceleration'],
  ['HARSH_BRAKING', 'Harsh braking'],
  ['FATIGUE', 'Fatigue'],
  ['MAINTENANCE_DUE', 'Preventive maintenance'],
  ['POWER_CUT', 'Power cut'],
  ['SCHEDULED_MAINTENANCE', 'Scheduled maintenance'],
  ['ANTI_THEFT', 'Anti-theft'],
  ['LOW_BATTERY', 'Low battery'],
  ['BATTERY_DRAIN', 'Battery drain'],
  ['TOWED', 'Towed'],
  ['DOOR_OPEN', 'Door open'],
  ['DOOR_OPEN_BACK', alertNameEn('DOOR_OPEN_BACK')!], // P-0098: "Door back", shared list
  // Temperature Monitoring alerts (Alert Configuration, 15 Dec 2026)
  ['TEMP_HIGH', 'High temperature'],
  ['TEMP_LOW', 'Low temperature'],
  ['TEMP_CAUTION', 'Critical temperature'],
  ['HUMIDITY_HIGH', 'High humidity'],
  ['HUMIDITY_LOW', 'Low humidity'],
  ['DEW_RISK', 'Dew risk'],
  ['REEFER_OFF', 'Reefer off'],
  ['TEMP_SENSOR_OFFLINE', 'Temperature sensor offline'],
  // IT-0088: the fuel design's fuel alerts (Fuel Leakage removed; Fuel High Consumption back 16 Dec 2026).
  ['FUEL_FILL', 'Fuel filling'],
  ['FUEL_THEFT', 'Fuel theft'],
  ['FUEL_DRAIN', 'Fuel drain'],
  ['FUEL_MAX', 'Fuel max threshold'],
  ['FUEL_MIN', 'Fuel min threshold'],
  ['FUEL_HIGH', 'Fuel high consumption'],
  ['FUEL_SENSOR_DISCONNECTED', 'Fuel sensor disconnected'],
];
const alertTypeOptions = ALERT_TYPES.map(([id, label]) => ({ id, label })).sort((a, b) =>
  a.label.localeCompare(b.label),
);

/** Reports whose Quick range has no "Today" (bug sheet Report #20, 15 Dec 2026). Speed and Driver
 *  behaviour pick one day and have no Quick range. */
const NO_TODAY = new Set([
  'VEHICLE_EXECUTIVE_SUMMARY',
  'VEHICLE_STATUS_SUMMARY',
  'VEHICLE_OVERSPEED',
  'VEHICLE_SPEED',
  'VEHICLE_STOP',
  'VEHICLE_ALERT',
  'VEHICLE_MOVEMENT',
  'VEHICLE_ACTIVITY_CONSOLIDATE',
  'VEHICLE_NO_TRANSMISSION',
  'VEHICLE_IDLE_VIOLATION',
  'VEHICLE_CONSOLIDATE_SUMMARY',
  'VEHICLE_ENGINE_HOURS',
  'VEHICLE_DRIVER_BEHAVIOUR',
  'VEHICLE_DAILY_MOVEMENT',
  'VEHICLE_TRIP',
  'VEHICLE_UTILIZATION',
]);

/** All 30 reports, in the original's order and groups. */
export const REPORTS: Report[] = [
  ...COMMON_REPORTS,
  ...VEHICLE_REPORTS.map((r): Report => ({
    ...r,
    group: VEHICLE,
    ...(NO_TODAY.has(r.code) ? { noToday: true } : {}),
    params: r.params?.map((p) =>
      p.key === 'alertType' && !p.options?.length ? { ...p, options: alertTypeOptions } : p,
    ),
  })),
  ...FUEL_REPORTS,
  ...TEMP_REPORTS,
];

/** Starting values of a report's conditions. */
/** The Executive Summary's fuel columns (IT-0088): only with Fuel Monitoring. */
const FUEL_COLUMNS = new Set(['fuelUsed', 'kmpl']);
/** The reports of a Vehicle Solution company without Fuel Monitoring (N005): no Fuel Reports group, no fuel
 *  columns and no fuel alert types. */
const VEHICLE_ONLY_REPORTS: Report[] = REPORTS.filter((r) => r.group !== FUEL).map((r) => ({
  ...r,
  columns: (f: Formats) => r.columns(f).filter((c) => !FUEL_COLUMNS.has(c.key)),
  params: r.params?.map((p) =>
    p.key === 'alertType' && p.options
      ? { ...p, options: p.options.filter((o) => !o.id.startsWith('FUEL_')) }
      : p,
  ),
}));
/** The reports a company sees: every report with Fuel Monitoring, else the vehicle reports only. */
export const reportsFor = (fuel: boolean): Report[] => (fuel ? REPORTS : VEHICLE_ONLY_REPORTS);

export const initialParams = (params?: Param[]) =>
  Object.fromEntries(
    (params ?? []).filter((p) => p.initial !== undefined).map((p) => [p.key, p.initial!]),
  );

/** Only the filled-in conditions. */
export const filledParams = (values: Record<string, string>) =>
  Object.fromEntries(Object.entries(values ?? {}).filter(([, v]) => v.trim() !== ''));

/** Check of one condition (same messages as the original). */
/** The report shows a time of day (a time column) or asks for one (a From / To time condition):
 *  only then does its Report Filters offer the Time format (14 Dec 2026, the developer's rule). */
export const usesTime = (columns: Column[], params: Param[] = []) =>
  columns.some((c) => c.time) || params.some((p) => p.type === 'time');

export function paramError(p: Param, raw: string, all: Record<string, string> = {}): string | null {
  const v = raw.trim();
  const label = paramLabel(p).toLowerCase();
  if (!v && p.pairedWith && (all[p.pairedWith] ?? '').trim()) return rt('check.tooBoth', { label });
  if (!v) return p.required ? rt('check.enter', { label }) : null;
  if (p.type === 'number' && !(Number(v) >= 0)) return rt('check.number');
  if (p.type === 'time' && !/^([01]\d|2[0-3]):[0-5]\d$/.test(v)) return rt('check.time');
  if (p.type === 'select' && p.options && !p.options.some((o) => o.id === v))
    return rt('check.pick');
  return null;
}

/* ------------------------------------------------------------------ shown texts (render time) */

const GROUP_KEYS: Record<string, string> = {
  [COMMON]: 'common',
  [VEHICLE]: 'vehicle',
  [FUEL]: 'fuel',
  [TEMP]: 'temperature',
};
/** A report's name in the language shown (as stored: sentence case). */
export const reportLabel = (r: Report) => rt(`reports.${r.id}.label`, { defaultValue: r.label });
/** A report group's heading in the language shown. */
export const groupLabel = (g: string) =>
  GROUP_KEYS[g] ? rt(`groups.${GROUP_KEYS[g]}`) : g;
/** A condition's label, unit and placeholder in the language shown. */
export const paramLabel = (p: Param) => tx('params', p.label);
export const paramUnit = (p: Param) => (p.unit ? tx('params', p.unit) : '');
export const paramPlaceholder = (p: Param) => (p.placeholder ? tx('params', p.placeholder) : undefined);
/** A condition choice in the language shown (comparisons, modules, actions, alert types). */
export function optionLabel(o: { id: string; label: string }): string {
  const byText = tx('options', o.label);
  if (byText !== o.label) return byText;
  return rt(`alertTypes.${o.id}`, { defaultValue: rt(`codes.${o.id}`, { defaultValue: o.label }) });
}
