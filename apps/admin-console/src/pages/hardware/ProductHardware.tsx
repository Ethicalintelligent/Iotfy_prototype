// Hardware Catalogue › By Product: pick a product, then see and manage its compatible device and
// the sensors each device model works with (Sensor Compatibility in the device configuration).
// Product links: core.product_devices, shared with the Product Tree Hardware tab, which also
// keeps the default device model and the product-level sensor list (core.product_sensors). Unlinking removes only the link, never the model.
// Every change is saved at once with its product activity-log row, in one transaction.
import { useState, type ReactNode } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Button,
  Card,
  CheckboxField,
  Chip,
  ComboBoxField,
  EmptyState,
  Icon,
  IconTile,
  Loading,
  Modal,
  Note,
  SelectField,
  StatusChip,
  Table,
  Tabs,
  TextField,
  useToast,
  type Hue,
  type IconName,
} from '@iotify/ui';
import {
  useLookups,
  useNextIds,
  useSaveBatch,
  type Batch,
  type ProductDevicesRow,
} from '@iotify/data';
import { fitFeatures, modelFit } from './fit';
import { nextId, useCoreRules } from '@iotify/app-kit';
import { useActivity, type Entry } from '../product-tree/activity';
import { useHardware } from './data';
import { DeviceModelConfigView } from './DeviceModelConfig';
import { VehiclesUsing } from './vehicleUse';
import { BulkUnlinkDialog, SelectionBar } from './bulkUnlink';

/** The last product chosen on this page (so the page opens on it next time). */
const LAST_PRODUCT = 'iotify.hardware.product';
const EMPTY_DRAFT = { maker: '', model: '', type: '', placement: 'On asset', iface: '' };

