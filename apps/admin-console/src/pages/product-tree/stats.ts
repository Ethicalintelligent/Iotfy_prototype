// Figures about one product, worked out from real rows only (no invented numbers):
//   partners  = PLATFORM -> dealer subscriptions of the product (how the Partner Portal decides
//               which products a dealer has: rules.dealerProducts)
//   companies = dealer -> company subscriptions of the product (or of a package that is the product)
//   devices   = devices installed on the assets those company subscriptions cover; for a
//               subscription by quantity (no asset), the company's installed devices whose model
//               is linked to the product in the Hardware Catalogue (core.product_devices, or its
//               base's for an edition), at most the subscribed quantity. So the Product Tree,
//               Partners and Hardware Catalogue count the same devices (4 Dec 2026).
import type { useCoreRules } from '@iotify/app-kit';

export type R = NonNullable<ReturnType<typeof useCoreRules>['rules']>;
type Sub = R['data']['subscriptions'][number];

export interface StatsFilter {
  partner?: string;
  status?: string;
  from?: string;
  to?: string;
}

const day = (s: { start?: string | null; created_at?: string }) =>
  (s.start ?? s.created_at ?? '').slice(0, 10);

export const PENDING_SUB = ['Pending activation'];

export function productStats(rules: R, pid: string, f: StatsFilter = {}) {
  const d = rules.data;
  const partnerSubs = d.subscriptions.filter(
    (s) => s.seller_id === 'PLATFORM' && s.product_id === pid,
  );
  const partners = new Set(partnerSubs.map((s) => s.buyer_id ?? ''));
  const activePartners = new Set(
    partnerSubs.filter((s) => rules.isActiveSubscription(s)).map((s) => s.buyer_id ?? ''),
  );
  const pendingPartners = new Set(
    partnerSubs.filter((s) => PENDING_SUB.includes(s.status ?? '')).map((s) => s.buyer_id ?? ''),
  );
  const inRange = (s: Sub) => {
    const x = day(s);
    return (!f.from || (x && x >= f.from)) && (!f.to || (x && x <= f.to));
  };
  const companySubs = d.subscriptions.filter(
    (s) =>
      s.seller_id !== 'PLATFORM' &&
      (s.product_id === pid || s.package_id === pid) &&
      (!f.partner || s.seller_id === f.partner) &&
      (!f.status || s.status === f.status) &&
      inRange(s),
  );
  const assets = new Set(companySubs.map((s) => s.asset_id).filter((a): a is string => !!a));
  type Unit = (typeof d.device_units)[number];
  const isActiveDevice = (u: Unit) => u.status === 'ACTIVE' && u.active !== false;
  const modelsOf = (p: string) =>
    new Set(d.product_devices.filter((x) => x.product_id === p).map((x) => x.device_model_id));
  const linked = modelsOf(pid).size ? modelsOf(pid) : modelsOf(rules.baseOf(pid));
  const found = new Map<string, Unit>();
  d.device_units
    .filter((u) => u.asset_id && assets.has(u.asset_id))
    .forEach((u) => found.set(u.id, u));
  companySubs
    .filter((s) => !s.asset_id)
    .forEach((s) => {
      const fits = d.device_units
        .filter(
          (u) =>
            !found.has(u.id) &&
            u.asset_id &&
            String(u.company_id ?? '') === s.buyer_id &&
            linked.has(u.device_model_id ?? ''),
        )
        .sort((a, b) => Number(isActiveDevice(b)) - Number(isActiveDevice(a)));
      fits.slice(0, s.qty ?? fits.length).forEach((u) => found.set(u.id, u));
    });
  const devices = [...found.values()];
  const activeDevices = devices.filter(isActiveDevice);
  return {
    partnerSubs,
    partners: partners.size,
    activePartners: activePartners.size,
    pendingPartners: pendingPartners.size,
    inactivePartners: partners.size - activePartners.size - pendingPartners.size,
    companySubs,
    companies: new Set(companySubs.map((s) => s.buyer_id ?? '')).size,
    assets: assets.size,
    units: companySubs.reduce((n, s) => n + (s.qty ?? 1), 0),
    devices,
    activeDevices: activeDevices.length,
    inactiveDevices: devices.length - activeDevices.length,
    isActiveDevice,
  };
}

/** "2 Dec 2026" from an ISO date or timestamp; "—" when empty. */
export function shortDate(v: string | null | undefined) {
  if (!v) return '—';
  const d = new Date(v.length <= 10 ? v + 'T00:00:00' : v);
  return Number.isNaN(d.getTime())
    ? v
    : d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}
export function shortDateTime(v: string | null | undefined) {
  if (!v) return '—';
  const d = new Date(v);
  return Number.isNaN(d.getTime())
    ? v
    : d.toLocaleString('en-GB', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
}
export const today = () => new Date().toISOString().slice(0, 10);
