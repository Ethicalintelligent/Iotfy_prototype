// Allocated Inventory (5 Dec 2026; replaces the quantity-based Device Allocation tab): the actual
// physical devices and SIM cards the Platform Admin has assigned to this partner in Inventory.
// No separate records: the same rows as Inventory › Device Inventory / SIM Inventory, read by
// owner_dealer_id (core.device, core.sim_card). Assign or move one there (or with Edit here, the
// same form) and it shows or leaves this list at once. The partner uses its devices across its
// companies through the existing Partner Portal workflow (fit on a company's vehicle).
//   Assignment Status    from the device row (In partner stock, With company, Installed…)
//   Connectivity Status  from the live states, as on the Devices tab (partner data)
//   History              the partner activity log rows of that device or SIM (registered, moved)
import { useState } from 'react';
import {
  Button,
  Chip,
  Loading,
  Modal,
  SearchInput,
  Stack,
  StatusChip,
  Table,
  Tabs,
} from '@iotify/ui';
import {
  useCompany,
  useDevice,
  useDeviceManufacturer,
  useDeviceModel,
  useLookups,
  useNodes,
  usePartnerActivity,
  useSimCard,
  useTrackedAsset,
  useDealers,
  type DealersRow,
  type DeviceRow,
  type SimCardRow,
} from '@iotify/data';
import { Toolbar } from '@iotify/app-kit';
import { DeviceForm, deviceStatus } from '../inventory/DeviceInventory';
import { SimForm, SIM_STATUS, operatorList } from '../inventory/SimInventory';
import { shortDateTime } from '../product-tree/stats';
import type { PartnerData } from './data';

type Sub = 'devices' | 'sims';

export function AllocatedInventoryTab({ dealer, data }: { dealer: DealersRow; data: PartnerData }) {
  const devices = useDevice();
  const sims = useSimCard();
  const [sub, setSub] = useState<Sub>('devices');
  if (!devices.data || !sims.data) return <Loading />;
  const myDevices = devices.data.filter((d) => d.owner_dealer_id === dealer.id);
  const mySims = sims.data.filter((s) => s.owner_dealer_id === dealer.id);
  return (
    <section className="ak-section">
      <Tabs<Sub>
        label="Allocated inventory"
        value={sub}
        onChange={setSub}
        tabs={[
          { key: 'devices', label: `Devices (${myDevices.length})` },
          { key: 'sims', label: `SIMs (${mySims.length})` },
        ]}
      />
      {sub === 'devices' ? (
        <DevicesList data={data} rows={myDevices} all={devices.data} />
      ) : (
        <SimsList rows={mySims} all={sims.data} />
      )}
    </section>
  );
}

function DevicesList({
  data,
  rows,
  all,
}: {
  data: PartnerData;
  rows: DeviceRow[];
  all: DeviceRow[];
}) {
  const models = useDeviceModel();
  const makers = useDeviceManufacturer();
  const nodes = useNodes();
  const companies = useCompany();
  const assets = useTrackedAsset();
  const [q, setQ] = useState('');
  const [editing, setEditing] = useState<DeviceRow | null>(null);
  const [history, setHistory] = useState<DeviceRow | null>(null);
  const model = (id?: number | null) => models.data?.find((m) => m.id === id);
  const maker = (id?: number | null) =>
    makers.data?.find((x) => x.id === model(id)?.manufacturer_id)?.name ?? '';
  const product = (id?: string | null) => nodes.data?.find((n) => n.id === id)?.name ?? '';
  const where = (d: DeviceRow) =>
    [
      companies.data?.find((c) => c.id === d.company_id)?.name,
      assets.data?.find((a) => a.id === d.asset_id)?.code,
    ]
      .filter(Boolean)
      .join(' · ');
  const needle = q.trim().toLowerCase();
  const shown = rows
    .filter(
      (d) =>
        !needle ||
        [
          d.imei,
          d.serial_no,
          maker(d.model_id),
          model(d.model_id)?.name,
          product(d.product_id),
          where(d),
        ]
          .join(' ')
          .toLowerCase()
          .includes(needle),
    )
    .sort((a, b) => (b.id ?? 0) - (a.id ?? 0));
  return (
    <>
      <Toolbar
        search={<SearchInput value={q} onChange={setQ} placeholder="Search IMEI, model, product" />}
      />
      <Table<DeviceRow>
        bare
        label="Allocated devices"
        rows={shown}
        rowKey={(d) => d.id ?? d.imei}
        empty={
          rows.length
            ? 'No device matches the search.'
            : 'No devices assigned to this partner yet. Assign them in Inventory › Device Inventory.'
        }
        columns={[
          { header: 'IMEI Number', cell: (d) => <b>{d.imei}</b> },
          { header: 'Manufacturer', cell: (d) => maker(d.model_id) || '—' },
          { header: 'Device Model', cell: (d) => model(d.model_id)?.name ?? d.model ?? '—' },
          { header: 'Serial Number', cell: (d) => d.serial_no || '—' },
          {
            header: 'Product',
            cell: (d) => product(d.product_id) || <span className="ui-muted">Not set</span>,
          },
          {
            header: 'Assignment Status',
            cell: (d) => (
              <span className="ak-stack">
                <StatusChip status={deviceStatus(d)} />
                {where(d) && <span className="ui-muted ak-hint">{where(d)}</span>}
              </span>
            ),
          },
          {
            header: 'Connectivity Status',
            cell: (d) => {
              const c = data.connectivityOf(d.id);
              const seen = data.lastSeenOf(d.id);
              return (
                <span className="ak-stack">
                  <Chip tone={c === 'Online' ? 'green' : c === 'Offline' ? 'red' : 'neutral'}>
                    {c}
                  </Chip>
                  <span className="ui-muted ak-hint">
                    {seen ? shortDateTime(seen) : 'Never reported'}
                  </span>
                </span>
              );
            },
          },
          {
            header: 'Actions',
            align: 'right',
            width: 170,
            cell: (d) => (
              <span className="ak-actions">
                <Button size="sm" icon="edit" onClick={() => setEditing(d)}>
                  Edit
                </Button>
                <Button size="sm" onClick={() => setHistory(d)}>
                  History
                </Button>
              </span>
            ),
          },
        ]}
      />
      {editing && <DeviceForm device={editing} all={all} onClose={() => setEditing(null)} />}
      {history?.id != null && (
        <HistoryDialog
          table="device"
          id={String(history.id)}
          title={`Device ${history.imei}`}
          onClose={() => setHistory(null)}
        />
      )}
    </>
  );
}

