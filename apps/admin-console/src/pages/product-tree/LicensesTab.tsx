// Licenses: licence configurations of the product (core.product_licenses, new in migration 013).
// Only stores what the admin enters; no licensing, billing or subscription rules are applied.
// "Expired" is shown when Valid Until is before today.
import { KpiRow, KpiTile, Note, Subhead } from '@iotify/ui';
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
    { key: 'name', label: 'License Name', required: true },
    { key: 'code', label: 'License Code' },
    {
      key: 'license_type',
      label: 'License Type',
      type: 'select',
      options: { lookup: 'License Type' },
    },
    { key: 'duration_months', label: 'Duration (months)', type: 'number' },
    { key: 'valid_from', label: 'Valid From', type: 'date' },
    { key: 'valid_until', label: 'Valid Until', type: 'date' },
    { key: 'device_limit', label: 'Device Limit', type: 'number' },
    {
      key: 'dealer_id',
      label: 'Partner (blank = all)',
      type: 'select',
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
    <>
      <KpiRow>
        <KpiTile label="Licences" value={String(rows.length)} />
        <KpiTile label="Active" value={String(active.length)} sub="Active and in validity" />
        <KpiTile
          label="Expired"
          value={String(expired.length)}
          tone={expired.length ? 'warn' : undefined}
          sub="Valid Until has passed"
        />
        <KpiTile label="Partner-specific" value={String(rows.filter((r) => r.dealer_id).length)} />
      </KpiRow>
      <section className="ak-section">
        <Subhead>Licence Configurations</Subhead>
        <ChildGrid config={LICENSES} parentId={node.id} />
        {expired.length > 0 && (
          <Note>
            Expired:{' '}
            {expired.map((r) => `${r.name} (until ${r.valid_until?.slice(0, 10)})`).join(', ')}.
          </Note>
        )}
        <p className="ui-muted ak-hint">
          Add, change and remove save at once. Licence types come from the License Type lookup.
          These settings are stored only: no rule uses them yet to limit devices or bill anyone.
        </p>
      </section>
    </>
  );
}
