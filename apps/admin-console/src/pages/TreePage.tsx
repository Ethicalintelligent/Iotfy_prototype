// Product tree: groups are folders; only products are sold, priced and given features. Each
// product sits once; "includes" is a link, never a copy. Same UI as the approved prototype
// (IoTIFY — EIT IoT Platform, Product Tree): tree with Catalog | Package view on the left,
// one card per product (path, name, chips, Overview / Bundle Rules / App features / Hardware /
// Pricing) and "Where used" on the right. Fields are read-only until Edit (CLAUDE.md §4).
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  Button,
  Card,
  CheckboxField,
  Chip,
  EmptyState,
  Icon,
  Loading,
  Note,
  SearchInput,
  SelectField,
  StatusChip,
  Subhead,
  Table,
  Tabs,
  TextField,
  YesNo,
  useToast,
} from '@iotify/ui';
import {
  useDeleteRecord,
  useLookups,
  useNodes,
  usePricePlans,
  useProductAssetTypes,
  useProductDevices,
  useSaveBatch,
  useSaveRecord,
  useUpdateRecord,
  type NodesRow,
  type PricePlansRow,
} from '@iotify/data';
import {
  ChildGrid,
  FieldInputs,
  RecordCard,
  RecordFormModal,
  enumOptions,
  nextId,
  useCoreRules,
  useFleetModels,
  useRecordEdit,
  type ChildConfig,
  type FieldDef,
  type RecordConfig,
  type RecordEdit,
} from '@iotify/app-kit';

type R = NonNullable<ReturnType<typeof useCoreRules>['rules']>;
const productLabel = (r: Record<string, unknown>) => String(r.name ?? r.id);
const statusField: FieldDef<NodesRow> = {
  key: 'status',
  label: 'Status',
  type: 'select',
  options: enumOptions('nodes', 'status'),
  placeholder: null,
};

/** "▸ Tracking › Fleet & Transport" / "• Tracking › Fleet Management", as in the prototype. */
function parentField(rules: R | null, self: NodesRow | null): FieldDef<NodesRow> {
  const below = new Set(self ? (rules?.descendants(self.id) ?? []).map((n) => n.id) : []);
  return {
    key: 'parent_id',
    label: 'Parent ID',
    type: 'select',
    options: rules
      ? rules.data.nodes
          .filter((n) => n.id !== self?.id && !below.has(n.id))
          .map((n) => {
            const path = rules.groupPath(n.id);
            const text = n.type === 'Group' ? path : `${path ? path + ' › ' : ''}${n.name ?? n.id}`;
            return { value: n.id, label: `${n.type === 'Group' ? '▸' : '•'} ${text}` };
          })
      : { table: 'nodes', label: productLabel },
  };
}
const groupFields = (rules: R | null, n: NodesRow | null): FieldDef<NodesRow>[] => [
  { key: 'name', label: 'Name', required: true },
  parentField(rules, n),
  statusField,
  { key: 'sort', label: 'Sort', type: 'number' },
];
const productFields = (rules: R | null, n: NodesRow | null): FieldDef<NodesRow>[] => [
  { key: 'name', label: 'Name', required: true },
  { key: 'code', label: 'Code' },
  parentField(rules, n),
  { key: 'kind', label: 'Kind', type: 'select', options: { lookup: 'Product Kind' } },
  statusField,
  { key: 'sort', label: 'Sort', type: 'number' },
  {
    key: 'requires_certification',
    label: 'Requires Certification',
    type: 'select',
    options: { lookup: 'Certification' },
  },
];
const MARKETS: FieldDef<NodesRow>[] = [
  { key: 'markets', label: 'Markets (blank = everywhere)', placeholder: 'e.g. India' },
];
// A product's own rows go with it; anything else that uses it (sub-products, subscriptions,
// quotes, rules pointing at it) makes Neon refuse the delete.
const PRODUCT_OWN_ROWS: RecordConfig<'nodes'>['ownRows'] = [
  ['product_features', 'product_id'],
  ['bundle_rules', 'from_product'],
  ['product_asset_types', 'product_id'],
  ['product_devices', 'product_id'],
];

