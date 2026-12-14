// Partners (formerly Dealers): the existing dealer records, shown as partners. The list (search,
// status filter, company and device counts, Edit on each row) and Add Partner; one partner opens
// its own page with the tabs Overview / Companies / Devices / Assigned Products / Partner Users /
// Activity History / Partner Information. Add and Edit use the same form (PartnerForm.tsx); Add
// also creates the first Partner Admin in the same save. Tables and ids keep the dealer name
// (core.dealers, dealer_id), so the Partner Portal and sign-in are unchanged. Every change is
// logged in core.partner_activity in the same save.
import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  Button,
  Card,
  Chip,
  EmptyState,
  IconButton,
  Loading,
  Note,
  SearchInput,
  SelectField,
  StatusChip,
  Table,
  Tabs,
  useToast,
} from '@iotify/ui';
import { useDealers, type DealersRow } from '@iotify/data';
import { Toolbar, enumOptions, useDetailTitle } from '@iotify/app-kit';
import { usePartnerData, type PartnerData } from './data';
import { PartnerFormDrawer } from './PartnerForm';
import { OverviewTab } from './OverviewTab';
import { CompaniesTab } from './CompaniesTab';
import { DevicesTab } from './DevicesTab';
import { ProductsTab } from './ProductsTab';
import { UsersTab } from './UsersTab';
import { AllocatedInventoryTab } from './AllocatedInventoryTab';
import { ActivityTab } from './ActivityTab';
import { InfoTab } from './InfoTab';

export type PartnerTab =
  'overview' | 'companies' | 'devices' | 'products' | 'allocation' | 'users' | 'activity' | 'info';
const TABS: PartnerTab[] = [
  'overview',
  'companies',
  'devices',
  'products',
  'allocation',
  'users',
  'activity',
  'info',
];

export function PartnersPage() {
  const { id } = useParams();
  const dealers = useDealers();
  const data = usePartnerData();
  if (dealers.error)
    return (
      <Note tone="red">
        <b>Couldn’t load partners.</b> {dealers.error.message}
      </Note>
    );
  if (!dealers.data) return <Loading>Loading partners…</Loading>;
  if (id) {
    const dealer = dealers.data.find((d) => d.id === id);
    return dealer ? (
      <PartnerDetail key={dealer.id} dealer={dealer} data={data} />
    ) : (
      <Card>
        <EmptyState title="Partner not found">It may have been removed.</EmptyState>
      </Card>
    );
  }
  return <PartnerList dealers={dealers.data} data={data} />;
}

// ------------------------------------------------------------------ list

function PartnerList({ dealers, data }: { dealers: DealersRow[]; data: PartnerData }) {
  const navigate = useNavigate();
  const toast = useToast();
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('');
  // null: closed; 'new': Add Partner; a partner: Edit Partner.
  const [form, setForm] = useState<DealersRow | 'new' | null>(null);
  const n = (v: number) => (data.ready ? String(v) : '…');
  const needle = q.trim().toLowerCase();
  const rows = dealers
    .filter((d) => !status || d.status === status)
    .filter(
      (d) =>
        !needle ||
        [d.name, d.code, d.contact, d.email, d.city, d.country, d.business_name]
          .join(' ')
          .toLowerCase()
          .includes(needle),
    )
    .sort((a, b) => String(a.name ?? a.id).localeCompare(String(b.name ?? b.id)));
  return (
    <>
      <Toolbar search={<SearchInput value={q} onChange={setQ} placeholder="Search partners" />}>
        <SelectField
          label="Partner status"
          value={status}
          onChange={setStatus}
          placeholder="All statuses"
          options={enumOptions('dealers', 'status')}
        />
        <Button size="sm" variant="primary" icon="plus" onClick={() => setForm('new')}>
          Add Partner
        </Button>
      </Toolbar>
      <Table<DealersRow>
        label="Partners"
        rows={rows}
        rowKey={(d) => d.id}
        empty={
          dealers.length
            ? 'No partner matches the search or filter.'
            : 'No partners yet. Add the first one.'
        }
        onRowClick={(d) => navigate(`/partners/${d.id}`)}
        columns={[
          { header: 'Partner Name', cell: (d) => <b>{d.name ?? d.id}</b> },
          { header: 'Partner Code', cell: (d) => d.code ?? '—' },
          { header: 'Partner Type', cell: (d) => d.reseller_type ?? '—' },
          { header: 'Contact Person', cell: (d) => d.contact ?? '—' },
          { header: 'Country', cell: (d) => d.country ?? '—' },
          { header: 'Companies', align: 'right', cell: (d) => n(data.countsOf(d.id).companies) },
          { header: 'Devices', align: 'right', cell: (d) => n(data.countsOf(d.id).devices) },
          { header: 'Status', cell: (d) => <StatusChip status={d.status} /> },
          {
            header: 'Actions',
            align: 'right',
            width: 70,
            cell: (d) => (
              <IconButton
                icon="edit"
                label={`Edit ${d.name ?? d.id}`}
                onClick={(e) => {
                  e.stopPropagation();
                  setForm(d);
                }}
              />
            ),
          },
        ]}
      />
      {form && (
        <PartnerFormDrawer
          dealer={form === 'new' ? undefined : form}
          onClose={() => setForm(null)}
          onSaved={(id) => {
            if (form === 'new') {
              toast({
                type: 'add',
                title: 'Partner created',
                desc: 'Its Partner Admin can sign in now with the password you set.',
              });
              navigate(`/partners/${id}`);
            } else toast({ title: 'Partner saved' });
          }}
        />
      )}
    </>
  );
}

