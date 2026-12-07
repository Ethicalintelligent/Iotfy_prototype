// Hardware Catalogue › By Device Model (4 Dec 2026): the reverse of By Product. Pick a device
// model, see every product it is associated with, associate several products at once and unlink.
// Same association rows as By Product and the Product Tree's Hardware tab (core.product_devices);
// nothing is copied. A product's first device model becomes its default (priority 1), as when
// linking from By Product. Fit uses the shared rule (fit.ts). Every change is saved at once with a
// product activity-log row per product, in one transaction.
import { useState, type ReactNode } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Button,
  Card,
  CheckboxField,
  Chip,
  ComboBoxField,
  EmptyState,
  IconButton,
  Loading,
  Modal,
  Note,
  SearchInput,
  Stack,
  StatusChip,
  Table,
  YesNo,
  useToast,
} from '@iotify/ui';
import { useSaveBatch, type NodesRow, type ProductDevicesRow } from '@iotify/data';
import { nextId, useCoreRules } from '@iotify/app-kit';
import { useActivity } from '../product-tree/activity';
import { useHardware } from './data';
import { modelFit } from './fit';
import { BulkUnlinkDialog, SelectionBar } from './bulkUnlink';

/** The last device model chosen on this view (so it opens on it next time). */
const LAST_MODEL = 'iotify.hardware.model';

interface Row {
  id: string;
  link: ProductDevicesRow;
  product: NodesRow | undefined;
}