const BUNDLES: ChildConfig<'bundle_rules'> = {
  table: 'bundle_rules',
  title: 'Bundle rules',
  parentKey: 'from_product',
  idPrefix: 'BR',
  addLabel: 'Add rule',
  addBelow: true,
  fields: [
    {
      key: 'type',
      label: 'Type',
      type: 'select',
      options: enumOptions('bundle_rules', 'type'),
      required: true,
    },
    {
      key: 'to_product',
      label: 'To Product',
      type: 'select',
      options: { table: 'nodes', label: productLabel, filter: { type: 'Product' } },
      required: true,
    },
  ],
};
const FEATURES: ChildConfig<'product_features'> = {
  table: 'product_features',
  title: 'App features',
  parentKey: 'product_id',
  idPrefix: 'PF',
  addLabel: 'Add app feature',
  addBelow: true,
  fields: [
    {
      key: 'feature_id',
      label: 'App feature',
      type: 'select',
      options: { table: 'features', label: productLabel },
      required: true,
    },
    {
      key: 'availability',
      label: 'Availability',
      type: 'select',
      options: enumOptions('product_features', 'availability'),
      required: true,
    },
  ],
};
const PLAN_FIELDS: FieldDef<PricePlansRow>[] = [
  {
    key: 'sold_to',
    label: 'Sold To',
    type: 'select',
    options: enumOptions('price_plans', 'sold_to'),
    placeholder: null,
  },
  { key: 'base_price', label: 'Base Price', type: 'number' },
  {
    key: 'period',
    label: 'Period',
    type: 'select',
    options: enumOptions('price_plans', 'period'),
  },
  { key: 'currency', label: 'Currency' },
];
const RULES: ChildConfig<'price_rules'> = {
  table: 'price_rules',
  title: 'Price Rules',
  parentKey: 'plan_id',
  idPrefix: 'PR',
  addLabel: 'Add rule',
  addBelow: true,
  fields: [
    {
      key: 'rule_type',
      label: 'Rule Type',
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
};

// ------------------------------------------------------------------ tree (left)

const OPEN_KEY = 'iotify.tree.open';
function loadOpen(): Set<string> | null {
  try {
    const v = localStorage.getItem(OPEN_KEY);
    return v ? new Set(JSON.parse(v) as string[]) : null;
  } catch {
    return null;
  }
}

/** Edition name with its markets, unless the name already says them. */
function edName(rules: R, e: NodesRow) {
  const m = rules.marketsOf(e.id);
  return (
    (e.name ?? e.id) +
    (m.length && !m.every((x) => (e.name ?? '').includes(x)) ? ` (${m.join(', ')})` : '')
  );
}

export function TreePage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const nodes = useNodes();
  const { rules } = useCoreRules();
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('');
  const [view, setView] = useState<'catalog' | 'package'>('catalog');
  const [open, setOpenState] = useState<Set<string> | null>(loadOpen);
  const [adding, setAdding] = useState<'Group' | 'Product' | null>(null);
  const all = useMemo(() => nodes.data ?? [], [nodes.data]);
  const sel = all.find((n) => n.id === id) ?? all.find((n) => n.type === 'Product');
  const setOpen = useCallback((next: Set<string>) => {
    setOpenState(next);
    try {
      localStorage.setItem(OPEN_KEY, JSON.stringify([...next]));
    } catch {
      /* private mode: open state is not kept */
    }
  }, []);
  const kids = (pid: string) =>
    all
      .filter((n) => (n.parent_id || '') === pid)
      .sort(
        (a, b) => (a.sort ?? 0) - (b.sort ?? 0) || String(a.name).localeCompare(String(b.name)),
      );
  const desc = (pid: string): NodesRow[] => kids(pid).flatMap((k) => [k, ...desc(k.id)]);
  // First visit: top-level groups open, plus the first product's path (as in the prototype).
  const opened = useMemo(() => {
    if (open) return open;
    const s = new Set(all.filter((n) => n.type === 'Group' && !n.parent_id).map((n) => n.id));
    ['N001', 'N002', 'N004'].forEach((x) => s.add(x));
    return s;
  }, [open, all]);
  // The selected item's path stays open.
  const path = useMemo(() => {
    const out = new Set<string>();
    let p = sel?.parent_id;
    while (p) {
      out.add(p);
      p = all.find((n) => n.id === p)?.parent_id;
    }
    return out;
  }, [sel, all]);
  const matches = (n: NodesRow) =>
    (!q || String(n.name).toLowerCase().includes(q.toLowerCase())) &&
    (!status || n.status === status);
  const visible = (n: NodesRow) => matches(n) || desc(n.id).some(matches);
  const toggle = (nid: string) => {
    const x = new Set(opened);
    if (x.has(nid)) x.delete(nid);
    else x.add(nid);
    setOpen(x);
  };

  /** Package view: "includes X" (or its editions) and "optional: Y" lines under a product. */
  const packageLines = (n: NodesRow, depth: number): ReactNode[] => {
    if (view !== 'package' || !rules) return [];
    const pad = 8 + (depth + 1) * 18 + 20;
    const direct = new Set(
      rules.data.bundle_rules
        .filter((r) => r.from_product === n.id && r.type === 'Includes')
        .map((r) => r.to_product),
    );
    return [
      ...[...rules.includesOf(n.id)].map((x) => {
        const eds = direct.has(x) ? rules.editionsOf(x) : [];
        return (
          <div key={`${n.id}-inc-${x}`} className="ak-tr ak-tr--line" style={{ paddingLeft: pad }}>
            <Icon name="link" size={14} />
            <span className="ak-tr__inc">
              includes {rules.node(x)?.name ?? x}
              {eds.length > 0 && (
                <span className="ui-muted"> or {eds.map((e) => edName(rules, e)).join(', ')}</span>
              )}
            </span>
          </div>
        );
      }),
      ...rules.optionalOf(n.id).map((x) => (
        <div key={`${n.id}-opt-${x}`} className="ak-tr ak-tr--line" style={{ paddingLeft: pad }}>
          <span className="ak-sq ak-sq--opt" />
          <span className="ak-tr__opt">optional: {rules.node(x)?.name ?? x}</span>
        </div>
      )),
    ];
  };

  const rows = (pid: string, depth: number): ReactNode[] =>
    kids(pid)
      .filter(visible)
      .flatMap((n) => {
        const children = kids(n.id);
        const isOpen = !!q || opened.has(n.id) || path.has(n.id);
        const active = n.status === 'Active';
        return [
          <div
            key={n.id}
            role="treeitem"
            tabIndex={0}
            aria-selected={sel?.id === n.id}
            aria-expanded={children.length ? isOpen : undefined}
            className={`ak-tr ${sel?.id === n.id ? 'ak-tr--on' : ''} ${active ? '' : 'ak-tr--off'}`}
            style={{ paddingLeft: 8 + depth * 18 }}
            onClick={() => navigate('/tree/' + n.id)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                navigate('/tree/' + n.id);
              }
            }}
          >
            {children.length ? (
              <button
                type="button"
                className={`ak-tr__tg ${isOpen ? 'ak-tr__tg--open' : ''}`}
                aria-label={isOpen ? 'Collapse' : 'Expand'}
                style={{ border: 0, background: 'none', padding: 0, cursor: 'pointer' }}
                onClick={(e) => {
                  e.stopPropagation();
                  toggle(n.id);
                }}
              >
                <Icon name="chev" size={14} />
              </button>
            ) : (
              <span style={{ width: 20, flex: 'none' }} />
            )}
            {n.type === 'Group' ? (
              <>
                <Icon name="folder" size={16} />
                <span className="ak-tr__group">{n.name}</span>
                <span className="ak-tr__meta ui-muted">
                  {desc(n.id).filter((d) => d.type === 'Product').length}
                </span>
              </>
            ) : (
              <>
                <span className={`ak-sq ${active ? '' : 'ak-sq--off'}`} />
                <span>{n.name}</span>
                {n.kind && (
                  <span className="ak-tr__meta">
                    <Chip>{n.kind}</Chip>
                  </span>
                )}
              </>
            )}
          </div>,
          ...(n.type === 'Product' ? packageLines(n, depth) : []),
          ...(isOpen ? rows(n.id, depth + 1) : []),
        ];
      });

  if (nodes.isLoading) return <Loading>Loading the product tree…</Loading>;
  const newFields = (type: 'Group' | 'Product') =>
    type === 'Group'
      ? groupFields(rules, null).slice(0, 2)
      : (() => {
          const f = productFields(rules, null);
          return [f[0]!, f[2]!, f[3]!];
        })();
  return (
    <div className="ak-treewrap">
      <Card aria-label="Product tree" className="ak-treepanel">
        <div className="ak-treebar">
          <div style={{ flex: 1, minWidth: 0 }}>
            <SearchInput value={q} onChange={setQ} placeholder="Search groups and products" />
          </div>
          <Button
            size="sm"
            onClick={() => setAdding('Group')}
            title="New group under the selected group"
          >
            + Group
          </Button>
          <Button
            size="sm"
            variant="primary"
            onClick={() => setAdding('Product')}
            title="New product under the selected item"
          >
            + Product
          </Button>
        </div>
        <div className="ak-treebar">
          <SelectField
            label="Status"
            value={status}
            onChange={setStatus}
            options={[{ value: '', label: 'Status: all' }, ...enumOptions('nodes', 'status')]}
          />
          <div className="ak-treeview">
            <Tabs
              label="View"
              value={view}
              onChange={setView}
              tabs={[
                { key: 'catalog', label: 'Catalog' },
                { key: 'package', label: 'Package' },
              ]}
            />
          </div>
        </div>
        <div className="ak-treelegend">
          <span>
            <Icon name="folder" size={16} /> Group
          </span>
          <span>
            <span className="ak-sq" /> Product
          </span>
          <Button size="sm" variant="ghost" onClick={() => setOpen(new Set(all.map((n) => n.id)))}>
            Expand all
          </Button>
        </div>
        <div role="tree" aria-label="Products" className="ak-tree">
          {rows('', 0)}
        </div>
      </Card>
      <div>
        {sel ? (
          sel.type === 'Group' ? (
            <GroupDetail key={sel.id} node={sel} kids={kids(sel.id)} rules={rules} />
          ) : (
            <ProductDetail key={sel.id} node={sel} rules={rules} />
          )
        ) : (
          <Card>
            <EmptyState>Add a group to start.</EmptyState>
          </Card>
        )}
      </div>
      {adding && (
        <RecordFormModal
          title={`New · ${adding}`}
          config={{ table: 'nodes', idPrefix: 'N', fields: newFields(adding) }}
          initial={{
            type: adding,
            status: 'Active',
            parent_id:
              adding === 'Group'
                ? sel?.type === 'Group'
                  ? sel.id
                  : (sel?.parent_id ?? null)
                : (sel?.id ?? null),
            ...(adding === 'Product' ? { kind: sel?.type === 'Product' ? 'Add-on' : 'Base' } : {}),
          }}
          isNew
          onClose={() => setAdding(null)}
          onSaved={(newId) => navigate('/tree/' + newId)}
        />
      )}
    </div>
  );
}

