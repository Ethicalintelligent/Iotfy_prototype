// IT-0036. Manage › User (original `R8` list + `j8` form + `W8` bulk upload). Users are the
// company's core.app_user rows (company_id = company) with their role (core.roles) and the profile
// fields in gps.user_profiles; Suspend is user_profiles.suspended.
// The password is never stored: only its PBKDF2 hash in core.app_user.password_hash (IT-0038,
// modules/password.ts), from the form and from bulk upload. An empty password keeps the hash.
import { useMemo, useState, type FormEvent, type ReactNode } from 'react';
import { useCompany, useNextIds, useRoles, useSaveBatch, useUserProfiles, type Batch } from '@iotify/data';
import { useFleetUsers } from '../../fleet-rows';
import { DEMO_PASSWORD_HASH, useAuth } from '@iotify/auth';
import { Icon } from '../../smart-track/kit';
import { DataGrid, type GridColumn, type GridLayout } from '../grid/DataGrid';
import { PartialImport, type BulkConfig } from '../bulk/BulkUpload';
import { hashPassword } from '../modules/password';
import {
  Banner,
  Confirm,
  Drawer,
  FormSection,
  Fx,
  Pill,
  Select,
  Toast,
  ViewOnly,
  errText,
} from '../ui';

const MIN_PASSWORD = 8;
const PASSWORD_HINT = `Min ${MIN_PASSWORD} chars, uppercase, number & special char`;
function validatePassword(p: string): string | null {
  if (p.length < MIN_PASSWORD) return `At least ${MIN_PASSWORD} characters`;
  if (!/[A-Z]/.test(p)) return 'Must include at least one uppercase letter';
  if (!/[a-z]/.test(p)) return 'Must include at least one lowercase letter';
  if (!/\d/.test(p)) return 'Must include at least one number';
  if (!/[^A-Za-z0-9]/.test(p)) return 'Must include at least one special character';
  return null;
}
const ISO_TO_CALLING: Record<string, { code: string; digits: number }> = {
  IN: { code: '+91', digits: 10 },
  SA: { code: '+966', digits: 9 },
};
const ADMIN = 'Company Admin';
const PROFILE: { key: string; col: string; label: string; placeholder?: string; max: number }[] = [
  { key: 'username', col: 'user_name', label: 'User name', placeholder: 'e.g. areyes', max: 60 },
  {
    key: 'mobile',
    col: 'mobile',
    label: 'Mobile number',
    placeholder: 'e.g. +91 98400 11220',
    max: 30,
  },
  { key: 'pincode', col: 'postal_code', label: 'Postal/PIN code', max: 20 },
  { key: 'addressLine1', col: 'address_line1', label: 'Address line 1', max: 200 },
  { key: 'addressLine2', col: 'address_line2', label: 'Address line 2', max: 200 },
  { key: 'city', col: 'city', label: 'City', max: 100 },
  { key: 'state', col: 'state', label: 'State', max: 100 },
  { key: 'country', col: 'country', label: 'Country', max: 100 },
];

interface UserRow {
  id: string;
  name: string;
  email: string;
  roleId: string;
  admin: boolean;
  suspended: boolean;
  profile: Record<string, string>;
  firstName: string;
  lastName: string;
}

function Switch({
  on,
  onChange,
  label,
}: {
  on: boolean;
  onChange: (v: boolean) => void;
  label: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      className={`ui-switch ${on ? 'is-on' : ''}`}
      onClick={() => onChange(!on)}
    >
      <span className="ui-switch__track">
        <span className="ui-switch__knob" />
      </span>
      <span>{on ? 'Active' : 'Inactive'}</span>
    </button>
  );
}

function Password(props: { value: string; onChange: (v: string) => void; placeholder?: string }) {
  const [show, setShow] = useState(false);
  const label = show ? 'Hide password' : 'Show password';
  return (
    <span className="gp-pwd">
      <input
        type={show ? 'text' : 'password'}
        value={props.value}
        onChange={(e) => props.onChange(e.target.value)}
        maxLength={128}
        autoComplete="new-password"
        placeholder={props.placeholder}
      />
      <button
        type="button"
        className="gp-pwd__eye"
        onClick={() => setShow((s) => !s)}
        aria-label={label}
        title={label}
      >
        <Icon name={show ? 'EyeOff' : 'Eye'} size={16} />
      </button>
    </span>
  );
}

