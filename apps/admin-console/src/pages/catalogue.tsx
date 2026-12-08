// Admin console catalogue pages, each described for the TablePage kit (@iotify/app-kit):
// list + search + "+ Add" beside it, the record on a card (Edit → Save / Cancel, Delete in Edit
// mode), and child lists. Ports legacy pFeatures, listPage, pHardware, pPricing, pRoles,
// pLookups (legacy/src/app.js ~1257–1360).
import { Navigate, useLocation, useNavigate, useParams } from 'react-router-dom';
import { Button, Tabs } from '@iotify/ui';
import type {
  AssetTypesRow,
  DataPointsRow,
  DeviceModelRow,
  FeaturesRow,
  InterfacesRow,
  LookupsRow,
  NetworksRow,
  PricePlansRow,
  RolesRow,
  SensorModelsRow,
} from '@iotify/data';
import { TablePage, enumOptions, type ChildConfig, type TablePageConfig } from '@iotify/app-kit';
import { ProductHardware } from './hardware/ProductHardware';
import { DeviceProducts } from './hardware/DeviceProducts';
import { DeviceModelConfig } from './hardware/DeviceModelConfig';

const name = (r: Record<string, unknown>) => String(r.name ?? r.id);
/** core.device_model has no value lists for these (the old core table had them). */
const PLACEMENTS = ['On asset', 'Site infrastructure'].map((v) => ({ value: v, label: v }));
const MODEL_STATUSES = ['Draft', 'Active', 'Deferred', 'Inactive'].map((v) => ({
  value: v,
  label: v,
}));
const modelName = (r: Record<string, unknown>) =>
  `${r.maker ?? ''} ${r.model ?? ''}`.trim() || String(r.id);

// ------------------------------------------------------------------ App features
const PRIORITY_RANK = (p: string | null | undefined) =>
  p === 'High' ? 0 : p === 'Medium' ? 1 : p === 'Low' ? 2 : 3;
export const FEATURES: TablePageConfig<'features'> = {
  table: 'features',
  noun: 'App feature',
  idPrefix: 'F',
  path: '/features',
  label: (r: FeaturesRow) => r.name ?? r.id,
  // Group (feature_group) is no longer shown or asked (7 Dec 2026); the column and its values stay
  // in the database. Adding uses FeaturesPage's own form (Feature Name, Product, Type, Priority,
  // Release): the global feature and its first product link.
  columns: ['name', 'type', 'priority', 'release_stage', 'status'],
  addFields: ['name', 'type', 'priority', 'release_stage'],
  defaults: { status: 'Active', is_command: false, release_stage: 'Current' },
  // Current before Future, then High → Medium → Low, then name.
  sort: (a, b) =>
    (a.release_stage === 'Future' ? 1 : 0) - (b.release_stage === 'Future' ? 1 : 0) ||
    PRIORITY_RANK(a.priority) - PRIORITY_RANK(b.priority) ||
    (a.name ?? '').localeCompare(b.name ?? ''),
  fields: [
    { key: 'name', label: 'Feature Name', required: true },
    { key: 'type', label: 'Type', type: 'select', options: { lookup: 'Feature Type' } },
    {
      key: 'priority',
      label: 'Priority',
      type: 'select',
      options: enumOptions('features', 'priority'),
      required: true,
    },
    {
      key: 'release_stage',
      label: 'Release',
      type: 'select',
      options: enumOptions('features', 'release_stage'),
      placeholder: null,
      hint: 'Current = in the application today; Future = a planned enhancement',
    },
    {
      key: 'status',
      label: 'Status',
      type: 'select',
      options: enumOptions('features', 'status'),
      placeholder: null,
    },
    { key: 'latency_need', label: 'Latency need', type: 'select', options: { lookup: 'Latency' } },
    { key: 'is_command', label: 'Is a command (sends to the device)', type: 'yesno' },
  ],
  // Deleting the global feature also removes its product links (core.product_features), in the
  // same save; the card lists those products first.
  ownRows: [
    ['feature_data_points', 'feature_id'],
    ['role_features', 'feature_id'],
    ['product_features', 'feature_id'],
  ],
  children: [
    {
      table: 'feature_data_points',
      title: 'Data points it needs',
      parentKey: 'feature_id',
      idPrefix: 'FD',
      addLabel: 'Add data point',
      fields: [
        {
          key: 'data_point_id',
          label: 'Data point',
          type: 'select',
          options: { table: 'data_points', label: name },
          required: true,
        },
        { key: 'required', label: 'Required', type: 'yesno' },
        {
          key: 'alt_group',
          label: 'Alternative group',
          hint: 'Rows with the same group: one of them is enough',
        },
      ],
    } satisfies ChildConfig<'feature_data_points'>,
  ],
};

