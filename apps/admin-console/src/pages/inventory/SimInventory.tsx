// Inventory › SIM Inventory (5 Dec 2026): register and manage SIM cards. Reuses the existing
// registry, core.sim_card, with imsi and apn added and ICCID made unique (migration 027). The table
// shows SIM information only. A SIM is fitted to a device the existing way, core.device.sim_card_id
// (one device per SIM, unique in the database): optional in the form, never a table column here.
//   Network Operator  core.lookups list "Network Operator" (edit the values in Lookups)
//   Partner           core.sim_card.owner_dealer_id (Partners), or none: unassigned EIT stock
//                     (migration 028), allocated later here or from Partners › Allocated Inventory
// Every registration and partner change is written to the partner activity log in the same save.
import { useMemo, useState } from 'react';
import {
  Button,
  FieldGrid,
  IconButton,
  Loading,
  Modal,
  Note,
  SearchInput,
  SelectField,
  Stack,
  StatusChip,
  Table,
  TextField,
  useToast,
} from '@iotify/ui';
import {
  useCompany,
  useDealers,
  useDevice,
  useLookups,
  useNextIds,
  useSaveBatch,
  useSimCard,
  type LookupsRow,
  type SimCardRow,
} from '@iotify/data';
import { Toolbar } from '@iotify/app-kit';
import { usePartnerLog } from '../partners/activity';
import { KpiCards, type Kpi } from './KpiCards';

const ICCID = /^\d{18,22}$/;
const IMSI = /^\d{14,15}$/;
const MOBILE = /^\+?\d{7,15}$/;
export const SIM_STATUS: Record<NonNullable<SimCardRow['status']>, string> = {
  IN_STOCK: 'In stock',
  ACTIVE: 'Active',
  INACTIVE: 'Inactive',
  SUSPENDED: 'Suspended',
};
const statusOptions = Object.entries(SIM_STATUS).map(([value, label]) => ({ value, label }));

/** Network operators: the Lookups list, plus any value already on a SIM card. */
export function operatorList(lookups: LookupsRow[], sims: SimCardRow[]) {
  return [
    ...new Set([
      ...lookups
        .filter((l) => l.list === 'Network Operator' && l.active !== false)
        .sort((a, b) => (a.sort ?? 0) - (b.sort ?? 0))
        .map((l) => l.value ?? ''),
      ...sims.map((s) => s.provider ?? ''),
    ]),
  ].filter(Boolean);
}

/** Where a SIM is (one only): fitted in a device (core.device.sim_card_id or secondary_sim_card_id),
 *  else with a partner (owner_dealer_id), else with a company only, else Unassigned (EIT's own
 *  stock, possible since migration 028 dropped sim_card_owner_check). */
export type SimAssignment =
  'Unassigned' | 'Assigned to partner' | 'Assigned to device' | 'With company only';
export function simAssignment(s: SimCardRow, fitted: Set<number>): SimAssignment {
  if (s.id != null && fitted.has(s.id)) return 'Assigned to device';
  if (s.owner_dealer_id) return 'Assigned to partner';
  if (s.company_id != null) return 'With company only';
  return 'Unassigned';
}

