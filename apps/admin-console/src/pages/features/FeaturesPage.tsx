// App Features page: the feature catalogue (core.features) with a Product filter. With a product
// chosen, the list shows only the features that product switches on (its own, its base's for an
// edition, and those of products it includes; rules from @iotify/core), the summary counts its
// current features by priority and its future enhancements, and two columns show each feature's
// availability and where it comes from.
import { useMemo, useState } from 'react';
import { Chip, MenuSelect } from '@iotify/ui';
import { TablePage, useCoreRules, type TablePageConfig } from '@iotify/app-kit';
import { FEATURES } from '../catalogue';

const ALL = '';
const KEY = 'iotify.features.product';

export function FeaturesPage() {
  const { rules } = useCoreRules();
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

  const config = useMemo<TablePageConfig<'features'>>(
    () =>
      picked
        ? {
            ...FEATURES,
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
            ],
          }
        : FEATURES,
    [picked, assigned, byId, rules],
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
          This product switches on no app features yet. Assign them in Product Tree › App
          Features.
        </p>
      )}
      {/* key: a new product starts a fresh list (search and chosen record reset). */}
      <TablePage key={picked || 'all'} config={config} />
    </>
  );
}
