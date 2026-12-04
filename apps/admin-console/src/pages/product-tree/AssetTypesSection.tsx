// Application Asset Types of the product selected in the tree: only its own types (from
// core.product_asset_types) with their chosen subtypes (core.product_asset_subtypes) underneath.
// + Add Asset Type: pick an existing master type or create one, then tick subtypes (or create
// one). Edit changes the subtypes; Remove takes the type (and its subtypes) off this product only.
// Masters: core.asset_types and core.asset_subtypes; nothing is copied per product.
// Each action saves at once, with its activity-log row, in one transaction.
import { useState } from 'react';
import {
  Button,
  CheckboxField,
  Chip,
  ComboBoxField,
  EmptyState,
  IconButton,
  Modal,
  Note,
  SelectField,
  TextField,
  useToast,
} from '@iotify/ui';
import {
  useAssetSubtypes,
  useAssetTypes,
  useProductAssetSubtypes,
  useProductAssetTypes,
  useSaveBatch,
  type AssetTypesRow,
  type Batch,
  type NodesRow,
} from '@iotify/data';
import { enumOptions, nextId } from '@iotify/app-kit';
import { useActivity } from './activity';

interface Draft {
  /** Existing link row when editing; undefined when adding. */
  linkId?: string;
  typeId: string;
  newType: string;
  newCategory: string;
  subtypes: Set<string>;
  newSubtype: string;
}

