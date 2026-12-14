// Add Company under a partner (bug sheet 12 Dec 2026: the Platform Admin creates companies under a
// particular partner). One transaction writes the company (core.company, dealer_id = this partner,
// so the partner's Partner Admins see and manage it in the Partner Portal), a subscription sold by
// the partner for each chosen product (only products the partner may sell: rules.dealerProducts),
// the company's roles (core.company_roles: every customer role of the Role Master, as the Partner
// Portal's onboarding does), its first Company Admin (core.app_user; the Platform Admin sets the
// password, only its PBKDF2 hash is kept) and a "Company created" row in the partner activity log.
import { useMemo, useState } from 'react';
import {
  Button,
  Drawer,
  FormSection,
  MultiSelectField,
  Note,
  SelectField,
  TextField,
} from '@iotify/ui';
import {
  useAppUser,
  useCompany,
  useNextIds,
  useRoles,
  useSaveBatch,
  type DealersRow,
} from '@iotify/data';
import { companyRoleRows, customerRoles, isMandatoryRole } from '@iotify/core';
import { APPS, hashPassword, userEmail } from '@iotify/auth';
import { useCoreRules } from '@iotify/app-kit';
import { usePartnerLog } from './activity';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE = /^\+?[0-9][0-9 ()-]{6,19}$/;
const PASSWORD_HINT = 'At least 8 characters, with a letter and a number.';

/** The countries of the Market list, with their code and time zone. */
const COUNTRIES: { name: string; code: string; tz: string }[] = [
  { name: 'Saudi Arabia', code: 'SA', tz: 'Asia/Riyadh' },
  { name: 'UAE', code: 'AE', tz: 'Asia/Dubai' },
  { name: 'Oman', code: 'OM', tz: 'Asia/Muscat' },
  { name: 'India', code: 'IN', tz: 'Asia/Kolkata' },
];

