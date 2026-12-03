// Overview of the product selected in the tree: a compact administrative summary.
// Order: Product Information · Performance Summary · Product Ownership · Application Asset Types ·
// Product Relationships · Product Configuration Summary · Recent Activity · Record Information
// (the header is the card's title, NodeHead in TreePage). Read-only until Edit (CLAUDE.md §4);
// read-only mode hides optional fields that are empty. Detailed configuration stays in its tab.
import { useState, type ReactNode } from 'react';
import {
  AutoGrid,
  Button,
  Chip,
  ComboBoxField,
  FieldAction,
  KpiTile,
  Modal,
  MultiSelectField,
  Note,
  SelectField,
  Table,
  TextField,
  useToast,
} from '@iotify/ui';
import {
  useDocuments,
  useLookups,
  useProductActivity,
  useProductDevices,
  useProductLicenses,
  useProductSensors,
  useSaveRecord,
  type LookupsRow,
  type NodesRow,
  type ProductActivityRow,
} from '@iotify/data';
import { enumOptions, type RecordEdit } from '@iotify/app-kit';
import { OwnersSection } from './OwnersSection';
import { AssetTypesSection } from './AssetTypesSection';
import { productStats, shortDateTime, type R } from './stats';
import { activityText } from './activity';

/** The detail tabs the summary can open (same keys as TreePage's tabs). */
export type OverviewLink =
  'structure' | 'features' | 'hardware' | 'partners' | 'licenses' | 'documents';

const list = (v: unknown) =>
  String(v ?? '')
    .split(',')
    .map((x) => x.trim())
    .filter(Boolean);

/** Name required; code unique (case-insensitive) among all tree items. */
export function overviewProblems(
  rules: R | null,
  node: NodesRow,
  get: (k: keyof NodesRow) => unknown,
) {
  const name = String(get('name') ?? '').trim();
  const code = String(get('code') ?? '')
    .trim()
    .toLowerCase();
  const clash = code
    ? rules?.data.nodes.find(
        (n) => n.id !== node.id && (n.code ?? '').trim().toLowerCase() === code,
      )
    : undefined;
  return {
    name: name ? null : 'Product Name is required.',
    code: clash ? `Product Code already used by ${clash.name ?? clash.id}.` : null,
  };
}