// ------------------------------------------------------------------ detail (right)

/** Path, big name and chips at the top of the card. */
function NodeHead({ node, rules }: { node: NodesRow; rules: R | null }) {
  const parent = rules?.node(node.parent_id);
  const where = node.parent_id ? rules?.groupPath(node.id) || 'Top level' : 'Top level';
  return (
    <span className="ak-nodehead">
      <span className="ak-nodehead__path">
        {where}
        {parent?.type === 'Product' ? ` › ${parent.name}` : ''}
      </span>
      <span className="ak-nodehead__name">{node.name}</span>
      <span className="ak-nodehead__chips">
        <Chip tone="blue">{node.type}</Chip>
        {node.kind && <Chip>Kind: {node.kind}</Chip>}
        <StatusChip status={node.status} />
        {node.code && <Chip>Code: {node.code}</Chip>}
      </span>
    </span>
  );
}

function useNodeEdit(node: NodesRow, noun: string) {
  const update = useUpdateRecord();
  return useRecordEdit<NodesRow>(node, {
    label: `${noun} ${node.name ?? node.id}`,
    onSave: (changes) => update.mutateAsync('nodes', changes),
  });
}
function useNodeDelete(node: NodesRow, own: RecordConfig<'nodes'>['ownRows'], onDone: () => void) {
  const del = useDeleteRecord();
  const batch = useSaveBatch();
  return async () => {
    if (own?.length) {
      await batch.mutateAsync({
        deleteWhere: own.map(([table, key]) => ({ table, filter: { [key]: node.id } })),
        deletes: [{ table: 'nodes', keys: [{ id: node.id }] }],
      });
    } else await del.mutateAsync('nodes', { id: node.id });
    onDone();
  };
}

