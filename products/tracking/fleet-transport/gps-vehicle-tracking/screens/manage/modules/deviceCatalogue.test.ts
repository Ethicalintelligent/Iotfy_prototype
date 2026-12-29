import { describe, expect, it } from 'vitest';
import {
  FUEL_ANALOG,
  blankRow,
  buildHardware,
  changeRow,
  findModel,
  ioFromRows,
  ioHasFuelSensor,
  isFilled,
  offeredList,
  rowProblem,
  rowsFromIo,
  rowsFromStored,
  sensorsProblem,
  signalOf,
  withEngine,
  withPorts,
  type HardwareRows,
  type SensorRow,
} from './deviceCatalogue';

const base: HardwareRows = {
  models: [
    { id: '1', maker: 'Teltonika', model: 'FMC650', type: 'GPS tracker', status: 'Draft' },
    { id: '2', maker: 'Teltonika', model: 'FMC003', type: 'OBD tracker', status: 'Active' },
    { id: '3', maker: 'Jimi', model: 'JC400', type: 'Dashcam', status: 'Active' },
    { id: '4', maker: 'Teltonika', model: 'OLD1', type: 'GPS tracker', status: 'Inactive' },
    { id: '5', maker: 'Ruptela', model: 'Eco5', type: 'GPS tracker', status: 'Active' },
  ],
  interfaces: [
    { id: 'I01', name: 'DI' },
    { id: 'I05', name: 'RS485' },
    { id: 'I08', name: 'BLE' },
    { id: 'I07', name: 'CAN' },
  ],
  deviceInterfaces: [
    { device_model_id: 1, interface_id: 'I01', count: 2 },
    { device_model_id: 1, interface_id: 'I05', count: 1 },
    { device_model_id: 1, interface_id: 'I08', count: 4 },
    { device_model_id: 1, interface_id: 'I07', count: 1 },
  ],
  channels: [
    { id: 'C1', device_model_id: 1, interface_id: 'I01', channel_no: 1 },
    { id: 'C2', device_model_id: 1, interface_id: 'I01', channel_no: 2 },
    {
      id: 'C3',
      device_model_id: 1,
      interface_id: 'I05',
      channel_no: 1,
      settings: { max_devices: '2' },
    },
  ],
  compatibility: [
    { device_model_id: 1, sensor_model_id: 'S1', interface_id: 'I05' },
    { device_model_id: 1, sensor_model_id: 'S2', interface_id: 'I05' },
    { device_model_id: 1, sensor_model_id: 'S3', interface_id: 'I01' },
    { device_model_id: 1, sensor_model_id: 'S4', interface_id: 'I01', channel_id: 'C2' },
    { device_model_id: 1, sensor_model_id: 'S5', interface_id: 'I01' },
  ],
  sensorInterfaces: [
    { sensor_model_id: 'S1', interface_id: 'I05' },
    { sensor_model_id: 'S2', interface_id: 'I05' },
    { sensor_model_id: 'S3', interface_id: 'I01' },
    { sensor_model_id: 'S4', interface_id: 'I01' },
    { sensor_model_id: 'S5', interface_id: 'I01' },
  ],
  sensors: [
    {
      id: 'S1',
      maker: 'Italon',
      model: 'Italon Pro',
      category: 'Fuel Level Sensor',
      status: 'Active',
    },
    {
      id: 'S2',
      maker: 'Mechatronics',
      model: 'Eurosens',
      category: 'Fuel Level Sensor',
      status: 'Active',
    },
    { id: 'S3', maker: null, model: 'Ignition wire', category: 'Engine', status: 'Active' },
    { id: 'S4', maker: 'Generic', model: 'Door switch', category: 'Door Sensor', status: 'Active' },
    {
      id: 'S5',
      maker: 'Generic',
      model: 'Old switch',
      category: 'Door Sensor',
      status: 'Inactive',
    },
  ],
  specs: [{ device_model_id: 2, name: 'External sensors', value: 'Not needed' }],
  productDevices: [
    { product_id: 'N004', device_model_id: 1 },
    { product_id: 'N004', device_model_id: 2 },
    { product_id: 'N004', device_model_id: 4 },
    { product_id: 'N008', device_model_id: 3 },
  ],
  products: new Set(['N004']),
};
const hw = buildHardware(base);
const fmc = findModel(hw, 'Teltonika', 'FMC650')!;
const rs485 = fmc.ifaces.find((i) => i.kind === 'RS485')!;
const italon = (p: Partial<SensorRow> = {}): SensorRow => ({
  ...changeRow(rs485, changeRow(rs485, blankRow('RS485'), { category: 'Fuel Level Sensor' }), {
    make: 'Italon',
  }),
  ...p,
});
const set = (sensors: SensorRow[], model = 'FMC650', savedModel = '') => ({
  make: 'Teltonika',
  model,
  savedModel,
  sensors,
});