export function UserModule({
  companyId,
  readOnly,
  picker,
  layout,
  onLayout,
}: {
  companyId: string;
  readOnly: boolean;
  picker: ReactNode;
  layout: GridLayout;
  onLayout: (l: GridLayout) => void;
}) {
  const users = useFleetUsers(companyId);
  const profiles = useUserProfiles();
  const roles = useRoles();
  const save = useSaveBatch();
  const nextIds = useNextIds();
  const { user: me } = useAuth();
  const canEdit = !readOnly;
  const companyQ = useCompany({ id: Number(companyId) });
  const isoCode = (companyQ.data?.[0]?.country_code ?? '') as string;
  const countryPrefix = ISO_TO_CALLING[isoCode] ?? null;
  const [editing, setEditing] = useState<UserRow | 'new' | null>(null);
  // IT-0041: the row's View action opens the same form read-only.
  const [viewing, setViewing] = useState(false);
  const [suspending, setSuspending] = useState<UserRow | null>(null);
  const [deleting, setDeleting] = useState<UserRow | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const flash = (t: string) => {
    setToast(t);
    setTimeout(() => setToast((x) => (x === t ? null : x)), 3500);
  };
  const companyRoles = useMemo(
    () => (roles.data ?? []).filter((r) => r.level === 'Company' || r.level === 'User'),
    [roles.data],
  );
  const roleName = useMemo(
    () => new Map((roles.data ?? []).map((r) => [r.id, r.name ?? r.id])),
    [roles.data],
  );
  const rows: UserRow[] = useMemo(() => {
    const P = new Map((profiles.data ?? []).map((p) => [String(p.user_id), p]));
    return (users.data ?? []).map((u) => {
      const p = P.get(u.id);
      const [first = '', ...rest] = (u.name ?? '').split(' ');
      return {
        id: u.id,
        name: u.name ?? '',
        email: u.email ?? '',
        roleId: u.role_id ?? '',
        admin: roleName.get(u.role_id ?? '') === ADMIN,
        suspended: !!p?.suspended,
        firstName: p?.first_name ?? first,
        lastName: p?.last_name ?? rest.join(' '),
        profile: Object.fromEntries(
          PROFILE.map((f) => [
            f.key,
            String((p as Record<string, unknown> | undefined)?.[f.col] ?? ''),
          ]),
        ),
      };
    });
  }, [users.data, profiles.data, roleName]);
  const roleText = (u: UserRow) => (u.admin ? ADMIN : (roleName.get(u.roleId) ?? ''));

  const deleteUser = (u: UserRow) =>
    save.mutate(
      {
        deletes: [
          { table: 'user_profiles', keys: [{ user_id: Number(u.id) }] },
          { table: 'app_user', keys: [{ id: Number(u.id) }] },
        ],
      },
      {
        onSuccess: () => {
          setDeleting(null);
          flash(`User ${u.name} deleted.`);
        },
        onError: () => setDeleting(null),
      },
    );

  const setSuspended = (u: UserRow, on: boolean) =>
    save.mutate(
      {
        upserts: [
          {
            table: 'user_profiles',
            rows: [
              { user_id: Number(u.id), suspended: on, active: !on, updated_at: new Date().toISOString() },
            ],
          },
        ],
      },
      {
        onSuccess: () => {
          setSuspending(null);
          flash(`${u.name} ${on ? 'suspended' : 'reactivated'}.`);
        },
      },
    );

  const columns: GridColumn<UserRow>[] = [
    { key: 'email', label: 'Login e-mail', width: 230, strong: true, value: (u) => u.email },
    { key: 'name', label: 'Full name', width: 190, value: (u) => u.name },
    {
      key: 'role',
      label: 'Role',
      width: 190,
      value: (u) => roleText(u) || 'No role yet',
      render: (u) =>
        !u.admin && !u.roleId ? (
          <span className="td-tag tone-amber">No role yet</span>
        ) : (
          roleText(u)
        ),
    },
    {
      key: 'status',
      label: 'Status',
      width: 130,
      value: (u) => (u.suspended ? 'Suspended' : 'Active'),
      render: (u) => (
        <Pill tone={u.suspended ? 'gray' : 'green'}>{u.suspended ? 'Suspended' : 'Active'}</Pill>
      ),
    },
    {
      key: 'suspend',
      label: 'Suspend',
      width: 120,
      value: (u) => (u.suspended ? 'Inactive' : 'Active'),
      render: (u) =>
        canEdit && u.id !== String(me?.id) ? (
          <Switch
            on={!u.suspended}
            label={`Suspend ${u.name}`}
            onChange={(on) => (on ? setSuspended(u, false) : setSuspending(u))}
          />
        ) : (
          <span className="td-mg__text">{u.suspended ? 'Inactive' : 'Active'}</span>
        ),
    },
  ];

  const bulk: BulkConfig = {
    plural: 'Users',
    noun: 'user',
    partial: true,
    maxRows: 200,
    secret: ['password'],
    columns: [
      { key: 'firstName', label: 'First name', required: true },
      { key: 'lastName', label: 'Last name' },
      {
        key: 'email',
        label: 'Email ID',
        required: true,
        hint: 'The login e-mail; must not belong to another user',
      },
      {
        key: 'password',
        label: 'Password',
        required: true,
        hint: `${PASSWORD_HINT}, not the e-mail address`,
      },
      {
        key: 'role',
        label: 'Role',
        required: true,
        hint: companyRoles.length
          ? `One of: ${companyRoles.map((r) => r.name).join(', ')}`
          : 'A role of the company (the company has none yet: add them in Administration › Roles)',
      },
      {
        key: 'username',
        label: 'User name',
        hint: 'No @ or spaces; must not belong to another user',
      },
      { key: 'mobile', label: 'Mobile number', hint: 'Digits, spaces and + ( ) -' },
      { key: 'pincode', label: 'Postal/PIN code' },
      { key: 'addressLine1', label: 'Address line 1' },
      { key: 'addressLine2', label: 'Address line 2' },
      { key: 'city', label: 'City' },
      { key: 'state', label: 'State' },
      { key: 'country', label: 'Country' },
    ],
    toValues(c, fail) {
      if (!c.firstName) fail('firstName', 'is required');
      if (!/^\S+@\S+\.\S+$/.test(c.email ?? '')) fail('email', 'must be a valid e-mail address');
      else if (rows.some((u) => u.email.toLowerCase() === c.email!.toLowerCase()))
        fail('email', 'belongs to another user');
      const bulkPwdErr = validatePassword(c.password ?? '');
      if (bulkPwdErr) fail('password', bulkPwdErr.toLowerCase());
      else if (c.password === c.email) fail('password', 'must not be the e-mail address');
      const role = companyRoles.find(
        (r) => (r.name ?? '').toLowerCase() === (c.role ?? '').toLowerCase(),
      );
      if (!role)
        fail(
          'role',
          companyRoles.length
            ? `must be one of ${companyRoles.map((r) => r.name).join(', ')}`
            : 'the company has no roles yet',
        );
      if (c.username && /[@\s]/.test(c.username)) fail('username', 'must have no @ or spaces');
      if (c.mobile) {
        if (countryPrefix) {
          const mob = c.mobile.trim();
          const digits = mob.startsWith(countryPrefix.code)
            ? mob.slice(countryPrefix.code.length).replace(/\D/g, '')
            : mob.replace(/\D/g, '');
          if (digits.length !== countryPrefix.digits)
            fail('mobile', `must be ${countryPrefix.code} followed by ${countryPrefix.digits} digits`);
        } else if (!/^[\d\s+()-]+$/.test(c.mobile)) {
          fail('mobile', 'must be digits, spaces and + ( ) -');
        }
      }
      return { ...c, roleId: role?.id ?? '' };
    },
  };

  return (
    <DataGrid
      picker={picker}
      rows={rows}
      rowKey={(u) => u.id}
      rowLabel={(u) => u.name}
      columns={columns}
      plural="Users"
      upload={
        canEdit ? (
          <UsersUpload
            cfg={bulk}
            save={(v) =>
              saveUser(save.mutateAsync, nextIds, companyId, null, v as unknown as UserValues)
            }
            onDone={(n) => flash(`${n} user${n === 1 ? '' : 's'} imported.`)}
          />
        ) : undefined
      }
      searchPlaceholder="Search user..."
      addLabel="Add user"
      onAdd={
        canEdit
          ? () => {
              setViewing(false);
              setEditing('new');
            }
          : undefined
      }
      onView={(u) => {
        setViewing(true);
        setEditing(u);
      }}
      onEdit={
        canEdit
          ? (u) => {
              setViewing(false);
              setEditing(u);
            }
          : undefined
      }
      onDelete={
        canEdit
          ? (u) => {
              if (u.id === String(me?.id)) return;
              setDeleting(u);
            }
          : undefined
      }
      loading={users.isPending || profiles.isPending}
      error={users.error ?? profiles.error}
      onRetry={() => void users.refetch()}
      layout={layout}
      onLayout={onLayout}
    >
      {editing && (
        <ViewOnly title={viewing ? 'View User' : null}>
        <UserForm
          key={`${editing === 'new' ? 'new' : editing.id}:${viewing}`}
          companyId={companyId}
          user={editing === 'new' ? null : editing}
          roles={companyRoles.map((r) => ({ value: r.id, label: r.name ?? r.id }))}
          roleText={editing === 'new' ? '' : roleText(editing)}
          existing={rows}
          countryPrefix={countryPrefix}
          onClose={() => setEditing(null)}
          onSaved={(name, added) => {
            setEditing(null);
            flash(`User ${name} ${added ? 'added' : 'updated'}.`);
          }}
        />
        </ViewOnly>
      )}
      {suspending && (
        <Confirm
          title="Suspend this user?"
          confirmLabel="Suspend"
          busyLabel="Suspending…"
          busy={save.isPending}
          error={save.error ? save.error.message : null}
          message={`${suspending.name} is signed out everywhere and cannot sign in until reactivated.`}
          onCancel={() => {
            setSuspending(null);
            save.reset();
          }}
          onConfirm={() => setSuspended(suspending, true)}
        />
      )}
      {deleting && (
        <Confirm
          title="Delete this user?"
          confirmLabel="Delete"
          busyLabel="Deleting…"
          busy={save.isPending}
          error={save.error ? save.error.message : null}
          message={`${deleting.name} and all their profile data will be permanently removed.`}
          onCancel={() => {
            setDeleting(null);
            save.reset();
          }}
          onConfirm={() => deleteUser(deleting)}
        />
      )}
      {toast && <Toast>{toast}</Toast>}
    </DataGrid>
  );
}

