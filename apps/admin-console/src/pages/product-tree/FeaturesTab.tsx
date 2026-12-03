// App Features: assign features from the feature catalogue (core.features) to the product, and see
// the complete list it switches on (own + inherited from its base or "includes"), by category.
import { useMemo, useState } from 'react';
import { Chip, Note, SearchInput, SelectField, StatusChip, Subhead, Table } from '@iotify/ui';
import type { NodesRow } from '@iotify/data';
import { ChildGrid, enumOptions, type ChildConfig } from '@iotify/app-kit';
import { productLabel } from './fields';
import type { R } from './stats';

const FEATURES: ChildConfig<'product_features'> = {
  table: 'product_features',
  title: 'App features',
  parentKey: 'product_id',
  idPrefix: 'PF',
  addLabel: 'Assign app feature',
  addBelow: true,
  fields: [
    {
      key: 'feature_id',
      label: 'App Feature',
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

const rank = (p: string) => (p === 'High' ? 0 : p === 'Medium' ? 1 : p === 'Low' ? 2 : 3);

interface Row {
  id: string;
  featureId: string;
  name: string;
  group: string;
  type: string;
  status: string | null | undefined;
  priority: string;
  release: string;
  command: boolean;
  availability: string;
  source: string;
}

export function FeaturesTab({ node, rules }: { node: NodesRow; rules: R | null }) {
  const [q, setQ] = useState('');
  const [group, setGroup] = useState('');
  const isEdition = rules?.isEdition(node.id) ?? false;
  const rows = useMemo<Row[]>(() => {
    if (!rules) return [];
    return rules.featuresOf(node.id).map((f) => {
      const x = rules.data.features.find((y) => y.id === f.featureId);
      return {
        id: f.featureId + f.source,
        featureId: f.featureId,
        name: x?.name ?? f.featureId,
        group: x?.feature_group ?? 'Other',
        type: x?.type ?? '—',
        status: x?.status,
        priority: x?.priority ?? '—',
        release: x?.release_stage ?? 'Current',
        command: !!x?.is_command,
        availability: f.availability ?? '—',
        source: f.source,
      };
    });
  }, [rules, node.id]);
  const groups = [...new Set(rows.map((r) => r.group))].sort();
  const shown = rows
    .filter(
      (r) =>
        (!group || r.group === group) &&
        (!q || `${r.name} ${r.featureId}`.toLowerCase().includes(q.toLowerCase())),
    )
    // Current before Future, then High → Medium → Low, then category and name.
    .sort(
      (a, b) =>
        (a.release === 'Future' ? 1 : 0) - (b.release === 'Future' ? 1 : 0) ||
        rank(a.priority) - rank(b.priority) ||
        a.group.localeCompare(b.group) ||
        a.name.localeCompare(b.name),
    );
  return (
    <>
      <section className="ak-section">
        <Subhead>Assigned to this product</Subhead>
        <p className="ui-muted ak-hint">
          App features this product switches on for the customer; roles then decide who sees each
          one. Standard = always on; Optional = only where the hardware supports it. Assign and
          remove save at once.
        </p>
        {isEdition && (
          <Note tone="grey">
            Also has every app feature of {rules?.node(rules.baseOf(node.id))?.name} (inherited, in
            the list below). Assign here only what this edition adds.
          </Note>
        )}
        <ChildGrid config={FEATURES} parentId={node.id} />
      </section>
      <section className="ak-section">
        <Subhead>Complete feature list ({rows.length})</Subhead>
        <div className="ak-toolrow">
          <div style={{ flex: 1, minWidth: 0 }}>
            <SearchInput value={q} onChange={setQ} placeholder="Search features" />
          </div>
          <SelectField
            label="Category"
            value={group}
            onChange={setGroup}
            options={[
              { value: '', label: 'All categories' },
              ...groups.map((g) => ({ value: g, label: g })),
            ]}
          />
        </div>
        <Table<Row>
          bare
          label="Complete feature list"
          rows={shown}
          empty={rows.length ? 'No feature matches.' : 'No app features yet.'}
          columns={[
            { header: 'Category', cell: 'group' },
            {
              header: 'Feature',
              cell: (r) => (
                <>
                  <b>{r.name}</b> {r.command && <Chip>Command</Chip>}
                </>
              ),
            },
            { header: 'Code', cell: 'featureId' },
            { header: 'Type', cell: 'type' },
            { header: 'Priority', cell: 'priority' },
            {
              header: 'Release',
              cell: (r) => (r.release === 'Future' ? <Chip tone="amber">Future</Chip> : 'Current'),
            },
            { header: 'Status', cell: (r) => <StatusChip status={r.status ?? '—'} /> },
            { header: 'Availability', cell: 'availability' },
            {
              header: 'From',
              cell: (r) =>
                r.source === node.id ? (
                  'This product'
                ) : (
                  <Chip tone="blue">{rules?.node(r.source)?.name ?? r.source}</Chip>
                ),
            },
          ]}
        />
        <p className="ui-muted ak-hint">
          A feature's status (Active / Deferred / Inactive), priority (High / Medium / Low) and
          release (Current = in the application today, Future = a planned enhancement) are set in
          the feature catalogue and apply to every product.
        </p>
      </section>
    </>
  );
}
