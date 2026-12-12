// Inventory › Device Inventory (5 Dec 2026): register physical devices and give each a device model,
// a product and a partner. Reuses the existing registry, core.device (one row per unit, IMEI unique
// in the database, one company and one vehicle at a time), with core.device.product_id (migration
// 027). The rest of the workflow already exists and is unchanged: the partner sees the device in
// its stock (Partner Portal, owner_dealer_id), assigns it to one of its companies (company_id), and
// the partner or company installs it on a vehicle (asset_id).
//   Manufacturer / Device Model  Hardware Catalogue (core.device_manufacturer / core.device_model)
//   Product                      Product Tree: products the model is associated with (product_devices);
//                                optional (bug sheet 12 Dec 2026): a newly bought device can be
//                                registered before it is configured for a product, and set later
//   Partner                      Partners with that product assigned (Active / Trial), or none:
//                                unassigned EIT stock (migration 028), allocated later from here or
//                                from Partners › Allocated Inventory › Allocate Device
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
  useDeviceManufacturer,
  useDeviceModel,
  useNextIds,
  useNodes,
  useProductDevices,
  useSaveBatch,
  useSubscriptions,
  useTrackedAsset,
  type DeviceRow,
} from '@iotify/data';
import { Toolbar, useCoreRules } from '@iotify/app-kit';
import { usePartnerLog } from '../partners/activity';
import { usePartnerData } from '../partners/data';
import { KpiCards, type Kpi } from './KpiCards';

const IMEI = /^\d{15}$/;
const STATUSES = [
  'Unassigned',
  'In partner stock',
  'With company',
  'Installed',
  'Faulty',
  'Inactive',
] as const;
const CONNECTIVITY = ['Online', 'Offline', 'Unknown'] as const;
type Status = (typeof STATUSES)[number];

/** Where the unit is in the workflow (worked out from the device row, never stored twice). Each
 *  device has exactly one: Faulty / Inactive first (core.device.status), then Installed (asset_id),
 *  With company (company_id), In partner stock (owner_dealer_id), else Unassigned (EIT's own stock,
 *  possible since migration 028 dropped device_owner_check). */
export const deviceStatus = (d: DeviceRow): Status =>
  d.status === 'FAULTY'
    ? 'Faulty'
    : d.status === 'INACTIVE'
      ? 'Inactive'
      : d.asset_id != null
        ? 'Installed'
        : d.company_id != null
          ? 'With company'
          : d.owner_dealer_id != null
            ? 'In partner stock'
            : 'Unassigned';

