// Users: the partner's own staff who sign in to the Partner Portal (core.app_user, user_type
// DEALER). Partner-flow review, 8 Dec 2026:
// - Only a Partner Admin (role Dealer Admin) adds, edits or deletes; a Partner User sees the list.
// - The last active Partner Admin can't be deleted, demoted or disabled; nobody deletes themselves.
// - Saved like the Admin Console's Partner Users form: email trimmed and lowercased, a
//   gps.user_profiles row, and a core.partner_activity row in the same save.
// - Roles read Partner Admin / Partner User (the database keeps Dealer Admin / Dealer User).
// - A Disabled account can't sign in (@iotify/auth).
import { useState } from 'react';
import {
  Button,
  FieldGrid,
  Modal,
  Note,
  SearchInput,
  SelectField,
  StatusChip,
  Table,
  TextField,
  useToast,
} from '@iotify/ui';
import {
  useAppUser,
  useNextIds,
  useRoles,
  useSaveBatch,
  useUserProfiles,
  type AppUserRow,
  type UserProfilesRow,
} from '@iotify/data';
import { DEMO_PASSWORD_HASH, SignInDetailsDialog, useAuth, userEmail } from '@iotify/auth';
import { Toolbar } from '@iotify/app-kit';
import { PARTNER_ADMIN_ROLE, partnerRoleLabel } from './partnerRoles';
import { usePartnerLog } from './partnerLog';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const STATUS = [
  { value: 'ACTIVE', label: 'Active' },
  { value: 'DISABLED', label: 'Disabled' },
];
const statusLabel = (s: string | null | undefined) => ((s ?? 'ACTIVE') === 'ACTIVE' ? 'Active' : 'Disabled');

export function UsersPage() {
  const auth = useAuth();
  const dealer = auth.account ?? '';
  const users = useAppUser({ dealer_id: dealer, user_type: 'DEALER' }, { enabled: !!dealer });
  const roles = useRoles({ level: 'Dealer' });
  const toast = useToast();
  const [q, setQ] = useState('');
  const [form, setForm] = useState<AppUserRow | 'new' | null>(null);
  const [removing, setRemoving] = useState<AppUserRow | null>(null);
  const [details, setDetails] = useState<AppUserRow | null>(null);

  const roleName = (id: string | null | undefined) =>
    roles.data?.find((r) => r.id === id)?.name ?? '';
  const adminRoleId = roles.data?.find((r) => r.name === PARTNER_ADMIN_ROLE)?.id;
  const isActiveAdmin = (u: Pick<AppUserRow, 'role_id' | 'status'>) =>
    !!adminRoleId && u.role_id === adminRoleId && (u.status ?? 'ACTIVE') === 'ACTIVE';
  const activeAdmins = (users.data ?? []).filter(isActiveAdmin);
  // Only a Partner Admin manages users; support sessions are view-only.
  const canManage = !auth.support && roleName(auth.user?.role_id) === PARTNER_ADMIN_ROLE;

  const needle = q.trim().toLowerCase();
  const rows = (users.data ?? [])
    .filter(
      (u) =>
        !needle ||
        [u.name, userEmail(u), partnerRoleLabel(roleName(u.role_id))]
          .join(' ')
          .toLowerCase()
          .includes(needle),
    )
    .sort((a, b) => String(a.name).localeCompare(String(b.name)));

  return (
    <>
      <Toolbar search={<SearchInput value={q} onChange={setQ} placeholder="Search users" />}>
        {canManage && (
          <Button size="sm" variant="primary" icon="plus" onClick={() => setForm('new')}>
            User
          </Button>
        )}
      </Toolbar>
      {!canManage && !auth.support && (
        <p className="ui-muted ak-hint">
          Only a Partner Admin can add, change or delete users. Ask your Partner Admin.
        </p>
      )}
      <Table<AppUserRow>
        label="Users"
        rows={rows}
        rowKey={(u) => String(u.id)}
        empty={users.isLoading ? 'Loading…' : 'No users yet.'}
        columns={[
          { header: 'Name', cell: (u) => <b>{u.name}</b> },
          { header: 'Email', cell: (u) => userEmail(u) },
          { header: 'Role', cell: (u) => partnerRoleLabel(roleName(u.role_id)) },
          { header: 'Status', cell: (u) => <StatusChip status={statusLabel(u.status)} /> },
          ...(canManage
            ? [
                {
                  header: 'Actions',
                  align: 'right' as const,
                  cell: (u: AppUserRow) => (
                    <span className="ak-actions">
                      <Button size="sm" onClick={() => setDetails(u)}>
                        Sign-in details
                      </Button>
                      <Button size="sm" icon="edit" onClick={() => setForm(u)}>
                        Edit
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        icon="trash"
                        onClick={() => setRemoving(u)}
                      >
                        Delete
                      </Button>
                    </span>
                  ),
                },
              ]
            : []),
        ]}
      />
      {form && (
        <UserForm
          user={form === 'new' ? null : form}
          dealer={dealer}
          roles={(roles.data ?? []).map((r) => ({ value: r.id, label: partnerRoleLabel(r.name) }))}
          adminRoleId={adminRoleId}
          others={(users.data ?? []).filter((u) => form === 'new' || u.id !== form.id)}
          roleName={roleName}
          onClose={() => setForm(null)}
          onSaved={(u, isNew) => {
            setForm(null);
            toast({ type: isNew ? 'add' : 'update', title: isNew ? 'User added' : 'User saved', desc: u.name });
            if (isNew) setDetails(u);
          }}
        />
      )}
      {removing && (
        <DeleteUser
          user={removing}
          blocked={
            removing.id === auth.user?.id
              ? 'You can’t delete your own account. Ask another Partner Admin.'
              : isActiveAdmin(removing) && activeAdmins.length <= 1
                ? `${removing.name} is the only active Partner Admin. Make someone else a Partner Admin first.`
                : null
          }
          onClose={() => setRemoving(null)}
          onDeleted={() => {
            toast({ type: 'delete', title: 'User deleted', desc: removing.name });
            setRemoving(null);
          }}
        />
      )}
      {details && (
        <SignInDetailsDialog
          level="Dealer"
          account={{
            id: dealer,
            name: auth.directory?.dealers.find((d) => d.id === dealer)?.name,
          }}
          user={details}
          role={partnerRoleLabel(roleName(details.role_id))}
          tone={roleName(details.role_id) === PARTNER_ADMIN_ROLE ? 'blue' : 'green'}
          onClose={() => setDetails(null)}
        />
      )}
    </>
  );
}

