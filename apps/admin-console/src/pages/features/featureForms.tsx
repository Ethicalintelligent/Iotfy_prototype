// App feature forms (7 Dec 2026). A feature is ONE global record (core.features); products switch it
// on through links (core.product_features, one per product and feature, unique in the database).
//   NewFeatureModal          App Features › + App feature: the global record and its first product
//                            link, saved together. A name that already exists is refused (no
//                            duplicate features); the existing one can be linked instead.
//   AssociateProductsModal   App Features › a feature's card › Associate products: link the feature
//                            to several products at once, never twice.
//   AddExistingFeaturesModal Product Tree › App Features › Add Existing Feature: link global features
//                            to the current product (several at once), never twice.
// Editing a feature changes the one global record, so every product shows the change. Removing it
// from a product deletes only that link (Manage assignments).
import { useState } from 'react';
import {
  Button,
  Chip,
  ComboBoxField,
  FieldGrid,
  Modal,
  Note,
  SearchInput,
  SelectField,
  Stack,
  StatusChip,
  Table,
  TextField,
  useToast,
} from '@iotify/ui';
import {
  useFeatures,
  useLookups,
  useProductFeatures,
  useSaveBatch,
  type FeaturesRow,
  type NodesRow,
} from '@iotify/data';
import { enumOptions, nextId, useCoreRules } from '@iotify/app-kit';
import type { R as Rules } from '../product-tree/stats';

const AVAILABILITY = enumOptions('product_features', 'availability');
const sameName = (a?: string | null, b?: string | null) =>
  (a ?? '').trim().toLowerCase() === (b ?? '').trim().toLowerCase();

/** Products of the Product Tree, each under its nearest group (for the Product drop-downs). */
function useProductOptions() {
  const { rules } = useCoreRules();
  return (rules?.products() ?? [])
    .map((p) => {
      const group = [...rules!.pathOf(p.id)].reverse().find((n) => n.type === 'Group');
      return { value: p.id, label: p.name ?? p.id, detail: group?.name ?? '' };
    })
    .sort((a, b) => a.label.localeCompare(b.label));
}