// ------------------------------------------------------------------ Data points, interfaces, networks, asset types
export const DATA_POINTS: TablePageConfig<'data_points'> = {
  table: 'data_points',
  noun: 'Data point',
  idPrefix: 'DP',
  path: '/config/datapoints',
  label: (r: DataPointsRow) => r.name ?? r.id,
  fields: [
    { key: 'name', label: 'Name', required: true },
    { key: 'unit', label: 'Unit', required: true },
    {
      key: 'direction',
      label: 'Direction',
      type: 'select',
      options: enumOptions('data_points', 'direction'),
      hint: 'In = a reading, Out = a command',
      required: true,
    },
  ],
  ownRows: [
    ['feature_data_points', 'data_point_id'],
    ['device_data_points', 'data_point_id'],
    ['sensor_data_points', 'data_point_id'],
  ],
};

export const INTERFACES: TablePageConfig<'interfaces'> = {
  table: 'interfaces',
  noun: 'Interface',
  idPrefix: 'I',
  path: '/config/interfaces',
  label: (r: InterfacesRow) => r.name ?? r.id,
  fields: [
    { key: 'name', label: 'Name', required: true },
    {
      key: 'direction',
      label: 'Direction',
      type: 'select',
      options: enumOptions('interfaces', 'direction'),
      required: true,
    },
    {
      key: 'medium',
      label: 'Medium',
      type: 'select',
      options: enumOptions('interfaces', 'medium'),
      required: true,
    },
    {
      key: 'description',
      label: 'Description',
      hint: 'Channel counts and ports are set per device model',
    },
  ],
};

export const NETWORKS: TablePageConfig<'networks'> = {
  table: 'networks',
  noun: 'Network',
  idPrefix: 'NW',
  path: '/config/networks',
  label: (r: NetworksRow) => r.name ?? r.id,
  columns: ['name', 'category', 'downlink', 'status'],
  addFields: ['name', 'category', 'downlink', 'status'],
  defaults: { status: 'Active' },
  fields: [
    { key: 'name', label: 'Name', required: true },
    {
      key: 'category',
      label: 'Category',
      type: 'select',
      options: enumOptions('networks', 'category'),
      required: true,
    },
    { key: 'needs', label: 'Needs', type: 'select', options: enumOptions('networks', 'needs') },
    {
      key: 'downlink',
      label: 'Downlink (commands)',
      type: 'select',
      options: enumOptions('networks', 'downlink'),
      required: true,
    },
    { key: 'real_time', label: 'Real-time', type: 'yesno' },
    { key: 'typical_interval_seconds', label: 'Typical report interval (s)', type: 'number' },
    { key: 'markets', label: 'Markets', hint: 'Comma-separated; blank = everywhere' },
    { key: 'connectivity_fee', label: 'Has a connectivity fee', type: 'yesno' },
    {
      key: 'identifier_type',
      label: 'Identifier',
      type: 'select',
      options: enumOptions('networks', 'identifier_type'),
    },
    {
      key: 'status',
      label: 'Status',
      type: 'select',
      options: enumOptions('networks', 'status'),
      placeholder: null,
      required: true,
    },
    { key: 'notes', label: 'Notes' },
  ],
};

export const ASSET_TYPES: TablePageConfig<'asset_types'> = {
  table: 'asset_types',
  noun: 'Asset type',
  idPrefix: 'AT',
  path: '/config/assettypes',
  label: (r: AssetTypesRow) => r.name ?? r.id,
  fields: [
    { key: 'name', label: 'Name', required: true },
    {
      key: 'category',
      label: 'Category',
      type: 'select',
      options: enumOptions('asset_types', 'category'),
    },
  ],
  ownRows: [['product_asset_types', 'asset_type_id']],
};

// ------------------------------------------------------------------ Configuration Management
const CONFIG_TABS = [
  { key: 'datapoints', label: 'Data Points' },
  { key: 'interfaces', label: 'Interfaces' },
  { key: 'networks', label: 'Networks' },
  { key: 'assettypes', label: 'Asset Types' },
] as const;
type ConfigTab = (typeof CONFIG_TABS)[number]['key'];

/**
 * Configuration Management: one page, four tabs (Data Points, Interfaces, Networks, Asset Types).
 * Each tab is the full master list with search, + Add, and the record card (View → Edit → Save /
 * Cancel, Delete). The address keeps the tab and the open record: /config/<tab>/<id>.
 */
