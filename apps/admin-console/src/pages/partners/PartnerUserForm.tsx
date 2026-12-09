// Add / Edit Partner User: ONE form for both, in a right-hand Drawer (the structure of GPS Vehicle
// Tracking's Manage › User form: User Information, Sign-in, Contact & Address). The user is
// core.app_user (dealer_id = this partner, user_type DEALER, role Dealer Admin / Dealer User shown
// as Partner Admin / Partner User) with its profile in gps.user_profiles. One transaction writes
// the user, the profile and the partner activity log row. The password is stored only as a
// PBKDF2 hash (@iotify/auth hashPassword); on Edit an empty password keeps the current one.
import { useMemo, useState } from 'react';
import { Button, Drawer, FormSection, Note, SelectField, TextField } from '@iotify/ui';
import {
  useAppUser,
  useNextIds,
  useSaveBatch,
  type AppUserRow,
  type DealersRow,
  type RolesRow,
  type UserProfilesRow,
} from '@iotify/data';
import { APPS, hashPassword, userEmail } from '@iotify/auth';
import { usePartnerLog } from './activity';

/** Dealer-level roles (core.roles) and the names shown for them. */
export const PARTNER_ROLES = [
  { name: 'Dealer Admin', label: 'Partner Admin' },
  { name: 'Dealer User', label: 'Partner User' },
] as const;
export const roleLabel = (name: string | null | undefined) =>
  PARTNER_ROLES.find((r) => r.name === name)?.label ?? name ?? '';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE = /^\+?[0-9][0-9 ()-]{6,19}$/;
const MIN_PASSWORD = 8;
const PASSWORD_HINT = `At least ${MIN_PASSWORD} characters, with a letter and a number.`;

const PROFILE = [
  { key: 'address_line1', label: 'Address Line 1' },
  { key: 'address_line2', label: 'Address Line 2' },
  { key: 'city', label: 'City' },
  { key: 'state', label: 'State' },
  { key: 'postal_code', label: 'Postal / Pin Code' },
  { key: 'country', label: 'Country' },
] as const;
type ProfileKey = (typeof PROFILE)[number]['key'];

interface Values {
  firstName: string;
  lastName: string;
  email: string;
  userName: string;
  roleId: string;
  status: 'ACTIVE' | 'DISABLED';
  mobile: string;
  password: string;
  confirm: string;
  profile: Record<ProfileKey, string>;
}

function startValues(
  user: AppUserRow | undefined,
  profile: UserProfilesRow | undefined,
  defaultRole: string,
): Values {
  const [first = '', ...rest] = (user?.name ?? '').split(' ');
  return {
    firstName: profile?.first_name ?? (user ? first : ''),
    lastName: profile?.last_name ?? (user ? rest.join(' ') : ''),
    email: user ? userEmail(user) : '',
    userName: profile?.user_name ?? '',
    roleId: user?.role_id ?? defaultRole,
    status: user?.status ?? 'ACTIVE',
    mobile: user?.mobile ?? profile?.mobile ?? '',
    password: '',
    confirm: '',
    profile: Object.fromEntries(
      PROFILE.map((f) => [f.key, String(profile?.[f.key] ?? '')]),
    ) as Record<ProfileKey, string>,
  };
}

/** Field problems, by field key (empty = valid). */
function problemsOf(
  v: Values,
  isNew: boolean,
  others: AppUserRow[],
  /** Set when this user is the partner's only active Partner Admin and these values would end that. */
  lastAdminLost = false,
) {
  const p: Partial<Record<keyof Values, string>> = {};
  if (lastAdminLost) {
    const msg =
      'This is the only active Partner Admin. Add or activate another Partner Admin first.';
    p.roleId = msg;
    p.status = msg;
  }
  if (!v.firstName.trim()) p.firstName = 'Enter the first name.';
  if (!v.lastName.trim()) p.lastName = 'Enter the last name.';
  const email = v.email.trim().toLowerCase();
  if (!email) p.email = 'Enter the email address.';
  else if (!EMAIL.test(email)) p.email = 'Enter a valid email address, e.g. name@company.com.';
  else {
    const taken = others.find((u) => userEmail(u).toLowerCase() === email);
    if (taken) p.email = `Already used by ${taken.name}. Use another email.`;
  }
  if (!v.roleId) p.roleId = 'Choose a role.';
  if (v.mobile.trim() && !PHONE.test(v.mobile.trim()))
    p.mobile = 'Enter a valid number: digits, spaces, + ( ) - only, 7–20 characters.';
  if (isNew || v.password || v.confirm) {
    if (!v.password) p.password = 'Enter a password.';
    else if (
      v.password.length < MIN_PASSWORD ||
      !/[A-Za-z]/.test(v.password) ||
      !/[0-9]/.test(v.password)
    )
      p.password = PASSWORD_HINT;
    if (!v.confirm) p.confirm = 'Enter the password again.';
    else if (v.confirm !== v.password) p.confirm = 'The passwords do not match.';
  }
  return p;
}

