// Usage & Analytics: adoption of the product from real rows only (subscriptions, devices,
// companies, quotes). Filters: subscription start date range, selling partner, status.
// Nothing here is estimated or invented; empty data shows an empty state.
import { useState } from 'react';
import {
  Button,
  DateField,
  EmptyState,
  KpiRow,
  KpiTile,
  Loading,
  SelectField,
  Subhead,
  Table,
} from '@iotify/ui';
import { useCompany, useDealers, type NodesRow } from '@iotify/data';
import { enumOptions } from '@iotify/app-kit';
import { productStats, type R, type StatsFilter } from './stats';

export function UsageTab({ node, rules }: { node: NodesRow; rules: R | null }) {
  const dealers = useDealers();
  const companies = useCompany();
  const [f, setF] = useState<StatsFilter>({});
  if (!rules) return <Loading />;
  const d = rules.data;
  const s = productStats(rules, node.id, f);
  const dealerName = (id?: string | null) =>
    dealers.data?.find((x) => x.id === id)?.name ?? id ?? '—';
  const companyName = (id?: string | null) =>
    companies.data?.find((c) => String(c.id) === String(id))?.name ?? id ?? '—';
  const modelName = (id?: string | null) => {
    const m = d.device_models.find((x) => x.id === id);
    return m ? `${m.maker} ${m.model}`.trim() : (id ?? 'Unknown model');
  };

  // Partner performance: per selling dealer.
  const byPartner = new Map<
    string,
    { companies: Set<string>; assets: Set<string>; units: number }
  >();
  s.companySubs.forEach((x) => {
    const k = x.seller_id ?? '';
    const e = byPartner.get(k) ?? { companies: new Set(), assets: new Set(), units: 0 };
    e.companies.add(x.buyer_id ?? '');
    if (x.asset_id) e.assets.add(x.asset_id);
    e.units += x.qty ?? 1;
    byPartner.set(k, e);
  });
  const partnerRows = [...byPartner.entries()].map(([k, e]) => {
    const devs = s.devices.filter((u) => u.asset_id && e.assets.has(u.asset_id));
    return {
      id: k,
      name: dealerName(k),
      companies: e.companies.size,
      units: e.units,
      devices: devs.length,
      active: devs.filter(s.isActiveDevice).length,
    };
  });
  // Device deployment: per device model.
  const byModel = new Map<string, { total: number; active: number }>();
  s.devices.forEach((u) => {
    const k = u.device_model_id ?? '';
    const e = byModel.get(k) ?? { total: 0, active: 0 };
    e.total++;
    if (s.isActiveDevice(u)) e.active++;
    byModel.set(k, e);
  });
  const modelRows = [...byModel.entries()].map(([k, e]) => ({
    id: k || '-',
    name: modelName(k),
    ...e,
  }));
  // Companies using it.
  const byCompany = new Map<string, { units: number; status: Set<string>; partner: string }>();
  s.companySubs.forEach((x) => {
    const k = x.buyer_id ?? '';
    const e = byCompany.get(k) ?? { units: 0, status: new Set(), partner: x.seller_id ?? '' };
    e.units += x.qty ?? 1;
    e.status.add(x.status ?? '—');
    byCompany.set(k, e);
  });
  const companyRows = [...byCompany.entries()].map(([k, e]) => ({
    id: k,
    name: companyName(k),
    partner: dealerName(e.partner),
    units: e.units,
    status: [...e.status].join(', '),
  }));
  const quoteLines = d.quote_lines.filter((q) => q.item_id === node.id).length;
  const filtered = !!(f.from || f.to || f.partner || f.status);

  return (
    <>
      <div className="ak-toolrow ak-toolrow--wrap">
        <DateField
          label="From"
          value={f.from ?? ''}
          onChange={(v) => setF({ ...f, from: v || undefined })}
        />
        <DateField
          label="To"
          value={f.to ?? ''}
          onChange={(v) => setF({ ...f, to: v || undefined })}
        />
        <SelectField
          label="Partner"
          value={f.partner ?? ''}
          onChange={(v) => setF({ ...f, partner: v || undefined })}
          options={[
            { value: '', label: 'All partners' },
            ...(dealers.data ?? []).map((x) => ({ value: x.id, label: x.name ?? x.id })),
          ]}
        />
        <SelectField
          label="Subscription status"
          value={f.status ?? ''}
          onChange={(v) => setF({ ...f, status: v || undefined })}
          options={[
            { value: '', label: 'All statuses' },
            ...enumOptions('subscriptions', 'status'),
          ]}
        />
        {filtered && (
          <Button variant="ghost" onClick={() => setF({})}>
            Clear filters
          </Button>
        )}
      </div>
      <KpiRow>
        <KpiTile label="Total Assigned Partners" value={String(s.partners)} />
        <KpiTile label="Active Partners" value={String(s.activePartners)} />
        <KpiTile label="Registered Companies" value={String(s.companies)} />
        <KpiTile
          label="Subscribed Units"
          value={String(s.units)}
          sub={`${s.assets} asset${s.assets === 1 ? '' : 's'}`}
        />
      </KpiRow>
      <KpiRow>
        <KpiTile label="Total Devices Sold" value={String(s.devices.length)} />
        <KpiTile label="Active Devices" value={String(s.activeDevices)} />
        <KpiTile
          label="Inactive Devices"
          value={String(s.inactiveDevices)}
          tone={s.inactiveDevices ? 'warn' : undefined}
        />
        <KpiTile label="Quote Lines" value={String(quoteLines)} sub="All time" />
      </KpiRow>
      <p className="ui-muted ak-hint">
        Partners: Platform → partner assignments. Companies, units and devices: partner → company
        subscriptions of this product (or of this package), filtered by their start date; devices
        are those installed on the subscribed assets. The partner and date filters apply to
        companies, units and devices.
      </p>
      {s.companySubs.length === 0 ? (
        <EmptyState title="No usage yet">
          No company subscribes to {node.name}
          {filtered ? ' with these filters' : ''}. Usage appears here when a partner sells it to a
          company.
        </EmptyState>
      ) : (
        <>
          <section className="ak-section">
            <Subhead>Partner Performance</Subhead>
            <Table
              bare
              label="Partner performance"
              rows={partnerRows}
              columns={[
                { header: 'Partner', cell: (r) => <b>{r.name}</b> },
                { header: 'Companies', align: 'right', cell: 'companies' },
                { header: 'Units', align: 'right', cell: 'units' },
                { header: 'Devices', align: 'right', cell: 'devices' },
                { header: 'Active devices', align: 'right', cell: 'active' },
              ]}
            />
          </section>
          <section className="ak-section">
            <Subhead>Device Deployment</Subhead>
            <Table
              bare
              label="Device deployment"
              rows={modelRows}
              empty="No devices installed on the subscribed assets."
              columns={[
                { header: 'Device model', cell: (r) => <b>{r.name}</b> },
                { header: 'Devices', align: 'right', cell: 'total' },
                { header: 'Active', align: 'right', cell: 'active' },
                { header: 'Inactive', align: 'right', cell: (r) => r.total - r.active },
              ]}
            />
          </section>
          <section className="ak-section">
            <Subhead>Companies</Subhead>
            <Table
              bare
              label="Companies using this product"
              rows={companyRows}
              columns={[
                { header: 'Company', cell: (r) => <b>{r.name}</b> },
                { header: 'Partner', cell: 'partner' },
                { header: 'Units', align: 'right', cell: 'units' },
                { header: 'Subscription status', cell: 'status' },
              ]}
            />
          </section>
        </>
      )}
      <WhereUsed rules={rules} product={node.id} />
    </>
  );
}

function WhereUsed({ rules, product }: { rules: R; product: string }) {
  const d = rules.data;
  const used: [string, number][] = [
    [
      'Bundle rules',
      d.bundle_rules.filter((r) => r.from_product === product || r.to_product === product).length,
    ],
    ['Price plans', d.price_plans.filter((r) => r.product_id === product).length],
    ['Asset types', d.product_asset_types.filter((r) => r.product_id === product).length],
    ['Subscriptions', d.subscriptions.filter((r) => r.product_id === product).length],
    ['Quote lines', d.quote_lines.filter((r) => r.item_id === product).length],
  ];
  return (
    <section className="ak-section">
      <Subhead>Where used</Subhead>
      <div className="ak-whereused">
        {used.map(([l, n]) => (
          <span key={l} className="ui-muted">
            {l}: <b style={{ color: 'var(--ink)' }}>{n}</b>
          </span>
        ))}
      </div>
    </section>
  );
}