export function CompanyFormDrawer({
  dealer,
  onClose,
  onSaved,
}: {
  dealer: DealersRow;
  onClose: () => void;
  onSaved: (companyId: number, name: string) => void;
}) {
  const companies = useCompany();
  const users = useAppUser();
  const roles = useRoles();
  const nextIds = useNextIds();
  const batch = useSaveBatch();
  const log = usePartnerLog();
  const { rules } = useCoreRules();
  const [v, setV] = useState({
    name: '',
    legal: '',
    country: '',
    contactName: '',
    contactEmail: '',
    contactPhone: '',
    products: [] as string[],
    adminName: '',
    adminEmail: '',
    password: '',
    confirm: '',
  });
  const [shown, setShown] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const set = (k: keyof typeof v, x: string | string[]) => {
    setError(null);
    setV((o) => ({ ...o, [k]: x }));
  };

  // Products this partner may sell (Active / Trial assignments and what they include).
  const productOptions = useMemo(() => {
    const ids = rules?.dealerProducts(dealer.id) ?? new Set<string>();
    return [...ids]
      .map((id) => rules?.node(id))
      .filter((n) => !!n && n.type !== 'Group')
      .map((n) => ({ value: n!.id, label: n!.name ?? n!.id }))
      .sort((a, b) => a.label.localeCompare(b.label));
  }, [rules, dealer.id]);
  const custRoles = customerRoles(roles.data ?? []);
  const adminRole = custRoles.find((r) => isMandatoryRole(r));
  const inactive = (dealer.status ?? 'Active') !== 'Active';

  const problems: Record<string, string> = {};
  const nameKey = v.name.trim().toLowerCase();
  if (!nameKey) problems.name = 'Enter the company name.';
  else if (
    (companies.data ?? []).some(
      (c) => c.dealer_id === dealer.id && c.name.trim().toLowerCase() === nameKey,
    )
  )
    problems.name = `${dealer.name ?? dealer.id} already has a company with this name.`;
  if (!v.country) problems.country = 'Choose the country.';
  if (v.contactEmail.trim() && !EMAIL.test(v.contactEmail.trim()))
    problems.contactEmail = 'Enter a valid email address.';
  if (v.contactPhone.trim() && !PHONE.test(v.contactPhone.trim()))
    problems.contactPhone = 'Digits, spaces, + ( ) - only, 7–20 characters.';
  if (!v.products.length) problems.products = 'Choose at least one product.';
  if (!v.adminName.trim()) problems.adminName = 'Enter the Company Admin’s name.';
  const login = v.adminEmail.trim().toLowerCase();
  if (!EMAIL.test(login)) problems.adminEmail = 'Enter a valid Login ID (email).';
  else {
    const taken = (users.data ?? []).find((u) => userEmail(u).toLowerCase() === login);
    if (taken) problems.adminEmail = `Already used by ${taken.name}. Use another email.`;
  }
  if (!v.password) problems.password = 'Set the Company Admin’s password.';
  else if (v.password.length < 8 || !/[A-Za-z]/.test(v.password) || !/[0-9]/.test(v.password))
    problems.password = PASSWORD_HINT;
  if (v.password && v.confirm !== v.password) problems.confirm = 'The passwords do not match.';
  const err = (k: string) => (shown ? problems[k] : undefined);
  const ready = !!(companies.data && users.data && roles.data && rules);

  const save = async () => {
    setShown(true);
    setError(null);
    if (!ready || Object.keys(problems).length) return;
    if (!adminRole) return setError('The Role Master has no Company Admin role.');
    try {
      const [companyId] = await nextIds('company');
      const [userId] = await nextIds('app_user');
      const now = new Date().toISOString();
      const country = COUNTRIES.find((c) => c.name === v.country)!;
      const name = v.name.trim();
      const productNames = v.products
        .map((p) => productOptions.find((o) => o.value === p)?.label ?? p)
        .join(', ');
      await batch.mutateAsync({
        upserts: [
          {
            table: 'company',
            rows: [
              {
                id: companyId!,
                public_id: crypto.randomUUID(),
                name,
                legal_name: v.legal.trim() || null,
                status: 'ACTIVE',
                timezone: country.tz,
                country_code: country.code,
                dealer_id: dealer.id,
                contact:
                  [v.contactName, v.contactEmail, v.contactPhone]
                    .map((x) => x.trim())
                    .filter(Boolean)
                    .join(' · ') || null,
                updated_at: now,
              },
            ],
          },
          {
            table: 'subscriptions',
            rows: v.products.map((p) => ({
              id: `SUB-${companyId}-${p}`,
              seller_id: dealer.id,
              buyer_id: String(companyId),
              product_id: p,
              qty: 1,
              tier: 'Standard',
              status: 'Active' as const,
              start: now.slice(0, 10),
            })),
          },
          { table: 'company_roles', rows: companyRoleRows(companyId!, custRoles.map((r) => r.id)) },
          {
            table: 'app_user',
            rows: [
              {
                id: userId!,
                public_id: crypto.randomUUID(),
                company_id: companyId!,
                user_type: 'COMPANY_ADMIN' as const,
                email: login,
                name: v.adminName.trim(),
                status: 'ACTIVE' as const,
                role_id: adminRole.id,
                password_hash: await hashPassword(v.password),
                password_changed_at: now,
                updated_at: now,
              },
            ],
          },
          {
            table: 'partner_activity',
            rows: log(dealer.id, [
              {
                action: 'Company created',
                description: `${name} (C-${companyId}) · ${productNames} · Company Admin ${v.adminName.trim()} (${login})`,
                ref_table: 'company',
                ref_id: String(companyId),
              },
            ]),
          },
        ],
      });
      onSaved(companyId!, name);
    } catch (e) {
      setError((e as Error).message);
    }
  };

  const count = Object.keys(problems).length;
  const busy = batch.isPending;
  return (
    <Drawer
      open
      onClose={onClose}
      icon="plus"
      title={`Add Company · ${dealer.name ?? dealer.id}`}
      subtitle={`The company belongs to ${dealer.name ?? dealer.id}; its Partner Admins manage it in the ${APPS.partner.name}.`}
      steps={[
        { key: 'company', label: 'Company' },
        { key: 'products', label: 'Products' },
        { key: 'admin', label: 'Company Admin' },
      ]}
      notice={
        inactive ? (
          <Note tone="red" role="alert">
            {dealer.name ?? dealer.id} is {dealer.status}. Set the partner to Active before adding
            companies under it.
          </Note>
        ) : error ? (
          <Note tone="red" role="alert">
            <b>Not saved.</b> {error}
          </Note>
        ) : (
          shown &&
          count > 0 && (
            <Note tone="red">
              <b>Check the form.</b> {count === 1 ? 'One field needs' : `${count} fields need`}{' '}
              attention.
            </Note>
          )
        )
      }
      footer={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button
            variant="primary"
            disabled={!ready || busy || inactive}
            onClick={() => void save()}
          >
            {!ready ? 'Loading…' : busy ? 'Saving…' : 'Add Company'}
          </Button>
        </>
      }
    >
      <FormSection id="company" title="Company" icon="companies" cols={2}>
        <TextField
          label="Company Name"
          required
          value={v.name}
          onChange={(x) => set('name', x)}
          error={err('name')}
        />
        <TextField label="Legal Name" value={v.legal} onChange={(x) => set('legal', x)} />
        <SelectField
          label="Country"
          required
          value={v.country}
          placeholder="Choose…"
          options={COUNTRIES.map((c) => ({ value: c.name, label: c.name }))}
          hint="Sets the company's time zone."
          error={err('country')}
          onChange={(x) => set('country', x)}
        />
        <TextField
          label="Partner"
          value={dealer.name ?? dealer.id}
          readOnly
          hint="Set automatically."
        />
        <TextField
          label="Primary Contact Name"
          value={v.contactName}
          onChange={(x) => set('contactName', x)}
        />
        <TextField
          label="Primary Contact Email"
          type="email"
          value={v.contactEmail}
          error={err('contactEmail')}
          onChange={(x) => set('contactEmail', x)}
        />
        <TextField
          label="Primary Contact Phone"
          type="tel"
          value={v.contactPhone}
          error={err('contactPhone')}
          onChange={(x) => set('contactPhone', x)}
        />
      </FormSection>
      <FormSection id="products" title="Products" icon="layers" cols={1}>
        <MultiSelectField
          label="Products"
          required
          value={v.products}
          options={productOptions}
          placeholder={
            productOptions.length ? 'Choose…' : 'No product is assigned to this partner yet'
          }
          hint="Only products assigned to this partner (Assigned Products)."
          onChange={(x) => set('products', x)}
        />
        {err('products') && <Note tone="red">{err('products')}</Note>}
      </FormSection>
      <FormSection id="admin" title="Company Admin (sign-in)" icon="key" cols={2}>
        <TextField
          label="Admin Name"
          required
          value={v.adminName}
          error={err('adminName')}
          onChange={(x) => set('adminName', x)}
        />
        <TextField
          label="Login ID (email)"
          type="email"
          required
          value={v.adminEmail}
          error={err('adminEmail')}
          hint={`Signs in to the ${APPS.customer.name} with this email.`}
          onChange={(x) => set('adminEmail', x)}
        />
        <TextField
          label="Password"
          type="password"
          required
          value={v.password}
          error={err('password')}
          hint={`${PASSWORD_HINT} Only a secure hash is stored.`}
          onChange={(x) => set('password', x)}
        />
        <TextField
          label="Confirm Password"
          type="password"
          required
          value={v.confirm}
          error={err('confirm')}
          onChange={(x) => set('confirm', x)}
        />
      </FormSection>
    </Drawer>
  );
}
