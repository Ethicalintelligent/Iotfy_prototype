// Partner Portal › Device inventory (IT-0081): the Platform Admin → Partner → Customer hierarchy on the
// real database. Reuses the Admin Console's assignment model (Inventory › Device Inventory) instead of
// a new one: one core.device row per physical unit.
//   Platform Admin gives a unit to a partner   owner_dealer_id   (Admin Console, unchanged)
//   The partner gives it to one of its companies company_id     (this page)
//   The partner or company fits it on a vehicle asset_id        (existing install workflow)
// A partner sees only units with its owner_dealer_id and can give them only to its own companies
// (core.company.dealer_id). Each assignment, move and return is written to the partner activity log
// (core.partner_activity) in the same save, as the Admin Console does. Counts are always worked out
// from the device rows; nothing is stored twice.
import { useMemo, useState } from 'react';
import {
  Button,
  Card,
  Chip,
  ComboBoxField,
  Loading,
  Modal,
  Note,
  SearchInput,
  SelectField,
  Stack,
  Table,
  useToast,
} from '@iotify/ui';
import {
  useAssetLiveStates,
  useCompany,
  useDevice,
  useDeviceModel,
  useIotLiveStates,
  usePartnerActivity,
  usePersonLiveStates,
  useSaveBatch,
  useTrackedAsset,
  useVehicleLiveStates,
  type CompanyRow,
  type DeviceRow,
  type PartnerActivityRow,
} from '@iotify/data';
import { useAuth } from '@iotify/auth';
import { Toolbar } from '@iotify/app-kit';
import { KpiCards, type Kpi } from './KpiCards';

/** Same rule as the Admin Console (Partners › data): online when it reported in the last 30 minutes. */
const OFFLINE_AFTER_MIN = 30;

type Assign = 'In partner stock' | 'With customer' | 'Installed' | 'Faulty' | 'Inactive';
type Oper = 'Online' | 'No transmission' | 'Never reported';

/** Where the unit is in the workflow: the Admin Console's deviceStatus, seen from the partner
 *  ("With company" is "With customer" here). Faulty / Inactive first, then Installed, With customer,
 *  In partner stock. */
const assignOf = (d: DeviceRow): Assign =>
  d.status === 'FAULTY'
    ? 'Faulty'
    : d.status === 'INACTIVE'
      ? 'Inactive'
      : d.asset_id != null
        ? 'Installed'
        : d.company_id != null
          ? 'With customer'
          : 'In partner stock';
const ASSIGN_TONE: Record<Assign, 'green' | 'blue' | 'amber' | 'red' | 'neutral'> = {
  'In partner stock': 'amber',
  'With customer': 'blue',
  Installed: 'green',
  Faulty: 'red',
  Inactive: 'neutral',
};
const OPER_TONE: Record<Oper, 'green' | 'red' | 'neutral'> = {
  Online: 'green',
  'No transmission': 'red',
  'Never reported': 'neutral',
};

/** Postgres timestamp text as milliseconds (as the Admin Console reads it). */
const toTime = (v: string | null | undefined) =>
  v ? Date.parse(v.replace(' ', 'T').replace(/([+-]\d\d)$/, '$1:00')) : NaN;

interface Unit {
  d: DeviceRow;
  name: string;
  model: string;
  type: string;
  company?: CompanyRow;
  vehicle: string;
  assign: Assign;
  oper: Oper;
}

