// IT-0036. The data behind the four list modules, read from Neon through @iotify/data and saved
// with one useSaveBatch transaction per action (root CLAUDE.md §4). Replaces the original page's
// built-in demo API. Mapping (IT-0040: vehicles, devices, SIMs, users and groups are gps tables,
// read through ../../fleet-rows with text ids; saves turn ids back into gps numbers):
//   Vehicle  = core.tracked_asset (name = call sign, code = plate, group_id = group, status) +
//              gps.vehicle_details + vehicle_io (tracker inputs) + vehicle_geofences; the device
//              is the core.device row whose asset_id is it.
//   Device   = core.device (model_id → core.device_model for make / model, device details in the
//              same row); its SIM is core.device.sim_card_id.
//   SIM Card = core.sim_card (msisdn = number, iccid, provider, plan, PIN / PUK, reminders).
//   Operator = core.operators.
// "+ Add" choices go in core.vehicle_lookups where a kind exists for them; operator
// cities and states in core.lookups (list 'City' / 'State').
// IT-0038: every field is saved. Vehicle category details, trailers, dashcam and fuel monitoring
// (with the calibration matrix) in core.tracked_asset.asset_info; asset status "Maintenance" in
// core.tracked_asset.status; files (vehicle photo / documents, operator
// ID / licence proofs / documents) in core.documents (≤ 1 MB, Neon's error otherwise), their names
// also in the *_name columns; every SIM reminder in core.sim_card.reminders.
import { useMemo } from 'react';
import {
  useCompany,
  useDeviceChannels,
  useDeviceInterfaces,
  useDeviceModelSpecs,
  useDeviceSensorCompatibility,
  useDocuments,
  useInterfaces,
  useLookups,
  useGeofences,
  useNextIds,
  useOperators,
  useProductDevices,
  useSensorInterfaces,
  useSensorModels,
  useSimCard,
  useSubscriptions,
  useVehicleDetails,
  useVehicleGeofences,
  useVehicleIo,
  useVehicleTempSettings,
  useCargoProfiles,
  useVehicleLookups,
  type Batch,
} from '@iotify/data';
import { useAuth } from '@iotify/auth';
import { hasTempSensorAnswer, ioHasTempSensor, tempInfoOf } from '../../shared/tempSensor';
import { tempDraftErrors, tempDraftOf, tempInfoSaved, tempSaveOf, tempSourcesOf, type TempDraft } from '../cargo/tempSetupForm';
import { useManageSave } from '../activity';
import {
  FieldProblem,
  str,
  strList,
  type ListItem,
  type Lists,
  type ModuleSource,
  type Row,
  type Values,
} from '../form/types';
import { errText, type FileRef } from '../ui';
import { docsOf, saveDocs } from './records';
import {
  assetStatusCode,
  nid,
  sid,
  useFleetAssets,
  useFleetDevices,
  useFleetGroups,
  useFleetModels,
  useFleetSims,
  useFleetUsers,
} from '../../fleet-rows';
import { CATEGORIES, categoryOf } from './categories';
import { OPERATOR_LISTS, operatorDateFieldErrors, recordChecks } from './defs';
import {
  PRIMARY,
  SECONDARY,
  extraErrors,
  extrasOf,
  trackerFrom,
  hasFuelSensor,
  hasTempSensor,
  CATEGORY_DETAIL_KEYS,
  calibrationError,
  detectionError,
  TANK_SHAPES,
  type Catalogue,
  type TrackerConfig,
  type ZoneItem,
} from './vehicleSections';
import {
  buildHardware,
  findModel,
  ioFromRows,
  isFilled,
  isFuelRow,
  modelKey,
  offeredList,
  rowsFromIo,
  sensorsProblem,
  withEngine,
  type SensorMap,
} from './deviceCatalogue';
import { useNewVehicleAlerts } from '../alerts/vehicleDefaults';
import { choice, t } from '../locales';
import { useFuelMonitoring } from '../../shared/fuelAccess';
import { litres2 } from '../../shared/fuel';

type Rec = Record<string, unknown>;
// The app's own messages, in the shown language when the save is checked.
const SUBSCRIBED = () => t('src.subscribed');
const PRIMARY_NEEDED = () => t('src.primaryNeeded');
/** Ownership choices of the Device / SIM forms ↔ core.device / core.sim_card.ownership (CR 025). */
const OWN_DEVICE = 'Own device';
const OWN_SIM = 'Own SIM';
const BY_PARTNER = 'Assigned by partner';
/** The stored value for a form choice; no choice (bulk upload) on a new record = the company's own. */
const ownershipOf = (v: unknown, isNew: boolean): 'PARTNER' | 'CUSTOMER' | undefined => {
  const s = typeof v === 'string' ? v : '';
  if (s === BY_PARTNER) return 'PARTNER';
  if (s === OWN_DEVICE || s === OWN_SIM || isNew) return 'CUSTOMER';
  return undefined;
};
const HAS_EXTRAS = (imeis: string[]) => t('src.hasExtras', { list: imeis.join(', ') });
const PLATE_TAKEN = () => t('src.plateTaken');
const IMEI_TAKEN = () => t('src.imeiTaken');
const newId = (prefix: string, company: string) =>
  `${prefix}-${company}-${crypto.randomUUID().slice(0, 8)}`;
/** A gps id given as text (option lists, form values) → the number to save, or null. */
const num = (v: unknown) => nid(str(v));
const orNull = (v: unknown) => {
  const s = str(v);
  return s === '' ? null : s;
};
const numOrNull = (v: unknown) => {
  const s = str(v).replace(',', '.');
  return s === '' ? null : Number(s);
};
const day = (v: unknown) => (v ? String(v).slice(0, 10) : '');
/** Saved files; older rows have only names (from before files were stored). */
const withNames = (docs: FileRef[], names: string[]): FileRef[] =>
  docs.length ? docs : names.map((n) => ({ name: String(n) }));
const obj = (v: unknown): Rec =>
  v && typeof v === 'object' && !Array.isArray(v) ? (v as Rec) : {};
/** core.tracked_asset.asset_info → the form's values (category details, trailers, dashcam, fuel monitoring). */
function attributesOf(raw: unknown): Rec {
  const a = obj(raw);
  return {
    ...obj(a.categoryDetails),
    ...(Array.isArray(a.trailers)
      ? {
          trailers: a.trailers.map((x) => {
            const t = trackerFrom(obj(x));
            return {
              ...obj(x),
              ...t,
              savedModel: modelKey(t.make, t.model),
              sensors: t.sensors.map((r) => ({ ...r, saved: true })),
            };
          }),
        }
      : {}),
    ...(a.dashcam ? { dashcam: obj(a.dashcam) } : {}),
    ...(a.fuelMonitoring ? { fuelMonitoring: obj(a.fuelMonitoring) } : {}),
    // Temperature Monitoring (22 Dec 2026): the reefer mileage set in Temperature Setup rides along
    ...(a.temperature ? { temperature: obj(a.temperature) } : {}),
  };
}
/** Fuel monitoring with the make and model of the tracker's fuel sensor (Hardware Catalogue), if any. */
function withSensor(t: Pick<TrackerConfig, 'sensors' | 'fuelMonitoring'>): Rec {
  const r = t.sensors.find((x) => isFuelRow(x) && x.sensorId);
  return r ? { ...t.fuelMonitoring, sensorMake: r.make, sensorModel: r.model } : t.fuelMonitoring;
}
/** The form's values → core.tracked_asset.asset_info, by section. */
function attributesFrom(v: Values, fuelMonitoring: Rec, trackerSensors: SensorMap): Rec {
  return {
    categoryDetails: Object.fromEntries(
      CATEGORY_DETAIL_KEYS.filter((k) => str(v[k]) !== '').map((k) => [k, str(v[k])]),
    ),
    trailers: Array.isArray(v.trailers)
      ? v.trailers.map((x) => {
          const t = trackerFrom(obj(x));
          return {
            plate: str(obj(x).plate),
            make: t.make,
            model: t.model,
            imei: t.imei,
            debugMode: t.debugMode,
            // eslint-disable-next-line @typescript-eslint/no-unused-vars -- a form-only mark
            sensors: t.sensors.filter(isFilled).map(({ saved, ...r }) => r),
            fuelMonitoring: withSensor(t),
          };
        })
      : [],
    dashcam: obj(v.dashcam),
    fuelMonitoring,
    tracker: { make: str(v.trackerMake), model: str(v.trackerModel) },
    // Which catalogue sensor each gps.vehicle_io input is (29 Dec 2026, prompt P-0139)
    trackerSensors,
    // Temperature sensor Yes / No (vehicle form) + the reefer mileage kept from Temperature Setup
    temperature: {
      ...obj(v.temperature),
      ...(v.tempSensor === 'Yes' || v.tempSensor === 'No' ? { sensor: v.tempSensor } : {}),
    },
  };
}
const names = (v: unknown) => (Array.isArray(v) ? (v as FileRef[]).map((f) => f.name) : []);