export function SimInventory() {
  const sims = useSimCard();
  const devices = useDevice();
  const [assignment, setAssignment] = useState('');
  const dealers = useDealers();
  const lookups = useLookups();
  const [q, setQ] = useState('');
  const [operator, setOperator] = useState('');
  const [partner, setPartner] = useState('');
  const [status, setStatus] = useState('');
  const [form, setForm] = useState<SimCardRow | 'new' | null>(null);
  const partnerName = useMemo(
    () => (id?: string | null) => dealers.data?.find((x) => x.id === id)?.name ?? id ?? '',
    [dealers.data],
  );
  if (!sims.data || !dealers.data || !lookups.data || !devices.data) return <Loading />;
  const fitted = new Set(
    devices.data
      .flatMap((d) => [d.sim_card_id, d.secondary_sim_card_id])
      .filter((x): x is number => x != null),
  );
  const where = (x: SimCardRow) => simAssignment(x, fitted);
  const count = (a: SimAssignment) => sims.data!.filter((x) => where(x) === a).length;
  const cards: Kpi[] = [
    { key: '', label: 'Total SIMs', value: sims.data.length, icon: 'signal', hue: 'green' },
    {
      key: 'Unassigned',
      label: 'Unassigned SIMs',
      value: count('Unassigned'),
      icon: 'warn',
      hue: 'amber',
    },
    {
      key: 'Assigned to partner',
      label: 'Assigned to Partners',
      value: count('Assigned to partner'),
      icon: 'dealers',
      hue: 'blue',
    },
    {
      key: 'Assigned to device',
      label: 'Assigned to Devices',
      value: count('Assigned to device'),
      icon: 'hardware',
      hue: 'teal',
    },
  ];

  const operators = operatorList(lookups.data, sims.data);
  const needle = q.trim().toLowerCase();
  const rows = sims.data
    .filter((s) => !operator || s.provider === operator)
    .filter((s) => !partner || s.owner_dealer_id === partner)
    .filter((s) => !status || s.status === status)
    .filter((s) => !assignment || where(s) === assignment)
    .filter(
      (s) =>
        !needle ||
        [s.iccid, s.imsi, s.msisdn, s.serial_no, s.apn, s.provider, partnerName(s.owner_dealer_id)]
          .join(' ')
          .toLowerCase()
          .includes(needle),
    )
    .sort((a, b) => (b.id ?? 0) - (a.id ?? 0));

  return (
    <>
      <KpiCards cards={cards} active={assignment} onPick={setAssignment} />
      <Toolbar
        search={
          <SearchInput value={q} onChange={setQ} placeholder="Search ICCID, IMSI, mobile number" />
        }
      >
        <SelectField
          label="Network Operator"
          value={operator}
          onChange={setOperator}
          placeholder="All operators"
          options={operators.map((o) => ({ value: o, label: o }))}
        />
        <SelectField
          label="Partner"
          value={partner}
          onChange={setPartner}
          placeholder="All partners"
          options={dealers.data.map((x) => ({ value: x.id, label: x.name ?? x.id }))}
        />
        <SelectField
          label="SIM Status"
          value={status}
          onChange={setStatus}
          placeholder="All statuses"
          options={statusOptions}
        />
        <SelectField
          label="Assignment"
          value={assignment}
          onChange={setAssignment}
          placeholder="All"
          options={(
            [
              'Unassigned',
              'Assigned to partner',
              'Assigned to device',
              'With company only',
            ] as const
          ).map((a) => ({ value: a, label: a }))}
        />
        <Button size="sm" variant="primary" icon="plus" onClick={() => setForm('new')}>
          Add SIM
        </Button>
      </Toolbar>
      <Table<SimCardRow>
        label="SIM inventory"
        rows={rows}
        rowKey={(s) => s.id ?? s.iccid}
        empty={
          sims.data.length
            ? 'No SIM matches the search or filters.'
            : 'No SIM cards yet. Add the first one.'
        }
        columns={[
          { header: 'Network Operator', cell: (s) => s.provider || '—' },
          { header: 'Mobile Number', cell: (s) => s.msisdn || '—' },
          { header: 'ICCID', cell: (s) => <b>{s.iccid}</b> },
          { header: 'IMSI', cell: (s) => s.imsi || '—' },
          { header: 'APN', cell: (s) => s.apn || '—' },
          { header: 'Partner', cell: (s) => partnerName(s.owner_dealer_id) || '—' },
          {
            header: 'SIM Status',
            cell: (s) => <StatusChip status={SIM_STATUS[s.status ?? 'IN_STOCK']} />,
          },
          {
            header: 'Actions',
            align: 'right',
            width: 70,
            cell: (s) => (
              <IconButton icon="edit" label={`Edit ${s.iccid}`} onClick={() => setForm(s)} />
            ),
          },
        ]}
      />
      {form && (
        <SimForm
          sim={form === 'new' ? undefined : form}
          all={sims.data}
          operators={operators}
          onClose={() => setForm(null)}
        />
      )}
    </>
  );
}

