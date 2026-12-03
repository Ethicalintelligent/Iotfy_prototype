// Hardware: link existing Hardware Catalogue records (device models, sensor models) to the product.
// The catalogue stays the only place where hardware is created; nothing is copied here.
//   core.product_devices: priority 1 = the default device model (used by the Partner Portal's
//                         hardware suggestions), 2+ = other compatible device models
//   core.product_sensors: compatible sensor models
// The compatibility check below is worked out from the app features' data points (never typed in).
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
  YesNo,
  useToast,
} from '@iotify/ui';
import {
  useInterfaces,
  useNetworks,
  useProductDevices,
  useProductSensors,
  useSaveBatch,
  type Batch,
  type NodesRow,
} from '@iotify/data';
import { nextId } from '@iotify/app-kit';
import type { R } from './stats';
import { useActivity, type Entry } from './activity';
import { useHardware } from '../hardware/data';

type DM = R['data']['device_models'][number];
type SM = R['data']['sensor_models'][number];

export function HardwareTab({ node, rules }: { node: NodesRow; rules: R | null }) {
  const pd = useProductDevices();
  // Same capability preview as Hardware Catalogue › By Product.
  const hwc = useHardware();
  const ps = useProductSensors();
  const ifaces = useInterfaces();
  const nets = useNetworks();
  const batch = useSaveBatch();
  const activity = useActivity();
  const toast = useToast();
  const [pickDevice, setPickDevice] = useState('');
  const [pickSensor, setPickSensor] = useState('');
  if (!rules) return <Loading />;
  if (rules.isPackage(node.id))
    return (
      <Note tone="grey">
        A package has no hardware of its own. Each chosen component brings its own hardware (open a
        member product's Hardware tab); the package's app features work when the chosen components
        supply their data points.
      </Note>
    );
  const onError = (e: Error) => toast({ type: 'error', title: 'Not saved', desc: e.message });
  const d = rules.data;
  const ifaceName = (id: string | null | undefined) =>
    ifaces.data?.find((x) => x.id === id)?.name ?? id ?? '';
  const dmName = (m: DM | undefined) => (m ? `${m.maker} ${m.model}`.trim() : '');
  const smName = (m: SM | undefined) => (m ? `${m.maker ?? ''} ${m.model ?? ''}`.trim() : '');

  const myDevices = (pd.data ?? [])
    .filter((r) => r.product_id === node.id)
    .sort((a, b) => (a.priority ?? 0) - (b.priority ?? 0));
  const linkedDm = new Set(myDevices.map((r) => String(r.device_model_id)));
  const mySensors = (ps.data ?? []).filter((r) => r.product_id === node.id);
  const linkedSm = new Set(mySensors.map((r) => r.sensor_model_id));

  // What the product's features need (with what it needs or includes), for compatibility.
  const allF = rules.featuresOfSet(rules.withNeeds([node.id]));
  const needDp = new Set(
    allF.flatMap((f) => rules.dataPointsOf(f.featureId).map((x) => x.data_point_id ?? '')),
  );
  const devIfaces = (dm: string) =>
    d.device_interfaces.filter((x) => x.device_model_id === dm).map((x) => x.interface_id ?? '');
  const linkedIfaces = new Set([...linkedDm].flatMap(devIfaces));
  const sensorIfaces = (sm: string) => d.sensor_interfaces.filter((x) => x.sensor_model_id === sm);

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
  const linkSensor = (sm: string) => {
    const id = nextId('PS', ps.data ?? []);
    run(
      {
        upserts: [
          { table: 'product_sensors', rows: [{ id, product_id: node.id, sensor_model_id: sm }] },
        ],
      },
      {
        action: 'Sensor model linked',
        field: smName(d.sensor_models.find((m) => m.id === sm)),
        ref_table: 'product_sensors',
        ref_id: id,
      },
      'add',
      () => setPickSensor(''),
    );
  };
  const unlink = (table: 'product_devices' | 'product_sensors', id: string, name: string) =>
    run(
      { deletes: [{ table, keys: [{ id }] }] },
      {
        action: table === 'product_devices' ? 'Device model unlinked' : 'Sensor model unlinked',
        field: name,
        ref_table: table,
        ref_id: id,
      },
      'delete',
    );

  const deviceRows = myDevices.map((r) => {
    const m = d.device_models.find((x) => x.id === String(r.device_model_id));
    const ev = m ? rules.evalModel(m.id, allF) : null;
    return {
      row: r,
      m,
      fits: ev ? ev.all && !rules.missingCertifications(m!.id, [node.id]).length : false,
    };
  });
  const sensorRows = mySensors.map((r) => {
    const m = d.sensor_models.find((x) => x.id === r.sensor_model_id);
    const si = sensorIfaces(r.sensor_model_id);
    const via = si.filter((x) => linkedIfaces.has(x.interface_id ?? ''));
    const dps = [...rules.sensorDataPoints(r.sensor_model_id)];
    return { row: r, m, si, via, dps };
  });
  const networks = [
    ...new Set(
      [...linkedDm].map((id) => d.device_models.find((m) => m.id === id)?.network).filter(Boolean),
    ),
  ] as string[];

  return (
    <>
      <section className="ak-section">
        <Subhead>Compatible Device Models ({deviceRows.length})</Subhead>
        <p className="ui-muted ak-hint">
          Linked from the Hardware Catalogue. The default model is the one the Partner Portal
          suggests first; manage models themselves in the Hardware Catalogue.
        </p>
        <DefaultDevice product={node.id} rules={rules} />
        <Table
          bare
          label="Compatible device models"
          rows={deviceRows.map((x) => ({ id: x.row.id, ...x }))}
          empty="No device models linked yet."
          columns={[
            { header: 'Manufacturer', cell: (x) => x.m?.maker ?? '—' },
            {
              header: 'Device Model',
              cell: (x) => (
                <>
                  <b>{x.m?.model ?? x.row.device_model_id}</b>{' '}
                  {x.row.priority === 1 && <Chip tone="blue">Default</Chip>}
                </>
              ),
            },
            { header: 'Category', cell: (x) => x.m?.type ?? '—' },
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
            {
              header: 'Capabilities',
              cell: (x) => (x.m ? hwc.capabilities(x.m.id) : '—'),
            },
            { header: 'Status', cell: (x) => <StatusChip status={x.m?.status ?? '—'} /> },
            {
              header: 'Compatibility',
              cell: (x) =>
                allF.length ? <YesNo value={x.fits} yes="Fits" no="Does not fit" /> : '—',
            },
            {
              header: '',
              align: 'right',
              width: 50,
              cell: (x) => (
                <IconButton
                  icon="trash"
                  label={`Unlink ${dmName(x.m)}`}
                  onClick={() => unlink('product_devices', x.row.id, dmName(x.m))}
                />
              ),
            },
          ]}
        />
        <div className="ak-toolrow">
          <SelectField
            label="Link a device model"
            value={pickDevice}
            onChange={setPickDevice}
            placeholder="Choose from the Hardware Catalogue"
            options={d.device_models
              .filter((m) => !linkedDm.has(m.id) && m.status !== 'Inactive')
              .map((m) => ({
                value: m.id,
                label: `${dmName(m)}${allF.length && rules.evalModel(m.id, allF).all ? ' · fits' : ''}`,
              }))}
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

      <section className="ak-section">
        <Subhead>Compatible Sensor Models ({sensorRows.length})</Subhead>
        <Table
          bare
          label="Compatible sensor models"
          rows={sensorRows.map((x) => ({ id: x.row.id, ...x }))}
          empty="No sensor models linked yet."
          columns={[
            { header: 'Manufacturer', cell: (x) => x.m?.maker ?? '—' },
            { header: 'Sensor Model', cell: (x) => <b>{x.m?.model ?? x.row.sensor_model_id}</b> },
            {
              header: 'Measures',
              cell: (x) => x.dps.map((p) => rules.dataPointName(p)).join(', ') || '—',
            },
            {
              header: 'Interface',
              cell: (x) =>
                x.si
                  .map((s) => `${ifaceName(s.interface_id)}${s.protocol ? ` (${s.protocol})` : ''}`)
                  .join(', ') || '—',
            },
            { header: 'Status', cell: (x) => <StatusChip status={x.m?.status ?? '—'} /> },
            {
              header: 'Compatibility',
              cell: (x) =>
                x.via.length ? (
                  <YesNo
                    value
                    yes={`Connects via ${x.via.map((v) => ifaceName(v.interface_id)).join(', ')}`}
                  />
                ) : (
                  <YesNo value={false} no="No linked device model has its interface" />
                ),
            },
            {
              header: '',
              align: 'right',
              width: 50,
              cell: (x) => (
                <IconButton
                  icon="trash"
                  label={`Unlink ${smName(x.m)}`}
                  onClick={() => unlink('product_sensors', x.row.id, smName(x.m))}
                />
              ),
            },
          ]}
        />
        <div className="ak-toolrow">
          <SelectField
            label="Link a sensor model"
            value={pickSensor}
            onChange={setPickSensor}
            placeholder="Choose from the Hardware Catalogue"
            options={d.sensor_models
              .filter((m) => !linkedSm.has(m.id) && m.status !== 'Inactive')
              .map((m) => ({
                value: m.id,
                label: `${smName(m)}${[...rules.sensorDataPoints(m.id)].some((p) => needDp.has(p)) ? ' · supplies needed data' : ''}`,
              }))}
          />
          <Button
            variant="primary"
            disabled={!pickSensor || batch.isPending}
            onClick={() => linkSensor(pickSensor)}
          >
            Link
          </Button>
        </div>
      </section>

      <section className="ak-section">
        <Subhead>Interfaces & Networks</Subhead>
        <div className="ak-kv">
          <span className="ui-muted">Interfaces on linked devices</span>
          <span className="ak-nodehead__chips">
            {linkedIfaces.size
              ? [...linkedIfaces].map((i) => <Chip key={i}>{ifaceName(i)}</Chip>)
              : '—'}
          </span>
          <span className="ui-muted">Networks</span>
          <span className="ak-nodehead__chips">
            {networks.length
              ? networks.map((n) => {
                  const net = nets.data?.find((x) => x.id === n || x.name === n);
                  return (
                    <Chip key={n}>
                      {net?.name ?? n}
                      {net?.category ? ` · ${net.category}` : ''}
                    </Chip>
                  );
                })
              : '—'}
          </span>
        </div>
      </section>

      <section className="ak-section">
        <Subhead>Compatibility check (from the app features)</Subhead>
        <HardwareFit rules={rules} product={node.id} linked={linkedDm} onLink={linkDevice} />
      </section>
    </>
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
    <div className="ak-toolrow">
      <SelectField
        label="Default Device Model"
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
    </div>
  );
}

/** Which device models fit, worked out from the features (never typed in). */
function HardwareFit({
  rules,
  product,
  linked,
  onLink,
}: {
  rules: R;
  product: string;
  linked: Set<string>;
  onLink: (dm: string) => void;
}) {
  const need = rules.withNeeds([product]);
  const allF = rules.featuresOfSet(need);
  const dps = new Map<string, string | null | undefined>();
  allF.forEach((f) =>
    rules.dataPointsOf(f.featureId).forEach((x) => {
      if (!dps.has(x.data_point_id ?? '') || f.availability !== 'Optional')
        dps.set(x.data_point_id ?? '', f.availability);
    }),
  );
  const certs = rules.requiredCertifications([product]);
  const [showAll, setShowAll] = useState(false);
  const dmName = (id: string) => {
    const m = rules.data.device_models.find((x) => x.id === id);
    return `${m?.maker ?? ''} ${m?.model ?? ''}`.trim();
  };
  return (
    <>
      <p className="ui-muted ak-hint">
        Data points the app features need.{' '}
        {need.size > 1 &&
          `Includes what this product needs or includes: ${[...need]
            .filter((x) => x !== product)
            .map((x) => rules.node(x)?.name)
            .join(', ')}.`}
      </p>
      <div className="ak-nodehead__chips">
        {[...dps.entries()].map(([d, a]) => (
          <Chip key={d} tone={a === 'Optional' ? 'amber' : 'neutral'}>
            {rules.dataPointName(d)}
            {a === 'Optional' ? ' · optional' : ''}
          </Chip>
        ))}
        {!dps.size && (
          <span className="ui-muted">No data points: give this product features first.</span>
        )}
      </div>
      {certs.length > 0 && (
        <Note>
          Requires certified hardware: <b>{certs.join(', ')}</b>. Only device models carrying this
          certification fit, and each vehicle needs its own certificate.
        </Note>
      )}
      <div className="ak-toolrow">
        <span className="ui-muted ak-hint">
          {showAll
            ? `All ${rules.data.device_models.length} device models in the catalogue.`
            : 'Device models that fit, or are linked.'}
        </span>
        <Button size="sm" variant="ghost" onClick={() => setShowAll(!showAll)}>
          {showAll ? 'Show only fitting and linked' : 'Show all device models'}
        </Button>
      </div>
      <Table
        bare
        label="Device models"
        empty="No device model fits or is linked yet. Use Show all device models."
        rows={rules.data.device_models
          .filter(
            (d) =>
              showAll ||
              linked.has(d.id) ||
              (allF.length > 0 &&
                rules.evalModel(d.id, allF).all &&
                !rules.missingCertifications(d.id, [product]).length),
          )
          .map((d) => {
            const ev = rules.evalModel(d.id, allF);
            const cm = rules.missingCertifications(d.id, [product]);
            const miss = [
              ...new Set(
                ev.results
                  .filter((r) => !r.ok && r.availability !== 'Optional')
                  .flatMap((r) => rules.missingText(r.missing)),
              ),
            ];
            return {
              id: d.id,
              name: dmName(d.id),
              fits: ev.all && !cm.length,
              cm,
              miss,
              opt: ev.optionalMissing,
            };
          })}
        columns={[
          { header: 'Device model', cell: (r) => <b>{r.name}</b> },
          {
            header: 'Result',
            cell: (r) =>
              allF.length ? <YesNo value={r.fits} yes="Fits" no="Does not fit" /> : '—',
          },
          {
            header: 'Missing / note',
            cell: (r) =>
              [
                r.cm.length ? `Not certified: ${r.cm.join(', ')}` : '',
                r.miss.length
                  ? `Missing: ${r.miss.join(', ')}`
                  : r.opt.length
                    ? `Optional not possible: ${r.opt
                        .map(
                          (o) =>
                            rules.data.features.find((x) => x.id === o.featureId)?.name ??
                            o.featureId,
                        )
                        .join(', ')}`
                    : '',
              ]
                .filter(Boolean)
                .join(' ') || '',
          },
          {
            header: 'Linked',
            align: 'right',
            cell: (r) =>
              linked.has(r.id) ? (
                <Chip tone="green">Linked</Chip>
              ) : (
                <Button size="sm" onClick={() => onLink(r.id)}>
                  Link
                </Button>
              ),
          },
        ]}
      />
    </>
  );
}