export function ConfigurationPage() {
  const { tab: raw } = useParams();
  const navigate = useNavigate();
  const tab = CONFIG_TABS.find((t) => t.key === raw)?.key;
  if (!tab) return <Navigate to="/config/datapoints" replace />;
  return (
    <>
      <Tabs
        label="Configuration Management"
        value={tab}
        onChange={(t: ConfigTab) => navigate(`/config/${t}`)}
        tabs={[...CONFIG_TABS]}
      />
      {tab === 'datapoints' && <TablePage key={tab} config={DATA_POINTS} />}
      {tab === 'interfaces' && <TablePage key={tab} config={INTERFACES} />}
      {tab === 'networks' && <TablePage key={tab} config={NETWORKS} />}
      {tab === 'assettypes' && <TablePage key={tab} config={ASSET_TYPES} />}
    </>
  );
}

// ------------------------------------------------------------------ Hardware
const hardwarePrices = (kind: 'Device' | 'Sensor') =>
  ({
    table: 'hardware_prices',
    title: 'Prices',
    parentKey: 'model_id',
    idPrefix: 'HP',
    addLabel: 'Add price',
    fixed: { model_kind: kind },
    fields: [
      {
        key: 'sold_to',
        label: 'Sold to',
        type: 'select',
        options: enumOptions('hardware_prices', 'sold_to'),
        required: true,
      },
      {
        key: 'supply',
        label: 'Supply',
        type: 'select',
        options: enumOptions('hardware_prices', 'supply'),
        required: true,
      },
      { key: 'price', label: 'Price', type: 'number' },
      { key: 'min_term_months', label: 'Min. term (months)', type: 'number' },
      { key: 'currency', label: 'Currency' },
    ],
  }) satisfies ChildConfig<'hardware_prices'>;

// core.device_model (IT-0040): the maker is core.device_manufacturer (manufacturer_id), the model is
// name, the kind is device_type; ids are numbers from the database. New models use the GENERIC
// protocol until the gateway's decoder is known.
export const DEVICE_MODELS: TablePageConfig<'device_model'> = {
  table: 'device_model',
  noun: 'Device model',
  idPrefix: 'D',
  path: '/hardware/models',
  label: (r: DeviceModelRow) => r.name || String(r.id),
  search: (r) => `${r.name} ${r.device_type ?? ''}`,
  columns: ['manufacturer_id', 'name', 'device_type', 'placement', 'status'],
  addFields: ['manufacturer_id', 'name', 'device_type', 'placement'],
  defaults: {
    status: 'Active',
    placement: 'On asset',
    own_hardware: false,
    protocol_code: 'GENERIC',
  },
  fields: [
    {
      key: 'manufacturer_id',
      label: 'Maker',
      type: 'select',
      options: { table: 'device_manufacturer', label: name },
      required: true,
    },
    { key: 'name', label: 'Model', required: true },
    {
      key: 'device_type',
      label: 'Type',
      type: 'select',
      options: { lookup: 'Device Type' },
      required: true,
    },
    {
      key: 'network',
      label: 'Network',
      type: 'select',
      options: { table: 'networks', label: name },
    },
    {
      key: 'placement',
      label: 'Placement',
      type: 'select',
      options: PLACEMENTS,
      required: true,
    },
    { key: 'certifications', label: 'Certifications', hint: 'Comma-separated, e.g. AIS 140' },
    {
      key: 'status',
      label: 'Status',
      type: 'select',
      options: MODEL_STATUSES,
      placeholder: null,
    },
    { key: 'own_hardware', label: 'EIT own hardware', type: 'yesno' },
    { key: 'server_configured', label: 'Server configured', type: 'yesno' },
  ],
  ownRows: [
    ['device_model_details', 'device_model_id'],
    ['device_model_asset_types', 'device_model_id'],
    ['device_model_networks', 'device_model_id'],
    ['device_sensor_compatibility', 'device_model_id'],
    ['device_channels', 'device_model_id'],
    ['device_model_specs', 'device_model_id'],
    ['device_interfaces', 'device_model_id'],
    ['device_data_points', 'device_model_id'],
    ['hardware_prices', 'model_id'],
  ],
  children: [
    {
      table: 'device_interfaces',
      title: 'Interfaces',
      parentKey: 'device_model_id',
      idPrefix: 'DI',
      addLabel: 'Add interface',
      fields: [
        {
          key: 'interface_id',
          label: 'Interface',
          type: 'select',
          options: { table: 'interfaces', label: name },
          required: true,
        },
        { key: 'count', label: 'How many', type: 'number' },
      ],
    } satisfies ChildConfig<'device_interfaces'>,
    {
      table: 'device_data_points',
      title: 'Built-in data points',
      parentKey: 'device_model_id',
      idPrefix: 'DD',
      addLabel: 'Add data point',
      fields: [
        {
          key: 'data_point_id',
          label: 'Data point',
          type: 'select',
          options: { table: 'data_points', label: name },
          required: true,
        },
      ],
    } satisfies ChildConfig<'device_data_points'>,
    hardwarePrices('Device'),
  ],
};

