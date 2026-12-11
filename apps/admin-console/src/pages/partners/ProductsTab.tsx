// Assigned Products: the existing PLATFORM -> partner rows in core.subscriptions, the same rows the
// Product Tree's Partners tab writes and the Partner Portal reads (rules.dealerProducts: Active or
// Trial rows, plus what they include). Products and their details come from the Product Tree;
// nothing is copied. One grid shows every product the partner gets: direct assignments and the
// products included through them (assignments.ts, shared with the Product Tree's Partners tab).
// Column names are the Product Tree's field names. Assign, status and remove save at once; each is
// logged for the partner and for the product.
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Button,
  ComboBoxField,
  IconButton,
  InlineSelect,
  Loading,
  Modal,
  Note,
  SearchInput,
  StatusChip,
  Table,
  useToast,
} from '@iotify/ui';
import {
  useDevice,
  useNodes,
  useSaveBatch,
  useSubscriptions,
  type DealersRow,
  type NodesRow,
  type SubscriptionsRow,
} from '@iotify/data';
import { enumOptions, nextId, useCoreRules } from '@iotify/app-kit';
import { shortDate, today } from '../product-tree/stats';
import { useActivity } from '../product-tree/activity';
import { usePartnerLog } from './activity';
import { assignmentStopCheck, partnerAssignments, type Assignment } from './assignments';

interface Row extends Assignment {
  node: NodesRow | undefined;
}

