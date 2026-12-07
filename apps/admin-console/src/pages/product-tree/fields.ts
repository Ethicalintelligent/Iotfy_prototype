// Field definitions of the Product Tree forms (groups and products). Read-only until Edit.
import type { NodesRow } from '@iotify/data';
import { enumOptions, type FieldDef } from '@iotify/app-kit';
import type { R } from './stats';

export const productLabel = (r: Record<string, unknown>) => String(r.name ?? r.id);

export const statusField: FieldDef<NodesRow> = {
  key: 'status',
  label: 'Status',
  type: 'select',
  options: enumOptions('nodes', 'status'),
  placeholder: null,
};

/** "▸ Tracking › Fleet & Transport" / "• Tracking › Fleet Management", as in the prototype. */
export function parentField(rules: R | null, self: NodesRow | null): FieldDef<NodesRow> {
  const below = new Set(self ? (rules?.descendants(self.id) ?? []).map((n) => n.id) : []);
  return {
    key: 'parent_id',
    label: 'Parent Product / Group',
    type: 'select',
    options: rules
      ? rules.data.nodes
          .filter((n) => n.id !== self?.id && !below.has(n.id))
          .map((n) => {
            const path = rules.groupPath(n.id);
            const text = n.type === 'Group' ? path : `${path ? path + ' › ' : ''}${n.name ?? n.id}`;
            return { value: n.id, label: `${n.type === 'Group' ? '▸' : '•'} ${text}` };
          })
      : { table: 'nodes', label: productLabel },
  };
}

export const groupFields = (rules: R | null, n: NodesRow | null): FieldDef<NodesRow>[] => [
  { key: 'name', label: 'Name', required: true },
  parentField(rules, n),
  statusField,
  { key: 'sort', label: 'Display Order', type: 'number' },
];

const kindField: FieldDef<NodesRow> = {
  key: 'kind',
  label: 'Product Kind',
  type: 'select',
  options: { lookup: 'Product Kind' },
};

/** The fields the "+ Product" form asks for. */
export const newProductFields = (rules: R | null): FieldDef<NodesRow>[] => [
  { key: 'name', label: 'Name', required: true },
  parentField(rules, null),
  kindField,
];
