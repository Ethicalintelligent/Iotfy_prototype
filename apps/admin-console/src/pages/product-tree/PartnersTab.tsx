// Partners: which partners (dealers) may sell or provide the product. An assignment is the
// existing PLATFORM -> dealer row in core.subscriptions: the Partner Portal already offers a
// dealer exactly these products (rules.dealerProducts: Active or Trial rows, plus what they
// include). One grid shows direct assignments and partners that get the product through a
// package or bundle (partners/assignments.ts, shared with the partner's Assigned Products tab).
// Column names are the Partners list's. Each change is logged for the product and for the
// partner (its Activity History), in the same save. Partners themselves are managed on Partners.
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Button,
  IconButton,
  InlineSelect,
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
import { usePartnerLog } from '../partners/activity';
import { partnerAssignments, type Assignment } from '../partners/assignments';

interface Row extends Assignment {
  dealer: DealersRow | undefined;
}

export function PartnersTab({ node, rules }: { node: NodesRow; rules: R | null }) {
  const navigate = useNavigate();
  const dealers = useDealers();
  const subs = useSubscriptions();
  // Every change and its activity-log rows are saved together.
  const save = useSaveBatch();
  const update = useSaveBatch();
  const del = useSaveBatch();
  const activity = useActivity();
  const partnerLog = usePartnerLog();
  const nameOf = (id?: string | null) => dealers.data?.find((x) => x.id === id)?.name ?? id ?? '';
  const productName = (id?: string | null) => rules?.node(id ?? '')?.name ?? id ?? '';
  const toast = useToast();
  const [pick, setPick] = useState('');
  const [removing, setRemoving] = useState<Row | null>(null);
  if (!rules || !subs.data) return <Loading />;
  const onError = (e: Error) => toast({ type: 'error', title: 'Not saved', desc: e.message });
  const stats = productStats(rules, node.id);
  const rows: Row[] = partnerAssignments(rules, subs.data)
    .filter((a) => a.productId === node.id)
    .map((a) => ({ ...a, dealer: dealers.data?.find((x) => x.id === a.dealerId) }))
    .sort(
      (a, b) =>
        Number(!a.sub) - Number(!b.sub) ||
        String(a.dealer?.name ?? a.dealerId).localeCompare(String(b.dealer?.name ?? b.dealerId)),
    );
  const direct = new Set(rows.filter((r) => r.sub).map((r) => r.dealerId));
  const includedCount = rows.length - direct.size;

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
          {
            table: 'partner_activity',
            rows: partnerLog(pick, [
              {
                action: 'Product assigned',
                description: productName(node.id),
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

  const setStatus = (sub: SubscriptionsRow, v: string) =>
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
            rows: activity(node.id, [
              {
                action: 'Partner status changed',
                field: nameOf(sub.buyer_id),
                old_value: sub.status ?? null,
                new_value: v,
                ref_table: 'subscriptions',
                ref_id: sub.id,
              },
            ]),
          },
          {
            table: 'partner_activity',
            rows: partnerLog(sub.buyer_id ?? '', [
              {
                action: 'Product assignment status changed',
                description: `${productName(node.id)}: ${sub.status ?? '—'} → ${v}`,
                ref_table: 'subscriptions',
                ref_id: sub.id,
              },
            ]),
          },
        ],
      },
      { onError, onSuccess: () => toast({ title: 'Status saved' }) },
    );

  const remove = (sub: SubscriptionsRow) =>
    del.mutate(
      {
        deletes: [{ table: 'subscriptions', keys: [{ id: sub.id }] }],
        upserts: [
          {
            table: 'product_activity',
            rows: activity(node.id, [
              {
                action: 'Partner removed',
                field: nameOf(sub.buyer_id),
                ref_table: 'subscriptions',
                ref_id: sub.id,
              },
            ]),
          },
          {
            table: 'partner_activity',
            rows: partnerLog(sub.buyer_id ?? '', [
              {
                action: 'Product removed',
                description: productName(node.id),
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

  return (
    <>
      <section className="ak-section">
        <div className="ak-sechead-row">
          <Subhead>Assigned Partners ({stats.partners})</Subhead>
          <span className="ui-muted ak-hint">
            {[
              `${stats.activePartners} active`,
              stats.pendingPartners ? `${stats.pendingPartners} pending` : '',
              stats.inactivePartners ? `${stats.inactivePartners} inactive` : '',
              includedCount ? `${includedCount} through a package or bundle` : '',
            ]
              .filter(Boolean)
              .join(' · ')}
          </span>
        </div>
        <Table<Row>
          bare
          label="Assigned partners"
          rows={rows}
          rowKey={(r) => r.key}
          empty="No partner is assigned to this product."
          columns={[
            {
              header: 'Partner Name',
              cell: (r) => (
                <span className="ak-stack">
                  <b>{r.dealer?.name ?? r.dealerId}</b>
                  <span className="ui-muted ak-hint">{r.dealer?.code ?? r.dealerId}</span>
                </span>
              ),
            },
            { header: 'Partner Type', cell: (r) => r.dealer?.reseller_type ?? '—' },
            { header: 'Contact Person', cell: (r) => r.dealer?.contact ?? '—' },
            {
              header: 'Partner Status',
              cell: (r) => <StatusChip status={r.dealer?.status ?? '—'} />,
            },
            {
              header: 'Assigned Through',
              cell: (r) =>
                r.sub ? 'Direct' : `Included in ${r.through.map(productName).join(', ')}`,
            },
            {
              header: 'Assignment Status',
              width: 150,
              cell: (r) =>
                r.sub ? (
                  <InlineSelect
                    label={`Assignment status for ${r.dealer?.name ?? r.dealerId}`}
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
                    icon="dealers"
                    label={`Open ${r.dealer?.name ?? r.dealerId} in Partners`}
                    onClick={() => navigate(`/partners/${r.dealerId}/products`)}
                  />
                  {r.sub && (
                    <IconButton
                      icon="trash"
                      label={`Remove ${r.dealer?.name ?? r.dealerId}`}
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
          Partners see this product in the Partner Portal while it is Active or Trial. Each change
          also shows in the partner’s Activity History.
        </p>
      </section>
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
        ) : (
          <p style={{ margin: 0 }}>
            {removing?.dealer?.name ?? removing?.dealerId} will no longer be offered {node.name} in
            the Partner Portal. Their existing customers keep their own subscriptions. To pause
            instead, set the status to Suspended.
          </p>
        )}
      </Modal>
    </>
  );
}