function UserForm({
  user,
  dealer,
  roles,
  adminRoleId,
  others,
  roleName,
  onClose,
  onSaved,
}: {
  user: AppUserRow | null;
  dealer: string;
  roles: { value: string; label: string }[];
  adminRoleId: string | undefined;
  /** This partner's other users (for the last-admin rule). */
  others: AppUserRow[];
  roleName: (id: string | null | undefined) => string;
  onClose: () => void;
  onSaved: (u: AppUserRow, isNew: boolean) => void;
}) {
  const isNew = !user;
  const profiles = useUserProfiles(user?.id != null ? { user_id: user.id } : undefined, {
    enabled: user?.id != null,
  });
  const everyone = useAppUser();
  const batch = useSaveBatch();
  const nextIds = useNextIds();
  const log = usePartnerLog();
  const profile = profiles.data?.[0];
  const [name, setName] = useState(user?.name ?? '');
  const [email, setEmail] = useState(user ? userEmail(user) : '');
  const [roleId, setRoleId] = useState(
    user?.role_id ?? roles.find((r) => r.value !== adminRoleId)?.value ?? roles[0]?.value ?? '',
  );
  const [status, setStatus] = useState<string>(user?.status ?? 'ACTIVE');
  const [mobile, setMobile] = useState(user?.mobile ?? '');
  const [shown, setShown] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const activeAdmin = (r: string | null | undefined, s: string | null | undefined) =>
    !!adminRoleId && r === adminRoleId && (s ?? 'ACTIVE') === 'ACTIVE';
  const otherAdmins = others.filter((u) => activeAdmin(u.role_id, u.status)).length;
  const login = email.trim().toLowerCase();
  const problems: Record<string, string> = {};
  if (!name.trim()) problems.name = 'Fill in the name.';
  if (!EMAIL.test(login)) problems.email = 'Fill in a valid email address.';
  else {
    // Sign-in emails are unique across all three applications.
    const taken = (everyone.data ?? []).find(
      (u) => u.id !== user?.id && userEmail(u).toLowerCase() === login,
    );
    if (taken) problems.email = `${login} is already used by ${taken.name}.`;
  }
  if (!roleId) problems.role = 'Choose a role.';
  if (user && activeAdmin(user.role_id, user.status) && !activeAdmin(roleId, status) && otherAdmins === 0)
    problems.role = `${user.name} is the only active Partner Admin. Make someone else a Partner Admin first.`;
  const err = (k: string) => (shown ? problems[k] : undefined);

  const save = async () => {
    setShown(true);
    setError(null);
    if (Object.keys(problems).length) return;
    try {
      const id = user?.id ?? (await nextIds('app_user'))[0]!;
      const now = new Date().toISOString();
      const trimmed = name.trim();
      const row: AppUserRow = {
        ...(user ?? {
          public_id: crypto.randomUUID(),
          user_type: 'DEALER' as const,
          dealer_id: dealer,
          company_id: null,
          // Demo: any password works (sign-in ignores it).
          password_hash: DEMO_PASSWORD_HASH,
        }),
        id,
        name: trimmed,
        email: login,
        role_id: roleId,
        status: status as AppUserRow['status'],
        mobile: mobile.trim() || null,
        updated_at: now,
      } as AppUserRow;
      const [first, ...rest] = trimmed.split(/\s+/);
      const prof: Partial<UserProfilesRow> = {
        ...(profile ?? {}),
        user_id: id,
        first_name: profile?.first_name ?? first ?? trimmed,
        last_name: profile?.last_name ?? (rest.join(' ') || null),
        mobile: mobile.trim() || null,
        active: status === 'ACTIVE',
        updated_at: now,
      };
      const changes: string[] = [];
      if (user) {
        if (user.name !== trimmed) changes.push('name');
        if (userEmail(user).toLowerCase() !== login) changes.push('email');
        if (user.role_id !== roleId) changes.push(`role → ${partnerRoleLabel(roleName(roleId))}`);
        if ((user.status ?? 'ACTIVE') !== status)
          changes.push(`status → ${status === 'ACTIVE' ? 'Active' : 'Disabled'}`);
        if ((user.mobile ?? '') !== mobile.trim()) changes.push('mobile');
      }
      await batch.mutateAsync({
        upserts: [
          { table: 'app_user', rows: [row] },
          { table: 'user_profiles', rows: [prof] },
          {
            table: 'partner_activity',
            rows: log([
              isNew
                ? {
                    action: 'Partner user created',
                    description: `${trimmed} (${login}) · ${partnerRoleLabel(roleName(roleId))}`,
                    ref_table: 'app_user',
                    ref_id: String(id),
                  }
                : {
                    action: 'Partner user updated',
                    description: `${trimmed}: ${changes.length ? changes.join(', ') : 'no changes'}`,
                    ref_table: 'app_user',
                    ref_id: String(id),
                  },
            ]),
          },
        ],
      });
      onSaved(row, isNew);
    } catch (e) {
      setError((e as Error).message);
    }
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={isNew ? 'New · User' : `Change · ${user.name}`}
      maxWidth={620}
      footer={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button variant="primary" disabled={batch.isPending} onClick={() => void save()}>
            Save
          </Button>
        </>
      }
    >
      <FieldGrid>
        <TextField label="Name" required value={name} onChange={setName} error={err('name')} />
        <TextField
          label="Email (sign-in)"
          type="email"
          required
          value={email}
          onChange={setEmail}
          error={err('email')}
        />
        <SelectField
          label="Role"
          required
          value={roleId}
          onChange={setRoleId}
          options={roles}
          error={err('role')}
        />
        <SelectField
          label="Account status"
          value={status}
          onChange={setStatus}
          options={STATUS}
          hint="A disabled user can’t sign in."
        />
        <TextField label="Mobile" value={mobile} onChange={setMobile} />
      </FieldGrid>
      {isNew && (
        <p className="ui-muted ak-hint">Demo: any password works for a known email.</p>
      )}
      {error && (
        <Note tone="red" title="Not saved">
          {error}
        </Note>
      )}
    </Modal>
  );
}

