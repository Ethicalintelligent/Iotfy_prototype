// Partner Activity History: the rows of core.partner_activity for this partner, newest first.
// Only what was really recorded (sign-ins, information and status changes, product assignments,
// new partner users); recording started with migration core/017 (3 Dec 2026), nothing older is
// shown or invented.
import { useState } from 'react';
import { SearchInput, SelectField, Table } from '@iotify/ui';
import type { DealersRow, PartnerActivityRow } from '@iotify/data';
import { Toolbar } from '@iotify/app-kit';
import { toTime, type PartnerData } from './data';

const fmt = (v: string | undefined, opts: Intl.DateTimeFormatOptions) => {
  const t = toTime(v);
  return Number.isNaN(t) ? '—' : new Date(t).toLocaleString('en-GB', opts);
};

export function ActivityTab({ dealer, data }: { dealer: DealersRow; data: PartnerData }) {
  const [q, setQ] = useState('');
  const [action, setAction] = useState('');
  const all = data.activityOf(dealer.id);
  const needle = q.trim().toLowerCase();
  const rows = all
    .filter((a) => !action || a.action === action)
    .filter(
      (a) =>
        !needle || [a.action, a.description, a.user_name].join(' ').toLowerCase().includes(needle),
    );
  return (
    <section className="ak-section">
      <Toolbar search={<SearchInput value={q} onChange={setQ} placeholder="Search activity" />}>
        <SelectField
          label="Activity"
          value={action}
          onChange={setAction}
          placeholder="All activities"
          options={[...new Set(all.map((a) => a.action))]
            .sort()
            .map((v) => ({ value: v, label: v }))}
        />
      </Toolbar>
      <Table<PartnerActivityRow>
        bare
        label="Partner activity history"
        rows={rows}
        rowKey={(a) => a.id}
        empty={
          !data.ready
            ? 'Loading…'
            : all.length
              ? 'No activity matches the search or filter.'
              : 'Nothing recorded for this partner yet.'
        }
        columns={[
          { header: 'Activity', cell: (a) => <b>{a.action}</b> },
          { header: 'Description', cell: (a) => a.description ?? '—' },
          { header: 'Performed By', cell: (a) => a.user_name ?? '—' },
          {
            header: 'Date',
            width: 120,
            cell: (a) => fmt(a.created_at, { day: 'numeric', month: 'short', year: 'numeric' }),
          },
          {
            header: 'Time',
            width: 80,
            cell: (a) => fmt(a.created_at, { hour: '2-digit', minute: '2-digit' }),
          },
        ]}
      />
      <p className="ui-muted ak-hint">
        Recorded since 3 Dec 2026: partner sign-ins, partner information and status changes, product
        assignments and new partner users. Company and device changes made in the Partner Portal are
        not recorded yet.
      </p>
    </section>
  );
}
