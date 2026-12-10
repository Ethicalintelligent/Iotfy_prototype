// Product tree / Product Portfolio: groups are folders; only products are sold and given
// features. Each product sits once; "includes" is a link, never a copy. Left: the tree (Catalog |
// Package view, search, status filter, expand/collapse). Right: one card per product: path, large
// name, kind and status chips, Edit, and the tabs Overview / Product Structure / App Features /
// Hardware / Partners / Licenses / Documents / Usage & Analytics (product-tree/*Tab.tsx).
// Fields are read-only until Edit (CLAUDE.md §4); list actions (assign, link, upload) save at once.
// Pricing is out of scope in this phase (developer, 2 Dec 2026): its tab is hidden, the code kept.
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  Button,
  Card,
  Chip,
  KindTag,
  ProductIcon,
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
  useToast,
} from '@iotify/ui';
import {
  useDeleteRecord,
  useDocuments,
  useLookups,
  useProductDevices,
  useProductLicenses,
  useProductContacts,
  useNodes,
  usePricePlans,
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
  useRecordEdit,
  type ChildConfig,
  type FieldDef,
  type RecordConfig,
  type RecordEdit,
} from '@iotify/app-kit';
import { groupFields, newProductFields } from './product-tree/fields';
import { OverviewTab, overviewProblems } from './product-tree/OverviewTab';
import { StructureTab, edName } from './product-tree/StructureTab';
import { FeaturesTab } from './product-tree/FeaturesTab';
import { HardwareTab } from './product-tree/HardwareTab';
import { PartnersTab } from './product-tree/PartnersTab';
import { LicensesTab } from './product-tree/LicensesTab';
import { DocumentsTab } from './product-tree/DocumentsTab';
import { UsageTab } from './product-tree/UsageTab';
import { nodeChanges, useActivity } from './product-tree/activity';
import { shortDateTime } from './product-tree/stats';

type R = NonNullable<ReturnType<typeof useCoreRules>['rules']>;

// A product's own rows go with it (plus its documents); anything else that uses it
// (sub-products, partner or company subscriptions, quotes, rules pointing at it) makes Neon
// refuse the delete.
const PRODUCT_OWN_ROWS: RecordConfig<'nodes'>['ownRows'] = [
  ['product_features', 'product_id'],
  ['bundle_rules', 'from_product'],
  ['product_asset_types', 'product_id'],
  ['product_devices', 'product_id'],
  ['product_sensors', 'product_id'],
  ['product_licenses', 'product_id'],
  ['product_asset_subtypes', 'product_id'],
];

// Pricing (hidden in this phase; kept for the pricing phase).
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
  const activity = useActivity();
  const logCreated = useSaveRecord();
  // The open tab stays the same when another product is picked in the tree.
  const [tab, setTab] = useState<Tab>('overview');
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
  // Expand all ↔ Collapse all: collapsed again once every group with children is open.
  const parentIds = new Set(all.map((n) => n.parent_id).filter(Boolean) as string[]);
  const allOpen = [...parentIds].every((pid) => opened.has(pid));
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
          <ProductIcon tone="optional" size={14} />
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
                <ProductIcon tone={active ? 'brand' : 'off'} />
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
    type === 'Group' ? groupFields(rules, null).slice(0, 2) : newProductFields(rules);
  return (
    <div className="ak-treewrap">
      <Card aria-label="Product tree" className="ak-treepanel">
        <div className="ak-treebar">
          <div style={{ flex: 1, minWidth: 0 }}>
            <SearchInput value={q} onChange={setQ} placeholder="Search groups and products" />
          </div>
          <Button
            size="sm"
            icon="folder"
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
            <ProductIcon tone="onfill" size={14} />+ Product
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
            <ProductIcon /> Product
          </span>
          <Button
            size="sm"
            icon={allOpen ? 'up' : 'down'}
            className="ak-treelegend__toggle"
            onClick={() => setOpen(allOpen ? new Set() : new Set(parentIds))}
          >
            {allOpen ? 'Collapse all' : 'Expand all'}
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
            <ProductDetail key={sel.id} node={sel} rules={rules} tab={tab} setTab={setTab} />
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
          onSaved={(newId) => {
            logCreated.mutate(
              'product_activity',
              activity(newId, [{ action: `${adding} created` }])[0]!,
            );
            navigate('/tree/' + newId);
          }}
        />
      )}
    </div>
  );
}

// ------------------------------------------------------------------ detail (right)

/** Path, big name and the meta row (kind tag, code, updated) at the top of the card. The status sits under Edit (RecordCard aside). */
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
        {node.type === 'Group' ? (
          <KindTag kind="Group" />
        ) : (
          node.kind && <KindTag kind={node.kind} />
        )}
        {node.code && <span className="ak-nodehead__code ui-muted">Code {node.code}</span>}
        {node.updated_at && (
          <span
            className="ak-nodehead__code ui-muted"
            title={`Created ${shortDateTime(node.created_at)}`}
          >
            · Updated {shortDateTime(node.updated_at)}
          </span>
        )}
      </span>
    </span>
  );
}

