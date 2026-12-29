// Interfaces & I/O of one device model. Interfaces come from the central Interfaces master; a
// model supports only those switched on here (core.device_interfaces). Each supported interface has
// channels (core.device_channels): DI 1, DI 2… for wired ports, one radio channel for wireless.
// A channel shows only the fields that apply to its interface, and its allowed functions are
// chosen from the Data Points master (core.device_channel_functions). device_interfaces.count is kept
// equal to the channel count (wired) or the radio's max connections (wireless), as before.
import { useState } from 'react';
import {
  Button,
  Chip,
  EmptyState,
  IconButton,
  Modal,
  MultiSelectField,
  Note,
  SelectField,
  Switch,
  Table,
  TextField,
  useToast,
} from '@iotify/ui';
import { useSaveBatch, type Batch, type DeviceChannelsRow, type InterfacesRow } from '@iotify/data';
import { nextId } from '@iotify/app-kit';
import { ifaceKind, type Hardware, type IfaceKind } from './data';
import { NoSensorsSwitch, VehiclesUsing } from './vehicleUse';

type Settings = Record<string, string | number | null | undefined>;
interface Draft {
  ch: DeviceChannelsRow;
  settings: Settings;
  functions: string[];
}

const KIND_LABEL: Record<IfaceKind, string> = {
  digital: 'Digital I/O',
  analog: 'Analog I/O',
  bus: 'Wired bus / serial',
  wireless: 'Wireless',
};
/** Extra settings per interface (stored in device_channels.settings). */
const SETTINGS: Record<string, [string, string, string?][]> = {
  RS232: [
    ['baud_rate', 'Baud rate', 'e.g. 9600'],
    ['data_bits', 'Data bits', 'e.g. 8'],
    ['parity', 'Parity', 'None / Even / Odd'],
    ['stop_bits', 'Stop bits', 'e.g. 1'],
  ],
  RS485: [
    ['baud_rate', 'Baud rate', 'e.g. 9600'],
    ['data_bits', 'Data bits', 'e.g. 8'],
    ['parity', 'Parity', 'None / Even / Odd'],
    ['stop_bits', 'Stop bits', 'e.g. 1'],
    ['max_devices', 'Max devices on the bus'],
  ],
  CAN: [
    ['bitrate', 'Bitrate', 'e.g. 250 kbit/s'],
    ['can_standard', 'Standard', 'e.g. J1939, FMS'],
  ],
  '1-WIRE': [['max_devices', 'Max connected devices']],
  BLE: [
    ['version', 'Bluetooth version', 'e.g. 5.0'],
    ['max_connections', 'Max connections'],
  ],
  LORAWAN: [
    ['version', 'LoRaWAN class / version', 'e.g. Class A 1.0.3'],
    ['max_connections', 'Max connections'],
  ],
};
/** Buses that take several sensors on one port, and the limit the vehicle form uses until one is set. */
const SHARED_PORT = ['RS485', '1-WIRE'];
const DEFAULT_PER_PORT = 4;
const settingsFor = (i: InterfacesRow | undefined) => SETTINGS[(i?.name ?? '').toUpperCase()] ?? [];

