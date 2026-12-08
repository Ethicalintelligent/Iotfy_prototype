// Companies: the dealer's customers (record on a card), who can sign in for each company, and
// customer support: open a customer's app view-only, only while they allow it.
// IT-0040: companies are core.company (number ids; the market is country_code, e.g. SA), their
// sign-in accounts core.app_user (company_id). Accounts and rules use the company id as text.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import { Button, Card, Chip, Table } from '@iotify/ui';
import { useAppUser, useCompany, type CompanyRow } from '@iotify/data';
import { APPS, SignInAccounts, SupportDialog, supportAllowed, useAuth } from '@iotify/auth';
import { TablePage, type TablePageConfig } from '@iotify/app-kit';
import { useWriteLog } from './partnerLog';

const COMPANY_ADMIN = ['Company Admin'];
/** Markets (core.company.country_code). */
const MARKETS = [
  ['SA', 'Saudi Arabia'],
  ['AE', 'United Arab Emirates'],
  ['OM', 'Oman'],
  ['QA', 'Qatar'],
  ['KW', 'Kuwait'],
  ['BH', 'Bahrain'],
  ['IN', 'India'],
].map(([value, label]) => ({ value: value!, label: label! }));
const STATUSES = [
  { value: 'ACTIVE', label: 'Active' },
  { value: 'SUSPENDED', label: 'Suspended' },
];

export function CompaniesPage() {
  const auth = useAuth();
  const { id } = useParams();
  const dealer = auth.account ?? '';
  const companies = useCompany({ dealer_id: dealer }, { enabled: !!dealer });
  const users = useAppUser();
  const [ask, setAsk] = useState<string | null>(null);
  const readOnly = !!auth.support;
  const appsOf = useCallback((cid: string) => auth.rules?.myApps(cid) ?? [], [auth.rules]);
  const writeLog = useWriteLog();
  // A partner's companies have different names (trimmed, any case): partner-flow review, 8 Dec 2026.
  const nameTaken = useCallback(
    (name: unknown, id: unknown) => {
      const n = String(name ?? '')
        .trim()
        .toLowerCase();
      return (companies.data ?? []).find(
        (c) => String(c.id) !== String(id ?? '') && (c.name ?? '').trim().toLowerCase() === n,
      );
    },
    [companies.data],
  );

  // A company that appears while this page is open was just added here: ask for its first
  // Company Admin straight away, so someone at the company can sign in.
  const known = useRef<Set<string> | null>(null);
  const [fresh, setFresh] = useState<string | null>(null);
  useEffect(() => {
    if (!companies.data) return;
    const ids = new Set(companies.data.map((c) => String(c.id)));
    if (known.current) for (const c of ids) if (!known.current.has(c)) setFresh(c);
    known.current = ids;
  }, [companies.data]);
  const done = useCallback(() => setFresh(null), []);

  const signIns = useCallback(
    (cid: string) => (users.data ?? []).filter((u) => String(u.company_id) === cid).length,
    [users.data],
  );

  const config = useMemo<TablePageConfig<'company'>>(
    () => ({
      table: 'company',
      noun: 'Company',
      idPrefix: 'C',
      path: '/companies',
      filter: { dealer_id: dealer },
      label: (r) => r.name || String(r.id),
      columns: ['name', 'country_code', 'status'],
      addFields: ['name', 'country_code', 'contact'],
      defaults: { status: 'ACTIVE', dealer_id: dealer },
      check: (r) =>
        nameTaken(r.name, r.id)
          ? `You already have a company called ${String(r.name).trim()}. Use another name.`
          : null,
      // Company changes go to the partner's activity log (Admin Console › Partners).
      afterSave: (r, isNew, changes) =>
        writeLog([
          isNew
            ? {
                action: 'Company created',
                description: `${r.name}${r.country_code ? ` · ${r.country_code}` : ''}`,
                ref_table: 'company',
                ref_id: String(r.id),
              }
            : {
                action: 'Company updated',
                description: `${r.name}: ${
                  Object.keys(changes)
                    .filter((k) => k !== 'id')
                    .map((k) => (k === 'status' ? `status → ${changes.status}` : k))
                    .join(', ') || 'no changes'
                }`,
                ref_table: 'company',
                ref_id: String(r.id),
              },
        ]),
      fields: [
        { key: 'name', label: 'Name', required: true },
        { key: 'country_code', label: 'Country (market)', type: 'select', options: MARKETS },
        { key: 'contact', label: 'Contact' },
        {
          key: 'status',
          label: 'Status',
          type: 'select',
          options: STATUSES,
          placeholder: null,
        },
      ],
      extraColumns: [
        {
          header: 'Apps',
          cell: (c) => {
            const n = appsOf(String(c.id)).length;
            return n ? n : <span className="ui-muted">None yet</span>;
          },
        },
        {
          header: 'Sign-in',
          cell: (c) => {
            if (!users.data) return null;
            const n = signIns(String(c.id));
            return n ? (
              <Chip tone="green">
                {n} account{n === 1 ? '' : 's'}
              </Chip>
            ) : (
              <Chip tone="red">No sign-in</Chip>
            );
          },
        },
      ],
      extra: (c) => (
        <>
          <span className="ui-muted">
            Apps:{' '}
            {appsOf(String(c.id))
              .map((n) => n.name)
              .join(', ') || 'none yet'}
          </span>
          <SignInAccounts
            level="Company"
            account={{ id: String(c.id), name: c.name }}
            roleNames={COMPANY_ADMIN}
            intro={`People of this company who sign in to ${APPS.customer.name}. The Company Admin adds the rest of their team there. Demo: any password works.`}
            emptyText="No one can sign in for this company yet. Add a Company Admin so they can use their apps."
            addLabel="Company Admin"
            readOnly={readOnly}
            autoAdd={fresh === String(c.id) && id === String(c.id)}
            onAutoAddDone={done}
            onAccountAdded={(u) =>
              writeLog([
                {
                  action: 'Company Admin created',
                  description: `${u.name} (${u.email ?? ''}) · ${c.name}`,
                  ref_table: 'app_user',
                  ref_id: String(u.id),
                },
              ])
            }
          />
        </>
      ),
    }),
    [dealer, appsOf, users.data, signIns, readOnly, fresh, id, done, nameTaken, writeLog],
  );

  return (
    <>
      <TablePage config={config} readOnly={readOnly} />
      <Card title="Customer support">
        <p className="ui-muted" style={{ margin: 0 }}>
          Open a customer's app to help them, only while they allow it. View-only; every session is
          logged and the customer can see the log.
        </p>
        <Table<CompanyRow>
          bare
          label="Customer support"
          rows={companies.data ?? []}
          columns={[
            { header: 'Company', cell: (c) => <b>{c.name}</b> },
            {
              header: 'Access',
              cell: (c) =>
                supportAllowed(c) ? (
                  <Chip tone="green">Until {String(c.support_access_until).slice(0, 10)}</Chip>
                ) : (
                  <span className="ui-muted">Not allowed</span>
                ),
            },
            {
              header: '',
              align: 'right',
              cell: (c) => (
                <Button
                  size="sm"
                  data-company={c.id}
                  disabled={!supportAllowed(c) || !appsOf(String(c.id)).length || !!auth.support}
                  onClick={() => setAsk(String(c.id))}
                >
                  Open as support…
                </Button>
              ),
            },
          ]}
        />
      </Card>
      {ask && <SupportDialog level="Company" account={ask} onClose={() => setAsk(null)} />}
    </>
  );
}