export function ProductsTab({ dealer }: { dealer: DealersRow }) {
  const navigate = useNavigate();
  const nodes = useNodes();
  const subs = useSubscriptions();
  const devices = useDevice();
  const { rules } = useCoreRules();
  const save = useSaveBatch();
  const update = useSaveBatch();
  const del = useSaveBatch();
  const productLog = useActivity();
  const partnerLog = usePartnerLog();
  const toast = useToast();
  const [pick, setPick] = useState('');
  const [q, setQ] = useState('');
  const [removing, setRemoving] = useState<Row | null>(null);
  if (!subs.data || !nodes.data || !devices.data || !rules) return <Loading />;
  const onError = (e: Error) => toast({ type: 'error', title: 'Not saved', desc: e.message });
  const partnerName = dealer.name ?? dealer.id;
  const nodeOf = (id?: string | null) => nodes.data?.find((n) => n.id === id);
  const nameOf = (id?: string | null) => nodeOf(id)?.name ?? id ?? '';
  const all = partnerAssignments(rules, subs.data).filter((a) => a.dealerId === dealer.id);
  const direct = new Set(all.filter((a) => a.sub).map((a) => a.productId));
  const needle = q.trim().toLowerCase();
  const rows: Row[] = all
    .map((a) => ({ ...a, node: nodeOf(a.productId) }))
    .filter(
      (r) =>
        !needle ||
        [
          r.node?.name,
          r.node?.code,
          rules.groupPath(r.productId),
          r.node?.kind,
          r.node?.category,
          ...r.through.map(nameOf),
        ]
          .join(' ')
          .toLowerCase()
          .includes(needle),
    )
    // Direct assignments first, then included products; each by name.
    .sort(
      (a, b) =>
        Number(!a.sub) - Number(!b.sub) || String(a.node?.name).localeCompare(String(b.node?.name)),
    );
  const products = nodes.data.filter((n) => n.type === 'Product' && !direct.has(n.id));

  const assign = () => {
    // One direct assignment per partner and product: refused here if it already exists.
    if (direct.has(pick)) return toast({ type: 'warning', title: 'Already assigned' });
    const id = nextId('SUB', subs.data ?? []);
    save.mutate(
      {
        upserts: [
          {
            table: 'subscriptions',
            rows: [
              {
                id,
                seller_id: 'PLATFORM',
                buyer_id: dealer.id,
                product_id: pick,
                status: 'Active',
                start: today(),
              },
            ],
          },
          {
            table: 'product_activity',
            rows: productLog(pick, [
              {
                action: 'Partner assigned',
                field: partnerName,
                ref_table: 'subscriptions',
                ref_id: id,
              },
            ]),
          },
          {
            table: 'partner_activity',
            rows: partnerLog(dealer.id, [
              {
                action: 'Product assigned',
                description: nameOf(pick),
                ref_table: 'subscriptions',
                ref_id: id,
              },
            ]),
          },
        ],
      },
      {
        onError,
        onSuccess: () => {
          setPick('');
          toast({ type: 'add', title: 'Product assigned' });
        },
      },
    );
  };

  // Stopping an assignment while the partner still holds stock for it is refused (assignments.ts).
  const stopCheck = (sub: SubscriptionsRow) =>
    assignmentStopCheck(rules, subs.data ?? [], devices.data ?? [], sub, partnerName);
  const setStatus = (sub: SubscriptionsRow, v: string) => {
    if (rules.isActiveSubscription(sub) && !rules.isActiveSubscription({ status: v })) {
      const { refused, note } = stopCheck(sub);
      if (refused) return toast({ type: 'error', title: 'Status not changed', desc: refused });
      if (note) toast({ title: note });
    }
    update.mutate(
      {
        updates: [
          {
            table: 'subscriptions',
            rows: [{ id: sub.id, status: v as SubscriptionsRow['status'] }],
          },
        ],
        upserts: [
          {
            table: 'product_activity',
            rows: productLog(sub.product_id ?? '', [
              {
                action: 'Partner status changed',
                field: partnerName,
                old_value: sub.status ?? null,
                new_value: v,
                ref_table: 'subscriptions',
                ref_id: sub.id,
              },
            ]),
          },
          {
            table: 'partner_activity',
            rows: partnerLog(dealer.id, [
              {
                action: 'Product assignment status changed',
                description: `${nameOf(sub.product_id)}: ${sub.status ?? '—'} → ${v}`,
                ref_table: 'subscriptions',
                ref_id: sub.id,
              },
            ]),
          },
        ],
      },
      { onError, onSuccess: () => toast({ title: 'Status saved' }) },
    );
  };

  const remove = (sub: SubscriptionsRow) =>
    del.mutate(
      {
        deletes: [{ table: 'subscriptions', keys: [{ id: sub.id }] }],
        upserts: [
          {
            table: 'product_activity',
            rows: productLog(sub.product_id ?? '', [
              {
                action: 'Partner removed',
                field: partnerName,
                ref_table: 'subscriptions',
                ref_id: sub.id,
              },
            ]),
          },
          {
            table: 'partner_activity',
            rows: partnerLog(dealer.id, [
              {
                action: 'Product removed',
                description: nameOf(sub.product_id),
                ref_table: 'subscriptions',
                ref_id: sub.id,
              },
            ]),
          },
        ],
      },
      {
        onSuccess: () => {
          setRemoving(null);
          toast({ type: 'delete', title: 'Assignment removed' });
        },
      },
    );

  const directCount = all.filter((a) => a.sub).length;
  const includedCount = all.length - directCount;
  const removeCheck: { refused?: string; note?: string } = removing?.sub
    ? stopCheck(removing.sub)
    : {};
  return (
    <>
      <section className="ak-section">
        <div className="ak-toolrow ak-toolrow--wrap">
          <ComboBoxField
            label="Assign a product"
            value={pick}
            onChange={setPick}
            placeholder="Choose a product from the Product Tree"
            options={products
              .sort((a, b) => String(a.name).localeCompare(String(b.name)))
              .map((n) => ({
                value: n.id,
                label: `${n.name ?? n.id}${n.status && n.status !== 'Active' ? ` (${n.status})` : ''}`,
                detail: [n.code, rules.groupPath(n.id), n.kind].filter(Boolean).join(' · '),
              }))}
          />
          <Button variant="primary" disabled={!pick || save.isPending} onClick={assign}>
            Assign
          </Button>
          <span className="ak-toolbar__grow" />
          <SearchInput value={q} onChange={setQ} placeholder="Search assigned products" />
        </div>
        {/* Narrow screens: the grid scrolls sideways inside the card instead of running past it. */}
        <div style={{ overflowX: 'auto' }}>
          <Table<Row>
            bare
            label="Assigned products"
            rows={rows}
            rowKey={(r) => r.key}
            empty={
              all.length
                ? 'No assigned product matches the search.'
                : 'No product is assigned to this partner yet.'
            }
            columns={[
              { header: 'Product Name', cell: (r) => <b>{r.node?.name ?? r.productId}</b> },
              { header: 'Product Code', cell: (r) => r.node?.code ?? '—' },
              { header: 'Parent Group', cell: (r) => rules.groupPath(r.productId) || 'Top level' },
              { header: 'Product Kind', cell: (r) => r.node?.kind ?? '—' },
              { header: 'Category', cell: (r) => r.node?.category ?? '—' },
              {
                header: 'Product Status',
                cell: (r) => <StatusChip status={r.node?.status ?? '—'} />,
              },
              {
                header: 'Assigned Through',
                cell: (r) => (r.sub ? 'Direct' : `Included in ${r.through.map(nameOf).join(', ')}`),
              },
              {
                header: 'Assignment Status',
                width: 170,
                cell: (r) =>
                  r.sub ? (
                    <InlineSelect
                      label={`Assignment status for ${r.node?.name ?? r.productId}`}
                      value={r.sub.status ?? 'Active'}
                      options={enumOptions('subscriptions', 'status')}
                      onChange={(v: string) => r.sub && setStatus(r.sub, v)}
                    />
                  ) : (
                    <span className="ui-muted">As its package</span>
                  ),
              },
              {
                header: 'Assignment Date',
                cell: (r) => (r.sub ? shortDate(r.sub.start ?? r.sub.created_at) : '—'),
              },
              {
                header: 'Actions',
                align: 'right',
                width: 90,
                cell: (r) => (
                  <span className="ak-actions">
                    <IconButton
                      icon="tree"
                      label={`Open ${r.node?.name ?? r.productId} in the Product Tree`}
                      onClick={() => navigate(`/tree/${r.productId}`)}
                    />
                    {r.sub && (
                      <IconButton
                        icon="trash"
                        label={`Remove ${r.node?.name ?? r.productId}`}
                        onClick={() => {
                          del.reset();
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
        <p className="ui-muted ak-hint">
          {directCount} assigned directly
          {includedCount ? `, ${includedCount} included through a package or bundle` : ''}. The
          partner is offered these products in the Partner Portal (quotes, settings, compatibility)
          while the assignment is Active or Trial. Product details come from the Product Tree.
          Assign, status and remove save at once.
        </p>
      </section>
      <Modal
        open={!!removing}
        onClose={() => setRemoving(null)}
        title="Remove this product assignment?"
        maxWidth={460}
        footer={
          <>
            <Button onClick={() => setRemoving(null)}>{del.error ? 'Close' : 'Cancel'}</Button>
            {!del.error && !removeCheck.refused && (
              <Button
                variant="danger"
                disabled={del.isPending}
                onClick={() => removing?.sub && remove(removing.sub)}
              >
                Remove
              </Button>
            )}
          </>
        }
      >
        {del.error ? (
          <Note tone="red">
            <b>Not removed.</b> {del.error.message}
          </Note>
        ) : removeCheck.refused ? (
          <Note tone="red" role="alert">
            <b>Can't remove yet.</b> {removeCheck.refused}
          </Note>
        ) : (
          <p style={{ margin: 0 }}>
            {partnerName} will no longer be offered {removing?.node?.name ?? removing?.productId} in
            the Partner Portal. Their existing customers keep their own subscriptions. To pause
            instead, set the status to Suspended.
            {removeCheck.note ? ` ${removeCheck.note}` : ''}
          </p>
        )}
      </Modal>
    </>
  );
}
