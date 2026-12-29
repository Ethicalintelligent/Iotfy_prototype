// One device model's own configuration (Hardware Catalogue › Device Models › a model).
// Tabs: Summary · Basic Information · Purchase Information · Supported Asset Types ·
// Supported Networks · Interfaces & I/O · Compatible Sensors · Data Point Mapping ·
// Technical Specifications & Documentation.
// The model's fields (core.device_model + core.device_model_details) are read-only until Edit and
// saved together; list actions (asset types, networks, channels, sensors, mappings, specs, files)
// save at once. Masters (interfaces, networks, data points, asset types, sensors) are reused.
import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Button,
  Chip,
  IconTile,
  Loading,
  SelectField,
  StatusChip,
  Tabs,
  TextField,
  EmptyState,
} from '@iotify/ui';
import {
  useLookups,
  useSaveBatch,
  type DeviceModelDetailsRow,
  type DeviceModelRow,
} from '@iotify/data';
import { RecordCard, enumOptions, useRecordEdit } from '@iotify/app-kit';
import { DocumentsPanel } from '../product-tree/DocumentsTab';
import { STATUSES, useHardware, type Hardware } from './data';
import { ModelInterfaces } from './ModelInterfaces';
import {
  ModelAssetTypes,
  ModelDataPoints,
  ModelNetworks,
  ModelOverview,
  ModelSensors,
  ModelSpecs,
  ModelSummary,
} from './ModelSections';

type Tab =
  | 'overview'
  | 'summary'
  | 'basic'
  | 'purchase'
  | 'assets'
  | 'connectivity'
  | 'interfaces'
  | 'sensors'
  | 'datapoints'
  | 'specs';
/** Basic Information fields that must not be emptied (the Add Device Model form asks for them). */
const REQUIRED: [keyof DeviceModelRow, string][] = [
  ['manufacturer_id', 'Maker'],
  ['name', 'Model'],
  ['device_type', 'Type'],
  ['placement', 'Placement'],
];

type Details = Omit<DeviceModelDetailsRow, 'device_model_id' | 'created_at' | 'updated_at'>;
type Merged = DeviceModelRow & Details;
const DETAIL_KEYS: (keyof Details)[] = [
  'model_code',
  'description',
  'purchase_price',
  'purchase_currency',
  'supplier',
  'purchase_unit',
  'purchase_reference',
];

/**
 * `embedded`: shown under Hardware Catalogue › By Product as "Device Configuration – <model>"
 * with the reference design's tabs (Overview, Purchase Information, Interfaces & I/O, Sensor
 * Compatibility, Data Points, Connectivity, Technical Specifications); no Back button.
 */
export function DeviceModelConfig({ id, embedded }: { id: string; embedded?: boolean }) {
  const hw = useHardware();
  return <DeviceModelConfigView hw={hw} id={id} embedded={embedded} />;
}