export function NewFeatureModal({
  onClose,
  onSaved,
  product: startProduct = '',
}: {
  onClose: () => void;
  onSaved: (featureId: string) => void;
  product?: string;
}) {
  const features = useFeatures();
  const links = useProductFeatures();
  const lookups = useLookups();
  const products = useProductOptions();
  const batch = useSaveBatch();
  const toast = useToast();
  const [v, setV] = useState({
    name: '',
    product: startProduct,
    type: '',
    priority: '',
    release: 'Current',
  });
  const [shown, setShown] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const set = (k: keyof typeof v, x: string) => {
    setError(null);
    setV((s) => ({ ...s, [k]: x }));
  };
  const ready = !!(features.data && links.data);
  const typeOptions = (lookups.data ?? [])
    .filter((l) => l.list === 'Feature Type' && l.active !== false)
    .sort((a, b) => (a.sort ?? 0) - (b.sort ?? 0))
    .map((l) => ({ value: l.value ?? '', label: l.value ?? '' }));
  const existing = (features.data ?? []).find((f) => sameName(f.name, v.name));
  const linked =
    !!existing &&
    (links.data ?? []).some((l) => l.feature_id === existing.id && l.product_id === v.product);

  const problems: Record<string, string> = {};
  if (!v.name.trim()) problems.name = 'Enter the feature name.';
  else if (existing) problems.name = `“${existing.name}” already exists (${existing.id}).`;
  if (!v.product) problems.product = 'Choose the product.';
  if (!v.priority) problems.priority = 'Choose the priority.';
  const err = (k: string) => (shown ? problems[k] : undefined);

  // One save: the global feature and its link to the chosen product (both or neither).
  const save = async () => {
    if (!ready) return;
    setShown(true);
    setError(null);
    if (Object.keys(problems).length) return;
    const id = nextId('F', features.data ?? []);
    try {
      await batch.mutateAsync({
        upserts: [
          {
            table: 'features',
            rows: [
              {
                id,
                name: v.name.trim(),
                type: v.type || null,
                priority: v.priority as FeaturesRow['priority'],
                release_stage: v.release as FeaturesRow['release_stage'],
                status: 'Active',
                is_command: false,
              },
            ],
          },
          {
            table: 'product_features',
            rows: [
              {
                id: nextId('PF', links.data ?? []),
                product_id: v.product,
                feature_id: id,
                availability: 'Standard',
              },
            ],
          },
        ],
      });
      toast({ type: 'add', title: 'App feature added', desc: v.name.trim() });
      onSaved(id);
    } catch (e) {
      setError((e as Error).message);
    }
  };

  // The name exists: link that feature to the chosen product instead of a duplicate.
  const linkExisting = async () => {
    if (!existing || !v.product || linked) return;
    try {
      await batch.mutateAsync({
        upserts: [
          {
            table: 'product_features',
            rows: [
              {
                id: nextId('PF', links.data ?? []),
                product_id: v.product,
                feature_id: existing.id,
                availability: 'Standard',
              },
            ],
          },
        ],
      });
      toast({
        type: 'add',
        title: 'Existing feature associated',
        desc: existing.name ?? existing.id,
      });
      onSaved(existing.id);
    } catch (e) {
      setError((e as Error).message);
    }
  };

  const productName = products.find((p) => p.value === v.product)?.label;
  return (
    <Modal
      open
      onClose={onClose}
      title="New · App feature"
      maxWidth={620}
      footer={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button variant="primary" disabled={!ready || batch.isPending} onClick={save}>
            Save
          </Button>
        </>
      }
    >
      <Stack dir="col" gap={12} align="stretch">
        <FieldGrid>
          <TextField
            label="Feature Name"
            required
            value={v.name}
            onChange={(x) => set('name', x)}
            error={err('name')}
          />
          <ComboBoxField
            label="Product"
            required
            value={v.product}
            onChange={(x) => set('product', x)}
            placeholder="Choose a product from the Product Tree"
            options={products}
            error={err('product')}
          />
          <SelectField
            label="Type"
            value={v.type}
            onChange={(x) => set('type', x)}
            placeholder="Choose…"
            options={typeOptions}
          />
          <SelectField
            label="Priority"
            required
            value={v.priority}
            onChange={(x) => set('priority', x)}
            placeholder="Choose…"
            options={enumOptions('features', 'priority')}
            error={err('priority')}
          />
          <SelectField
            label="Release"
            value={v.release}
            onChange={(x) => set('release', x)}
            options={enumOptions('features', 'release_stage')}
            hint="Current = in the application today; Future = a planned enhancement"
          />
        </FieldGrid>
        <p className="ui-muted ak-hint">
          Saves one global app feature and switches it on for the chosen product (Standard). Other
          products can reuse it with Product Tree › App Features › Add Existing Feature.
        </p>
        {shown && existing && v.product && (
          <Note tone="amber" title="This feature already exists">
            {linked ? (
              <>
                “{existing.name}” is already associated with {productName}. No new feature is
                needed.
              </>
            ) : (
              <Stack dir="col" gap={8} align="start">
                <span>
                  Features are global: associate the existing “{existing.name}” with {productName}{' '}
                  instead of creating a duplicate.
                </span>
                <Button size="sm" disabled={batch.isPending} onClick={linkExisting}>
                  Associate existing feature
                </Button>
              </Stack>
            )}
          </Note>
        )}
        {error && (
          <Note tone="red" title="Not saved">
            {error}
          </Note>
        )}
      </Stack>
    </Modal>
  );
}