function GroupDetail({ node, kids, rules }: { node: NodesRow; kids: NodesRow[]; rules: R | null }) {
  const navigate = useNavigate();
  const e = useNodeEdit(node, 'Group');
  const onDelete = useNodeDelete(node, [], () => navigate('/tree'));
  return (
    <>
      <RecordCard
        title={<NodeHead node={node} rules={rules} />}
        edit={e}
        deleteLabel={`Delete ${node.name}`}
        onDelete={onDelete}
      >
        <div className="ak-grid3">
          <FieldInputs
            fields={groupFields(rules, node)}
            get={(k) => e.value(k as keyof NodesRow)}
            set={(k, v) => e.set(k as keyof NodesRow, v as never)}
            readOnly={e.readOnly}
          />
        </div>
      </RecordCard>
      <Card title={`Inside this group (${kids.length})`}>
        <Table<NodesRow>
          bare
          label="Inside this group"
          rows={kids}
          onRowClick={(c) => navigate('/tree/' + c.id)}
          empty="Empty group. Use + Group or + Product above."
          columns={[
            { header: 'Name', cell: 'name' },
            { header: 'Type', cell: 'type' },
            { header: 'Kind', cell: 'kind' },
            { header: 'Status', cell: (c) => <StatusChip status={c.status} /> },
          ]}
        />
        <Note tone="grey">
          Groups are only folders: they have no price and no features. A group can hold groups and
          products, at any depth.
        </Note>
      </Card>
    </>
  );
}

