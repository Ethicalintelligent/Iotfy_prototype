// IT-0036. Administration › Groups, rebuilt in React from the owner's page
// (Groups.html, removed in IT-0037 (git history), the reference): same layout, texts and behaviour. Groups are read
// and saved in Neon (core.asset_group) through @iotify/data, instead of the page's built-in demo
// data. Vehicles point to their group by id (core.tracked_asset.group_id); users keep the group's
// name (core.app_user.asset_group), so a rename updates users, and a delete takes the group off
// users in the same transaction (IT-0040). A group that still has vehicles cannot be deleted (P-0063).
import { useMemo, useState, type FormEvent } from 'react';
import { useNextIds, useSaveBatch, useTrackedAsset, type Batch } from '@iotify/data';
import { nid, useFleetAssets, useFleetGroups, useFleetUsers } from '../fleet-rows';
import type { ScreenContext } from '@iotify/app-kit';
import { useLanguage, useT } from '@iotify/ui';
import {
  Card,
  ErrorState,
  Field,
  FormGrid,
  Icon,
  Input,
  Loading,
  Modal,
  SmartTrackPage,
  Table,
  Dropdown,
} from '../smart-track/kit';
import './groups.css';
import { NS } from './locales';

interface Group {
  id: string;
  name: string;
  parentId: string | null;
}

/** Groups as a tree, in name order: each group followed by its sub-groups (as in the original). */
function tree(groups: Group[]): { g: Group; depth: number }[] {
  const ids = new Set(groups.map((g) => g.id));
  const children = new Map<string | null, Group[]>();
  for (const g of groups) {
    const parent = g.parentId && ids.has(g.parentId) ? g.parentId : null;
    children.set(parent, [...(children.get(parent) ?? []), g]);
  }
  const out: { g: Group; depth: number }[] = [];
  const walk = (parent: string | null, depth: number) =>
    [...(children.get(parent) ?? [])]
      .sort((a, b) => a.name.localeCompare(b.name))
      .forEach((g) => {
        out.push({ g, depth });
        walk(g.id, depth + 1);
      });
  walk(null, 0);
  return out;
}