/** Edit → Save of a group or product; the changed fields go to the activity log in the same save. */
function useNodeEdit(node: NodesRow, noun: string) {
  const batch = useSaveBatch();
  const activity = useActivity();
  const nodes = useNodes();
  const contacts = useProductContacts();
  const show = (k: keyof NodesRow, v: unknown) => {
    const owner = String(k).endsWith('_owner_id');
    if (v == null || v === '') return owner ? 'Unassigned' : '—';
    if (owner) return contacts.data?.find((c) => c.id === v)?.name ?? String(v);
    if (k === 'parent_id') return nodes.data?.find((n) => n.id === v)?.name ?? String(v);
    return String(v);
  };
  return useRecordEdit<NodesRow>(node, {
    label: `${noun} ${node.name ?? node.id}`,
    onSave: (changes) =>
      batch.mutateAsync({
        updates: [{ table: 'nodes', rows: [changes] }],
        upserts: [
          { table: 'product_activity', rows: activity(node.id, nodeChanges(node, changes, show)) },
        ],
      }),
  });
}
function useNodeDelete(node: NodesRow, own: RecordConfig<'nodes'>['ownRows'], onDone: () => void) {
  const del = useDeleteRecord();
  const batch = useSaveBatch();
  return async () => {
    if (own?.length) {
      await batch.mutateAsync({
        deleteWhere: [
          ...own.map(([table, key]) => ({ table, filter: { [key]: node.id } })),
          ...(node.type === 'Product'
            ? [{ table: 'documents' as const, filter: { owner_table: 'nodes', owner_id: node.id } }]
            : []),
        ],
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
        aside={<StatusChip status={node.status} icon />}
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

export type Tab =
  | 'overview'
  | 'structure'
  | 'features'
  | 'hardware'
  | 'partners'
  | 'licenses'
  | 'documents'
  | 'usage'
  | 'pricing';

/** Pricing is hidden in this phase (developer, 2 Dec 2026): set to true in the pricing phase. */
const SHOW_PRICING = false;

function ProductDetail({
  node,
  rules,
  tab,
  setTab,
}: {
  node: NodesRow;
  rules: R | null;
  tab: Tab;
  setTab: (t: Tab) => void;
}) {
  const navigate = useNavigate();
  const nodeEdit = useNodeEdit(node, 'Product');
  const onDelete = useNodeDelete(node, PRODUCT_OWN_ROWS, () => navigate('/tree'));
  const plans = usePricePlans({ product_id: node.id }, { enabled: SHOW_PRICING });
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
  // Save is refused while the name is empty or the code is already used (shown on the fields).
  const problems = overviewProblems(rules, node, (k) => nodeEdit.value(k));
  const invalid = nodeEdit.editing ? (problems.name ?? problems.code) : null;
  const [tried, setTried] = useState(false);
  const edit: RecordEdit<NodesRow> = {
    ...nodeEdit,
    dirty: nodeEdit.dirty || anyPlanDirty,
    error:
      (tried && invalid) ||
      (nodeEdit.error ?? [...planEdits.current.values()].find((p) => p.error)?.error ?? null),
    save: async () => {
      if (invalid) {
        setTried(true);
        if (tab !== 'overview') setTab('overview');
        return false;
      }
      setTried(false);
      for (const p of planEdits.current.values()) if (p.dirty && !(await p.save())) return false;
      return nodeEdit.save();
    },
  };
  const shown: Tab = tab === 'pricing' && !SHOW_PRICING ? 'overview' : tab;
  const count = (n: number | undefined) => (n === undefined ? '…' : String(n));
  // Tab labels carry their counts, so the Overview doesn't need a separate summary of them.
  const devices = useProductDevices({ product_id: node.id });
  const licenses = useProductLicenses({ product_id: node.id });
  const docs = useDocuments({ owner_table: 'nodes', owner_id: node.id });
  // The Hardware tab lists only the associated device models.
  const hw = devices.data?.length;
  const partners = rules?.data.subscriptions.filter(
    (s) => s.seller_id === 'PLATFORM' && s.product_id === node.id,
  ).length;
  return (
    <RecordCard
      title={<NodeHead node={node} rules={rules} />}
      aside={<StatusChip status={node.status} icon />}
      edit={edit}
      deleteLabel={`Delete ${node.name}`}
      onDelete={onDelete}
    >
      <Tabs<Tab>
        label="Product details"
        fill
        value={shown}
        onChange={setTab}
        tabs={[
          { key: 'overview', label: 'Overview', icon: 'info' },
          {
            key: 'structure',
            label: 'Product Structure',
            icon: 'tree',
            count: count(rules?.data.bundle_rules.filter((r) => r.from_product === node.id).length),
          },
          {
            key: 'features',
            label: 'App Features',
            icon: 'features',
            count: count(rules?.featuresOf(node.id).length),
          },
          { key: 'hardware', label: 'Hardware', icon: 'hardware', count: count(hw) },
          { key: 'partners', label: 'Partners', icon: 'dealers', count: count(partners) },
          { key: 'licenses', label: 'Licenses', icon: 'key', count: count(licenses.data?.length) },
          { key: 'documents', label: 'Documents', icon: 'folder', count: count(docs.data?.length) },
          { key: 'usage', label: 'Usage & Analytics', icon: 'chart' },
          ...(SHOW_PRICING
            ? [{ key: 'pricing' as const, label: 'Pricing', icon: 'pricing' as const }]
            : []),
        ]}
      />
      {shown === 'overview' && (
        <OverviewTab node={node} rules={rules} edit={edit} onOpenTab={setTab} />
      )}
      {shown === 'structure' && <StructureTab node={node} rules={rules} />}
      {shown === 'features' && <FeaturesTab node={node} rules={rules} />}
      {shown === 'hardware' && <HardwareTab node={node} rules={rules} />}
      {shown === 'partners' && <PartnersTab node={node} rules={rules} />}
      {shown === 'licenses' && <LicensesTab node={node} />}
      {shown === 'documents' && <DocumentsTab node={node} />}
      {shown === 'usage' && <UsageTab node={node} rules={rules} />}
      {SHOW_PRICING && (
        <div style={{ display: shown === 'pricing' ? 'contents' : 'none' }}>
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
      )}
    </RecordCard>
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