// ------------------------------------------------------------------ one partner

function PartnerHead({ dealer }: { dealer: DealersRow }) {
  return (
    <span className="ak-nodehead">
      <span className="ak-nodehead__path">Partners</span>
      <span className="ak-nodehead__name">{dealer.name ?? dealer.id}</span>
      <span className="ak-nodehead__chips">
        {dealer.reseller_type && <Chip tone="blue">{dealer.reseller_type}</Chip>}
        <StatusChip status={dealer.status} />
        {dealer.code && <span className="ak-nodehead__code ui-muted">Code {dealer.code}</span>}
      </span>
    </span>
  );
}

function PartnerDetail({ dealer, data }: { dealer: DealersRow; data: PartnerData }) {
  const { tab: tabParam } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const [editing, setEditing] = useState(false);
  const tab: PartnerTab = TABS.includes(tabParam as PartnerTab)
    ? (tabParam as PartnerTab)
    : 'overview';
  const setTab = (t: PartnerTab, search = '') =>
    navigate(`/partners/${dealer.id}${t === 'overview' ? '' : '/' + t}${search}`);
  useDetailTitle(dealer.name ?? dealer.id);

  const count = (v: number) => (data.ready ? ` (${v})` : '');
  const c = data.countsOf(dealer.id);
  return (
    <Card
      title={<PartnerHead dealer={dealer} />}
      actions={
        <Button icon="edit" onClick={() => setEditing(true)}>
          Edit
        </Button>
      }
    >
      <div className="ak-nodecard">
        {data.error && (
          <Note tone="red">
            <b>Some figures couldn’t be loaded.</b> {data.error.message}
          </Note>
        )}
        <Tabs<PartnerTab>
          label="Partner details"
          value={tab}
          onChange={(t) => setTab(t)}
          tabs={[
            { key: 'overview', label: 'Overview' },
            { key: 'companies', label: `Companies${count(c.companies)}` },
            { key: 'devices', label: `Devices${count(c.devices)}` },
            { key: 'products', label: 'Assigned Products' },
            { key: 'allocation', label: 'Allocated Inventory' },
            { key: 'users', label: `Partner Users${count(data.usersOf(dealer.id).length)}` },
            { key: 'activity', label: 'Activity History' },
            { key: 'info', label: 'Partner Information' },
          ]}
        />
        {tab === 'overview' && <OverviewTab dealer={dealer} data={data} onOpenTab={setTab} />}
        {tab === 'companies' && (
          <CompaniesTab
            dealer={dealer}
            data={data}
            onOpenDevices={(companyId) => setTab('devices', `?company=${companyId}`)}
          />
        )}
        {tab === 'devices' && <DevicesTab dealer={dealer} data={data} />}
        {tab === 'products' && <ProductsTab dealer={dealer} />}
        {tab === 'allocation' && <AllocatedInventoryTab dealer={dealer} data={data} />}
        {tab === 'users' && <UsersTab dealer={dealer} data={data} />}
        {tab === 'activity' && <ActivityTab dealer={dealer} data={data} />}
        {tab === 'info' && <InfoTab dealer={dealer} data={data} />}
      </div>
      {editing && (
        <PartnerFormDrawer
          dealer={dealer}
          onClose={() => setEditing(false)}
          onSaved={() => toast({ title: 'Partner saved' })}
        />
      )}
    </Card>
  );
}