export function OverviewTab({
  node,
  rules,
  edit,
  onOpenTab,
}: {
  node: NodesRow;
  rules: R | null;
  edit: RecordEdit<NodesRow>;
  onOpenTab: (t: OverviewLink) => void;
}) {
  return (
    <div className="ak-overview">
      <ProductInformation node={node} rules={rules} edit={edit} />
      <Performance node={node} rules={rules} />
      <OwnersSection edit={edit} />
      <AssetTypesSection node={node} />
      <div className="ak-cols2">
        <Relationships node={node} rules={rules} onOpenTab={onOpenTab} />
        <ConfigSummary node={node} rules={rules} onOpenTab={onOpenTab} />
      </div>
      <div className="ak-cols2 ak-cols2--wide">
        <RecentActivity node={node} />
        <RecordInfo node={node} />
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ Product Information

function ProductInformation({
  node,
  rules,
  edit,
}: {
  node: NodesRow;
  rules: R | null;
  edit: RecordEdit<NodesRow>;
}) {
  const lookups = useLookups();
  const [newCat, setNewCat] = useState(false);
  const v = (k: keyof NodesRow) => edit.value(k);
  const set = (k: keyof NodesRow, x: unknown) => edit.set(k, x as never);
  const values = (l: string) =>
    (lookups.data ?? [])
      .filter((r) => r.list === l && r.active !== false)
      .sort((a, b) => (a.sort ?? 0) - (b.sort ?? 0))
      .map((r) => ({ value: r.value ?? '', label: r.value ?? '' }));
  const withCurrent = (opts: { value: string; label: string }[], cur: unknown) =>
    cur && !opts.some((o) => o.value === cur)
      ? [...opts, { value: String(cur), label: String(cur) }]
      : opts;
  const below = new Set((rules?.descendants(node.id) ?? []).map((n) => n.id));
  const parents = (rules?.data.nodes ?? [])
    .filter((n) => n.id !== node.id && !below.has(n.id))
    .map((n) => ({
      value: n.id,
      label: n.name ?? n.id,
      detail:
        n.type === 'Group'
          ? `Group${n.parent_id ? ` · ${rules?.groupPath(n.id) ?? ''}` : ''}`
          : `Product · ${n.kind ?? ''}`,
    }));
  const parentName = rules?.node(String(v('parent_id') ?? ''))?.name;
  const problems = overviewProblems(rules, node, v);

  if (edit.readOnly) {
    const rows: [string, ReactNode][] = [
      ['Product Name', node.name],
      ...(node.code ? [['Product Code', node.code] as [string, ReactNode]] : []),
      ['Product Kind', node.kind ?? '—'],
      ...(node.category ? [['Category', node.category] as [string, ReactNode]] : []),
      ['Parent Group', parentName ?? 'Top level'],
      ['Status', node.status ?? '—'],
      ['Display Order', node.sort ?? '—'],
      ['Market Availability', list(node.markets).join(', ') || 'All markets'],
      ...(node.requires_certification
        ? [['Certification Requirement', node.requires_certification] as [string, ReactNode]]
        : []),
    ];
    return (
      <section className="ak-section">
        <h3 className="ak-sechead">Product Information</h3>
        <dl className="ak-kvgrid">
          {rows.map(([k, val]) => (
            <div key={k} className="ak-kvitem">
              <dt className="ui-muted">{k}</dt>
              <dd>{val}</dd>
            </div>
          ))}
        </dl>
        {node.description && <p className="ak-desc">{node.description}</p>}
      </section>
    );
  }
  return (
    <section className="ak-section">
      <h3 className="ak-sechead">Product Information</h3>
      <div className="ak-grid3">
        <TextField
          label="Product Name"
          required
          value={String(v('name') ?? '')}
          error={problems.name ?? undefined}
          onChange={(x) => set('name', x)}
        />
        <TextField
          label="Product Code"
          value={String(v('code') ?? '')}
          placeholder="e.g. GVT-01"
          error={problems.code ?? undefined}
          onChange={(x) => set('code', x || null)}
        />
        <SelectField
          label="Product Kind"
          value={String(v('kind') ?? '')}
          placeholder="—"
          options={withCurrent(values('Product Kind'), v('kind'))}
          onChange={(x) => set('kind', x || null)}
        />
        <SelectField
          label="Category"
          value={String(v('category') ?? '')}
          placeholder="—"
          options={withCurrent(values('Product Category'), v('category'))}
          onChange={(x) => set('category', x || null)}
          action={<FieldAction onClick={() => setNewCat(true)}>New</FieldAction>}
        />
        <ComboBoxField
          label="Parent Group"
          value={String(v('parent_id') ?? '')}
          placeholder="Top level"
          clearable
          options={parents}
          onChange={(x) => set('parent_id', x || null)}
        />
        <SelectField
          label="Status"
          value={String(v('status') ?? '')}
          options={enumOptions('nodes', 'status')}
          onChange={(x) => set('status', x)}
        />
        <TextField
          label="Display Order"
          type="number"
          value={v('sort') as number | null}
          onChange={(x) => set('sort', x === '' ? null : Number(x))}
        />
        <MultiSelectField
          label="Market Availability"
          value={list(v('markets'))}
          placeholder="All markets"
          options={values('Market')}
          onChange={(x) => set('markets', x.length ? x.join(', ') : null)}
        />
        <SelectField
          label="Certification Requirement"
          value={String(v('requires_certification') ?? '')}
          placeholder="None"
          options={withCurrent(values('Certification'), v('requires_certification'))}
          onChange={(x) => set('requires_certification', x || null)}
        />
      </div>
      <TextField
        label="Description (optional)"
        value={String(v('description') ?? '')}
        onChange={(x) => set('description', x || null)}
      />
      <NewCategory
        open={newCat}
        existing={values('Product Category').map((o) => o.value)}
        all={lookups.data ?? []}
        onClose={() => setNewCat(false)}
        onAdded={(value) => {
          set('category', value);
          setNewCat(false);
        }}
      />
    </section>
  );
}

/** Adds a value to the Product Category lookup (saves at once); it is then chosen. */
function NewCategory({
  open,
  existing,
  all,
  onClose,
  onAdded,
}: {
  open: boolean;
  existing: string[];
  all: LookupsRow[];
  onClose: () => void;
  onAdded: (v: string) => void;
}) {
  const save = useSaveRecord();
  const toast = useToast();
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const dup = existing.find((x) => x.toLowerCase() === name.trim().toLowerCase());
  const close = () => {
    setName('');
    setError(null);
    onClose();
  };
  const add = () => {
    if (dup) {
      setName('');
      onAdded(dup);
      return;
    }
    const sort =
      Math.max(0, ...all.filter((l) => l.list === 'Product Category').map((l) => l.sort ?? 0)) + 1;
    save.mutate(
      'lookups',
      {
        id: `LK-PCAT-${crypto.randomUUID().slice(0, 8)}`,
        list: 'Product Category',
        value: name.trim(),
        sort,
        active: true,
      },
      {
        onError: (e) => setError(e.message),
        onSuccess: () => {
          toast({ type: 'add', title: `Category ${name.trim()} added` });
          setName('');
          onAdded(name.trim());
        },
      },
    );
  };
  return (
    <Modal
      open={open}
      onClose={close}
      title="New category"
      maxWidth={400}
      footer={
        <>
          <Button onClick={close}>Cancel</Button>
          <Button variant="primary" disabled={save.isPending || !name.trim()} onClick={add}>
            {dup ? 'Use existing' : 'Save'}
          </Button>
        </>
      }
    >
      <div className="ak-section">
        <TextField label="Category name" required value={name} onChange={setName} />
        {dup && <Note tone="amber">{dup} already exists; it will be chosen.</Note>}
        {error && (
          <Note tone="red" role="alert">
            <b>Not saved.</b> {error}
          </Note>
        )}
      </div>
    </Modal>
  );
}

// ------------------------------------------------------------------ Performance Summary

function Performance({ node, rules }: { node: NodesRow; rules: R | null }) {
  const s = rules ? productStats(rules, node.id) : null;
  const n = (x: number | undefined) => (x === undefined ? '…' : String(x));
  return (
    <section className="ak-section">
      <h3 className="ak-sechead">Performance Summary</h3>
      <AutoGrid min={150} gap={10}>
        <KpiTile label="Assigned Partners" value={n(s?.partners)} />
        <KpiTile label="Active Partners" value={n(s?.activePartners)} />
        <KpiTile label="Total Companies" value={n(s?.companies)} />
        <KpiTile label="Deployed Devices" value={n(s?.devices.length)} />
        <KpiTile label="Active Devices" value={n(s?.activeDevices)} />
      </AutoGrid>
      <p className="ui-muted ak-hint">
        Companies: unique companies subscribed to it. Deployed devices: devices installed on the
        subscribed assets. There are no device sales records, so this is not shown as "sold".
      </p>
    </section>
  );
}

// ------------------------------------------------------------------ Relationships

function Relationships({
  node,
  rules,
  onOpenTab,
}: {
  node: NodesRow;
  rules: R | null;
  onOpenTab: (t: OverviewLink) => void;
}) {
  const of = (type: string) =>
    (rules?.data.bundle_rules ?? [])
      .filter((r) => r.from_product === node.id && r.type === type)
      .map((r) => rules?.node(r.to_product)?.name ?? r.to_product ?? '');
  const groups: [string, string[]][] = [
    ['Includes', of('Includes')],
    ['Needs', of('Needs')],
    ['Optional', of('Optional')],
  ];
  return (
    <section className="ak-section">
      <div className="ak-sechead-row">
        <h3 className="ak-sechead">Product Relationships</h3>
        <Button size="sm" variant="ghost" onClick={() => onOpenTab('structure')}>
          Manage
        </Button>
      </div>
      <div className="ak-kv">
        {groups.map(([k, names]) => (
          <div key={k} style={{ display: 'contents' }}>
            <span className="ui-muted">{k}</span>
            <span className="ak-nodehead__chips">
              {names.length ? (
                names.map((x) => <Chip key={x}>{x}</Chip>)
              ) : (
                <span className="ui-muted">—</span>
              )}
            </span>
          </div>
        ))}
      </div>
    </section>
  );
}

// ------------------------------------------------------------------ Configuration Summary

function ConfigSummary({
  node,
  rules,
  onOpenTab,
}: {
  node: NodesRow;
  rules: R | null;
  onOpenTab: (t: OverviewLink) => void;
}) {
  const devices = useProductDevices({ product_id: node.id });
  const sensors = useProductSensors({ product_id: node.id });
  const licenses = useProductLicenses({ product_id: node.id });
  const docs = useDocuments({ owner_table: 'nodes', owner_id: node.id });
  const own = rules?.data.product_features.filter((f) => f.product_id === node.id).length;
  const inherited = rules
    ? rules.featuresOf(node.id).filter((f) => f.source !== node.id).length
    : 0;
  const partners = rules?.data.subscriptions.filter(
    (s) => s.seller_id === 'PLATFORM' && s.product_id === node.id,
  ).length;
  const c = (x: number | undefined) => (x === undefined ? '…' : String(x));
  const rows: [OverviewLink, string, string][] = [
    [
      'features',
      'App Features',
      `${c(own)} assigned${inherited ? ` · ${inherited} inherited` : ''}`,
    ],
    [
      'hardware',
      'Hardware',
      `${c(devices.data?.length)} device · ${c(sensors.data?.length)} sensor models`,
    ],
    ['partners', 'Partners', `${c(partners)} assigned`],
    ['licenses', 'Licenses', `${c(licenses.data?.length)} configured`],
    ['documents', 'Documents', `${c(docs.data?.length)} uploaded`],
  ];
  return (
    <section className="ak-section">
      <h3 className="ak-sechead">Product Configuration Summary</h3>
      <div className="ak-cfglist">
        {rows.map(([tab, label, value]) => (
          <button key={tab} type="button" className="ak-cfgrow" onClick={() => onOpenTab(tab)}>
            <span>{label}</span>
            <b>{value}</b>
          </button>
        ))}
      </div>
    </section>
  );
}

// ------------------------------------------------------------------ Recent Activity

/** Latest entries of the product activity log only: nothing is inferred from record dates. */
function RecentActivity({ node }: { node: NodesRow }) {
  const log = useProductActivity({ product_id: node.id });
  const [all, setAll] = useState(false);
  const rows = (log.data ?? [])
    .slice()
    .sort((a, b) => (Date.parse(b.created_at ?? '') || 0) - (Date.parse(a.created_at ?? '') || 0));
  return (
    <section className="ak-section">
      <div className="ak-sechead-row">
        <h3 className="ak-sechead">Recent Activity</h3>
        {rows.length > 5 && (
          <Button size="sm" variant="ghost" onClick={() => setAll(!all)}>
            {all ? 'Show latest 5' : `View all (${rows.length})`}
          </Button>
        )}
      </div>
      <Table<ProductActivityRow>
        bare
        label="Recent activity"
        rows={all ? rows : rows.slice(0, 5)}
        empty={log.isLoading ? 'Loading…' : 'No logged activity for this product yet.'}
        columns={[
          { header: 'Activity', cell: (a) => activityText(a) },
          { header: 'User', cell: (a) => a.user_name ?? '—', width: 150 },
          { header: 'Date and Time', cell: (a) => shortDateTime(a.created_at), width: 170 },
        ]}
      />
      <p className="ui-muted ak-hint">
        Logged since 2 Dec 2026: product edits, owners, asset types, partners, hardware and
        documents. Bundle rules, app features, licences and earlier changes are not in this log.
      </p>
    </section>
  );
}

// ------------------------------------------------------------------ Record Information

function RecordInfo({ node }: { node: NodesRow }) {
  return (
    <section className="ak-section">
      <h3 className="ak-sechead">Record Information</h3>
      <div className="ak-kv">
        <span className="ui-muted">Created</span>
        <span>{shortDateTime(node.created_at)}</span>
        <span className="ui-muted">Last Updated</span>
        <span>{shortDateTime(node.updated_at)}</span>
      </div>
    </section>
  );
}
