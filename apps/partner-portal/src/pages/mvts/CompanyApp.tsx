// Customers › Manage company › Manage and Reports (developer's request, 15 Dec 2026): the customer's
// own GPS Vehicle Tracking screens, the same as in the company's login, for the real company paired
// with the design company (`realIdOf`). Manage is one page with the "Manage module" picker (Vehicle,
// Device, SIM Card, Operator, User, Geo Configuration, Geo Association, Alert Configuration);
// Reports is the company's reports. They read and save Neon through @iotify/data.
import { Suspense, lazy } from 'react';
import { loadManageScreen, loadReportsScreen } from '@iotify-products/gps-vehicle-tracking';
import type { ScreenContext } from '@iotify/app-kit';

const Manage = lazy(loadManageScreen);
const Reports = lazy(loadReportsScreen);

/** Manage module ids of the customer's Manage page, by the older company-menu keys. */
export const MODULE_OF: Record<string, string> = {
  vehicle: 'vehicle',
  device: 'device',
  sim: 'sim',
  operator: 'operator',
  user: 'user',
  geoconfig: 'geoconfig',
  geoassoc: 'geoassoc',
  alertconfig: 'alertconfig',
};

export function CompanyApp(p: {
  screen: 'manage' | 'reports';
  companyId: number;
  companyName: string;
  readOnly: boolean;
}) {
  const ctx: ScreenContext = {
    product: 'N004',
    productName: 'GPS Vehicle Tracking',
    companyId: String(p.companyId),
    companyName: p.companyName,
    readOnly: p.readOnly,
    assetGroup: null,
  };
  return (
    <Suspense fallback={<div className="hint">Loading…</div>}>
      {p.screen === 'manage' ? (
        <Manage key={p.companyId} {...ctx} />
      ) : (
        <Reports key={p.companyId} {...ctx} />
      )}
    </Suspense>
  );
}
