// Bulk unlink of Product–Device Model associations (core.product_devices), shared by Hardware
// Catalogue › By Product and › By Device Model (4 Dec 2026). Only the association rows are
// deleted, never the product or the device model. One transaction: the deletes plus one product
// activity-log row per association. Both views and the Product Tree read the same rows, so the
// change shows everywhere at once.
import { useState } from 'react';
import { Button, Modal, Note, Stack, useToast } from '@iotify/ui';
import { useSaveBatch, type ProductDevicesRow } from '@iotify/data';
import { useActivity } from '../product-tree/activity';

export interface UnlinkItem {
  link: ProductDevicesRow;
  /** What the row is called in this view (the device model, or the product). */
  label: string;
  /** The device model's name, for the activity log. */
  model: string;
}

/** "3 selected · Clear · Unlink Selected" above the grid; shows only while rows are ticked. */
export function SelectionBar({
  count,
  noun,
  onClear,
  onUnlink,
}: {
  count: number;
  noun: string;
  onClear: () => void;
  onUnlink: () => void;
}) {
  if (!count) return null;
  return (
    <div className="ak-toolrow">
      <b>
        {count} {noun}
        {count === 1 ? '' : 's'} selected
      </b>
      <Button size="sm" variant="ghost" onClick={onClear}>
        Clear selection
      </Button>
      <span className="ak-toolbar__grow" />
      <Button size="sm" variant="danger" icon="ban" onClick={onUnlink}>
        Unlink Selected ({count})
      </Button>
    </div>
  );
}

/** Confirmation listing what will be unlinked; Unlink deletes only those associations. */
export function BulkUnlinkDialog({
  items,
  context,
  onClose,
  onDone,
}: {
  items: UnlinkItem[];
  /** "from GPS Vehicle Tracking" / "from Teltonika FMC130". */
  context: string;
  onClose: () => void;
  onDone: () => void;
}) {
  const batch = useSaveBatch();
  const activity = useActivity();
  const toast = useToast();
  const [error, setError] = useState<string | null>(null);
  const n = items.length;
  const unlink = () =>
    batch.mutate(
      {
        deletes: [{ table: 'product_devices', keys: items.map((x) => ({ id: x.link.id })) }],
        upserts: [
          {
            table: 'product_activity',
            rows: items.flatMap((x) =>
              activity(x.link.product_id ?? '', [
                {
                  action: 'Device model unlinked',
                  field: x.model,
                  ref_table: 'product_devices',
                  ref_id: x.link.id,
                },
              ]),
            ),
          },
        ],
      },
      {
        onError: (e) => setError(e.message),
        onSuccess: () => {
          toast({
            type: 'delete',
            title: `${n} association${n === 1 ? '' : 's'} unlinked`,
            desc: items.map((x) => x.label).join(', '),
          });
          onDone();
        },
      },
    );
  return (
    <Modal
      open
      onClose={onClose}
      title={`Unlink ${n} association${n === 1 ? '' : 's'}?`}
      maxWidth={480}
      footer={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button variant="danger" disabled={batch.isPending} onClick={unlink}>
            {batch.isPending ? 'Unlinking…' : `Unlink ${n}`}
          </Button>
        </>
      }
    >
      <Stack dir="col" gap={10} align="stretch">
        <p style={{ margin: 0 }}>These will be unlinked {context}:</p>
        <ul style={{ margin: 0 }}>
          {items.map((x) => (
            <li key={x.link.id}>
              {x.label}
              {x.link.priority === 1 && <span className="ui-muted"> (default model)</span>}
            </li>
          ))}
        </ul>
        <Note tone="grey">
          Only the associations are removed. The products and device models stay in the Product Tree
          and the Hardware Catalogue.
        </Note>
        {error && (
          <Note tone="red" role="alert">
            <b>Not unlinked.</b> {error}
          </Note>
        )}
      </Stack>
    </Modal>
  );
}
