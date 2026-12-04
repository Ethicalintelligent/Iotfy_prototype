// Partner Information: every partner field, read-only, in the same sections and order as the
// Add / Edit Partner form (fields.ts); the card's Edit opens that form. Below: EIT support access
// into the partner's Partner Portal (as on the old dealer card).
import { useState, type ReactNode } from 'react';
import { BrandLogo, Button, Chip, Stack, StatusChip } from '@iotify/ui';
import type { DealersRow } from '@iotify/data';
import { SupportDialog, SupportLog, brandOf, supportAllowed } from '@iotify/auth';
import { INFO_GROUPS } from './fields';
import type { PartnerData } from './data';

export function InfoTab({ dealer, data }: { dealer: DealersRow; data: PartnerData }) {
  const [ask, setAsk] = useState(false);
  const allowed = supportAllowed(dealer);
  const b = brandOf(dealer);
  const show = (key: keyof DealersRow): ReactNode => {
    if (key === 'status') return <StatusChip status={dealer.status} />;
    if (key === 'account_manager_id')
      return data.users.find((u) => u.id === dealer.account_manager_id)?.name ?? 'Not assigned';
    const v = dealer[key];
    return v == null || v === '' ? '—' : String(v);
  };
  return (
    <div className="ak-overview">
      {INFO_GROUPS.map((g) => (
        <section key={g.key} className="ak-section">
          <h3 className="ak-sechead">
            {g.title}
            {g.hint && <span className="ui-muted"> · {g.hint}</span>}
          </h3>
          <dl className="ak-kvgrid">
            {g.fields.map((f) => (
              <div key={f.key} className="ak-kvitem">
                <dt className="ui-muted">{f.label}</dt>
                <dd>{show(f.key)}</dd>
              </div>
            ))}
            {g.key === 'partner' && (
              <div className="ak-kvitem">
                <dt className="ui-muted">Brand shown to its customers</dt>
                <dd>
                  <Stack gap={8}>
                    <BrandLogo text={b.initials} color={b.color} imageUrl={b.logoUrl} />
                    {b.whiteLabel ? b.name : 'EIT (standard)'}
                  </Stack>
                </dd>
              </div>
            )}
          </dl>
        </section>
      ))}
      <section className="ak-section">
        <Stack justify="space-between">
          <h3 className="ak-sechead">Support access</h3>
          {allowed ? (
            <Chip tone="green">
              Allowed until {String(dealer.support_access_until).slice(0, 10)}
            </Chip>
          ) : (
            <Chip>Not allowed</Chip>
          )}
        </Stack>
        <p className="ui-muted ak-hint">
          Open this partner’s Partner Portal to help them, only while they allow it (they switch it
          on in their Settings). View-only and logged.
        </p>
        <Stack>
          <Button icon="help" disabled={!allowed} onClick={() => setAsk(true)}>
            Open Partner Portal as support…
          </Button>
        </Stack>
        <SupportLog account={dealer.id} />
      </section>
      {ask && <SupportDialog level="Dealer" account={dealer.id} onClose={() => setAsk(false)} />}
    </div>
  );
}
