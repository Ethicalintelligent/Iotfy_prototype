// Partner Portal › Vehicle Tracking (MVTS): the signed-in partner's real devices for the MVTS screens
// (Platform portal bug sheet #10 / #11, 12 Dec 2026, developer's request "switch them to real devices").
// Reads the same rows as Devices › Device inventory (core.device with the partner's owner_dealer_id)
// and hands them to the store (`setRealDevices`), so Fleet › Devices, the Dashboard, Customers,
// Reports, plan usage and Manage Company › Devices show what the Platform Admin allocated and what
// customers added. Renders nothing.
import { useEffect } from 'react';
import {
  useAssetLiveStates,
  useCompany,
  useDevice,
  useDeviceManufacturer,
  useDeviceModel,
  useIotLiveStates,
  usePersonLiveStates,
  useSimCard,
  useTrackedAsset,
  useVehicleLiveStates,
} from '@iotify/data';
import { setRealDevices, type RealDevice } from './data/store';

/** core.product id → the design's solution key (the reverse of RealCompany's SOL_PRODUCT). */
const PRODUCT_SOL: Record<string, string> = {
  N004: 'vt',
  N005: 'fm',
  N006: 'tm',
  N019: 'at',
  N010: 'wm',
};

/** Postgres timestamp text as milliseconds (as Device inventory reads it). */
const toTime = (v: string | null | undefined) =>
  v ? Date.parse(v.replace(' ', 'T').replace(/([+-]\d\d)$/, '$1:00')) : NaN;

export function RealDevicesFeed({ dealer }: { dealer: string }) {
  const on = { enabled: !!dealer };
  const devs = useDevice({ owner_dealer_id: dealer }, on);
  const companies = useCompany({ dealer_id: dealer }, on);
  const sims = useSimCard({ owner_dealer_id: dealer }, on);
  const models = useDeviceModel();
  const makers = useDeviceManufacturer();
  const companyIds = (companies.data ?? []).map((c) => c.id!);
  const assets = useTrackedAsset({ company_id: companyIds }, { enabled: companyIds.length > 0 });
  const live = [
    useVehicleLiveStates(),
    useAssetLiveStates(),
    useIotLiveStates(),
    usePersonLiveStates(),
  ];
  const [l0, l1, l2, l3] = live.map((l) => l.data);

  useEffect(() => {
    if (!dealer) return setRealDevices(null);
    // Until the rows arrive the screens show no devices (never the design's demo devices).
    if (!devs.data || !companies.data) return setRealDevices([]);
    const seen = new Map<number, number>();
    for (const l of [l0, l1, l2, l3])
      for (const r of (l ?? []) as { device_unit_id?: number | null; ts: string }[]) {
        if (r.device_unit_id == null) continue;
        const t = toTime(r.ts);
        if (!(seen.get(r.device_unit_id)! >= t)) seen.set(r.device_unit_id, t);
      }
    const coById = new Map(companies.data.map((c) => [c.id, c]));
    const modelById = new Map((models.data ?? []).map((m) => [m.id, m]));
    const makerById = new Map((makers.data ?? []).map((m) => [m.id, m.name]));
    const assetById = new Map((assets.data ?? []).map((a) => [a.id, a]));
    const simById = new Map((sims.data ?? []).map((x) => [x.id, x]));
    const list: RealDevice[] = devs.data
      .slice()
      .sort((a, b) => (b.id ?? 0) - (a.id ?? 0))
      .map((d) => {
        const m = d.model_id != null ? modelById.get(d.model_id) : undefined;
        const a = d.asset_id != null ? assetById.get(d.asset_id) : undefined;
        const sim = d.sim_card_id != null ? simById.get(d.sim_card_id) : undefined;
        const t = d.id != null ? seen.get(d.id) : undefined;
        const inactive = d.status === 'FAULTY' || d.status === 'INACTIVE' || d.active === false;
        return {
          companyId: d.company_id ?? null,
          companyName:
            (d.company_id != null && coById.get(d.company_id)?.name) ||
            (d.company_id != null ? 'Company ' + d.company_id : ''),
          dev: {
            id: 'd' + d.id,
            imei: d.imei ?? '',
            name: d.device_name || m?.name || d.model || 'Device ' + d.id,
            make: (m && makerById.get(m.manufacturer_id)) ?? '',
            model: m?.name ?? d.model ?? '',
            plate: a ? (a.code ?? (a as { name?: string | null }).name ?? 'Vehicle ' + a.id) : '',
            sim: sim ? (sim.msisdn ?? sim.iccid ?? '') : '',
            status: inactive ? 'Inactive' : 'Active',
            sol: (d.product_id && PRODUCT_SOL[d.product_id]) || '',
            warranty: d.warranty_expiry ?? '',
            last: t == null || Number.isNaN(t) ? 0 : t,
            real: true,
          },
        };
      });
    setRealDevices(list);
  }, [
    dealer,
    devs.data,
    companies.data,
    models.data,
    makers.data,
    assets.data,
    sims.data,
    l0,
    l1,
    l2,
    l3,
  ]);
  useEffect(() => () => setRealDevices(null), []);
  return null;
}