export const SENSOR_MODELS: TablePageConfig<'sensor_models'> = {
  table: 'sensor_models',
  noun: 'Sensor model',
  idPrefix: 'S',
  path: '/hardware/sensors',
  label: (r: SensorModelsRow) => modelName(r as unknown as Record<string, unknown>),
  search: (r) => `${r.maker} ${r.model}`,
  columns: ['maker', 'model', 'status'],
  defaults: { status: 'Active' },
  fields: [
    { key: 'maker', label: 'Maker', required: true },
    { key: 'model', label: 'Model', required: true },
    {
      key: 'category',
      label: 'Sensor Category',
      type: 'select',
      options: { lookup: 'Sensor Category' },
    },
    { key: 'range_min', label: 'Measurement range: min', type: 'number' },
    { key: 'range_max', label: 'Measurement range: max', type: 'number' },
    { key: 'description', label: 'Description' },
    {
      key: 'status',
      label: 'Status',
      type: 'select',
      options: enumOptions('sensor_models', 'status'),
      placeholder: null,
    },
  ],
  ownRows: [
    ['sensor_interfaces', 'sensor_model_id'],
    ['sensor_data_points', 'sensor_model_id'],
    ['hardware_prices', 'model_id'],
  ],
  children: [
    {
      table: 'sensor_interfaces',
      title: 'Plugs into',
      parentKey: 'sensor_model_id',
      idPrefix: 'SI',
      addLabel: 'Add interface',
      fields: [
        {
          key: 'interface_id',
          label: 'Interface',
          type: 'select',
          options: { table: 'interfaces', label: name },
          required: true,
        },
        { key: 'protocol', label: 'Protocol' },
      ],
    } satisfies ChildConfig<'sensor_interfaces'>,
    {
      table: 'sensor_data_points',
      title: 'Data points it gives',
      parentKey: 'sensor_model_id',
      idPrefix: 'SD',
      addLabel: 'Add data point',
      fields: [
        {
          key: 'data_point_id',
          label: 'Data point',
          type: 'select',
          options: { table: 'data_points', label: name },
          required: true,
        },
      ],
    } satisfies ChildConfig<'sensor_data_points'>,
    hardwarePrices('Sensor'),
  ],
};

/**
 * Hardware Catalogue: one page. The product picker is on it, preselected, and the chosen product's
 * device models, configuration and sensors show below (ProductHardware). The full device model and
 * sensor model lists are master lists reached from small links on that page, each with a link back;
 * old /hardware/<id> links open the device model. A switch at the top gives the reverse view,
 * By Device Model (?by=device): a device model and all its associated products (DeviceProducts).
 */
export function HardwarePage() {
  const { pathname, search } = useLocation();
  // By Product (default) or By Device Model: the same product–device model associations.
  const byDevice = new URLSearchParams(search).get('by') === 'device';
  const { id } = useParams();
  const navigate = useNavigate();
  const view = pathname.startsWith('/hardware/sensors')
    ? 'sensors'
    : pathname.startsWith('/hardware/models')
      ? 'models'
      : 'product';
  if (view === 'product' && id) return <Navigate to={`/hardware/models/${id}`} replace />;
  if (view === 'product')
    return (
      <>
        <Tabs<'product' | 'device'>
          label="Associate by"
          value={byDevice ? 'device' : 'product'}
          onChange={(v) => navigate(v === 'device' ? '/hardware?by=device' : '/hardware')}
          tabs={[
            { key: 'product', label: 'By Product' },
            { key: 'device', label: 'By Device Model' },
          ]}
        />
        {byDevice ? <DeviceProducts /> : <ProductHardware />}
      </>
    );
  return (
    <>
      <div>
        <Button size="sm" variant="ghost" icon="back" onClick={() => navigate('/hardware')}>
          Hardware Catalogue
        </Button>
      </div>
      {view === 'models' &&
        (id ? <DeviceModelConfig key={id} id={id} /> : <TablePage config={DEVICE_MODELS} />)}
      {view === 'sensors' && <TablePage config={SENSOR_MODELS} />}
    </>
  );
}

