// IT-0036. Bulk upload of the Manage page (original `RH`/`jH` for vehicles: check every row, then
// save all or none; `NA`/`qH` for operators, devices and SIM cards: save the valid rows, skip the
// rest, "Download failed rows"). CSV in, same texts, checks and template as the original.
// Saving goes to Neon: vehicles in one transaction, the others row by row through the module's
// own save (modules/source.ts).
import { useRef, useState } from 'react';
import { useNextIds, type Batch } from '@iotify/data';
import { useManageSave } from '../activity';
import { useFleetAssets } from '../../fleet-rows';
import { ErrorState, Icon, Loading, Modal, Table } from '../../smart-track/kit';
import { exportCsv } from '../grid/export';
import { OPERATOR_LISTS, operatorDateFieldErrors } from '../modules/defs';
import { lowerNoun, type ModuleSource, type Values } from '../form/types';
import { Pill } from '../ui';
import { activeLanguage } from '@iotify/ui';
import { t } from '../locales';
import { useNewVehicleAlerts } from '../alerts/vehicleDefaults';

export type Fail = (key: string, message: string) => void;
interface BulkColumn {
  key: string;
  label: string;
  required?: boolean;
  hint?: string;
}
export interface BulkConfig {
  plural: string;
  noun: string;
  /** true = valid rows are saved and the rest skipped; false = all or none. */
  partial: boolean;
  maxRows?: number;
  /** Columns left out of the "Download failed rows" file (passwords). */
  secret?: string[];
  columns: BulkColumn[];
  /** Checks one row and turns it into the module's form values. */
  toValues: (cells: Record<string, string>, fail: Fail) => Values;
  /** The form's own checks on a row (duplicates, formats, dates: bug sheet #48), by form field. */
  check?: (v: Values) => Record<string, string>;
  /** Form field → column key, where they differ. */
  columnOf?: Record<string, string>;
  /** Columns that must not repeat inside the file (besides the first required one). */
  unique?: string[];
}

/** Help and error texts are read at render time (the language can change). */
const dateHint = () => t('bulk.hint.date');
const statusHint = () => t('bulk.hint.status');
/** English values (lists, makers) inside an Arabic sentence keep their own order (bidi isolate). */
const iso = (s: string) => (activeLanguage() === 'ar' ? `\u2068${s}\u2069` : s);
const MAX_ROWS = 1000;
/** Ownership column (core change request 025): empty = the company's own. */
function ownership(v: string, own: string, fail: Fail) {
  const s = (v ?? '').trim().toLowerCase();
  if (!s || s === own.toLowerCase()) return own;
  if (s === 'assigned by partner') return 'Assigned by partner';
  fail('ownership', t('bulk.err.oneOf', { list: iso(own + ', Assigned by partner') }));
  return own;
}

const SHOWN = 200;
const REMINDERS = [
  { id: '1-weekbefore', label: '1 week before' },
  { id: '2-weekbefore', label: '2 weeks before' },
  { id: '1-monthbefore', label: '1 month before' },
  { id: '2-monthbefore', label: '2 months before' },
];
const REMINDER_LIST = REMINDERS.map((r) => r.label).join(', ');
const PHONE = /^\+?[0-9()-]{6,30}$/;
const FUELS = ['PETROL', 'DIESEL', 'CNG', 'LPG', 'ELECTRIC', 'HYBRID'];