export function AddExistingFeaturesModal({
  node,
  rules,
  onClose,
}: {
  node: NodesRow;
  /** The Product Tree's loaded rules (what is already on, product names). */
  rules: Rules;
  onClose: () => void;
}) {
  const features = useFeatures();
  const links = useProductFeatures();
  const batch = useSaveBatch();
  const toast = useToast();
  const [q, setQ] = useState('');
  const [picked, setPicked] = useState<(string | number)[]>([]);
  const [availability, setAvailability] = useState('Standard');
  const [error, setError] = useState<string | null>(null);
  // Already on for this product (its own links, its base's, or through what it includes).
  const on = new Set(rules.featuresOf(node.id).map((f) => f.featureId));
  const usedBy = (id: string) =>
    (links.data ?? [])
      .filter((l) => l.feature_id === id)
      .map((l) => rules.node(l.product_id ?? '')?.name ?? l.product_id)
      .filter(Boolean)
      .join(', ');
  const available = (features.data ?? []).filter((f) => !on.has(f.id));
  const needle = q.trim().toLowerCase();
  const shown = available
    .filter(
      (f) =>
        !needle ||
        [f.name, f.id, f.type, f.priority, usedBy(f.id)].join(' ').toLowerCase().includes(needle),
    )
    .sort((a, b) => String(a.name).localeCompare(String(b.name)));

  const confirm = async () => {
    setError(null);
    try {
      // Re-read first: skip any feature linked to this product meanwhile (never a second link).
      const fresh = (await links.refetch()).data ?? [];
      const ids = picked
        .map(String)
        .filter((id) => !fresh.some((l) => l.product_id === node.id && l.feature_id === id));
      if (!ids.length) {
        setPicked([]);
        return setError('These features are already associated with this product.');
      }
      const rows: { id: string }[] = [...fresh];
      await batch.mutateAsync({
        upserts: [
          {
            table: 'product_features',
            rows: ids.map((featureId) => {
              const id = nextId('PF', rows);
              rows.push({ id });
              return {
                id,
                product_id: node.id,
                feature_id: featureId,
                availability: availability as 'Standard' | 'Optional',
              };
            }),
          },
        ],
      });
      toast({
        type: 'add',
        title: `${ids.length} feature${ids.length === 1 ? '' : 's'} associated`,
        desc: node.name ?? node.id,
      });
      onClose();
    } catch (e) {
      setError((e as Error).message);
    }
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={`Add Existing Feature · ${node.name ?? node.id}`}
      maxWidth={860}
      footer={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button
            variant="primary"
            disabled={!picked.length || batch.isPending || !links.data}
            onClick={confirm}
          >
            Associate{picked.length ? ` (${picked.length})` : ''}
          </Button>
        </>
      }
    >
      <Stack dir="col" gap={10} align="stretch">
        <div className="ak-toolrow">
          <div style={{ flex: 1, minWidth: 0 }}>
            <SearchInput
              value={q}
              onChange={setQ}
              placeholder="Search features, type, priority, products"
            />
          </div>
          <SelectField
            label="Availability"
            value={availability}
            onChange={setAvailability}
            options={AVAILABILITY}
          />
        </div>
        <Table<FeaturesRow>
          bare
          label="Existing app features"
          rows={shown}
          rowKey={(f) => f.id}
          selection={{ selected: picked, onChange: setPicked, rowLabel: (f) => f.name ?? f.id }}
          empty={
            !features.data
              ? 'Loading…'
              : available.length
                ? 'No feature matches the search.'
                : 'Every app feature is already on for this product.'
          }
          columns={[
            {
              header: 'Feature',
              cell: (f) => (
                <span className="ak-stack">
                  <b>{f.name ?? f.id}</b>
                  <span className="ui-muted ak-hint">{f.id}</span>
                </span>
              ),
            },
            { header: 'Type', cell: (f) => f.type ?? '—' },
            { header: 'Priority', cell: (f) => f.priority ?? '—' },
            { header: 'Release', cell: (f) => f.release_stage ?? '—' },
            { header: 'Status', cell: (f) => <StatusChip status={f.status ?? '—'} /> },
            {
              header: 'Used By',
              cell: (f) => usedBy(f.id) || <span className="ui-muted">No product yet</span>,
            },
          ]}
        />
        <p className="ui-muted ak-hint">
          Features already on for this product (its own, its base’s or through what it includes) are
          not listed. Associating links the same global feature; nothing is copied.
        </p>
        {error && (
          <Note tone="red" title="Not associated">
            {error}
          </Note>
        )}
      </Stack>
    </Modal>
  );
}

/** App Features › a feature's card › Associate products: link this one global feature to several
 *  products at once (core.product_features), never twice. The Product Tree reads the same links. */
