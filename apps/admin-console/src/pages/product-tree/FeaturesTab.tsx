// App Features: ONE list of every feature the product switches on (own + inherited from its base
// or "includes"; rules from @iotify/core), with search.
// 7 Dec 2026 review: everything is done in this list, no separate "Manage assignments" dialog.
//   Add Existing Feature  link global features (core.features), several at once, never twice
//   New Feature           create a global feature already linked to this product
//   Availability          change this product's link in the row (saves at once)
//   Remove                delete only this product's link; the global feature and its other
//                         products stay (inherited rows are removed on the product they come from)
//   View (eye)            opens the global feature in App Features (view, edit, delete)
import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Button,
  Chip,
  IconButton,
  InlineSelect,
  Modal,
  Note,
  SearchInput,
  StatusChip,
  Table,
  useToast,
} from '@iotify/ui';
import { useSaveBatch, type NodesRow } from '@iotify/data';
import { enumOptions } from '@iotify/app-kit';
import type { R } from './stats';
import { AddExistingFeaturesModal, NewFeatureModal } from '../features/featureForms';

const rank = (p: string) => (p === 'High' ? 0 : p === 'Medium' ? 1 : p === 'Low' ? 2 : 3);

interface Row {
  id: string;
  featureId: string;
  name: string;
  type: string;
  status: string | null | undefined;
  priority: string;
  release: string;
  command: boolean;
  availability: string;
  source: string;
  /** This product's own link (core.product_features id); none for inherited features. */
  linkId?: string;
}

