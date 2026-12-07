// App Features: ONE list of every feature the product switches on (own + inherited from its base
// or "includes"), with search and category filter. Assigning, changing availability and removing
// are in the "Manage assignments" dialog (saves at once). Simplified 4 Dec 2026: the separate
// "Assigned" list repeated the same features.
import { useMemo, useState } from 'react';
import { Button, Chip, Modal, Note, SearchInput, SelectField, StatusChip, Table } from '@iotify/ui';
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
  const [managing, setManaging] = useState(false);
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
  const inherited = rows.some((r) => r.source !== node.id);
  return (
    <section className="ak-section">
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
        <Button icon="edit" onClick={() => setManaging(true)}>
          Manage assignments
        </Button>
      </div>
      <Table<Row>
        bare
        label="App features"
        rows={shown}
        empty={
          rows.length
            ? 'No feature matches.'
            : 'No app features yet. Use Manage assignments to add some.'
        }
        columns={[
          {
            header: 'Feature',
            cell: (r) => (
              <>
                <b>{r.name}</b> <span className="ui-muted ak-hint">{r.featureId}</span>{' '}
                {r.command && <Chip>Command</Chip>}
              </>
            ),
          },
          { header: 'Category', cell: 'group' },
          { header: 'Type', cell: 'type' },
          { header: 'Priority', cell: 'priority' },
          { header: 'Availability', cell: 'availability' },
          {
            header: 'Status',
            cell: (r) => (
              <>
                <StatusChip status={r.status ?? '—'} />{' '}
                {r.release === 'Future' && <Chip tone="amber">Future</Chip>}
              </>
            ),
          },
          ...(inherited
            ? [
                {
                  header: 'From',
                  cell: (r: Row) =>
                    r.source === node.id ? (
                      ''
                    ) : (
                      <Chip tone="blue">{rules?.node(r.source)?.name ?? r.source}</Chip>
                    ),
                },
              ]
            : []),
        ]}
      />
      <Modal
        open={managing}
        onClose={() => setManaging(false)}
        title={`App features of ${node.name ?? node.id}`}
        maxWidth={760}
        footer={
          <Button variant="primary" onClick={() => setManaging(false)}>
            Done
          </Button>
        }
      >
        <div className="ak-section">
          <p className="ui-muted ak-hint" style={{ margin: 0 }}>
            Standard = always on; Optional = only where the hardware supports it. Changes save at
            once. Status, priority and release are set in the feature catalogue.
          </p>
          {isEdition && (
            <Note tone="grey">
              Also has every app feature of {rules?.node(rules.baseOf(node.id))?.name}. Assign here
              only what this edition adds.
            </Note>
          )}
          <ChildGrid config={FEATURES} parentId={node.id} />
        </div>
      </Modal>
    </section>
  );
}