export function PartnerUserForm({
  dealer,
  user,
  profile,
  roles,
  onClose,
  onSaved,
}: {
  dealer: DealersRow;
  /** The user to edit; none = Add Partner User. */
  user?: AppUserRow;
  profile?: UserProfilesRow;
  /** The Dealer-level roles (Partner Admin first). */
  roles: RolesRow[];
  onClose: () => void;
  onSaved: (u: AppUserRow, added: boolean) => void;
}) {
  const isNew = !user;
  const allUsers = useAppUser();
  const nextIds = useNextIds();
  const batch = useSaveBatch();
  const log = usePartnerLog();
  const start = useMemo(
    () => startValues(user, profile, roles[0]?.id ?? ''),
    [user, profile, roles],
  );
  const [v, setV] = useState<Values>(start);
  const [shown, setShown] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const others = (allUsers.data ?? []).filter((u) => u.id !== user?.id);
  // The last active Partner Admin can't be demoted or disabled (the partner would have no admin).
  const adminRoleId = roles.find((r) => r.name === PARTNER_ROLES[0].name)?.id;
  const isActiveAdmin = (u: { role_id?: string | null; status?: string | null }) =>
    !!adminRoleId && u.role_id === adminRoleId && (u.status ?? 'ACTIVE') === 'ACTIVE';
  const otherActiveAdmins = others.filter(
    (u) => u.dealer_id === dealer.id && isActiveAdmin(u),
  ).length;
  const lastAdminLost =
    !!user &&
    isActiveAdmin(user) &&
    !isActiveAdmin({ role_id: v.roleId, status: v.status }) &&
    otherActiveAdmins === 0;
  const problems = problemsOf(v, isNew, others, lastAdminLost);
  const err = (k: keyof Values) => (shown ? problems[k] : undefined);
  const dirty = JSON.stringify(v) !== JSON.stringify(start);
  const set = <K extends keyof Values>(k: K, value: Values[K]) => {
    setError(null);
    setV((x) => ({ ...x, [k]: value }));
  };
  const setProfile = (k: ProfileKey, value: string) => set('profile', { ...v.profile, [k]: value });
  const roleName = (id: string) => roles.find((r) => r.id === id)?.name;

  const save = async () => {
    setShown(true);
    setError(null);
    if (Object.keys(problems).length) return;
    try {
      const id = user?.id ?? (await nextIds('app_user'))[0]!;
      const now = new Date().toISOString();
      const name = `${v.firstName.trim()} ${v.lastName.trim()}`;
      const row: AppUserRow = {
        ...(user ?? {
          public_id: crypto.randomUUID(),
          user_type: 'DEALER' as const,
          dealer_id: dealer.id,
          company_id: null,
          password_hash: '',
        }),
        id,
        name,
        email: v.email.trim().toLowerCase(),
        role_id: v.roleId,
        status: v.status,
        mobile: v.mobile.trim() || null,
        updated_at: now,
      };
      if (v.password) {
        row.password_hash = await hashPassword(v.password);
        row.password_changed_at = now;
      }
      const prof: Partial<UserProfilesRow> = {
        user_id: id,
        first_name: v.firstName.trim(),
        last_name: v.lastName.trim(),
        user_name: v.userName.trim() || null,
        mobile: v.mobile.trim() || null,
        active: v.status === 'ACTIVE',
        updated_at: now,
        ...Object.fromEntries(PROFILE.map((f) => [f.key, v.profile[f.key].trim() || null])),
      };
      const changes: string[] = [];
      if (user) {
        if (user.name !== name) changes.push('name');
        if (userEmail(user).toLowerCase() !== row.email) changes.push('email');
        if (user.role_id !== row.role_id)
          changes.push(`role → ${roleLabel(roleName(row.role_id ?? ''))}`);
        if ((user.status ?? 'ACTIVE') !== row.status)
          changes.push(`status → ${row.status === 'ACTIVE' ? 'Active' : 'Disabled'}`);
        if (v.password) changes.push('password');
        const pStart = JSON.stringify([start.userName, start.mobile, start.profile]);
        if (pStart !== JSON.stringify([v.userName, v.mobile, v.profile]))
          changes.push('contact details');
      }
      const entry = isNew
        ? {
            action: 'Partner user created',
            description: `${name} (${row.email}) · ${roleLabel(roleName(v.roleId))}`,
          }
        : {
            action: 'Partner user updated',
            description: `${name}: ${changes.length ? changes.join(', ') : 'no changes'}`,
          };
      await batch.mutateAsync({
        upserts: [
          { table: 'app_user', rows: [row] },
          { table: 'user_profiles', rows: [prof] },
          {
            table: 'partner_activity',
            rows: log(dealer.id, [{ ...entry, ref_table: 'app_user', ref_id: String(id) }]),
          },
        ],
      });
      onSaved(row, isNew);
    } catch (e) {
      setError((e as Error).message);
    }
  };

  const busy = batch.isPending;
  const count = Object.keys(problems).length;
  return (
    <Drawer
      open
      onClose={onClose}
      icon={isNew ? 'plus' : 'edit'}
      title={isNew ? 'Add Partner User' : `Edit Partner User · ${user.name}`}
      subtitle={
        isNew
          ? `A person of ${dealer.name ?? dealer.id} who signs in to the ${APPS.partner.name}.`
          : `${roleLabel(roleName(user.role_id ?? ''))} · ${dealer.name ?? dealer.id}`
      }
      steps={[
        { key: 'user', label: 'User Information' },
        { key: 'signin', label: 'Sign-in' },
        { key: 'contact', label: 'Contact & Address' },
      ]}
      notice={
        error ? (
          <Note tone="red">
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
            disabled={busy || !allUsers.data || (!isNew && !dirty)}
            onClick={() => void save()}
          >
            {busy ? 'Saving…' : isNew ? 'Add Partner User' : 'Save'}
          </Button>
        </>
      }
    >
      <FormSection id="user" title="User Information" icon="user" cols={2}>
        <TextField
          label="First Name"
          required
          name="first_name"
          value={v.firstName}
          onChange={(x) => set('firstName', x)}
          error={err('firstName')}
        />
        <TextField
          label="Last Name"
          required
          name="last_name"
          value={v.lastName}
          onChange={(x) => set('lastName', x)}
          error={err('lastName')}
        />
        <SelectField
          label="User Role"
          required
          name="role_id"
          value={v.roleId}
          onChange={(x) => set('roleId', x)}
          options={roles.map((r) => ({ value: r.id, label: roleLabel(r.name) }))}
          error={err('roleId')}
          hint="Partner Admin manages the partner's users; Partner User works with its companies and devices."
        />
        <SelectField
          label="Account Status"
          required
          name="status"
          value={v.status}
          onChange={(x) => set('status', x as Values['status'])}
          options={[
            { value: 'ACTIVE', label: 'Active' },
            { value: 'DISABLED', label: 'Disabled' },
          ]}
          hint="A disabled user can't sign in."
          error={err('status')}
        />
        <TextField
          label="Partner"
          value={dealer.name ?? dealer.id}
          readOnly
          hint="Set automatically."
        />
      </FormSection>
      <FormSection id="signin" title="Sign-in" icon="key" cols={2}>
        <TextField
          label="Email Address (Login ID)"
          type="email"
          required
          name="email"
          value={v.email}
          onChange={(x) => set('email', x)}
          error={err('email')}
          placeholder="name@company.com"
          hint={`Signs in to the ${APPS.partner.name} with this email.`}
        />
        <TextField
          label="Username"
          name="user_name"
          value={v.userName}
          onChange={(x) => set('userName', x)}
          placeholder="e.g. fharbi"
          hint="Optional short name, shown in lists."
        />
        <TextField
          label={isNew ? 'Password' : 'New Password'}
          type="password"
          required={isNew}
          name="password"
          value={v.password}
          onChange={(x) => set('password', x)}
          error={err('password')}
          hint={isNew ? PASSWORD_HINT : 'Leave empty to keep the current password.'}
        />
        <TextField
          label="Confirm Password"
          type="password"
          required={isNew || !!v.password}
          name="confirm_password"
          value={v.confirm}
          onChange={(x) => set('confirm', x)}
          error={err('confirm')}
        />
      </FormSection>
      <FormSection id="contact" title="Contact & Address" icon="phone" cols={2}>
        <TextField
          label="Contact Number"
          type="tel"
          name="mobile"
          value={v.mobile}
          onChange={(x) => set('mobile', x)}
          error={err('mobile')}
          placeholder="e.g. +971 50 123 4567"
        />
        {PROFILE.map((f) => (
          <TextField
            key={f.key}
            label={f.label}
            name={f.key}
            value={v.profile[f.key]}
            onChange={(x) => setProfile(f.key, x)}
          />
        ))}
      </FormSection>
    </Drawer>
  );
}