const REMINDER_IDS = ['1-weekbefore', '2-weekbefore', '1-monthbefore', '2-monthbefore'];
const DEVICE_REMINDERS = [
  '7 days before',
  '15 days before',
  '30 days before',
  '60 days before',
] as const;
const SIM_REMINDERS = [
  '1 week before',
  '2 weeks before',
  '1 month before',
  '2 months before',
] as const;
const OWNERSHIP = ['Owned', 'Leased', 'Rented', 'Contractor', 'Hired'];
/** The list's spelling of an ownership value, ignoring capitals and spaces (P-0095). */
const vehicleOwnershipOf = (v: unknown) => {
  const s = v == null ? '' : String(v).trim().toLowerCase();
  return s ? OWNERSHIP.find((o) => o.toLowerCase() === s) : undefined;
};
/** Zones with an unknown shape already named in the console (P-0105), so it is said once. */
const WARNED_SHAPES = new Set<string>();
const TRACKING_TYPES = ['Tracking', 'Tracking + Dashcam', 'Tracking + Waste', 'Dashcam', 'Trailer'];
/** core.asset_types: vehicles. */
const VEHICLE_TYPE = 'AT1';
/** documents.owner_table of vehicles (the name it had before IT-0040; owner_id is the gps id as text). */
const ASSETS = 'core.assets';
const OPERATORS = 'core.operators';
const slug = (s: string) =>
  s
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