type Tab = 'overview' | 'bundles' | 'features' | 'hardware' | 'pricing';

function ProductDetail({ node, rules }: { node: NodesRow; rules: R | null }) {
  const navigate = useNavigate();
  const [tab, setTab] = useState<Tab>('overview');
  const nodeEdit = useNodeEdit(node, 'Product');
  const onDelete = useNodeDelete(node, PRODUCT_OWN_ROWS, () => navigate('/tree'));
  const plans = usePricePlans({ product_id: node.id });
  const lookups = useLookups();
  // Price plan fields edit with the product (one Edit, one Save), as in the prototype.
  const planEdits = useRef(new Map<string, RecordEdit<PricePlansRow>>());
  const [planDirty, setPlanDirty] = useState<Record<string, boolean>>({});
  // The plan's edit object lives in a ref (no re-render); only "has changes" updates the page.
  const register = useCallback((pid: string, pe: RecordEdit<PricePlansRow> | null) => {
    if (pe) planEdits.current.set(pid, pe);
    else planEdits.current.delete(pid);
  }, []);
  const markDirty = useCallback((pid: string, dirty: boolean) => {
    setPlanDirty((d) => (!!d[pid] === dirty ? d : { ...d, [pid]: dirty }));
  }, []);
  const anyPlanDirty = Object.values(planDirty).some(Boolean);
  const edit: RecordEdit<NodesRow> = {
    ...nodeEdit,
    dirty: nodeEdit.dirty || anyPlanDirty,
    error: nodeEdit.error ?? [...planEdits.current.values()].find((p) => p.error)?.error ?? null,
    save: async () => {
      for (const p of planEdits.current.values()) if (p.dirty && !(await p.save())) return false;
      return nodeEdit.save();
    },
  };
  const isEdition = rules?.isEdition(node.id) ?? false;
  const markets = (lookups.data ?? [])
    .filter((r) => r.list === 'Market' && r.active !== false)
    .map((r) => r.value);
  const fields = productFields(rules, node);
  const get = (k: string) => edit.value(k as keyof NodesRow);
  const set = (k: string, v: unknown) => edit.set(k as keyof NodesRow, v as never);
  return (
    <>
      <RecordCard
        title={<NodeHead node={node} rules={rules} />}
        edit={edit}
        deleteLabel={`Delete ${node.name}`}
        onDelete={onDelete}
      >
        <Tabs<Tab>
          label="Product details"
          value={tab}
          onChange={setTab}
          tabs={[
            { key: 'overview', label: 'Overview' },
            { key: 'bundles', label: 'Bundle Rules' },
            {
              key: 'features',
              label: `App features (${rules?.featuresOf(node.id).length ?? '…'})`,
            },
            { key: 'hardware', label: 'Hardware' },
            { key: 'pricing', label: 'Pricing' },
          ]}
        />
        {tab === 'overview' && (
          <>
            {isEdition && (
              <Note tone="grey">
                Edition of <b>{rules?.node(rules.baseOf(node.id))?.name}</b>: it behaves as that
                product — same included products, same app features, same add-ons — plus its own app
                features, price and certification. One vehicle has either the base product or one of
                its editions, never both.
              </Note>
            )}
            <div className="ak-grid3">
              <FieldInputs fields={fields} get={get} set={set} readOnly={edit.readOnly} />
              <DefaultDevice product={node.id} readOnly={edit.readOnly} />
              <FieldInputs fields={MARKETS} get={get} set={set} readOnly={edit.readOnly} />
            </div>
            <p className="ui-muted" style={{ margin: 0, fontSize: 'var(--text-md)' }}>
              Markets: comma-separated values from the Market lookup
              {markets.length ? ` (${markets.join(', ')})` : ''}. Customers outside these markets
              don't see the product.
            </p>
            <AssetTypes product={node.id} readOnly={edit.readOnly} />
          </>
        )}
        {tab === 'bundles' && (
          <>
            <div className="ak-grid3 ak-grid3--notes">
              <Note tone="grey">
                <b>Includes</b> — always comes with it, no charge, no choice.
              </Note>
              <Note tone="grey">
                <b>Needs</b> — can only be sold together with the other product.
              </Note>
              <Note tone="grey">
                <b>Optional</b> — the customer may add it; it is its own priced line with its own
                hardware.
              </Note>
            </div>
            <ChildGrid config={BUNDLES} parentId={node.id} />
            {rules && <BundleNotes rules={rules} node={node} />}
          </>
        )}
        {tab === 'features' && (
          <>
            <p className="ui-muted" style={{ margin: 0 }}>
              App features this product switches on for the customer. Roles then decide who sees
              each one.
            </p>
            {isEdition && (
              <Note tone="grey">
                Also has every app feature of {rules?.node(rules.baseOf(node.id))?.name} (listed
                below as inherited). Add here only what this edition adds.
              </Note>
            )}
            <ChildGrid config={FEATURES} parentId={node.id} />
            {rules && <Inherited rules={rules} product={node.id} />}
          </>
        )}
        {tab === 'hardware' &&
          (rules ? <HardwareFit rules={rules} product={node.id} /> : <Loading />)}
        <div style={{ display: tab === 'pricing' ? 'contents' : 'none' }}>
          <p className="ui-muted" style={{ margin: 0 }}>
            Price = base price, then every matching rule adjusts it. Dealer plan = wholesale
            (Platform → Dealer); Company plan = retail (Dealer → Company).
          </p>
          {(plans.data ?? []).map((p) => (
            <PlanCard
              key={p.id}
              plan={p}
              product={node.id}
              rules={rules}
              editing={edit.editing}
              register={register}
              markDirty={markDirty}
            />
          ))}
          <AddPlans product={node.id} have={(plans.data ?? []).map((p) => p.sold_to ?? '')} />
        </div>
      </RecordCard>
      {rules && <WhereUsed rules={rules} product={node.id} />}
    </>
  );
}

