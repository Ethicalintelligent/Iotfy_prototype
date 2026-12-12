// App Features page: the feature catalogue (core.features) with a Product filter. With a product
// chosen, the list shows only the features that product switches on (its own, its base's for an
// edition, and those of products it includes; rules from @iotify/core), the summary counts its
// current features by priority and its future enhancements, and two columns show each feature's
// availability and where it comes from.
// + App feature opens NewFeatureModal (Feature Name, Product, Type, Priority, Release): one global
// feature and its link to the chosen product. Associate products (on a feature's card) links it to
// more products at once. "Used By" lists every product linked to a feature; a
// feature edited here changes for all of them (one record).
// Edit (bug sheet 12 Dec 2026): each row has its own Actions column with an Edit icon that opens
// the feature's form in a pop-up at once, instead of only the Edit button on the card under the list.
import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button, Chip, IconButton, MenuSelect, Stack } from '@iotify/ui';
import {
  RecordFormModal,
  TablePage,
  useCoreRules,
  type TablePageConfig,
} from '@iotify/app-kit';
import type { FeaturesRow } from '@iotify/data';
import { FEATURES } from '../catalogue';
import { AssociateProductsModal, NewFeatureModal } from './featureForms';

const ALL = '';
const KEY = 'iotify.features.product';

