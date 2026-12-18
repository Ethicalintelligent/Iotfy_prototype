// Manage › activity log (bug sheet Report #3, 15 Dec 2026): every add, edit and delete in the
// Manage modules is written to core.user_activity in the same save, through `useActivitySave`
// from @iotify/auth, and shown in Reports › User Activity Report. One scope per module group.
import { useActivityLog, useActivitySave, type ActivityScope } from '@iotify/auth';
import type { TableName } from '@iotify/data';

type Row = Record<string, unknown>;
type Rows = (t: TableName) => Row[];

const plate = (rowsOf: Rows, assetId: unknown) => {
  const a = rowsOf('tracked_asset').find((x) => String(x.id) === String(assetId));
  return a ? String(a.code ?? a.name ?? a.id) : '';
};
const both = (...parts: unknown[]) => parts.filter((p) => p !== null && p !== undefined && String(p)).join(' · ');

// Field names as the Manage forms show them.
const LABELS: Record<string, string> = {
  'tracked_asset.code': 'Plate no',
  'tracked_asset.name': 'Call sign',
  'tracked_asset.asset_info': 'Vehicle settings',
  'tracked_asset.asset_type_id': 'Vehicle category',
  group_id: 'Group',
  asset_id: 'Vehicle',
  operator_id: 'Operator',
  model_id: 'Device model',
  sim_card_id: 'SIM card',
  primary_unit_id: 'Primary device',
  imei: 'IMEI',
  iccid: 'ICCID',
  msisdn: 'Mobile number',
  'sim_card.number': 'Mobile number',
  role_id: 'Role',
  email: 'Email ID',
  geofence_id: 'Geofence',
  cost_per_l: 'Cost per litre',
  fuel_tank_capacity_l: 'Fuel tank capacity (L)',
};

const LIST: ActivityScope['sections'] = [
  ['tracked_asset', 'Vehicle'],
  ['device', 'Device'],
  ['sim_card', 'SIM card'],
  ['operators', 'Operator'],
];

const SCOPES = {
  /** Vehicle, Device, SIM card and Operator (forms, Multi-Edit, delete, bulk upload). */
  list: { sections: LIST },
  user: { sections: [['app_user', 'User']] as ActivityScope['sections'] },
  geoconfig: { sections: [['geofences', 'Geo configuration']] as ActivityScope['sections'] },
  geoassoc: {
    sections: [['vehicle_geofences', 'Geo association']] as ActivityScope['sections'],
    recordName: (_t: TableName, r: Row, rowsOf: Rows) =>
      both(
        plate(rowsOf, r.asset_id),
        rowsOf('geofences').find((g) => String(g.id) === String(r.geofence_id))?.name,
      ),
  },
  alertconfig: {
    sections: [['alert_configs', 'Alert configuration']] as ActivityScope['sections'],
    recordName: (_t: TableName, r: Row, rowsOf: Rows) => both(plate(rowsOf, r.asset_id), r.alert_type),
  },
} satisfies Record<string, Partial<ActivityScope>>;

/** useSaveBatch for a Manage module, with the activity log. */
export function useManageSave(companyId: string | number | null | undefined, kind: keyof typeof SCOPES) {
  return useActivitySave({ companyId, module: 'Manage', labels: LABELS, ...SCOPES[kind] });
}

// Views (bug sheet Report #11, 15 Dec 2026): opening a record with the grid's View (eye) action is
// logged with the record's name, in the same section names as its saves.
const VIEW_SECTIONS: Record<string, [TableName, string]> = {
  vehicle: ['tracked_asset', 'Vehicle'],
  device: ['device', 'Device'],
  sim: ['sim_card', 'SIM card'],
  operator: ['operators', 'Operator'],
};

/** `onView` logger of a Manage list module: `viewed(moduleId, rowId, name)`. */
export function useManageViewLog() {
  const log = useActivityLog();
  return (moduleId: string, id: string, name: string) => {
    const [table, section] = VIEW_SECTIONS[moduleId] ?? [null, moduleId];
    log({
      module: 'Manage',
      section,
      action: 'RECORD_VIEWED',
      recordTable: table,
      recordId: id,
      recordName: name,
      newValue: name,
    });
  };
}