function BundleNotes({ rules, node }: { rules: R; node: NodesRow }) {
  const into = rules.data.bundle_rules.filter((r) => r.to_product === node.id);
  const subs = rules.children(node.id).filter((n) => n.type === 'Product');
  const withEditions = rules.data.bundle_rules.filter(
    (r) =>
      r.from_product === node.id &&
      r.type === 'Includes' &&
      rules.editionsOf(r.to_product ?? '').length,
  );
  return (
    <>
      {into.length > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-2)' }}>
          <Subhead>Rules pointing at this product</Subhead>
          {into.map((r) => (
            <Note key={r.id} tone="grey">
              <b>{rules.node(r.from_product)?.name}</b> {String(r.type).toLowerCase()} {node.name}
            </Note>
          ))}
        </div>
      )}
      {subs.length > 0 && (
        <Note>Sub-products under it (always need it): {subs.map((s) => s.name).join(', ')}</Note>
      )}
      {withEditions.map((r) => (
        <Note key={r.id} tone="grey">
          Includes <b>{rules.node(r.to_product)?.name}</b> — or one of its editions where the
          customer's market allows:{' '}
          {rules
            .editionsOf(r.to_product ?? '')
            .map((e) => edName(rules, e))
            .join(', ')}
          . The choice is made per quote line and per vehicle.
        </Note>
      ))}
    </>
  );
}

function Inherited({ rules, product }: { rules: R; product: string }) {
  const inh = rules.featuresOf(product).filter((f) => f.source !== product);
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-2)' }}>
      <Subhead>Inherited from base or "includes" ({inh.length})</Subhead>
      {inh.length ? (
        <Table
          bare
          label="Inherited app features"
          rows={inh.map((f) => ({ id: f.featureId + f.source, ...f }))}
          columns={[
            {
              header: 'Feature',
              cell: (f) =>
                rules.data.features.find((x) => x.id === f.featureId)?.name ?? f.featureId,
            },
            { header: 'From', cell: (f) => <Chip tone="blue">{rules.node(f.source)?.name}</Chip> },
            { header: 'Availability', cell: (f) => f.availability ?? '' },
          ]}
        />
      ) : (
        <p className="ui-muted" style={{ margin: 0 }}>
          None.
        </p>
      )}
    </div>
  );
}