export function FeaturesPage() {
  const { rules } = useCoreRules();
  const navigate = useNavigate();
  const [adding, setAdding] = useState(false);
  const [associating, setAssociating] = useState<FeaturesRow | null>(null);
  const [editing, setEditing] = useState<FeaturesRow | null>(null);
  const [product, setProductState] = useState<string>(() => sessionStorage.getItem(KEY) ?? ALL);
  const setProduct = (v: string) => {
    setProductState(v);
    if (v) sessionStorage.setItem(KEY, v);
    else sessionStorage.removeItem(KEY);
  };

  // Products, under their nearest group, with how many features each switches on.
  const options = useMemo(() => {
    if (!rules) return [{ value: ALL, label: 'All products' }];
    const list = rules
      .products()
      .map((p) => {
        const group = [...rules.pathOf(p.id)].reverse().find((n) => n.type === 'Group');
        return {
          value: p.id,
          label: `${p.name ?? p.id} (${rules.featuresOf(p.id).length})`,
          section: group?.name ?? 'Other',
        };
      })
      .sort((a, b) => a.section.localeCompare(b.section) || a.label.localeCompare(b.label));
    return [{ value: ALL, label: 'All products', section: 'All' }, ...list];
  }, [rules]);

  // A product that no longer exists (deleted elsewhere) falls back to All products.
  const picked = product && rules?.node(product) ? product : ALL;
  const assigned = useMemo(
    () => (picked && rules ? rules.featuresOf(picked) : []),
    [picked, rules],
  );
  const byId = useMemo(() => new Map(assigned.map((f) => [f.featureId, f])), [assigned]);

  // Products linked directly to each feature (core.product_features).
  const usedBy = useMemo(() => {
    const m = new Map<string, string[]>();
    for (const l of rules?.data.product_features ?? []) {
      const name = rules?.node(l.product_id ?? '')?.name ?? l.product_id ?? '';
      m.set(l.feature_id ?? '', [...(m.get(l.feature_id ?? '') ?? []), name]);
    }
    for (const v of m.values()) v.sort((a, b) => a.localeCompare(b));
    return m;
  }, [rules]);
  const usedByColumn = {
    header: 'Used By',
    cell: (r: FeaturesRow) => {
      const list = usedBy.get(r.id) ?? [];
      return list.length ? list.join(', ') : <span className="ui-muted">No product yet</span>;
    },
  };
  // Last column: Edit on the row itself (the row click still opens the feature's card).
  const actionsColumn = {
    header: 'Actions',
    cell: (r: FeaturesRow) => (
      <IconButton
        icon="edit"
        label={`Edit ${r.name ?? r.id}`}
        onClick={(e) => {
          e.stopPropagation();
          setEditing(r);
        }}
      />
    ),
  };
  // On the feature's card: every product it is associated with (edits here apply to all of them).
  const usedByCard = (r: FeaturesRow) => {
    const list = usedBy.get(r.id) ?? [];
    return (
      <Stack dir="col" gap={6} align="start">
        <Stack gap={10} align="center">
          <b>Associated products ({list.length})</b>
          <Button size="sm" icon="plus" onClick={() => setAssociating(r)}>
            Associate products
          </Button>
        </Stack>
        {list.length ? (
          <Stack gap={6} wrap>
            {list.map((n) => (
              <Chip key={n}>{n}</Chip>
            ))}
          </Stack>
        ) : null}
        <span className="ui-muted ak-hint">
          {list.length
            ? 'One global feature: changes saved here show for every product above. Associate it with more products here; remove it per product in Product Tree › App Features. Deleting it removes it from all of them.'
            : 'Not associated with any product yet. Use Associate products to link it to one or more.'}
        </span>
      </Stack>
    );
  };

  const config = useMemo<TablePageConfig<'features'>>(
    () =>
      picked
        ? {
            ...FEATURES,
            onAdd: () => setAdding(true),
            extra: usedByCard,
            filter: { id: assigned.map((f) => f.featureId) },
            extraColumns: [
              { header: 'Availability', cell: (r) => byId.get(r.id)?.availability ?? '—' },
              {
                header: 'From',
                cell: (r) => {
                  const src = byId.get(r.id)?.source;
                  return !src || src === picked ? (
                    'This product'
                  ) : (
                    <Chip tone="blue">{rules?.node(src)?.name ?? src}</Chip>
                  );
                },
              },
              usedByColumn,
              actionsColumn,
            ],
          }
        : {
            ...FEATURES,
            onAdd: () => setAdding(true),
            extra: usedByCard,
            extraColumns: [usedByColumn, actionsColumn],
          },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [picked, assigned, byId, rules, usedBy],
  );

  // Summary of the chosen product: current features by priority, and future enhancements.
  const summary = useMemo(() => {
    if (!picked || !rules) return null;
    const rows = assigned
      .map((f) => rules.data.features.find((x) => x.id === f.featureId))
      .filter((x): x is NonNullable<typeof x> => !!x);
    const current = rows.filter((r) => r.release_stage !== 'Future');
    const count = (p: string) => current.filter((r) => r.priority === p).length;
    return {
      total: rows.length,
      current: current.length,
      high: count('High'),
      medium: count('Medium'),
      low: count('Low'),
      future: rows.length - current.length,
    };
  }, [picked, assigned, rules]);

  return (
    <>
      <div className="ak-toolrow ak-toolrow--wrap">
        <MenuSelect
          label="Product"
          value={picked}
          options={options}
          onChange={setProduct}
          searchPlaceholder="Search products"
          width={320}
        />
        {summary && (
          <>
            <Chip>{summary.total} features</Chip>
            <Chip tone="green">{summary.current} current</Chip>
            <Chip tone="red">High {summary.high}</Chip>
            <Chip tone="amber">Medium {summary.medium}</Chip>
            <Chip>Low {summary.low}</Chip>
            <Chip tone="blue">{summary.future} future</Chip>
          </>
        )}
      </div>
      {summary && summary.total === 0 && (
        <p className="ui-muted ak-hint">
          This product switches on no app features yet. Assign them in Product Tree › App Features.
        </p>
      )}
      {/* key: a new product starts a fresh list (search and chosen record reset). */}
      <TablePage key={picked || 'all'} config={config} />
      {editing && (
        <RecordFormModal
          key={editing.id}
          title={`Edit · ${editing.name ?? editing.id}`}
          config={{
            table: 'features',
            fields: FEATURES.fields,
            check: FEATURES.check,
            afterSave: FEATURES.afterSave,
          }}
          initial={editing}
          isNew={false}
          onClose={() => setEditing(null)}
        />
      )}
      {associating && (
        <AssociateProductsModal feature={associating} onClose={() => setAssociating(null)} />
      )}
      {adding && (
        <NewFeatureModal
          product={picked}
          onClose={() => setAdding(false)}
          onSaved={(id) => {
            setAdding(false);
            navigate(`/features/${id}`);
          }}
        />
      )}
    </>
  );
}