describe('devices by product', () => {
  it('offers only live models of the products the company has', () => {
    expect(offeredList(hw, false)).toEqual({ Teltonika: ['FMC003', 'FMC650'] });
    expect(offeredList(hw, true)).toEqual({});
    const more = buildHardware({ ...base, products: new Set(['N004', 'N008']) });
    expect(offeredList(more, true)).toEqual({ Jimi: ['JC400'] });
  });
  it('offers nothing without a product', () => {
    expect(offeredList(buildHardware({ ...base, products: new Set() }))).toEqual({});
  });
  it('reads ports, sensors per port and active sensors', () => {
    expect(fmc.ifaces.map((i) => [i.kind, i.ports, i.perPort, i.sensors.map((s) => s.id)])).toEqual(
      [
        ['Digital input', 2, 1, ['S3', 'S4']],
        ['Bluetooth', 1, 4, []],
        ['RS485', 1, 2, ['S1', 'S2']],
      ],
    );
  });
});

describe('choosing a sensor', () => {
  it('category → make → model; the only model is filled in', () => {
    const cat = changeRow(rs485, blankRow('RS485'), { category: 'Fuel Level Sensor' });
    expect([cat.make, cat.sensorId]).toEqual(['', '']);
    expect(italon()).toMatchObject({
      sensorId: 'S1',
      model: 'Italon Pro',
      signal: 'Fuel Level Sensor (LLS)',
    });
  });
  it('a changed category clears make and model', () => {
    expect(changeRow(rs485, italon(), { category: '' })).toMatchObject({
      make: '',
      sensorId: '',
      signal: '',
    });
  });
  it('every wired port has a row, a bus starts with one, Engine is preset', () => {
    const rows = withPorts(fmc, withEngine(fmc, []));
    expect(rows.map((r) => `${r.kind} ${r.port} ${r.signal}`)).toEqual([
      'Digital input 1 Engine',
      'Digital input 2 ',
      'RS485 1 ',
    ]);
  });
  it('a device without external sensors has no rows', () => {
    expect(withPorts(findModel(hw, 'Teltonika', 'FMC003'), [])).toEqual([]);
  });
});

describe('checks', () => {
  it('accepts compatible sensors up to the port limit', () => {
    const two = [italon(), italon()];
    expect(sensorsProblem(hw, set(two))).toBeNull();
    expect(rowProblem(fmc, [...two, italon()], two[0]!)?.full).toBe(true);
    expect(sensorsProblem(hw, set([...two, italon()]))).not.toBeNull();
  });
  it('refuses a sensor on a device or port that cannot take it', () => {
    expect(sensorsProblem(hw, set([italon()], 'FMC003'))).not.toBeNull();
    const door = {
      ...blankRow('Digital input', 1),
      category: 'Door Sensor',
      make: 'Generic',
      sensorId: 'S4',
      model: 'Door switch',
    };
    expect(rowProblem(fmc, [door], door)?.gone).toBe(true);
    expect(rowProblem(fmc, [], { ...door, port: 2 })).toBeNull();
  });
  it('needs make and model once a category is chosen, and Min below Max', () => {
    const cat = { ...blankRow('RS485'), category: 'Fuel Level Sensor' };
    expect(rowProblem(fmc, [cat], cat)?.soft).toBe(true);
    const r = italon({ min: '5', max: '5' });
    expect(rowProblem(fmc, [r], r)).not.toBeNull();
  });
  it('never blocks a saved sensor on its saved device', () => {
    const gone = buildHardware({ ...base, compatibility: [], products: new Set() });
    const saved = [italon({ saved: true })];
    expect(sensorsProblem(gone, set(saved, 'FMC650', 'Teltonika|FMC650'))).toBeNull();
    expect(sensorsProblem(gone, set(saved, 'FMC003', 'Teltonika|FMC650'))).not.toBeNull();
    expect(sensorsProblem(gone, set([italon()], 'FMC650', 'Teltonika|FMC650'))).not.toBeNull();
  });
});

