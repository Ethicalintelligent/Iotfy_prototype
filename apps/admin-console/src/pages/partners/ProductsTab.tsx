// Assigned Products: the existing PLATFORM -> partner rows in core.subscriptions, the same rows the
// Product Tree's Partners tab writes and the Partner Portal reads (rules.dealerProducts: Active or
// Trial rows, plus what they include). Products come from the Product Tree; nothing is copied.
// Assign, status and remove save at once; each is logged for the partner and for the product.
import { useState } from 'react';
import {
  Button,
  Chip,
  ComboBoxField,
  IconButton,
  InlineSelect,
  Loading,
  Modal,
  Note,
  SearchInput,
  Subhead,
  Table,
  useToast,
} from '@iotify/ui';
import {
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

interface Row {
  id: string;
  sub: SubscriptionsRow;
  node: NodesRow | undefined;
}

const classification = (n: NodesRow | undefined) =>
  [n?.category, n?.kind].filter(Boolean).join(' · ') || '—';

export function ProductsTab({ dealer }: { dealer: DealersRow }) {
  const nodes = useNodes();
  const subs = useSubscriptions();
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
  if (!subs.data || !nodes.data) return <Loading />;
  const onError = (e: Error) => toast({ type: 'error', title: 'Not saved', desc: e.message });
  const partnerName = dealer.name ?? dealer.id;
  const nodeOf = (id?: string | null) => nodes.data?.find((n) => n.id === id);
  const nameOf = (id?: string | null) => nodeOf(id)?.name ?? id ?? '';
  const mine = subs.data.filter((s) => s.seller_id === 'PLATFORM' && s.buyer_id === dealer.id);
  const direct = new Set(mine.map((s) => s.product_id));
  const needle = q.trim().toLowerCase();
  const rows: Row[] = mine
    .map((s) => ({ id: s.id, sub: s, node: nodeOf(s.product_id) }))
    .filter(
      (r) =>
        !needle ||
        [r.node?.name, r.node?.code, classification(r.node)]
          .join(' ')
          .toLowerCase()
          .includes(needle),
    )
    .sort((a, b) => String(a.node?.name).localeCompare(String(b.node?.name)));
  // Products the partner gets only through something it has (a package or "includes").
  const indirect = [...(rules?.dealerProducts(dealer.id) ?? [])].filter((p) => !direct.has(p));
  const products = nodes.data.filter((n) => n.type === 'Product' && !direct.has(n.id));

  const assign = () => {
    // One assignment per partner and product: refused here if it already exists.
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

  const setStatus = (r: Row, v: string) =>
    update.mutate(
      {
        updates: [
          {
            table: 'subscriptions',
            rows: [{ id: r.sub.id, status: v as SubscriptionsRow['status'] }],
          },
        ],
        upserts: [
          {
            table: 'product_activity',
            rows: productLog(r.sub.product_id ?? '', [
              {
                action: 'Partner status changed',
                field: partnerName,
                old_value: r.sub.status ?? null,
                new_value: v,
                ref_table: 'subscriptions',
                ref_id: r.sub.id,
              },
            ]),
          },
          {
            table: 'partner_activity',
            rows: partnerLog(dealer.id, [
              {
                action: 'Product assignment status changed',
                description: `${nameOf(r.sub.product_id)}: ${r.sub.status ?? '—'} → ${v}`,
                ref_table: 'subscriptions',
                ref_id: r.sub.id,
              },
            ]),
          },
        ],
      },
      { onError, onSuccess: () => toast({ title: 'Status saved' }) },
    );

  const remove = (r: Row) =>
    del.mutate(
      {
        deletes: [{ table: 'subscriptions', keys: [{ id: r.id }] }],
        upserts: [
          {
            table: 'product_activity',
            rows: productLog(r.sub.product_id ?? '', [
              {
                action: 'Partner removed',
                field: partnerName,
                ref_table: 'subscriptions',
                ref_id: r.id,
              },
            ]),
          },
          {
            table: 'partner_activity',
            rows: partnerLog(dealer.id, [
              {
                action: 'Product removed',
                description: nameOf(r.sub.product_id),
                ref_table: 'subscriptions',
                ref_id: r.id,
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
                label: n.name ?? n.id,
                detail: [n.code, classification(n)].filter(Boolean).join(' · '),
              }))}
          />
          <Button variant="primary" disabled={!pick || save.isPending} onClick={assign}>
            Assign
          </Button>
          <span className="ak-toolbar__grow" />
          <SearchInput value={q} onChange={setQ} placeholder="Search assigned products" />
        </div>
        <Table<Row>
          bare
          label="Assigned products"
          rows={rows}
          empty={
            mine.length
              ? 'No assigned product matches the search.'
              : 'No product is assigned to this partner yet.'
          }
          columns={[
            { header: 'Product Name', cell: (r) => <b>{r.node?.name ?? r.sub.product_id}</b> },
            { header: 'Product Code', cell: (r) => r.node?.code ?? '—' },
            { header: 'Product Classification', cell: (r) => classification(r.node) },
            {
              header: 'Assignment Status',
              width: 190,
              cell: (r) => (
                <InlineSelect
                  label={`Assignment status for ${r.node?.name ?? r.sub.product_id}`}
                  value={r.sub.status ?? 'Active'}
                  options={enumOptions('subscriptions', 'status')}
                  onChange={(v: string) => setStatus(r, v)}
                />
              ),
            },
            { header: 'Assignment Date', cell: (r) => shortDate(r.sub.start ?? r.sub.created_at) },
            {
              header: 'Actions',
              align: 'right',
              width: 70,
              cell: (r) => (
                <IconButton
                  icon="trash"
                  label={`Remove ${r.node?.name ?? r.sub.product_id}`}
                  onClick={() => {
                    del.reset();
                    setRemoving(r);
                  }}
                />
              ),
            },
          ]}
        />
        <p className="ui-muted ak-hint">
          The partner is offered these products in the Partner Portal (quotes, settings,
          compatibility) while the assignment is Active or Trial. Assign, status and remove save at
          once.
        </p>
      </section>
      {indirect.length > 0 && (
        <section className="ak-section">
          <Subhead>Also available through a package or bundle</Subhead>
          <div className="ak-nodehead__chips">
            {indirect.map((p) => (
              <Chip key={p}>{nameOf(p)}</Chip>
            ))}
          </div>
        </section>
      )}
      <Modal
        open={!!removing}
        onClose={() => setRemoving(null)}
        title="Remove this product assignment?"
        maxWidth={460}
        footer={
          <>
            <Button onClick={() => setRemoving(null)}>{del.error ? 'Close' : 'Cancel'}</Button>
            {!del.error && (
              <Button
                variant="danger"
                disabled={del.isPending}
                onClick={() => removing && remove(removing)}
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
        ) : (
          <p style={{ margin: 0 }}>
            {partnerName} will no longer be offered{' '}
            {removing?.node?.name ?? removing?.sub.product_id} in the Partner Portal. Their existing
            customers keep their own subscriptions. To pause instead, set the status to Suspended.
          </p>
        )}
      </Modal>
    </>
  );
}
