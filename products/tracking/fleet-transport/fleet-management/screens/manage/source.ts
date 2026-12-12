// The data behind Fleet Management's Manage modules (gps.fleet_* tables, and core vehicles /
// operators), in the shape the Vehicle Tracking Manage kit expects (ModuleSource). Screens never
// write SQL: reads are @iotify/data hooks, every Save / Delete is one useSaveBatch transaction, and a
// failed save shows Neon's exact error text. Shared with Alerts & Notifications and Reports
// (useFleetRecords).
import { useMemo, useRef } from 'react';
import { useFleetAssets, useFleetDevices } from '@iotify/app-kit';
import {
  useDocuments,
  useFleetAlertSettings,
  useFleetDocumentTypes,
  useFleetFuelExpenses,
  useFleetIncidents,
  useFleetInsurancePolicies,
  useFleetMaintenanceExpenses,
  useFleetOtherExpenses,
  useFleetPreventiveMaintenance,
  useFleetSetupLists,
  useFleetTyreExpenses,
  useFleetVehicleDocuments,
  useFleetVendors,
  useNextIds,
  useOperators,
  useSaveBatch,
  useVehicleDetails,
  type Batch,
  type TableName,
} from '@iotify/data';
import type {
  FileRef,
  ListItem,
  Lists,
  ModuleSource,
  Row,
  Values,
} from '../../../gps-vehicle-tracking';
import { useNewVehicleAlerts } from '../../../gps-vehicle-tracking';
import { imageFor } from '../dash/images';
import { TABLES, type ModuleId } from './defs';
import { ALERT_TYPES } from './modules-more';
import {
  addDays,
  daysLeftText,
  expiryStatus,
  figure,
  money,
  num,
  serviceStatus,
  todayIso,
} from './format';

type Rec = Record<string, unknown>;
/** documents.owner_table of a vehicle document's files. */
export const DOC_OWNER = 'fleet_vehicle_documents';
/** documents.owner_table of vehicle photos and operator files (the same as Vehicle Tracking's). */
const ASSETS = 'core.assets';
const OPERATORS = 'core.operators';

export interface FleetVehicle {
  id: string;
  plate: string;
  name: string;
  label: string;
  img: string;
  group: string | null;
}

/** Vendor names are kept as text on the records: [module, column, amount column]. */
export const VENDOR_REFS: [ModuleId, string, string | null][] = [
  ['fuel', 'station', 'amount'],
  ['maintenance', 'workshop', 'total_amount'],
  ['preventive', 'workshop', null],
  ['tyre', 'vendor', 'total_amount'],
  ['insurance', 'insurer', 'premium_amount'],
  ['other', 'vendor', 'amount'],
];
/** Which form lists come from Vendors, by module: list key → vendor types. */
const VENDOR_LISTS: Partial<Record<ModuleId, Record<string, string[]>>> = {
  fuel: { stations: ['Fuel Station'] },
  maintenance: { workshops: ['Workshop'] },
  preventive: { workshops: ['Workshop'] },
  tyre: { vendors: ['Tyre Dealer', 'Parts Supplier'] },
  insurance: { insurers: ['Insurer'] },
};
/** Which form lists come from Administration › Setup Lists, by module: list key → list name. */
const SETUP_FOR: Partial<Record<ModuleId, Record<string, string>>> = {
  fuel: { fuelTypes: 'Fuel Types', payment: 'Payment Modes' },
  maintenance: { maintenanceTypes: 'Maintenance Types', payment: 'Payment Modes' },
  preventive: { tasks: 'Service Tasks' },
  tyre: { brands: 'Tyre Brands' },
  insurance: { payment: 'Payment Modes' },
  other: { categories: 'Expense Categories', payment: 'Payment Modes' },
  incidents: { incidentTypes: 'Incident Types' },
};
/** The record columns holding a setup list's values: list name → [module, column]. */
export const SETUP_REFS: Record<string, [ModuleId, string][]> = {
  'Expense Categories': [['other', 'category']],
  'Maintenance Types': [['maintenance', 'maintenance_type']],
  'Service Tasks': [['preventive', 'service_task']],
  'Incident Types': [['incidents', 'incident_type']],
  'Payment Modes': [
    ['fuel', 'payment_mode'],
    ['maintenance', 'payment_mode'],
    ['insurance', 'payment_mode'],
    ['other', 'payment_mode'],
  ],
  'Fuel Types': [['fuel', 'fuel_type']],
  'Tyre Brands': [['tyre', 'brand']],
};