export function AssetTypesSection({ node }: { node: NodesRow }) {
  const types = useAssetTypes();
  const subtypes = useAssetSubtypes();
  const links = useProductAssetTypes();
  const subLinks = useProductAssetSubtypes();
  const batch = useSaveBatch();
  const activity = useActivity();
  const toast = useToast();
  const [draft, setDraft] = useState<Draft | null>(null);
  const [removing, setRemoving] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const mine = (links.data ?? []).filter((l) => l.product_id === node.id);
  const mineSubs = (subLinks.data ?? []).filter((l) => l.product_id === node.id);
  const typeName = (id: string | null | undefined) =>
    types.data?.find((t) => t.id === id)?.name ?? id ?? '';
  const subsOf = (typeId: string) =>
    (subtypes.data ?? [])
      .filter((s) => s.asset_type_id === typeId)
      .sort((a, b) => (a.sort ?? 0) - (b.sort ?? 0) || a.name.localeCompare(b.name));
  const chosenSubs = (typeId: string) =>
    new Set(
      mineSubs
        .filter((l) => subsOf(typeId).some((s) => s.id === l.asset_subtype_id))
        .map((l) => l.asset_subtype_id),
    );

  const run = (b: Batch, entry: Parameters<typeof activity>[1][number], title: string) =>
    batch.mutate(
      {
        ...b,
        upserts: [
          ...(b.upserts ?? []),
          { table: 'product_activity', rows: activity(node.id, [entry]) },
        ],
      },
      {
        onError: (e) => setError(e.message),
        onSuccess: () => {
          setDraft(null);
          setRemoving(null);
          setError(null);
          toast({ type: 'update', title });
        },
      },
    );

  const submit = () => {
    if (!draft) return;
    setError(null);
    const upserts: Batch['upserts'] = [];
    const deletes: Batch['deletes'] = [];
    let typeId = draft.typeId;
    // A new master asset type (only when no existing one has that name).
    if (!typeId) {
      const n = draft.newType.trim();
      if (!n) return setError('Choose an asset type or enter a new one.');
      const dup = types.data?.find((t) => (t.name ?? '').trim().toLowerCase() === n.toLowerCase());
      if (dup) typeId = dup.id;
      else {
        typeId = nextId('AT', types.data ?? []);
        upserts.push({
          table: 'asset_types',
          rows: [
            {
              id: typeId,
              name: n,
              category: (draft.newCategory || null) as AssetTypesRow['category'],
            },
          ],
        });
      }
    }
    if (!draft.linkId && mine.some((l) => l.asset_type_id === typeId))
      return setError(`${typeName(typeId)} is already assigned to this product.`);
    const allSubs = [...(subtypes.data ?? [])];
    const newNames = new Map<string, string>();
    const picked = new Set(draft.subtypes);
    // A new subtype under this type (reuses one with the same name).
    const ns = draft.newSubtype.trim();
    if (ns) {
      const dup = subsOf(typeId).find((s) => s.name.trim().toLowerCase() === ns.toLowerCase());
      if (dup) picked.add(dup.id);
      else {
        const id = nextId('AST', allSubs);
        upserts.push({
          table: 'asset_subtypes',
          rows: [{ id, asset_type_id: typeId, name: ns, sort: subsOf(typeId).length + 1 }],
        });
        picked.add(id);
        newNames.set(id, ns);
      }
    }
    if (!draft.linkId)
      upserts.push({
        table: 'product_asset_types',
        rows: [{ id: nextId('PA', links.data ?? []), product_id: node.id, asset_type_id: typeId }],
      });
    const before = chosenSubs(typeId);
    const added = [...picked].filter((s) => !before.has(s));
    if (added.length) {
      const first = Number(nextId('PAS', subLinks.data ?? []).replace(/^PAS/, '')) || 1;
      upserts.push({
        table: 'product_asset_subtypes',
        rows: added.map((s, i) => ({
          id: `PAS${first + i}`,
          product_id: node.id,
          asset_subtype_id: s,
        })),
      });
    }
    const gone = mineSubs.filter(
      (l) => before.has(l.asset_subtype_id) && !picked.has(l.asset_subtype_id),
    );
    if (gone.length)
      deletes.push({ table: 'product_asset_subtypes', keys: gone.map((l) => ({ id: l.id })) });
    const subName = (id: string) =>
      allSubs.find((s) => s.id === id)?.name ?? newNames.get(id) ?? id;
    run(
      { upserts, deletes },
      {
        action: draft.linkId ? 'Asset subtypes changed' : 'Asset type added',
        field: typeName(typeId) || draft.newType.trim(),
        new_value: [...picked].map(subName).join(', ') || null,
        ref_table: 'product_asset_types',
      },
      draft.linkId ? 'Asset type updated' : 'Asset type added',
    );
  };

  const remove = (linkId: string) => {
    const link = mine.find((l) => l.id === linkId);
    if (!link) return;
    const subs = mineSubs.filter((l) =>
      subsOf(link.asset_type_id ?? '').some((s) => s.id === l.asset_subtype_id),
    );
    run(
      {
        deletes: [
          { table: 'product_asset_types', keys: [{ id: linkId }] },
          ...(subs.length
            ? [{ table: 'product_asset_subtypes' as const, keys: subs.map((s) => ({ id: s.id })) }]
            : []),
        ],
      },
      {
        action: 'Asset type removed',
        field: typeName(link.asset_type_id),
        ref_table: 'product_asset_types',
      },
      'Asset type removed',
    );
  };

  const draftSubs = draft ? subsOf(draft.typeId) : [];
  return (
    <section className="ak-section">
      <div className="ak-sechead-row">
        <h3 className="ak-sechead">Application Asset Types</h3>
        <Button
          size="sm"
          onClick={() => {
            setError(null);
            setDraft({
              typeId: '',
              newType: '',
              newCategory: '',
              subtypes: new Set(),
              newSubtype: '',
            });
          }}
        >
          + Add Asset Type
        </Button>
      </div>
      {mine.length ? (
        <div className="ak-tiles">
          {mine.map((l) => {
            const t = types.data?.find((x) => x.id === l.asset_type_id);
            const subs = subsOf(l.asset_type_id ?? '').filter((s) =>
              chosenSubs(l.asset_type_id ?? '').has(s.id),
            );
            return (
              <div key={l.id} className="ak-tile">
                <div className="ak-tile__head">
                  <b>{t?.name ?? l.asset_type_id}</b>
                  {t?.category && <span className="ui-muted ak-hint">{t.category}</span>}
                  <span className="ak-toolbar__grow" />
                  <IconButton
                    icon="edit"
                    label={`Edit ${t?.name ?? ''} subtypes`}
                    onClick={() => {
                      setError(null);
                      setDraft({
                        linkId: l.id,
                        typeId: l.asset_type_id ?? '',
                        newType: '',
                        newCategory: '',
                        subtypes: chosenSubs(l.asset_type_id ?? ''),
                        newSubtype: '',
                      });
                    }}
                  />
                  <IconButton
                    icon="trash"
                    label={`Remove ${t?.name ?? ''}`}
                    onClick={() => {
                      setError(null);
                      setRemoving(l.id);
                    }}
                  />
                </div>
                {subs.length > 0 && (
                  <div className="ak-nodehead__chips">
                    {subs.map((s) => (
                      <Chip key={s.id}>{s.name}</Chip>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      ) : (
        <EmptyState>No asset types assigned to this product yet.</EmptyState>
      )}

      <Modal
        open={!!draft}
        onClose={() => setDraft(null)}
        title={draft?.linkId ? `Edit ${typeName(draft.typeId)}` : 'Add Asset Type'}
        maxWidth={480}
        footer={
          <>
            <Button onClick={() => setDraft(null)}>Cancel</Button>
            <Button variant="primary" disabled={batch.isPending} onClick={submit}>
              Save
            </Button>
          </>
        }
      >
        {draft && (
          <div className="ak-section">
            {!draft.linkId && (
              <>
                <ComboBoxField
                  label="Asset type"
                  value={draft.typeId}
                  placeholder="Choose an existing asset type"
                  options={(types.data ?? [])
                    .filter((t) => !mine.some((l) => l.asset_type_id === t.id))
                    .map((t) => ({
                      value: t.id,
                      label: t.name ?? t.id,
                      detail: t.category ?? undefined,
                    }))}
                  onChange={(v) =>
                    setDraft({ ...draft, typeId: v, subtypes: new Set(), newType: '' })
                  }
                />
                {!draft.typeId && (
                  <div className="ak-grid3">
                    <TextField
                      label="Or a new asset type"
                      value={draft.newType}
                      placeholder="Name"
                      onChange={(v) => setDraft({ ...draft, newType: v })}
                    />
                    <SelectField
                      label="Category"
                      value={draft.newCategory}
                      placeholder="—"
                      options={enumOptions('asset_types', 'category')}
                      onChange={(v) => setDraft({ ...draft, newCategory: v })}
                    />
                  </div>
                )}
              </>
            )}
            {(draft.typeId || draft.newType.trim()) && (
              <>
                <span className="ui-muted ak-hint">Subtypes for this product</span>
                {draftSubs.length > 0 && (
                  <div className="ak-checkrow">
                    {draftSubs.map((s) => (
                      <CheckboxField
                        key={s.id}
                        label={s.name}
                        checked={draft.subtypes.has(s.id)}
                        onChange={(on) => {
                          const x = new Set(draft.subtypes);
                          if (on) x.add(s.id);
                          else x.delete(s.id);
                          setDraft({ ...draft, subtypes: x });
                        }}
                      />
                    ))}
                  </div>
                )}
                <TextField
                  label="New subtype (optional)"
                  value={draft.newSubtype}
                  placeholder="e.g. Pickup"
                  onChange={(v) => setDraft({ ...draft, newSubtype: v })}
                />
              </>
            )}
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
        title={`Remove ${typeName(mine.find((l) => l.id === removing)?.asset_type_id)}?`}
        maxWidth={440}
        footer={
          <>
            <Button onClick={() => setRemoving(null)}>Cancel</Button>
            <Button
              variant="danger"
              disabled={batch.isPending}
              onClick={() => removing && remove(removing)}
            >
              Remove
            </Button>
          </>
        }
      >
        <p style={{ margin: 0 }}>
          The asset type and its subtypes are removed from {node.name} only. The asset type stays in
          the master list and on other products.
        </p>
        {error && (
          <Note tone="red" role="alert">
            <b>Not removed.</b> {error}
          </Note>
        )}
      </Modal>
    </section>
  );
}
