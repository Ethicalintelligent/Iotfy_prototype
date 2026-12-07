// Partner figures, worked out from real rows only (no invented numbers). "Partner" is the word
// users see; in the database a partner is a core.dealers row and links use dealer_id.
//   companies  = core.company rows with dealer_id = the partner
//   devices    = core.device rows of those companies, plus the partner's own stock that no company
//                has yet (company_id empty, owner_dealer_id = the partner)
//   assigned   = given to one of the partner's companies; unassigned = still partner stock
//   activation = the device's own status (ACTIVE → Active; INACTIVE, FAULTY, IN_STOCK, or switched
//                off → not active). Has nothing to do with connectivity.
//   connectivity = its latest report in the live-state tables (vehicle, asset, IoT, person):
//                Online when it reported in the last OFFLINE_AFTER_MIN minutes, otherwise Offline
//                (also when it never reported).
import { useMemo } from 'react';
import {
  useAppUser,
  useAssetLiveStates,
  useCompany,
  useDevice,
  useDeviceManufacturer,
  useDeviceModel,
  useIotLiveStates,
  usePartnerActivity,
  usePersonLiveStates,
  useVehicleLiveStates,
  type AppUserRow,
  type CompanyRow,
  type DeviceRow,
  type PartnerActivityRow,
} from '@iotify/data';

/** "No report for 30 min" is when a device counts as offline (the platform's Device offline alert). */
export const OFFLINE_AFTER_MIN = 30;

const ACTIVATION: Record<string, string> = {
  ACTIVE: 'Active',
  INACTIVE: 'Inactive',
  FAULTY: 'Faulty',
  IN_STOCK: 'In stock',
};

export type Connectivity = 'Online' | 'Offline' | 'Unknown';

export interface PartnerDevice {
  device: DeviceRow;
  company: CompanyRow | undefined;
  name: string;
  maker: string;
  model: string;
  /** Active, Inactive, Faulty, In stock. */
  activation: string;
  active: boolean;
  lastSeen: string | null;
  online: boolean;
}

export interface PartnerCounts {
  companies: number;
  devices: number;
  assigned: number;
  unassigned: number;
  active: number;
  inactive: number;
  online: number;
  offline: number;
}

/** Postgres timestamp text ("2026-12-03 10:00:00+00") as milliseconds; NaN when empty. */
export function toTime(v: string | null | undefined) {
  if (!v) return NaN;
  return Date.parse(v.replace(' ', 'T').replace(/([+-]\d\d)$/, '$1:00'));
}

export function countDevices(list: PartnerDevice[]) {
  const active = list.filter((d) => d.active).length;
  const online = list.filter((d) => d.online).length;
  return {
    devices: list.length,
    assigned: list.filter((d) => d.company).length,
    unassigned: list.filter((d) => !d.company).length,
    active,
    inactive: list.length - active,
    online,
    offline: list.length - online,
  };
}