/** Every field of the four list modules is saved (IT-0038): see the mapping above. */
export function useManageSource(companyId: string, readOnly: boolean, refreshAll: () => void) {
  const company = Number(companyId);
  const assets = useFleetAssets(companyId);
  const details = useVehicleDetails();
  const io = useVehicleIo();
  // Temperature Monitoring: vehicles with a setup row count as "Temperature sensor: Yes" until answered
  const tempSettings = useVehicleTempSettings({ company_id: company });
  // the vehicle form's Temperature setup opens with its cargo profile's range filled in (29 Dec 2026)
  const cargoProfiles = useCargoProfiles({ company_id: company });
  const units = useFleetDevices(companyId);
  const models = useFleetModels();
  // The Admin Console's Hardware Catalogue (read only here): deviceCatalogue.ts
  const hwIfaces = useInterfaces();
  const hwDevIfaces = useDeviceInterfaces();
  const hwChannels = useDeviceChannels();
  const hwCompat = useDeviceSensorCompatibility();
  const hwSensors = useSensorModels();
  const hwSensorIfaces = useSensorInterfaces();
  const hwSpecs = useDeviceModelSpecs();
  const hwProducts = useProductDevices();
  const rules = useAuth().rules;
  const conn = useFleetSims(companyId);
  const operators = useOperators({ company_id: company });
  const users = useFleetUsers(companyId);
  const groups = useFleetGroups(companyId);
  const fences = useGeofences({ company_id: company });
  const links = useVehicleGeofences();
  const lookups = useVehicleLookups();
  const coreLookups = useLookups();
  const documents = useDocuments({ company_id: company });
  // The company's own SIMs (dealer stock is not listed: bug sheet #16) and subscriptions (#30).
  const ownSims = useSimCard({ company_id: company });
  const subs = useSubscriptions({ buyer_id: String(company) });
  // The company row, for its partner (dealer_id): devices and SIMs the customer adds belong to that
  // partner, so they show in the partner's Device inventory (Platform portal bug sheet #11, 12 Dec 2026).
  const companyRow = useCompany({ id: company });
  const save = useManageSave(companyId, 'list');
  const nextIds = useNextIds();
  // The platform's global default alerts for every new vehicle (12 Dec 2026).
  const newVehicleAlerts = useNewVehicleAlerts(companyId);

  const all = [
    assets,
    details,
    io,
    units,
    models,
    conn,
    operators,
    users,
    groups,
    fences,
    links,
    lookups,
    coreLookups,
    documents,
    ownSims,
    subs,
    companyRow,
    hwIfaces,
    hwDevIfaces,
    hwChannels,
    hwCompat,
    hwSensors,
    hwSensorIfaces,
    hwSpecs,
    hwProducts,
  ];
  const loading = all.some((q) => q.isPending);
  const error = all.find((q) => q.error)?.error ?? null;
  // Fuel Monitoring (N005): the whole Fuel section is mandatory and new vehicles with a fuel sensor get
  // the default fuel alerts; Vehicle Solution only: just Type of Fuel and Fuel Tank Capacity are mandatory.
  const fuelOn = useFuelMonitoring(companyId);

  // Devices come through the vehicle products the company has (directly, in a package or an add-on).
  const catalogue: Catalogue = useMemo(
    () =>
      buildHardware({
        models: models.data ?? [],
        interfaces: hwIfaces.data ?? [],
        deviceInterfaces: hwDevIfaces.data ?? [],
        channels: hwChannels.data ?? [],
        compatibility: hwCompat.data ?? [],
        sensors: hwSensors.data ?? [],
        sensorInterfaces: hwSensorIfaces.data ?? [],
        specs: hwSpecs.data ?? [],
        productDevices: hwProducts.data ?? [],
        products: new Set(
          rules
            ? [...rules.companyProducts(companyId)].filter((p) => rules.typesFor(p).has(VEHICLE_TYPE))
            : [],
        ),
      }),
    [
      models.data,
      hwIfaces.data,
      hwDevIfaces.data,
      hwChannels.data,
      hwCompat.data,
      hwSensors.data,
      hwSensorIfaces.data,
      hwSpecs.data,
      hwProducts.data,
      rules,
      companyId,
    ],
  );

  return useMemo(() => {
    const DOCS = documents.data;
    const docKeys = (ownerTable: string, ownerId: string) => {
      const gone = (DOCS ?? []).filter(
        (x) => x.owner_table === ownerTable && x.owner_id === ownerId,
      );
      return gone.length
        ? [{ table: 'documents' as const, keys: gone.map((x) => ({ id: x.id })) }]
        : [];
    };
    // "+ Add" values carry their company in the id ("…@C1-…", bug sheet #19): each company sees
    // its own and the shared ones (no company mark).
    const TAG = `@C${company}-`;
    const mine = (lookupId: string) => !/@C\d+-/.test(lookupId) || lookupId.includes(TAG);
    const coreList = (list: string) =>
      (coreLookups.data ?? [])
        .filter((l) => l.list === list && l.active !== false && l.value && mine(l.id))
        .map((l) => ({ id: l.value!, label: l.value! }));
    // vehicle_details, vehicle_io and vehicle_geofences point to gps ids (numbers): as text here.
    const detailRows = (details.data ?? []).map((d) => ({
      ...d,
      asset_id: String(d.asset_id),
      fleet_manager_id: sid(d.fleet_manager_id),
      supervisor_id: sid(d.supervisor_id),
    }));
    const withDetails = new Set(detailRows.map((d) => d.asset_id));
    const A = (assets.data ?? []).filter((a) => withDetails.has(a.id));
    const assetIds = new Set(A.map((a) => a.id));
    const D = new Map(detailRows.filter((d) => assetIds.has(d.asset_id)).map((d) => [d.asset_id, d]));
    const U = units.data ?? [];
    // The device details are columns of core.device itself.
    const UD = new Map(U.map((u) => [u.id, u]));
    const M = new Map((models.data ?? []).map((m) => [m.id, m]));
    const C = (conn.data ?? []).filter((c) => c.identifier_type !== 'DevEUI');
    const SD = new Map(C.map((c) => [c.id, c]));
    const O = operators.data ?? [];
    const US = users.data ?? [];
    const G = groups.data ?? [];
    const F = fences.data ?? [];
    const L = (links.data ?? [])
      .map((l) => ({ ...l, asset_id: String(l.asset_id) }))
      .filter((l) => assetIds.has(l.asset_id));
    const IO = (io.data ?? [])
      .map((r) => ({ ...r, asset_id: String(r.asset_id) }))
      .filter((r) => assetIds.has(r.asset_id));
    const LK = lookups.data ?? [];
    const TSR = new Map((tempSettings.data ?? []).map((r) => [String(r.asset_id), r]));
    const TS = new Set(TSR.keys());
    const unitOf = new Map(U.filter((u) => u.asset_id).map((u) => [u.asset_id!, u]));
    const simOf = new Map(C.filter((c) => c.device_unit_id).map((c) => [c.device_unit_id!, c]));
    const plateOf = (assetId?: string | null) => {
      const a = A.find((x) => x.id === assetId);
      return a ? (a.plate_serial ?? a.name ?? '') : '';
    };
    const userName = (id?: string | null) => US.find((u) => u.id === id)?.name ?? '';
    const opName = new Map(O.map((o) => [o.id, o.name]));
    const opTag = new Map(O.map((o) => [o.id, o.tag_id ?? '']));
    const lookup = (kind: string) =>
      LK.filter((l) => l.kind === kind && mine(l.id)).map((l) => ({
        id: l.value,
        label: l.value,
        parent: l.parent ?? undefined,
      }));
    const merge = (base: string[], extra: ListItem[], used: string[] = []) => {
      const out: ListItem[] = base.map((x) => ({ id: x, label: x }));
      for (const x of [...extra, ...used.filter(Boolean).map((u) => ({ id: u, label: u }))])
        if (!out.some((o) => o.id === x.id)) out.push(x);
      return out;
    };
    const modelLabel = (u?: { device_model_id?: string | null }) => M.get(u?.device_model_id ?? '');
    const status = (active?: boolean) => (active === false ? 'Inactive' : 'Active');

    /* ---------------------------------------------------------------- rows */
    const subscribed = new Set(
      (subs.data ?? []).filter((x) => x.asset_id != null).map((x) => String(x.asset_id)),
    );
    const vehicleRows: Row[] = A.map((a) => {
      const d = D.get(a.id);
      const cat = categoryOf(d?.category);
      const fuel = obj(obj(a.attributes).fuelMonitoring);
      return {
        id: a.id,
        group: a.asset_group ?? '',
        plateNo: a.plate_serial ?? a.name,
        // P-0079: the assigned operator's Tag ID instead of the call sign ("—" when none).
        operatorTag: (d?.operator_id && opTag.get(d.operator_id)) || '',
        category: cat?.label ?? d?.category ?? '—',
        categoryImage: cat?.image,
        operator: (d?.operator_id && opName.get(d.operator_id)) || d?.operator_name || '',
        fleetManager: userName(d?.fleet_manager_id),
        supervisor: userName(d?.supervisor_id),
        make: d?.make ?? '',
        model: d?.model ?? '',
        deviceImei: unitOf.get(a.id)?.imei ?? '',
        odometer: d?.odometer_km == null ? '' : Math.round(Number(d.odometer_km)),
        status: a.status ?? '',
        fuelType: d?.fuel_type ?? '',
        // litres with exactly 2 decimals in the grid (28 Dec 2026); the form (below) keeps the saved value
        fuelCapacity: d?.tank_capacity_l == null ? '' : litres2(Number(d.tank_capacity_l)),
        // Saved in Tracking › Fuel Monitoring (bug sheet #21).
        fuelSensorId: str(fuel.sensorId),
        calibrationStatus: str(fuel.calibration),
        subscribed: subscribed.has(a.id),
      };
    });
    const deviceRows: Row[] = U.map((u) => {
      const d = UD.get(u.id);
      const m = modelLabel(u);
      return {
        id: u.id,
        imei: u.imei ?? '',
        plateNo: plateOf(u.asset_id),
        manufacturer: m?.maker ?? '',
        model: m?.model ?? '',
        purchaseDate: d?.purchase_date ?? '',
        warrantyExpiry: d?.warranty_expiry ?? '',
        simNo: simOf.get(u.id)?.number ?? '',
        ownership: choice(u.ownership === 'CUSTOMER' ? OWN_DEVICE : BY_PARTNER),
        status: status(d?.active),
        // Its additional devices (the delete popup names them and unlinks them: #31).
        extras: U.filter((x) => x.primary_unit_id === u.id)
          .map((x) => x.imei ?? x.id)
          .join(', '),
      };
    });
    const owned = new Set((ownSims.data ?? []).map((x) => String(x.id)));
    const simRows: Row[] = C.filter((c) => owned.has(c.id)).map((c) => {
      const d = SD.get(c.id);
      return {
        id: c.id,
        simNo: c.number ?? '',
        imei: U.find((u) => u.id === c.device_unit_id)?.imei ?? '',
        purchaseDate: d?.purchase_date ?? '',
        subscriptionDate: d?.subscription_date ?? '',
        provider: c.provider ?? '',
        plan: d?.plan ?? '',
        pukCode: d?.puk_code ?? '',
        supportNo: d?.support_number ?? '',
        ownership: choice(c.ownership === 'CUSTOMER' ? OWN_SIM : BY_PARTNER),
        status: status(d?.active),
      };
    });
    const operatorRows: Row[] = O.map((o) => ({
      id: o.id,
      name: o.name,
      tagId: o.tag_id ?? '',
      email: o.email ?? '',
      contactNo: o.contact_no ?? '',
      emergencyContact: o.emergency_contact_no ?? '',
      licenseNo: o.license_number ?? '',
      licenseExpiry: o.license_expiry ?? '',
      address1: o.address_line1 ?? '',
      branchLocation: o.branch_location ?? '',
      city: o.city ?? '',
      plateNo: A.filter((a) => D.get(a.id)?.operator_id === o.id)
        .map((a) => a.plate_serial ?? a.name)
        .join(', '),
      country: o.country ?? '',
      status: o.status ?? 'Active',
    }));
    // Newest first (bug sheet: a new record shows in the grid's first row). Vehicles, devices and
    // SIMs get rising database numbers (useNextIds); operators have text ids, so their creation time
    // decides (newest first, then id so the order is stable).
    const byNumberDesc = (rows: Row[]) =>
      [...rows].sort((a, b) => Number(b.id) - Number(a.id) || String(b.id).localeCompare(a.id));
    const created = new Map(
      O.map((o) => {
        const t = new Date((o as { created_at?: string | Date | null }).created_at ?? 0).getTime();
        return [o.id, Number.isNaN(t) ? 0 : t];
      }),
    );
    const byCreatedDesc = (rows: Row[]) =>
      [...rows].sort(
        (a, b) =>
          (created.get(b.id) ?? 0) - (created.get(a.id) ?? 0) || String(b.id).localeCompare(a.id),
      );
    const rowsOf: Record<string, Row[]> = {
      vehicle: byNumberDesc(vehicleRows),
      device: byNumberDesc(deviceRows),
      sim: byNumberDesc(simRows),
      operator: byCreatedDesc(operatorRows),
    };

    /* ---------------------------------------------------------------- forms: read */
    const ioOf = (assetId: string) => {
      const rows = IO.filter((r) => r.asset_id === assetId).sort(
        (a, b) => (a.port_no ?? 0) - (b.port_no ?? 0),
      );
      return { rows };
    };
    const reminderId = (label: string | null | undefined, list: readonly string[]) => {
      const i = list.indexOf(label ?? '');
      return i >= 0 ? REMINDER_IDS[i]! : '';
    };
    const getVehicle = (id: string): Values => {
      const a = A.find((x) => x.id === id);
      const d = D.get(id);
      const unit = unitOf.get(id);
      const spec = modelLabel(unit);
      return {
        vehicleId: id,
        sensors: rowsFromIo(ioOf(id).rows, obj(a?.attributes).trackerSensors),
        trackerSaved: modelKey(
          spec?.maker ?? str(obj(obj(a?.attributes).tracker).make),
          spec?.model ?? str(obj(obj(a?.attributes).tracker).model),
        ),
        category: categoryOf(d?.category)?.id ?? d?.category ?? '',
        plateNo: a?.plate_serial ?? '',
        // P-0093: empty when the stored name is just the plate (saved automatically).
        callSign: a?.name && a.name !== (a.plate_serial ?? '') ? a.name : '',
        vehicleType: d?.vehicle_type ?? '',
        operationCode: d?.operation_code ?? '',
        chassisNo: d?.vin ?? '',
        engineNo: d?.engine_no ?? '',
        color: d?.color ?? '',
        make: d?.make ?? '',
        model: d?.model ?? '',
        assetStatus: a?.status ?? '',
        year: d?.year == null ? '' : String(d.year),
        odometer: d?.odometer_km == null ? '' : String(d.odometer_km),
        speedLimit: d?.speed_limit_kmh == null ? '' : String(d.speed_limit_kmh),
        height: d?.height_cm == null ? '' : String(d.height_cm),
        // Matched by its stored value ignoring capitals (P-0095); an old value outside the list stays.
        ownership: vehicleOwnershipOf(d?.ownership) ?? d?.ownership ?? '',
        branch: d?.branch ?? '',
        registrationDate: day(d?.registration_date),
        insuranceExpiry: day(d?.insurance_expiry),
        fcExpiry: day(d?.fc_expiry),
        permitExpiry: day(d?.permit_expiry),
        photo: withNames(docsOf(DOCS, ASSETS, id, 'photo'), d?.photo_name ? [d.photo_name] : []),
        documents: withNames(docsOf(DOCS, ASSETS, id, 'document'), d?.document_names ?? []),
        ...attributesOf(a?.attributes),
        tempSensor: hasTempSensorAnswer(
          a?.attributes,
          () => TS.has(id) || ioHasTempSensor(IO.filter((r) => r.asset_id === id)),
        )
          ? 'Yes'
          : 'No',
        // Temperature Setup shown in the form when the sensor is Yes (29 Dec 2026)
        tempSetup: tempDraftOf(
          TSR.get(id),
          tempInfoOf(a?.attributes),
          (cargoProfiles.data ?? []).find((p) => p.id === TSR.get(id)?.cargo_profile_id),
        ),
        fleetManager: d?.fleet_manager_id ?? '',
        supervisor: d?.supervisor_id ?? '',
        operatorId: d?.operator_id ?? '',
        // By id, not name: two groups may share a name (bug sheet #14).
        group: a?.group_id ?? '',
        geofences: L.filter((l) => l.asset_id === id).map((l) => l.geofence_id),
        fuelType: d?.fuel_type ?? '',
        fuelCapacity: d?.tank_capacity_l == null ? '' : String(d.tank_capacity_l),
        mileage: d?.mileage_km_l == null ? '' : String(d.mileage_km_l),
        oilTankCapacity: d?.oil_capacity_l == null ? '' : String(d.oil_capacity_l),
        costPerLiter: d?.cost_per_l == null ? '' : String(d.cost_per_l),
        maxFuelLevel: d?.max_fuel_level_l == null ? '' : String(d.max_fuel_level_l),
        fuelCalibration: d?.fuel_calibration ?? '',
        trackingType: d?.tracking_type ?? (unit ? 'Tracking' : ''),
        debugMode:
          d?.debugging_mode === 'On' ? 'Enabled' : d?.debugging_mode === 'Off' ? 'Disabled' : '',
        deviceImei: unit?.id ?? '',
        // Saved with the vehicle too, so they stay without an IMEI (bug sheet #13).
        trackerMake: spec?.maker ?? str(obj(obj(a?.attributes).tracker).make),
        trackerModel: spec?.model ?? str(obj(obj(a?.attributes).tracker).model),
      };
    };
    const getDevice = (id: string): Values => {
      const u = U.find((x) => x.id === id);
      const d = UD.get(id);
      const m = modelLabel(u);
      const primary = d?.primary_unit_id ? U.find((x) => x.id === d.primary_unit_id) : undefined;
      return {
        deviceType: d?.device_type === 'Additional Device' ? SECONDARY : PRIMARY,
        primaryImei: primary?.imei ?? '',
        primaryDevice: d?.primary_unit_id ?? '',
        ownership: u ? (u.ownership === 'CUSTOMER' ? OWN_DEVICE : BY_PARTNER) : '',
        deviceName: d?.device_name ?? '',
        imei: u?.imei ?? '',
        serialNo: d?.serial_number ?? '',
        simNo: simOf.get(id)?.id ?? '',
        manufacturer: m?.maker ?? '',
        model: m?.model ?? '',
        purchaseDate: day(d?.purchase_date),
        warrantyExpiry: day(d?.warranty_expiry),
        extendedWarranty: day(d?.extended_warranty),
        expiryReminder: reminderId(d?.expiry_reminder, DEVICE_REMINDERS),
        status: status(d?.active),
        additionalDevices: U.filter((x) => UD.get(x.id)?.primary_unit_id === id).map((x) => {
          const xd = UD.get(x.id);
          const xm = modelLabel(x);
          return {
            id: x.id,
            deviceName: xd?.device_name ?? '',
            imei: x.imei ?? '',
            serialNo: xd?.serial_number ?? '',
            simNo: simOf.get(x.id)?.id ?? '',
            manufacturer: xm?.maker ?? '',
            model: xm?.model ?? '',
            purchaseDate: day(xd?.purchase_date),
            warrantyExpiry: day(xd?.warranty_expiry),
            extendedWarranty: day(xd?.extended_warranty),
            expiryReminder: reminderId(xd?.expiry_reminder, DEVICE_REMINDERS),
            status: status(xd?.active),
          };
        }),
      };
    };
    const getSim = (id: string): Values => {
      const c = C.find((x) => x.id === id);
      const d = SD.get(id);
      const r = reminderId(d?.expiry_reminder, SIM_REMINDERS);
      return {
        ownership: c ? (c.ownership === 'CUSTOMER' ? OWN_SIM : BY_PARTNER) : '',
        simNo: c?.number ?? '',
        serialNo: c?.identifier ?? '',
        pinCode: d?.pin_code ?? '',
        pukCode: d?.puk_code ?? '',
        supportNo: d?.support_number ?? '',
        provider: c?.provider ?? '',
        plan: d?.plan ?? '',
        purchaseDate: day(d?.purchase_date),
        subscriptionDate: day(d?.subscription_date),
        expiryReminder: c?.reminders?.length
          ? c.reminders.map((x) => reminderId(x, SIM_REMINDERS)).filter(Boolean)
          : r
            ? [r]
            : [],
        status: status(d?.active),
      };
    };
    const getOperator = (id: string): Values => {
      const o = O.find((x) => x.id === id);
      if (!o) return {};
      return {
        name: o.name,
        tagId: o.tag_id ?? '',
        designation: o.designation ?? '',
        email: o.email ?? '',
        contactNo: o.contact_no ?? '',
        emergencyContact: o.emergency_contact_no ?? '',
        address1: o.address_line1 ?? '',
        address2: o.address_line2 ?? '',
        city: o.city ?? '',
        state: o.state ?? '',
        country: o.country ?? '',
        postalCode: o.postal_code ?? '',
        branchLocation: o.branch_location ?? '',
        dob: day(o.date_of_birth),
        doj: day(o.date_of_joining),
        dol: day(o.date_of_leaving),
        insuranceNo: o.insurance_number ?? '',
        licenseNo: o.license_number ?? '',
        licenseCategory: o.license_category ?? '',
        licenseExpiry: day(o.license_expiry),
        status: o.status ?? 'Active',
        idProof:
          withNames(
            docsOf(DOCS, OPERATORS, id, 'id_proof'),
            o.id_proof_name ? [o.id_proof_name] : [],
          )[0] ?? null,
        licenseProof:
          withNames(
            docsOf(DOCS, OPERATORS, id, 'license_proof'),
            o.license_proof_name ? [o.license_proof_name] : [],
          )[0] ?? null,
        documents: withNames(docsOf(DOCS, OPERATORS, id, 'document'), o.document_names ?? []),
      };
    };

    /* ---------------------------------------------------------------- choice lists */
    // The Device form: models the company can choose, plus those of the devices it already has.
    const deviceList = offeredList(catalogue);
    for (const u of U) {
      const m = modelLabel(u);
      if (!m?.maker || !m.model) continue;
      const l = (deviceList[m.maker] ??= []);
      if (!l.includes(m.model)) l.push(m.model);
    }
    const simLabel = (c: (typeof C)[number]) =>
      `${c.number ?? c.identifier ?? c.id}${c.provider ? ` · ${c.provider}` : ''}`;
    const deviceOptions = (): Lists => ({
      manufacturers: Object.keys(deviceList).sort().map((m) => ({ id: m, label: m })),
      deviceModels: Object.entries(deviceList).flatMap(([mk, ms]) =>
        ms.map((m) => ({ id: m, label: m, parent: mk })),
      ),
      sims: C.map((c) => ({ id: c.id, label: simLabel(c), usedBy: c.device_unit_id ?? undefined })),
      // A secondary device's primary (bug sheet #29): primary devices only.
      primaryDevices: U.filter((u) => UD.get(u.id)?.device_type !== 'Additional Device').map(
        (u) => ({ id: u.id, label: u.imei ?? u.id }),
      ),
    });
    const vehicleOptions = (): Lists => {
      const fromDetails = (k: 'vehicle_type' | 'color' | 'make' | 'model') =>
        [...D.values()].map((d) => d[k]).filter(Boolean) as string[];
      const makes = merge(VEHICLE_BASE.makes, lookup('make'), fromDetails('make'));
      // Each model belongs to a make (bug sheet #28): an added model keeps the make it was added
      // under, a vehicle's model its make, a standard model the make its name starts with.
      const first = (x: string) => x.trim().split(/\s+/)[0]!.toLowerCase();
      const guessMake = (model: string) =>
        makes.find((mk) => model.toLowerCase().startsWith(mk.id.toLowerCase()))?.id ??
        makes.find((mk) => first(mk.id) === first(model))?.id;
      const models: ListItem[] = [];
      const addModel = (id: string, parent?: string) => {
        if (id && !models.some((x) => x.id === id))
          models.push({ id, label: id, parent: parent || guessMake(id) });
      };
      lookup('model').forEach((x) => addModel(x.id, x.parent));
      [...D.values()].forEach((d) => d.model && addModel(d.model, d.make ?? undefined));
      VEHICLE_BASE.models.forEach((x) => addModel(x));
      // IMEIs that other vehicles hold as dashcam or trailer devices (bug sheet #24).
      const reserved = new Map<string, string>();
      for (const a of A) {
        const at = obj(a.attributes);
        const dc = str(obj(at.dashcam).imei);
        if (dc) reserved.set(dc, a.id);
        if (Array.isArray(at.trailers))
          for (const t of at.trailers) if (str(obj(t).imei)) reserved.set(str(obj(t).imei), a.id);
      }
      return {
        categories: CATEGORIES.map((c) => ({ id: c.id, label: c.label, image: c.image })),
        vehicleTypes: merge(
          VEHICLE_BASE.vehicleTypes,
          lookup('vehicle_type'),
          fromDetails('vehicle_type'),
        ),
        colors: merge(VEHICLE_BASE.colors, lookup('color'), fromDetails('color')),
        makes,
        models,
        // Fuel tank shapes: the design's list plus any shape added on a vehicle ("+ Add" keeps it
        // with that vehicle in asset_info.fuelMonitoring; vehicle_lookups has no kind for it).
        tankShapes: merge(
          TANK_SHAPES,
          [],
          A.flatMap((a) => {
            const at = obj(a.attributes);
            const trailers = Array.isArray(at.trailers) ? at.trailers.map(obj) : [];
            return [at, ...trailers].map((x) => str(obj(x.fuelMonitoring).tankShape));
          }),
        ),
        // Only users with that role (bug sheet #26): R4 Fleet Manager, R5 Fleet Supervisor.
        fleetManagers: US.filter((u) => u.role_id === 'R4').map((u) => ({
          id: u.id,
          label: u.name ?? u.email ?? u.id,
        })),
        supervisors: US.filter((u) => u.role_id === 'R5').map((u) => ({
          id: u.id,
          label: u.name ?? u.email ?? u.id,
        })),
        // usedBy = the vehicle that holds the device (tracker, dashcam or trailer): the form lists
        // only free devices (bug sheet #7, #24).
        devices: U.filter((u) => UD.get(u.id)?.active !== false || u.asset_id).map((u) => {
          const m = modelLabel(u);
          return {
            id: u.id,
            label: `${u.imei ?? u.id}${m?.model ? ` · ${m.model}` : ''}`,
            usedBy: u.asset_id ?? reserved.get(u.id),
          };
        }),
        deviceHolders: U.filter((u) => u.asset_id).map((u) => ({
          id: u.id,
          label: plateOf(u.asset_id),
          parent: u.asset_id!,
        })),
        deviceSpecs: U.map((u) => ({
          id: u.id,
          label: modelLabel(u)?.model ?? '',
          parent: modelLabel(u)?.maker ?? '',
        })),
        groups: G.map((g) => ({ id: g.id, label: g.name, parent: g.parent_id ?? undefined })),
        // An inactive operator is shown but cannot be newly assigned (bug sheet #27).
        operators: O.map((o) => ({
          id: o.id,
          label: o.status === 'Inactive' ? `${o.name} (Inactive)` : o.name,
          disabled: o.status === 'Inactive',
        })),
        // Each zone under the shape it was saved with (P-0105), read as Geo Configuration does
        // (geo/zones.ts): Circle, Polygon / Freeform, Roadmap (a line), Landmark (a pin).
        geofences: F.map((f): ZoneItem => {
          const shape = String(f.shape ?? '');
          const pts = Array.isArray(f.points)
            ? (f.points as [number, number][]).map(
                (p) => [Number(p[0]), Number(p[1])] as [number, number],
              )
            : [];
          const centre =
            f.center_lat != null && f.center_lng != null
              ? ([Number(f.center_lat), Number(f.center_lng)] as [number, number])
              : undefined;
          const base = { id: f.id, label: f.name };
          if (shape === 'Circle')
            return {
              ...base,
              shape: 'circle',
              geometry: { center: centre, radius: Number(f.radius_m) },
            };
          if (shape === 'Roadmap') return { ...base, shape: 'roadmap', geometry: { points: pts } };
          if (shape === 'Landmark') return { ...base, shape: 'landmark', geometry: { point: centre } };
          if (shape === 'Polygon' || shape === 'Freeform')
            return { ...base, shape: 'freeform', geometry: { points: pts } };
          // Unknown or missing shape: listed under Freeform, not drawn.
          if (!WARNED_SHAPES.has(f.id)) {
            WARNED_SHAPES.add(f.id);
            console.warn(`Geofence "${f.name}" (${f.id}) has an unknown shape "${shape}".`);
          }
          return { ...base, shape: 'freeform' };
        }),
      };
    };
    const options = (m: string): Lists => {
      if (m === 'device') return deviceOptions();
      if (m === 'sim')
        return {
          providers: merge(
            ['Airtel', 'Jio', 'Vi', 'BSNL'],
            lookup('sim_provider'),
            C.map((c) => c.provider ?? ''),
          ),
          plans: lookup('sim_plan'),
        };
      if (m === 'operator')
        return {
          cities: merge(
            OPERATOR_LISTS.cities,
            coreList('City'),
            O.map((o) => o.city ?? ''),
          ),
          states: merge(
            OPERATOR_LISTS.states,
            coreList('State'),
            O.map((o) => o.state ?? ''),
          ),
        };
      return vehicleOptions();
    };

    /* ---------------------------------------------------------------- save */
    const run = async (batch: Batch) => {
      try {
        await save.mutateAsync(batch);
      } catch (e) {
        // The database's duplicate-plate refusal in plain words, on the field (bug sheet #75).
        if (/tracked_asset_code/.test(errText(e)))
          throw new FieldProblem(PLATE_TAKEN(), { plateNo: PLATE_TAKEN() });
        throw e;
      }
    };
    // The company's own partner first; before, a company with no devices yet saved them with no partner.
    const dealerId =
      companyRow.data?.[0]?.dealer_id ?? U.find((u) => u.owner_dealer_id)?.owner_dealer_id ?? null;
    const modelIdOf = (maker: unknown, model: unknown) =>
      (models.data ?? []).find((m) => m.maker === str(maker) && m.model === str(model))?.id ?? null;
    const modelName = (maker: unknown, model: unknown) =>
      (models.data ?? []).find((m) => m.maker === str(maker) && m.model === str(model))?.model ??
      null;

    const norm = (x: unknown) => str(x).replace(/\s+/g, '').toUpperCase();
    /** Plates are compared without spaces or case, over every vehicle (bug sheet #37). */
    const plateTaken = (id: string | null, plate: unknown) =>
      !!norm(plate) && A.some((a) => a.id !== id && norm(a.plate_serial) === norm(plate));
    const unlink = (u: { id: string }) => ({
      id: Number(u.id),
      primary_unit_id: null,
      device_type: 'Primary Device',
    });
    /** Sensors the chosen device cannot take, by form key (the tracker, and each trailer). */
    const sensorErrors = (v: Values): Record<string, string> => {
      const out: Record<string, string> = {};
      if (str(v.trackingType) !== 'Dashcam') {
        const e = sensorsProblem(
          catalogue,
          trackerFrom({ ...v, make: v.trackerMake, model: v.trackerModel, savedModel: v.trackerSaved }),
        );
        if (e) out.sensors = t('src.tracking', { msg: e });
      }
      (Array.isArray(v.trailers) ? v.trailers : []).forEach((x, i) => {
        const e = sensorsProblem(catalogue, trackerFrom(obj(x)));
        if (e) out[`trailers.${i}`] = `${t('veh.trailerN', { n: i + 1 })} › ${e}`;
      });
      return out;
    };
    const saveVehicle = async (id: string | null, v: Values, touched?: string[]) => {
      // Multi-Edit checks only the fields it changes (bug sheet #12).
      const need = (k: string) => !touched || touched.includes(k);
      // The Fuel section's fields are optional (18 Dec 2026, the developer's request).
      const errs = [
        ...(['category', 'plateNo', 'model', 'trackingType'] as const)
          .filter((k) => need(k) && !str(v[k]))
          .map((k) => t('src.required', { label: t(`src.label.${k}`) })),
      ];
      const speed = str(v.speedLimit);
      if (speed && (!Number.isInteger(Number(speed)) || Number(speed) < 1 || Number(speed) > 300))
        errs.push(t('src.speedLimit'));
      // Errors that belong to a field are also shown on it (bug sheet, Manage #52 / #75).
      const onField: Record<string, string> = {};
      if (need('plateNo') && plateTaken(id, v.plateNo)) {
        onField.plateNo = PLATE_TAKEN();
        errs.push(PLATE_TAKEN());
      }
      const tracker = trackerFrom({ ...v, make: v.trackerMake, model: v.trackerModel });
      // A new vehicle without a sensor list (Bulk Upload): Engine on Digital input 1, as in the form.
      if (!id && !Array.isArray(v.sensors))
        tracker.sensors = withEngine(findModel(catalogue, tracker.make, tracker.model), []);
      const type = str(v.trackingType);
      if (['sensors', 'trailers', 'trackerModel', 'deviceImei'].some(need))
        for (const [k, e] of Object.entries(sensorErrors(v))) {
          onField[k] = e;
          errs.push(e);
        }
      const trackerTouched = ['trackingType', 'trackerMake', 'trackerModel'].some(need);
      if (type && type !== 'Dashcam' && trackerTouched) {
        if (!tracker.make) onField.trackerMake = t('src.trackerMakeRequired');
        if (!tracker.model) onField.trackerModel = t('src.trackerModelRequired');
        if (!tracker.make && !tracker.model) errs.push(t('src.trackingBothMissing'));
        else if (!tracker.make) errs.push(t('src.trackingMakeMissing'));
        else if (!tracker.model) errs.push(t('src.trackingModelMissing'));
      }
      const cal =
        need('fuelMonitoring') || need('fuelCapacity')
          ? calibrationError(tracker.fuelMonitoring, Number(v.fuelCapacity) || null)
          : null;
      if (cal) errs.push(t('src.tracking', { msg: cal }));
      // Fuel alert detection values (Fuel Filled / Theft / Drain, 14 Dec 2026). Mandatory since 22 Dec 2026
      // (prompt P-0046) on a vehicle that shows them: Fuel monitoring bought, not a Dashcam, a fuel
      // sensor on any interface (the block's condition in the form).
      const detRequired =
        fuelOn && type !== 'Dashcam' && hasFuelSensor(tracker);
      const det = need('fuelMonitoring')
        ? detectionError(tracker.fuelMonitoring, detRequired)
        : null;
      if (det) errs.push(t('src.tracking', { msg: det }));
      // Temperature Setup in the form (29 Dec 2026): the same checks as Manage › Temperature Setup
      // 29 Dec 2026: the tracker's temperature input decides it (no Yes / No question any more)
      const tempYes = type !== 'Dashcam' && hasTempSensor(tracker);
      // (Multi-Edit that does not touch the tracker keeps each vehicle's own answer)
      if (!touched || ['trackingType', 'sensors', 'trackerModel'].some(need)) v = { ...v, tempSensor: tempYes ? 'Yes' : 'No' };
      const tempDraft = tempYes && need('tempSetup') && v.tempSetup ? (v.tempSetup as TempDraft) : null;
      // each temperature sensor row is a probe (30 Dec 2026, P-0154)
      const tempSources = tempSourcesOf(tracker.sensors);
      if (tempDraft) {
        const te = tempDraftErrors(tempDraft, tempSources);
        for (const [k, m] of Object.entries(te)) onField['tempSetup.' + k] = m!;
        if (Object.keys(te).length) errs.push(t('src.tempSetup'));
      }
      if (errs.length) throw new FieldProblem(errs.join(' '), onField);
      // New vehicles get their id from core.tracked_asset's sequence.
      const assetNo = id ? Number(id) : (await nextIds('tracked_asset'))[0]!;
      const assetId = String(assetNo);
      const group = G.find((g) => g.id === str(v.group));
      const now = new Date().toISOString();
      const asset: Rec = {
        id: assetNo,
        // The call sign is optional (P-0093): empty saves the plate number (name is NOT NULL).
        name: str(v.callSign) || str(v.plateNo),
        code: str(v.plateNo),
        group_id: group ? Number(group.id) : null,
        updated_at: now,
      };
      const st = str(v.assetStatus);
      if (st === 'Active' || st === 'Inactive' || st === 'Maintenance')
        asset.status = assetStatusCode(st);
      const { io: ioRows, map } = ioFromRows(assetId, tracker.sensors);
      asset.asset_info = attributesFrom(v, withSensor(tracker), map);
      const tempSave = tempDraft ? tempSaveOf(tempDraft, assetNo, company, tempSources) : null;
      if (tempSave) {
        const info = asset.asset_info as Rec;
        info.temperature = tempInfoSaved(obj(info.temperature), tempSave);
      }
      const detail: Rec = {
        asset_id: assetNo,
        category: orNull(v.category),
        vehicle_type: orNull(v.vehicleType),
        operation_code: orNull(v.operationCode),
        vin: orNull(v.chassisNo),
        engine_no: orNull(v.engineNo),
        color: orNull(v.color),
        make: orNull(v.make),
        model: orNull(v.model),
        year: numOrNull(v.year),
        odometer_km: numOrNull(v.odometer),
        speed_limit_kmh: numOrNull(v.speedLimit),
        height_cm: numOrNull(v.height),
        ownership: vehicleOwnershipOf(v.ownership) ?? (str(v.ownership) || null),
        branch: orNull(v.branch),
        registration_date: orNull(v.registrationDate),
        insurance_expiry: orNull(v.insuranceExpiry),
        fc_expiry: orNull(v.fcExpiry),
        permit_expiry: orNull(v.permitExpiry),
        photo_name: names(v.photo)[0] ?? null,
        document_names: names(v.documents),
        fleet_manager_id: num(v.fleetManager),
        supervisor_id: num(v.supervisor),
        operator_id: orNull(v.operatorId),
        fuel_type: orNull(v.fuelType),
        tank_capacity_l: numOrNull(v.fuelCapacity),
        mileage_km_l: numOrNull(v.mileage),
        oil_capacity_l: numOrNull(v.oilTankCapacity),
        cost_per_l: numOrNull(v.costPerLiter),
        max_fuel_level_l: numOrNull(v.maxFuelLevel),
        fuel_calibration: orNull(v.fuelCalibration),
        tracking_type: TRACKING_TYPES.includes(type) ? type : null,
        debugging_mode:
          tracker.debugMode === 'Enabled' ? 'On' : tracker.debugMode === 'Disabled' ? 'Off' : null,
        updated_at: now,
      };
      const batch: Batch = { upserts: [], updates: [], deletes: [] };
      if (id) batch.updates!.push({ table: 'tracked_asset', rows: [asset] });
      else
        batch.upserts!.push({
          table: 'tracked_asset',
          rows: [
            {
              ...asset,
              public_id: crypto.randomUUID(),
              company_id: company,
              asset_type: 'VEHICLE',
              asset_type_id: 'AT1',
              status: asset.status ?? 'ACTIVE',
            } as Rec,
          ],
        });
      batch.upserts!.push({ table: 'vehicle_details', rows: [detail] });
      if (tempSave) batch.upserts!.push({ table: 'vehicle_temp_settings', rows: [tempSave.row as Rec] });
      // Tracker inputs and outputs: one vehicle_io row per sensor.
      if (ioRows.length) batch.upserts!.push({ table: 'vehicle_io', rows: ioRows });
      const keep = new Set(ioRows.map((r) => r.id));
      const stale = ioOf(assetId).rows.filter((r) => !keep.has(r.id));
      if (stale.length)
        batch.deletes!.push({ table: 'vehicle_io', keys: stale.map((r) => ({ id: r.id })) });
      // The tracker device: core.device.asset_id.
      const dev = str(v.deviceImei);
      const was = unitOf.get(assetId);
      if (was && was.id !== dev)
        batch.updates!.push({
          table: 'device',
          rows: [{ id: Number(was.id), asset_id: null, status: 'IN_STOCK' }],
        });
      if (dev && was?.id !== dev)
        batch.updates!.push({
          table: 'device',
          rows: [{ id: Number(dev), asset_id: assetNo, status: 'ACTIVE' }],
        });
      // Geofences.
      const want = strList(v.geofences);
      const have = L.filter((l) => l.asset_id === assetId).map((l) => l.geofence_id);
      const added = want.filter((g) => !have.includes(g));
      if (added.length)
        batch.upserts!.push({
          table: 'vehicle_geofences',
          rows: added.map((g) => ({ asset_id: assetNo, geofence_id: g })),
        });
      const gone = have.filter((g) => !want.includes(g));
      if (gone.length)
        batch.deletes!.push({
          table: 'vehicle_geofences',
          keys: gone.map((g) => ({ asset_id: assetNo, geofence_id: g })),
        });
      // Photo and documents: core.documents (the names stay in vehicle_details too).
      saveDocs(batch, DOCS, {
        companyId,
        ownerTable: ASSETS,
        ownerId: assetId,
        kind: 'photo',
        files: (v.photo as FileRef[]) ?? [],
      });
      saveDocs(batch, DOCS, {
        companyId,
        ownerTable: ASSETS,
        ownerId: assetId,
        kind: 'document',
        files: (v.documents as FileRef[]) ?? [],
      });
      // Default alerts of a new vehicle come ONLY from the Partner Portal (Setup › Default alerts),
      // never from a list in the customer app (developer's request, 15 Dec 2026: the fixed Fuel
      // Filling / Theft / Drain of 9 Dec are gone). Fuel alerts of that list need a fuel sensor and
      // a company with Fuel Monitoring (dev/irfan, 11 Dec). Same transaction as the vehicle; never
      // ones the company's plan lacks.
      const hasFuel = fuelOn && type !== 'Dashcam' && hasFuelSensor(tracker);
      // Temperature alerts of that list need a temperature sensor (22 Dec 2026, like fuel)
      // 22 Dec 2026: the form's "Temperature sensor installed" answer decides it
      const hasTemp = tempYes;
      let note = '';
      if (!id) {
        const defs = await newVehicleAlerts.rowsFor(assetNo, { hasFuel, hasTemp });
        note = defs.note;
        if (defs.configs.length)
          batch.upserts!.push(
            { table: 'alert_configs', rows: defs.configs as Rec[] },
            { table: 'rule_settings', rows: defs.settings as Rec[] },
          );
      }
      await run(batch);
      return { id: assetId, note };
    };

    /** One core.device row (the device details are its own columns) and its SIM link. */
    const deviceRowsFor = (
      id: number,
      v: Rec,
      type: 'Primary Device' | 'Additional Device',
      primary: number | null,
      isNew: boolean,
    ): Batch => {
      const reminder = REMINDER_IDS.indexOf(str(v.expiryReminder));
      const unit: Rec = {
        id,
        imei: str(v.imei).replace(/\s/g, '').toUpperCase(),
        model_id: num(modelIdOf(v.manufacturer, v.model)),
        model: modelName(v.manufacturer, v.model),
        device_type: type,
        primary_unit_id: primary,
        device_name: orNull(v.deviceName),
        serial_no: orNull(v.serialNo),
        purchase_date: orNull(v.purchaseDate),
        warranty_expiry: orNull(v.warrantyExpiry),
        additional_warranty: orNull(v.extendedWarranty),
        expiry_reminder: reminder >= 0 ? DEVICE_REMINDERS[reminder] : null,
        active: str(v.status) !== 'Inactive',
      };
      const own = ownershipOf(v.ownership, isNew);
      if (own) unit.ownership = own;
      const b: Batch = { upserts: [], updates: [] };
      if (isNew)
        b.upserts!.push({
          table: 'device',
          rows: [
            {
              ...unit,
              public_id: crypto.randomUUID(),
              protocol: 'GENERIC',
              company_id: company,
              owner_dealer_id: dealerId,
              status: 'IN_STOCK',
            },
          ],
        });
      else b.updates!.push({ table: 'device', rows: [unit] });
      // The SIM: core.device.sim_card_id (one device per SIM: another device holding it lets go first).
      const sim = str(v.simNo);
      const oldSim = simOf.get(String(id));
      if (sim && oldSim?.id !== sim) {
        const holder = C.find((c) => c.id === sim)?.device_unit_id;
        if (holder && holder !== String(id))
          b.updates!.push({ table: 'device', rows: [{ id: Number(holder), sim_card_id: null }] });
        b.updates!.push({ table: 'device', rows: [{ id, sim_card_id: Number(sim) }] });
      } else if (!sim && oldSim)
        b.updates!.push({ table: 'device', rows: [{ id, sim_card_id: null }] });
      return b;
    };
    const saveDevice = async (id: string | null, input: Values) => {
      // P-0094: an existing device keeps its stored IMEI (the field is read-only in Edit mode).
      const storedImei = id ? U.find((u) => u.id === id)?.imei : null;
      const v: Values = storedImei ? { ...input, imei: storedImei } : input;
      if (!modelIdOf(v.manufacturer, v.model))
        throw new Error(t('src.pickModel'));
      const extras = str(v.deviceType) === SECONDARY ? [] : extrasOf(v.additionalDevices);
      const others = U.map((u) => ({ id: u.id, imei: u.imei ?? '', simId: simOf.get(u.id)?.id }));
      const bad = extraErrors(v, extras, others, id)
        .flatMap((e, i) =>
          Object.keys(e).length
            ? [
                t('src.additionalDevice', {
                  n: i + 1,
                  list: Object.values(e).join(t('list.comma')),
                }),
              ]
            : [],
        )
        .slice(0, 3);
      if (bad.length) throw new Error(bad.join(' '));
      const imei = str(v.imei).replace(/\s/g, '').toUpperCase();
      if (U.some((u) => u.id !== id && (u.imei ?? '').toUpperCase() === imei))
        throw new FieldProblem(IMEI_TAKEN(), { imei: IMEI_TAKEN() });
      const secondary = str(v.deviceType) === SECONDARY;
      const children = id ? U.filter((u) => u.primary_unit_id === id) : [];
      // A primary with additional devices can't become secondary (bug sheet #8).
      if (secondary && children.length) {
        const msg = HAS_EXTRAS(children.map((u) => u.imei ?? u.id));
        throw new FieldProblem(msg, { deviceType: msg });
      }
      // A secondary device keeps / gets its primary (bug sheet #9, #29).
      const primaryNo = secondary ? num(v.primaryDevice) : null;
      if (secondary && !primaryNo)
        throw new FieldProblem(PRIMARY_NEEDED(), { primaryDevice: PRIMARY_NEEDED() });
      // New devices get their ids from core.device's sequence.
      const fresh = (id ? 0 : 1) + extras.filter((x) => !x.id).length;
      const ids = fresh ? await nextIds('device', fresh) : [];
      const unitNo = id ? Number(id) : ids.shift()!;
      const parts = [
        deviceRowsFor(
          unitNo,
          v,
          secondary ? 'Additional Device' : 'Primary Device',
          primaryNo,
          !id,
        ),
      ];
      for (const x of extras)
        parts.push(
          deviceRowsFor(
            x.id ? Number(x.id) : ids.shift()!,
            // an additional device takes its primary device's ownership
            { ...(x as unknown as Rec), ownership: v.ownership } as Rec,
            'Additional Device',
            unitNo,
            !x.id,
          ),
        );
      const removed = U.filter(
        (u) => u.primary_unit_id === String(unitNo) && !extras.some((x) => x.id === u.id),
      );
      // Devices taken out of the Additional Device list are unlinked, never deleted (#8).
      const batch: Batch = {
        upserts: parts.flatMap((p) => p.upserts ?? []),
        updates: [
          ...parts.flatMap((p) => p.updates ?? []),
          ...(removed.length ? [{ table: 'device' as const, rows: removed.map(unlink) }] : []),
        ],
      };
      await run(batch);
      return { id: String(unitNo) };
    };
    const saveSim = async (id: string | null, v: Values) => {
      const old = C.find((c) => c.id === id);
      const cid = id ? Number(id) : (await nextIds('sim_card'))[0]!;
      const reminder = REMINDER_IDS.indexOf(strList(v.expiryReminder)[0] ?? '');
      const reminders = strList(v.expiryReminder)
        .map((r) => SIM_REMINDERS[REMINDER_IDS.indexOf(r)])
        .filter((r): r is (typeof SIM_REMINDERS)[number] => !!r);
      // P-0106: an existing SIM keeps its stored number (read-only in Edit mode).
      const number = (id ? old?.number : null) || str(v.simNo) || null;
      const row: Rec = {
        id: cid,
        reminders,
        msisdn: number,
        // core.sim_card.iccid is required: the SIM number stands in until the ICCID is known.
        iccid: str(v.serialNo) || old?.identifier || number || `SIM-${cid}`,
        provider: orNull(v.provider),
        identifier_type: 'ICCID',
        // An emptied PIN / PUK is removed (bug sheet #23): the form shows the saved value.
        pin_code: orNull(v.pinCode),
        puk_code: orNull(v.pukCode),
        support_no: orNull(v.supportNo),
        plan: orNull(v.plan),
        purchase_date: orNull(v.purchaseDate),
        subscription_date: orNull(v.subscriptionDate),
        expiry_reminder: reminder >= 0 ? SIM_REMINDERS[reminder] : null,
        active: str(v.status) !== 'Inactive',
      };
      const own = ownershipOf(v.ownership, !id);
      if (own) row.ownership = own;
      const batch: Batch = id
        ? { updates: [{ table: 'sim_card', rows: [row] }] }
        : {
            upserts: [
              {
                table: 'sim_card',
                rows: [
                  {
                    ...row,
                    public_id: crypto.randomUUID(),
                    company_id: company,
                    owner_dealer_id: dealerId,
                    status: 'IN_STOCK',
                    billing: 'Bundled',
                  },
                ],
              },
            ],
          };
      await run(batch);
      return { id: String(cid) };
    };
    const saveOperator = async (id: string | null, v: Values) => {
      const dates = operatorDateFieldErrors(v);
      const errs = [
        // Tag ID is mandatory (P-0079), also when an old operator without one is edited.
        ...(['name', 'tagId', 'contactNo', 'address1', 'city', 'state', 'country', 'postalCode'] as const)
          .filter((k) => !str(v[k]))
          .map((k) => t('src.required', { label: t(`src.opLabel.${k}`) })),
        ...Object.values(dates),
      ];
      const onField: Record<string, string> = { ...dates };
      if (!str(v.tagId)) onField.tagId = t('src.required', { label: t('src.opLabel.tagId') });
      // The same company's Tag IDs are unique, ignoring capitals and end spaces (P-0079).
      const tag = str(v.tagId).toLowerCase();
      if (tag && O.some((o) => o.id !== id && str(o.tag_id).toLowerCase() === tag)) {
        onField.tagId = t('src.tagTaken');
        errs.push(t('src.tagTaken'));
      }
      if (errs.length) throw new FieldProblem(errs.join(' '), onField);
      const oid = id ?? newId('OP', companyId);
      const row: Rec = {
        id: oid,
        company_id: company,
        name: str(v.name),
        tag_id: orNull(v.tagId),
        designation: orNull(v.designation),
        email: orNull(v.email),
        contact_no: orNull(v.contactNo),
        emergency_contact_no: orNull(v.emergencyContact),
        address_line1: orNull(v.address1),
        address_line2: orNull(v.address2),
        city: orNull(v.city),
        state: orNull(v.state),
        country: orNull(v.country),
        postal_code: orNull(v.postalCode),
        branch_location: orNull(v.branchLocation),
        date_of_birth: orNull(v.dob),
        date_of_joining: orNull(v.doj),
        date_of_leaving: orNull(v.dol),
        insurance_number: orNull(v.insuranceNo),
        license_number: orNull(v.licenseNo),
        license_category: orNull(v.licenseCategory),
        license_expiry: orNull(v.licenseExpiry),
        status: str(v.status) === 'Inactive' ? 'Inactive' : 'Active',
        id_proof_name: (v.idProof as FileRef | null)?.name ?? null,
        license_proof_name: (v.licenseProof as FileRef | null)?.name ?? null,
        document_names: names(v.documents),
        updated_at: new Date().toISOString(),
      };
      const batch: Batch = { upserts: [{ table: 'operators', rows: [row] }] };
      const one = (f: unknown) => (f ? [f as FileRef] : []);
      saveDocs(batch, DOCS, {
        companyId,
        ownerTable: OPERATORS,
        ownerId: oid,
        kind: 'id_proof',
        files: one(v.idProof),
      });
      saveDocs(batch, DOCS, {
        companyId,
        ownerTable: OPERATORS,
        ownerId: oid,
        kind: 'license_proof',
        files: one(v.licenseProof),
      });
      saveDocs(batch, DOCS, {
        companyId,
        ownerTable: OPERATORS,
        ownerId: oid,
        kind: 'document',
        files: (v.documents as FileRef[]) ?? [],
      });
      await run(batch);
      return { id: oid };
    };

    const remove = async (m: string, id: string) => {
      if (m === 'vehicle') {
        if (subscribed.has(id)) throw new Error(SUBSCRIBED());
        const unit = unitOf.get(id);
        const no = Number(id);
        await run({
          updates: unit
            ? [
                {
                  table: 'device',
                  rows: [{ id: Number(unit.id), asset_id: null, status: 'IN_STOCK' }],
                },
              ]
            : [],
          deletes: [
            {
              table: 'vehicle_geofences',
              keys: L.filter((l) => l.asset_id === id).map((l) => ({
                asset_id: no,
                geofence_id: l.geofence_id,
              })),
            },
            {
              table: 'vehicle_io',
              keys: IO.filter((r) => r.asset_id === id).map((r) => ({ id: r.id })),
            },
            { table: 'vehicle_details', keys: D.has(id) ? [{ asset_id: no }] : [] },
            { table: 'tracked_asset', keys: [{ id: no }] },
            ...docKeys(ASSETS, id),
          ],
        });
      } else if (m === 'device') {
        // The SIM link is a column of the device: deleting the device frees the SIM.
        // Its additional devices are unlinked first (bug sheet #31; the popup says so).
        const kids = U.filter((u) => u.primary_unit_id === id);
        await run({
          updates: kids.length ? [{ table: 'device', rows: kids.map(unlink) }] : [],
          deletes: [{ table: 'device', keys: [{ id: Number(id) }] }],
        });
      } else if (m === 'sim') {
        const holder = C.find((c) => c.id === id)?.device_unit_id;
        await run({
          updates: holder
            ? [{ table: 'device', rows: [{ id: Number(holder), sim_card_id: null }] }]
            : [],
          deletes: [{ table: 'sim_card', keys: [{ id: Number(id) }] }],
        });
      } else
        await run({ deletes: [{ table: 'operators', keys: [{ id }] }, ...docKeys(OPERATORS, id)] });
    };

    const LOOKUP_KIND: Record<string, string> = {
      vehicleTypes: 'vehicle_type',
      colors: 'color',
      makes: 'make',
      models: 'model',
      providers: 'sim_provider',
      plans: 'sim_plan',
    };
    const addOption = async (
      m: string,
      list: string,
      value: string,
      parent?: string,
    ): Promise<ListItem> => {
      const v = value.trim();
      if (list === 'groups') {
        const [gid] = await nextIds('asset_group');
        await run({
          upserts: [
            {
              table: 'asset_group',
              rows: [
                {
                  id: gid,
                  public_id: crypto.randomUUID(),
                  company_id: company,
                  name: v,
                  parent_id: nid(parent),
                  solution_code: 'VEHICLE',
                },
              ],
            },
          ],
        });
        return { id: String(gid), label: v, parent };
      }
      const kind = LOOKUP_KIND[list];
      if (kind) {
        await run({
          upserts: [
            {
              table: 'vehicle_lookups',
              rows: [
                {
                  id: `LK-${kind}${TAG}${crypto.randomUUID().slice(0, 8)}`,
                  kind,
                  value: v,
                  parent: parent ?? null,
                } as Rec,
              ],
            },
          ],
        });
        return { id: v, label: v, parent };
      }
      if (m === 'operator' && (list === 'cities' || list === 'states')) {
        // core.lookups, list 'City' / 'State' (id LK-CITY-<slug>).
        const kindName = list === 'cities' ? 'City' : 'State';
        await run({
          upserts: [
            {
              table: 'lookups',
              rows: [
                {
                  id: `LK-${kindName.toUpperCase()}${TAG}${slug(v)}`,
                  list: kindName,
                  value: v,
                  active: true,
                },
              ],
            },
          ],
        });
        return { id: v, label: v };
      }
      throw new Error(t('src.listClosed'));
    };

    const source: ModuleSource = {
      rows: (m) => ({ rows: rowsOf[m] ?? [], loading, error }),
      get: (m, id) =>
        m === 'vehicle'
          ? getVehicle(id)
          : m === 'device'
            ? getDevice(id)
            : m === 'sim'
              ? getSim(id)
              : getOperator(id),
      options,
      save: (m, id, v, opts) =>
        m === 'vehicle'
          ? saveVehicle(id, v, opts?.touched)
          : m === 'device'
            ? saveDevice(id, v)
            : m === 'sim'
              ? saveSim(id, v)
              : saveOperator(id, v),
      remove,
      addOption,
      check: (m, id, v) => {
        const digits = (x: unknown) => norm(x).replace(/^\+/, '');
        const checks = recordChecks(m, id, v, {
          plateTaken: (x) => plateTaken(id, x),
          imeiTaken: (x) => !!norm(x) && U.some((u) => u.id !== id && norm(u.imei) === norm(x)),
          simTaken: (x) =>
            !!digits(x) && C.some((c) => c.id !== id && digits(c.number) === digits(x)),
          iccidTaken: (x) =>
            !!norm(x) && C.some((c) => c.id !== id && norm(c.identifier) === norm(x)),
          tagTaken: (x) => !!norm(x) && O.some((o) => o.id !== id && norm(o.tag_id) === norm(x)),
          extrasOf: (deviceId) =>
            U.filter((u) => u.primary_unit_id === deviceId).map((u) => u.imei ?? u.id),
        });
        return m === 'vehicle' ? { ...checks, ...sensorErrors(v) } : checks;
      },
      canEdit: () => !readOnly,
      refresh: refreshAll,
    };
    return { source, catalogue, data: { A, D, U, O, US, G, F, L, C, unitOf } };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    assets.data,
    details.data,
    io.data,
    tempSettings.data,
    cargoProfiles.data,
    units.data,
    models.data,
    conn.data,
    operators.data,
    users.data,
    groups.data,
    fences.data,
    links.data,
    lookups.data,
    coreLookups.data,
    documents.data,
    ownSims.data,
    subs.data,
    companyRow.data,
    newVehicleAlerts.rowsFor,
    catalogue,
    loading,
    error,
    companyId,
    readOnly,
    fuelOn,
  ]);
}

