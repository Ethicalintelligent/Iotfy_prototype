// Device model configuration sections (see DeviceModelConfig): Summary, Asset Types,
// Connectivity (networks), Sensors (compatibility), Data Points (built-in + mapping) and
// Specifications. Each list action saves at once; masters are only referenced, never copied.
import { useState } from 'react';
import {
  Button,
  Chip,
  ComboBoxField,
  EmptyState,
  IconButton,
  KpiTile,
  AutoGrid,
  Modal,
  Note,
  SelectField,
  StatusChip,
  Table,
  Tabs,
  TextField,
  useToast,
} from '@iotify/ui';
import {
  useDataPointMappings,
  useLookups,
  useSaveBatch,
  type Batch,
  type DataPointMappingsRow,
  type DeviceSensorCompatibilityRow,
} from '@iotify/data';
import { ChildGrid, enumOptions, nextId, type ChildConfig } from '@iotify/app-kit';
import { ifaceKind, type Hardware } from './data';
import { CustomerReach, VehiclesUsing } from './vehicleUse';

/** Saves a batch with a toast; returns the runner and its state. */
function useRun() {
  const batch = useSaveBatch();
  const toast = useToast();
  const [error, setError] = useState<string | null>(null);
  const run = (b: Batch, title: string, done?: () => void) =>
    batch.mutate(b, {
      onError: (e) => {
        setError(e.message);
        toast({ type: 'error', title: 'Not saved', desc: e.message });
      },
      onSuccess: () => {
        setError(null);
        toast({ type: 'update', title });
        done?.();
      },
    });
  return { run, error, setError, pending: batch.isPending };
}

// ------------------------------------------------------------------ Summary