export function DeviceProducts() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const { rules } = useCoreRules();
  const hw = useHardware();
  const batch = useSaveBatch();
  const activity = useActivity();
  const toast = useToast();
  const [adding, setAdding] = useState(false);
  const [q, setQ] = useState('');
  const [ticked, setTicked] = useState<string[]>([]);
  const [anyway, setAnyway] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [unlinking, setUnlinking] = useState<Row | null>(null);
  /** Ticked association rows (product_devices ids) and the bulk-unlink confirmation. */
  const [picked, setPicked] = useState<(string | number)[]>([]);
  const [bulk, setBulk] = useState(false);

  const remembered = (() => {
    try {
      return localStorage.getItem(LAST_MODEL) ?? '';
    } catch {
      return '';
    }
  })();
  const exists = (id: string) => !!id && hw.models.some((m) => hw.sid(m.id) === id);
  const modelId = exists(params.get('model') ?? '')
    ? (params.get('model') as string)
    : exists(remembered)
      ? remembered
      : hw.models[0]
        ? hw.sid(hw.models[0].id)
        : '';
  const choose = (v: string) => {
    try {
      localStorage.setItem(LAST_MODEL, v);
    } catch {
      /* private mode: not remembered */
    }
    setPicked([]);
    setParams({ by: 'device', model: v }, { replace: true });
  };

  if (!rules || hw.loading) return <Loading>Loading the hardware catalogue…</Loading>;
  if (!hw.models.length)
    return (
      <EmptyState title="No device models yet">
        Add a device model under All device models first.
      </EmptyState>
    );

  const cfg = hw.config(modelId);
  const model = cfg.model;
  const name = hw.modelName(modelId);
  const links = hw.productDevices.filter((r) => hw.sid(r.device_model_id) === modelId);
  const linkedProducts = new Set(links.map((r) => r.product_id ?? ''));
  const rows: Row[] = links
    .map((link) => ({ id: link.id, link, product: rules.node(link.product_id) }))
    .sort((a, b) => (a.product?.name ?? '').localeCompare(b.product?.name ?? ''));
  const pickedRows = rows.filter((r) => picked.includes(r.id));
  // Products that can have hardware: not packages (their members bring it), not linked yet.
  const candidates = rules
    .products()
    .filter((p) => !rules.isPackage(p.id) && !linkedProducts.has(p.id))
    .sort((a, b) => (a.name ?? '').localeCompare(b.name ?? ''));
  const shown = candidates.filter(
    (p) =>
      !q ||
      `${p.name ?? ''} ${p.kind ?? ''} ${rules.groupPath(p.id)}`
        .toLowerCase()
        .includes(q.toLowerCase()),
  );
  const fitOf = (pid: string) => modelFit(rules, pid, modelId);
  const misfits = ticked.filter((p) => !fitOf(p).ok);

  const close = () => {
    setAdding(false);
    setQ('');
    setTicked([]);
    setAnyway(false);
    setError(null);
  };
  const link = () => {
    const pids = ticked.filter((p) => !linkedProducts.has(p));
    if (!pids.length) return setError('Tick at least one product.');
    if (misfits.length && !anyway)
      return setError('Tick “Link anyway” to link products the model does not fit.');
    const taken = [...hw.productDevices];
    const newRows = pids.map((pid) => {
      const mine = hw.productDevices.filter((r) => r.product_id === pid);
      const id = nextId('PD', taken);
      taken.push({ id } as ProductDevicesRow);
      return {
        id,
        product_id: pid,
        device_model_id: Number(modelId),
        // The product's first device model becomes its default.
        priority: mine.length ? Math.max(...mine.map((r) => r.priority ?? 0)) + 1 : 1,
      };
    });
    batch.mutate(
      {
        upserts: [
          { table: 'product_devices', rows: newRows },
          {
            table: 'product_activity',
            rows: newRows.flatMap((r) =>
              activity(r.product_id, [
                {
                  action: 'Device model linked',
                  field: name,
                  ref_table: 'product_devices',
                  ref_id: r.id,
                },
              ]),
            ),
          },
        ],
      },
      {
        onError: (e) => setError(e.message),
        onSuccess: () => {
          toast({
            type: 'add',
            title: `${name} associated with ${newRows.length} product${newRows.length === 1 ? '' : 's'}`,
            desc: newRows.map((r) => rules.node(r.product_id)?.name ?? r.product_id).join(', '),
          });
          close();
        },
      },
    );
  };
  const unlink = () => {
    if (!unlinking) return;
    const pid = unlinking.link.product_id ?? '';
    batch.mutate(
      {
        deletes: [{ table: 'product_devices', keys: [{ id: unlinking.link.id }] }],
        upserts: [
          {
            table: 'product_activity',
            rows: activity(pid, [
              {
                action: 'Device model unlinked',
                field: name,
                ref_table: 'product_devices',
                ref_id: unlinking.link.id,
              },
            ]),
          },
        ],
      },
      {
        onError: (e) => toast({ type: 'error', title: 'Not saved', desc: e.message }),
        onSuccess: () => {
          toast({ type: 'delete', title: `Unlinked from ${unlinking.product?.name ?? pid}` });
          setUnlinking(null);
        },
      },
    );
  };

  const options = hw.models.map((m) => ({
    value: hw.sid(m.id),
    label: hw.modelName(m.id),
    detail: [m.device_type, hw.config(m.id).status].filter(Boolean).join(' · '),
  }));

  return (
    <div className="ak-hw">
      <div className="ui-card ak-hwbar">
        <div className="ak-hwbar__pick">
          <ComboBoxField
            label="Select Device Model"
            required
            value={modelId}
            placeholder="Search by manufacturer or model"
            options={options}
            onChange={(v) => v && choose(v)}
          />
        </div>
        {model && (
          <dl className="ak-hwbar__facts">
            {(
              [
                ['Manufacturer', hw.maker(model) || '—'],
                ['Device Type', model.device_type ?? '—'],
                ['Placement', model.placement ?? '—'],
                ['Status', <StatusChip key="s" status={cfg.status} />],
              ] as [string, ReactNode][]
            ).map(([k, v]) => (
              <div key={k} className="ak-hwbar__fact">
                <dt>{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
        )}
        <span className="ak-hwbar__links">
          <Button size="sm" variant="ghost" onClick={() => navigate(`/hardware/models/${modelId}`)}>
            Open configuration
          </Button>
          <Button size="sm" variant="ghost" onClick={() => navigate('/hardware/models')}>
            All device models
          </Button>
        </span>
      </div>

      <Card
        title={`Associated Products (${rows.length})`}
        actions={
          <Button
            variant="primary"
            icon="plus"
            disabled={!candidates.length}
            onClick={() => setAdding(true)}
          >
            Associate Products
          </Button>
        }
      >
        <SelectionBar
          count={pickedRows.length}
          noun="product"
          onClear={() => setPicked([])}
          onUnlink={() => setBulk(true)}
        />
        <Table<Row>
          bare
          label="Associated products"
          selection={{
            selected: picked,
            onChange: setPicked,
            rowLabel: (r) => `Select ${r.product?.name ?? r.link.product_id}`,
          }}
          rows={rows}
          pageSize={10}
          empty={`${name} is not associated with any product yet. Use Associate Products.`}
          columns={[
            {
              header: 'Product',
              cell: (r) => (
                <span className="ak-stack">
                  <b>{r.product?.name ?? r.link.product_id}</b>
                  <span className="ui-muted ak-hint">
                    {rules.groupPath(r.link.product_id ?? '') || 'Top level'}
                  </span>
                </span>
              ),
            },
            {
              header: 'Kind',
              cell: (r) => (r.product?.kind ? <Chip tone="blue">{r.product.kind}</Chip> : '—'),
            },
            { header: 'Status', cell: (r) => <StatusChip status={r.product?.status ?? '—'} /> },
            {
              header: 'Default model',
              cell: (r) =>
                r.link.priority === 1 ? (
                  <Chip tone="blue">Default</Chip>
                ) : (
                  <span className="ui-muted">—</span>
                ),
            },
            {
              header: 'Fit',
              width: 170,
              cell: (r) => {
                const f = fitOf(r.link.product_id ?? '');
                return f.checked ? (
                  <span className="ak-stack">
                    <YesNo value={f.ok} yes="Fits" no="Does not fit" />
                    {f.why && <span className="ui-muted ak-hint">{f.why}</span>}
                  </span>
                ) : (
                  '—'
                );
              },
            },
            {
              header: '',
              align: 'right',
              width: 100,
              cell: (r) => (
                <span className="ak-actions">
                  <IconButton
                    icon="tree"
                    label={`Open ${r.product?.name ?? ''} in the Product Tree`}
                    onClick={() => navigate(`/tree/${r.link.product_id}`)}
                  />
                  <IconButton
                    icon="trash"
                    label={`Unlink ${r.product?.name ?? ''}`}
                    onClick={() => setUnlinking(r)}
                  />
                </span>
              ),
            },
          ]}
        />
      </Card>

      <Modal
        open={adding}
        onClose={close}
        title={`Associate Products · ${name}`}
        maxWidth={560}
        footer={
          <>
            <Button onClick={close}>Cancel</Button>
            <Button
              variant="primary"
              disabled={batch.isPending || !ticked.length || (misfits.length > 0 && !anyway)}
              onClick={link}
            >
              {batch.isPending
                ? 'Saving…'
                : ticked.length > 1
                  ? `Associate ${ticked.length} products`
                  : 'Associate'}
            </Button>
          </>
        }
      >
        <div className="ak-section">
          <SearchInput value={q} onChange={setQ} placeholder="Search products" />
          <Stack dir="col" gap={6} align="flex-start">
            {shown.map((p) => {
              const f = fitOf(p.id);
              return (
                <CheckboxField
                  key={p.id}
                  label={
                    <span>
                      <b>{p.name}</b>{' '}
                      <span className="ui-muted ak-hint">
                        {[p.kind, f.checked && !f.ok ? 'does not fit' : '']
                          .filter(Boolean)
                          .join(' · ')}
                      </span>
                    </span>
                  }
                  checked={ticked.includes(p.id)}
                  onChange={(on) => {
                    setError(null);
                    setAnyway(false);
                    setTicked((t) => (on ? [...t, p.id] : t.filter((x) => x !== p.id)));
                  }}
                />
              );
            })}
            {!shown.length && <span className="ui-muted">No product matches.</span>}
          </Stack>
          {misfits.length > 0 && (
            <>
              <Note tone="amber">
                {name} does not fit:{' '}
                {misfits.map((p) => `${rules.node(p)?.name} (${fitOf(p).why})`).join('; ')}.
              </Note>
              <CheckboxField label="Link anyway" checked={anyway} onChange={setAnyway} />
            </>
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
          context={`from ${name}`}
          items={pickedRows.map((r) => ({
            link: r.link,
            label: r.product?.name ?? r.link.product_id ?? '',
            model: name,
          }))}
          onClose={() => setBulk(false)}
          onDone={() => {
            setBulk(false);
            setPicked([]);
          }}
        />
      )}

      <Modal
        open={!!unlinking}
        onClose={() => setUnlinking(null)}
        title={`Unlink from ${unlinking?.product?.name ?? ''}?`}
        maxWidth={440}
        footer={
          <>
            <Button onClick={() => setUnlinking(null)}>Cancel</Button>
            <Button variant="danger" disabled={batch.isPending} onClick={unlink}>
              {batch.isPending ? 'Unlinking…' : 'Unlink'}
            </Button>
          </>
        }
      >
        <p className="ui-muted" style={{ margin: 0 }}>
          {name} will no longer be associated with {unlinking?.product?.name}. The device model
          itself stays in the catalogue.
          {unlinking?.link.priority === 1 && ' It is that product’s default model.'}
        </p>
      </Modal>
    </div>
  );
}
