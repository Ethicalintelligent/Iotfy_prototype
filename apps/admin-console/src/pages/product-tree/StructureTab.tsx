// Product Structure of the product selected in the tree:
//   1. its Product Kind (edited with Edit on the Overview tab),
//   2. relationships defined for it (core.bundle_rules with from_product = it): add, edit, delete,
//   3. products depending on it (rules of other products with to_product = it), read-only here:
//      they are managed on those products.
// The bundle rules themselves (Includes / Needs / Optional) live in @iotify/core; this tab only
// saves rows. Duplicates and self-references are refused before saving (the database also
// refuses duplicates).
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Button,
  Chip,
  ComboBoxField,
  Icon,
  IconButton,
  Modal,
  Note,
  SelectField,
  Table,
  useToast,
  type ChipTone,
} from '@iotify/ui';
import {
  useBundleRules,
  useDeleteRecord,
  useSaveRecord,
  useUpdateRecord,
  type BundleRulesRow,
  type NodesRow,
} from '@iotify/data';
import { enumOptions, nextId } from '@iotify/app-kit';
import type { R } from './stats';

/** Edition name with its markets, unless the name already says them. */
export function edName(rules: R, e: NodesRow) {
  const m = rules.marketsOf(e.id);
  return (
    (e.name ?? e.id) +
    (m.length && !m.every((x) => (e.name ?? '').includes(x)) ? ` (${m.join(', ')})` : '')
  );
}

const TONE: Record<string, ChipTone> = { Includes: 'blue', Needs: 'amber', Optional: 'neutral' };
const ORDER = ['Includes', 'Needs', 'Optional'];
const byType = (a: BundleRulesRow, b: BundleRulesRow) =>
  ORDER.indexOf(a.type ?? '') - ORDER.indexOf(b.type ?? '');

function TypeChip({ type }: { type: string | null | undefined }) {
  return <Chip tone={TONE[type ?? ''] ?? 'neutral'}>{type ?? '—'}</Chip>;
}

/** The three relationship types, in a small tooltip instead of explanation cards. */
function TypesInfo() {
  return (
    <span className="ak-tip" tabIndex={0} aria-label="Relationship types">
      <Icon name="info" size={15} />
      <span className="ak-tip__bubble" role="tooltip">
        <b>Includes</b> – automatically included with the product.
        <br />
        <b>Needs</b> – required product dependency.
        <br />
        <b>Optional</b> – can be selected as an additional product.
      </span>
    </span>
  );
}

interface Draft {
  id?: string;
  type: string;
  to: string;
}

