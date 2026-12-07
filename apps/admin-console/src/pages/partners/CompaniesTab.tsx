// Partner Companies: core.company rows with dealer_id = this partner, with their device counts
// (activation and connectivity counted apart). Companies are managed by the partner in the
// Partner Portal; here a company opens this partner's Devices tab filtered to it.
import { useState } from 'react';
import { Button, SearchInput, SelectField, StatusChip, Table } from '@iotify/ui';
import type { CompanyRow, DealersRow } from '@iotify/data';
import { Toolbar, enumOptions } from '@iotify/app-kit';
import { shortDate } from '../product-tree/stats';
import { countDevices, type PartnerData } from './data';

/** ACTIVE → Active */
export const cap = (s: string | null | undefined) =>
  s ? s.charAt(0) + s.slice(1).toLowerCase().replace(/_/g, ' ') : '—';

/** The company's code as shown: its number in core.company. */
export const companyCode = (c: CompanyRow) => `C-${c.id}`;

export function CompaniesTab({
  dealer,
  data,
  onOpenDevices,
}: {
  dealer: DealersRow;
  data: PartnerData;
  onOpenDevices: (companyId: number) => void;
}) {
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('');
  const devices = data.devicesOf(dealer.id);
  const needle = q.trim().toLowerCase();
  const rows = data
    .companiesOf(dealer.id)
    .filter((c) => !status || c.status === status)
    .filter(
      (c) =>
        !needle ||
        [c.name, c.legal_name, companyCode(c), c.contact].join(' ').toLowerCase().includes(needle),
    )
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((c) => ({ c, n: countDevices(devices.filter((d) => d.company?.id === c.id)) }));
  return (
    <section className="ak-section">
      <Toolbar search={<SearchInput value={q} onChange={setQ} placeholder="Search companies" />}>
        <SelectField
          label="Company status"
          value={status}
          onChange={setStatus}
          placeholder="All statuses"
          options={enumOptions('company', 'status').map((o) => ({ ...o, label: cap(o.label) }))}
        />
      </Toolbar>
      <Table<(typeof rows)[number]>
        bare
        label="Partner companies"
        rows={rows}
        rowKey={(r) => String(r.c.id)}
        empty={
          !data.ready
            ? 'Loading…'
            : data.companiesOf(dealer.id).length
              ? 'No company matches the search or filter.'
              : 'This partner has no companies yet. Partners add their companies in the Partner Portal.'
        }
        onRowClick={(r) => onOpenDevices(r.c.id!)}
        columns={[
          { header: 'Company Name', cell: (r) => <b>{r.c.name}</b> },
          { header: 'Company Code', cell: (r) => companyCode(r.c) },
          { header: 'Total Devices', align: 'right', cell: (r) => String(r.n.devices) },
          { header: 'Active Devices', align: 'right', cell: (r) => String(r.n.active) },
          { header: 'Inactive Devices', align: 'right', cell: (r) => String(r.n.inactive) },
          { header: 'Online Devices', align: 'right', cell: (r) => String(r.n.online) },
          { header: 'Company Status', cell: (r) => <StatusChip status={cap(r.c.status)} /> },
          { header: 'Created Date', cell: (r) => shortDate(r.c.created_at) },
          {
            header: 'Actions',
            align: 'right',
            cell: (r) => (
              <Button
                size="sm"
                onClick={(e) => {
                  e.stopPropagation();
                  onOpenDevices(r.c.id!);
                }}
              >
                Devices
              </Button>
            ),
          },
        ]}
      />
      <p className="ui-muted ak-hint">
        The partner manages its companies in the Partner Portal. Open a company to see its devices.
      </p>
    </section>
  );
}