export function FeaturesTab({ node, rules }: { node: NodesRow; rules: R | null }) {
  const navigate = useNavigate();
  const save = useSaveBatch();
  const toast = useToast();
  const [q, setQ] = useState('');
  const [adding, setAdding] = useState(false);
  const [creating, setCreating] = useState(false);
  const [removing, setRemoving] = useState<Row | null>(null);
  const isEdition = rules?.isEdition(node.id) ?? false;
  const rows = useMemo<Row[]>(() => {
    if (!rules) return [];
    return rules.featuresOf(node.id).map((f) => {
      const x = rules.data.features.find((y) => y.id === f.featureId);
      return {
        id: f.featureId + f.source,
        featureId: f.featureId,
        name: x?.name ?? f.featureId,
        type: x?.type ?? '—',
        status: x?.status,
        priority: x?.priority ?? '—',
        release: x?.release_stage ?? 'Current',
        command: !!x?.is_command,
        availability: f.availability ?? '—',
        source: f.source,
        linkId:
          f.source === node.id
            ? rules.data.product_features.find(
                (l) => l.product_id === node.id && l.feature_id === f.featureId,
              )?.id
            : undefined,
      };
    });
  }, [rules, node.id]);
  const needle = q.trim().toLowerCase();
  const shown = rows
    .filter(
      (r) =>
        !needle ||
        [r.name, r.featureId, r.type, r.priority, r.availability]
          .join(' ')
          .toLowerCase()
          .includes(needle),
    )
    // Current before Future, then High → Medium → Low, then name.
    .sort(
      (a, b) =>
        (a.release === 'Future' ? 1 : 0) - (b.release === 'Future' ? 1 : 0) ||
        rank(a.priority) - rank(b.priority) ||
        a.name.localeCompare(b.name),
    );
  const inherited = rows.some((r) => r.source !== node.id);
  const own = rows.filter((r) => r.linkId).length;
  const future = rows.filter((r) => r.release === 'Future').length;
  const onError = (e: Error) => toast({ type: 'error', title: 'Not saved', desc: e.message });

  const setAvailability = (r: Row, availability: string) =>
    r.linkId &&
    save.mutate(
      {
        updates: [
          {
            table: 'product_features',
            rows: [{ id: r.linkId, availability: availability as 'Standard' | 'Optional' }],
          },
        ],
      },
      {
        onSuccess: () => toast({ type: 'update', title: 'Availability saved', desc: r.name }),
        onError,
      },
    );
  const remove = (r: Row) =>
    r.linkId &&
    save.mutate(
      { deletes: [{ table: 'product_features', keys: [{ id: r.linkId }] }] },
      {
        onSuccess: () => {
          setRemoving(null);
          toast({ type: 'delete', title: 'Removed from this product', desc: r.name });
        },
      },
    );

  return (
    <section className="ak-section">
      <div className="ak-toolrow ak-toolrow--wrap">
        <div style={{ flex: 1, minWidth: 220 }}>
          <SearchInput value={q} onChange={setQ} placeholder="Search features" />
        </div>
        <Button icon="plus" onClick={() => setCreating(true)}>
          New Feature
        </Button>
        <Button variant="primary" icon="plus" onClick={() => setAdding(true)}>
          Add Existing Feature
        </Button>
      </div>
      {isEdition && (
        <Note tone="grey">
          Also has every app feature of {rules?.node(rules.baseOf(node.id))?.name}. Add here only
          what this edition adds.
        </Note>
      )}
      <div style={{ overflowX: 'auto' }}>
        <Table<Row>
          bare
          label="App features"
          rows={shown}
          empty={
            !rules
              ? 'Loading…'
              : rows.length
                ? 'No feature matches.'
                : 'No app features yet. Use Add Existing Feature or New Feature.'
          }
          columns={[
            {
              header: 'Feature',
              cell: (r) => (
                <span className="ak-stack">
                  <span>
                    <b>{r.name}</b> {r.command && <Chip>Command</Chip>}
                  </span>
                  <span className="ui-muted ak-hint">{r.featureId}</span>
                </span>
              ),
            },
            { header: 'Type', cell: 'type' },
            { header: 'Priority', cell: 'priority' },
            {
              header: 'Availability',
              width: 150,
              cell: (r) =>
                r.linkId ? (
                  <InlineSelect
                    label={`Availability of ${r.name}`}
                    value={r.availability}
                    options={enumOptions('product_features', 'availability')}
                    onChange={(v: string) => setAvailability(r, v)}
                  />
                ) : (
                  r.availability
                ),
            },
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
                        'This product'
                      ) : (
                        <Chip tone="blue">{rules?.node(r.source)?.name ?? r.source}</Chip>
                      ),
                  },
                ]
              : []),
            {
              header: 'Actions',
              align: 'right' as const,
              width: 90,
              cell: (r: Row) => (
                <span className="ak-actions">
                  <IconButton
                    icon="eye"
                    label={`Open ${r.name} in App Features`}
                    onClick={() => navigate(`/features/${r.featureId}`)}
                  />
                  {r.linkId && (
                    <IconButton
                      icon="trash"
                      label={`Remove ${r.name} from ${node.name ?? node.id}`}
                      onClick={() => {
                        save.reset();
                        setRemoving(r);
                      }}
                    />
                  )}
                </span>
              ),
            },
          ]}
        />
      </div>
      {rules && (
        <p className="ui-muted ak-hint">
          {rows.length} features: {own} on this product
          {inherited ? `, ${rows.length - own} from its base or included products` : ''}
          {future ? `; ${future} future enhancements` : ''}. Standard = always on; Optional = only
          where the hardware supports it. Status, priority and release are global: change them in
          App Features (eye icon).
        </p>
      )}
      {adding && rules && (
        <AddExistingFeaturesModal node={node} rules={rules} onClose={() => setAdding(false)} />
      )}
      {creating && (
        <NewFeatureModal
          product={node.id}
          onClose={() => setCreating(false)}
          onSaved={() => setCreating(false)}
        />
      )}
      <Modal
        open={!!removing}
        onClose={() => setRemoving(null)}
        title="Remove this feature from the product?"
        maxWidth={460}
        footer={
          <>
            <Button onClick={() => setRemoving(null)}>{save.error ? 'Close' : 'Cancel'}</Button>
            {!save.error && (
              <Button
                variant="danger"
                disabled={save.isPending}
                onClick={() => removing && remove(removing)}
              >
                Remove
              </Button>
            )}
          </>
        }
      >
        {save.error ? (
          <Note tone="red" title="Not removed">
            {save.error.message}
          </Note>
        ) : (
          <p style={{ margin: 0 }}>
            <b>{removing?.name}</b> will no longer be on {node.name ?? node.id}. The feature itself
            and its other products stay unchanged.
          </p>
        )}
      </Modal>
    </section>
  );
}