/** Everything Manage, Alerts and Reports read: vehicles, operators and the fleet tables. */
export function useFleetRecords(companyId: string) {
  const company = Number(companyId);
  const byCompany = { company_id: company };
  const assets = useFleetAssets(companyId);
  const devices = useFleetDevices(companyId);
  const ids = useMemo(() => (assets.data ?? []).map((a) => Number(a.id)), [assets.data]);
  const details = useVehicleDetails({ asset_id: ids }, { enabled: ids.length > 0 });
  const operators = useOperators(byCompany);
  const tables = {
    fuel: useFleetFuelExpenses(byCompany),
    maintenance: useFleetMaintenanceExpenses(byCompany),
    preventive: useFleetPreventiveMaintenance(byCompany),
    tyre: useFleetTyreExpenses(byCompany),
    insurance: useFleetInsurancePolicies(byCompany),
    other: useFleetOtherExpenses(byCompany),
    documents: useFleetVehicleDocuments(byCompany),
    doctypes: useFleetDocumentTypes(byCompany),
    incidents: useFleetIncidents(byCompany),
    vendors: useFleetVendors(byCompany),
    alertcfg: useFleetAlertSettings(byCompany),
    lists: useFleetSetupLists(byCompany),
  };
  const files = useDocuments({ company_id: company, owner_table: [DOC_OWNER, ASSETS, OPERATORS] });
  const all = [assets, devices, operators, files, ...Object.values(tables)];
  const loading = all.some((q) => q.isLoading) || (ids.length > 0 && details.isLoading);
  const error = (all.find((q) => q.error)?.error as unknown) ?? details.error ?? null;

  const detailOf = useMemo(
    () => new Map((details.data ?? []).map((d) => [String(d.asset_id), d as unknown as Rec])),
    [details.data],
  );
  const vehicles = useMemo<FleetVehicle[]>(
    () =>
      (assets.data ?? [])
        .filter((a) => a.plate_serial)
        .map((a) => {
          const d = detailOf.get(a.id);
          const plate = a.plate_serial!;
          return {
            id: a.id,
            plate,
            name: a.name,
            label: a.name && a.name !== plate ? `${plate} · ${a.name}` : plate,
            img: imageFor(`${str(d?.category)} ${str(d?.vehicle_type)} ${a.name}`),
            group: a.asset_group,
          };
        })
        .sort((x, y) => x.plate.localeCompare(y.plate, undefined, { numeric: true })),
    [assets.data, detailOf],
  );

  const rows = useMemo(
    () => {
      const out = Object.fromEntries(
        Object.entries(tables).map(([k, q]) => [k, (q.data ?? []) as unknown as Rec[]]),
      ) as Record<ModuleId, Rec[]>;
      // Vehicles: core.tracked_asset + its gps.vehicle_details row, as one record.
      // Only vehicles (a plate number); other asset types of the company are not listed.
      out.vehicles = (assets.data ?? []).filter((a) => a.plate_serial).map((a) => ({
        ...(detailOf.get(a.id) ?? {}),
        id: a.id,
        code: a.plate_serial ?? '',
        name: a.name,
        status: a.status,
        has_details: detailOf.has(a.id),
      }));
      out.operators = (operators.data ?? []) as unknown as Rec[];
      return out;
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [assets.data, detailOf, operators.data, ...Object.values(tables).map((q) => q.data)],
  );
  return {
    company,
    vehicles,
    operators: operators.data ?? [],
    devices: devices.data ?? [],
    rows,
    files: files.data ?? [],
    loading,
    error,
  };
}
export type FleetRecords = ReturnType<typeof useFleetRecords>;

function str(v: unknown) {
  return v == null ? '' : String(v).trim();
}
const orNull = (v: unknown) => (str(v) === '' ? null : str(v));
const same = (a: unknown, b: unknown) => str(a).toLowerCase() === str(b).toLowerCase();
/** "C1-FUE-1004" → "FUE-1004" (the company part is not shown). */
export const refOf = (id: string) => id.replace(/^C\d+-/, '');

/** The order rows are listed in when the module has no date: by name (lists: list, then order). */
function nameKey(m: ModuleId, r: Rec): string {
  if (m === 'alertcfg') {
    const i = ALERT_TYPES.findIndex((a) => a.type === r.alert_type);
    return String(i < 0 ? 99 : i).padStart(2, '0') + str(r.alert_type);
  }
  if (m === 'lists')
    return `${str(r.list)}|${String(num(r.sort) ?? 999).padStart(4, '0')}|${str(r.value)}`;
  if (m === 'vehicles') return str(r.code);
  return str(r.name);
}

/** How many records use a vendor, and what was spent with it. */
function vendorUse(rec: FleetRecords) {
  const use = new Map<string, { used: number; spend: number }>();
  for (const [m, col, amount] of VENDOR_REFS)
    for (const r of rec.rows[m]) {
      const k = str(r[col]).toLowerCase();
      if (!k) continue;
      const u = use.get(k) ?? { used: 0, spend: 0 };
      u.used += 1;
      u.spend += amount ? (num(r[amount]) ?? 0) : 0;
      use.set(k, u);
    }
  return use;
}

/** The grid rows of one module: display text per column, newest first. */
export function displayRows(m: ModuleId, rec: FleetRecords, today = todayIso()): Row[] {
  const veh = new Map(rec.vehicles.map((v) => [v.id, v]));
  const op = new Map(rec.operators.map((o) => [o.id, o.name]));
  const types = new Map(rec.rows.doctypes.map((t) => [String(t.id), t]));
  const fileCount = new Map<string, number>();
  rec.files
    .filter((f) => f.owner_table === DOC_OWNER)
    .forEach((f) => fileCount.set(f.owner_id, (fileCount.get(f.owner_id) ?? 0) + 1));
  const used = new Map<string, number>();
  rec.rows.documents.forEach((d) =>
    used.set(String(d.document_type_id), (used.get(String(d.document_type_id)) ?? 0) + 1),
  );
  const vendors = m === 'vendors' ? vendorUse(rec) : null;
  const date = TABLES[m].date;
  const list = [...rec.rows[m]].sort((a, b) =>
    date
      ? str(b[date]).localeCompare(str(a[date])) || str(b.id).localeCompare(str(a.id))
      : nameKey(m, a).localeCompare(nameKey(m, b), undefined, { numeric: true }),
  );
  return list.map((r) => {
    const id = String(r.id);
    const v = veh.get(String(m === 'vehicles' ? r.id : r.asset_id));
    const base: Row = {
      ...Object.fromEntries(
        Object.entries(r).map(([k, x]) => [k, x == null ? '' : Array.isArray(x) ? x : x]),
      ),
      id,
      ref: refOf(id),
      vehicle: v?.label ?? (r.asset_id == null ? '' : `Vehicle ${String(r.asset_id)}`),
      vehicleImg: v?.img,
      driver: r.operator_id ? (op.get(String(r.operator_id)) ?? String(r.operator_id)) : '',
    };
    for (const k of [
      'amount',
      'rate_per_l',
      'total_amount',
      'labour_cost',
      'parts_cost',
      'tax_amount',
      'unit_cost',
      'premium_amount',
      'insured_value',
      'estimated_cost',
      'actual_cost',
      'renewal_cost',
      'claim_amount',
      'repair_cost',
    ])
      if (k in r) base[k] = money(r[k]);
    for (const k of ['odometer_km', 'next_due_km', 'last_service_km', 'expected_life_km'])
      if (k in r) base[k] = figure(r[k]);
    if ('quantity_l' in r) base.quantity_l = figure(r.quantity_l, 2);
    if (m === 'vehicles') {
      const photo = rec.files.find(
        (f) => f.owner_table === ASSETS && f.owner_id === id && f.kind === 'photo' && f.content,
      );
      if (photo?.content && str(photo.mime_type).startsWith('image/'))
        base.vehicleImg = photo.content;
      base.device = rec.devices.find((d) => d.asset_id === id)?.imei ?? '';
    }
    if (m === 'operators') {
      const st = expiryStatus(str(r.license_expiry) || null, today, 30);
      base.licence_status = st === 'No Expiry' ? '' : st;
      base.vehicles = rec.rows.vehicles
        .filter((x) => str(x.operator_id) === id)
        .map((x) => str(x.code))
        .join(', ');
    }
    if (m === 'preventive') {
      const done = r.status === 'Completed';
      base.status = done
        ? 'Completed'
        : serviceStatus(str(r.next_due_date) || null, today, num(r.reminder_days));
      base.days_left = done ? '' : daysLeftText(str(r.next_due_date) || null, today);
      base.interval = [
        r.interval_km ? `${figure(r.interval_km)} km` : '',
        r.interval_days ? `${String(r.interval_days)} days` : '',
      ]
        .filter(Boolean)
        .join(' / ');
    }
    if (m === 'insurance') {
      const st = expiryStatus(str(r.end_date) || null, today, num(r.reminder_days));
      base.status = r.status === 'Cancelled' ? 'Cancelled' : st === 'Valid' ? 'Active' : st;
      base.days_left = r.status === 'Cancelled' ? '' : daysLeftText(str(r.end_date) || null, today);
    }
    if (m === 'documents') {
      const t = types.get(str(r.document_type_id));
      base.type_name = t ? str(t.name) : str(r.document_type_id);
      base.status = expiryStatus(str(r.expiry_date) || null, today, num(t?.reminder_days));
      base.days_left = daysLeftText(str(r.expiry_date) || null, today);
      base.file_count = String(fileCount.get(id) ?? 0);
    }
    if (m === 'doctypes') {
      base.used = String(used.get(id) ?? 0);
      if (r.requires_expiry === 'No') base.reminder_days = '';
    }
    if (vendors) {
      const u = vendors.get(str(r.name).toLowerCase());
      base.used = String(u?.used ?? 0);
      base.spend = u?.spend ? money(u.spend) : '';
      base.rating = r.rating == null ? '' : `${'★'.repeat(Number(r.rating))}`;
    }
    if (m === 'alertcfg') {
      base.rule = [
        r.days_before != null ? `${String(r.days_before)} days before` : '',
        r.threshold != null ? `Above ₹${money(r.threshold)} / month` : '',
      ]
        .filter(Boolean)
        .join(' · ');
      const n = Array.isArray(r.vehicle_ids) ? r.vehicle_ids.length : 0;
      base.applies_to =
        r.applies_to === 'Selected Vehicles' ? `${n} vehicle${n === 1 ? '' : 's'}` : 'All Vehicles';
      base.channels_text = Array.isArray(r.channels) ? r.channels.join(', ') : '';
      base.state = r.enabled === 'No' ? 'Inactive' : 'Active';
    }
    if (m === 'lists') {
      const refs = SETUP_REFS[str(r.list)] ?? [];
      base.used = String(
        refs.reduce((n, [mm, col]) => n + rec.rows[mm].filter((x) => same(x[col], r.value)).length, 0),
      );
    }
    return base;
  });
}

/** A new id for a module's table: C<company>-<prefix>-<next number> (DT, ALS: 2 digits; LST: 3). */
function nextId(m: ModuleId, rec: FleetRecords): string {
  const { prefix } = TABLES[m];
  const pad = ({ DT: 2, ALS: 2, LST: 3 } as Record<string, number>)[prefix];
  const head = `C${rec.company}-${prefix}-`;
  const top = rec.rows[m].reduce(
    (n, r) => {
      const s = String(r.id);
      return s.startsWith(head) ? Math.max(n, Number(s.slice(head.length)) || 0) : n;
    },
    pad ? 0 : 1000,
  );
  return head + (pad ? String(top + 1).padStart(pad, '0') : String(top + 1));
}

const NUMBERS = new Set([
  'quantity_l',
  'rate_per_l',
  'amount',
  'odometer_km',
  'labour_cost',
  'parts_cost',
  'tax_amount',
  'total_amount',
  'downtime_days',
  'interval_km',
  'interval_days',
  'last_service_km',
  'next_due_km',
  'estimated_cost',
  'actual_cost',
  'reminder_days',
  'quantity',
  'unit_cost',
  'expected_life_km',
  'premium_amount',
  'insured_value',
  'renewal_cost',
  'claim_amount',
  'repair_cost',
  'rating',
  'sort',
  'days_before',
  'threshold',
  'year',
]);

/** Form values → the table's row (empty → null, numbers as numbers, totals worked out). */
function toRow(m: ModuleId, v: Values, today: string): Rec {
  const SKIP = new Set(['files', 'photo', 'licence_files']);
  const out: Rec = {};
  for (const [k, x] of Object.entries(v)) {
    if (SKIP.has(k)) continue;
    if (Array.isArray(x)) out[k] = x.length ? x.map(String) : null;
    else out[k] = NUMBERS.has(k) ? num(x) : orNull(x);
  }
  if ('asset_id' in out && out.asset_id != null) out.asset_id = Number(out.asset_id);
  if (m === 'fuel' && out.amount == null && out.quantity_l != null && out.rate_per_l != null)
    out.amount = Math.round(Number(out.quantity_l) * Number(out.rate_per_l) * 100) / 100;
  if (m === 'maintenance' && out.total_amount == null)
    out.total_amount =
      (Number(out.labour_cost) || 0) +
      (Number(out.parts_cost) || 0) +
      (Number(out.tax_amount) || 0);
  if (m === 'tyre' && out.total_amount == null && out.quantity != null && out.unit_cost != null)
    out.total_amount = Number(out.quantity) * Number(out.unit_cost);
  if (m === 'preventive') {
    if (!out.next_due_date && out.last_service_date && out.interval_days)
      out.next_due_date = addDays(String(out.last_service_date), Number(out.interval_days));
    if (out.next_due_km == null && out.last_service_km != null && out.interval_km != null)
      out.next_due_km = Number(out.last_service_km) + Number(out.interval_km);
    if (out.status !== 'Completed')
      out.status = serviceStatus(
        out.next_due_date as string | null,
        today,
        out.reminder_days as number | null,
      );
  }
  if (m === 'insurance' && out.status !== 'Cancelled')
    out.status =
      expiryStatus(out.end_date as string | null, today, 0) === 'Expired' ? 'Expired' : 'Active';
  if (m === 'doctypes' && out.requires_expiry === 'No') out.reminder_days = null;
  if (m === 'incidents' && out.insurance_claim !== 'Yes') {
    out.claim_no = null;
    out.claim_amount = null;
  }
  if (m === 'alertcfg') {
    const a = ALERT_TYPES.find((x) => x.type === out.alert_type);
    out.category = a?.category ?? null;
    if (!a?.days) out.days_before = null;
    if (!a?.limit) out.threshold = null;
    if (out.applies_to !== 'Selected Vehicles') {
      out.applies_to = 'All Vehicles';
      out.vehicle_ids = null;
    }
    out.enabled = out.enabled === 'No' ? 'No' : 'Yes';
  }
  return out;
}

/** Adds new files and removes dropped ones of one record and kind (core.documents, ≤ 1 MB each). */
function saveFiles(
  batch: Batch,
  rec: FleetRecords,
  o: { ownerTable: string; ownerId: string; kind: string; files: FileRef[] },
) {
  const keep = new Set(o.files.filter((f) => f.id).map((f) => f.id!));
  const added = o.files
    .filter((f) => !f.id && f.content)
    .map((f) => ({
      id: `DOC-${crypto.randomUUID()}`,
      company_id: rec.company,
      owner_table: o.ownerTable,
      owner_id: o.ownerId,
      kind: o.kind,
      file_name: f.name,
      mime_type: f.type || null,
      size_bytes: f.size ?? 0,
      content: f.content,
    }));
  if (added.length) (batch.upserts ??= []).push({ table: 'documents', rows: added });
  const gone = rec.files.filter(
    (d) =>
      d.owner_table === o.ownerTable &&
      d.owner_id === o.ownerId &&
      d.kind === o.kind &&
      !keep.has(d.id),
  );
  if (gone.length)
    (batch.deletes ??= []).push({ table: 'documents', keys: gone.map((d) => ({ id: d.id })) });
}

/** Deletes of every file of a record (all kinds). */
function fileDeletes(rec: FleetRecords, ownerTable: string, ownerId: string): Batch['deletes'] {
  const gone = rec.files.filter((d) => d.owner_table === ownerTable && d.owner_id === ownerId);
  return gone.length ? [{ table: 'documents', keys: gone.map((d) => ({ id: d.id })) }] : [];
}

/** When a vendor or list value is renamed, the records that name it follow (same transaction). */
function renameRefs(
  batch: Batch,
  rec: FleetRecords,
  refs: [ModuleId, string][],
  from: unknown,
  to: unknown,
) {
  if (!str(from) || same(from, to) || !str(to)) return;
  for (const [m, col] of refs) {
    const hit = rec.rows[m].filter((r) => same(r[col], from));
    if (hit.length)
      (batch.updates ??= []).push({
        table: TABLES[m].table as TableName,
        rows: hit.map((r) => ({ id: r.id, [col]: str(to) }) as Rec),
      });
  }
}

/** The Manage kit's data source over the fleet tables. */
export function useFleetManageSource(
  rec: FleetRecords,
  readOnly: boolean,
  refresh: () => void,
): ModuleSource & { markDone: (id: string | null) => void } {
  const save = useSaveBatch();
  const nextIds = useNextIds();
  const done = useRef<string | null>(null);
  // The platform's global default alerts for every new vehicle (12 Dec 2026).
  const newVehicleRows = useNewVehicleAlerts(String(rec.company)).rowsFor;
  return useMemo(() => {
    const today = todayIso();
    const cache = new Map<string, Row[]>();
    const rowsOf = (m: string) => {
      if (!cache.has(m)) cache.set(m, displayRows(m as ModuleId, rec, today));
      return cache.get(m)!;
    };
    const raw = (m: string, id: string) =>
      rec.rows[m as ModuleId]?.find((r) => String(r.id) === id) ?? null;
    const filesOf = (ownerTable: string, id: string, kind?: string): FileRef[] =>
      rec.files
        .filter((d) => d.owner_table === ownerTable && d.owner_id === id && (!kind || d.kind === kind))
        .sort((a, b) => (a.created_at ?? '').localeCompare(b.created_at ?? ''))
        .map((d) => ({
          id: d.id,
          name: d.file_name,
          size: d.size_bytes,
          type: d.mime_type ?? undefined,
          content: d.content,
        }));
    const vehicleItems: ListItem[] = rec.vehicles.map((v) => ({
      id: v.id,
      label: v.label,
      image: v.img,
    }));
    const operatorItems: ListItem[] = rec.operators.map((o) => ({
      id: o.id,
      label: o.name ?? o.id,
      disabled: o.status === 'Inactive',
    }));
    const typeItems: ListItem[] = rec.rows.doctypes
      .filter((t) => t.status !== 'Inactive')
      .map((t) => ({ id: String(t.id), label: str(t.name) }));
    /** Items of a list; inactive ones are shown greyed (a record's current value stays pickable). */
    const items = (recs: Rec[], label: string): ListItem[] =>
      recs.map((r) => ({ id: str(r[label]), label: str(r[label]), disabled: r.status === 'Inactive' }));

    const optionsFor = (m: string): Lists => {
      const out: Lists = {
        vehicles: vehicleItems,
        operators: operatorItems,
        documentTypes: typeItems,
      };
      for (const [key, types] of Object.entries(VENDOR_LISTS[m as ModuleId] ?? {})) {
        const v = rec.rows.vendors
          .filter((x) => types.includes(str(x.vendor_type)))
          .sort((a, b) => str(a.name).localeCompare(str(b.name)));
        if (v.length) out[key] = items(v, 'name');
      }
      for (const [key, list] of Object.entries(SETUP_FOR[m as ModuleId] ?? {})) {
        const v = rec.rows.lists
          .filter((x) => x.list === list)
          .sort((a, b) => (num(a.sort) ?? 999) - (num(b.sort) ?? 999));
        if (v.length) out[key] = items(v, 'value');
      }
      return out;
    };

    const savePlan = async (id: string | null, v: Values, batch: Batch, rowId: string) => {
      const before = id ? raw('preventive', id) : null;
      const row = batch.upserts![0]!.rows[0] as Rec;
      if (row.status !== 'Completed' || before?.status === 'Completed') return;
      // Marking a plan done records its cost in Maintenance Expense (linked by plan_id).
      const doneOn = str(row.last_service_date) || today;
      const cost = num(row.actual_cost) ?? num(row.estimated_cost) ?? 0;
      batch.upserts!.push({
        table: 'fleet_maintenance_expenses',
        rows: [
          {
            id: nextId('maintenance', rec),
            company_id: rec.company,
            asset_id: row.asset_id,
            service_date: doneOn,
            maintenance_type: row.plan_type === 'Preventive' ? 'Preventive Service' : 'Other',
            workshop: row.workshop ?? null,
            odometer_km: row.last_service_km ?? null,
            total_amount: cost,
            status: 'Completed',
            description: `${str(row.plan_type)}: ${str(row.service_task)} (plan ${refOf(rowId)})`,
            plan_id: rowId,
          } as Rec,
        ],
      });
      // A recurring plan rolls forward to its next due date / km instead of staying Completed.
      if (row.interval_days != null || row.interval_km != null) {
        row.last_service_date = doneOn;
        row.next_due_date =
          row.interval_days != null ? addDays(doneOn, Number(row.interval_days)) : null;
        row.next_due_km =
          row.interval_km != null && row.last_service_km != null
            ? Number(row.last_service_km) + Number(row.interval_km)
            : null;
        row.status = serviceStatus(
          row.next_due_date as string | null,
          today,
          row.reminder_days as number | null,
        );
      }
      void v;
    };

    const source: ModuleSource & { markDone: (id: string | null) => void } = {
      markDone: (id) => {
        done.current = id;
      },
      rows: (m) => ({ rows: rowsOf(m), loading: rec.loading, error: rec.error }),
      get: (m, id) => {
        const r = raw(m, id);
        if (!r) return {};
        const v: Values = Object.fromEntries(
          Object.entries(r)
            .filter(([k]) => !['company_id', 'created_at', 'updated_at', 'has_details'].includes(k))
            .map(([k, x]) => [k, x == null ? '' : typeof x === 'number' ? String(x) : x]),
        );
        if (m === 'documents') v.files = filesOf(DOC_OWNER, id);
        if (m === 'vehicles') v.photo = filesOf(ASSETS, id, 'photo');
        if (m === 'operators') v.licence_files = filesOf(OPERATORS, id, 'license_proof');
        if (m === 'alertcfg') {
          v.vehicle_ids = Array.isArray(r.vehicle_ids) ? r.vehicle_ids : [];
          v.channels = Array.isArray(r.channels) ? r.channels : [];
        }
        // Due / Overdue and Expired are worked out from the dates, not chosen.
        if (m === 'preventive' && v.status !== 'Completed') v.status = 'Upcoming';
        // A plan opened from Mark Done (Service Calendar) starts as Completed today, until the form closes.
        if (m === 'preventive' && done.current === id) {
          v.status = 'Completed';
          v.last_service_date = today;
        }
        if (m === 'insurance' && v.status !== 'Cancelled') v.status = 'Active';
        return v;
      },
      options: optionsFor,
      check: (m, id, v) => {
        const e: Record<string, string> = {};
        const after = (a: string, b: string, key: string, msg: string) => {
          if (str(v[a]) && str(v[b]) && str(v[b]) < str(v[a])) e[key] = msg;
        };
        const dup = (mm: ModuleId, key: string, msg: string, also?: (r: Rec) => boolean) => {
          if (!str(v[key])) return;
          const hit = rec.rows[mm].find(
            (r) => String(r.id) !== id && same(r[key], v[key]) && (!also || also(r)),
          );
          if (hit) e[key] = msg;
        };
        if (m === 'vehicles') {
          const plate = str(v.code).replace(/\s+/g, '').toUpperCase();
          if (
            plate &&
            rec.rows.vehicles.some(
              (r) => String(r.id) !== id && str(r.code).replace(/\s+/g, '').toUpperCase() === plate,
            )
          )
            e.code = 'This plate number already exists.';
          const y = num(v.year);
          if (y != null && (y < 1950 || y > Number(today.slice(0, 4)) + 1))
            e.year = `Year must be from 1950 to ${Number(today.slice(0, 4)) + 1}`;
          if (str(v.registration_date) > today)
            e.registration_date = 'The date cannot be in the future';
        }
        if (m === 'operators') {
          after(
            'date_of_joining',
            'date_of_leaving',
            'date_of_leaving',
            'Date of Leaving must be after the Date of Joining',
          );
          if (str(v.date_of_birth) > today) e.date_of_birth = 'The date cannot be in the future';
          dup('operators', 'license_number', 'This licence number already exists.');
        }
        if (m === 'vendors') dup('vendors', 'name', 'This vendor already exists.');
        if (m === 'alertcfg') dup('alertcfg', 'alert_type', 'This alert is already configured.');
        if (m === 'lists')
          dup('lists', 'value', 'This value is already in the list.', (r) => same(r.list, v.list));
        if (m === 'insurance') {
          after('start_date', 'end_date', 'end_date', 'End Date must be after the Start Date');
          dup('insurance', 'policy_no', 'This policy number already exists.');
        }
        if (m === 'documents') {
          after(
            'issue_date',
            'expiry_date',
            'expiry_date',
            'Expiry Date must be after the Issue Date',
          );
          const t = rec.rows.doctypes.find((x) => String(x.id) === str(v.document_type_id));
          if (t?.requires_expiry === 'Yes' && !str(v.expiry_date))
            e.expiry_date = `${str(t.name)} needs an Expiry Date`;
        }
        if (m === 'doctypes') dup('doctypes', 'name', 'This document type already exists.');
        if (m === 'preventive') {
          if (!str(v.interval_km) && !str(v.interval_days) && !str(v.next_due_date))
            e.next_due_date = 'Give a due date, or an interval in km or days';
          // Completing a job works out the next due date itself (recurring plans roll forward).
          if (v.status !== 'Completed')
            after(
              'last_service_date',
              'next_due_date',
              'next_due_date',
              'Next Due Date must be after the Last Service Date',
            );
          if (v.status === 'Completed' && str(v.last_service_date) > today)
            e.last_service_date = 'A job cannot be done in the future';
        }
        if (m === 'tyre')
          after(
            'tyre_date',
            'warranty_until',
            'warranty_until',
            'Warranty must end after the tyre date',
          );
        for (const k of ['filled_on', 'service_date', 'tyre_date', 'expense_date', 'incident_date'])
          if (str(v[k]) > today) e[k] = 'The date cannot be in the future';
        if (m === 'maintenance' && v.status === 'Scheduled') delete e.service_date;
        return e;
      },
      save: async (m, id, v) => {
        const mod = m as ModuleId;
        const now = new Date().toISOString();
        if (mod === 'vehicles') {
          const no = id ? Number(id) : (await nextIds('tracked_asset'))[0]!;
          const st = str(v.status);
          const asset: Rec = {
            id: no,
            name: str(v.name),
            code: str(v.code),
            status: st === 'Inactive' ? 'INACTIVE' : st === 'Maintenance' ? 'MAINTENANCE' : 'ACTIVE',
            updated_at: now,
          };
          const photo = (v.photo as FileRef[] | undefined) ?? [];
          const detail: Rec = {
            asset_id: no,
            category: orNull(v.category),
            vehicle_type: orNull(v.vehicle_type),
            make: orNull(v.make),
            model: orNull(v.model),
            year: num(v.year),
            color: orNull(v.color),
            vin: orNull(v.vin),
            engine_no: orNull(v.engine_no),
            ownership: orNull(v.ownership),
            registration_date: orNull(v.registration_date),
            odometer_km: num(v.odometer_km),
            operator_id: orNull(v.operator_id),
            operator_name: rec.operators.find((o) => o.id === str(v.operator_id))?.name ?? null,
            branch: orNull(v.branch),
            photo_name: photo[0]?.name ?? null,
            updated_at: now,
          };
          const batch: Batch = { upserts: [], updates: [] };
          if (id) batch.updates!.push({ table: 'tracked_asset', rows: [asset] });
          else
            batch.upserts!.push({
              table: 'tracked_asset',
              rows: [
                {
                  ...asset,
                  public_id: crypto.randomUUID(),
                  company_id: rec.company,
                  asset_type: 'VEHICLE',
                  asset_type_id: 'AT1',
                },
              ],
            });
          batch.upserts!.push({ table: 'vehicle_details', rows: [detail] });
          saveFiles(batch, rec, { ownerTable: ASSETS, ownerId: String(no), kind: 'photo', files: photo });
          // A new vehicle gets the platform's global default alerts in the same transaction.
          let note = '';
          if (!id) {
            const defs = await newVehicleRows(no);
            note = defs.note;
            if (defs.configs.length)
              batch.upserts!.push(
                { table: 'alert_configs', rows: defs.configs as Rec[] },
                { table: 'rule_settings', rows: defs.settings as Rec[] },
              );
          }
          await save.mutateAsync(batch);
          refresh();
          return { id: String(no), note };
        }
        if (mod === 'operators') {
          const oid = id ?? `OP-${rec.company}-${crypto.randomUUID().slice(0, 8)}`;
          const files = (v.licence_files as FileRef[] | undefined) ?? [];
          const row: Rec = {
            ...toRow(mod, v, todayIso()),
            id: oid,
            company_id: rec.company,
            name: str(v.name),
            status: str(v.status) === 'Inactive' ? 'Inactive' : 'Active',
            license_proof_name: files[0]?.name ?? null,
            updated_at: now,
          };
          const batch: Batch = { upserts: [{ table: 'operators', rows: [row] }] };
          saveFiles(batch, rec, {
            ownerTable: OPERATORS,
            ownerId: oid,
            kind: 'license_proof',
            files,
          });
          await save.mutateAsync(batch);
          refresh();
          return { id: oid };
        }
        const table = TABLES[mod].table as TableName;
        const rowId = id ?? nextId(mod, rec);
        const row: Rec = { ...toRow(mod, v, today), id: rowId, company_id: rec.company };
        const batch: Batch = { upserts: [{ table, rows: [row] }] };
        if (mod === 'preventive') await savePlan(id, v, batch, rowId);
        if (mod === 'vendors' && id)
          renameRefs(
            batch,
            rec,
            VENDOR_REFS.map(([mm, col]) => [mm, col]),
            raw('vendors', id)?.name,
            row.name,
          );
        if (mod === 'lists' && id) {
          const before = raw('lists', id);
          if (before && same(before.list, row.list))
            renameRefs(batch, rec, SETUP_REFS[str(row.list)] ?? [], before.value, row.value);
        }
        if (mod === 'documents')
          saveFiles(batch, rec, {
            ownerTable: DOC_OWNER,
            ownerId: rowId,
            kind: 'document',
            files: (v.files as FileRef[] | undefined) ?? [],
          });
        await save.mutateAsync(batch);
        refresh();
        return { id: rowId };
      },
      remove: async (m, id) => {
        const mod = m as ModuleId;
        let batch: Batch;
        if (mod === 'vehicles') {
          const r = raw('vehicles', id);
          batch = {
            deletes: [
              ...(fileDeletes(rec, ASSETS, id) ?? []),
              { table: 'vehicle_details', keys: r?.has_details ? [{ asset_id: Number(id) }] : [] },
              { table: 'tracked_asset', keys: [{ id: Number(id) }] },
            ],
          };
        } else if (mod === 'operators') {
          batch = {
            deletes: [
              ...(fileDeletes(rec, OPERATORS, id) ?? []),
              { table: 'operators', keys: [{ id }] },
            ],
          };
        } else {
          batch = {
            deletes: [
              ...(mod === 'documents' ? (fileDeletes(rec, DOC_OWNER, id) ?? []) : []),
              { table: TABLES[mod].table as TableName, keys: [{ id }] },
            ],
          };
        }
        await save.mutateAsync(batch);
        refresh();
      },
      addOption: () => Promise.reject(new Error('New choices cannot be added here.')),
      editable: () => null,
      canEdit: () => !readOnly,
      refresh,
    };
    return source;
  }, [rec, readOnly, refresh, save, nextIds, newVehicleRows]);
}
