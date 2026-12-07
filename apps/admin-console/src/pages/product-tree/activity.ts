// Product activity log (telemetry.product_activity, migration telemetry/001). Each Product Tree
// action adds its log rows to the same save batch as the change, so both are written or neither.
import { useCallback } from 'react';
import { useAuth } from '@iotify/auth';
import type { NodesRow, ProductActivityRow } from '@iotify/data';

export type Entry = Pick<ProductActivityRow, 'action'> &
  Partial<Pick<ProductActivityRow, 'field' | 'old_value' | 'new_value' | 'ref_table' | 'ref_id'>>;

/** Turns entries into log rows (id, product, signed-in user) ready for a batch upsert. */
export function useActivity() {
  const { user } = useAuth();
  return useCallback(
    (productId: string, entries: Entry[]) =>
      entries.map((e) => ({
        id: `ACT-${crypto.randomUUID()}`,
        product_id: productId,
        user_id: user?.id ?? null,
        user_name: user?.name ?? null,
        ...e,
      })),
    [user],
  );
}

const LABELS: Partial<Record<keyof NodesRow, string>> = {
  name: 'Name',
  code: 'Code',
  kind: 'Kind',
  parent_id: 'Parent',
  status: 'Status',
  sort: 'Display Order',
  description: 'Description',
  category: 'Category',
  markets: 'Market Availability',
  requires_certification: 'Certification Requirement',
  product_owner_id: 'Product Owner',
  sales_owner_id: 'Sales Owner',
  technical_owner_id: 'Technical Owner',
};
const OWNER_KEYS = new Set(['product_owner_id', 'sales_owner_id', 'technical_owner_id']);

/**
 * One entry per changed field of a group or product: "Owner changed", "Status changed" or
 * "Product updated". `show` turns a stored value into what the screen shows (names, not ids).
 */
export function nodeChanges(
  before: NodesRow,
  changes: Partial<NodesRow>,
  show: (key: keyof NodesRow, v: unknown) => string,
): Entry[] {
  return (Object.keys(changes) as (keyof NodesRow)[])
    .filter((k) => k !== 'id' && k !== 'updated_at' && k !== 'created_at')
    .filter((k) => String(before[k] ?? '') !== String(changes[k] ?? ''))
    .map((k) => ({
      action: OWNER_KEYS.has(k)
        ? 'Owner changed'
        : k === 'status'
          ? 'Status changed'
          : before.type === 'Group'
            ? 'Group updated'
            : 'Product updated',
      field: LABELS[k] ?? k,
      old_value: k === 'description' ? null : show(k, before[k]),
      new_value: k === 'description' ? null : show(k, changes[k]),
    }));
}

/** "Owner changed: Product Owner Unassigned → Platform admin" */
export function activityText(
  a: Pick<ProductActivityRow, 'action' | 'field' | 'old_value' | 'new_value'>,
) {
  // Only a new value (e.g. the subtypes chosen): "Container (Reefer)"; a change: "A → B".
  const change =
    a.old_value == null && a.new_value != null
      ? ` (${a.new_value})`
      : a.old_value != null || a.new_value != null
        ? ` ${a.old_value || '—'} → ${a.new_value || '—'}`
        : '';
  return a.field ? `${a.action}: ${a.field}${change}` : a.action;
}
