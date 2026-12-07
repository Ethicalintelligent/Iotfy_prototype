// Licenses: licence configurations of the product (core.product_licenses, new in migration 013).
// Only stores what the admin enters; no licensing, billing or subscription rules are applied.
// "Expired" is shown when Valid Until is before today.
import { Note, Subhead } from '@iotify/ui';
import { useProductLicenses, type NodesRow } from '@iotify/data';
import { ChildGrid, enumOptions, type ChildConfig } from '@iotify/app-kit';
import { today } from './stats';

const LICENSES: ChildConfig<'product_licenses'> = {
  table: 'product_licenses',
  title: 'Licences',
  parentKey: 'product_id',
  idPrefix: 'LIC',
  addLabel: 'Add licence',
  addBelow: true,
  fields: [
    { key: 'name', label: 'Name', required: true },
    { key: 'code', label: 'Code' },
    {
      key: 'license_type',
      label: 'Type',
      type: 'select',
      options: { lookup: 'License Type' },
    },
    { key: 'duration_months', label: 'Months', type: 'number' },
    { key: 'valid_from', label: 'Valid From', type: 'date' },
    { key: 'valid_until', label: 'Valid Until', type: 'date' },
    { key: 'device_limit', label: 'Device Limit', type: 'number' },
    {
      key: 'dealer_id',
      label: 'Partner',
      type: 'select',
      placeholder: 'All partners',
      options: { table: 'dealers', label: (r) => String(r.name ?? r.id) },
    },
    {
      key: 'status',
      label: 'Status',
      type: 'select',
      options: enumOptions('product_licenses', 'status'),
      placeholder: null,
      required: true,
    },
  ],
};

export function LicensesTab({ node }: { node: NodesRow }) {
  const list = useProductLicenses({ product_id: node.id });
  const rows = list.data ?? [];
  const t = today();
  const expired = rows.filter((r) => r.valid_until && r.valid_until.slice(0, 10) < t);
  const active = rows.filter((r) => r.status === 'Active' && !expired.includes(r));
  return (
    <section className="ak-section">
      <div className="ak-sechead-row">
        <Subhead>Licences ({rows.length})</Subhead>
        {rows.length > 0 && (
          <span className="ui-muted ak-hint">
            {active.length} active{expired.length ? ` · ${expired.length} expired` : ''}
          </span>
        )}
      </div>
      <ChildGrid config={LICENSES} parentId={node.id} />
      {expired.length > 0 && (
        <Note>
          Expired:{' '}
          {expired.map((r) => `${r.name} (until ${r.valid_until?.slice(0, 10)})`).join(', ')}.
        </Note>
      )}
      <p className="ui-muted ak-hint">
        Stored for reference only: nothing limits devices or bills by licence yet.
      </p>
    </section>
  );
}
