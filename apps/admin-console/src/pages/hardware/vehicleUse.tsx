// How the Hardware Catalogue reaches the customer's Manage › Vehicle form (29 Dec 2026, prompt
// P-0139): which vehicles use a device model or sensor, and the "needs no external sensors" switch.
// Vehicles keep what they have when the catalogue changes; only new choices follow the catalogue.
import { useState } from 'react';
import { Note, Switch, useToast } from '@iotify/ui';
import { useDevice, useSaveBatch, useTrackedAsset } from '@iotify/data';
import type { Hardware } from './data';

/** The model specification the vehicle form reads (same text in its deviceCatalogue.ts). */
export const NO_SENSORS_SPEC = { name: 'External sensors', value: 'Not needed' };
/** Interfaces master name → the input's name in a vehicle's saved sensor ids. */
const IO_KEY: Record<string, string> = {
  DI: 'Digitalinput',
  DO: 'Digitaloutput',
  AI: 'Analog',
  '1-WIRE': '1Wire',
  BLE: 'Bluetooth',
  RS232: 'RS232',
  RS485: 'RS485',
};

type Rec = Record<string, unknown>;
const rec = (v: unknown): Rec => (v && typeof v === 'object' ? (v as Rec) : {});

/** "2 vehicles use it…", counted when a removal is about to be confirmed. */
export function VehiclesUsing({
  hw,
  modelId,
  sensorId,
  interfaceId,
}: {
  hw: Hardware;
  modelId: string;
  /** Only vehicles with this sensor. */
  sensorId?: string;
  /** Only vehicles with a sensor on this interface. */
  interfaceId?: string;
}) {
  const assets = useTrackedAsset();
  const devices = useDevice({ model_id: Number(modelId) });
  if (assets.error || devices.error)
    return (
      <Note tone="amber">
        The vehicles that use it could not be counted. They keep it either way.
      </Note>
    );
  if (!assets.data || !devices.data)
    return <Note tone="grey">Counting the vehicles that use it…</Note>;
  const model = hw.models.find((m) => hw.sid(m.id) === modelId);
  const onDevice = new Set(devices.data.map((d) => String(d.asset_id ?? '')));
  const key = interfaceId ? IO_KEY[hw.ifaceName(interfaceId).toUpperCase()] : undefined;
  const n = assets.data.filter((a) => {
    const info = rec(a.asset_info);
    const tracker = rec(info.tracker);
    if (
      !onDevice.has(String(a.id)) &&
      !(tracker.model === model?.name && tracker.make === hw.maker(model))
    )
      return false;
    if (!sensorId && !interfaceId) return true;
    return Object.entries(rec(info.trackerSensors)).some(
      ([id, s]) =>
        (!sensorId || rec(s).id === sensorId) && (!interfaceId || id.split('-')[1] === key),
    );
  }).length;
  return (
    <Note tone={n ? 'amber' : 'grey'}>
      {n
        ? `${n} vehicle${n === 1 ? ' uses' : 's use'} it. ${n === 1 ? 'It keeps' : 'They keep'} it; other vehicles can no longer choose it.`
        : 'No vehicle uses it.'}
    </Note>
  );
}

/** Which customers can choose this device model in Manage › Vehicle. */
export function CustomerReach({ hw, id }: { hw: Hardware; id: string }) {
  const n = new Set(
    hw.productDevices.filter((p) => hw.sid(p.device_model_id) === id).map((p) => p.product_id),
  ).size;
  return (
    <p className="ui-muted ak-hint">
      {n
        ? `Customers with ${n === 1 ? 'the linked vehicle product' : `any of the ${n} linked products (vehicle products)`} can choose this device and its compatible sensors in Manage › Vehicle. Changes here show there at once.`
        : 'Not linked to a product yet, so no customer can choose this device. Link it under By Product.'}
    </p>
  );
}

/** Switch: the vehicle form then has no sensor part for this device. */
export function NoSensorsSwitch({ hw, id }: { hw: Hardware; id: string }) {
  const batch = useSaveBatch();
  const toast = useToast();
  const [error, setError] = useState<string | null>(null);
  const row = hw.specs.find(
    (s) => hw.sid(s.device_model_id) === id && s.name === NO_SENSORS_SPEC.name,
  );
  const on = row?.value === NO_SENSORS_SPEC.value;
  const save = (v: boolean) =>
    batch.mutate(
      v
        ? {
            upserts: [
              {
                table: 'device_model_specs',
                rows: [
                  {
                    id: row?.id ?? `SPEC-${id}-NOSENSORS`,
                    device_model_id: Number(id),
                    ...NO_SENSORS_SPEC,
                  },
                ],
              },
            ],
          }
        : { deletes: [{ table: 'device_model_specs', keys: [{ id: row!.id }] }] },
      {
        onError: (e) => setError(e.message),
        onSuccess: () => {
          setError(null);
          toast({
            type: 'update',
            title: v ? 'No external sensors needed' : 'Sensors can be added',
          });
        },
      },
    );
  return (
    <div className="ak-section">
      <span className="ak-toolrow">
        <Switch
          label="This device needs no external sensors"
          checked={on}
          disabled={batch.isPending}
          onChange={save}
        />
        <span>
          <b>This device needs no external sensors</b>
          <span className="ui-muted ak-hint">
            {' '}
            For plug-and-play trackers and dashcams. The vehicle form then hides the sensor section.
          </span>
        </span>
      </span>
      {error && (
        <Note tone="red" role="alert">
          <b>Not saved.</b> {error}
        </Note>
      )}
    </div>
  );
}