describe('saved form', () => {
  it('writes one row per sensor and reads the same back', () => {
    const rows = [
      ...withEngine(fmc, []),
      blankRow('Digital input', 2),
      italon({ min: '', max: '' }),
      italon(),
    ];
    const { io, map } = ioFromRows('7', rows);
    expect(io.map((r) => [r.id, r.port_no, r.signal])).toEqual([
      ['7-Digitalinput-1', 1, 'Engine'],
      ['7-RS485-1', 1, 'Fuel Level Sensor (LLS)'],
      ['7-RS485-1-2', 1, 'Fuel Level Sensor (LLS)'],
    ]);
    const back = rowsFromIo(io as never, map);
    expect(ioFromRows('7', back)).toEqual({ io, map });
    expect(back.every((r) => r.saved)).toBe(true);
    expect(ioHasFuelSensor(io as never)).toBe(true);
  });
  it('keeps inputs saved before the catalogue exactly as they are', () => {
    const old = [
      {
        id: '7-Analog-1',
        kind: 'Analog',
        port_no: 1,
        signal: 'V',
        analog_type: FUEL_ANALOG,
        min_value: 0,
        max_value: 5,
      },
      {
        id: '7-1Wire-3',
        kind: '1-Wire',
        port_no: 3,
        signal: 'Temperature Sensor',
        min_value: -20,
        max_value: 40,
      },
    ];
    const rows = rowsFromIo(old, undefined);
    expect(sensorsProblem(hw, set(rows, 'FMC003', ''))).toBeNull();
    const { io, map } = ioFromRows('7', rows);
    expect(map).toEqual({});
    for (const o of old) expect(io.find((r) => r.id === o.id)).toMatchObject(o);
  });
  it('reads the lists older trailers were saved with', () => {
    const rows = rowsFromStored({
      digitalInputs: [{ sensor: 'Engine', reverse: true }, { sensor: '' }],
      rs485: ['Fuel Level Sensor (LLS)'],
    });
    expect(rows.map((r) => [r.kind, r.port, r.signal, r.reverse])).toEqual([
      ['Digital input', 1, 'Engine', true],
      ['RS485', 1, 'Fuel Level Sensor (LLS)', false],
    ]);
    expect(rowsFromStored({ sensors: [italon()] }).filter(isFilled)).toHaveLength(1);
  });
});

describe('input names the other screens know', () => {
  it.each([
    ['Digital input', 'Vehicle signal', 'Ignition / ACC wire', 'Engine'],
    ['Digital input', 'Vehicle signal', 'AC ON/OFF status signal', 'A/C'],
    ['Digital input', 'Safety', 'Seat-belt buckle switch', 'Seatbelt'],
    ['Digital input', 'Safety', 'Panic / SOS button', 'Panic Button'],
    ['Digital output', 'Relay / Immobilizer', '12 V relay', 'Immobilizer / Engine Cut-off'],
    ['Analog', 'Fuel', 'Analog sender', FUEL_ANALOG],
    ['Bluetooth', 'Temperature Sensor', 'BLE tag', 'Temperature / Humidity'],
    ['1-Wire', 'Temperature Sensor', 'Probe', 'Temperature Sensor'],
    ['1-Wire', 'Driver Identification', 'iButton reader', 'iButton (Driver ID)'],
    ['RS232', 'Driver Identification', 'RFID reader', 'RFID Reader (serial)'],
    ['Digital input', 'Vibration / Shock Sensor', 'X', 'Vibration / Shock Sensor'],
  ] as const)('%s · %s · %s → %s', (kind, category, model, signal) => {
    expect(signalOf(kind, category, model)).toBe(signal);
  });
});

describe('interface chosen by the customer', () => {
  const add = (known: string[]): HardwareRows => ({
    ...base,
    sensors: [
      ...base.sensors,
      { id: 'N1', maker: 'Italon', model: 'New', category: 'Fuel Level Sensor', status: 'Active' },
    ],
    // The interface on the compatibility row decides nothing.
    compatibility: [
      ...base.compatibility,
      { device_model_id: 1, sensor_model_id: 'N1', interface_id: 'I01' },
    ],
    sensorInterfaces: [
      ...base.sensorInterfaces,
      ...known.map((interface_id) => ({ sensor_model_id: 'N1', interface_id })),
    ],
  });
  const kinds = (r: HardwareRows) =>
    findModel(buildHardware(r), 'Teltonika', 'FMC650')!
      .ifaces.filter((i) => i.sensors.some((x) => x.id === 'N1'))
      .map((i) => i.kind);
  it('offers a sensor without known interfaces on every interface of the device', () => {
    expect(kinds(add([]))).toEqual(['Digital input', 'Bluetooth', 'RS485']);
  });
  it('offers a sensor with known interfaces on those only', () => {
    expect(kinds(add(['I05']))).toEqual(['RS485']);
  });
  it('lists a sensor once per interface when older data links it several times', () => {
    const r = add(['I05']);
    r.compatibility.push({ device_model_id: 1, sensor_model_id: 'N1', interface_id: 'I05' });
    const i = findModel(buildHardware(r), 'Teltonika', 'FMC650')!.ifaces.find(
      (x) => x.kind === 'RS485',
    )!;
    expect(i.sensors.filter((x) => x.id === 'N1')).toHaveLength(1);
  });
});