export default function GroupsScreen({ companyId, readOnly }: ScreenContext) {
  const canEdit = !readOnly;
  const query = useFleetGroups(companyId);
  const groups: Group[] = useMemo(
    () =>
      (query.data ?? []).map((r) => ({ id: r.id, name: r.name, parentId: r.parent_id ?? null })),
    [query.data],
  );
  const [editing, setEditing] = useState<Group | 'new' | null>(null);
  const [deleting, setDeleting] = useState<Group | null>(null);
  const rows = tree(groups);
  const names = new Map(groups.map((g) => [g.id, g.name]));
  // Own vehicles per group (core.tracked_asset.group_id, every status).
  const assets = useFleetAssets(companyId);
  const vehicleCount = useMemo(() => {
    const m = new Map<string, number>();
    for (const a of assets.data ?? [])
      if (a.group_id) m.set(a.group_id, (m.get(a.group_id) ?? 0) + 1);
    return m;
  }, [assets.data]);
  const t = useT(NS);
  const { dir } = useLanguage();

  return (
    <SmartTrackPage scope="st-groups">
      <Card
        title={t('title')}
        subtitle={t('subtitle')}
        icon="List"
        tone="orange"
        actions={
          canEdit && (
            <button
              type="button"
              className="td-btn td-btn--primary"
              onClick={() => setEditing('new')}
            >
              <Icon name="Plus" size={16} />
              {t('add')}
            </button>
          )
        }
      >
        {query.isPending ? (
          <Loading />
        ) : query.isError ? (
          <ErrorState message={query.error?.message ?? ''} onRetry={() => void query.refetch()} />
        ) : (
          <Table
            rows={rows}
            rowKey={(r) => r.g.id}
            onRowClick={canEdit ? (r) => setEditing(r.g) : undefined}
            empty={t('empty')}
            columns={[
              {
                key: 'name',
                header: t('col.group'),
                render: ({ g, depth }) => (
                  <strong style={{ paddingInlineStart: depth * 20 }}>
                    {depth > 0 && (dir === 'rtl' ? '┘ ' : '└ ')}
                    {g.name}
                  </strong>
                ),
              },
              {
                key: 'parent',
                header: t('col.parent'),
                render: ({ g }) =>
                  g.parentId ? names.get(g.parentId) : <span className="muted">{t('topLevel')}</span>,
              },
              ...(canEdit
                ? [
                    {
                      key: 'actions',
                      header: '',
                      align: 'right' as const,
                      render: ({ g }: { g: Group }) => {
                        // P-0063: a group with its own vehicles (any status) cannot be deleted.
                        const hasVehicles = (vehicleCount.get(g.id) ?? 0) > 0;
                        return (
                          <span
                            title={hasVehicles ? t('hasVehicles') : undefined}
                            style={{ display: 'inline-flex' }}
                            onClick={(e) => e.stopPropagation()}
                          >
                            <button
                              type="button"
                              className="td-icon-btn td-icon-btn--sm tone-red"
                              aria-label={t('deleteNamed', { name: g.name })}
                              disabled={hasVehicles || !assets.data}
                              style={hasVehicles ? { opacity: 0.4, cursor: 'not-allowed' } : undefined}
                              onClick={(e) => {
                                e.stopPropagation();
                                setDeleting(g);
                              }}
                            >
                              <Icon name="RowDelete" size={15} />
                            </button>
                          </span>
                        );
                      },
                    },
                  ]
                : []),
            ]}
          />
        )}
      </Card>
      {editing && (
        <GroupForm
          companyId={companyId}
          group={editing === 'new' ? null : editing}
          all={groups}
          onClose={() => setEditing(null)}
        />
      )}
      {deleting && (
        <DeleteGroup
          companyId={companyId}
          group={deleting}
          all={groups}
          onClose={() => setDeleting(null)}
        />
      )}
    </SmartTrackPage>
  );
}

/** Vehicles and users that carry a group's name (core keeps the name, not the id). */
function useNamedBy(companyId: string) {
  const assets = useFleetAssets(companyId);
  const users = useFleetUsers(companyId);
  return (name: string) => ({
    assets: (assets.data ?? []).filter((a) => a.asset_group === name).map((a) => a.id),
    users: (users.data ?? []).filter((u) => u.asset_group === name).map((u) => u.id),
  });
}

function GroupForm({
  companyId,
  group,
  all,
  onClose,
}: {
  companyId: string;
  group: Group | null;
  all: Group[];
  onClose: () => void;
}) {
  const save = useSaveBatch();
  const namedBy = useNamedBy(companyId);
  const [name, setName] = useState(group?.name ?? '');
  const [parentId, setParentId] = useState(group?.parentId ?? '');
  const [errors, setErrors] = useState<{ name?: string }>({});
  const t = useT(NS);

  // A group cannot move under itself or one of its own sub-groups.
  const blocked = new Set<string>();
  if (group) {
    blocked.add(group.id);
    for (let grew = true; grew;) {
      grew = false;
      for (const g of all)
        if (g.parentId && blocked.has(g.parentId) && !blocked.has(g.id)) {
          blocked.add(g.id);
          grew = true;
        }
    }
  }

  const nextIds = useNextIds();
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const clean = name.trim();
    if (!clean) return setErrors({ name: t('required') });
    setErrors({});
    const now = new Date().toISOString();
    const batch: Batch = group
      ? {
          updates: [
            {
              table: 'asset_group',
              rows: [
                { id: Number(group.id), name: clean, parent_id: nid(parentId), updated_at: now },
              ],
            },
          ],
        }
      : {
          upserts: [
            {
              table: 'asset_group',
              rows: [
                {
                  id: (await nextIds('asset_group'))[0]!,
                  public_id: crypto.randomUUID(),
                  company_id: Number(companyId),
                  name: clean,
                  parent_id: nid(parentId),
                  solution_code: 'VEHICLE',
                },
              ],
            },
          ],
        };
    if (group && clean !== group.name) {
      // Vehicles follow by group_id; users keep the name.
      const linked = namedBy(group.name);
      if (linked.users.length)
        batch.updates!.push({
          table: 'app_user',
          rows: linked.users.map((id) => ({ id: Number(id), asset_group: clean })),
        });
    }
    save.mutate(batch, { onSuccess: onClose });
  };

  return (
    <Modal
      title={group ? t('editTitle', { name: group.name }) : t('addTitle')}
      onClose={onClose}
      width={520}
      footer={
        <>
          <button type="button" className="td-btn td-btn--ghost" onClick={onClose}>
            {t('cancel')}
          </button>
          <button
            type="submit"
            form="group-form"
            className="td-btn td-btn--primary"
            disabled={save.isPending}
          >
            {save.isPending ? t('saving') : t('save')}
          </button>
        </>
      }
    >
      <form id="group-form" onSubmit={submit} noValidate className="gp-stack">
        {save.isError && <ErrorState message={save.error.message} />}
        <FormGrid>
          <Field label={t('name')} required error={errors.name}>
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={120}
              autoFocus
              placeholder={t('namePh')}
            />
          </Field>
          <Field label={t('parent')}>
            <Dropdown
              block
              className="gp-ddl"
              value={parentId}
              onChange={setParentId}
              placeholder={t('parentNone')}
              options={tree(all)
                .filter(({ g }) => !blocked.has(g.id))
                .map(({ g, depth }) => ({ value: g.id, label: `${'— '.repeat(depth)}${g.name}` }))}
            />
          </Field>
        </FormGrid>
      </form>
    </Modal>
  );
}

