// Partner fields: labels say Partner, columns keep their core.dealers names. `contact` is the
// Primary Contact Person and `reseller_type` the Partner Type (both existed before). Login ID and
// password are the partner's sign-in accounts (Partner Users tab), not columns here.
import type { DealersRow } from '@iotify/data';
import type { IconName } from '@iotify/ui';
import { enumOptions, type FieldDef } from '@iotify/app-kit';

type F = FieldDef<DealersRow>;

const name: F = { key: 'name', label: 'Partner Name', required: true };
const contact: F = { key: 'contact', label: 'Primary Contact Person' };
const type: F = {
  key: 'reseller_type',
  label: 'Partner Type',
  type: 'select',
  options: enumOptions('dealers', 'reseller_type'),
  placeholder: null,
};
const status: F = {
  key: 'status',
  label: 'Partner Status',
  type: 'select',
  options: enumOptions('dealers', 'status'),
  placeholder: null,
  hint: 'Inactive and Suspended partners can’t sign in to the Partner Portal.',
};
const email: F = { key: 'email', label: 'Mail ID' };
const phone: F = { key: 'phone', label: 'Phone' };
const country: F = {
  key: 'country',
  label: 'Country',
  type: 'select',
  options: { lookup: 'Market' },
};

/** The sections of the Add / Edit Partner form and of Partner Information, in this order. */
export const INFO_GROUPS: {
  key: string;
  title: string;
  icon: IconName;
  hint?: string;
  fields: F[];
}[] = [
  {
    key: 'partner',
    title: 'Partner',
    icon: 'dealers',
    fields: [
      name,
      { key: 'code', label: 'Partner Code', readOnly: true, hint: 'Given automatically.' },
      contact,
      type,
      status,
      {
        key: 'account_manager_id',
        label: 'Account Manager',
        type: 'select',
        hint: 'The Platform Admin responsible for this partner.',
        options: {
          table: 'app_user',
          label: (r) => String(r.name ?? r.email ?? r.id),
          filter: { user_type: 'SUPER_ADMIN' },
        },
      },
    ],
  },
  {
    key: 'contact',
    title: 'Contact',
    icon: 'phone',
    fields: [
      email,
      phone,
      { key: 'alt_contact_name', label: 'Alternative Contact Name' },
      { key: 'alt_phone', label: 'Alternative Phone Number' },
    ],
  },
  {
    key: 'address',
    title: 'Address',
    icon: 'map',
    fields: [
      { key: 'address', label: 'Address' },
      { key: 'city', label: 'City' },
      { key: 'state', label: 'State' },
      { key: 'pincode', label: 'Pincode' },
      country,
    ],
  },
  {
    key: 'business',
    title: 'Business Information',
    icon: 'companies',
    hint: 'Optional.',
    fields: [
      { key: 'business_name', label: 'Business / Company Name' },
      { key: 'tax_id', label: 'GSTIN / Tax ID' },
    ],
  },
];

export const INFO_FIELDS: F[] = INFO_GROUPS.flatMap((g) => g.fields);

export const fieldLabel = (key: string) => INFO_FIELDS.find((f) => f.key === key)?.label ?? key;

/** What's wrong with the values, as one sentence per problem (empty when fine). */
export function partnerProblems(v: Partial<DealersRow>): string[] {
  const out: string[] = [];
  const has = (k: keyof DealersRow) => k in v;
  const text = (k: keyof DealersRow) => String(v[k] ?? '').trim();
  if (has('name') && !text('name')) out.push('Fill in the Partner Name.');
  if (text('email') && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text('email')))
    out.push('Mail ID is not a valid email address.');
  for (const k of ['phone', 'alt_phone'] as const)
    if (text(k) && !/^\+?[\d\s()-]{6,20}$/.test(text(k)))
      out.push(`${fieldLabel(k)}: use digits, spaces, + ( ) or -, 6 to 20 characters.`);
  if (text('pincode') && !/^[A-Za-z0-9 -]{3,10}$/.test(text('pincode')))
    out.push('Pincode: 3 to 10 letters or digits.');
  return out;
}