export function DeviceInventory() {
  const devices = useDevice();
  const models = useDeviceModel();
  const makers = useDeviceManufacturer();
  const nodes = useNodes();
  const dealers = useDealers();
  const companies = useCompany();
  const assets = useTrackedAsset();
  const links = useProductDevices();
  const subs = useSubscriptions();
  const [q, setQ] = useState('');
  const [partner, setPartner] = useState('');
  const [product, setProduct] = useState('');
  const [status, setStatus] = useState('');
  const [online, setOnline] = useState('');
  const [form, setForm] = useState<DeviceRow | 'new' | null>(null);
  // Connectivity from the live states, the same rule as Partners › Devices.
  const live = usePartnerData();

  const ready =
    devices.data &&
    models.data &&
    makers.data &&
    nodes.data &&
    dealers.data &&
    links.data &&
    subs.data;
  const look = useMemo(() => {
    const model = (id: unknown) => models.data?.find((m) => String(m.id) === String(id ?? ''));
    const maker = (mid: unknown) =>
      makers.data?.find((x) => x.id === model(mid)?.manufacturer_id)?.name ?? '';
    return {
      model,
      maker,
      product: (id?: string | null) => nodes.data?.find((n) => n.id === id)?.name ?? '',
      partner: (id?: string | null) => dealers.data?.find((x) => x.id === id)?.name ?? id ?? '',
      company: (id?: number | null) => companies.data?.find((c) => c.id === id)?.name ?? '',
      vehicle: (id?: number | null) => assets.data?.find((a) => a.id === id)?.code ?? '',
    };
  }, [models.data, makers.data, nodes.data, dealers.data, companies.data, assets.data]);
  if (!ready) return <Loading />;

  const needle = q.trim().toLowerCase();
  const rows = devices
    .data!.filter((d) => !partner || d.owner_dealer_id === partner)
    .filter((d) => !product || d.product_id === product)
    .filter((d) => !status || deviceStatus(d) === status)
    .filter((d) => !online || live.connectivityOf(d.id) === online)
    .filter(
      (d) =>
        !needle ||
        [
          d.imei,
          d.serial_no,
          look.maker(d.model_id),
          look.model(d.model_id)?.name,
          look.product(d.product_id),
          look.partner(d.owner_dealer_id),
        ]
          .join(' ')
          .toLowerCase()
          .includes(needle),
    )
    .sort((a, b) => (b.id ?? 0) - (a.id ?? 0));
  const productOptions = [...new Set(devices.data!.map((d) => d.product_id).filter(Boolean))]
    .map((id) => ({ value: id!, label: look.product(id) }))
    .sort((a, b) => a.label.localeCompare(b.label));

  // Summary cards: real counts over all devices, each device in one status only.
  const count = (st: Status) => devices.data!.filter((d) => deviceStatus(d) === st).length;
  const cards: Kpi[] = [
    {
      key: '',
      label: 'Total Devices',
      value: devices.data!.length,
      icon: 'hardware',
      hue: 'green',
    },
    {
      key: 'Unassigned',
      label: 'Unassigned Devices',
      value: count('Unassigned'),
      icon: 'warn',
      hue: 'amber',
    },
    {
      key: 'In partner stock',
      label: 'In Partner Stock',
      value: count('In partner stock'),
      icon: 'dealers',
      hue: 'blue',
    },
    {
      key: 'Installed',
      label: 'Installed Devices',
      value: count('Installed'),
      icon: 'vehicles',
      hue: 'teal',
    },
  ];

  return (
    <>
      <KpiCards cards={cards} active={status} onPick={setStatus} />
      <Toolbar
        search={
          <SearchInput
            value={q}
            onChange={setQ}
            placeholder="Search IMEI, serial, model, partner"
          />
        }
      >
        <SelectField
          label="Partner"
          value={partner}
          onChange={setPartner}
          placeholder="All partners"
          options={(dealers.data ?? []).map((x) => ({ value: x.id, label: x.name ?? x.id }))}
        />
        <SelectField
          label="Product"
          value={product}
          onChange={setProduct}
          placeholder="All products"
          options={productOptions}
        />
        <SelectField
          label="Status"
          value={status}
          onChange={setStatus}
          placeholder="All statuses"
          options={STATUSES.map((s) => ({ value: s, label: s }))}
        />
        <SelectField
          label="Connectivity"
          value={online}
          onChange={setOnline}
          placeholder="All"
          options={CONNECTIVITY.map((c) => ({ value: c, label: c }))}
        />
        <Button size="sm" variant="primary" icon="plus" onClick={() => setForm('new')}>
          Add Device
        </Button>
      </Toolbar>
      <Table<DeviceRow>
        label="Device inventory"
        rows={rows}
        rowKey={(d) => d.id ?? d.imei}
        empty={
          devices.data!.length
            ? 'No device matches the search or filters.'
            : 'No devices yet. Add the first one.'
        }
        columns={[
          { header: 'IMEI Number', cell: (d) => <b>{d.imei}</b> },
          { header: 'Manufacturer', cell: (d) => look.maker(d.model_id) || '—' },
          { header: 'Device Model', cell: (d) => look.model(d.model_id)?.name ?? d.model ?? '—' },
          { header: 'Serial Number', cell: (d) => d.serial_no || '—' },
          {
            header: 'Product',
            cell: (d) => look.product(d.product_id) || <span className="ui-muted">Not set</span>,
          },
          { header: 'Partner', cell: (d) => look.partner(d.owner_dealer_id) || '—' },
          {
            header: 'Status',
            cell: (d) => {
              const s = deviceStatus(d);
              const where = [look.company(d.company_id), look.vehicle(d.asset_id)]
                .filter(Boolean)
                .join(' · ');
              return (
                <span className="ak-stack">
                  <StatusChip status={s} />
                  {where && <span className="ui-muted ak-hint">{where}</span>}
                </span>
              );
            },
          },
          {
            header: 'Actions',
            align: 'right',
            width: 70,
            cell: (d) => (
              <IconButton icon="edit" label={`Edit ${d.imei}`} onClick={() => setForm(d)} />
            ),
          },
        ]}
      />
      {form && (
        <DeviceForm
          device={form === 'new' ? undefined : form}
          all={devices.data!}
          onClose={() => setForm(null)}
        />
      )}
    </>
  );
}

