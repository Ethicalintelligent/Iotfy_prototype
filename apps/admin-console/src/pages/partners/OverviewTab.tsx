// Partner Overview: eight counts worked out from real rows (data.ts) and who the partner is
// (name, code and status are in the card header above, so they aren't repeated here).
// Active / Inactive = device activation; Online / Offline = connectivity. Never mixed.
import type { ReactNode } from 'react';
import { AutoGrid, Button, KpiTile } from '@iotify/ui';
import type { DealersRow } from '@iotify/data';
import { shortDateTime } from '../product-tree/stats';
import { OFFLINE_AFTER_MIN, type PartnerData } from './data';
import type { PartnerTab } from './PartnersPage';

export function OverviewTab({
  dealer,
  data,
  onOpenTab,
}: {
  dealer: DealersRow;
  data: PartnerData;
  onOpenTab: (t: PartnerTab) => void;
}) {
  const c = data.countsOf(dealer.id);
  const n = (v: number) => (data.ready ? String(v) : '…');
  const devices = data.devicesOf(dealer.id);
  const neverReported = devices.filter((d) => !d.lastSeen).length;
  const lastActivity = data.activityOf(dealer.id)[0];
  const manager = data.users.find((u) => u.id === dealer.account_manager_id);
  const facts: [string, ReactNode][] = [
    ['Contact Person', dealer.contact ?? '—'],
    ['Last Login', data.ready ? shortDateTime(data.lastLogin(dealer.id)) : '…'],
    [
      'Last Activity',
      data.ready
        ? lastActivity
          ? `${lastActivity.action} · ${shortDateTime(lastActivity.created_at)}`
          : '—'
        : '…',
    ],
    ['Account Manager', manager?.name ?? 'Not assigned'],
  ];
  return (
    <div className="ak-overview">
      <section className="ak-section">
        <div className="ak-sechead-row">
          <h3 className="ak-sechead">Summary</h3>
          <Button size="sm" variant="ghost" onClick={() => onOpenTab('devices')}>
            View devices
          </Button>
        </div>
        <AutoGrid min={150} gap={10}>
          <KpiTile label="Total Companies" value={n(c.companies)} />
          <KpiTile label="Total Devices" value={n(c.devices)} />
          <KpiTile label="Assigned Devices" value={n(c.assigned)} sub="Given to a company" />
          <KpiTile label="Unassigned Devices" value={n(c.unassigned)} sub="Partner stock" />
          <KpiTile label="Active Devices" value={n(c.active)} sub="Activation" tone="ok" />
          <KpiTile label="Inactive Devices" value={n(c.inactive)} sub="Activation" />
          <KpiTile label="Online Devices" value={n(c.online)} sub="Connectivity" tone="ok" />
          <KpiTile
            label="Offline Devices"
            value={n(c.offline)}
            sub="Connectivity"
            tone={c.offline ? 'warn' : undefined}
          />
        </AutoGrid>
        <p className="ui-muted ak-hint">
          Active / Inactive is the device’s activation status. Online means it reported in the last{' '}
          {OFFLINE_AFTER_MIN} minutes; Offline means it didn’t
          {data.ready && neverReported > 0
            ? ` (${neverReported} of ${c.devices} have never reported)`
            : ''}
          . Devices count when they belong to this partner’s companies, or are its stock not yet
          given to a company.
        </p>
      </section>
      <section className="ak-section">
        <div className="ak-sechead-row">
          <h3 className="ak-sechead">Partner</h3>
          <Button size="sm" variant="ghost" onClick={() => onOpenTab('info')}>
            Partner Information
          </Button>
        </div>
        <dl className="ak-kvgrid">
          {facts.map(([k, v]) => (
            <div key={k} className="ak-kvitem">
              <dt className="ui-muted">{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
      </section>
    </div>
  );
}