/** Which device models fit, worked out from the features (never typed in). */
function HardwareFit({ rules, product }: { rules: R; product: string }) {
  if (rules.isPackage(product))
    return (
      <Note tone="grey">
        A package has no hardware of its own. Each chosen component brings its own hardware; the
        package's tailored app features work when the chosen components supply their data points.
      </Note>
    );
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
  const dmName = (id: string) => {
    const m = rules.data.device_models.find((x) => x.id === id);
    return `${m?.maker ?? ''} ${m?.model ?? ''}`.trim();
  };
  return (
    <>
      <p className="ui-muted" style={{ margin: 0 }}>
        Worked out from the features — never typed in.{' '}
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
      <Table
        bare
        label="Device models"
        rows={rules.data.device_models.map((d) => {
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
        ]}
      />
    </>
  );
}

/** One price plan: its fields (edited with the product), its rules and a price preview. */
function PlanCard({
  plan,
  product,
  rules,
  editing,
  register,
  markDirty,
}: {
  plan: PricePlansRow;
  product: string;
  rules: R | null;
  editing: boolean;
  register: (id: string, e: RecordEdit<PricePlansRow> | null) => void;
  markDirty: (id: string, dirty: boolean) => void;
}) {
  const update = useUpdateRecord();
  const del = useDeleteRecord();
  const toast = useToast();
  const e = useRecordEdit<PricePlansRow>(plan, {
    label: `${plan.sold_to} plan`,
    onSave: (changes) => update.mutateAsync('price_plans', changes),
  });
  const { editing: planEditing, start, discard } = e;
  useEffect(() => {
    if (editing && !planEditing) start();
    if (!editing && planEditing) discard();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editing]);
  register(plan.id, e);
  useEffect(() => markDirty(plan.id, e.dirty), [plan.id, e.dirty, markDirty]);
  useEffect(
    () => () => {
      register(plan.id, null);
      markDirty(plan.id, false);
    },
    [plan.id, register, markDirty],
  );
  return (
    <Card className="ak-plancard">
      <div className="ak-treebar" style={{ justifyContent: 'space-between' }}>
        <Subhead>{plan.sold_to} plan</Subhead>
        <Button
          size="sm"
          variant="danger"
          disabled={del.isPending}
          onClick={() =>
            del.mutate(
              'price_plans',
              { id: plan.id },
              {
                onError: (err) => toast({ type: 'error', title: 'Not deleted', desc: err.message }),
              },
            )
          }
        >
          Delete plan
        </Button>
      </div>
      <div className="ak-grid3">
        <FieldInputs
          fields={PLAN_FIELDS}
          get={(k) => e.value(k as keyof PricePlansRow)}
          set={(k, v) => e.set(k as keyof PricePlansRow, v as never)}
          readOnly={e.readOnly}
        />
      </div>
      <Subhead>Price Rules</Subhead>
      <ChildGrid config={RULES} parentId={plan.id} />
      {rules && plan.sold_to && (
        <PricePreview rules={rules} product={product} plan={plan} soldTo={plan.sold_to} />
      )}
    </Card>
  );
}

/** "+ Dealer plan" / "+ Company plan" for the buyers that have no plan yet. Saves at once. */
function AddPlans({ product, have }: { product: string; have: string[] }) {
  const all = usePricePlans();
  const save = useSaveRecord();
  const toast = useToast();
  const missing = (['Dealer', 'Company'] as const).filter((t) => !have.includes(t));
  if (!missing.length) return null;
  return (
    <div className="ak-nodehead__chips">
      {missing.map((t) => (
        <Button
          key={t}
          onClick={() =>
            save.mutate(
              'price_plans',
              {
                id: nextId('PP', all.data ?? []),
                product_id: product,
                sold_to: t,
                period: 'Month',
                currency: 'SAR',
              },
              {
                onError: (err) => toast({ type: 'error', title: 'Not saved', desc: err.message }),
              },
            )
          }
        >
          + {t} plan
        </Button>
      ))}
    </div>
  );
}

function PricePreview({
  rules,
  product,
  plan,
  soldTo,
}: {
  rules: R;
  product: string;
  plan: PricePlansRow;
  soldTo: 'Dealer' | 'Company';
}) {
  const lookups = useLookups();
  const [tier, setTier] = useState('');
  const [qty, setQty] = useState('1');
  const [items, setItems] = useState('');
  const [assetType, setAssetType] = useState('');
  const hasBand = rules.data.price_rules.some(
    (x) => x.plan_id === plan.id && x.rule_type === 'Item count band',
  );
  const r = rules.priceLine(product, soldTo, {
    tier,
    qty: Number(qty) || 1,
    assetType,
    items: Number(items) || 0,
  });
  const money = `${r.currency} ${(Math.round(r.unit * 100) / 100).toLocaleString('en-US')}`;
  const tiers = (lookups.data ?? [])
    .filter((x) => x.list === 'Tier' && x.active !== false)
    .map((x) => ({ value: x.value ?? '', label: x.value ?? '' }));
  return (
    <div className="ak-preview">
      <SelectField
        label="Preview tier"
        value={tier}
        placeholder="—"
        options={tiers}
        onChange={setTier}
      />
      <TextField label="Qty" type="number" value={qty} onChange={setQty} />
      {hasBand && <TextField label="Items" type="number" value={items} onChange={setItems} />}
      <SelectField
        label="Asset type"
        value={assetType}
        placeholder="—"
        options={rules.data.asset_types.map((a) => ({ value: a.id, label: a.name ?? a.id }))}
        onChange={setAssetType}
      />
      <div className="ak-preview__price" data-testid={`price-${soldTo}`}>
        <div>
          <span className="ak-preview__amount">{money}</span>{' '}
          <span className="ui-muted" style={{ fontSize: 'var(--text-md)' }}>
            / asset / {String(plan.period || 'month').toLowerCase()}
          </span>
        </div>
        <div className="ui-muted" style={{ fontSize: 'var(--text-md)' }}>
          {r.applied.join(' → ')}
        </div>
      </div>
    </div>
  );
}

/** Default device model (product_devices, priority 1). Changeable in Edit; saves at once. */
function DefaultDevice({ product, readOnly }: { product: string; readOnly: boolean }) {
  const models = useFleetModels();
  const all = useProductDevices();
  const save = useSaveRecord();
  const update = useUpdateRecord();
  const del = useDeleteRecord();
  const toast = useToast();
  const row = all.data?.find((p) => p.product_id === product && p.priority === 1);
  const onError = (e: Error) => toast({ type: 'error', title: 'Not saved', desc: e.message });
  return (
    <SelectField
      label="Default Device Model"
      readOnly={readOnly}
      value={row?.device_model_id == null ? '' : String(row.device_model_id)}
      placeholder="—"
      options={(models.data ?? []).map((m) => ({
        value: m.id,
        label: `${m.maker ?? ''} ${m.model ?? ''}`.trim(),
      }))}
      onChange={(v) => {
        if (!v && row) del.mutate('product_devices', { id: row.id }, { onError });
        else if (v && row)
          update.mutate('product_devices', { id: row.id, device_model_id: Number(v) }, { onError });
        else if (v)
          save.mutate(
            'product_devices',
            {
              id: nextId('PD', all.data ?? []),
              product_id: product,
              device_model_id: Number(v),
              priority: 1,
            },
            { onError },
          );
      }}
    />
  );
}

/** Asset types the product applies to. Tickable in Edit; each tick saves at once. */
function AssetTypes({ product, readOnly }: { product: string; readOnly: boolean }) {
  const { rules } = useCoreRules();
  const links = useProductAssetTypes();
  const save = useSaveRecord();
  const del = useDeleteRecord();
  const toast = useToast();
  const onError = (e: Error) => toast({ type: 'error', title: 'Not saved', desc: e.message });
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-2)' }}>
      <span style={{ fontSize: 'var(--text-md)', fontWeight: 'var(--weight-medium)' }}>
        Asset types this product applies to
      </span>
      <div className="ak-checkrow">
        {(rules?.data.asset_types ?? []).map((a) => {
          const link = links.data?.find(
            (l) => l.product_id === product && l.asset_type_id === a.id,
          );
          return (
            <CheckboxField
              key={a.id}
              label={a.name ?? a.id}
              checked={!!link}
              disabled={readOnly}
              onChange={(on) =>
                on
                  ? save.mutate(
                      'product_asset_types',
                      {
                        id: nextId('PA', links.data ?? []),
                        product_id: product,
                        asset_type_id: a.id,
                      },
                      { onError },
                    )
                  : link && del.mutate('product_asset_types', { id: link.id }, { onError })
              }
            />
          );
        })}
      </div>
    </div>
  );
}

function WhereUsed({ rules, product }: { rules: R; product: string }) {
  const d = rules.data;
  const used: [string, number][] = [
    [
      'Bundle rules',
      d.bundle_rules.filter((r) => r.from_product === product || r.to_product === product).length,
    ],
    ['Price plans', d.price_plans.filter((r) => r.product_id === product).length],
    ['Asset types', d.product_asset_types.filter((r) => r.product_id === product).length],
    ['Subscriptions', d.subscriptions.filter((r) => r.product_id === product).length],
    ['Quote lines', d.quote_lines.filter((r) => r.item_id === product).length],
  ];
  return (
    <Card>
      <div className="ak-whereused">
        <Subhead>Where used</Subhead>
        {used.map(([l, n]) => (
          <span key={l} className="ui-muted">
            {l}: <b style={{ color: 'var(--ink)' }}>{n}</b>
          </span>
        ))}
      </div>
    </Card>
  );
}
