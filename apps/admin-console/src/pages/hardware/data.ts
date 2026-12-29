// Hardware Catalogue data: every master and configuration table, read once, with helpers.
// Masters: device_model (+ device_model_details), sensor_models, interfaces, networks, data_points,
// asset_types. Configuration (migration 015): device_model_asset_types, device_model_networks,
// device_channels, device_channel_functions, device_sensor_compatibility, device_model_specs,
// data_point_mappings (model_kind 'Device', model_id = the model's id as text).
// Product links: product_devices (priority 1 = default) and product_sensors, shared with the
// Product Tree Hardware tab.
import {
  useAssetTypes,
  useDataPointMappings,
  useDataPoints,
  useDeviceChannelFunctions,
  useDeviceChannels,
  useDeviceDataPoints,
  useDeviceInterfaces,
  useDeviceManufacturer,
  useDeviceModel,
  useDeviceModelAssetTypes,
  useDeviceModelDetails,
  useDeviceModelNetworks,
  useDeviceModelSpecs,
  useDeviceSensorCompatibility,
  useInterfaces,
  useNetworks,
  useProductDevices,
  useProductSensors,
  useSensorDataPoints,
  useSensorInterfaces,
  useSensorModels,
  type DeviceModelRow,
  type InterfacesRow,
} from '@iotify/data';

/** How an interface is configured (only these fields are shown for it). */
export type IfaceKind = 'digital' | 'analog' | 'bus' | 'wireless';
export function ifaceKind(i: Pick<InterfacesRow, 'name' | 'medium'> | undefined): IfaceKind {
  const n = (i?.name ?? '').toUpperCase();
  if (n === 'DI' || n === 'DO') return 'digital';
  if (n === 'AI' || n === 'AO') return 'analog';
  if (i?.medium === 'Wireless') return 'wireless';
  return 'bus';
}

export const STATUSES = ['Draft', 'Active', 'Deferred', 'Inactive'];