export function AssociateProductsModal({
  feature,
  onClose,
}: {
  feature: FeaturesRow;
  onClose: () => void;
}) {
  const { rules } = useCoreRules();
  const links = useProductFeatures();
  const batch = useSaveBatch();
  const toast = useToast();
  const products = useProductOptions();
  const [q, setQ] = useState('');
  const [picked, setPicked] = useState<(string | number)[]>([]);
  const [availability, setAvailability] = useState('Standard');
  const [error, setError] = useState<string | null>(null);
  // Already switched on for a product (its own link, its base's, or through what it includes).
  const on = (productId: string) =>
    !!rules?.featuresOf(productId).some((f) => f.featureId === feature.id);
  const linked = new Set(
    (links.data ?? []).filter((l) => l.feature_id === feature.id).map((l) => l.product_id),
  );
  const available = products.filter((p) => !linked.has(p.value));
  const needle = q.trim().toLowerCase();
  const shown = available.filter(
    (p) => !needle || [p.label, p.value, p.detail].join(' ').toLowerCase().includes(needle),
  );

  const confirm = async () => {
    setError(null);
    try {
      // Re-read first: skip any product linked to this feature meanwhile (never a second link).
      const fresh = (await links.refetch()).data ?? [];
      const ids = picked
        .map(String)
        .filter((pid) => !fresh.some((l) => l.feature_id === feature.id && l.product_id === pid));
      if (!ids.length) {
        setPicked([]);
        return setError('This feature is already associated with these products.');
      }
      const rows: { id: string }[] = [...fresh];
      await batch.mutateAsync({
        upserts: [
          {
            table: 'product_features',
            rows: ids.map((productId) => {
              const id = nextId('PF', rows);
              rows.push({ id });
              return {
                id,
                product_id: productId,
                feature_id: feature.id,
                availability: availability as 'Standard' | 'Optional',
              };
            }),
          },
        ],
      });
      toast({
        type: 'add',
        title: `Associated with ${ids.length} product${ids.length === 1 ? '' : 's'}`,
        desc: feature.name ?? feature.id,
      });
      onClose();
    } catch (e) {
      setError((e as Error).message);
    }
  };

  type P = (typeof products)[number];
  return (
    <Modal
      open
      onClose={onClose}
      title={`Associate products · ${feature.name ?? feature.id}`}
      maxWidth={760}
      footer={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button
            variant="primary"
            disabled={!picked.length || batch.isPending || !links.data}
            onClick={confirm}
          >
            Associate{picked.length ? ` (${picked.length})` : ''}
          </Button>
        </>
      }
    >
      <Stack dir="col" gap={10} align="stretch">
        <div className="ak-toolrow">
          <div style={{ flex: 1, minWidth: 0 }}>
            <SearchInput value={q} onChange={setQ} placeholder="Search products or groups" />
          </div>
          <SelectField
            label="Availability"
            value={availability}
            onChange={setAvailability}
            options={AVAILABILITY}
          />
        </div>
        <Table<P>
          bare
          label="Products"
          rows={shown}
          rowKey={(p) => p.value}
          selection={{ selected: picked, onChange: setPicked, rowLabel: (p) => p.label }}
          empty={
            !rules
              ? 'Loading…'
              : available.length
                ? 'No product matches the search.'
                : 'This feature is already associated with every product.'
          }
          columns={[
            { header: 'Product', cell: (p) => <b>{p.label}</b> },
            { header: 'Group', cell: (p) => p.detail || '—' },
            {
              header: 'Already on',
              cell: (p) =>
                on(p.value) ? (
                  <Chip tone="blue">Inherited</Chip>
                ) : (
                  <span className="ui-muted">No</span>
                ),
            },
          ]}
        />
        <p className="ui-muted ak-hint">
          Products already associated are not listed. Associating links the same global feature;
          nothing is copied. Each link shows in Product Tree › App Features of that product.
        </p>
        {error && (
          <Note tone="red" title="Not associated">
            {error}
          </Note>
        )}
      </Stack>
    </Modal>
  );
}