function DeleteUser({
  user,
  blocked,
  onClose,
  onDeleted,
}: {
  user: AppUserRow;
  blocked: string | null;
  onClose: () => void;
  onDeleted: () => void;
}) {
  const batch = useSaveBatch();
  const log = usePartnerLog();
  const del = () =>
    batch.mutate(
      {
        upserts: [
          {
            table: 'partner_activity',
            rows: log([
              {
                action: 'Partner user deleted',
                description: `${user.name} (${userEmail(user)})`,
                ref_table: 'app_user',
                ref_id: String(user.id),
              },
            ]),
          },
        ],
        // Its profile (gps.user_profiles) goes with it (ON DELETE CASCADE).
        deletes: [{ table: 'app_user', keys: [{ id: user.id }] }],
      },
      { onSuccess: onDeleted },
    );
  return (
    <Modal
      open
      onClose={onClose}
      title={`Delete ${user.name}?`}
      maxWidth={460}
      footer={
        <>
          <Button onClick={onClose}>{blocked || batch.error ? 'Close' : 'Cancel'}</Button>
          {!blocked && (
            <Button variant="danger" disabled={batch.isPending} onClick={del}>
              Delete
            </Button>
          )}
        </>
      }
    >
      {blocked ? (
        <Note tone="amber" title="Can’t delete">
          {blocked}
        </Note>
      ) : (
        <p>
          {user.name} ({userEmail(user)}) won’t be able to sign in any more. This can’t be undone.
        </p>
      )}
      {batch.error && (
        <Note tone="red" title="Not deleted">
          {(batch.error as Error).message}
        </Note>
      )}
    </Modal>
  );
}