export function ModelInterfaces({ hw, id }: { hw: Hardware; id: string }) {
  const batch = useSaveBatch();
  const toast = useToast();
  const c = hw.config(id);
  const [selected, setSelected] = useState<string>(c.supported[0]?.interface_id ?? '');
  const [draft, setDraft] = useState<Draft | null>(null);
  const [turningOff, setTurningOff] = useState<InterfacesRow | null>(null);
  const [error, setError] = useState<string | null>(null);
  /** The channel-count box while it is being typed in (null = shows the current count). */
  const [countText, setCountText] = useState<string | null>(null);
  const [perPortText, setPerPortText] = useState<string | null>(null);

  const iface = hw.interfaces.find((i) => i.id === selected);
  const kind = ifaceKind(iface);
  const supportRow = (ifaceId: string) => c.supported.find((s) => s.interface_id === ifaceId);
  const channelsOf = (ifaceId: string) => c.channels.filter((ch) => ch.interface_id === ifaceId);
  const fnNames = (chId: string) => c.fnOf(chId).map((f) => hw.dpName(f.data_point_id));

  const run = (b: Batch, title: string, done?: () => void) =>
    batch.mutate(b, {
      onError: (e) => {
        setError(e.message);
        toast({ type: 'error', title: 'Not saved', desc: e.message });
      },
      onSuccess: () => {
        setError(null);
        toast({ type: 'update', title });
        done?.();
      },
    });
  /** device_interfaces.count after a change: wired = channels, wireless = max connections. */
  const countUpdate = (ifaceId: string, count: number): Batch['updates'] => {
    const s = supportRow(ifaceId);
    return s ? [{ table: 'device_interfaces', rows: [{ id: s.id, count }] }] : [];
  };
  /** Sensors per port set for a bus (kept the same on all its ports), or undefined. */
  const perPortOf = (i: InterfacesRow | undefined) =>
    i && SHARED_PORT.includes((i.name ?? '').toUpperCase())
      ? Number((channelsOf(i.id)[0]?.settings as Settings | null)?.max_devices) || undefined
      : undefined;
  const setPerPort = (i: InterfacesRow, n: number) => {
    if (!Number.isInteger(n) || n < 1 || n > 64)
      return setError('Sensors per port: enter a whole number from 1 to 64.');
    run(
      {
        updates: [
          {
            table: 'device_channels',
            rows: channelsOf(i.id).map((ch) => ({
              id: ch.id,
              settings: { ...((ch.settings ?? {}) as Settings), max_devices: n },
            })),
          },
        ],
      },
      `${i.name}: ${n} ${n === 1 ? 'sensor' : 'sensors'} per port`,
    );
  };
  const channelRow = (i: InterfacesRow, n: number): Partial<DeviceChannelsRow> => ({
    id: `CH${id}-${i.id}-${n}`,
    device_model_id: Number(id),
    interface_id: i.id,
    channel_no: n,
    label: ifaceKind(i) === 'wireless' ? (i.name ?? '') : `${i.name} ${n}`,
    direction: i.direction ?? null,
    settings:
      ifaceKind(i) === 'wireless'
        ? { max_connections: 1 }
        : perPortOf(i)
          ? { max_devices: perPortOf(i) }
          : {},
  });

  const turnOn = (i: InterfacesRow) =>
    run(
      {
        upserts: [
          {
            table: 'device_interfaces',
            rows: [
              {
                id: nextId('DI', hw.devIfaces),
                device_model_id: Number(id),
                interface_id: i.id,
                count: 1,
              },
            ],
          },
          { table: 'device_channels', rows: [channelRow(i, 1)] },
        ],
      },
      `${i.name} supported`,
      () => setSelected(i.id),
    );
  /** Compatible sensors that connect to this device through this interface only. */
  const onlyThrough = (i: InterfacesRow) =>
    c.compatSensors.filter(
      (x) =>
        hw.sensorFits(x.sensor_model_id, i.id) &&
        !c.supported.some(
          (s) => s.interface_id !== i.id && hw.sensorFits(x.sensor_model_id, s.interface_id),
        ),
    ).length;
  const turnOff = (i: InterfacesRow) => {
    const s = supportRow(i.id);
    const chs = channelsOf(i.id);
    run(
      {
        deletes: [
          ...(chs.length
            ? [{ table: 'device_channels' as const, keys: chs.map((x) => ({ id: x.id })) }]
            : []),
          ...(s ? [{ table: 'device_interfaces' as const, keys: [{ id: s.id }] }] : []),
        ],
      },
      `${i.name} not supported`,
      () => setTurningOff(null),
    );
  };
  const addChannel = (i: InterfacesRow) => {
    const chs = channelsOf(i.id);
    const n = Math.max(0, ...chs.map((x) => x.channel_no)) + 1;
    run(
      {
        upserts: [{ table: 'device_channels', rows: [channelRow(i, n)] }],
        updates: countUpdate(i.id, chs.length + 1),
      },
      `${i.name} ${n} added`,
    );
  };
  /** Sets the number of channels / ports: adds the missing ones, removes the highest-numbered. */
  const setCount = (i: InterfacesRow, n: number) => {
    const chs = channelsOf(i.id).sort((a, b) => a.channel_no - b.channel_no);
    if (!Number.isInteger(n) || n < 1) return setError('Enter a whole number of 1 or more.');
    if (n > 64) return setError('At most 64 channels.');
    if (n === chs.length) return;
    const top = Math.max(0, ...chs.map((x) => x.channel_no));
    const add = Array.from({ length: Math.max(0, n - chs.length) }, (_, k) =>
      channelRow(i, top + k + 1),
    );
    const drop = n < chs.length ? chs.slice(n) : [];
    run(
      {
        upserts: add.length ? [{ table: 'device_channels', rows: add }] : [],
        deletes: drop.length
          ? [{ table: 'device_channels', keys: drop.map((x) => ({ id: x.id })) }]
          : [],
        updates: countUpdate(i.id, n),
      },
      `${i.name}: ${n} ${n === 1 ? 'channel' : 'channels'}`,
    );
  };
  const removeChannel = (ch: DeviceChannelsRow) => {
    const left = channelsOf(ch.interface_id).length - 1;
    run(
      {
        deletes: [{ table: 'device_channels', keys: [{ id: ch.id }] }],
        updates: countUpdate(ch.interface_id, left),
      },
      `${ch.label ?? 'Channel'} removed`,
    );
  };
  const saveDraft = () => {
    if (!draft || !iface) return;
    const { ch, settings, functions } = draft;
    if (ch.min_value != null && ch.max_value != null && Number(ch.max_value) < Number(ch.min_value))
      return setError('Maximum must not be below minimum.');
    const before = c.fnOf(ch.id);
    const added = functions.filter((f) => !before.some((b) => b.data_point_id === f));
    const removed = before.filter((b) => !functions.includes(b.data_point_id));
    const maxConn = Number(settings.max_connections);
    run(
      {
        updates: [
          {
            table: 'device_channels',
            rows: [
              {
                id: ch.id,
                label: ch.label || null,
                direction: ch.direction || null,
                signal_type: ch.signal_type || null,
                electrical_range: ch.electrical_range || null,
                min_value: ch.min_value ?? null,
                max_value: ch.max_value ?? null,
                unit: ch.unit || null,
                protocol: ch.protocol || null,
                settings,
              },
            ],
          },
          ...(kind === 'wireless' && maxConn > 0
            ? (countUpdate(ch.interface_id, maxConn) ?? [])
            : []),
        ],
        upserts: added.length
          ? [
              {
                table: 'device_channel_functions',
                rows: added.map((dp) => ({
                  id: `${ch.id}-${dp}`,
                  channel_id: ch.id,
                  data_point_id: dp,
                })),
              },
            ]
          : [],
        deletes: removed.length
          ? [{ table: 'device_channel_functions', keys: removed.map((r) => ({ id: r.id })) }]
          : [],
      },
      `${ch.label ?? 'Channel'} saved`,
      () => setDraft(null),
    );
  };

  /** Data points a channel may offer: In for inputs, Out for outputs, any for buses and radios. */
  const fnOptions = (ch: DeviceChannelsRow) =>
    hw.dataPoints
      .filter((dp) => {
        const dir = ch.direction ?? iface?.direction;
        return (
          kind === 'bus' ||
          kind === 'wireless' ||
          dir === 'Both' ||
          !dp.direction ||
          dp.direction === dir
        );
      })
      .map((dp) => ({ value: dp.id, label: `${dp.name}${dp.unit ? ` (${dp.unit})` : ''}` }));
  const settingsText = (ch: DeviceChannelsRow) => {
    const s = (ch.settings ?? {}) as Settings;
    return settingsFor(iface)
      .filter(([k]) => s[k] != null && s[k] !== '')
      .map(([k, l]) => `${l}: ${s[k]}`)
      .join(' · ');
  };

  const chs = selected ? channelsOf(selected) : [];
  const fnCell = (ch: DeviceChannelsRow) => {
    const n = fnNames(ch.id);
    return n.length ? (
      <span className="ak-nodehead__chips">
        {n.map((x) => (
          <Chip key={x}>{x}</Chip>
        ))}
      </span>
    ) : (
      <Chip tone="amber">None set</Chip>
    );
  };
  const editBtn = (ch: DeviceChannelsRow) => (
    <span className="ak-actions">
      <IconButton
        icon="edit"
        label={`Edit ${ch.label}`}
        onClick={() => {
          setError(null);
          setDraft({
            ch: { ...ch },
            settings: { ...((ch.settings ?? {}) as Settings) },
            functions: c.fnOf(ch.id).map((f) => f.data_point_id),
          });
        }}
      />
      {kind !== 'wireless' && chs.length > 1 && (
        <IconButton icon="trash" label={`Remove ${ch.label}`} onClick={() => removeChannel(ch)} />
      )}
    </span>
  );
  const columns =
    kind === 'digital'
      ? [
          { header: 'Channel', width: 110, cell: (ch: DeviceChannelsRow) => <b>{ch.label}</b> },
          { header: 'Signal type', cell: (ch: DeviceChannelsRow) => ch.signal_type ?? '—' },
          { header: 'Electrical', cell: (ch: DeviceChannelsRow) => ch.electrical_range ?? '—' },
          { header: 'Allowed functions', cell: fnCell },
          { header: '', align: 'right' as const, width: 90, cell: editBtn },
        ]
      : kind === 'analog'
        ? [
            { header: 'Channel', width: 110, cell: (ch: DeviceChannelsRow) => <b>{ch.label}</b> },
            { header: 'Signal', cell: (ch: DeviceChannelsRow) => ch.signal_type ?? '—' },
            {
              header: 'Range',
              cell: (ch: DeviceChannelsRow) =>
                ch.min_value != null || ch.max_value != null
                  ? `${ch.min_value ?? '…'} – ${ch.max_value ?? '…'} ${ch.unit ?? ''}`
                  : '—',
            },
            { header: 'Electrical', cell: (ch: DeviceChannelsRow) => ch.electrical_range ?? '—' },
            { header: 'Measurement types', cell: fnCell },
            { header: '', align: 'right' as const, width: 90, cell: editBtn },
          ]
        : [
            {
              header: kind === 'wireless' ? 'Radio' : 'Port',
              width: 110,
              cell: (ch: DeviceChannelsRow) => <b>{ch.label}</b>,
            },
            { header: 'Protocol', cell: (ch: DeviceChannelsRow) => ch.protocol ?? '—' },
            { header: 'Parameters', cell: (ch: DeviceChannelsRow) => settingsText(ch) || '—' },
            { header: kind === 'wireless' ? 'Data types' : 'Supported inputs', cell: fnCell },
            { header: '', align: 'right' as const, width: 90, cell: editBtn },
          ];

  const dk = draft ? kind : null;
  const setCh = (patch: Partial<DeviceChannelsRow>) =>
    draft && setDraft({ ...draft, ch: { ...draft.ch, ...patch } });
  const shared = !!iface && SHARED_PORT.includes((iface.name ?? '').toUpperCase());
  const perPort = perPortOf(iface) ?? DEFAULT_PER_PORT;
  return (
    <>
      <NoSensorsSwitch hw={hw} id={id} />
      <div className="ak-ifaces">
        <div className="ak-ifaces__list" role="list" aria-label="Interfaces">
          {hw.interfaces.map((i) => {
            const on = !!supportRow(i.id);
            return (
              <div
                key={i.id}
                role="listitem"
                className={`ak-ifaces__item ${selected === i.id ? 'is-on' : ''}`}
              >
                <button
                  type="button"
                  className="ak-ifaces__name"
                  disabled={!on}
                  onClick={() => {
                    setSelected(i.id);
                    setCountText(null);
                    setPerPortText(null);
                  }}
                >
                  <b>{i.name}</b>
                  <span className="ui-muted ak-hint">
                    {on
                      ? ifaceKind(i) === 'wireless'
                        ? `${supportRow(i.id)?.count ?? 1} connections`
                        : `${channelsOf(i.id).length} ${channelsOf(i.id).length === 1 ? 'channel' : 'channels'}`
                      : 'Not supported'}
                  </span>
                </button>
                <Switch
                  label={`${i.name} supported`}
                  checked={on}
                  disabled={batch.isPending}
                  onChange={(v) => (v ? turnOn(i) : setTurningOff(i))}
                />
              </div>
            );
          })}
        </div>
        <div className="ak-ifaces__panel">
          {iface && supportRow(iface.id) ? (
            <>
              <div className="ak-sechead-row">
                <h3 className="ak-sechead ak-sechead--icon">
                  {iface.name} <span className="ui-muted ak-hint">{KIND_LABEL[kind]}</span>
                </h3>
                {kind !== 'wireless' && (
                  <span className="ak-toolrow">
                    <TextField
                      label={kind === 'bus' ? 'Number of ports' : 'Number of channels'}
                      type="number"
                      value={countText ?? chs.length}
                      onChange={(x) => setCountText(x)}
                    />
                    <Button
                      size="sm"
                      disabled={
                        countText == null || Number(countText) === chs.length || batch.isPending
                      }
                      onClick={() => {
                        setCount(iface, Number(countText));
                        setCountText(null);
                      }}
                    >
                      Apply
                    </Button>
                    <Button size="sm" icon="plus" onClick={() => addChannel(iface)}>
                      Add {kind === 'bus' ? 'port' : 'channel'}
                    </Button>
                  </span>
                )}
              </div>
              {shared && (
                <span className="ak-toolrow">
                  <TextField
                    label="Sensors per port"
                    type="number"
                    hint="How many sensors a customer can add on one port."
                    value={perPortText ?? perPort}
                    onChange={(x) => setPerPortText(x)}
                  />
                  <Button
                    size="sm"
                    disabled={
                      perPortText == null || Number(perPortText) === perPort || batch.isPending
                    }
                    onClick={() => {
                      setPerPort(iface, Number(perPortText));
                      setPerPortText(null);
                    }}
                  >
                    Apply
                  </Button>
                </span>
              )}
              <Table<DeviceChannelsRow>
                bare
                label={`${iface.name} channels`}
                rows={chs}
                columns={columns}
              />
              {error && !draft && (
                <Note tone="red" role="alert">
                  <b>Not saved.</b> {error}
                </Note>
              )}
            </>
          ) : (
            <EmptyState title="Choose a supported interface">
              Switch an interface on to configure its channels.
            </EmptyState>
          )}
        </div>

        <Modal
          open={!!draft}
          onClose={() => setDraft(null)}
          title={`Edit ${draft?.ch.label ?? 'channel'}`}
          maxWidth={560}
          footer={
            <>
              <Button onClick={() => setDraft(null)}>Cancel</Button>
              <Button variant="primary" disabled={batch.isPending} onClick={saveDraft}>
                Save
              </Button>
            </>
          }
        >
          {draft && (
            <div className="ak-section">
              <div className="ak-grid3">
                <TextField
                  label="Label"
                  value={draft.ch.label ?? ''}
                  onChange={(x) => setCh({ label: x })}
                />
                <SelectField
                  label="Direction"
                  value={draft.ch.direction ?? ''}
                  placeholder="—"
                  options={['In', 'Out', 'Both'].map((x) => ({ value: x, label: x }))}
                  onChange={(x) =>
                    setCh({ direction: (x || null) as DeviceChannelsRow['direction'] })
                  }
                />
                {(dk === 'digital' || dk === 'analog') && (
                  <>
                    <TextField
                      label={dk === 'digital' ? 'Input / output type' : 'Signal type'}
                      placeholder={
                        dk === 'digital' ? 'e.g. Dry contact, 12–24 V wet' : 'e.g. Voltage, 4–20 mA'
                      }
                      value={draft.ch.signal_type ?? ''}
                      onChange={(x) => setCh({ signal_type: x })}
                    />
                    <TextField
                      label="Electrical specification"
                      placeholder="e.g. 0–30 V"
                      value={draft.ch.electrical_range ?? ''}
                      onChange={(x) => setCh({ electrical_range: x })}
                    />
                  </>
                )}
                {dk === 'analog' && (
                  <>
                    <TextField
                      label="Minimum value"
                      type="number"
                      value={draft.ch.min_value ?? null}
                      onChange={(x) => setCh({ min_value: x === '' ? null : Number(x) })}
                    />
                    <TextField
                      label="Maximum value"
                      type="number"
                      value={draft.ch.max_value ?? null}
                      onChange={(x) => setCh({ max_value: x === '' ? null : Number(x) })}
                    />
                    <TextField
                      label="Measurement unit"
                      placeholder="e.g. V, °C, L"
                      value={draft.ch.unit ?? ''}
                      onChange={(x) => setCh({ unit: x })}
                    />
                  </>
                )}
                {(dk === 'bus' || dk === 'wireless') && (
                  <TextField
                    label="Communication protocol"
                    placeholder="e.g. Modbus RTU, LLS, J1939"
                    value={draft.ch.protocol ?? ''}
                    onChange={(x) => setCh({ protocol: x })}
                  />
                )}
                {settingsFor(iface).map(([k, label, ph]) => (
                  <TextField
                    key={k}
                    label={label}
                    placeholder={ph}
                    value={String(draft.settings[k] ?? '')}
                    onChange={(x) =>
                      setDraft({ ...draft, settings: { ...draft.settings, [k]: x } })
                    }
                  />
                ))}
              </div>
              <MultiSelectField
                label={
                  dk === 'analog'
                    ? 'Supported measurement types'
                    : dk === 'digital'
                      ? 'Supported functions'
                      : 'Supported inputs / data types'
                }
                value={draft.functions}
                placeholder="Choose from Data Points"
                options={fnOptions(draft.ch)}
                onChange={(x) => setDraft({ ...draft, functions: x })}
              />
              <TextField
                label="Configuration details"
                value={String(draft.settings.notes ?? '')}
                onChange={(x) => setDraft({ ...draft, settings: { ...draft.settings, notes: x } })}
              />
              {error && (
                <Note tone="red" role="alert">
                  <b>Not saved.</b> {error}
                </Note>
              )}
            </div>
          )}
        </Modal>

        <Modal
          open={!!turningOff}
          onClose={() => setTurningOff(null)}
          title={`Stop supporting ${turningOff?.name}?`}
          maxWidth={460}
          footer={
            <>
              <Button onClick={() => setTurningOff(null)}>Cancel</Button>
              <Button
                variant="danger"
                disabled={batch.isPending}
                onClick={() => turningOff && turnOff(turningOff)}
              >
                Not supported
              </Button>
            </>
          }
        >
          <p style={{ margin: 0 }}>
            Removes its {turningOff ? channelsOf(turningOff.id).length : 0} channel(s) and their
            allowed functions from this device model. Its compatible sensors stay in the list. The
            Interfaces master is not changed.
          </p>
          {turningOff && onlyThrough(turningOff) > 0 && (
            <Note tone="amber">
              {onlyThrough(turningOff)}{' '}
              {onlyThrough(turningOff) === 1
                ? 'compatible sensor connects'
                : 'compatible sensors connect'}{' '}
              only through {turningOff.name}: customers can no longer choose{' '}
              {onlyThrough(turningOff) === 1 ? 'it' : 'them'} on this device.
            </Note>
          )}
          {turningOff && <VehiclesUsing hw={hw} modelId={id} interfaceId={turningOff.id} />}
        </Modal>
      </div>
    </>
  );
}