export function ProductHardware() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const { rules } = useCoreRules();
  const hw = useHardware();
  const batch = useSaveBatch();
  const activity = useActivity();
  const toast = useToast();
  const [adding, setAdding] = useState<'device' | null>(null);
  const [pick, setPick] = useState('');
  const [anyway, setAnyway] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /** Ticked association rows (product_devices ids) and the bulk-unlink confirmation. */
  const [ticked, setTicked] = useState<(string | number)[]>([]);
  const [bulk, setBulk] = useState(false);
  /** The device model whose configuration shows below the table. */
  const [selected, setSelected] = useState('');
  /** Bumped by a row's Edit: the configuration panel then opens in edit mode. */
  const [editSignal, setEditSignal] = useState(0);
  /** Bumped to open a tab of the configuration panel (a summary card, a row's "N Sensors"). */
  const [focus, setFocus] = useState({ tab: '', n: 0 });
  /** Add form: link an existing model, or create a new one. */
  const [mode, setMode] = useState<'existing' | 'new'>('existing');
  const [draft, setDraft] = useState(EMPTY_DRAFT);
  const nextIds = useNextIds();
  const lookups = useLookups();
  const deviceTypes = (lookups.data ?? [])
    .filter((r) => r.list === 'Device Type' && r.active !== false)
    .sort((a, b) => (a.sort ?? 0) - (b.sort ?? 0))
    .map((r) => ({ value: r.value ?? '', label: r.value ?? '' }));
  const [unlinking, setUnlinking] = useState<{ kind: 'device'; row: ProductDevicesRow } | null>(
    null,
  );

  // The product: the one in the address, else the last one used here, else the first product
  // that has hardware linked (so the page never opens empty).
  const remembered = (() => {
    try {
      return localStorage.getItem(LAST_PRODUCT) ?? '';
    } catch {
      return '';
    }
  })();
  const isProduct = (id: string) => !!id && rules?.node(id)?.type === 'Product';
  const fallback =
    (isProduct(remembered) && remembered) ||
    hw.productDevices.find((r) => isProduct(r.product_id ?? ''))?.product_id ||
    rules?.products()[0]?.id ||
    '';
  const productId = isProduct(params.get('product') ?? '')
    ? (params.get('product') as string)
    : fallback;
  const chooseProduct = (v: string) => {
    setSelected('');
    try {
      localStorage.setItem(LAST_PRODUCT, v);
    } catch {
      /* private mode: not remembered */
    }
    setTicked([]);
    setParams(v ? { product: v } : {}, { replace: true });
  };
  const products = (rules?.products() ?? []).map((p) => ({
    value: p.id,
    label: p.name ?? p.id,
    detail: [p.kind, rules?.groupPath(p.id)].filter(Boolean).join(' · '),
  }));
  const product = rules?.node(productId);

  const run = (b: Batch, entry: Entry, title: string, done?: () => void) =>
    batch.mutate(
      {
        ...b,
        upserts: [
          ...(b.upserts ?? []),
          { table: 'product_activity', rows: activity(productId, [entry]) },
        ],
      },
      {
        onError: (e) => setError(e.message),
        onSuccess: () => {
          setError(null);
          toast({ type: 'update', title });
          done?.();
        },
      },
    );

  // Product bar (reference design): the picker, then code, kind, status and category.
  const facts: [string, ReactNode][] = product
    ? [
        ['Product Code', product.code || '—'],
        ['Product Kind', product.kind ? <Chip tone="blue">{product.kind}</Chip> : '—'],
        ['Product Status', <StatusChip key="s" status={product.status} />],
        ['Product Category', product.category || '—'],
      ]
    : [];
  const picker = (
    <div className="ui-card ak-hwbar">
      <div className="ak-hwbar__pick">
        <ComboBoxField
          label="Select Product"
          required
          value={productId}
          placeholder="Search a product from the Product Tree"
          options={products}
          onChange={(v) => v && chooseProduct(v)}
        />
      </div>
      {product && (
        <dl className="ak-hwbar__facts">
          {facts.map(([k, v]) => (
            <div key={k} className="ak-hwbar__fact">
              <dt>{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
      )}
      <span className="ak-hwbar__links">
        <Button size="sm" variant="ghost" onClick={() => navigate('/hardware/models')}>
          All device models
        </Button>
        <Button size="sm" variant="ghost" onClick={() => navigate('/hardware/sensors')}>
          All sensor models
        </Button>
      </span>
    </div>
  );
  if (!rules || hw.loading) return <Loading>Loading the hardware catalogue…</Loading>;
  if (!product)
    return (
      <div className="ak-hw">
        {picker}
        <EmptyState title="No products yet">
          Add a product in the Product Tree first; its hardware is managed here.
        </EmptyState>
      </div>
    );

  const devices = hw.productDevices
    .filter((r) => r.product_id === productId)
    .sort((a, b) => (a.priority ?? 0) - (b.priority ?? 0));
  const linkedDm = new Set(devices.map((r) => hw.sid(r.device_model_id)));
  const tickedRows = devices.filter((r) => ticked.includes(r.id));
  // Same rule as the Product Tree's Hardware tab (fit.ts).
  const allF = fitFeatures(rules, productId);
  const fit = (dm: string) => {
    const f = modelFit(rules, productId, dm, allF);
    return {
      ok: f.ok,
      text: !f.checked
        ? 'The product has no app features to check.'
        : f.ok
          ? 'Fits the product’s app features.'
          : `${f.why}.`,
    };
  };

  const close = () => {
    setAdding(null);
    setPick('');
    setAnyway(false);
    setError(null);
    setMode('existing');
    setDraft(EMPTY_DRAFT);
  };
  /** A device model that isn't in the catalogue yet: created (Draft) and linked in one save. */
  const createDevice = async () => {
    const name = draft.model.trim();
    if (!draft.maker || !name || !draft.type || !draft.placement)
      return setError('Fill in Maker, Model, Type and Placement.');
    const dup = hw.models.find(
      (m) =>
        String(m.manufacturer_id) === draft.maker &&
        m.name.trim().toLowerCase() === name.toLowerCase(),
    );
    if (dup)
      return setError(`${hw.modelName(dup.id)} already exists: choose it under Existing model.`);
    let newId: number;
    try {
      newId = (await nextIds('device_model'))[0]!;
    } catch (e) {
      return setError((e as Error).message);
    }
    const linkId = nextId('PD', hw.productDevices);
    const priority = devices.length ? Math.max(...devices.map((r) => r.priority ?? 0)) + 1 : 1;
    const label =
      `${hw.makers.find((m) => String(m.id) === draft.maker)?.name ?? ''} ${name}`.trim();
    run(
      {
        upserts: [
          {
            table: 'device_model',
            rows: [
              {
                id: newId,
                manufacturer_id: Number(draft.maker),
                name,
                device_type: draft.type,
                placement: draft.placement,
                status: 'Draft',
                protocol_code: 'GENERIC',
                own_hardware: false,
              },
            ],
          },
          {
            table: 'product_devices',
            rows: [{ id: linkId, product_id: productId, device_model_id: newId, priority }],
          },
        ],
      },
      { action: 'Device model linked', field: label, ref_table: 'product_devices', ref_id: linkId },
      `${label} created and linked: configure it below`,
      () => {
        close();
        pickDevice(String(newId));
      },
    );
  };
  const addDevice = () => {
    if (!pick) return setError('Choose a device model.');
    if (linkedDm.has(pick)) return setError('This device model is already linked.');
    const f = fit(pick);
    if (!f.ok && !anyway) return setError('Tick “Link anyway” to link a model that does not fit.');
    const id = nextId('PD', hw.productDevices);
    const priority = devices.length ? Math.max(...devices.map((r) => r.priority ?? 0)) + 1 : 1;
    run(
      {
        upserts: [
          {
            table: 'product_devices',
            rows: [{ id, product_id: productId, device_model_id: Number(pick), priority }],
          },
        ],
      },
      {
        action: 'Device model linked',
        field: hw.modelName(pick),
        ref_table: 'product_devices',
        ref_id: id,
      },
      'Device model linked',
      close,
    );
  };
  const unlink = () => {
    if (!unlinking) return;
    const name = hw.modelName(unlinking.row.device_model_id);
    run(
      { deletes: [{ table: 'product_devices', keys: [{ id: unlinking.row.id }] }] },
      {
        action: 'Device model unlinked',
        field: name,
        ref_table: 'product_devices',
        ref_id: unlinking.row.id,
      },
      `${name} unlinked`,
      () => setUnlinking(null),
    );
  };

  const deviceOptions = hw.models
    .filter((m) => !linkedDm.has(hw.sid(m.id)) && m.status !== 'Inactive')
    .map((m) => ({
      value: hw.sid(m.id),
      label: hw.modelName(m.id),
      detail: [m.device_type, hw.config(m.id).status].filter(Boolean).join(' · '),
    }));
  const pickFit = mode === 'existing' && adding === 'device' && pick ? fit(pick) : null;

  // The device whose configuration shows below the table: the one picked, else the first.
  const selectedId =
    selected && linkedDm.has(selected)
      ? selected
      : devices[0]
        ? hw.sid(devices[0].device_model_id)
        : '';
  const selCfg = selectedId ? hw.config(selectedId) : null;
  const unionIfaces = new Set(
    devices.flatMap((r) => hw.config(r.device_model_id).supported.map((s) => s.interface_id)),
  );
  const unionPoints = new Set(
    devices.flatMap((r) => {
      const c = hw.config(r.device_model_id);
      return [...c.builtIn.map((b) => b.data_point_id), ...c.mappings.map((m) => m.data_point_id)];
    }),
  );
  // Sensors that work with any of this product's device models (device-level compatibility).
  const compatibleSensors = new Set(
    devices.flatMap((r) => hw.config(r.device_model_id).compat.map((c) => c.sensor_model_id)),
  );
  const openTab = (tab: string, dm?: string) => {
    if (dm) setSelected(dm);
    setFocus((f) => ({ tab, n: f.n + 1 }));
    setTimeout(() => scrollTo('hw-config'), 50);
  };
  const scrollTo = (id: string) =>
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  const pickDevice = (dm: string) => {
    setSelected(dm);
    setTimeout(() => scrollTo('hw-config'), 50);
  };
  const kpis: {
    key: string;
    label: string;
    value: number;
    icon: IconName;
    hue: Hue;
    to: string;
    /** Opens this tab of the device configuration. */
    tab?: string;
  }[] = [
    {
      key: 'dm',
      label: 'Associated Device Models',
      value: devices.length,
      icon: 'hardware',
      hue: 'green',
      to: 'hw-devices',
    },
    {
      key: 'sm',
      label: 'Compatible Sensor Models',
      value: compatibleSensors.size,
      icon: 'signal',
      hue: 'teal',
      to: 'hw-config',
      tab: 'sensors',
    },
    {
      key: 'if',
      label: 'Supported Interfaces',
      value: unionIfaces.size,
      icon: 'interfaces',
      hue: 'blue',
      to: 'hw-config',
    },
    {
      key: 'dp',
      label: 'Supported Data Points',
      value: unionPoints.size,
      icon: 'datapoints',
      hue: 'purple',
      to: 'hw-config',
    },
  ];

  return (
    <div className="ak-hw">
      {picker}

      <div className="ak-hwkpis">
        {kpis.map((k) => (
          <button
            key={k.key}
            type="button"
            className="ui-card ak-hwkpi"
            onClick={() => (k.tab ? openTab(k.tab) : scrollTo(k.to))}
          >
            <IconTile icon={k.icon} hue={k.hue} size="lg" />
            <span className="ak-hwkpi__text">
              <span className="ak-hwkpi__label">{k.label}</span>
              <b className="ak-hwkpi__value">{k.value}</b>
            </span>
            <Icon name="chev" size={16} />
          </button>
        ))}
      </div>

      <div id="hw-devices">
        <Card
          title="Associated Device Models"
          actions={
            <Button variant="primary" icon="plus" onClick={() => setAdding('device')}>
              Add Device Model
            </Button>
          }
        >
          <SelectionBar
            count={tickedRows.length}
            noun="device model"
            onClear={() => setTicked([])}
            onUnlink={() => setBulk(true)}
          />
          <Table<ProductDevicesRow>
            bare
            label="Associated device models"
            selection={{
              selected: ticked,
              onChange: setTicked,
              rowLabel: (r) => `Select ${hw.modelName(r.device_model_id)}`,
            }}
            rows={devices}
            pageSize={10}
            isSelected={(r) => hw.sid(r.device_model_id) === selectedId}
            onRowClick={(r) => pickDevice(hw.sid(r.device_model_id))}
            empty="No device models linked to this product yet. Use Add Device Model."
            columns={[
              {
                header: 'Manufacturer',
                cell: (r) => hw.maker(hw.config(r.device_model_id).model) || '—',
              },
              {
                header: 'Device Model',
                cell: (r) => (
                  <button
                    type="button"
                    className="ak-tlink"
                    onClick={(e) => {
                      e.stopPropagation();
                      pickDevice(hw.sid(r.device_model_id));
                    }}
                  >
                    {hw.config(r.device_model_id).model?.name ?? r.device_model_id}
                  </button>
                ),
              },
              {
                header: 'Device Type',
                cell: (r) => hw.config(r.device_model_id).model?.device_type ?? '—',
              },
              {
                header: 'Supported Interfaces',
                cell: (r) => {
                  const s = hw.config(r.device_model_id).supported;
                  return s.length ? (
                    <span className="ak-nodehead__chips">
                      {s.map((x) => (
                        <span key={x.id} className="ak-ichip">
                          {hw.ifaceName(x.interface_id)}
                        </span>
                      ))}
                    </span>
                  ) : (
                    <Chip tone="amber">Not configured</Chip>
                  );
                },
              },
              {
                header: 'Sensor Compatibility',
                cell: (r) => {
                  const n = hw.config(r.device_model_id).compatSensors.length;
                  return (
                    <button
                      type="button"
                      className="ak-tlink"
                      onClick={(e) => {
                        e.stopPropagation();
                        openTab('sensors', hw.sid(r.device_model_id));
                      }}
                    >
                      {n} {n === 1 ? 'Sensor' : 'Sensors'}
                    </button>
                  );
                },
              },
              {
                header: 'Status',
                cell: (r) => (
                  <StatusChip status={hw.config(r.device_model_id).model?.status ?? 'Active'} />
                ),
              },
              {
                header: 'Actions',
                width: 180,
                cell: (r) => (
                  <span className="ak-actions" onClick={(e) => e.stopPropagation()}>
                    <Button
                      size="sm"
                      icon="edit"
                      onClick={() => {
                        // Edit in place: the panel below opens on this model, in edit mode.
                        pickDevice(hw.sid(r.device_model_id));
                        setEditSignal((n) => n + 1);
                      }}
                    >
                      Edit
                    </Button>
                    <Button
                      size="sm"
                      className="ak-btn-unlink"
                      icon="ban"
                      onClick={() => setUnlinking({ kind: 'device', row: r })}
                    >
                      Unlink
                    </Button>
                  </span>
                ),
              },
            ]}
          />
        </Card>
      </div>

      {selCfg?.model && (
        <div id="hw-config">
          <DeviceModelConfigView
            key={selectedId}
            hw={hw}
            id={selectedId}
            embedded
            editSignal={editSignal}
            focusTab={focus}
          />
        </div>
      )}

      <Modal
        open={!!adding}
        onClose={close}
        title="Add Device Model"
        maxWidth={500}
        footer={
          <>
            <Button onClick={close}>Cancel</Button>
            <Button
              variant="primary"
              disabled={batch.isPending}
              onClick={() => (mode === 'new' ? void createDevice() : addDevice())}
            >
              {mode === 'new' ? 'Create and Link' : 'Link'}
            </Button>
          </>
        }
      >
        <div className="ak-section">
          <Tabs<'existing' | 'new'>
            label="Add from"
            value={mode}
            onChange={(m) => {
              setMode(m);
              setError(null);
            }}
            tabs={[
              { key: 'existing', label: 'Existing model' },
              { key: 'new', label: 'Create new model' },
            ]}
          />
          {mode === 'new' && (
            <div className="ak-grid3">
              <SelectField
                label="Maker"
                required
                value={draft.maker}
                placeholder="Choose…"
                options={hw.makers.map((m) => ({ value: String(m.id), label: m.name }))}
                onChange={(v) => setDraft({ ...draft, maker: v })}
              />
              <TextField
                label="Model"
                required
                value={draft.model}
                placeholder="e.g. FMC650"
                onChange={(v) => setDraft({ ...draft, model: v })}
              />
              <SelectField
                label="Type"
                required
                value={draft.type}
                placeholder="Choose…"
                options={deviceTypes}
                onChange={(v) => setDraft({ ...draft, type: v })}
              />
              <SelectField
                label="Placement"
                required
                value={draft.placement}
                options={['On asset', 'Site infrastructure'].map((x) => ({ value: x, label: x }))}
                onChange={(v) => setDraft({ ...draft, placement: v })}
              />
            </div>
          )}
          {mode === 'new' && (
            <p className="ui-muted ak-hint">
              Only the basics here. The rest is configured on the model once it is linked.
            </p>
          )}
          {mode === 'existing' && (
            <ComboBoxField
              label="Device model"
              value={pick}
              placeholder="Search by manufacturer or model"
              options={deviceOptions}
              onChange={(v) => {
                setPick(v);
                setAnyway(false);
                setError(null);
              }}
            />
          )}
          {mode === 'existing' && pick && (
            <dl className="ak-kvgrid">
              {(
                [
                  ['Maker', hw.maker(hw.config(pick).model) || '—'],
                  ['Type', hw.config(pick).model?.device_type ?? '—'],
                  ['Placement', hw.config(pick).model?.placement ?? '—'],
                  ['Configuration', hw.config(pick).status],
                ] as [string, string][]
              ).map(([k, val]) => (
                <div key={k} className="ak-kvitem">
                  <dt className="ui-muted">{k}</dt>
                  <dd>{val}</dd>
                </div>
              ))}
              <div className="ak-kvitem" style={{ gridColumn: '1 / -1' }}>
                <dt className="ui-muted">Capabilities</dt>
                <dd>{hw.capabilities(pick)}</dd>
              </div>
            </dl>
          )}
          {pickFit && <Note tone={pickFit.ok ? 'green' : 'amber'}>{pickFit.text}</Note>}
          {pickFit && !pickFit.ok && (
            <CheckboxField label="Link anyway" checked={anyway} onChange={setAnyway} />
          )}
          {error && (
            <Note tone="red" role="alert">
              <b>Not saved.</b> {error}
            </Note>
          )}
        </div>
      </Modal>

      {bulk && (
        <BulkUnlinkDialog
          context={`from ${product.name}`}
          items={tickedRows.map((r) => ({
            link: r,
            label: hw.modelName(r.device_model_id),
            model: hw.modelName(r.device_model_id),
          }))}
          onClose={() => setBulk(false)}
          onDone={() => {
            setBulk(false);
            setTicked([]);
          }}
        />
      )}

      <Modal
        open={!!unlinking}
        onClose={() => setUnlinking(null)}
        title="Unlink from this product?"
        maxWidth={440}
        footer={
          <>
            <Button onClick={() => setUnlinking(null)}>Cancel</Button>
            <Button variant="danger" disabled={batch.isPending} onClick={unlink}>
              Unlink
            </Button>
          </>
        }
      >
        <p style={{ margin: 0 }}>
          {unlinking && hw.modelName(unlinking.row.device_model_id)} is removed from {product.name}{' '}
          only. The model stays in the Hardware Catalogue and on other products. Customers with{' '}
          {product.name} can no longer choose it unless another of their products has it.
        </p>
        {unlinking && <VehiclesUsing hw={hw} modelId={hw.sid(unlinking.row.device_model_id)} />}
        {error && (
          <Note tone="red" role="alert">
            <b>Not unlinked.</b> {error}
          </Note>
        )}
      </Modal>
    </div>
  );
}