function UsersUpload({
  cfg,
  save,
  onDone,
}: {
  cfg: BulkConfig;
  save: (v: Record<string, unknown>) => Promise<unknown>;
  onDone: (n: number) => void;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        className="td-manage__icon"
        title="Bulk upload users"
        aria-label="Bulk upload users"
        onClick={() => setOpen(true)}
      >
        <Icon name="BulkUpload" size={17} />
      </button>
      {open && (
        <PartialImport
          cfg={cfg}
          save={save}
          onClose={() => setOpen(false)}
          onDone={(n) => {
            setOpen(false);
            onDone(n);
          }}
        />
      )}
    </>
  );
}

interface UserValues {
  firstName: string;
  lastName: string;
  email: string;
  roleId: string;
  [profile: string]: string;
}

/** One transaction: the core.app_user row and its profile (gps.user_profiles). */
async function saveUser(
  run: (b: Batch) => Promise<void>,
  nextIds: (table: 'app_user') => Promise<number[]>,
  companyId: string,
  id: string | null,
  v: UserValues,
) {
  // New users get their id from core.app_user's sequence.
  const uid = id ? Number(id) : (await nextIds('app_user'))[0]!;
  const name = `${v.firstName.trim()} ${(v.lastName ?? '').trim()}`.trim();
  const now = new Date().toISOString();
  const user: Record<string, unknown> = {
    id: uid,
    name,
    role_id: v.roleId || null,
    updated_at: now,
  };
  if (!id)
    Object.assign(user, {
      public_id: crypto.randomUUID(),
      email: v.email.trim(),
      company_id: Number(companyId),
      user_type: 'USER',
    });
  if (v.password) user.password_hash = await hashPassword(v.password);
  else if (!id) user.password_hash = DEMO_PASSWORD_HASH;
  const profile: Record<string, unknown> = {
    user_id: uid,
    first_name: v.firstName.trim(),
    last_name: (v.lastName ?? '').trim() || null,
    updated_at: now,
  };
  PROFILE.forEach((f) => (profile[f.col] = (v[f.key] ?? '').trim() || null));
  await run({
    upserts: id
      ? [{ table: 'user_profiles', rows: [profile] }]
      : [
          { table: 'app_user', rows: [user] },
          { table: 'user_profiles', rows: [profile] },
        ],
    updates: id ? [{ table: 'app_user', rows: [user] }] : [],
  });
  return { id: String(uid), name };
}