function DeleteGroup({
  companyId,
  group,
  all,
  onClose,
}: {
  companyId: string;
  group: Group;
  all: Group[];
  onClose: () => void;
}) {
  const save = useSaveBatch();
  const namedBy = useNamedBy(companyId);
  const [refused, setRefused] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);
  // The group's own vehicles, any status (P-0063), read again from Neon when Delete is confirmed.
  const ownVehicles = useTrackedAsset(
    { company_id: Number(companyId), group_id: Number(group.id) },
    { enabled: !!Number(companyId) },
  );
  const t = useT(NS);

  const remove = async () => {
    // Same rule as the original: sub-groups must be moved or deleted first.
    if (all.some((g) => g.parentId === group.id))
      return setRefused(t('subgroupsFirst'));
    setRefused(null);
    // P-0063: vehicles may have been added since the list was shown, so check again now.
    setChecking(true);
    const fresh = await ownVehicles.refetch();
    setChecking(false);
    if (fresh.error) return setRefused(fresh.error.message);
    const n = fresh.data?.length ?? 0;
    if (n > 0) return setRefused(t('hasVehiclesNow', { name: group.name, n }));
    const linked = namedBy(group.name);
    const updates: Batch['updates'] = [];
    // Users keep the group's name and lose it with the group (they do not block the delete).
    if (linked.users.length)
      updates.push({
        table: 'app_user',
        rows: linked.users.map((id) => ({ id: Number(id), asset_group: null })),
      });
    save.mutate(
      { updates, deletes: [{ table: 'asset_group', keys: [{ id: Number(group.id) }] }] },
      { onSuccess: onClose },
    );
  };

  return (
    <Modal
      title={t('deleteTitle')}
      onClose={onClose}
      width={440}
      footer={
        <>
          <button type="button" className="td-btn td-btn--ghost" onClick={onClose}>
            {t('cancel')}
          </button>
          <button
            type="button"
            className="td-btn gp-btn-danger"
            disabled={save.isPending || checking}
            onClick={() => void remove()}
          >
            {save.isPending || checking ? t('deleting') : t('delete')}
          </button>
        </>
      }
    >
      <p style={{ margin: 0 }}>
        {t('deleteBefore')}
        <strong>{group.name}</strong>
        {t('deleteAfter')}
      </p>
      {(refused || save.isError) && <ErrorState message={refused ?? save.error!.message} />}
    </Modal>
  );
}
