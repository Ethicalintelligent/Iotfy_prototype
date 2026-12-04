// Partner Devices: the existing core.device rows of this partner's companies, plus its stock not
// yet given to a company (data.ts). View only; devices are managed in the Partner Portal.
// Activation (device status) and connectivity (latest report) are separate columns and filters.
import { useSearchParams } from 'react-router-dom';
import { useState } from 'react';
import { Chip, SearchInput, SelectField, StatusChip, Table } from '@iotify/ui';
import type { DealersRow } from '@iotify/data';
import { shortDateTime } from '../product-tree/stats';
import { OFFLINE_AFTER_MIN, type PartnerData, type PartnerDevice } from './data';

const NO_COMPANY = '__none';
const options = (values: string[]) =>
  [...new Set(values)].sort().map((v) => ({ value: v, label: v }));

export function DevicesTab({ dealer, data }: { dealer: DealersRow; data: PartnerData }) {
  const [params, setParams] = useSearchParams();
  const company = params.get('company') ?? '';
  const setCompany = (v: string) => {
    const p = new URLSearchParams(params);
    if (v) p.set('company', v);
    else p.delete('company');
    setParams(p, { replace: true });
  };
  const [q, setQ] = useState('');
  const [maker, setMaker] = useState('');
  const [model, setModel] = useState('');
  const [activation, setActivation] = useState('');
  const [online, setOnline] = useState('');
  const all = data.devicesOf(dealer.id);
  const needle = q.trim().toLowerCase();
  const rows = all
    .filter((d) =>
      !company ? true : company === NO_COMPANY ? !d.company : String(d.company?.id) === company,
    )
    .filter((d) => !maker || d.maker === maker)
    .filter((d) => !model || d.model === model)
    .filter((d) => !activation || d.activation === activation)
    .filter((d) => !online || (online === 'Online') === d.online)
    .filter(
      (d) =>
        !needle ||
        [d.name, d.device.imei, d.device.serial_no].join(' ').toLowerCase().includes(needle),
    )
    .sort((a, b) => a.name.localeCompare(b.name));
  return (
    <section className="ak-section">
      <div className="ak-toolrow ak-toolrow--wrap">
        <SearchInput value={q} onChange={setQ} placeholder="Search name or IMEI" />
        <SelectField
          label="Company"
          value={company}
          onChange={setCompany}
          placeholder="All companies"
          options={[
            ...data
              .companiesOf(dealer.id)
              .sort((a, b) => a.name.localeCompare(b.name))
              .map((c) => ({ value: String(c.id), label: c.name })),
            { value: NO_COMPANY, label: 'Unassigned (partner stock)' },
          ]}
        />
        <SelectField
          label="Manufacturer"
          value={maker}
          onChange={setMaker}
          placeholder="All manufacturers"
          options={options(all.map((d) => d.maker))}
        />
        <SelectField
          label="Device Model"
          value={model}
          onChange={setModel}
          placeholder="All models"
          options={options(all.map((d) => d.model))}
        />
        <SelectField
          label="Activation Status"
          value={activation}
          onChange={setActivation}
          placeholder="All"
          options={options(all.map((d) => d.activation))}
        />
        <SelectField
          label="Connectivity Status"
          value={online}
          onChange={setOnline}
          placeholder="All"
          options={[
            { value: 'Online', label: 'Online' },
            { value: 'Offline', label: 'Offline' },
          ]}
        />
      </div>
      <Table<PartnerDevice>
        bare
        label="Partner devices"
        rows={rows}
        rowKey={(d) => String(d.device.id)}
        empty={
          !data.ready
            ? 'Loading…'
            : all.length
              ? 'No device matches the search or filters.'
              : 'This partner’s companies have no devices yet.'
        }
        columns={[
          { header: 'Device Name', cell: (d) => <b>{d.name}</b> },
          { header: 'IMEI / Device Identifier', cell: (d) => d.device.imei },
          { header: 'Manufacturer', cell: (d) => d.maker },
          { header: 'Device Model', cell: (d) => d.model },
          {
            header: 'Assigned Company',
            cell: (d) => d.company?.name ?? <span className="ui-muted">Unassigned</span>,
          },
          { header: 'Activation Status', cell: (d) => <StatusChip status={d.activation} /> },
          {
            header: 'Connectivity Status',
            cell: (d) => (
              <Chip tone={d.online ? 'green' : 'neutral'}>{d.online ? 'Online' : 'Offline'}</Chip>
            ),
          },
          {
            header: 'Last Communication',
            cell: (d) => (d.lastSeen ? shortDateTime(d.lastSeen) : 'Never reported'),
          },
        ]}
      />
      <p className="ui-muted ak-hint">
        Showing {rows.length} of {all.length} devices. Online: reported in the last{' '}
        {OFFLINE_AFTER_MIN} minutes. Devices are added and assigned by the partner in the Partner
        Portal.
      </p>
    </section>
  );
}