function UserForm({
  companyId,
  user,
  roles,
  roleText,
  existing,
  countryPrefix,
  onClose,
  onSaved,
}: {
  companyId: string;
  user: UserRow | null;
  roles: { value: string; label: string }[];
  roleText: string;
  existing: UserRow[];
  countryPrefix: { code: string; digits: number } | null;
  onClose: () => void;
  onSaved: (name: string, added: boolean) => void;
}) {
  const save = useSaveBatch();
  const nextIds = useNextIds();
  const start = {
    firstName: user?.firstName ?? '',
    lastName: user?.lastName ?? '',
    email: user?.email ?? '',
    password: '',
    confirm: '',
    roleId: user?.roleId ?? '',
  };
  const startProfile = user?.profile ?? Object.fromEntries(PROFILE.map((f) => [f.key, '']));
  const [v, setV] = useState(start);
  const [profile, setProfile] = useState<Record<string, string>>(startProfile);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [banner, setBanner] = useState<string | null>(null);
  const admin = !!user?.admin;
  const field = (k: keyof typeof start) => (e: { target: { value: string } }) =>
    setV((x) => ({ ...x, [k]: e.target.value }));
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const err: Record<string, string> = {};
    if (!`${v.firstName.trim()} ${v.lastName.trim()}`.trim()) err.firstName = 'Required';
    if (!admin && !v.roleId) err.roleId = 'Role is required';
    if (!/^\S+@\S+\.\S+$/.test(v.email.trim())) err.email = 'A valid e-mail address';
    else if (!user && existing.some((u) => u.email.toLowerCase() === v.email.trim().toLowerCase()))
      err.email = 'This e-mail already belongs to another user';
    if (!user) {
      const pwdErr = validatePassword(v.password);
      if (pwdErr) err.password = pwdErr;
      if (!v.confirm) err.confirm = 'Required';
      else if (v.confirm !== v.password) err.confirm = 'Passwords do not match';
    } else if (v.password) {
      const pwdErr = validatePassword(v.password);
      if (pwdErr) err.password = pwdErr;
      if (v.confirm !== v.password) err.confirm = 'Passwords do not match';
    }
    const rawMobile = profile.mobile ?? '';
    let cleanMobile = rawMobile;
    if (countryPrefix) {
      const digits = rawMobile.startsWith(countryPrefix.code)
        ? rawMobile.slice(countryPrefix.code.length)
        : rawMobile.replace(/\D/g, '');
      if (!digits) {
        cleanMobile = '';
      } else {
        if (digits.length !== countryPrefix.digits)
          err.mobile = `${countryPrefix.code} followed by ${countryPrefix.digits} digits`;
        cleanMobile = countryPrefix.code + digits;
      }
    }
    setErrors(err);
    setBanner(null);
    if (Object.keys(err).length) return;
    try {
      const res = await saveUser(save.mutateAsync, nextIds, companyId, user?.id ?? null, {
        ...profile,
        mobile: cleanMobile,
        ...v,
      } as UserValues);
      onSaved(res.name, !user);
    } catch (x) {
      setBanner(errText(x));
    }
  };
  return (
    <Drawer
      title={user ? 'Edit User' : 'Add User'}
      subtitle={
        user ? [user.name, roleText].filter(Boolean).join(' · ') : 'Add and configure a portal user'
      }
      icon={user ? 'Pencil' : 'Plus'}
      onClose={onClose}
      onReset={!user ? () => {
        setV(start);
        setProfile(startProfile);
        setErrors({});
        setBanner(null);
      } : undefined}
      submitLabel={user ? 'Save changes' : 'Add user'}
      submitting={save.isPending}
      formId="um-user-form"
    >
      <div className="td-form__scroll">
        <form id="um-user-form" className="td-form" onSubmit={(e) => void submit(e)} noValidate>
          {banner && <Banner>{banner}</Banner>}
          <FormSection title="User Information" icon="Info" cols={3}>
            <Fx label="First name" required error={errors.firstName}>
              <input value={v.firstName} onChange={field('firstName')} maxLength={100} autoFocus />
            </Fx>
            <Fx label="Last name" error={errors.lastName}>
              <input value={v.lastName} onChange={field('lastName')} maxLength={100} />
            </Fx>
            <Fx
              label="Role"
              required={!admin}
              error={errors.roleId}
              hint={admin ? 'Company Admins have every permission; roles do not apply.' : undefined}
            >
              <Select
                value={v.roleId}
                onChange={(r) => setV((x) => ({ ...x, roleId: r }))}
                disabled={admin}
                placeholder={roles.length ? 'Select role...' : 'No roles yet'}
                options={roles}
              />
            </Fx>
            <Fx
              label="Email ID"
              required
              error={errors.email}
              hint={user ? 'The login e-mail cannot be changed.' : undefined}
            >
              <input
                type="email"
                value={v.email}
                onChange={field('email')}
                maxLength={254}
                disabled={!!user}
                autoComplete="off"
              />
            </Fx>
            <Fx label="Password" required={!user} error={errors.password}>
              <Password
                value={v.password}
                onChange={(p) => setV((x) => ({ ...x, password: p }))}
                placeholder={user ? 'Leave empty to keep current' : PASSWORD_HINT}
              />
            </Fx>
            <Fx label="Confirm password" required={!user} error={errors.confirm}>
              <Password
                value={v.confirm}
                onChange={(p) => setV((x) => ({ ...x, confirm: p }))}
                placeholder={user ? 'Leave empty to keep current' : undefined}
              />
            </Fx>
          </FormSection>
          <FormSection title="Profile" icon="UserRound" cols={3}>
            {PROFILE.map((f) => {
              if (f.key === 'mobile') {
                const rawMobile = profile.mobile ?? '';
                if (countryPrefix) {
                  const digits = rawMobile.startsWith(countryPrefix.code)
                    ? rawMobile.slice(countryPrefix.code.length)
                    : rawMobile.replace(/\D/g, '');
                  return (
                    <Fx key={f.key} label={f.label} error={errors[f.key]}>
                      <span className="vm-mobile">
                        <span className="vm-mobile__fixed">{countryPrefix.code}</span>
                        <input
                          type="tel"
                          placeholder={countryPrefix.digits === 10 ? '9876543210' : '512345678'}
                          maxLength={countryPrefix.digits}
                          value={digits}
                          onChange={(e) => {
                            const d = e.target.value.replace(/\D/g, '');
                            setProfile((p) => ({ ...p, mobile: countryPrefix.code + d }));
                          }}
                        />
                      </span>
                    </Fx>
                  );
                }
                return (
                  <Fx key={f.key} label={f.label} error={errors[f.key]}>
                    <input
                      type="tel"
                      placeholder={f.placeholder}
                      maxLength={f.max}
                      value={rawMobile}
                      onChange={(e) => setProfile((p) => ({ ...p, mobile: e.target.value }))}
                    />
                  </Fx>
                );
              }
              return (
                <Fx key={f.key} label={f.label} error={errors[f.key]}>
                  <input
                    placeholder={f.placeholder}
                    maxLength={f.max}
                    value={profile[f.key] ?? ''}
                    onChange={(e) => setProfile((p) => ({ ...p, [f.key]: e.target.value }))}
                  />
                </Fx>
              );
            })}
          </FormSection>
        </form>
      </div>
    </Drawer>
  );
}
