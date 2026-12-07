// Hardware: the product's associated device models, linked from the Hardware Catalogue (the only
// place where hardware is created; nothing is copied here).
//   core.product_devices: priority 1 = the default device model (used by the Partner Portal's
//                         hardware suggestions), 2+ = other associated device models
// Simplified 4 Dec 2026 (the developer's request): only the associated device list. The fit
// column, the product sensor list and the compatibility section were removed; product_sensors
// rows stay in the database unchanged, and sensor compatibility is configured per device model in
// the Hardware Catalogue.
import { useState } from 'react';
import {
  Button,
  Chip,
  IconButton,
  Loading,
  Note,
  SelectField,
  StatusChip,
  Subhead,
  Table,
  useToast,
} from '@iotify/ui';
import {
  useNetworks,
  useProductDevices,
  useSaveBatch,
  type Batch,
  type NodesRow,
} from '@iotify/data';
import { nextId } from '@iotify/app-kit';
import type { R } from './stats';
import { useActivity, type Entry } from './activity';
import { useHardware } from '../hardware/data';

type DM = R['data']['device_models'][number];

export function HardwareTab({ node, rules }: { node: NodesRow; rules: R | null }) {
  const pd = useProductDevices();
  // Same capability preview as Hardware Catalogue › By Product.
  const hwc = useHardware();
  const nets = useNetworks();
  const batch = useSaveBatch();
  const activity = useActivity();
  const toast = useToast();
  const [pickDevice, setPickDevice] = useState('');
  if (!rules) return <Loading />;
  if (rules.isPackage(node.id))
    return (
      <Note tone="grey">
        A package has no hardware of its own. Each chosen component brings its own hardware (open a
        member product's Hardware tab).
      </Note>
    );
  const onError = (e: Error) => toast({ type: 'error', title: 'Not saved', desc: e.message });
  const d = rules.data;
  const dmName = (m: DM | undefined) => (m ? `${m.maker} ${m.model}`.trim() : '');

  const myDevices = (pd.data ?? [])
    .filter((r) => r.product_id === node.id)
    .sort((a, b) => (a.priority ?? 0) - (b.priority ?? 0));
  const linkedDm = new Set(myDevices.map((r) => String(r.device_model_id)));

  /** Saves a change with its activity-log row in one transaction. */
  const run = (b: Batch, entry: Entry, type: 'add' | 'delete', after?: () => void) =>
    batch.mutate(
      {
        ...b,
        upserts: [
          ...(b.upserts ?? []),
          { table: 'product_activity', rows: activity(node.id, [entry]) },
        ],
      },
      {
        onError,
        onSuccess: () => {
          after?.();
          toast({ type, title: entry.action });
        },
      },
    );
  const linkDevice = (dm: string) => {
    const maxP = Math.max(0, ...myDevices.map((r) => r.priority ?? 0));
    const id = nextId('PD', pd.data ?? []);
    run(
      {
        upserts: [
          {
            table: 'product_devices',
            rows: [{ id, product_id: node.id, device_model_id: Number(dm), priority: maxP + 1 }],
          },
        ],
      },
      {
        action: 'Device model linked',
        field: dmName(d.device_models.find((m) => m.id === dm)),
        ref_table: 'product_devices',
        ref_id: id,
      },
      'add',
      () => setPickDevice(''),
    );
  };
  const unlink = (id: string, name: string) =>
    run(
      { deletes: [{ table: 'product_devices', keys: [{ id }] }] },
      { action: 'Device model unlinked', field: name, ref_table: 'product_devices', ref_id: id },
      'delete',
    );

  const rows = myDevices.map((r) => ({
    id: r.id,
    row: r,
    m: d.device_models.find((x) => x.id === String(r.device_model_id)),
  }));

  return (
    <section className="ak-section">
      <Subhead>Associated Devices ({rows.length})</Subhead>
      <Table
        bare
        label="Associated devices"
        rows={rows}
        empty="No device models associated yet."
        columns={[
          {
            header: 'Device Model',
            cell: (x) => (
              <span className="ak-stack">
                <span>
                  <b>{dmName(x.m) || x.row.device_model_id}</b>{' '}
                  {x.row.priority === 1 && <Chip tone="blue">Default</Chip>}{' '}
                  {x.m?.status && x.m.status !== 'Active' && <StatusChip status={x.m.status} />}
                </span>
                {x.m?.type && <span className="ui-muted ak-hint">{x.m.type}</span>}
              </span>
            ),
          },
          {
            header: 'Connectivity',
            cell: (x) =>
              [
                nets.data?.find((n) => n.id === x.m?.network || n.name === x.m?.network)?.name ??
                  x.m?.network,
                x.m?.transport,
              ]
                .filter(Boolean)
                .join(' · ') || '—',
          },
          { header: 'Capabilities', cell: (x) => (x.m ? hwc.capabilities(x.m.id) : '—') },
          {
            header: '',
            align: 'right',
            width: 50,
            cell: (x) => (
              <IconButton
                icon="trash"
                label={`Unlink ${dmName(x.m)}`}
                onClick={() => unlink(x.row.id, dmName(x.m))}
              />
            ),
          },
        ]}
      />
      <div className="ak-toolrow">
        <DefaultDevice product={node.id} rules={rules} />
        <SelectField
          label="Associate a device model"
          value={pickDevice}
          onChange={setPickDevice}
          placeholder="Choose from the Hardware Catalogue"
          options={d.device_models
            .filter((m) => !linkedDm.has(m.id) && m.status !== 'Inactive')
            .map((m) => ({ value: m.id, label: dmName(m) }))}
        />
        <Button
          variant="primary"
          disabled={!pickDevice || batch.isPending}
          onClick={() => linkDevice(pickDevice)}
        >
          Link
        </Button>
      </div>
    </section>
  );
}

/**
 * Default device model (product_devices, priority 1). Saves at once. Choosing a model that is
 * already linked moves it to the default place instead of linking it twice.
 */
function DefaultDevice({ product, rules }: { product: string; rules: R }) {
  const all = useProductDevices();
  const batch = useSaveBatch();
  const activity = useActivity();
  const toast = useToast();
  const mine = all.data?.filter((p) => p.product_id === product) ?? [];
  const row = mine.find((p) => p.priority === 1);
  const onError = (e: Error) => toast({ type: 'error', title: 'Not saved', desc: e.message });
  const name = (id: unknown) => {
    const m = rules.data.device_models.find((x) => x.id === String(id ?? ''));
    return m ? `${m.maker} ${m.model}`.trim() : null;
  };
  /** One save: the product_devices change plus its activity-log row. */
  const apply = (b: Batch, v: string) =>
    batch.mutate(
      {
        ...b,
        upserts: [
          ...(b.upserts ?? []),
          {
            table: 'product_activity',
            rows: activity(product, [
              {
                action: 'Default device model changed',
                old_value: name(row?.device_model_id),
                new_value: name(v),
                ref_table: 'product_devices',
              },
            ]),
          },
        ],
      },
      { onError },
    );
  const update = {
    mutate: (r: { id: string; [k: string]: unknown }, v: string) =>
      apply({ updates: [{ table: 'product_devices', rows: [r] }] }, v),
  };
  return (
    <>
      <SelectField
        label="Default device model"
        value={row?.device_model_id == null ? '' : String(row.device_model_id)}
        placeholder="—"
        options={rules.data.device_models.map((m) => ({
          value: m.id,
          label: `${m.maker} ${m.model}`.trim(),
        }))}
        onChange={(v) => {
          const other = mine.find((p) => p.priority !== 1 && String(p.device_model_id) === v);
          if (!v && row)
            apply({ deletes: [{ table: 'product_devices', keys: [{ id: row.id }] }] }, v);
          else if (other && row)
            apply(
              {
                updates: [
                  { table: 'product_devices', rows: [{ id: row.id, device_model_id: Number(v) }] },
                ],
                deletes: [{ table: 'product_devices', keys: [{ id: other.id }] }],
              },
              v,
            );
          else if (other) update.mutate({ id: other.id, priority: 1 }, v);
          else if (v && row) update.mutate({ id: row.id, device_model_id: Number(v) }, v);
          else if (v)
            apply(
              {
                upserts: [
                  {
                    table: 'product_devices',
                    rows: [
                      {
                        id: nextId('PD', all.data ?? []),
                        product_id: product,
                        device_model_id: Number(v),
                        priority: 1,
                      },
                    ],
                  },
                ],
              },
              v,
            );
        }}
      />
    </>
  );
}