export function ModelSummary({
  hw,
  id,
  onOpen,
}: {
  hw: Hardware;
  id: string;
  onOpen: (tab: string) => void;
}) {
  const c = hw.config(id);
  const d = c.details;
  const tabOf: Record<string, string> = {
    'Device type': 'basic',
    'At least one network': 'connectivity',
    'At least one supported asset type': 'assets',
    'At least one supported interface': 'interfaces',
    'Every I/O channel has an allowed function': 'interfaces',
    'At least one data point (built-in or mapped)': 'datapoints',
  };
  const rows: [string, string][] = [
    ['Manufacturer', hw.maker(c.model) || '—'],
    ['Model', c.model?.name ?? '—'],
    ['Device Type', c.model?.device_type ?? '—'],
    [
      'Purchase Price',
      d?.purchase_price != null ? `${d.purchase_currency ?? ''} ${d.purchase_price}`.trim() : '—',
    ],
    [
      'Supported Asset Types',
      c.assetTypes
        .map((a) => hw.assetTypes.find((t) => t.id === a.asset_type_id)?.name ?? a.asset_type_id)
        .join(', ') || '—',
    ],
    ['Connectivity', c.networks.map((n) => hw.netName(n.network_id)).join(', ') || '—'],
    [
      'Supported Interfaces',
      c.supported.map((s) => hw.ifaceName(s.interface_id)).join(', ') || '—',
    ],
  ];
  return (
    <div className="ak-overview">
      <AutoGrid min={130} gap={10}>
        <KpiTile label="Digital In" value={String(c.di)} />
        <KpiTile label="Digital Out" value={String(c.do)} />
        <KpiTile label="Analog In" value={String(c.ai)} />
        <KpiTile label="Analog Out" value={String(c.ao)} />
        <KpiTile label="Sensors" value={String(c.compatSensors.length)} />
        <KpiTile label="Data Points" value={String(c.builtIn.length + c.mappings.length)} />
      </AutoGrid>
      <div className="ak-cols2 ak-cols2--wide">
        <section className="ak-section">
          <h3 className="ak-sechead">Configuration Summary</h3>
          <dl className="ak-kvgrid">
            {rows.map(([k, v]) => (
              <div key={k} className="ak-kvitem">
                <dt className="ui-muted">{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
        </section>
        <section className="ak-section">
          <div className="ak-sechead-row">
            <h3 className="ak-sechead">Configuration Status</h3>
            <StatusChip status={c.status} />
          </div>
          <div className="ak-cfglist">
            {c.checks.map(([label, ok]) => (
              <button
                key={label}
                type="button"
                className="ak-cfgrow"
                onClick={() => onOpen(tabOf[label] ?? 'summary')}
              >
                <span>{label}</span>
                <Chip tone={ok ? 'green' : 'amber'}>{ok ? 'Done' : 'Missing'}</Chip>
              </button>
            ))}
          </div>
          <p className="ui-muted ak-hint">
            Draft models become Ready when everything is done; Active models with something missing
            show as Incomplete.
          </p>
        </section>
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ Asset Types

export function ModelAssetTypes({ hw, id }: { hw: Hardware; id: string }) {
  const { run, pending } = useRun();
  const [pick, setPick] = useState('');
  const c = hw.config(id);
  const have = new Set(c.assetTypes.map((a) => a.asset_type_id));
  return (
    <section className="ak-section">
      {c.assetTypes.length ? (
        <div className="ak-nodehead__chips">
          {c.assetTypes.map((a) => (
            <span key={a.id} className="ak-chipx">
              {hw.assetTypes.find((t) => t.id === a.asset_type_id)?.name ?? a.asset_type_id}
              <IconButton
                icon="close"
                label={`Remove ${hw.assetTypes.find((t) => t.id === a.asset_type_id)?.name}`}
                onClick={() =>
                  run(
                    { deletes: [{ table: 'device_model_asset_types', keys: [{ id: a.id }] }] },
                    'Asset type removed',
                  )
                }
              />
            </span>
          ))}
        </div>
      ) : (
        <EmptyState>No supported asset types yet.</EmptyState>
      )}
      <div className="ak-toolrow">
        <ComboBoxField
          label="Add a supported asset type"
          value={pick}
          placeholder="Search the Asset Types master"
          options={hw.assetTypes
            .filter((t) => !have.has(t.id))
            .map((t) => ({ value: t.id, label: t.name ?? t.id, detail: t.category ?? undefined }))}
          onChange={setPick}
        />
        <Button
          variant="primary"
          disabled={!pick || pending}
          onClick={() =>
            run(
              {
                upserts: [
                  {
                    table: 'device_model_asset_types',
                    rows: [
                      {
                        id: nextId('DMA', hw.modelAssetTypes),
                        device_model_id: Number(id),
                        asset_type_id: pick,
                      },
                    ],
                  },
                ],
              },
              'Asset type added',
              () => setPick(''),
            )
          }
        >
          Add
        </Button>
      </div>
    </section>
  );
}

// ------------------------------------------------------------------ Connectivity

export function ModelNetworks({ hw, id }: { hw: Hardware; id: string }) {
  const { run, pending } = useRun();
  const [pick, setPick] = useState('');
  const c = hw.config(id);
  const have = new Set(c.networks.map((n) => n.network_id));
  /** The primary network is also kept in device_model.network (used by existing logic). */
  const makePrimary = (networkId: string | null) =>
    run(
      {
        updates: [
          ...c.networks.map((n) => ({
            table: 'device_model_networks' as const,
            rows: [{ id: n.id, is_primary: n.network_id === networkId }],
          })),
          { table: 'device_model', rows: [{ id: Number(id), network: networkId }] },
        ],
      },
      'Primary network saved',
    );
  return (
    <section className="ak-section">
      <h3 className="ak-sechead">Supported Networks</h3>
      <Table
        bare
        label="Supported networks"
        rows={c.networks}
        empty="No supported networks yet."
        columns={[
          { header: 'Network', cell: (n) => <b>{hw.netName(n.network_id)}</b> },
          {
            header: 'Category',
            cell: (n) => hw.networks.find((x) => x.id === n.network_id)?.category ?? '—',
          },
          {
            header: 'Downlink (commands)',
            cell: (n) => hw.networks.find((x) => x.id === n.network_id)?.downlink ?? '—',
          },
          {
            header: 'Network status',
            cell: (n) => (
              <StatusChip status={hw.networks.find((x) => x.id === n.network_id)?.status ?? '—'} />
            ),
          },
          {
            header: 'Primary',
            cell: (n) =>
              n.is_primary ? (
                <Chip tone="blue">Primary</Chip>
              ) : (
                <Button size="sm" variant="ghost" onClick={() => makePrimary(n.network_id)}>
                  Make primary
                </Button>
              ),
          },
          {
            header: '',
            align: 'right',
            width: 60,
            cell: (n) => (
              <IconButton
                icon="trash"
                label={`Remove ${hw.netName(n.network_id)}`}
                onClick={() => {
                  const next = c.networks.find((x) => x.id !== n.id);
                  run(
                    {
                      deletes: [{ table: 'device_model_networks', keys: [{ id: n.id }] }],
                      updates: n.is_primary
                        ? [
                            ...(next
                              ? [
                                  {
                                    table: 'device_model_networks' as const,
                                    rows: [{ id: next.id, is_primary: true }],
                                  },
                                ]
                              : []),
                            {
                              table: 'device_model',
                              rows: [{ id: Number(id), network: next?.network_id ?? null }],
                            },
                          ]
                        : [],
                    },
                    'Network removed',
                  );
                }}
              />
            ),
          },
        ]}
      />
      <div className="ak-toolrow">
        <ComboBoxField
          label="Add a supported network"
          value={pick}
          placeholder="Search the Networks master"
          options={hw.networks
            .filter((n) => !have.has(n.id))
            .map((n) => ({ value: n.id, label: n.name ?? n.id, detail: n.category ?? undefined }))}
          onChange={setPick}
        />
        <Button
          variant="primary"
          disabled={!pick || pending}
          onClick={() => {
            const first = c.networks.length === 0;
            run(
              {
                upserts: [
                  {
                    table: 'device_model_networks',
                    rows: [
                      {
                        id: `DN${id}-${pick}`,
                        device_model_id: Number(id),
                        network_id: pick,
                        is_primary: first,
                      },
                    ],
                  },
                ],
                updates: first
                  ? [{ table: 'device_model', rows: [{ id: Number(id), network: pick }] }]
                  : [],
              },
              'Network added',
              () => setPick(''),
            );
          }}
        >
          Add
        </Button>
      </div>
    </section>
  );
}

// ------------------------------------------------------------------ Sensors

/** The Sensor category choice that opens a box for a new one. */
const NEW_CATEGORY = '__new__';

export function ModelSensors({ hw, id }: { hw: Hardware; id: string }) {
  const { run, pending, error, setError } = useRun();
  const c = hw.config(id);
  const lookups = useLookups();
  // The Sensor Category list plus any category already used by a sensor model.
  const listed = (lookups.data ?? []).filter((l) => l.list === 'Sensor Category' && l.value);
  const categories = [
    ...new Set([
      ...listed.filter((l) => l.active !== false).map((l) => l.value!),
      ...hw.sensors.flatMap((s) => (s.category?.trim() ? [s.category.trim()] : [])),
    ]),
  ].sort((a, b) => a.localeCompare(b));
  const categoryOf = (sensorId: string) =>
    hw.sensors.find((s) => s.id === sensorId)?.category?.trim() ?? '';
  const [removing, setRemoving] = useState<DeviceSensorCompatibilityRow | null>(null);
  const [draft, setDraft] = useState<{
    /** existing: pick from the Sensor Models master; new: create one here. */
    mode: 'existing' | 'new';
    sensor: string;
    category: string;
    newCategory: string;
    maker: string;
    model: string;
  } | null>(null);
  const blank = {
    mode: 'existing' as const,
    sensor: '',
    category: '',
    newCategory: '',
    maker: '',
    model: '',
  };
  /** The device's interfaces a sensor can connect through. */
  const fitting = (sensor: string) =>
    c.supported.filter((x) => hw.sensorFits(sensor, x.interface_id));
  /**
   * The link sensor ↔ device. The platform does not say how the sensor connects (the customer does, in
   * Manage › Vehicle); the table needs an interface, so it holds the first one that fits.
   */
  const compatRow = (sensor: string, interfaceId: string) => ({
    table: 'device_sensor_compatibility' as const,
    rows: [
      {
        id: nextId('DSC', hw.compat),
        device_model_id: Number(id),
        sensor_model_id: sensor,
        interface_id: interfaceId,
        protocol:
          hw.sensorIfacesOf(sensor).find((x) => x.interface_id === interfaceId)?.protocol ?? null,
      },
    ],
  });
  const pickedCategory = (d: { category: string; newCategory: string }) => {
    const x = d.category === NEW_CATEGORY ? d.newCategory.trim() : d.category;
    // An existing category typed again in other capitals stays one category.
    return categories.find((k) => k.toLowerCase() === x.toLowerCase()) ?? x;
  };
  /** A category typed as new joins the Sensor Category list. */
  const categoryLookup = (category: string): NonNullable<Batch['upserts']> =>
    listed.some((l) => l.value === category)
      ? []
      : [
          {
            table: 'lookups',
            rows: [
              {
                id: `LK-SC-${category.toUpperCase().replace(/[^A-Z0-9]+/g, '-')}`,
                list: 'Sensor Category',
                value: category,
                sort: listed.length + 1,
                active: true,
              },
            ],
          },
        ];
  const categoryFields = draft && (
    <>
      <SelectField
        label="Sensor category"
        required
        value={draft.category}
        placeholder="Choose…"
        options={[
          ...categories.map((x) => ({ value: x, label: x })),
          { value: NEW_CATEGORY, label: 'New category…' },
        ]}
        onChange={(v) => setDraft({ ...draft, category: v })}
      />
      {draft.category === NEW_CATEGORY && (
        <TextField
          label="New category"
          required
          value={draft.newCategory}
          placeholder="e.g. Fuel Level Sensor"
          onChange={(v) => setDraft({ ...draft, newCategory: v })}
        />
      )}
    </>
  );
  /** A sensor model not in the catalogue yet: created and made compatible. */
  const saveNew = () => {
    if (!draft) return;
    const maker = draft.maker.trim();
    const model = draft.model.trim();
    const category = pickedCategory(draft);
    if (!category || !maker || !model) return setError('Fill in Sensor category, Maker and Model.');
    const first = c.supported[0]?.interface_id;
    if (!first) return setError('Switch on an interface under Interfaces & I/O first.');
    const dup = hw.sensors.find(
      (x) =>
        (x.maker ?? '').trim().toLowerCase() === maker.toLowerCase() &&
        (x.model ?? '').trim().toLowerCase() === model.toLowerCase(),
    );
    if (dup)
      return setError(`${hw.sensorName(dup.id)} already exists: choose it under Existing model.`);
    const sensorId = nextId('S', hw.sensors);
    run(
      {
        upserts: [
          ...categoryLookup(category),
          {
            table: 'sensor_models',
            rows: [
              {
                id: sensorId,
                maker,
                model,
                category,
                status: 'Active',
                sensor_type_id: Math.max(0, ...hw.sensors.map((x) => x.sensor_type_id ?? 0)) + 1,
              },
            ],
          },
          compatRow(sensorId, first),
        ],
      },
      `${maker} ${model} created and added`,
      () => setDraft(null),
    );
  };
  const save = () => {
    if (!draft) return;
    if (draft.mode === 'new') return saveNew();
    if (!draft.sensor) return setError('Choose a sensor model.');
    if (c.compat.some((x) => x.sensor_model_id === draft.sensor))
      return setError('This sensor is already added to this device.');
    if (!c.supported.length)
      return setError('Switch on an interface under Interfaces & I/O first.');
    const via = fitting(draft.sensor)[0]?.interface_id;
    if (!via)
      return setError(
        `${hw.sensorName(draft.sensor)} connects via ${hw
          .sensorIfacesOf(draft.sensor)
          .map((x) => hw.ifaceName(x.interface_id))
          .join(', ')}, which this device model does not support.`,
      );
    // An older sensor model without a category gets one here: customers choose by category first.
    const category = categoryOf(draft.sensor) ? '' : pickedCategory(draft);
    if (!categoryOf(draft.sensor) && !category) return setError('Choose the sensor category.');
    run(
      {
        updates: category
          ? [{ table: 'sensor_models', rows: [{ id: draft.sensor, category }] }]
          : [],
        upserts: [...(category ? categoryLookup(category) : []), compatRow(draft.sensor, via)],
      },
      'Compatible sensor added',
      () => setDraft(null),
    );
  };
  const valid = (r: DeviceSensorCompatibilityRow) => fitting(r.sensor_model_id).length > 0;
  return (
    <section className="ak-section">
      <div className="ak-sechead-row">
        <h3 className="ak-sechead ak-sechead--icon">
          Compatible Sensor Models <span className="ak-count">{c.compatSensors.length}</span>
        </h3>
        <Button
          size="sm"
          icon="plus"
          variant="primary"
          onClick={() => {
            setError(null);
            setDraft(blank);
          }}
        >
          Add Sensor Model
        </Button>
      </div>
      <CustomerReach hw={hw} id={id} />
      <Table<DeviceSensorCompatibilityRow>
        bare
        label="Compatible sensor models"
        rows={c.compatSensors}
        empty="No compatible sensors yet."
        columns={[
          { header: 'Sensor Model', cell: (r) => <b>{hw.sensorName(r.sensor_model_id)}</b> },
          { header: 'Category', cell: (r) => categoryOf(r.sensor_model_id) || '—' },
          {
            header: 'Measures',
            cell: (r) =>
              hw
                .sensorPoints(r.sensor_model_id)
                .map((x) => hw.dpName(x.data_point_id))
                .join(', ') || '—',
          },
          {
            header: 'Protocol',
            cell: (r) =>
              [
                ...new Set(
                  c.compat.flatMap((x) =>
                    x.sensor_model_id === r.sensor_model_id && x.protocol ? [x.protocol] : [],
                  ),
                ),
              ].join(', ') || '—',
          },
          {
            header: 'Status',
            cell: (r) => (
              <Chip tone={valid(r) ? 'green' : 'amber'}>
                {valid(r) ? 'Compatible' : 'No matching interface'}
              </Chip>
            ),
          },
          {
            header: '',
            align: 'right',
            width: 60,
            cell: (r) => (
              <IconButton
                icon="trash"
                label={`Remove ${hw.sensorName(r.sensor_model_id)}`}
                onClick={() => {
                  setError(null);
                  setRemoving(r);
                }}
              />
            ),
          },
        ]}
      />
      <Modal
        open={!!removing}
        onClose={() => setRemoving(null)}
        title={`Remove ${hw.sensorName(removing?.sensor_model_id)}?`}
        maxWidth={460}
        footer={
          <>
            <Button onClick={() => setRemoving(null)}>Cancel</Button>
            <Button
              variant="danger"
              disabled={pending}
              onClick={() =>
                removing &&
                run(
                  {
                    deletes: [
                      {
                        table: 'device_sensor_compatibility',
                        keys: c.compat
                          .filter((x) => x.sensor_model_id === removing.sensor_model_id)
                          .map((x) => ({ id: x.id })),
                      },
                    ],
                  },
                  'Sensor removed',
                  () => setRemoving(null),
                )
              }
            >
              Remove
            </Button>
          </>
        }
      >
        {removing && (
          <div className="ak-section">
            <p style={{ margin: 0 }}>
              It is no longer compatible with this device. The sensor model stays in the catalogue.
            </p>
            <VehiclesUsing hw={hw} modelId={id} sensorId={removing.sensor_model_id} />
            {error && (
              <Note tone="red" role="alert">
                <b>Not removed.</b> {error}
              </Note>
            )}
          </div>
        )}
      </Modal>
      <Modal
        open={!!draft}
        onClose={() => setDraft(null)}
        title="Add Sensor Model"
        maxWidth={500}
        footer={
          <>
            <Button onClick={() => setDraft(null)}>Cancel</Button>
            <Button variant="primary" disabled={pending} onClick={save}>
              Save
            </Button>
          </>
        }
      >
        {draft && (
          <div className="ak-section">
            <Tabs<'existing' | 'new'>
              label="Add from"
              value={draft.mode}
              onChange={(m) => {
                setError(null);
                setDraft({ ...blank, mode: m });
              }}
              tabs={[
                { key: 'existing', label: 'Existing model' },
                { key: 'new', label: 'Create new model' },
              ]}
            />
            {draft.mode === 'new' && (
              <div className="ak-grid3">
                {categoryFields}
                <TextField
                  label="Maker"
                  required
                  value={draft.maker}
                  placeholder="e.g. Generic"
                  onChange={(v) => setDraft({ ...draft, maker: v })}
                />
                <TextField
                  label="Model"
                  required
                  value={draft.model}
                  placeholder="e.g. Door Sensor"
                  onChange={(v) => setDraft({ ...draft, model: v })}
                />
              </div>
            )}
            {draft.mode === 'existing' && (
              <ComboBoxField
                label="Sensor model"
                value={draft.sensor}
                placeholder="Search the Sensor Models master"
                options={hw.sensors.map((s) => ({
                  value: s.id,
                  label: hw.sensorName(s.id),
                  detail: categoryOf(s.id) || undefined,
                }))}
                onChange={(v) => {
                  setError(null);
                  setDraft({ ...blank, sensor: v });
                }}
              />
            )}
            {draft.mode === 'existing' && draft.sensor && !categoryOf(draft.sensor) && (
              <div className="ak-grid3">{categoryFields}</div>
            )}
            <p className="ui-muted ak-hint">
              The customer chooses the interface when adding the sensor to a vehicle.
            </p>
            {error && (
              <Note tone="red" role="alert">
                <b>Not saved.</b> {error}
              </Note>
            )}
          </div>
        )}
      </Modal>
    </section>
  );
}

// ------------------------------------------------------------------ Data Points

interface Source {
  key: string;
  label: string;
  interface_id: string | null;
  channel_id: string | null;
  sensor_model_id: string | null;
}

export function ModelDataPoints({ hw, id }: { hw: Hardware; id: string }) {
  const { run, pending, error, setError } = useRun();
  const allMappings = useDataPointMappings();
  const c = hw.config(id);
  const [pickBuiltIn, setPickBuiltIn] = useState('');
  const [draft, setDraft] = useState<{
    id?: string;
    dp: string;
    source: string;
    data_type: string;
    access: string;
    protocol: string;
    address: string;
  } | null>(null);

  /** Where a data point can come from on this model (only these may be mapped). */
  const sourcesOf = (dp: string): Source[] => [
    ...(c.builtIn.some((b) => b.data_point_id === dp)
      ? [
          {
            key: 'builtin',
            label: 'Built-in',
            interface_id: null,
            channel_id: null,
            sensor_model_id: null,
          },
        ]
      : []),
    ...c.channels
      .filter((ch) => c.fnOf(ch.id).some((f) => f.data_point_id === dp))
      .map((ch) => ({
        key: `ch:${ch.id}`,
        label: `Channel ${ch.label}`,
        interface_id: ch.interface_id,
        channel_id: ch.id,
        sensor_model_id: null,
      })),
    ...c.compatSensors
      .filter((s) => hw.sensorPoints(s.sensor_model_id).some((x) => x.data_point_id === dp))
      .flatMap((s): Source[] => {
        const name = hw.sensorName(s.sensor_model_id);
        // Any interface: the customer's choice decides, so the mapping names none.
        if (!hw.sensorIfacesOf(s.sensor_model_id).length)
          return [
            {
              key: `s:${s.sensor_model_id}:`,
              label: `Sensor ${name}`,
              interface_id: null,
              channel_id: null,
              sensor_model_id: s.sensor_model_id,
            },
          ];
        return c.supported
          .filter((i) => hw.sensorFits(s.sensor_model_id, i.interface_id))
          .map((i) => ({
            key: `s:${s.sensor_model_id}:${i.interface_id}`,
            label: `Sensor ${name} via ${hw.ifaceName(i.interface_id)}`,
            interface_id: i.interface_id ?? null,
            channel_id:
              c.compat.find(
                (x) => x.sensor_model_id === s.sensor_model_id && x.interface_id === i.interface_id,
              )?.channel_id ?? null,
            sensor_model_id: s.sensor_model_id,
          }));
      }),
  ];
  const supportedDps = hw.dataPoints.filter((dp) => sourcesOf(dp.id).length > 0);
  const sourceKey = (m: DataPointMappingsRow) =>
    m.sensor_model_id
      ? `s:${m.sensor_model_id}:${m.interface_id ?? ''}`
      : m.channel_id
        ? `ch:${m.channel_id}`
        : 'builtin';
  const supported = (m: DataPointMappingsRow) =>
    sourcesOf(m.data_point_id ?? '').some((s) => s.key === sourceKey(m));
  const accessFor = (dp: string) =>
    hw.dataPoints.find((x) => x.id === dp)?.direction === 'Out' ? 'Write' : 'Read';

  // Everything the configuration offers that has no mapping yet.
  const unmapped = supportedDps.flatMap((dp) =>
    sourcesOf(dp.id)
      .filter((s) => !c.mappings.some((m) => m.data_point_id === dp.id && sourceKey(m) === s.key))
      .map((s) => ({ dp: dp.id, s })),
  );
  const mapRows = (items: { dp: string; s: Source }[]) => {
    const first = Number(nextId('DM', allMappings.data ?? []).replace(/^DM/, '')) || 1;
    return items.map(({ dp, s }, i) => ({
      id: `DM${String(first + i).padStart(3, '0')}`,
      model_kind: 'Device' as const,
      model_id: id,
      data_point_id: dp,
      interface_id: s.interface_id,
      channel_id: s.channel_id,
      sensor_model_id: s.sensor_model_id,
      access: accessFor(dp) as DataPointMappingsRow['access'],
    }));
  };
  const saveDraft = () => {
    if (!draft) return;
    if (!draft.dp) return setError('Choose a data point.');
    const src = sourcesOf(draft.dp).find((s) => s.key === draft.source);
    if (!src) return setError('Choose where the data point comes from.');
    if (
      c.mappings.some(
        (m) => m.id !== draft.id && m.data_point_id === draft.dp && sourceKey(m) === src.key,
      )
    )
      return setError('This data point is already mapped from that source.');
    const values = {
      data_point_id: draft.dp,
      interface_id: src.interface_id,
      channel_id: src.channel_id,
      sensor_model_id: src.sensor_model_id,
      data_type: (draft.data_type || null) as DataPointMappingsRow['data_type'],
      access: (draft.access || null) as DataPointMappingsRow['access'],
      protocol: (draft.protocol || null) as DataPointMappingsRow['protocol'],
      address: draft.address || null,
    };
    run(
      draft.id
        ? { updates: [{ table: 'data_point_mappings', rows: [{ id: draft.id, ...values }] }] }
        : {
            upserts: [
              {
                table: 'data_point_mappings',
                rows: [{ ...mapRows([{ dp: draft.dp, s: src }])[0]!, ...values }],
              },
            ],
          },
      draft.id ? 'Mapping saved' : 'Data point mapped',
      () => setDraft(null),
    );
  };

  return (
    <div className="ak-overview">
      <section className="ak-section">
        <h3 className="ak-sechead ak-sechead--icon">
          Built-in Data Points <span className="ak-count">{c.builtIn.length}</span>
        </h3>
        <div className="ak-nodehead__chips">
          {c.builtIn.length ? (
            c.builtIn.map((b) => (
              <span key={b.id} className="ak-chipx">
                {hw.dpName(b.data_point_id)}
                <IconButton
                  icon="close"
                  label={`Remove ${hw.dpName(b.data_point_id)}`}
                  onClick={() =>
                    run(
                      { deletes: [{ table: 'device_data_points', keys: [{ id: b.id }] }] },
                      'Removed',
                    )
                  }
                />
              </span>
            ))
          ) : (
            <span className="ui-muted">None</span>
          )}
        </div>
        <div className="ak-toolrow">
          <ComboBoxField
            label="Add a built-in data point"
            value={pickBuiltIn}
            placeholder="Search the Data Points master"
            options={hw.dataPoints
              .filter((dp) => !c.builtIn.some((b) => b.data_point_id === dp.id))
              .map((dp) => ({
                value: dp.id,
                label: dp.name ?? dp.id,
                detail: dp.unit ?? undefined,
              }))}
            onChange={setPickBuiltIn}
          />
          <Button
            variant="primary"
            disabled={!pickBuiltIn || pending}
            onClick={() =>
              run(
                {
                  upserts: [
                    {
                      table: 'device_data_points',
                      rows: [
                        {
                          id: nextId('DD', hw.builtIn),
                          device_model_id: Number(id),
                          data_point_id: pickBuiltIn,
                        },
                      ],
                    },
                  ],
                },
                'Built-in data point added',
                () => setPickBuiltIn(''),
              )
            }
          >
            Add
          </Button>
        </div>
        <p className="ui-muted ak-hint">
          What the device gives by itself (GPS, ignition…). The product compatibility check uses
          this list.
        </p>
      </section>

      <section className="ak-section">
        <div className="ak-sechead-row">
          <h3 className="ak-sechead ak-sechead--icon">
            Data Point Mapping <span className="ak-count">{c.mappings.length}</span>
          </h3>
          <span className="ak-actions">
            {unmapped.length > 0 && (
              <Button
                size="sm"
                disabled={pending}
                onClick={() =>
                  run(
                    { upserts: [{ table: 'data_point_mappings', rows: mapRows(unmapped) }] },
                    `${unmapped.length} data point(s) mapped`,
                  )
                }
              >
                Map from configuration ({unmapped.length})
              </Button>
            )}
            <Button
              size="sm"
              variant="primary"
              icon="plus"
              onClick={() => {
                setError(null);
                setDraft({
                  dp: '',
                  source: '',
                  data_type: '',
                  access: '',
                  protocol: '',
                  address: '',
                });
              }}
            >
              Map Data Point
            </Button>
          </span>
        </div>
        <Table<DataPointMappingsRow>
          bare
          label="Data point mapping"
          rows={c.mappings}
          empty="No data points mapped yet. Configure channel functions or sensors, then map them."
          columns={[
            { header: 'Data Point', cell: (m) => <b>{hw.dpName(m.data_point_id)}</b> },
            {
              header: 'Unit',
              cell: (m) => hw.dataPoints.find((x) => x.id === m.data_point_id)?.unit ?? '—',
            },
            {
              header: 'Direction',
              cell: (m) => hw.dataPoints.find((x) => x.id === m.data_point_id)?.direction ?? '—',
            },
            {
              header: 'Source',
              cell: (m) =>
                m.sensor_model_id ? 'Sensor' : m.channel_id ? 'Interface / channel' : 'Built-in',
            },
            {
              header: 'Interface / Channel / Sensor',
              cell: (m) =>
                m.sensor_model_id
                  ? `${hw.sensorName(m.sensor_model_id)}${m.interface_id ? ` via ${hw.ifaceName(m.interface_id)}` : ''}`
                  : m.channel_id
                    ? (c.channels.find((ch) => ch.id === m.channel_id)?.label ??
                      hw.ifaceName(m.interface_id))
                    : '—',
            },
            { header: 'Access', cell: (m) => m.access ?? '—' },
            {
              header: 'Compatibility',
              cell: (m) => (
                <Chip tone={supported(m) ? 'green' : 'amber'}>
                  {supported(m) ? 'Supported' : 'Source removed'}
                </Chip>
              ),
            },
            {
              header: '',
              align: 'right',
              width: 90,
              cell: (m) => (
                <span className="ak-actions">
                  <IconButton
                    icon="edit"
                    label={`Edit ${hw.dpName(m.data_point_id)} mapping`}
                    onClick={() => {
                      setError(null);
                      setDraft({
                        id: m.id,
                        dp: m.data_point_id ?? '',
                        source: sourceKey(m),
                        data_type: m.data_type ?? '',
                        access: m.access ?? '',
                        protocol: m.protocol ?? '',
                        address: m.address ?? '',
                      });
                    }}
                  />
                  <IconButton
                    icon="trash"
                    label={`Remove ${hw.dpName(m.data_point_id)} mapping`}
                    onClick={() =>
                      run(
                        { deletes: [{ table: 'data_point_mappings', keys: [{ id: m.id }] }] },
                        'Mapping removed',
                      )
                    }
                  />
                </span>
              ),
            },
          ]}
        />
      </section>

      <Modal
        open={!!draft}
        onClose={() => setDraft(null)}
        title={draft?.id ? 'Edit mapping' : 'Map Data Point'}
        maxWidth={540}
        footer={
          <>
            <Button onClick={() => setDraft(null)}>Cancel</Button>
            <Button variant="primary" disabled={pending} onClick={saveDraft}>
              Save
            </Button>
          </>
        }
      >
        {draft && (
          <div className="ak-section">
            <ComboBoxField
              label="Data point"
              value={draft.dp}
              placeholder="Only data points this model supports"
              options={supportedDps.map((dp) => ({
                value: dp.id,
                label: dp.name ?? dp.id,
                detail: dp.unit ?? undefined,
              }))}
              onChange={(v) =>
                setDraft({
                  ...draft,
                  dp: v,
                  source: sourcesOf(v)[0]?.key ?? '',
                  access: draft.access || accessFor(v),
                })
              }
            />
            {draft.dp && (
              <div className="ak-grid3">
                <SelectField
                  label="Source"
                  value={draft.source}
                  options={sourcesOf(draft.dp).map((s) => ({ value: s.key, label: s.label }))}
                  onChange={(v) => setDraft({ ...draft, source: v })}
                />
                <SelectField
                  label="Data type"
                  value={draft.data_type}
                  placeholder="—"
                  options={enumOptions('data_point_mappings', 'data_type')}
                  onChange={(v) => setDraft({ ...draft, data_type: v })}
                />
                <SelectField
                  label="Read / Write"
                  value={draft.access}
                  placeholder="—"
                  options={enumOptions('data_point_mappings', 'access')}
                  onChange={(v) => setDraft({ ...draft, access: v })}
                />
                <SelectField
                  label="Protocol"
                  value={draft.protocol}
                  placeholder="—"
                  options={enumOptions('data_point_mappings', 'protocol')}
                  onChange={(v) => setDraft({ ...draft, protocol: v })}
                />
                <TextField
                  label="Address / register"
                  value={draft.address}
                  placeholder="e.g. DIN1, 0x0001"
                  onChange={(v) => setDraft({ ...draft, address: v })}
                />
              </div>
            )}
            {!supportedDps.length && (
              <Note tone="amber">
                No data point is available yet: add built-in data points, channel functions or
                compatible sensors first.
              </Note>
            )}
            {error && (
              <Note tone="red" role="alert">
                <b>Not saved.</b> {error}
              </Note>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}

// ------------------------------------------------------------------ Specifications

const SPECS: ChildConfig<'device_model_specs'> = {
  table: 'device_model_specs',
  title: 'Specifications',
  parentKey: 'device_model_id',
  idPrefix: 'SPEC',
  addLabel: 'Add specification',
  addBelow: true,
  fields: [
    { key: 'name', label: 'Specification', required: true },
    { key: 'value', label: 'Value' },
    { key: 'unit', label: 'Unit' },
  ],
};
export function ModelSpecs({ id }: { id: string }) {
  return (
    <section className="ak-section">
      <ChildGrid config={SPECS} parentId={id} />
      <p className="ui-muted ak-hint">
        Only verified values from the manufacturer’s datasheet (e.g. Operating voltage 10–30 V, IP
        rating IP67).
      </p>
    </section>
  );
}

// ------------------------------------------------------------------ Overview

/**
 * Overview (Hardware Catalogue): the device card and the interface support strip (channels for
 * DI / DO / AI / AO, Supported / Not Supported for the rest). Read-only: channels and their
 * functions are configured on Interfaces & I/O, so they are not repeated here.
 */
export function ModelOverview({
  hw,
  id,
  compact,
}: {
  hw: Hardware;
  id: string;
  /** No device card (the basic fields are shown above it). */
  compact?: boolean;
}) {
  const c = hw.config(id);
  const strip = hw.interfaces.map((i) => {
    const on = c.supported.some((s) => s.interface_id === i.id);
    const n = c.channels.filter((ch) => ch.interface_id === i.id).length;
    const counted = ['digital', 'analog'].includes(ifaceKind(i));
    return {
      id: i.id,
      label: i.name ?? i.id,
      value: !on
        ? 'Not Supported'
        : counted
          ? `${n} ${n === 1 ? 'Channel' : 'Channels'}`
          : 'Supported',
      tone: (!on ? 'red' : counted ? 'neutral' : 'green') as 'red' | 'neutral' | 'green',
    };
  });
  return (
    <div className="ak-hwov">
      {!compact && (
        <div className="ak-hwov__device">
          <b className="ak-hwov__model">{c.model?.name}</b>
          <span>
            {hw.maker(c.model) || '—'} · {c.model?.device_type ?? '—'}
          </span>
          <span className="ui-muted">{c.model?.placement ?? '—'}</span>
          <span className="ak-nodehead__chips">
            <StatusChip status={c.status} />
            {c.details?.model_code && <Chip>{c.details.model_code}</Chip>}
          </span>
        </div>
      )}
      <div className="ak-hwov__main">
        <div className="ak-hwstrip" role="list" aria-label="Interface support">
          {strip.map((s) => (
            <div key={s.id} className="ak-hwstrip__item" role="listitem">
              <span className="ak-hwstrip__label">{s.label}</span>
              <Chip tone={s.tone}>{s.value}</Chip>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