/** The same, with the hardware data the caller already loaded (no second set of reads). */
export function DeviceModelConfigView({
  hw,
  id,
  embedded,
  editSignal = 0,
  focusTab,
}: {
  hw: Hardware;
  id: string;
  embedded?: boolean;
  /** Bumped by the caller (a row's Edit): opens the Overview in edit mode. */
  editSignal?: number;
  /** Bumped by the caller to open one tab (e.g. Sensor Compatibility from a summary card). */
  focusTab?: { tab: string; n: number };
}) {
  const navigate = useNavigate();
  const lookups = useLookups();
  const batch = useSaveBatch();
  const [tab, setTab] = useState<Tab>(embedded ? 'overview' : 'summary');
  const c = hw.config(id);
  // Rebuilt only when the saved rows change (a new object every render would loop the edit bar).
  const model = c.model;
  const details = c.details;
  const row = useMemo<Merged | undefined>(
    () =>
      model
        ? ({
            ...model,
            ...Object.fromEntries(DETAIL_KEYS.map((k) => [k, details?.[k] ?? null])),
          } as Merged)
        : undefined,
    [model, details],
  );
  const edit = useRecordEdit<Merged>(row, {
    label: `Device model ${row ? hw.modelName(row.id) : id}`,
    onSave: (changes) => {
      const missing: string[] = [];
      const model: Record<string, unknown> = {};
      const details: Record<string, unknown> = {};
      Object.entries(changes).forEach(([k, v]) => {
        if (k === 'id') return;
        if (REQUIRED.some(([r]) => r === k) && (v == null || v === '')) missing.push(k);
        if ((DETAIL_KEYS as string[]).includes(k)) details[k] = v === '' ? null : v;
        else model[k] = v === '' ? null : v;
      });
      if (missing.length)
        return Promise.reject(
          new Error(
            `Fill in: ${REQUIRED.filter(([k]) => missing.includes(k))
              .map(([, l]) => l)
              .join(', ')}.`,
          ),
        );
      const code = details.model_code ? String(details.model_code).toLowerCase() : '';
      const clash =
        code &&
        hw.details.find(
          (x) => hw.sid(x.device_model_id) !== id && (x.model_code ?? '').toLowerCase() === code,
        );
      if (clash)
        return Promise.reject(
          new Error(`Model code already used by ${hw.modelName(clash.device_model_id)}.`),
        );
      return batch.mutateAsync({
        updates: Object.keys(model).length
          ? [{ table: 'device_model', rows: [{ id: Number(id), ...model }] }]
          : [],
        upserts: Object.keys(details).length
          ? [{ table: 'device_model_details', rows: [{ device_model_id: Number(id), ...details }] }]
          : [],
      });
    },
  });

  // A row's Edit (By Product): show the basic fields in edit mode.
  const startEdit = edit.start;
  useEffect(() => {
    if (!editSignal) return;
    setTab(embedded ? 'overview' : 'basic');
    startEdit();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editSignal]);

  const focusN = focusTab?.n ?? 0;
  useEffect(() => {
    if (focusN && focusTab?.tab) setTab(focusTab.tab as Tab);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusN]);

  if (hw.loading) return <Loading>Loading the device model…</Loading>;
  if (!c.model || !row)
    return (
      <EmptyState title="Device model not found">
        <Button onClick={() => navigate('/hardware/models')}>Back to Device Models</Button>
      </EmptyState>
    );

  const v = (k: keyof Merged) => edit.value(k);
  const set = (k: keyof Merged, x: unknown) => edit.set(k, x as never);
  const text = (
    k: keyof Merged,
    label: string,
    extra?: { type?: 'number' | 'text'; placeholder?: string; required?: boolean },
  ) => (
    <TextField
      label={label}
      required={extra?.required}
      readOnly={edit.readOnly}
      type={extra?.type}
      placeholder={extra?.placeholder}
      value={(v(k) as string | number | null) ?? ''}
      onChange={(x) => set(k, extra?.type === 'number' ? (x === '' ? null : Number(x)) : x)}
    />
  );
  const lookup = (l: string) =>
    (lookups.data ?? [])
      .filter((r) => r.list === l && r.active !== false)
      .sort((a, b) => (a.sort ?? 0) - (b.sort ?? 0))
      .map((r) => ({ value: r.value ?? '', label: r.value ?? '' }));

  const tabs: { key: Tab; label: string }[] = embedded
    ? [
        { key: 'overview', label: 'Overview' },
        { key: 'purchase', label: 'Purchase Information' },
        { key: 'interfaces', label: 'Interfaces & I/O' },
        { key: 'sensors', label: 'Sensor Compatibility' },
        { key: 'datapoints', label: 'Data Points' },
        { key: 'connectivity', label: 'Connectivity' },
        { key: 'specs', label: 'Technical Specifications' },
      ]
    : [
        { key: 'summary', label: 'Summary' },
        { key: 'basic', label: 'Basic Information' },
        { key: 'purchase', label: 'Purchase Information' },
        { key: 'assets', label: `Supported Asset Types (${c.assetTypes.length})` },
        { key: 'connectivity', label: `Supported Networks (${c.networks.length})` },
        { key: 'interfaces', label: `Interfaces & I/O (${c.supported.length})` },
        { key: 'sensors', label: `Compatible Sensors (${c.compatSensors.length})` },
        {
          key: 'datapoints',
          label: `Data Point Mapping (${c.builtIn.length + c.mappings.length})`,
        },
        { key: 'specs', label: 'Specifications & Documents' },
      ];

  return (
    <div className="ak-hwmodel">
      {!embedded && (
        <Button size="sm" variant="ghost" icon="back" onClick={() => navigate(-1)}>
          Back
        </Button>
      )}
      <RecordCard
        edit={edit}
        title={
          embedded ? (
            <span className="ak-hwcfg__title">
              <IconTile icon="sliders" hue="green" size="sm" />
              <span>
                Device Configuration – {c.model.name}{' '}
                <span className="ui-muted">({hw.maker(c.model)})</span>
              </span>
            </span>
          ) : (
            <span className="ak-nodehead">
              <span className="ak-nodehead__path">Hardware Catalogue › Device Models</span>
              <span className="ak-nodehead__name">{hw.modelName(id)}</span>
              <span className="ak-nodehead__chips">
                {c.model.device_type && <Chip tone="blue">{c.model.device_type}</Chip>}
                <StatusChip status={c.status} />
                {c.details?.model_code && (
                  <span className="ak-nodehead__code ui-muted">Code {c.details.model_code}</span>
                )}
              </span>
            </span>
          )
        }
      >
        <Tabs<Tab> label="Device model configuration" value={tab} onChange={setTab} tabs={tabs} />
        {tab === 'summary' && <ModelSummary hw={hw} id={id} onOpen={(t) => setTab(t as Tab)} />}
        {(tab === 'basic' || (embedded && tab === 'overview')) && (
          <div className="ak-grid3">
            <SelectField
              label="Maker"
              required
              readOnly={edit.readOnly}
              value={String(v('manufacturer_id') ?? '')}
              options={hw.makers.map((m) => ({ value: String(m.id), label: m.name }))}
              onChange={(x) => set('manufacturer_id', x ? Number(x) : null)}
            />
            {text('name', 'Model', { required: true })}
            <SelectField
              label="Type"
              required
              readOnly={edit.readOnly}
              value={String(v('device_type') ?? '')}
              placeholder="—"
              options={lookup('Device Type')}
              onChange={(x) => set('device_type', x || null)}
            />
            <SelectField
              label="Placement"
              required
              readOnly={edit.readOnly}
              value={String(v('placement') ?? '')}
              placeholder="—"
              options={['On asset', 'Site infrastructure'].map((x) => ({ value: x, label: x }))}
              onChange={(x) => set('placement', x || null)}
            />
            <SelectField
              label="Status"
              readOnly={edit.readOnly}
              value={String(v('status') ?? '')}
              options={STATUSES.map((x) => ({ value: x, label: x }))}
              onChange={(x) => set('status', x)}
            />
            {text('model_code', 'Model Code', { placeholder: 'e.g. TLT-FMC130' })}
            {text('certifications', 'Certifications', { placeholder: 'e.g. AIS 140' })}
            <SelectField
              label="EIT own hardware"
              readOnly={edit.readOnly}
              value={v('own_hardware') ? 'yes' : 'no'}
              options={[
                { value: 'yes', label: 'Yes' },
                { value: 'no', label: 'No' },
              ]}
              onChange={(x) => set('own_hardware', x === 'yes')}
            />
            <div style={{ gridColumn: '1 / -1' }}>{text('description', 'Description')}</div>
          </div>
        )}
        {tab === 'overview' && <ModelOverview hw={hw} id={id} compact={embedded} />}
        {tab === 'purchase' && (
          <>
            <div className="ak-grid3">
              {text('purchase_price', 'Purchase Price', { type: 'number' })}
              {text('purchase_currency', 'Currency', { placeholder: 'e.g. SAR' })}
              {text('supplier', 'Supplier')}
              {text('purchase_unit', 'Purchase Unit', { placeholder: 'e.g. piece, box of 10' })}
              {text('purchase_reference', 'Purchase Reference')}
            </div>
            <p className="ui-muted ak-hint">
              Internal hardware cost. Dealer and company selling prices stay under Price Plans;
              nothing here is billed.
            </p>
          </>
        )}
        {tab === 'assets' && <ModelAssetTypes hw={hw} id={id} />}
        {tab === 'connectivity' && (
          <>
            <div className="ak-grid3">
              <SelectField
                label="Transport"
                readOnly={edit.readOnly}
                value={String(v('transport') ?? '')}
                options={enumOptions('device_model', 'transport')}
                onChange={(x) => set('transport', x)}
              />
              {text('protocol_code', 'Protocol code')}
            </div>
            <ModelNetworks hw={hw} id={id} />
          </>
        )}
        {tab === 'interfaces' && <ModelInterfaces hw={hw} id={id} />}
        {tab === 'sensors' && <ModelSensors hw={hw} id={id} />}
        {tab === 'datapoints' && <ModelDataPoints hw={hw} id={id} />}
        {tab === 'specs' && (
          <div className="ak-overview">
            <ModelSpecs id={id} />
            <DocumentsPanel
              ownerTable="device_model"
              ownerId={id}
              title="Documentation"
              noun="device model"
            />
          </div>
        )}
      </RecordCard>
    </div>
  );
}