/** CSV with quotes, comma or semicolon (original `pD` / `hD`). */
function parseCsv(text: string): string[][] {
  const src = text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
  const first = src.split(/\r?\n/, 1)[0] ?? '';
  const sep = (first.match(/;/g)?.length ?? 0) > (first.match(/,/g)?.length ?? 0) ? ';' : ',';
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  const end = () => {
    row.push(cell);
    if (row.some((c) => c.trim() !== '')) rows.push(row);
    row = [];
    cell = '';
  };
  for (let i = 0; i < src.length; i++) {
    const ch = src[i]!;
    if (quoted) {
      if (ch === '"' && src[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"' && cell === '') quoted = true;
    else if (ch === sep) {
      row.push(cell);
      cell = '';
    } else if (ch === '\n') end();
    else if (ch !== '\r') cell += ch;
  }
  end();
  return rows;
}
const pad = (n: number) => String(n).padStart(2, '0');
function date(v: string, key: string, fail: Fail): string {
  if (!v) return '';
  const iso = v.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  const eu = v.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/);
  const [y, m, d] = iso ? [iso[1], iso[2], iso[3]] : eu ? [eu[3], eu[2], eu[1]] : [];
  const dt = y ? new Date(Date.UTC(Number(y), Number(m) - 1, Number(d))) : null;
  if (
    !dt ||
    dt.getUTCFullYear() !== Number(y) ||
    dt.getUTCMonth() !== Number(m) - 1 ||
    dt.getUTCDate() !== Number(d)
  ) {
    fail(key, t('bulk.err.date'));
    return '';
  }
  return `${y}-${pad(Number(m))}-${pad(Number(d))}`;
}
function oneOf(v: string, list: string[], key: string, fail: Fail) {
  if (!v) return undefined;
  const hit = list.find((x) => x.toLowerCase() === v.toLowerCase());
  if (!hit) fail(key, t('bulk.err.oneOf', { list: iso(list.join(', ')) }));
  return hit;
}
function number(v: string, key: string, fail: Fail, whole = false) {
  if (!v) return '';
  const n = Number(v.replace(/\s/g, '').replace(',', '.'));
  if (!Number.isFinite(n) || (whole && !Number.isInteger(n))) {
    fail(key, whole ? t('bulk.err.wholeNumber') : t('bulk.err.number'));
    return '';
  }
  return String(n);
}

const vehiclesConfig = (source: ModuleSource): BulkConfig => ({
  check: (v) => source.check?.('vehicle', null, v) ?? {},
  columnOf: { callSign: 'name', odometer: 'odometerKm' },
  plural: t('bulk.plural.vehicles'),
  noun: 'vehicle',
  partial: false,
  columns: [
    { key: 'plateNo', label: 'Plate number', required: true },
    // Optional (P-0093): an empty cell, or a file without the column, saves the plate as the name.
    { key: 'name', label: 'Call sign' },
    { key: 'make', label: 'Make' },
    { key: 'model', label: 'Model' },
    { key: 'year', label: 'Year' },
    { key: 'odometerKm', label: 'Odometer (km)' },
    { key: 'fuelType', label: 'Type of fuel' },
  ],
  toValues(c, fail) {
    const fuel = c.fuelType!.toUpperCase();
    if (fuel && !FUELS.includes(fuel))
      fail('fuelType', t('bulk.err.oneOf', { list: iso(FUELS.join(', ')) }));
    if (!c.plateNo) fail('plateNo', t('bulk.err.required'));
    return {
      plateNo: c.plateNo,
      callSign: c.name,
      make: c.make,
      model: c.model,
      year: inRange(
        number(c.year!, 'year', fail, true),
        1950,
        new Date().getFullYear() + 1,
        'year',
        fail,
      ),
      odometer: inRange(number(c.odometerKm!, 'odometerKm', fail), 0, 9_999_999, 'odometerKm', fail),
      fuelType: fuel ? fuel[0] + fuel.slice(1).toLowerCase() : '',
    };
  },
});
/** A number within the range the database allows (bug sheet #48). */
function inRange(v: string, min: number, max: number, key: string, fail: Fail) {
  if (v !== '' && (Number(v) < min || Number(v) > max)) fail(key, t('bulk.err.range', { min, max }));
  return v;
}

const operatorsConfig = (source: ModuleSource): BulkConfig => ({
  // Same checks as the form: Tag Id not used yet, name, phone, postal code, dates (bug sheet #48).
  check: (v) => source.check?.('operator', null, v) ?? {},
  unique: ['tagId'],
  plural: t('bulk.plural.operators'),
  noun: 'operator',
  partial: true,
  columns: [
    { key: 'name', label: 'Operator name', required: true },
    // Required (P-0079).
    { key: 'tagId', label: 'Tag ID', required: true, hint: t('bulk.hint.tagId') },
    { key: 'designation', label: 'Designation', hint: OPERATOR_LISTS.designations.join(', ') },
    { key: 'email', label: 'Email address' },
    { key: 'contactNo', label: 'Contact no', required: true, hint: t('bulk.hint.contactNo') },
    { key: 'emergencyContact', label: 'Emergency contact no' },
    { key: 'address1', label: 'Address line 1', required: true },
    { key: 'address2', label: 'Address line 2' },
    { key: 'city', label: 'City', required: true },
    { key: 'state', label: 'State', required: true },
    { key: 'country', label: 'Country', required: true, hint: OPERATOR_LISTS.countries.join(', ') },
    { key: 'postalCode', label: 'Postal/PIN code', required: true },
    { key: 'branchLocation', label: 'Branch location' },
    { key: 'dob', label: 'Date of birth', hint: dateHint() },
    { key: 'doj', label: 'Date of joining', hint: dateHint() },
    { key: 'dol', label: 'Date of leaving', hint: dateHint() },
    { key: 'insuranceNo', label: 'Insurance number' },
    { key: 'licenseNo', label: 'License number' },
    {
      key: 'licenseCategory',
      label: 'License category',
      hint: OPERATOR_LISTS.licenseCategories.join(', '),
    },
    { key: 'licenseExpiry', label: 'License expiry date', hint: dateHint() },
    { key: 'status', label: 'Status', hint: statusHint() },
  ],
  toValues(c, fail) {
    const phone = (k: string) => {
      if (c[k] && !PHONE.test(c[k]!.replace(/\s+/g, '')))
        fail(k, t('bulk.err.phone'));
      return c[k];
    };
    for (const k of ['name', 'tagId', 'contactNo', 'address1', 'city', 'state', 'country', 'postalCode'])
      if (!c[k]) fail(k, t('bulk.err.required'));
    if (c.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c.email))
      fail('email', t('bulk.err.email'));
    const dates = {
      dob: date(c.dob!, 'dob', fail),
      doj: date(c.doj!, 'doj', fail),
      dol: date(c.dol!, 'dol', fail),
    };
    Object.entries(operatorDateFieldErrors(dates)).forEach(([key, m]) =>
      fail(key, m.replace(/^Date of \w+ /, '').replace(/\.$/, '')),
    );
    return {
      ...c,
      ...dates,
      designation: oneOf(c.designation!, OPERATOR_LISTS.designations, 'designation', fail) ?? '',
      contactNo: phone('contactNo'),
      emergencyContact: phone('emergencyContact'),
      country: oneOf(c.country!, OPERATOR_LISTS.countries, 'country', fail) ?? '',
      licenseCategory:
        oneOf(c.licenseCategory!, OPERATOR_LISTS.licenseCategories, 'licenseCategory', fail) ?? '',
      licenseExpiry: date(c.licenseExpiry!, 'licenseExpiry', fail),
      status: oneOf(c.status!, ['Active', 'Inactive'], 'status', fail) ?? 'Active',
      documents: [],
    };
  },
});

function reminder(v: string, fail: Fail) {
  const s = v.toLowerCase();
  if (!s) return '';
  const r = REMINDERS.find((x) => x.label.toLowerCase() === s || x.id === s);
  if (!r) fail('expiryReminder', t('bulk.err.oneOf', { list: iso(REMINDER_LIST) }));
  return r?.id ?? '';
}

function devicesConfig(source: ModuleSource): BulkConfig {
  return {
    plural: t('bulk.plural.devices'),
    noun: 'device',
    partial: true,
    columns: [
      { key: 'deviceName', label: 'Device name', hint: t('bulk.hint.deviceName') },
      { key: 'ownership', label: 'Ownership', hint: t('bulk.hint.ownDevice') },
      {
        key: 'imei',
        label: 'IMEI no',
        required: true,
        hint: t('bulk.hint.imei'),
      },
      { key: 'serialNo', label: 'Serial number' },
      {
        key: 'simNumber',
        label: 'SIM card number',
        hint: t('bulk.hint.simNumber'),
      },
      {
        key: 'protocol',
        label: 'Manufacturer name',
        required: true,
        hint: t('bulk.hint.protocol'),
      },
      { key: 'model', label: 'Model', required: true, hint: t('bulk.hint.model') },
      { key: 'purchaseDate', label: 'Date of purchase', hint: dateHint() },
      { key: 'warrantyExpiry', label: 'Warranty expiry date', hint: dateHint() },
      { key: 'extendedWarranty', label: 'Extended warranty date', hint: dateHint() },
      { key: 'expiryReminder', label: 'Expiry reminder', hint: REMINDER_LIST },
      { key: 'status', label: 'Status', hint: statusHint() },
    ],
    toValues(c, fail) {
      const imei = c.imei!.replace(/\s/g, '').toUpperCase();
      if (!imei) fail('imei', t('bulk.err.required'));
      else if (!/^[0-9A-Z]{8,20}$/.test(imei)) fail('imei', t('bulk.err.imeiFormat'));
      else if (source.rows('device').rows.some((r) => String(r.imei).toUpperCase() === imei))
        fail('imei', t('bulk.err.imeiTaken'));
      const sim = c.simNumber!.replace(/[\s()-]/g, '');
      let simId = '';
      if (sim && !/^\+?\d{6,22}$/.test(sim))
        fail('simNumber', t('bulk.err.simFormat'));
      else if (sim) {
        const all = source.rows('sim').rows;
        const hit = all.find(
          (r) =>
            String(r.simNo).replace(/[\s()-]/g, '') === sim ||
            String(source.get('sim', r.id).serialNo) === sim,
        );
        if (!hit) fail('simNumber', t('bulk.err.simMissing'));
        else if (hit.imei) fail('simNumber', t('bulk.err.simInDevice'));
        else simId = hit.id;
      }
      const lists = source.options('device');
      const maker = lists.manufacturers?.find(
        (m) => m.label.toLowerCase() === c.protocol!.toLowerCase(),
      )?.id;
      if (!c.protocol) fail('protocol', t('bulk.err.required'));
      else if (!maker)
        fail(
          'protocol',
          t('bulk.err.oneOf', {
            list: iso((lists.manufacturers ?? []).map((m) => m.label).join(', ')),
          }),
        );
      const model = lists.deviceModels?.find(
        (m) => m.parent === maker && m.label.toLowerCase() === c.model!.toLowerCase(),
      )?.id;
      if (!c.model) fail('model', t('bulk.err.required'));
      else if (maker && !model) fail('model', t('bulk.err.notModelOf', { maker: iso(maker) }));
      return {
        ownership: ownership(c.ownership!, 'Own device', fail),
        deviceType: 'Primary Device',
        deviceName: c.deviceName,
        imei,
        serialNo: c.serialNo,
        simNo: simId,
        manufacturer: maker ?? '',
        model: model ?? '',
        purchaseDate: date(c.purchaseDate!, 'purchaseDate', fail),
        warrantyExpiry: date(c.warrantyExpiry!, 'warrantyExpiry', fail),
        extendedWarranty: date(c.extendedWarranty!, 'extendedWarranty', fail),
        expiryReminder: reminder(c.expiryReminder!, fail),
        status: oneOf(c.status!, ['Active', 'Inactive'], 'status', fail) ?? 'Active',
        additionalDevices: [],
      };
    },
  };
}

function simsConfig(source: ModuleSource): BulkConfig {
  const clean = (s: string) => s.replace(/[\s()-]/g, '');
  return {
    plural: t('bulk.plural.sims'),
    noun: 'SIM card',
    partial: true,
    columns: [
      {
        key: 'msisdn',
        label: 'SIM card no',
        required: true,
        hint: t('bulk.hint.msisdn'),
      },
      { key: 'ownership', label: 'Ownership', hint: t('bulk.hint.ownSim') },
      {
        key: 'iccid',
        label: 'Serial number',
        required: true,
        hint: t('bulk.hint.iccid'),
      },
      { key: 'pinCode', label: 'PIN code', hint: t('bulk.hint.pin') },
      { key: 'pukCode', label: 'PUK code', hint: t('bulk.hint.puk') },
      { key: 'supportNo', label: 'Support number', hint: t('bulk.hint.supportNo') },
      { key: 'provider', label: 'Provider', required: true, hint: t('bulk.hint.provider') },
      { key: 'plan', label: 'Plan', required: true },
      { key: 'purchaseDate', label: 'Date of purchase', hint: dateHint() },
      { key: 'subscriptionDate', label: 'Subscription date', hint: dateHint() },
      {
        key: 'expiryReminder',
        label: 'Expiry reminder',
        hint: t('bulk.hint.simReminder', { list: iso(REMINDER_LIST) }),
      },
      { key: 'status', label: 'Status', hint: statusHint() },
    ],
    toValues(c, fail) {
      const msisdn = clean(c.msisdn!);
      if (!msisdn) fail('msisdn', t('bulk.err.required'));
      else if (!/^\+?\d{6,15}$/.test(msisdn)) fail('msisdn', t('bulk.err.msisdnFormat'));
      else if (source.rows('sim').rows.some((r) => clean(String(r.simNo)) === msisdn))
        fail('msisdn', t('bulk.err.msisdnTaken'));
      const iccid = clean(c.iccid!);
      if (!iccid) fail('iccid', t('bulk.err.required'));
      else if (!/^\d{18,22}$/.test(iccid)) fail('iccid', t('bulk.err.iccidFormat'));
      const pin = clean(c.pinCode!);
      if (pin && !/^\d{4,8}$/.test(pin)) fail('pinCode', t('bulk.err.pinFormat'));
      const puk = clean(c.pukCode!);
      if (puk && !/^\d{4,16}$/.test(puk)) fail('pukCode', t('bulk.err.pukFormat'));
      if (!c.provider) fail('provider', t('bulk.err.required'));
      if (!c.plan) fail('plan', t('bulk.err.required'));
      const reminders = new Set<string>();
      for (const part of c.expiryReminder!.split(/[,;]/)) {
        const s = part.trim().toLowerCase();
        if (!s) continue;
        const r = REMINDERS.find((x) => x.label.toLowerCase() === s || x.id === s);
        if (r) reminders.add(r.id);
        else fail('expiryReminder', t('bulk.err.reminders', { list: iso(REMINDER_LIST) }));
      }
      return {
        ownership: ownership(c.ownership!, 'Own SIM', fail),
        simNo: msisdn,
        serialNo: iccid,
        pinCode: pin,
        pukCode: puk,
        supportNo: c.supportNo,
        provider: c.provider,
        plan: c.plan,
        purchaseDate: date(c.purchaseDate!, 'purchaseDate', fail),
        subscriptionDate: date(c.subscriptionDate!, 'subscriptionDate', fail),
        expiryReminder: REMINDERS.map((r) => r.id).filter((r) => reminders.has(r)),
        status: oneOf(c.status!, ['Active', 'Inactive'], 'status', fail) ?? 'Active',
      };
    },
  };
}

interface Parsed {
  row: number;
  cells: Record<string, string>;
  values: Values;
  errors: Record<string, string>;
  saved: boolean;
}
function readFile(
  text: string,
  cfg: BulkConfig,
): { rows: Parsed[]; problem: string | null; ignored: string[] } {
  const none = (problem: string) => ({ rows: [], problem, ignored: [] });
  const [head, ...body] = parseCsv(text);
  if (!head) return none(t('bulk.file.empty'));
  const names = head.map((h) => h.trim().replace(/\*$/, '').trim().toLowerCase());
  const at = cfg.columns.map((c) =>
    names.findIndex((n) => n === c.label.toLowerCase() || n === c.key.toLowerCase()),
  );
  const missing = cfg.columns.filter((c, i) => c.required && at[i]! < 0).map((c) => c.label);
  if (missing.length)
    return none(
      t(missing.length > 1 ? 'bulk.file.missingMany' : 'bulk.file.missingOne', {
        list: iso(missing.join(', ')),
      }),
    );
  if (!body.length) return none(t('bulk.file.noRows'));
  const tooMany = cfg.partial ? 'bulk.file.tooManyUpload' : 'bulk.file.tooManyImport';
  if (body.length > MAX_ROWS) return none(t(tooMany, { n: body.length, max: MAX_ROWS }));
  if (cfg.maxRows && body.length > cfg.maxRows)
    return none(t(tooMany, { n: body.length, max: cfg.maxRows }));
  const errorsCol = names.indexOf('upload errors');
  const rows = body.map((r, i) => {
    const cells: Record<string, string> = {};
    cfg.columns.forEach((c, j) => (cells[c.key] = at[j]! >= 0 ? (r[at[j]!] ?? '').trim() : ''));
    const errors: Record<string, string> = {};
    const values = cfg.toValues(cells, (k, m) => (errors[k] ??= m));
    for (const [k, m] of Object.entries(cfg.check?.(values) ?? {})) {
      const col = cfg.columnOf?.[k] ?? k;
      if (cfg.columns.some((c) => c.key === col)) errors[col] ??= m;
    }
    return { row: i + 1, cells, values, errors, saved: false };
  });
  // Duplicates inside the file itself.
  const firstKey = cfg.columns.find((c) => c.required)!.key;
  for (const key of [firstKey, ...(cfg.unique ?? [])]) {
    const seen = new Map<string, number>();
    rows.forEach((r) => {
      const k = (r.cells[key] ?? '').replace(/\s+/g, '').toLowerCase();
      if (!k) return;
      if (seen.has(k)) r.errors[key] ??= t('bulk.err.alsoOnRow', { row: seen.get(k) });
      else seen.set(k, r.row);
    });
  }
  const ignored = head.filter((h, i) => h.trim() && !at.includes(i) && i !== errorsCol);
  return { rows, problem: null, ignored };
}
const hasErrors = (r: Parsed) => Object.keys(r.errors).length > 0;
const columnName = (cfg: BulkConfig, k: string) =>
  k === 'row' ? t('bulk.wholeRow') : (cfg.columns.find((c) => c.key === k)?.label ?? k);
const template = (cfg: BulkConfig) =>
  exportCsv(
    t('bulk.file.template', { plural: cfg.plural }),
    cfg.columns.map((c) => ({ label: c.required ? `${c.label} *` : c.label, value: () => '' })),
    [],
  );

/* ------------------------------------------------------------------ button */

export function BulkUploadButton({
  module,
  companyId,
  source,
  onDone,
}: {
  module: string;
  companyId: string;
  source: ModuleSource;
  onDone: (n: number, noun: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const cfg =
    module === 'vehicle'
      ? vehiclesConfig(source)
      : module === 'operator'
        ? operatorsConfig(source)
        : module === 'device'
          ? devicesConfig(source)
          : module === 'sim'
            ? simsConfig(source)
            : null;
  if (!cfg) return null;
  const label = t('bulk.button', { plural: lowerNoun(cfg.plural) });
  const done = (n: number) => {
    setOpen(false);
    onDone(n, cfg.noun);
  };
  return (
    <>
      <button
        type="button"
        className="td-manage__icon"
        title={label}
        aria-label={label}
        onClick={() => setOpen(true)}
      >
        <Icon name="BulkUpload" size={17} />
      </button>
      {open &&
        (cfg.partial ? (
          <PartialImport
            cfg={cfg}
            save={(v) => source.save(module, null, v)}
            onClose={() => setOpen(false)}
            onDone={done}
          />
        ) : (
          <VehicleImport
            cfg={cfg}
            companyId={companyId}
            onClose={() => setOpen(false)}
            onDone={done}
          />
        ))}
    </>
  );
}

function FilePicker({
  name,
  busy,
  onFile,
  onTemplate,
}: {
  name: string | null;
  busy: boolean;
  onFile: (f?: File) => void;
  onTemplate: () => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
      <button type="button" className="td-btn td-btn--ghost" onClick={onTemplate}>
        <Icon name="Download" size={16} />
        {t('bulk.downloadTemplate')}
      </button>
      <button
        type="button"
        className="td-btn td-btn--primary"
        onClick={() => input.current?.click()}
        disabled={busy || !!name}
        title={name ? t('bulk.chooseTitle') : undefined}
      >
        <Icon name="FileText" size={16} />
        {t('bulk.chooseCsv')}
      </button>
      {name && (
        <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
          <span className="td-mg__text">{name}</span>
          <button
            type="button"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              width: 18,
              height: 18,
              padding: 0,
              border: 'none',
              borderRadius: 3,
              background: 'transparent',
              color: 'var(--muted)',
              cursor: 'pointer',
              flexShrink: 0,
            }}
            aria-label={t('bulk.clearFile')}
            title={t('bulk.clearFile')}
            disabled={busy}
            onClick={() => onFile(undefined)}
          >
            <Icon name="X" size={12} />
          </button>
        </span>
      )}
      <input
        ref={input}
        type="file"
        accept=".csv,text/csv"
        hidden
        onChange={(e) => {
          onFile(e.target.files?.[0]);
          e.target.value = '';
        }}
      />
    </div>
  );
}
function Note({
  error,
  icon,
  children,
}: {
  error?: boolean;
  icon: string;
  children: React.ReactNode;
}) {
  return (
    <p
      className={error ? 'gp-state is-error' : 'gp-state'}
      role={error ? 'alert' : undefined}
      style={{ margin: 0 }}
    >
      <Icon name={icon} size={16} />
      {children}
    </p>
  );
}

/** Vehicles: all rows checked, then all saved in one transaction or none (original `jH`). */
function VehicleImport({
  cfg,
  companyId,
  onClose,
  onDone,
}: {
  cfg: BulkConfig;
  companyId: string;
  onClose: () => void;
  onDone: (n: number) => void;
}) {
  const assets = useFleetAssets(companyId);
  const save = useManageSave(companyId, 'list');
  // The platform's global default alerts for every new vehicle (12 Dec 2026).
  const newVehicleAlerts = useNewVehicleAlerts(companyId);
  const nextIds = useNextIds();
  const [name, setName] = useState<string | null>(null);
  const [rows, setRows] = useState<Parsed[]>([]);
  const [problem, setProblem] = useState<string | null>(null);
  const [ignored, setIgnored] = useState<string[]>([]);
  const [result, setResult] = useState<{ total: number; valid: number; errors: Parsed[] } | null>(
    null,
  );
  const [busy, setBusy] = useState<'VALIDATE' | 'COMMIT' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const pick = async (f?: File) => {
    if (!f) {
      setName(null);
      setRows([]);
      setProblem(null);
      setIgnored([]);
      setResult(null);
      setError(null);
      return;
    }
    setName(f.name);
    setResult(null);
    setError(null);
    setBusy('VALIDATE');
    const r = readFile(await f.text(), cfg);
    const taken = new Set((assets.data ?? []).map((a) => (a.plate_serial ?? '').toLowerCase()));
    r.rows.forEach((x) => {
      if (taken.has(String(x.values.plateNo).toLowerCase()))
        x.errors.plateNo ??= t('bulk.err.inFleet');
    });
    setRows(r.rows);
    setProblem(r.problem);
    setIgnored(r.ignored);
    if (!r.problem) {
      const bad = r.rows.filter(hasErrors);
      setResult({ total: r.rows.length, valid: r.rows.length - bad.length, errors: bad });
    }
    setBusy(null);
  };
  const commit = async () => {
    setBusy('COMMIT');
    setError(null);
    const now = new Date().toISOString();
    // New vehicles get their ids from core.tracked_asset's sequence.
    let ids: number[];
    try {
      ids = rows.length ? await nextIds('tracked_asset', rows.length) : [];
    } catch (e) {
      setError((e as Error).message);
      setBusy(null);
      return;
    }
    const items = rows.map((r, i) => ({ id: ids[i]!, v: r.values }));
    const batch: Batch = {
      upserts: [
        {
          table: 'tracked_asset',
          rows: items.map(({ id, v }) => ({
            id,
            public_id: crypto.randomUUID(),
            company_id: Number(companyId),
            asset_type: 'VEHICLE',
            asset_type_id: 'AT1',
            name: String(v.callSign || v.plateNo),
            code: String(v.plateNo),
            status: 'ACTIVE' as const,
            updated_at: now,
          })),
        },
        {
          table: 'vehicle_details',
          rows: items.map(({ id, v }) => ({
            asset_id: id,
            make: v.make || null,
            model: v.model || null,
            year: v.year ? Number(v.year) : null,
            odometer_km: v.odometer ? Number(v.odometer) : 0,
            fuel_type: v.fuelType || null,
          })),
        },
      ],
    };
    // Each new vehicle gets the global default alerts in the same transaction (bulk rows have
    // no fuel sensor settings, so fuel alerts are left out).
    const defs = await Promise.all(items.map(({ id }) => newVehicleAlerts.rowsFor(id)));
    const configs = defs.flatMap((d) => d.configs);
    if (configs.length)
      batch.upserts!.push(
        { table: 'alert_configs', rows: configs as never[] },
        { table: 'rule_settings', rows: defs.flatMap((d) => d.settings) as never[] },
      );
    try {
      await save.mutateAsync(batch);
      onDone(items.length);
    } catch (e) {
      setError(e instanceof Error ? e.message : t('bulk.err.requestFailed'));
    } finally {
      setBusy(null);
    }
  };
  const problems = (result?.errors ?? []).flatMap((r) =>
    Object.entries(r.errors).map(([k, m]) => ({
      id: `${r.row}:${k}`,
      line: r.row + 1,
      column: columnName(cfg, k),
      message: m,
    })),
  );
  const ready = !!result && !result.errors.length && result.valid > 0;
  return (
    <Modal
      title={t('bulk.importTitle', { plural: cfg.plural })}
      onClose={busy ? () => {} : onClose}
      width={720}
      footer={
        <>
          <button
            type="button"
            className="td-btn td-btn--ghost"
            onClick={onClose}
            disabled={!!busy}
          >
            {t('bulk.cancel')}
          </button>
          <button
            type="button"
            className="td-btn td-btn--primary"
            disabled={!ready || !!busy}
            onClick={() => void commit()}
          >
            {busy === 'COMMIT'
              ? t('bulk.importing')
              : ready
                ? t('bulk.importN', { n: result!.valid, plural: lowerNoun(cfg.plural) })
                : t('bulk.import')}
          </button>
        </>
      }
    >
      <div className="gp-stack">
        <p style={{ margin: 0 }}>
          {t('bulk.vehicleIntro')}
        </p>
        <FilePicker
          name={name}
          busy={!!busy}
          onFile={(f) => void pick(f)}
          onTemplate={() => template(cfg)}
        />
        {problem && (
          <p className="gp-state is-error" role="alert">
            <Icon name="CircleAlert" size={16} />
            {problem}
          </p>
        )}
        {ignored.length > 0 && (
          <Note icon="Info">{t('bulk.unknownColumns', { list: iso(ignored.join(', ')) })}</Note>
        )}
        {busy === 'VALIDATE' && <Loading label={t('bulk.checking', { n: rows.length })} />}
        {error && <ErrorState message={error} />}
        {result && !busy && (
          <>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <Pill tone="gray">{t('bulk.rows', { n: result.total })}</Pill>
              <Pill tone="green">{t('bulk.ready', { n: result.valid })}</Pill>
              {result.errors.length > 0 && (
                <Pill tone="red">{t('bulk.withErrors', { n: result.errors.length })}</Pill>
              )}
            </div>
            {result.errors.length > 0 ? (
              <>
                <Note error icon="CircleAlert">
                  {t('bulk.fixRows')}
                </Note>
                <Table
                  rowKey={(r) => r.id}
                  rows={problems.slice(0, SHOWN)}
                  columns={[
                    { key: 'line', header: t('bulk.col.line'), width: 70, render: (r) => r.line },
                    { key: 'column', header: t('bulk.col.column'), width: 160, render: (r) => <bdi>{r.column}</bdi> },
                    { key: 'message', header: t('bulk.col.problem'), render: (r) => r.message },
                  ]}
                />
                {problems.length > SHOWN && (
                  <small>{t('bulk.firstShown', { shown: SHOWN, total: problems.length })}</small>
                )}
              </>
            ) : (
              <Note icon="CircleCheck">{t('bulk.allValid')}</Note>
            )}
          </>
        )}
      </div>
    </Modal>
  );
}

/** Operators, devices, SIM cards: valid rows saved, the rest skipped (original `qH`). */
export function PartialImport({
  cfg,
  save,
  onClose,
  onDone,
}: {
  cfg: BulkConfig;
  save: (v: Values) => Promise<unknown>;
  onClose: () => void;
  onDone: (n: number) => void;
}) {
  const [name, setName] = useState<string | null>(null);
  const [rows, setRows] = useState<Parsed[]>([]);
  const [checked, setChecked] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [ignored, setIgnored] = useState<string[]>([]);
  const [busy, setBusy] = useState<'VALIDATE' | 'COMMIT' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [imported, setImported] = useState(0);
  const pending = rows.filter((r) => !r.saved && !hasErrors(r));
  const failed = rows.filter(hasErrors);
  const savedCount = rows.filter((r) => r.saved).length;
  const close = () => (imported > 0 ? onDone(imported) : onClose());
  const problems = failed.flatMap((r) =>
    Object.entries(r.errors).map(([k, m]) => ({
      id: `${r.row}:${k}`,
      row: r.row,
      column: columnName(cfg, k),
      message: m,
    })),
  );
  const pick = async (f?: File) => {
    if (!f) {
      setName(null);
      setRows([]);
      setChecked(false);
      setProblem(null);
      setIgnored([]);
      setError(null);
      return;
    }
    setName(f.name);
    setChecked(false);
    setError(null);
    const r = readFile(await f.text(), cfg);
    setRows(r.rows);
    setProblem(r.problem);
    setIgnored(r.ignored);
    if (!r.problem) setChecked(true);
  };
  const commit = async () => {
    setBusy('COMMIT');
    setError(null);
    const next = rows.map((r) => ({ ...r, errors: { ...r.errors } }));
    let n = 0;
    for (const r of next) {
      if (r.saved || hasErrors(r)) continue;
      try {
        await save(r.values);
        r.saved = true;
        n++;
      } catch (e) {
        r.errors.row = e instanceof Error ? e.message : t('bulk.err.requestFailed');
      }
    }
    setRows(next);
    const total = imported + n;
    setImported(total);
    setBusy(null);
    if (n > 0 && !next.some(hasErrors)) onDone(total);
  };
  const downloadFailed = () =>
    exportCsv(
      t('bulk.file.failed', { plural: cfg.plural }),
      [
        ...cfg.columns.map((c) => ({
          label: c.required ? `${c.label} *` : c.label,
          value: (r: Parsed) => (cfg.secret?.includes(c.key) ? '' : (r.cells[c.key] ?? '')),
        })),
        {
          label: 'Upload errors',
          value: (r: Parsed) =>
            Object.entries(r.errors)
              .map(([k, m]) => `${columnName(cfg, k)}: ${m}`)
              .join('; '),
        },
      ],
      failed,
    );
  return (
    <Modal
      title={t('bulk.bulkTitle', { plural: cfg.plural })}
      onClose={busy ? () => {} : close}
      width={760}
      footer={
        <>
          <button type="button" className="td-btn td-btn--ghost" onClick={close} disabled={!!busy}>
            {imported > 0 ? t('bulk.close') : t('bulk.cancel')}
          </button>
          <button
            type="button"
            className="td-btn td-btn--primary"
            disabled={!checked || !pending.length || !!busy}
            onClick={() => void commit()}
          >
            {busy === 'COMMIT'
              ? t('bulk.importing')
              : checked && pending.length
                ? t(pending.length === 1 ? 'bulk.importValidOne' : 'bulk.importValidMany', {
                    n: pending.length,
                  })
                : t('bulk.import')}
          </button>
        </>
      }
    >
      <div className="gp-stack">
        <p style={{ margin: 0 }}>
          {t('bulk.partialIntro')}
        </p>
        <FilePicker
          name={name}
          busy={!!busy}
          onFile={(f) => void pick(f)}
          onTemplate={() => template(cfg)}
        />
        <details>
          <summary style={{ cursor: 'pointer' }}>
            {t('bulk.templateColumns', { n: cfg.columns.filter((c) => c.required).length })}
          </summary>
          <Table
            rowKey={(c) => c.key}
            rows={cfg.columns}
            columns={[
              {
                key: 'label',
                header: t('bulk.col.column'),
                width: 190,
                render: (c) => <bdi>{c.required ? `${c.label} *` : c.label}</bdi>,
              },
              {
                key: 'hint',
                header: t('bulk.col.whatToEnter'),
                render: (c) =>
                  c.hint ? <bdi>{c.hint}</bdi> : c.required ? t('bulk.required') : t('bulk.optional'),
              },
            ]}
          />
        </details>
        {problem && (
          <p className="gp-state is-error" role="alert">
            <Icon name="CircleAlert" size={16} />
            {problem}
          </p>
        )}
        {ignored.length > 0 && (
          <Note icon="Info">{t('bulk.unknownColumns', { list: iso(ignored.join(', ')) })}</Note>
        )}
        {busy === 'COMMIT' && <Loading
            label={t(pending.length === 1 ? 'bulk.importingOne' : 'bulk.importingMany', {
              n: pending.length,
            })}
          />}
        {error && <ErrorState message={error} />}
        {checked && !busy && (
          <>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }} aria-live="polite">
              <Pill tone="gray">
                {t(rows.length === 1 ? 'bulk.rowOne' : 'bulk.rowMany', { n: rows.length })}
              </Pill>
              {savedCount > 0 && <Pill tone="green">{t('bulk.imported', { n: savedCount })}</Pill>}
              {pending.length > 0 && <Pill tone="blue">{t('bulk.readyToImport', { n: pending.length })}</Pill>}
              {failed.length > 0 && <Pill tone="red">{t('bulk.withErrors', { n: failed.length })}</Pill>}
            </div>
            {failed.length > 0 ? (
              <>
                <div
                  style={{
                    display: 'flex',
                    gap: 8,
                    flexWrap: 'wrap',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                  }}
                >
                  <Note error icon="CircleAlert">
                    {savedCount > 0 ? t('bulk.wereNot') : t('bulk.willNot')}{' '}
                    {t('bulk.rowOneNote')}
                  </Note>
                  <button type="button" className="td-btn td-btn--ghost" onClick={downloadFailed}>
                    <Icon name="Download" size={16} />
                    {t('bulk.downloadFailed')}
                  </button>
                </div>
                {!!cfg.secret?.length && (
                  <small>{t('bulk.passwords')}</small>
                )}
                <Table
                  rowKey={(r) => r.id}
                  rows={problems.slice(0, SHOWN)}
                  columns={[
                    { key: 'row', header: t('bulk.col.row'), width: 70, render: (r) => r.row },
                    { key: 'column', header: t('bulk.col.column'), width: 170, render: (r) => <bdi>{r.column}</bdi> },
                    { key: 'message', header: t('bulk.col.problem'), render: (r) => r.message },
                  ]}
                />
                {problems.length > SHOWN && (
                  <small>{t('bulk.firstShownAll', { shown: SHOWN, total: problems.length })}</small>
                )}
              </>
            ) : savedCount === 0 ? (
              <Note icon="CircleCheck">{t('bulk.allValid')}</Note>
            ) : null}
          </>
        )}
      </div>
    </Modal>
  );
}