/** Add / Edit SIM; the device it is fitted in is optional. Also used by Partners › Allocated Inventory. */
export function SimForm({
  sim,
  all,
  operators,
  onClose,
}: {
  sim?: SimCardRow;
  all: SimCardRow[];
  operators: string[];
  onClose: () => void;
}) {
  const dealers = useDealers();
  const devices = useDevice();
  const companies = useCompany();
  const nextIds = useNextIds();
  const batch = useSaveBatch();
  const log = usePartnerLog();
  const toast = useToast();
  const isNew = !sim;
  // The device the SIM is fitted in, in either slot (main or second SIM).
  const fittedIn = devices.data?.find(
    (d) => sim?.id != null && (d.sim_card_id === sim.id || d.secondary_sim_card_id === sim.id),
  );
  const fittedSlot: 'sim_card_id' | 'secondary_sim_card_id' =
    fittedIn && fittedIn.sim_card_id !== sim?.id ? 'secondary_sim_card_id' : 'sim_card_id';
  const [v, setV] = useState({
    provider: sim?.provider ?? '',
    serial: sim?.serial_no ?? '',
    iccid: sim?.iccid ?? '',
    imsi: sim?.imsi ?? '',
    msisdn: sim?.msisdn ?? '',
    apn: sim?.apn ?? '',
    partner: sim?.owner_dealer_id ?? '',
    status: (sim?.status ?? 'IN_STOCK') as NonNullable<SimCardRow['status']>,
    device: fittedIn?.id != null ? String(fittedIn.id) : '',
  });
  const [shown, setShown] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const set = (k: keyof typeof v, x: string) => {
    setError(null);
    setV((s) => ({ ...s, [k]: x }));
  };
  // A SIM a company already uses stays with that company's partner.
  const company =
    sim?.company_id != null ? companies.data?.find((c) => c.id === sim.company_id) : undefined;
  const locked = !!company;
  // No saving until the lists the checks use are loaded.
  const ready = !!(dealers.data && devices.data && companies.data);
  // Devices of the chosen partner with a free main SIM slot (plus the one it is fitted in now).
  const deviceOptions = (devices.data ?? [])
    .filter(
      (d) =>
        (!!v.partner && d.owner_dealer_id === v.partner && d.sim_card_id == null) ||
        (fittedIn && d.id === fittedIn.id),
    )
    .map((d) => ({
      value: String(d.id),
      label: `IMEI ${d.imei}${d.model ? ` · ${d.model}` : ''}`,
    }));

  const problems: Record<string, string> = {};
  const iccid = v.iccid.trim();
  if (!v.provider) problems.provider = 'Choose the network operator.';
  if (!iccid) problems.iccid = 'Enter the ICCID.';
  else if (!ICCID.test(iccid)) problems.iccid = 'An ICCID has 18 to 22 digits.';
  else if (all.some((s) => s.iccid === iccid && s.id !== sim?.id))
    problems.iccid = `ICCID ${iccid} is already registered.`;
  const imsi = v.imsi.trim();
  if (imsi && !IMSI.test(imsi)) problems.imsi = 'An IMSI has 14 or 15 digits.';
  else if (imsi && all.some((s) => s.imsi === imsi && s.id !== sim?.id))
    problems.imsi = `IMSI ${imsi} is already registered.`;
  const msisdn = v.msisdn.replace(/[\s-]/g, '');
  if (msisdn && !MOBILE.test(msisdn))
    problems.msisdn = 'Digits only (a leading + is allowed), 7 to 15 digits.';
  if (v.serial.trim().length > 40) problems.serial = 'At most 40 characters.';
  if (v.apn.trim().length > 100) problems.apn = 'At most 100 characters.';
  // No partner = unassigned EIT stock, unless a company already uses the SIM.
  if (!v.partner && locked) problems.partner = 'Choose the partner.';
  // A SIM stays with the partner of the device it is fitted in: it can't be moved to another
  // partner (or back to EIT stock) while it sits in that device.
  const keptIn = v.device ? devices.data?.find((d) => String(d.id) === v.device) : undefined;
  if (!problems.partner && keptIn && (keptIn.owner_dealer_id ?? '') !== v.partner)
    problems.partner = `This SIM is fitted in device IMEI ${keptIn.imei}${
      keptIn.owner_dealer_id
        ? `, which belongs to ${dealers.data?.find((x) => x.id === keptIn.owner_dealer_id)?.name ?? keptIn.owner_dealer_id}`
        : ''
    }. Take it out of the device (Fitted in device: Not fitted) before moving it.`;
  // One device per SIM: a SIM already in a second device (either slot) can't be fitted again.
  if (
    v.device &&
    (devices.data ?? []).some(
      (d) =>
        d.id !== fittedIn?.id &&
        sim?.id != null &&
        (d.sim_card_id === sim.id || d.secondary_sim_card_id === sim.id),
    )
  )
    problems.device = 'This SIM is already fitted in another device. Take it out there first.';
  const err = (k: string) => (shown ? problems[k] : undefined);

  const save = async () => {
    if (!ready) return;
    setShown(true);
    setError(null);
    if (Object.keys(problems).length) return;
    try {
      const id = sim?.id ?? (await nextIds('sim_card'))[0]!;
      const row: Partial<SimCardRow> = {
        id,
        provider: v.provider,
        serial_no: v.serial.trim() || null,
        iccid,
        imsi: imsi || null,
        msisdn: msisdn || null,
        apn: v.apn.trim() || null,
        owner_dealer_id: v.partner || null,
        status: v.status,
        updated_at: new Date().toISOString(),
      };
      if (isNew) Object.assign(row, { public_id: crypto.randomUUID(), active: true });
      // Device link: free the old device first, then fit the chosen one (one device per SIM).
      const oldDevice = fittedIn?.id != null ? String(fittedIn.id) : '';
      const deviceRows =
        v.device === oldDevice
          ? []
          : [
              ...(oldDevice ? [{ id: Number(oldDevice), [fittedSlot]: null }] : []),
              ...(v.device ? [{ id: Number(v.device), sim_card_id: id }] : []),
            ];
      const entries = !v.partner
        ? sim?.owner_dealer_id
          ? log(sim.owner_dealer_id, [
              {
                action: 'SIM returned to EIT stock',
                description: `${v.provider} · ICCID ${iccid}`,
                ref_table: 'sim_card',
                ref_id: String(id),
              },
            ])
          : []
        : isNew
          ? log(v.partner, [
              {
                action: 'SIM registered',
                description: `${v.provider} · ICCID ${iccid}`,
                ref_table: 'sim_card',
                ref_id: String(id),
              },
            ])
          : v.partner !== (sim.owner_dealer_id ?? '')
            ? [
                ...log(v.partner, [
                  {
                    action: 'SIM moved to partner',
                    description: `${v.provider} · ICCID ${iccid}`,
                    ref_table: 'sim_card',
                    ref_id: String(id),
                  },
                ]),
                // Logged for the partner it leaves too, as Device Inventory does.
                ...(sim.owner_dealer_id
                  ? log(sim.owner_dealer_id, [
                      {
                        action: 'SIM moved to another partner',
                        description: `${v.provider} · ICCID ${iccid}`,
                        ref_table: 'sim_card',
                        ref_id: String(id),
                      },
                    ])
                  : []),
              ]
            : [];
      await batch.mutateAsync({
        upserts: [
          ...(isNew ? [{ table: 'sim_card' as const, rows: [row] }] : []),
          ...(entries.length ? [{ table: 'partner_activity' as const, rows: entries }] : []),
        ],
        updates: [
          ...(isNew ? [] : [{ table: 'sim_card' as const, rows: [row] }]),
          ...(deviceRows.length ? [{ table: 'device' as const, rows: deviceRows }] : []),
        ],
      });
      toast({
        type: isNew ? 'add' : 'update',
        title: isNew ? 'SIM registered' : 'SIM saved',
        desc: `ICCID ${iccid}`,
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
      title={isNew ? 'Add SIM' : `Edit SIM · ${sim.iccid}`}
      maxWidth={620}
      footer={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button
            variant="primary"
            disabled={!ready || batch.isPending}
            onClick={() => void save()}
          >
            {!ready ? 'Loading…' : batch.isPending ? 'Saving…' : isNew ? 'Add SIM' : 'Save'}
          </Button>
        </>
      }
    >
      <Stack dir="col" gap={14} align="stretch">
        <FieldGrid>
          <SelectField
            label="Network Operator"
            required
            value={v.provider}
            placeholder="Choose…"
            options={operators.map((o) => ({ value: o, label: o }))}
            error={err('provider')}
            onChange={(x) => set('provider', x)}
          />
          <TextField
            label="SIM Number"
            value={v.serial}
            placeholder="If printed on the card"
            error={err('serial')}
            onChange={(x) => set('serial', x)}
          />
          <TextField
            label="ICCID"
            required
            value={v.iccid}
            placeholder="18 to 22 digits"
            error={err('iccid')}
            onChange={(x) => set('iccid', x.replace(/\s/g, ''))}
          />
          <TextField
            label="IMSI"
            value={v.imsi}
            placeholder="15 digits"
            error={err('imsi')}
            onChange={(x) => set('imsi', x.replace(/\s/g, ''))}
          />
          <TextField
            label="Mobile Number"
            type="tel"
            value={v.msisdn}
            placeholder="e.g. 966553101213"
            error={err('msisdn')}
            onChange={(x) => set('msisdn', x)}
          />
          <TextField
            label="APN"
            value={v.apn}
            placeholder="e.g. iot.operator.com"
            error={err('apn')}
            onChange={(x) => set('apn', x)}
          />
          <SelectField
            label="Partner"
            required={locked}
            value={v.partner}
            placeholder={locked ? 'Choose…' : 'Unassigned (EIT stock)'}
            options={(dealers.data ?? [])
              // Only Active partners receive stock; the SIM's current partner stays listed.
              .filter(
                (x) =>
                  (x.status ?? 'Active') === 'Active' ||
                  x.id === sim?.owner_dealer_id ||
                  x.id === v.partner,
              )
              .map((x) => ({ value: x.id, label: x.name ?? x.id }))}
            readOnly={locked}
            hint={
              locked
                ? `Used by ${company?.name}: the partner can’t change.`
                : 'Leave Unassigned to keep it in EIT stock and allocate it later.'
            }
            error={err('partner')}
            onChange={(x) => {
              set('partner', x);
              if (!fittedIn) set('device', '');
            }}
          />
          <SelectField
            label="SIM Status"
            required
            value={v.status}
            options={statusOptions}
            onChange={(x) => set('status', x)}
          />
          <SelectField
            label="Fitted in device (optional)"
            value={v.device}
            placeholder={v.partner ? 'Not fitted' : 'Choose the partner first'}
            options={deviceOptions}
            error={err('device')}
            onChange={(x) => set('device', x)}
          />
        </FieldGrid>
        {error && (
          <Note tone="red" role="alert">
            <b>Not saved.</b> {error}
          </Note>
        )}
      </Stack>
    </Modal>
  );
}