/** Add / Edit Device: Manufacturer, Device Model, IMEI, Serial Number, Product, Partner.
 *  Also used by Partners › Allocated Inventory. */
export function DeviceForm({
  device,
  all,
  onClose,
}: {
  device?: DeviceRow;
  all: DeviceRow[];
  onClose: () => void;
}) {
  const models = useDeviceModel();
  const makers = useDeviceManufacturer();
  const nodes = useNodes();
  const dealers = useDealers();
  const companies = useCompany();
  const links = useProductDevices();
  const subs = useSubscriptions();
  const nextIds = useNextIds();
  const batch = useSaveBatch();
  const log = usePartnerLog();
  const toast = useToast();
  const isNew = !device;
  const startModel = models.data?.find((m) => m.id === device?.model_id);
  const [maker, setMaker] = useState(
    startModel?.manufacturer_id != null ? String(startModel.manufacturer_id) : '',
  );
  const [model, setModel] = useState(device?.model_id != null ? String(device.model_id) : '');
  const [imei, setImei] = useState(device?.imei ?? '');
  const [serial, setSerial] = useState(device?.serial_no ?? '');
  const [product, setProduct] = useState(device?.product_id ?? '');
  const [partnerPick, setPartner] = useState(device?.owner_dealer_id ?? '');
  const { rules } = useCoreRules();
  const [shown, setShown] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Once a company has the unit, it belongs to that company's partner: partner and IMEI stay.
  const company =
    device?.company_id != null
      ? companies.data?.find((c) => c.id === device.company_id)
      : undefined;
  const locked = !!company;
  // A device at a company always belongs to that company's partner (never another partner's).
  const partner = locked && company?.dealer_id ? company.dealer_id : partnerPick;
  // The checks below need these lists: no saving until they are loaded (else a quick Save would be
  // refused against an empty list).
  const ready = !!(
    models.data &&
    makers.data &&
    nodes.data &&
    dealers.data &&
    companies.data &&
    links.data &&
    subs.data &&
    rules
  );

  const modelOptions = (models.data ?? [])
    .filter(
      (m) =>
        String(m.manufacturer_id) === maker && (m.status !== 'Inactive' || String(m.id) === model),
    )
    .map((m) => ({ value: String(m.id), label: m.name }))
    .sort((a, b) => a.label.localeCompare(b.label));
  const productIds = new Set(
    (links.data ?? [])
      .filter((l) => String(l.device_model_id) === model)
      .map((l) => l.product_id ?? ''),
  );
  const productOptions = (nodes.data ?? [])
    .filter((n) => productIds.has(n.id) || n.id === product)
    .map((n) => ({ value: n.id, label: n.name ?? n.id }))
    .sort((a, b) => a.label.localeCompare(b.label));
  // Partners that may sell the product: Active / Trial assignments plus the products they include,
  // the same rule the Partner Portal uses (rules.dealerProducts). No product yet: any partner.
  const assigned = new Set(
    (dealers.data ?? [])
      .filter((x) => !product || !!rules?.dealerProducts(x.id)?.has(product))
      .map((x) => x.id),
  );
  // Only Active partners receive stock; the device's current partner stays listed.
  const isActivePartner = (id: string) =>
    (dealers.data?.find((x) => x.id === id)?.status ?? 'Active') === 'Active';
  const partnerOptions = (dealers.data ?? [])
    .filter(
      (x) =>
        (assigned.has(x.id) && isActivePartner(x.id)) ||
        x.id === partner ||
        x.id === device?.owner_dealer_id,
    )
    .map((x) => ({ value: x.id, label: x.name ?? x.id }));

  const problems: Record<string, string> = {};
  if (!maker) problems.maker = 'Choose the manufacturer.';
  if (!model) problems.model = 'Choose the device model.';
  const im = imei.trim();
  if (!im) problems.imei = 'Enter the IMEI number.';
  else if (!IMEI.test(im)) problems.imei = 'An IMEI has exactly 15 digits.';
  else {
    const taken = all.find((d) => d.imei === im && d.id !== device?.id);
    if (taken) problems.imei = `IMEI ${im} is already registered.`;
  }
  if (serial.trim().length > 60) problems.serial = 'At most 60 characters.';
  // Product is optional: a device can be registered before it is configured for a product.
  if (product && !productIds.has(product))
    problems.product = 'This model is not associated with the product in the Hardware Catalogue.';
  // No partner = unassigned EIT stock, unless a company already has the unit.
  if (!partner && locked) problems.partner = 'Choose the partner.';
  else if (partner && !assigned.has(partner) && partner !== device?.owner_dealer_id)
    problems.partner = 'This product is not actively assigned to the partner.';
  else if (partner && partner !== device?.owner_dealer_id && !isActivePartner(partner))
    problems.partner = 'This partner is not Active. Set it to Active before giving it stock.';
  const err = (k: string) => (shown ? problems[k] : undefined);

  const save = async () => {
    if (!ready) return;
    setShown(true);
    setError(null);
    if (Object.keys(problems).length) return;
    const m = models.data?.find((x) => String(x.id) === model);
    try {
      const id = device?.id ?? (await nextIds('device'))[0]!;
      const row: Partial<DeviceRow> = {
        id,
        imei: im,
        serial_no: serial.trim() || null,
        model_id: Number(model),
        model: m?.name ?? null,
        protocol: m?.protocol_code || device?.protocol || 'GENERIC',
        product_id: product || null,
        owner_dealer_id: partner || null,
        updated_at: new Date().toISOString(),
      };
      if (isNew)
        Object.assign(row, { public_id: crypto.randomUUID(), status: 'IN_STOCK', active: true });
      const name =
        `${makers.data?.find((x) => x.id === m?.manufacturer_id)?.name ?? ''} ${m?.name ?? ''}`.trim();
      const entries = isNew
        ? partner
          ? log(partner, [
              {
                action: 'Device registered',
                description: `${name} · IMEI ${im}`,
                ref_table: 'device',
                ref_id: String(id),
              },
            ])
          : []
        : partner !== (device.owner_dealer_id ?? '')
          ? [
              ...(partner
                ? log(partner, [
                    {
                      action: 'Device moved to partner',
                      description: `${name} · IMEI ${im}`,
                      ref_table: 'device',
                      ref_id: String(id),
                    },
                  ])
                : []),
              ...(device.owner_dealer_id
                ? log(device.owner_dealer_id, [
                    {
                      action: partner
                        ? 'Device moved to another partner'
                        : 'Device returned to EIT stock',
                      description: `${name} · IMEI ${im}`,
                      ref_table: 'device',
                      ref_id: String(id),
                    },
                  ])
                : []),
            ]
          : [];
      // Changes of IMEI, model or product are logged for the partner holding the device.
      const holder = partner || device?.owner_dealer_id;
      if (!isNew && holder) {
        const changed: string[] = [];
        if (device.imei !== im) changed.push(`IMEI ${device.imei ?? '—'} → ${im}`);
        if (device.model_id !== Number(model))
          changed.push(`model ${device.model ?? device.model_id ?? '—'} → ${m?.name ?? model}`);
        if ((device.product_id ?? '') !== product) {
          const pn = (id?: string | null) => nodes.data?.find((n) => n.id === id)?.name ?? id ?? '—';
          changed.push(`product ${pn(device.product_id)} → ${pn(product)}`);
        }
        if (changed.length)
          entries.push(
            ...log(holder, [
              {
                action: 'Device details changed',
                description: `${name} · ${changed.join(', ')}`,
                ref_table: 'device',
                ref_id: String(id),
              },
            ]),
          );
      }
      // One transaction: the device (new row, or only these fields) and its log rows.
      await batch.mutateAsync({
        upserts: [
          ...(isNew ? [{ table: 'device' as const, rows: [row] }] : []),
          ...(entries.length ? [{ table: 'partner_activity' as const, rows: entries }] : []),
        ],
        updates: isNew ? [] : [{ table: 'device', rows: [row] }],
      });
      toast({
        type: isNew ? 'add' : 'update',
        title: isNew ? 'Device registered' : 'Device saved',
        desc: `IMEI ${im}`,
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
      title={isNew ? 'Add Device' : `Edit Device · ${device.imei}`}
      maxWidth={620}
      footer={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button
            variant="primary"
            disabled={!ready || batch.isPending}
            onClick={() => void save()}
          >
            {!ready ? 'Loading…' : batch.isPending ? 'Saving…' : isNew ? 'Add Device' : 'Save'}
          </Button>
        </>
      }
    >
      <Stack dir="col" gap={14} align="stretch">
        <FieldGrid>
          <SelectField
            label="Manufacturer"
            required
            value={maker}
            placeholder="Choose…"
            options={(makers.data ?? []).map((x) => ({ value: String(x.id), label: x.name }))}
            error={err('maker')}
            onChange={(v) => {
              setMaker(v);
              setModel('');
              setProduct('');
              setError(null);
            }}
          />
          <SelectField
            label="Device Model"
            required
            value={model}
            placeholder={maker ? 'Choose…' : 'Choose the manufacturer first'}
            options={modelOptions}
            error={err('model')}
            onChange={(v) => {
              setModel(v);
              setProduct('');
              setError(null);
            }}
          />
          <TextField
            label="IMEI Number"
            required
            value={imei}
            placeholder="15 digits"
            readOnly={locked}
            hint={locked ? `With ${company?.name}: the IMEI can’t change.` : undefined}
            error={err('imei')}
            onChange={(v) => {
              setImei(v.replace(/\s/g, ''));
              setError(null);
            }}
          />
          <TextField
            label="Serial Number"
            value={serial}
            error={err('serial')}
            onChange={setSerial}
          />
          <SelectField
            label="Product"
            value={product}
            placeholder={
              model
                ? productOptions.length
                  ? 'Not set (configure later)'
                  : 'Not set (no product uses this model yet)'
                : 'Choose the model first'
            }
            options={productOptions}
            hint="Optional. Leave it empty for a newly bought device and set it later with Edit."
            error={err('product')}
            onChange={(v) => {
              setProduct(v);
              setError(null);
            }}
          />
          <SelectField
            label="Partner"
            required={locked}
            value={partner}
            placeholder={
              locked
                ? 'Choose…'
                : product && !partnerOptions.length
                  ? 'Unassigned (no partner has this product)'
                  : 'Unassigned (EIT stock)'
            }
            options={partnerOptions}
            readOnly={locked}
            hint={
              locked
                ? `With ${company?.name}: the partner can’t change.`
                : 'Leave Unassigned to keep it in EIT stock and allocate it later.'
            }
            error={err('partner')}
            onChange={(v) => {
              setPartner(v);
              setError(null);
            }}
          />
        </FieldGrid>
        {model && !productOptions.length && (
          <Note tone="amber">
            This model is not associated with any product yet. You can register the device now and
            set its product later, once the model is associated in the Hardware Catalogue.
          </Note>
        )}
        {isNew && (
          <p className="ui-muted ak-hint" style={{ margin: 0 }}>
            The device goes into the partner’s stock. The partner assigns it to one of its companies
            in the Partner Portal, and it is then installed on a vehicle.
          </p>
        )}
        {error && (
          <Note tone="red" role="alert">
            <b>Not saved.</b> {error}
          </Note>
        )}
      </Stack>
    </Modal>
  );
}
