// Partners: which partners (dealers) may sell or provide the product. An assignment is the
// existing PLATFORM -> dealer row in core.subscriptions: the Partner Portal already offers a
// dealer exactly these products (rules.dealerProducts: Active or Trial rows, plus what they
// include). No new partner records or permissions; partners themselves are managed on Partners.
import { useState } from 'react';
import {
  Button,
  Chip,
  IconButton,
  InlineSelect,
  KpiRow,
  KpiTile,
  Loading,
  Modal,
  Note,
  SelectField,
  StatusChip,
  Subhead,
  Table,
  useToast,
} from '@iotify/ui';
import {
  useDealers,
  useSaveBatch,
  useSubscriptions,
  type DealersRow,
  type NodesRow,
  type SubscriptionsRow,
} from '@iotify/data';
import { enumOptions, nextId } from '@iotify/app-kit';
import { productStats, shortDate, today, type R } from './stats';
import { useActivity } from './activity';

interface Row {
  id: string;
  sub: SubscriptionsRow;
  dealer: DealersRow | undefined;
}

export function PartnersTab({ node, rules }: { node: NodesRow; rules: R | null }) {
  const dealers = useDealers();
  const subs = useSubscriptions();
  // Every change and its activity-log row are saved together.
  const save = useSaveBatch();
  const update = useSaveBatch();
  const del = useSaveBatch();
  const activity = useActivity();
  const nameOf = (id?: string | null) => dealers.data?.find((x) => x.id === id)?.name ?? id ?? '';
  const toast = useToast();
  const [pick, setPick] = useState('');
  const [removing, setRemoving] = useState<Row | null>(null);
  if (!rules || !subs.data) return <Loading />;
  const onError = (e: Error) => toast({ type: 'error', title: 'Not saved', desc: e.message });
  const stats = productStats(rules, node.id);
  const mine = subs.data.filter((s) => s.seller_id === 'PLATFORM' && s.product_id === node.id);
  const direct = new Set(mine.map((s) => s.buyer_id));
  const rows: Row[] = mine.map((s) => ({
    id: s.id,
    sub: s,
    dealer: dealers.data?.find((x) => x.id === s.buyer_id),
  }));
  // Partners that get it only through something else they have (a package or "includes").
  const indirect = (dealers.data ?? []).filter(
    (dl) => !direct.has(dl.id) && rules.dealerProducts(dl.id)?.has(node.id),
  );
  const assign = () => {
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
                buyer_id: pick,
                product_id: node.id,
                status: 'Active',
                start: today(),
              },
            ],
          },
          {
            table: 'product_activity',
            rows: activity(node.id, [
              {
                action: 'Partner assigned',
                field: nameOf(pick),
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
          toast({ type: 'add', title: 'Partner assigned' });
        },
      },
    );
  };
  return (
    <>
      <KpiRow>
        <KpiTile label="Total Assigned Partners" value={String(stats.partners)} />
        <KpiTile
          label="Active Partners"
          value={String(stats.activePartners)}
          sub="Active or Trial"
        />
        <KpiTile
          label="Inactive Partners"
          value={String(stats.inactivePartners)}
          sub="Suspended or Ended"
        />
        <KpiTile
          label="Pending Partners"
          value={String(stats.pendingPartners)}
          sub="Pending activation"
        />
      </KpiRow>
      <section className="ak-section">
        <Subhead>Assigned Partners</Subhead>
        <Table<Row>
          bare
          label="Assigned partners"
          rows={rows}
          empty="No partner is assigned to this product."
          columns={[
            { header: 'Partner', cell: (r) => <b>{r.dealer?.name ?? r.sub.buyer_id}</b> },
            { header: 'Code', cell: (r) => r.sub.buyer_id ?? '—' },
            { header: 'Type', cell: (r) => r.dealer?.reseller_type ?? '—' },
            {
              header: 'Contact',
              cell: (r) =>
                [r.dealer?.contact, r.dealer?.country].filter(Boolean).join(' · ') || '—',
            },
            { header: 'Assigned', cell: (r) => shortDate(r.sub.start ?? r.sub.created_at) },
            {
              header: 'Partner account',
              cell: (r) => <StatusChip status={r.dealer?.status ?? '—'} />,
            },
            {
              header: 'Assignment status',
              width: 190,
              cell: (r) => (
                <InlineSelect
                  label={`Assignment status for ${r.dealer?.name ?? r.sub.buyer_id}`}
                  value={r.sub.status ?? 'Active'}
                  options={enumOptions('subscriptions', 'status')}
                  onChange={(v: string) =>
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
                            rows: activity(node.id, [
                              {
                                action: 'Partner status changed',
                                field: nameOf(r.sub.buyer_id),
                                old_value: r.sub.status ?? null,
                                new_value: v,
                                ref_table: 'subscriptions',
                                ref_id: r.sub.id,
                              },
                            ]),
                          },
                        ],
                      },
                      { onError, onSuccess: () => toast({ title: 'Status saved' }) },
                    )
                  }
                />
              ),
            },
            {
              header: '',
              align: 'right',
              width: 50,
              cell: (r) => (
                <IconButton
                  icon="trash"
                  label={`Remove ${r.dealer?.name ?? r.sub.buyer_id}`}
                  onClick={() => {
                    del.reset();
                    setRemoving(r);
                  }}
                />
              ),
            },
          ]}
        />
        <div className="ak-toolrow">
          <SelectField
            label="Assign a partner"
            value={pick}
            onChange={setPick}
            placeholder="Choose a partner"
            options={(dealers.data ?? [])
              .filter((dl) => !direct.has(dl.id))
              .map((dl) => ({
                value: dl.id,
                label: `${dl.name ?? dl.id}${dl.status !== 'Active' ? ` (${dl.status})` : ''}`,
              }))}
          />
          <Button variant="primary" disabled={!pick || save.isPending} onClick={assign}>
            Assign
          </Button>
        </div>
        <p className="ui-muted ak-hint">
          An assigned partner sees this product in the Partner Portal (quotes, settings,
          compatibility) while the assignment is Active or Trial. Assign, status and remove save at
          once.
        </p>
      </section>
      {indirect.length > 0 && (
        <section className="ak-section">
          <Subhead>Also available through a package or bundle</Subhead>
          <div className="ak-nodehead__chips">
            {indirect.map((dl) => (
              <Chip key={dl.id}>{dl.name}</Chip>
            ))}
          </div>
        </section>
      )}
      <Modal
        open={!!removing}
        onClose={() => setRemoving(null)}
        title="Remove this partner assignment?"
        maxWidth={460}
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
                    {
                      deletes: [{ table: 'subscriptions', keys: [{ id: removing.id }] }],
                      upserts: [
                        {
                          table: 'product_activity',
                          rows: activity(node.id, [
                            {
                              action: 'Partner removed',
                              field: nameOf(removing.sub.buyer_id),
                              ref_table: 'subscriptions',
                              ref_id: removing.id,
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
                  )
                }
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
            {removing?.dealer?.name ?? removing?.sub.buyer_id} will no longer be offered {node.name}{' '}
            in the Partner Portal. Their existing customers keep their own subscriptions. To pause
            instead, set the status to Suspended.
          </p>
        )}
      </Modal>
    </>
  );
}