export function StructureTab({ node, rules }: { node: NodesRow; rules: R | null }) {
  const navigate = useNavigate();
  const all = useBundleRules();
  const save = useSaveRecord();
  const update = useUpdateRecord();
  const del = useDeleteRecord();
  const toast = useToast();
  const [draft, setDraft] = useState<Draft | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [removing, setRemoving] = useState<BundleRulesRow | null>(null);

  const rows = all.data ?? [];
  const mine = rows.filter((r) => r.from_product === node.id).sort(byType);
  const dependents = rows.filter((r) => r.to_product === node.id).sort(byType);
  const name = (id: string | null | undefined) => rules?.node(id)?.name ?? id ?? '—';
  const kind = (id: string | null | undefined) => rules?.node(id)?.kind ?? '';
  const products = (rules?.products() ?? [])
    .filter((p) => p.id !== node.id)
    .map((p) => ({
      value: p.id,
      label: p.name ?? p.id,
      detail: [p.kind, rules?.groupPath(p.id)].filter(Boolean).join(' · '),
    }));

  const problem = (d: Draft) => {
    if (!d.type) return 'Choose a relationship type.';
    if (!d.to) return 'Choose the related product.';
    if (d.to === node.id) return 'A product cannot have a relationship with itself.';
    const dup = mine.find((r) => r.id !== d.id && r.type === d.type && r.to_product === d.to);
    if (dup) return `${node.name} already ${d.type.toLowerCase()} ${name(d.to)}.`;
    return null;
  };
  const submit = () => {
    if (!draft) return;
    const p = problem(draft);
    if (p) return setError(p);
    const opts = {
      onError: (e: Error) => setError(e.message),
      onSuccess: () => {
        toast({
          type: draft.id ? ('update' as const) : ('add' as const),
          title: draft.id ? 'Relationship updated' : 'Relationship added',
        });
        setDraft(null);
      },
    };
    const values = { type: draft.type as BundleRulesRow['type'], to_product: draft.to };
    if (draft.id) update.mutate('bundle_rules', { id: draft.id, ...values }, opts);
    else
      save.mutate(
        'bundle_rules',
        { id: nextId('BR', rows), from_product: node.id, ...values },
        opts,
      );
  };
  const openDraft = (d: Draft) => {
    setError(null);
    setDraft(d);
  };

  /** "or one of its editions: GPS AIS 140 Solution (India)" under an Includes row. */
  const editionsLine = (r: BundleRulesRow) => {
    if (!rules || r.type !== 'Includes') return null;
    const eds = rules.editionsOf(r.to_product ?? '');
    return eds.length ? (
      <span className="ui-muted ak-hint">
        or an edition: {eds.map((e) => edName(rules, e)).join(', ')}
      </span>
    ) : null;
  };

  return (
    <div className="ak-structure">
      <section className="ak-structure__kind">
        <span className="ui-muted">Product Kind</span>
        <Chip tone="blue">{node.kind ?? 'Not set'}</Chip>
        <span className="ak-toolbar__grow" />
        <span className="ui-muted ak-hint">
          {mine.length} defined · {dependents.length} depending
        </span>
      </section>

      <section className="ak-section">
        <div className="ak-sechead-row">
          <h3 className="ak-sechead ak-sechead--icon">
            Relationships defined for this product
            <span className="ak-count">{mine.length}</span>
            <TypesInfo />
          </h3>
          <Button
            variant="primary"
            size="sm"
            icon="plus"
            onClick={() => openDraft({ type: 'Includes', to: '' })}
          >
            Add Relationship
          </Button>
        </div>
        <Table<BundleRulesRow>
          bare
          label="Relationships defined for this product"
          rows={mine}
          empty={all.isLoading ? 'Loading…' : 'No relationships defined for this product yet.'}
          columns={[
            { header: 'Relationship Type', width: 170, cell: (r) => <TypeChip type={r.type} /> },
            {
              header: 'Related Product',
              cell: (r) => (
                <span className="ak-stack">
                  <span>
                    <b>{name(r.to_product)}</b>{' '}
                    <span className="ui-muted ak-hint">{kind(r.to_product)}</span>
                  </span>
                  {editionsLine(r)}
                </span>
              ),
            },
            {
              header: 'Actions',
              align: 'right',
              width: 110,
              cell: (r) => (
                <span className="ak-actions">
                  <IconButton
                    icon="edit"
                    label={`Edit ${r.type} ${name(r.to_product)}`}
                    onClick={() =>
                      openDraft({ id: r.id, type: r.type ?? '', to: r.to_product ?? '' })
                    }
                  />
                  <IconButton
                    icon="trash"
                    label={`Delete ${r.type} ${name(r.to_product)}`}
                    onClick={() => {
                      del.reset();
                      setRemoving(r);
                    }}
                  />
                </span>
              ),
            },
          ]}
        />
      </section>

      <section className="ak-section">
        <div className="ak-sechead-row">
          <h3 className="ak-sechead ak-sechead--icon">
            Products depending on this product
            <span className="ak-count">{dependents.length}</span>
          </h3>
          <span className="ui-muted ak-hint">Managed on each product · click to open</span>
        </div>
        <Table<BundleRulesRow>
          bare
          label="Products depending on this product"
          rows={dependents}
          onRowClick={(r) => navigate('/tree/' + r.from_product)}
          empty={all.isLoading ? 'Loading…' : 'No other product depends on this product.'}
          columns={[
            {
              header: 'Product',
              cell: (r) => (
                <span>
                  <b>{name(r.from_product)}</b>{' '}
                  <span className="ui-muted ak-hint">{kind(r.from_product)}</span>
                </span>
              ),
            },
            {
              header: 'Relationship to this product',
              width: 240,
              cell: (r) => <TypeChip type={r.type} />,
            },
          ]}
        />
      </section>

      <Modal
        open={!!draft}
        onClose={() => setDraft(null)}
        title={draft?.id ? 'Edit Relationship' : 'Add Relationship'}
        maxWidth={460}
        footer={
          <>
            <Button onClick={() => setDraft(null)}>Cancel</Button>
            <Button
              variant="primary"
              disabled={save.isPending || update.isPending}
              onClick={submit}
            >
              Save
            </Button>
          </>
        }
      >
        {draft && (
          <div className="ak-section">
            <SelectField
              label="Relationship Type"
              required
              value={draft.type}
              options={enumOptions('bundle_rules', 'type')}
              onChange={(v) => {
                setError(null);
                setDraft({ ...draft, type: v });
              }}
            />
            <ComboBoxField
              label="Related Product"
              required
              value={draft.to}
              placeholder="Search products"
              options={products}
              onChange={(v) => {
                setError(null);
                setDraft({ ...draft, to: v });
              }}
            />
            {error && (
              <Note tone="red" role="alert">
                <b>Not saved.</b> {error}
              </Note>
            )}
          </div>
        )}
      </Modal>

      <Modal
        open={!!removing}
        onClose={() => setRemoving(null)}
        title="Delete this relationship?"
        maxWidth={440}
        footer={
          <>
            <Button onClick={() => setRemoving(null)}>{del.error ? 'Close' : 'Cancel'}</Button>
            {!del.error && (
              <Button
                variant="danger"
                disabled={del.isPending}
                onClick={() =>
                  removing &&
                  del.mutate(
                    'bundle_rules',
                    { id: removing.id },
                    {
                      onSuccess: () => {
                        setRemoving(null);
                        toast({ type: 'delete', title: 'Relationship deleted' });
                      },
                    },
                  )
                }
              >
                Delete
              </Button>
            )}
          </>
        }
      >
        {del.error ? (
          <Note tone="red">
            <b>Not deleted.</b> {del.error.message}
          </Note>
        ) : (
          <p style={{ margin: 0 }}>
            {node.name} <b>{removing?.type?.toLowerCase()}</b> {name(removing?.to_product)}. This
            relationship will be removed.
          </p>
        )}
      </Modal>
    </div>
  );
}