export function DeviceInventoryPage() {
  const auth = useAuth();
  const dealer = auth.account ?? '';
  const readOnly = !!auth.support;
  const on = { enabled: !!dealer };
  const devices = useDevice({ owner_dealer_id: dealer }, on);
  const companies = useCompany({ dealer_id: dealer }, on);
  const companyIds = (companies.data ?? []).map((c) => c.id!);
  const assets = useTrackedAsset({ company_id: companyIds }, { enabled: companyIds.length > 0 });
  const models = useDeviceModel();
  const activity = usePartnerActivity({ dealer_id: dealer }, on);
  const live = [
    useVehicleLiveStates(),
    useAssetLiveStates(),
    useIotLiveStates(),
    usePersonLiveStates(),
  ];
  const toast = useToast();

  const [co, setCo] = useState(''); // Companies filter ('' = all, 'stock' = not with a customer)
  const [kpi, setKpi] = useState('');
  const [q, setQ] = useState('');
  const [sel, setSel] = useState<(string | number)[]>([]);
  const [assignOpen, setAssignOpen] = useState<{ ids: number[]; to?: string } | null>(null);
  const [back, setBack] = useState<Unit[] | null>(null);

  const ready = !!(devices.data && companies.data && models.data);
  const error = [devices, companies, models].find((x) => x.error)?.error;

  const units = useMemo<Unit[]>(() => {
    const seen = new Map<number, number>();
    for (const l of live)
      for (const r of (l.data ?? []) as { device_unit_id?: number | null; ts: string }[]) {
        if (r.device_unit_id == null) continue;
        const t = toTime(r.ts);
        if (!(seen.get(r.device_unit_id)! >= t)) seen.set(r.device_unit_id, t);
      }
    const now = Date.now();
    const coById = new Map((companies.data ?? []).map((c) => [c.id, c]));
    const modelById = new Map((models.data ?? []).map((m) => [m.id, m]));
    const assetById = new Map((assets.data ?? []).map((a) => [a.id, a]));
    return (devices.data ?? [])
      .slice()
      .sort((a, b) => (a.id ?? 0) - (b.id ?? 0))
      .map((d) => {
        const m = d.model_id != null ? modelById.get(d.model_id) : undefined;
        const t = d.id != null ? seen.get(d.id) : undefined;
        const a = d.asset_id != null ? assetById.get(d.asset_id) : undefined;
        return {
          d,
          name: d.device_name || m?.name || d.model || 'Device ' + d.id,
          model: m?.name ?? d.model ?? '—',
          type: d.device_type ?? '—',
          company: d.company_id != null ? coById.get(d.company_id) : undefined,
          vehicle: a
            ? ((a as { name?: string | null }).name ?? 'Vehicle ' + a.id)
            : d.asset_id != null
              ? 'Vehicle ' + d.asset_id
              : '',
          assign: assignOf(d),
          oper:
            t == null || Number.isNaN(t)
              ? 'Never reported'
              : now - t <= OFFLINE_AFTER_MIN * 60_000
                ? 'Online'
                : 'No transmission',
        } satisfies Unit;
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [devices.data, companies.data, models.data, assets.data, ...live.map((l) => l.data)]);

  if (!dealer) return <Note>Sign in as a partner to see its devices.</Note>;
  if (error) return <Note tone="red">{error.message}</Note>;
  if (!ready) return <Loading>Loading devices from Neon…</Loading>;

  // The Companies filter changes every figure on the page (no navigation).
  const scoped = units.filter((u) =>
    !co ? true : co === 'stock' ? u.assign === 'In partner stock' : String(u.d.company_id) === co,
  );
  const count = (f: (u: Unit) => boolean) => scoped.filter(f).length;
  const cards: Kpi[] = [
    {
      key: '',
      label: co ? 'Devices in view' : 'Allocated by Platform Admin',
      value: scoped.length,
      icon: 'chip',
      hue: 'slate',
    },
    {
      key: 'a:In partner stock',
      label: 'Available to assign',
      value: count((u) => u.assign === 'In partner stock'),
      icon: 'stock',
      hue: 'amber',
    },
    {
      key: 'a:customer',
      label: 'Assigned to customers',
      value: count((u) => u.d.company_id != null),
      icon: 'companies',
      hue: 'blue',
    },
    {
      key: 'a:Installed',
      label: 'Installed on vehicles',
      value: count((u) => u.assign === 'Installed'),
      icon: 'vehicles',
      hue: 'green',
    },
    {
      key: 'o:Online',
      label: 'Online',
      value: count((u) => u.oper === 'Online'),
      icon: 'signal',
      hue: 'teal',
    },
    {
      key: 'o:No transmission',
      label: 'No transmission',
      value: count((u) => u.oper === 'No transmission'),
      icon: 'wifioff',
      hue: 'red',
    },
    {
      key: 'a:off',
      label: 'Faulty or inactive',
      value: count((u) => u.assign === 'Faulty' || u.assign === 'Inactive'),
      icon: 'warn',
      hue: 'grey',
    },
  ];
  const byKpi = (u: Unit) => {
    if (!kpi) return true;
    const [k, v] = [kpi.slice(0, 1), kpi.slice(2)];
    if (k === 'o') return u.oper === v;
    if (v === 'customer') return u.d.company_id != null;
    if (v === 'off') return u.assign === 'Faulty' || u.assign === 'Inactive';
    return u.assign === v;
  };
  const qq = q.trim().toLowerCase();
  const rows = scoped
    .filter(byKpi)
    .filter(
      (u) =>
        !qq ||
        [u.name, u.d.imei, u.model, u.type, u.company?.name, u.vehicle, u.d.serial_no]
          .join(' ')
          .toLowerCase()
          .includes(qq),
    );
  const selected = units.filter((u) => sel.includes(u.d.id!));
  const selStock = selected.filter((u) => u.assign === 'In partner stock');

  // Customer-wise distribution (only the partner's own companies).
  const dist = (companies.data ?? [])
    .map((c) => {
      const l = units.filter((u) => u.d.company_id === c.id);
      return {
        c,
        total: l.length,
        installed: l.filter((u) => u.assign === 'Installed').length,
        online: l.filter((u) => u.oper === 'Online').length,
        nt: l.filter((u) => u.oper === 'No transmission').length,
      };
    })
    .filter((x) => x.total > 0)
    .sort((a, b) => b.total - a.total);

  const logMissing = !!activity.error;
  const coOptions = [
    { value: '', label: 'All companies' },
    { value: 'stock', label: 'Partner stock (not with a customer)' },
    ...(companies.data ?? [])
      .slice()
      .sort((a, b) => (a.name ?? '').localeCompare(b.name ?? ''))
      .map((c) => ({ value: String(c.id), label: c.name ?? 'Company ' + c.id })),
  ];

  return (
    <Stack dir="col" gap={14} align="stretch">
      {logMissing ? (
        <Note>
          This database has no partner activity log yet (core.partner_activity, migration 017).
          Assignments are saved without a log entry until the admin applies it.
        </Note>
      ) : null}
      <KpiCards cards={cards} active={kpi} onPick={setKpi} />

      <Card
        title="Customer-wise distribution"
        actions={<Chip tone="neutral">{dist.length} customers with devices</Chip>}
      >
        {dist.length ? (
          <Table
            bare
            label="Devices per customer"
            rows={dist}
            rowKey={(x) => x.c.id!}
            isSelected={(x) => String(x.c.id) === co}
            onRowClick={(x) => setCo(String(x.c.id) === co ? '' : String(x.c.id))}
            columns={[
              { header: 'Customer', cell: (x) => x.c.name },
              { header: 'Assigned devices', cell: (x) => x.total, align: 'right' },
              { header: 'Installed', cell: (x) => x.installed, align: 'right' },
              { header: 'Online', cell: (x) => x.online, align: 'right' },
              { header: 'No transmission', cell: (x) => x.nt, align: 'right' },
            ]}
          />
        ) : (
          <Note tone="grey">No device is with a customer yet.</Note>
        )}
      </Card>

      <Toolbar
        search={
          <SearchInput
            value={q}
            onChange={setQ}
            placeholder="Search name, IMEI, model, customer, vehicle"
          />
        }
      >
        <SelectField label="Companies" value={co} onChange={setCo} options={coOptions} />
        {sel.length ? (
          <>
            <Chip tone="blue">{sel.length} selected</Chip>
            <Button
              variant="primary"
              icon="plus"
              disabled={readOnly || !selStock.length}
              onClick={() => setAssignOpen({ ids: selStock.map((u) => u.d.id!) })}
            >
              Assign {selStock.length} to customer
            </Button>
            <Button onClick={() => setSel([])}>Clear</Button>
          </>
        ) : (
          <Button
            variant="primary"
            icon="plus"
            disabled={readOnly}
            onClick={() => setAssignOpen({ ids: [] })}
          >
            Assign devices
          </Button>
        )}
      </Toolbar>
      {sel.length && selStock.length < sel.length ? (
        <Note tone="grey">
          {sel.length - selStock.length} of the selected devices are already with a customer: only
          devices in your stock can be assigned.
        </Note>
      ) : null}

      <Table
        label="Devices"
        rows={rows}
        rowKey={(u) => u.d.id!}
        selection={
          readOnly ? undefined : { selected: sel, onChange: setSel, rowLabel: (u) => u.d.imei }
        }
        empty={
          units.length
            ? 'No device matches these filters.'
            : 'The Platform Admin has not given your account any device yet.'
        }
        columns={[
          { header: 'Device', cell: (u) => u.name },
          { header: 'IMEI', cell: (u) => u.d.imei },
          { header: 'Type', cell: (u) => u.type },
          { header: 'Model', cell: (u) => u.model },
          {
            header: 'Customer',
            cell: (u) =>
              u.company ? u.company.name : <span style={{ color: 'var(--muted)' }}>—</span>,
          },
          {
            header: 'Assignment',
            cell: (u) => <Chip tone={ASSIGN_TONE[u.assign]}>{u.assign}</Chip>,
          },
          { header: 'Operational', cell: (u) => <Chip tone={OPER_TONE[u.oper]}>{u.oper}</Chip> },
          {
            header: '',
            cell: (u) =>
              readOnly ? null : u.assign === 'In partner stock' ? (
                <Button size="sm" onClick={() => setAssignOpen({ ids: [u.d.id!] })}>
                  Assign
                </Button>
              ) : u.d.company_id != null && u.assign !== 'Installed' ? (
                <Stack gap={6}>
                  <Button size="sm" onClick={() => setAssignOpen({ ids: [u.d.id!], to: '' })}>
                    Reassign
                  </Button>
                  <Button size="sm" onClick={() => setBack([u])}>
                    Return to stock
                  </Button>
                </Stack>
              ) : u.assign === 'Installed' ? (
                <span
                  title="Remove it from the vehicle first (customer's Manage › Vehicle)"
                  style={{ color: 'var(--muted)' }}
                >
                  On {u.vehicle}
                </span>
              ) : null,
          },
        ]}
      />

      {assignOpen ? (
        <AssignModal
          dealer={dealer}
          units={units}
          companies={companies.data ?? []}
          start={assignOpen.ids}
          reassign={assignOpen.to !== undefined}
          logOk={!logMissing}
          onClose={() => setAssignOpen(null)}
          onDone={(n, name) => {
            setAssignOpen(null);
            setSel([]);
            toast({
              type: 'update',
              title: `${n} device${n === 1 ? '' : 's'} assigned`,
              desc: name,
            });
          }}
          refetch={async () => (await devices.refetch()).data ?? []}
        />
      ) : null}
      {back ? (
        <ReturnModal
          dealer={dealer}
          list={back}
          logOk={!logMissing}
          onClose={() => setBack(null)}
          onDone={() => {
            setBack(null);
            toast({
              type: 'update',
              title: 'Returned to your stock',
              desc: back.map((u) => u.d.imei).join(', '),
            });
          }}
          refetch={async () => (await devices.refetch()).data ?? []}
        />
      ) : null}
    </Stack>
  );
}

/** Log rows for the partner activity log (same shape as the Admin Console's usePartnerLog). */
function useLog() {
  const { user } = useAuth();
  return (dealer: string, action: string, u: Unit, extra = ''): Partial<PartnerActivityRow> => ({
    id: `PA-${crypto.randomUUID()}`,
    dealer_id: dealer,
    user_id: user?.id ?? null,
    user_name: user?.name ?? null,
    action,
    description: `${u.name} · IMEI ${u.d.imei}${extra}`,
    ref_table: 'device',
    ref_id: String(u.d.id),
  });
}

/* ---------- Assign: customer → eligible devices → review → confirm ---------- */
function AssignModal(p: {
  dealer: string;
  units: Unit[];
  companies: CompanyRow[];
  start: number[];
  reassign: boolean;
  logOk: boolean;
  onClose: () => void;
  onDone: (n: number, customer: string) => void;
  refetch: () => Promise<DeviceRow[]>;
}) {
  const batch = useSaveBatch();
  const log = useLog();
  const [step, setStep] = useState<'pick' | 'review'>('pick');
  const [to, setTo] = useState('');
  const [picked, setPicked] = useState<(string | number)[]>(p.start);
  const [q, setQ] = useState('');
  const [model, setModel] = useState('');
  const [err, setErr] = useState<string | null>(null);
  // Eligible: in this partner's stock; a reassignment offers the device being moved.
  const eligible = p.units.filter((u) =>
    p.reassign ? p.start.includes(u.d.id!) : u.assign === 'In partner stock',
  );
  const from = p.reassign ? eligible[0]?.company : undefined;
  const models = [...new Set(eligible.map((u) => u.model))].sort();
  const qq = q.trim().toLowerCase();
  const list = eligible
    .filter((u) => !model || u.model === model)
    .filter(
      (u) =>
        !qq ||
        [u.name, u.d.imei, u.model, u.type, u.d.serial_no].join(' ').toLowerCase().includes(qq),
    );
  const chosen = eligible.filter((u) => picked.includes(u.d.id!));
  const company = p.companies.find((c) => String(c.id) === to);
  const coOpts = p.companies
    // a suspended company cannot take new devices
    .filter((c) => (!from || c.id !== from.id) && c.status !== 'SUSPENDED')
    .map((c) => ({ value: String(c.id), label: c.name ?? 'Company ' + c.id }))
    .sort((a, b) => a.label.localeCompare(b.label));

  const confirm = async () => {
    setErr(null);
    if (!company || !chosen.length) return;
    try {
      // Checked again against the latest rows: another session may have assigned a unit meanwhile.
      const fresh = await p.refetch();
      const bad = chosen.filter((u) => {
        const f = fresh.find((d) => d.id === u.d.id);
        return (
          !f ||
          f.owner_dealer_id !== p.dealer ||
          f.asset_id != null ||
          f.status === 'FAULTY' ||
          f.status === 'INACTIVE' ||
          (p.reassign ? f.company_id !== u.d.company_id : f.company_id != null)
        );
      });
      if (bad.length)
        return setErr(
          `${bad.map((u) => u.d.imei).join(', ')} ${bad.length === 1 ? 'is' : 'are'} no longer available (changed by someone else). Close and try again.`,
        );
      const now = new Date().toISOString();
      const entries = p.logOk
        ? chosen.flatMap((u) =>
            p.reassign && u.company
              ? [
                  log(
                    p.dealer,
                    'Device moved to another customer',
                    u,
                    ` · ${u.company.name} → ${company.name}`,
                  ),
                ]
              : [log(p.dealer, 'Device assigned to customer', u, ` · ${company.name}`)],
          )
        : [];
      await batch.mutateAsync({
        upserts: entries.length ? [{ table: 'partner_activity', rows: entries }] : [],
        updates: [
          {
            table: 'device',
            rows: chosen.map((u) => ({ id: u.d.id, company_id: company.id, updated_at: now })),
          },
        ],
      });
      p.onDone(chosen.length, company.name ?? '');
    } catch (e) {
      setErr((e as Error).message);
    }
  };

  const title = p.reassign
    ? `Reassign device · ${eligible[0]?.d.imei ?? ''}`
    : 'Assign devices to a customer';
  return (
    <Modal
      open
      onClose={p.onClose}
      title={title}
      maxWidth={760}
      footer={
        step === 'pick' ? (
          <>
            <Chip tone={chosen.length ? 'blue' : 'neutral'}>{chosen.length} selected</Chip>
            <Button onClick={p.onClose}>Cancel</Button>
            <Button
              variant="primary"
              disabled={!company || !chosen.length}
              onClick={() => setStep('review')}
            >
              Review
            </Button>
          </>
        ) : (
          <>
            <Button onClick={() => setStep('pick')}>Back</Button>
            <Button variant="primary" disabled={batch.isPending} onClick={() => void confirm()}>
              {batch.isPending ? 'Saving…' : `Confirm assignment (${chosen.length})`}
            </Button>
          </>
        )
      }
    >
      {step === 'pick' ? (
        <Stack dir="col" gap={12} align="stretch">
          <ComboBoxField
            label="Customer"
            required
            value={to}
            onChange={setTo}
            options={coOpts}
            placeholder="Choose one of your companies"
            hint={
              p.reassign && from
                ? `Now with ${from.name}`
                : 'Only companies of your partner account are listed.'
            }
          />
          {p.reassign ? null : (
            <Stack gap={10} wrap>
              <SearchInput value={q} onChange={setQ} placeholder="Search name, IMEI, model" />
              <SelectField
                label="Model"
                value={model}
                onChange={setModel}
                options={[
                  { value: '', label: 'All models' },
                  ...models.map((m) => ({ value: m, label: m })),
                ]}
              />
            </Stack>
          )}
          <Table
            bare
            label="Devices available in your stock"
            rows={list}
            rowKey={(u) => u.d.id!}
            pageSize={10}
            selection={
              p.reassign
                ? undefined
                : { selected: picked, onChange: setPicked, rowLabel: (u) => u.d.imei }
            }
            empty={eligible.length ? 'No device matches.' : 'No device is available in your stock.'}
            columns={[
              { header: 'Device', cell: (u) => u.name },
              { header: 'IMEI', cell: (u) => u.d.imei },
              { header: 'Model', cell: (u) => u.model },
              {
                header: 'Operational',
                cell: (u) => <Chip tone={OPER_TONE[u.oper]}>{u.oper}</Chip>,
              },
            ]}
          />
        </Stack>
      ) : (
        <Stack dir="col" gap={12} align="stretch">
          <Note tone="green">
            {chosen.length} device{chosen.length === 1 ? '' : 's'} will go to <b>{company?.name}</b>
            {from ? ` (from ${from.name})` : ''}
            {from || !company?.name?.endsWith('.') ? '.' : ''} {company?.name} then sees{' '}
            {chosen.length === 1 ? 'it' : 'them'} in its own device list and can fit{' '}
            {chosen.length === 1 ? 'it' : 'them'} on its vehicles.
          </Note>
          {from ? (
            <Note>
              History recorded while the device was with {from.name} stays with {from.name}&apos;s
              vehicles; it is not moved to {company?.name}.
            </Note>
          ) : null}
          {chosen.some((u) => u.d.sim_card_id != null) ? (
            <Note tone="grey">The SIM cards paired with these devices stay paired.</Note>
          ) : null}
          <Table
            bare
            label="Devices to assign"
            rows={chosen}
            rowKey={(u) => u.d.id!}
            pageSize={10}
            columns={[
              { header: 'Device', cell: (u) => u.name },
              { header: 'IMEI', cell: (u) => u.d.imei },
              { header: 'Model', cell: (u) => u.model },
            ]}
          />
          {err ? <Note tone="red">{err}</Note> : null}
        </Stack>
      )}
    </Modal>
  );
}

/* ---------- Return to stock (only units not fitted on a vehicle) ---------- */
function ReturnModal(p: {
  dealer: string;
  list: Unit[];
  logOk: boolean;
  onClose: () => void;
  onDone: () => void;
  refetch: () => Promise<DeviceRow[]>;
}) {
  const batch = useSaveBatch();
  const log = useLog();
  const [err, setErr] = useState<string | null>(null);
  const u = p.list[0]!;
  const go = async () => {
    setErr(null);
    try {
      const f = (await p.refetch()).find((d) => d.id === u.d.id);
      if (!f || f.owner_dealer_id !== p.dealer || f.company_id !== u.d.company_id)
        return setErr('This device changed in the meantime. Close and try again.');
      if (f.asset_id != null)
        return setErr(
          'It is fitted on a vehicle now. The customer must remove it from the vehicle first.',
        );
      await batch.mutateAsync({
        upserts: p.logOk
          ? [
              {
                table: 'partner_activity',
                rows: [
                  log(
                    p.dealer,
                    'Device returned to partner stock',
                    u,
                    ` · from ${u.company?.name ?? ''}`,
                  ),
                ],
              },
            ]
          : [],
        updates: [
          {
            table: 'device',
            rows: [{ id: u.d.id, company_id: null, updated_at: new Date().toISOString() }],
          },
        ],
      });
      p.onDone();
    } catch (e) {
      setErr((e as Error).message);
    }
  };
  return (
    <Modal
      open
      onClose={p.onClose}
      title={`Return to stock · ${u.d.imei}`}
      maxWidth={520}
      footer={
        <>
          <Button onClick={p.onClose}>Cancel</Button>
          <Button variant="primary" disabled={batch.isPending} onClick={() => void go()}>
            {batch.isPending ? 'Saving…' : 'Return to stock'}
          </Button>
        </>
      }
    >
      <Stack dir="col" gap={12} align="stretch">
        <span>
          {u.name} goes back to your stock and leaves {u.company?.name}&apos;s device list. You can
          then assign it to another customer.
        </span>
        <Note>
          History recorded while it was with {u.company?.name} stays with {u.company?.name}.
        </Note>
        {err ? <Note tone="red">{err}</Note> : null}
      </Stack>
    </Modal>
  );
}
