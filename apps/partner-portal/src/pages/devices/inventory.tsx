// Partner Portal › Fleet and devices › Devices: the Platform Admin → Partner → Customer hierarchy on
// the real database (IT-0081; one screen with Fleet since 14 Dec 2026). Reuses the Admin Console's
// assignment model (Inventory › Device Inventory) instead of a new one: one core.device row per unit.
//   Platform Admin gives a unit to a partner   owner_dealer_id   (Admin Console, unchanged)
//   The partner gives it to one of its companies company_id     (Assign, Reassign, Return to stock)
//   The partner or company fits it on a vehicle asset_id        (existing install workflow)
// A partner sees only units with its owner_dealer_id and can give them only to its own companies
// (core.company.dealer_id). Each assignment, move and return is written to the partner activity log
// (core.partner_activity) in the same save, as the Admin Console does. Counts are always worked out
// from the device rows; nothing is stored twice. The screen itself is mvts/DevicesTab.tsx; this file
// holds the data and the Assign / Return pop-ups.
import { useMemo, useState } from 'react';
import {
  Button,
  Chip,
  ComboBoxField,
  Modal,
  Note,
  SearchInput,
  SelectField,
  Stack,
  Table,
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

/** Same rule as the Admin Console (Partners › data): online when it reported in the last 30 minutes. */
const OFFLINE_AFTER_MIN = 30;

export type Assign = 'In partner stock' | 'With customer' | 'Installed' | 'Faulty' | 'Inactive';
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
const OPER_TONE: Record<Oper, 'green' | 'red' | 'neutral'> = {
  Online: 'green',
  'No transmission': 'red',
  'Never reported': 'neutral',
};

/** Postgres timestamp text as milliseconds (as the Admin Console reads it). */
const toTime = (v: string | null | undefined) =>
  v ? Date.parse(v.replace(' ', 'T').replace(/([+-]\d\d)$/, '$1:00')) : NaN;

export interface Unit {
  d: DeviceRow;
  name: string;
  model: string;
  type: string;
  company?: CompanyRow;
  vehicle: string;
  assign: Assign;
  oper: Oper;
  /** last report (ms), 0 = never */
  last: number;
  /** PARTNER = given by the Platform Admin / partner; CUSTOMER = the customer's own (CR 023) */
  owner: 'PARTNER' | 'CUSTOMER';
}

/** The signed-in partner's devices (every unit it owns: in stock, with customers, installed). */
export function useInventory(dealer: string) {
  const on = { enabled: !!dealer };
  const devices = useDevice({ owner_dealer_id: dealer }, on);
  const companies = useCompany({ dealer_id: dealer }, on);
  const companyIds = (companies.data ?? []).map((c) => c.id!);
  // Devices the partner's customers hold, also ones saved without this partner (customers' own).
  const coDevices = useDevice({ company_id: companyIds }, { enabled: companyIds.length > 0 });
  const assets = useTrackedAsset({ company_id: companyIds }, { enabled: companyIds.length > 0 });
  const models = useDeviceModel();
  const activity = usePartnerActivity({ dealer_id: dealer }, on);
  const live = [
    useVehicleLiveStates(),
    useAssetLiveStates(),
    useIotLiveStates(),
    usePersonLiveStates(),
  ];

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
    const all = new Map<number, DeviceRow>();
    for (const d of [...(devices.data ?? []), ...(coDevices.data ?? [])]) all.set(d.id!, d);
    return [...all.values()]
      .sort((a, b) => (a.id ?? 0) - (b.id ?? 0))
      .map((d) => {
        const m = d.model_id != null ? modelById.get(d.model_id) : undefined;
        const t = d.id != null ? seen.get(d.id) : undefined;
        const a = d.asset_id != null ? assetById.get(d.asset_id) : undefined;
        const never = t == null || Number.isNaN(t);
        return {
          d,
          name: d.device_name || m?.name || d.model || 'Device ' + d.id,
          model: m?.name ?? d.model ?? '—',
          type: d.device_type ?? '—',
          company: d.company_id != null ? coById.get(d.company_id) : undefined,
          vehicle: a
            ? (a.code ?? (a as { name?: string | null }).name ?? 'Vehicle ' + a.id)
            : d.asset_id != null
              ? 'Vehicle ' + d.asset_id
              : '',
          assign: assignOf(d),
          oper: never
            ? 'Never reported'
            : now - t <= OFFLINE_AFTER_MIN * 60_000
              ? 'Online'
              : 'No transmission',
          last: never ? 0 : t,
          owner: d.ownership === 'CUSTOMER' ? 'CUSTOMER' : 'PARTNER',
        } satisfies Unit;
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    devices.data,
    coDevices.data,
    companies.data,
    models.data,
    assets.data,
    ...live.map((l) => l.data),
  ]);

  return {
    units,
    companies: companies.data ?? [],
    ready: !!(devices.data && companies.data && models.data),
    error: [devices, companies, models].find((x) => x.error)?.error,
    /** core.partner_activity missing on this database (migration 017): save without the log row */
    logMissing: !!activity.error,
    refetch: async () => (await devices.refetch()).data ?? [],
  };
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
export function AssignModal(p: {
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
          f.ownership === 'CUSTOMER' ||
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
export function ReturnModal(p: {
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
      if (
        !f ||
        f.owner_dealer_id !== p.dealer ||
        f.ownership === 'CUSTOMER' ||
        f.company_id !== u.d.company_id
      )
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