const VEHICLE_BASE = {
  vehicleTypes: [
    'Light Duty',
    'Medium Duty',
    'Heavy Duty',
    'Passenger',
    'Commercial',
    'Construction',
    'Emergency',
    'Utility',
  ],
  colors: ['White', 'Black', 'Silver', 'Grey', 'Red', 'Blue', 'Green', 'Yellow', 'Orange', 'Brown'],
  makes: [
    'Tata',
    'Ashok Leyland',
    'Mahindra',
    'Eicher',
    'BharatBenz',
    'Maruti Suzuki',
    'Toyota',
    'Hyundai',
    'Isuzu',
    'Volvo',
    'JCB',
    'Force Motors',
  ],
  models: [
    'Tata Ace',
    'Tata Signa 4825',
    'Tata LPT 1613',
    'Ashok Leyland Dost',
    'Ashok Leyland 2820',
    'Ashok Leyland Viking',
    'Mahindra Bolero Pickup',
    'Mahindra Furio 14',
    'Eicher Pro 2049',
    'Eicher Skyline',
    'BharatBenz 1617R',
    'Maruti Suzuki Eeco',
    'Toyota Innova Crysta',
    'Toyota Hilux',
    'Isuzu D-Max',
    'Force Traveller',
    'JCB 3DX',
  ],
};
export { CATEGORY_DETAIL_KEYS };
