// Allocated Inventory (5 Dec 2026; replaces the quantity-based Device Allocation tab): the actual
// physical devices and SIM cards the Platform Admin has assigned to this partner in Inventory.
// No separate records: the same rows as Inventory › Device Inventory / SIM Inventory, read by
// owner_dealer_id (core.device, core.sim_card). Assign or move one there (or with Edit here, the
// same form) and it shows or leaves this list at once. The partner uses its devices across its
// companies through the existing Partner Portal workflow (fit on a company's vehicle).
//   Assignment Status    from the device row (In partner stock, With company, Installed…)
//   Connectivity Status  from the live states, as on the Devices tab (partner data)
//   History              the partner activity log rows of that device or SIM (registered, moved)
// Allocate Device / Allocate SIM (7 Dec 2026): pick unassigned stock (no partner, no company, not
// fitted; possible since migration 028) and give it to this partner. The same Inventory rows are
// updated (owner_dealer_id), never copied, with a log row each in the same save. Rows are re-read
// just before saving, so a unit another admin allocated meanwhile is refused, never taken over.
import { useState } from 'react';
import {
  Button,
  Chip,
  Loading,
  Modal,
  Note,
  SearchInput,
  Stack,
  StatusChip,
  Table,
  Tabs,
  useToast,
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
  useSaveBatch,
  type DealersRow,
  type DeviceRow,
  type SimCardRow,
} from '@iotify/data';
import { Toolbar, useCoreRules } from '@iotify/app-kit';
import { DeviceForm, deviceStatus } from '../inventory/DeviceInventory';
import { SimForm, SIM_STATUS, operatorList, simAssignment } from '../inventory/SimInventory';
import { usePartnerLog } from './activity';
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
        <DevicesList dealer={dealer} data={data} rows={myDevices} all={devices.data} />
      ) : (
        <SimsList dealer={dealer} rows={mySims} all={sims.data} />
      )}
    </section>
  );
}