// ------------------------------------------------------------------ Pricing
export const PRICE_PLANS: TablePageConfig<'price_plans'> = {
  table: 'price_plans',
  noun: 'Price plan',
  idPrefix: 'PP',
  path: '/pricing',
  label: (r: PricePlansRow) => `${r.product_id} · ${r.sold_to ?? ''}`,
  columns: ['product_id', 'sold_to', 'base_price', 'period', 'currency'],
  addFields: ['product_id', 'sold_to', 'base_price', 'period'],
  defaults: { period: 'Month', currency: 'SAR' },
  fields: [
    {
      key: 'product_id',
      label: 'Product',
      type: 'select',
      options: { table: 'nodes', label: name, filter: { type: 'Product' } },
      required: true,
    },
    {
      key: 'sold_to',
      label: 'Sold to',
      type: 'select',
      options: enumOptions('price_plans', 'sold_to'),
      required: true,
    },
    { key: 'base_price', label: 'Base price', type: 'number' },
    {
      key: 'period',
      label: 'Period',
      type: 'select',
      options: enumOptions('price_plans', 'period'),
    },
    { key: 'currency', label: 'Currency' },
  ],
  ownRows: [['price_rules', 'plan_id']],
  children: [
    {
      table: 'price_rules',
      title: 'Price rules',
      parentKey: 'plan_id',
      idPrefix: 'PR',
      addLabel: 'Add rule',
      fields: [
        {
          key: 'rule_type',
          label: 'Rule type',
          type: 'select',
          options: enumOptions('price_rules', 'rule_type'),
          required: true,
        },
        {
          key: 'condition',
          label: 'Condition',
          hint: 'Tier name, band like 10-49 or 50+, asset type, feature',
        },
        {
          key: 'effect',
          label: 'Effect',
          type: 'select',
          options: enumOptions('price_rules', 'effect'),
          required: true,
        },
        { key: 'value', label: 'Value', type: 'number' },
      ],
    } satisfies ChildConfig<'price_rules'>,
  ],
};

// ------------------------------------------------------------------ Roles & permissions
export const ROLES: TablePageConfig<'roles'> = {
  table: 'roles',
  noun: 'Role',
  idPrefix: 'R',
  path: '/roles',
  label: (r: RolesRow) => r.name ?? r.id,
  fields: [
    { key: 'name', label: 'Name', required: true },
    {
      key: 'level',
      label: 'Level',
      type: 'select',
      options: enumOptions('roles', 'level'),
      required: true,
    },
    { key: 'permissions', label: 'Permissions', hint: 'Comma-separated, e.g. view, commands' },
  ],
  ownRows: [['role_features', 'role_id']],
  children: [
    {
      table: 'role_features',
      title: 'App feature access',
      parentKey: 'role_id',
      idPrefix: 'RF',
      addLabel: 'Add feature',
      fields: [
        {
          key: 'feature_id',
          label: 'App feature',
          type: 'select',
          options: { table: 'features', label: name },
          required: true,
        },
        {
          key: 'access',
          label: 'Access',
          type: 'select',
          options: enumOptions('role_features', 'access'),
          required: true,
        },
      ],
    } satisfies ChildConfig<'role_features'>,
  ],
};

// ------------------------------------------------------------------ Lookups
export const LOOKUPS: TablePageConfig<'lookups'> = {
  table: 'lookups',
  noun: 'Lookup value',
  idPrefix: 'LK',
  path: '/lookups',
  label: (r: LookupsRow) => `${r.list} · ${r.value}`,
  sort: (a, b) => String(a.list).localeCompare(String(b.list)) || (a.sort ?? 0) - (b.sort ?? 0),
  columns: ['list', 'value', 'sort', 'active'],
  addFields: ['list', 'value', 'sort'],
  defaults: { active: true },
  fields: [
    { key: 'list', label: 'List', required: true, hint: 'e.g. Feature Group, Market, Tier' },
    { key: 'value', label: 'Value', required: true },
    { key: 'sort', label: 'Sort', type: 'number' },
    { key: 'active', label: 'Active (offered in drop-downs)', type: 'yesno' },
  ],
};

/** A record path for a page config, e.g. /features/F01 (unknown pages go to the tree). */
export function Missing() {
  return <Navigate to="/tree" replace />;
}