/** Every row the Partners screens count from, read once and shared by the list and the tabs. */
export function usePartnerData() {
  const companies = useCompany();
  const devices = useDevice();
  const models = useDeviceModel();
  const makers = useDeviceManufacturer();
  const users = useAppUser();
  const log = usePartnerActivity();
  const vehicleLive = useVehicleLiveStates();
  const assetLive = useAssetLiveStates();
  const iotLive = useIotLiveStates();
  const personLive = usePersonLiveStates();
  const live = [vehicleLive, assetLive, iotLive, personLive];
  const ready = !!(
    companies.data &&
    devices.data &&
    models.data &&
    makers.data &&
    users.data &&
    log.data
  );
  const error = [companies, devices, models, makers, users, log, ...live].find(
    (q) => q.error,
  )?.error;

  return useMemo(() => {
    const now = Date.now();
    // Latest report per device, from every live-state table.
    const lastSeen = new Map<number, string>();
    const liveRows = [vehicleLive.data, assetLive.data, iotLive.data, personLive.data];
    for (const rows of liveRows)
      for (const r of (rows ?? []) as { device_unit_id?: number | null; ts: string }[]) {
        if (r.device_unit_id == null) continue;
        const prev = lastSeen.get(r.device_unit_id);
        if (!prev || toTime(r.ts) > toTime(prev)) lastSeen.set(r.device_unit_id, r.ts);
      }
    const companyById = new Map((companies.data ?? []).map((c) => [c.id, c]));
    const modelById = new Map((models.data ?? []).map((m) => [m.id, m]));
    const makerById = new Map((makers.data ?? []).map((m) => [m.id, m]));

    const toPartnerDevice = (d: DeviceRow): PartnerDevice => {
      const m = d.model_id != null ? modelById.get(d.model_id) : undefined;
      const seen = d.id != null ? (lastSeen.get(d.id) ?? null) : null;
      const active = d.status === 'ACTIVE' && d.active !== false;
      return {
        device: d,
        company: d.company_id != null ? companyById.get(d.company_id) : undefined,
        name: d.device_name || d.imei,
        maker: (m?.manufacturer_id != null && makerById.get(m.manufacturer_id)?.name) || '—',
        model: m?.name ?? d.model ?? '—',
        activation:
          d.status === 'ACTIVE' && d.active === false
            ? 'Inactive'
            : (ACTIVATION[d.status ?? ''] ?? d.status ?? '—'),
        active,
        lastSeen: seen,
        online: !!seen && now - toTime(seen) <= OFFLINE_AFTER_MIN * 60_000,
      };
    };

    const companiesOf = (dealerId: string) =>
      (companies.data ?? []).filter((c) => c.dealer_id === dealerId);
    const devicesOf = (dealerId: string) => {
      const mine = new Set(companiesOf(dealerId).map((c) => c.id));
      return (devices.data ?? [])
        .filter((d) =>
          d.company_id != null ? mine.has(d.company_id) : d.owner_dealer_id === dealerId,
        )
        .map(toPartnerDevice);
    };
    const countsOf = (dealerId: string): PartnerCounts => ({
      companies: companiesOf(dealerId).length,
      ...countDevices(devicesOf(dealerId)),
    });
    const usersOf = (dealerId: string): AppUserRow[] =>
      (users.data ?? []).filter((u) => u.dealer_id === dealerId);
    /** The partner's activity, newest first. */
    const activityOf = (dealerId: string): PartnerActivityRow[] =>
      (log.data ?? [])
        .filter((a) => a.dealer_id === dealerId)
        .sort((a, b) => (toTime(b.created_at) || 0) - (toTime(a.created_at) || 0));
    /** Latest "Partner login" row, for the partner or one of its users. */
    const lastLogin = (dealerId: string, userId?: number) =>
      activityOf(dealerId).find(
        (a) => a.action === 'Partner login' && (userId == null || a.user_id === userId),
      )?.created_at ?? null;
    /** Online (reported in the last OFFLINE_AFTER_MIN minutes), Offline (reported earlier) or
     *  Unknown (never reported), from the live-state tables. Any device, any partner. */
    const connectivityOf = (deviceId: number | null | undefined): Connectivity => {
      const seen = deviceId != null ? lastSeen.get(deviceId) : undefined;
      if (!seen) return 'Unknown';
      return now - toTime(seen) <= OFFLINE_AFTER_MIN * 60_000 ? 'Online' : 'Offline';
    };
    const lastSeenOf = (deviceId: number | null | undefined) =>
      deviceId != null ? (lastSeen.get(deviceId) ?? null) : null;
    return {
      ready,
      connectivityOf,
      lastSeenOf,
      error,
      users: users.data ?? [],
      companiesOf,
      devicesOf,
      countsOf,
      usersOf,
      activityOf,
      lastLogin,
    };
  }, [
    ready,
    error,
    companies.data,
    devices.data,
    models.data,
    makers.data,
    users.data,
    log.data,
    vehicleLive.data,
    assetLive.data,
    iotLive.data,
    personLive.data,
  ]);
}

export type PartnerData = ReturnType<typeof usePartnerData>;