function SimsList({ rows, all }: { rows: SimCardRow[]; all: SimCardRow[] }) {
  const lookups = useLookups();
  const [q, setQ] = useState('');
  const [editing, setEditing] = useState<SimCardRow | null>(null);
  const [history, setHistory] = useState<SimCardRow | null>(null);
  const needle = q.trim().toLowerCase();
  const shown = rows
    .filter(
      (s) =>
        !needle ||
        [s.iccid, s.imsi, s.msisdn, s.apn, s.provider].join(' ').toLowerCase().includes(needle),
    )
    .sort((a, b) => (b.id ?? 0) - (a.id ?? 0));
  return (
    <>
      <Toolbar
        search={
          <SearchInput value={q} onChange={setQ} placeholder="Search ICCID, IMSI, mobile number" />
        }
      />
      <Table<SimCardRow>
        bare
        label="Allocated SIM cards"
        rows={shown}
        rowKey={(s) => s.id ?? s.iccid}
        empty={
          rows.length
            ? 'No SIM matches the search.'
            : 'No SIM cards assigned to this partner yet. Assign them in Inventory › SIM Inventory.'
        }
        columns={[
          { header: 'Network Operator', cell: (s) => s.provider || '—' },
          { header: 'Mobile Number', cell: (s) => s.msisdn || '—' },
          { header: 'ICCID', cell: (s) => <b>{s.iccid}</b> },
          { header: 'IMSI', cell: (s) => s.imsi || '—' },
          { header: 'APN', cell: (s) => s.apn || '—' },
          {
            header: 'SIM Status',
            cell: (s) => <StatusChip status={SIM_STATUS[s.status ?? 'IN_STOCK']} />,
          },
          {
            header: 'Actions',
            align: 'right',
            width: 170,
            cell: (s) => (
              <span className="ak-actions">
                <Button size="sm" icon="edit" onClick={() => setEditing(s)}>
                  Edit
                </Button>
                <Button size="sm" onClick={() => setHistory(s)}>
                  History
                </Button>
              </span>
            ),
          },
        ]}
      />
      {editing && (
        <SimForm
          sim={editing}
          all={all}
          operators={operatorList(lookups.data ?? [], all)}
          onClose={() => setEditing(null)}
        />
      )}
      {history?.id != null && (
        <HistoryDialog
          table="sim_card"
          id={String(history.id)}
          title={`SIM ${history.iccid}`}
          onClose={() => setHistory(null)}
        />
      )}
    </>
  );
}

/** Assignment history of one device or SIM: its partner activity log rows (every partner). */
function HistoryDialog({
  table,
  id,
  title,
  onClose,
}: {
  table: 'device' | 'sim_card';
  id: string;
  title: string;
  onClose: () => void;
}) {
  const log = usePartnerActivity({ ref_table: table, ref_id: id });
  const dealers = useDealers();
  const rows = (log.data ?? [])
    .slice()
    .sort((a, b) => String(b.created_at ?? '').localeCompare(String(a.created_at ?? '')));
  return (
    <Modal
      open
      onClose={onClose}
      title={`Assignment History · ${title}`}
      maxWidth={640}
      footer={
        <Button variant="primary" onClick={onClose}>
          Done
        </Button>
      }
    >
      <Stack dir="col" gap={10} align="stretch">
        <Table
          bare
          label="Assignment history"
          rows={rows}
          empty={
            log.isLoading
              ? 'Loading…'
              : 'No assignment changes logged yet (registered before the Inventory menu existed).'
          }
          columns={[
            { header: 'Date and Time', cell: (a) => shortDateTime(a.created_at) },
            { header: 'Action', cell: (a) => <b>{a.action}</b> },
            {
              header: 'Partner',
              cell: (a) => dealers.data?.find((x) => x.id === a.dealer_id)?.name ?? a.dealer_id,
            },
            { header: 'Details', cell: (a) => a.description ?? '—' },
            { header: 'By', cell: (a) => a.user_name ?? '—' },
          ]}
        />
      </Stack>
    </Modal>
  );
}