function DevicesList({
  dealer,
  data,
  rows,
  all,
}: {
  dealer: DealersRow;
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
  const [allocating, setAllocating] = useState(false);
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
      >
        <Button variant="primary" icon="plus" onClick={() => setAllocating(true)}>
          Allocate Device
        </Button>
      </Toolbar>
      <Table<DeviceRow>
        bare
        label="Allocated devices"
        rows={shown}
        rowKey={(d) => d.id ?? d.imei}
        empty={
          rows.length
            ? 'No device matches the search.'
            : 'No devices allocated to this partner yet. Use Allocate Device, or assign them in Inventory › Device Inventory.'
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
      {allocating && (
        <AllocateDevicesDialog
          dealer={dealer}
          all={all}
          maker={maker}
          modelName={(d) => model(d.model_id)?.name ?? d.model ?? ''}
          product={product}
          onClose={() => setAllocating(false)}
        />
      )}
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

function SimsList({
  dealer,
  rows,
  all,
}: {
  dealer: DealersRow;
  rows: SimCardRow[];
  all: SimCardRow[];
}) {
  const lookups = useLookups();
  const [allocating, setAllocating] = useState(false);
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
      >
        <Button variant="primary" icon="plus" onClick={() => setAllocating(true)}>
          Allocate SIM
        </Button>
      </Toolbar>
      <Table<SimCardRow>
        bare
        label="Allocated SIM cards"
        rows={shown}
        rowKey={(s) => s.id ?? s.iccid}
        empty={
          rows.length
            ? 'No SIM matches the search.'
            : 'No SIM cards allocated to this partner yet. Use Allocate SIM, or assign them in Inventory › SIM Inventory.'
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
      {allocating && (
        <AllocateSimsDialog dealer={dealer} all={all} onClose={() => setAllocating(false)} />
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

/** Only an Active partner can receive stock (Inactive / Suspended can't sign in or sell). */
const inactiveNote = (dealer: DealersRow) =>
  (dealer.status ?? 'Active') !== 'Active'
    ? `${dealer.name ?? dealer.id} is ${dealer.status}. Set the partner to Active before allocating stock to it.`
    : null;

/** Allocate Device: unassigned devices from Device Inventory whose product the partner has
 *  (Active or Trial), the same rule as Device Inventory's Partner field. Tick one or more, then
 *  Confirm Allocation: the device rows get this partner, with an "allocated" log row each. */
function AllocateDevicesDialog({
  dealer,
  all,
  maker,
  modelName,
  product,
  onClose,
}: {
  dealer: DealersRow;
  all: DeviceRow[];
  maker: (modelId?: number | null) => string;
  modelName: (d: DeviceRow) => string;
  product: (id?: string | null) => string;
  onClose: () => void;
}) {
  const devices = useDevice();
  const { rules } = useCoreRules();
  const batch = useSaveBatch();
  const log = usePartnerLog();
  const toast = useToast();
  const [q, setQ] = useState('');
  const [picked, setPicked] = useState<(string | number)[]>([]);
  const [error, setError] = useState<string | null>(null);
  // The products the partner may sell: Active / Trial assignments plus the products they include,
  // the same rule the Partner Portal uses (rules.dealerProducts).
  const products = rules?.dealerProducts(dealer.id) ?? new Set<string>();
  const inactive = inactiveNote(dealer);
  const free = all.filter((d) => deviceStatus(d) === 'Unassigned');
  // Devices without a product yet (newly bought, configured later) can go to any partner (bug
  // sheet 12 Dec 2026); a device with a product only to a partner that has that product.
  const available = free.filter((d) => !d.product_id || products.has(d.product_id));
  const hidden = free.length - available.length;
  const needle = q.trim().toLowerCase();
  const shown = available
    .filter(
      (d) =>
        !needle ||
        [d.imei, d.serial_no, maker(d.model_id), modelName(d), product(d.product_id)]
          .join(' ')
          .toLowerCase()
          .includes(needle),
    )
    .sort((a, b) => String(a.imei).localeCompare(String(b.imei)));

  const confirm = async () => {
    setError(null);
    try {
      // Re-read first: allocate only what is still unassigned (no partner, no company, not fitted).
      const fresh = (await devices.refetch()).data ?? [];
      const chosen = available.filter((d) => picked.includes(d.id ?? d.imei));
      const taken = chosen.filter((d) => {
        const now = fresh.find((x) => x.id === d.id);
        return !now || deviceStatus(now) !== 'Unassigned';
      });
      if (taken.length) {
        setPicked(picked.filter((k) => !taken.some((d) => (d.id ?? d.imei) === k)));
        return setError(
          `Already allocated meanwhile, not saved: IMEI ${taken.map((d) => d.imei).join(', ')}. Check the list and confirm again.`,
        );
      }
      const at = new Date().toISOString();
      await batch.mutateAsync({
        updates: [
          {
            table: 'device',
            rows: chosen.map((d) => ({ id: d.id, owner_dealer_id: dealer.id, updated_at: at })),
          },
        ],
        upserts: [
          {
            table: 'partner_activity',
            rows: log(
              dealer.id,
              chosen.map((d) => ({
                action: 'Device allocated to partner',
                description: `${`${maker(d.model_id)} ${modelName(d)}`.trim()} · IMEI ${d.imei}`,
                ref_table: 'device',
                ref_id: String(d.id),
              })),
            ),
          },
        ],
      });
      toast({
        type: 'add',
        title: `${chosen.length} device${chosen.length === 1 ? '' : 's'} allocated`,
        desc: dealer.name ?? dealer.id,
      });
      onClose();
    } catch (e) {
      setError((e as Error).message);
    }
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={`Allocate Device · ${dealer.name ?? dealer.id}`}
      maxWidth={860}
      footer={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button
            variant="primary"
            disabled={!picked.length || batch.isPending || !rules || !!inactive}
            onClick={confirm}
          >
            Confirm Allocation{picked.length ? ` (${picked.length})` : ''}
          </Button>
        </>
      }
    >
      <Stack dir="col" gap={10} align="stretch">
        {inactive && (
          <Note tone="red" role="alert" title="Partner not active">
            {inactive}
          </Note>
        )}
        <SearchInput
          value={q}
          onChange={setQ}
          placeholder="Search IMEI, model, serial number, product"
        />
        <Table<DeviceRow>
          bare
          label="Available devices"
          rows={shown}
          rowKey={(d) => d.id ?? d.imei}
          selection={{ selected: picked, onChange: setPicked, rowLabel: (d) => `IMEI ${d.imei}` }}
          empty={
            !rules
              ? 'Loading…'
              : available.length
                ? 'No available device matches the search.'
                : 'No unassigned devices available. Register devices without a partner in Inventory › Device Inventory.'
          }
          columns={[
            { header: 'IMEI Number', cell: (d) => <b>{d.imei}</b> },
            { header: 'Manufacturer', cell: (d) => maker(d.model_id) || '—' },
            { header: 'Device Model', cell: (d) => modelName(d) || '—' },
            { header: 'Serial Number', cell: (d) => d.serial_no || '—' },
            {
              header: 'Product',
              cell: (d) => product(d.product_id) || <span className="ui-muted">Not set</span>,
            },
          ]}
        />
        {hidden > 0 && (
          <p className="ui-muted ak-hint">
            {hidden} more unassigned device{hidden === 1 ? '' : 's'} not listed: their product is
            not actively assigned to this partner (Assigned Products).
          </p>
        )}
        {error && (
          <Note tone="red" title="Not allocated">
            {error}
          </Note>
        )}
      </Stack>
    </Modal>
  );
}

/** Allocate SIM: unassigned SIM cards from SIM Inventory (no partner, no company, not fitted in a
 *  device). Tick one or more, then Confirm Allocation: the SIM rows get this partner, with an
 *  "allocated" log row each. */
function AllocateSimsDialog({
  dealer,
  all,
  onClose,
}: {
  dealer: DealersRow;
  all: SimCardRow[];
  onClose: () => void;
}) {
  const sims = useSimCard();
  const devices = useDevice();
  const batch = useSaveBatch();
  const log = usePartnerLog();
  const toast = useToast();
  const [q, setQ] = useState('');
  const [picked, setPicked] = useState<(string | number)[]>([]);
  const [error, setError] = useState<string | null>(null);
  const inactive = inactiveNote(dealer);
  const fittedIn = (list: DeviceRow[]) =>
    new Set(
      list.flatMap((d) => [d.sim_card_id, d.secondary_sim_card_id]).filter((x) => x != null),
    ) as Set<number>;
  const fitted = fittedIn(devices.data ?? []);
  const available = all.filter((s) => simAssignment(s, fitted) === 'Unassigned');
  const needle = q.trim().toLowerCase();
  const shown = available
    .filter(
      (s) =>
        !needle || [s.provider, s.msisdn, s.iccid, s.imsi].join(' ').toLowerCase().includes(needle),
    )
    .sort((a, b) => String(a.iccid).localeCompare(String(b.iccid)));

  const confirm = async () => {
    setError(null);
    try {
      // Re-read first: allocate only what is still unassigned.
      const [freshSims, freshDevices] = await Promise.all([sims.refetch(), devices.refetch()]);
      const nowFitted = fittedIn(freshDevices.data ?? []);
      const chosen = available.filter((s) => picked.includes(s.id ?? s.iccid));
      const taken = chosen.filter((s) => {
        const now = (freshSims.data ?? []).find((x) => x.id === s.id);
        return !now || simAssignment(now, nowFitted) !== 'Unassigned';
      });
      if (taken.length) {
        setPicked(picked.filter((k) => !taken.some((s) => (s.id ?? s.iccid) === k)));
        return setError(
          `Already allocated meanwhile, not saved: ICCID ${taken.map((s) => s.iccid).join(', ')}. Check the list and confirm again.`,
        );
      }
      const at = new Date().toISOString();
      await batch.mutateAsync({
        updates: [
          {
            table: 'sim_card',
            rows: chosen.map((s) => ({ id: s.id, owner_dealer_id: dealer.id, updated_at: at })),
          },
        ],
        upserts: [
          {
            table: 'partner_activity',
            rows: log(
              dealer.id,
              chosen.map((s) => ({
                action: 'SIM allocated to partner',
                description: `${s.provider ?? ''} · ICCID ${s.iccid}`,
                ref_table: 'sim_card',
                ref_id: String(s.id),
              })),
            ),
          },
        ],
      });
      toast({
        type: 'add',
        title: `${chosen.length} SIM${chosen.length === 1 ? '' : 's'} allocated`,
        desc: dealer.name ?? dealer.id,
      });
      onClose();
    } catch (e) {
      setError((e as Error).message);
    }
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={`Allocate SIM · ${dealer.name ?? dealer.id}`}
      maxWidth={760}
      footer={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button
            variant="primary"
            disabled={!picked.length || batch.isPending || !devices.data || !!inactive}
            onClick={confirm}
          >
            Confirm Allocation{picked.length ? ` (${picked.length})` : ''}
          </Button>
        </>
      }
    >
      <Stack dir="col" gap={10} align="stretch">
        {inactive && (
          <Note tone="red" role="alert" title="Partner not active">
            {inactive}
          </Note>
        )}
        <SearchInput
          value={q}
          onChange={setQ}
          placeholder="Search operator, mobile number, ICCID, IMSI"
        />
        <Table<SimCardRow>
          bare
          label="Available SIM cards"
          rows={shown}
          rowKey={(s) => s.id ?? s.iccid}
          selection={{ selected: picked, onChange: setPicked, rowLabel: (s) => `ICCID ${s.iccid}` }}
          empty={
            !devices.data
              ? 'Loading…'
              : available.length
                ? 'No available SIM matches the search.'
                : 'No unassigned SIM cards available. Register SIMs without a partner in Inventory › SIM Inventory.'
          }
          columns={[
            { header: 'Network Operator', cell: (s) => s.provider || '—' },
            { header: 'Mobile Number', cell: (s) => s.msisdn || '—' },
            { header: 'ICCID', cell: (s) => <b>{s.iccid}</b> },
            { header: 'IMSI', cell: (s) => s.imsi || '—' },
          ]}
        />
        {error && (
          <Note tone="red" title="Not allocated">
            {error}
          </Note>
        )}
      </Stack>
    </Modal>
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