export function useHardware() {
  const q = {
    models: useDeviceModel(),
    makers: useDeviceManufacturer(),
    details: useDeviceModelDetails(),
    sensors: useSensorModels(),
    interfaces: useInterfaces(),
    networks: useNetworks(),
    dataPoints: useDataPoints(),
    assetTypes: useAssetTypes(),
    modelAssetTypes: useDeviceModelAssetTypes(),
    modelNetworks: useDeviceModelNetworks(),
    devIfaces: useDeviceInterfaces(),
    channels: useDeviceChannels(),
    functions: useDeviceChannelFunctions(),
    compat: useDeviceSensorCompatibility(),
    specs: useDeviceModelSpecs(),
    mappings: useDataPointMappings({ model_kind: 'Device' }),
    builtIn: useDeviceDataPoints(),
    sensorIfaces: useSensorInterfaces(),
    sensorDps: useSensorDataPoints(),
    productDevices: useProductDevices(),
    productSensors: useProductSensors(),
  };
  const loading = Object.values(q).some((x) => x.isLoading);
  const d = Object.fromEntries(Object.entries(q).map(([k, v]) => [k, v.data ?? []])) as {
    [K in keyof typeof q]: NonNullable<(typeof q)[K]['data']>;
  };
  const sid = (v: unknown) => String(v ?? '');

  const maker = (m: DeviceModelRow | undefined) =>
    d.makers.find((x) => x.id === m?.manufacturer_id)?.name ?? '';
  const modelName = (id: unknown) => {
    const m = d.models.find((x) => sid(x.id) === sid(id));
    return m ? `${maker(m)} ${m.name}`.trim() : sid(id);
  };
  const sensorName = (id: unknown) => {
    const s = d.sensors.find((x) => x.id === id);
    return s ? `${s.maker ?? ''} ${s.model ?? ''}`.trim() : sid(id);
  };
  const ifaceName = (id: unknown) => d.interfaces.find((x) => x.id === id)?.name ?? sid(id);
  const dpName = (id: unknown) => d.dataPoints.find((x) => x.id === id)?.name ?? sid(id);
  const netName = (id: unknown) => d.networks.find((x) => x.id === id)?.name ?? sid(id);
  /** Data points a sensor gives (sensor_data_points points to the sensor's number sensor_type_id). */
  const sensorPoints = (sensorId: unknown) => {
    const s = d.sensors.find((x) => x.id === sensorId);
    return s ? d.sensorDps.filter((x) => x.sensor_model_id === s.sensor_type_id) : [];
  };
  const sensorIfacesOf = (sensorId: unknown) =>
    d.sensorIfaces.filter((x) => x.sensor_model_id === sensorId);
  /**
   * How a sensor can connect to a device (29 Dec 2026, prompt P-0139): the platform does not ask for the
   * interface, the customer chooses it. A sensor model with interfaces in the master fits those only; one
   * without any fits every interface. The interface kept on device_sensor_compatibility decides nothing.
   */
  const sensorFits = (sensorId: unknown, interfaceId: unknown) => {
    const known = sensorIfacesOf(sensorId);
    return !known.length || known.some((x) => x.interface_id === interfaceId);
  };

  /** Everything configured for one device model. */
  function config(modelId: unknown) {
    const id = sid(modelId);
    const model = d.models.find((x) => sid(x.id) === id);
    const channels = d.channels
      .filter((c) => sid(c.device_model_id) === id)
      .sort(
        (a, b) =>
          ifaceName(a.interface_id).localeCompare(ifaceName(b.interface_id)) ||
          a.channel_no - b.channel_no,
      );
    const fnOf = (channelId: string) => d.functions.filter((f) => f.channel_id === channelId);
    const supported = d.devIfaces.filter((x) => sid(x.device_model_id) === id);
    const ioCount = (name: string) =>
      channels.filter((c) => ifaceName(c.interface_id).toUpperCase() === name).length;
    const io = channels.filter((c) =>
      ['digital', 'analog'].includes(ifaceKind(d.interfaces.find((i) => i.id === c.interface_id))),
    );
    const compatRows = d.compat.filter((x) => sid(x.device_model_id) === id);
    const c = {
      model,
      details: d.details.find((x) => sid(x.device_model_id) === id),
      assetTypes: d.modelAssetTypes.filter((x) => sid(x.device_model_id) === id),
      networks: d.modelNetworks.filter((x) => sid(x.device_model_id) === id),
      supported,
      channels,
      fnOf,
      compat: compatRows,
      /** Its compatible sensors, one row each (older data has one row per interface). */
      compatSensors: compatRows.filter(
        (x, n) => compatRows.findIndex((y) => y.sensor_model_id === x.sensor_model_id) === n,
      ),
      specs: d.specs.filter((x) => sid(x.device_model_id) === id),
      mappings: d.mappings.filter((x) => x.model_id === id),
      builtIn: d.builtIn.filter((x) => sid(x.device_model_id) === id),
      di: ioCount('DI'),
      do: ioCount('DO'),
      ai: ioCount('AI'),
      ao: ioCount('AO'),
    };
    // Required before a model is Ready (shown as a checklist on the Summary).
    const checks: [string, boolean][] = [
      ['Device type', !!model?.device_type],
      ['At least one network', c.networks.length > 0],
      ['At least one supported asset type', c.assetTypes.length > 0],
      ['At least one supported interface', supported.length > 0],
      ['Every I/O channel has an allowed function', io.every((x) => fnOf(x.id).length > 0)],
      ['At least one data point (built-in or mapped)', c.builtIn.length + c.mappings.length > 0],
    ];
    const complete = checks.every(([, ok]) => ok);
    const life = model?.status ?? 'Active';
    const status =
      life === 'Inactive' || life === 'Deferred'
        ? 'Inactive'
        : life === 'Draft'
          ? complete
            ? 'Ready'
            : 'Draft'
          : complete
            ? 'Active'
            : 'Incomplete';
    return { ...c, checks, complete, status };
  }

  /** Read-only capability preview: "DI 3 · DO 2 · AI 1 · RS485 · BLE ×4 · 2 sensors". */
  function capabilities(modelId: unknown) {
    const c = config(modelId);
    const parts = c.supported
      .map((s) => {
        const i = d.interfaces.find((x) => x.id === s.interface_id);
        const n = c.channels.filter((ch) => ch.interface_id === s.interface_id).length;
        if (ifaceKind(i) === 'wireless')
          return `${i?.name ?? ''}${s.count && s.count > 1 ? ` ×${s.count}` : ''}`;
        return n > 1 || ['digital', 'analog'].includes(ifaceKind(i))
          ? `${i?.name ?? ''} ${n}`
          : (i?.name ?? '');
      })
      .filter(Boolean);
    if (c.compatSensors.length)
      parts.push(`${c.compatSensors.length} sensor${c.compatSensors.length === 1 ? '' : 's'}`);
    return parts.join(' · ') || 'Not configured';
  }

  return {
    ...d,
    loading,
    capabilities,
    sid,
    maker,
    modelName,
    sensorName,
    ifaceName,
    dpName,
    netName,
    sensorPoints,
    sensorIfacesOf,
    sensorFits,
    config,
  };
}
export type Hardware = ReturnType<typeof useHardware>;
