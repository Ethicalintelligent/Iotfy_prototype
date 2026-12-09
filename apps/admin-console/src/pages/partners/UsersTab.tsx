// Partner Users: the partner's sign-in accounts (core.app_user, dealer_id = partner, profile in
// gps.user_profiles). Add / Edit open one form (PartnerUserForm); Delete asks first and keeps at
// least one Partner Admin. Every change is written to the partner activity log in the same save.
// The sign-in email is the Login ID. Last Login comes from the partner activity log.
import { useMemo, useState } from 'react';
import { Button, Chip, Modal, Note, Stack, StatusChip, Table, useToast } from '@iotify/ui';
import {
  useRoles,
  useSaveBatch,
  useUserProfiles,
  type AppUserRow,
  type DealersRow,
} from '@iotify/data';
import { APPS, SignInDetailsDialog, userEmail } from '@iotify/auth';
import { shortDateTime } from '../product-tree/stats';
import { usePartnerLog } from './activity';
import { cap } from './CompaniesTab';
import { PARTNER_ROLES, PartnerUserForm, roleLabel } from './PartnerUserForm';
import type { PartnerData } from './data';

const ADMIN_ROLE = PARTNER_ROLES[0].name;

export function UsersTab({ dealer, data }: { dealer: DealersRow; data: PartnerData }) {
  const toast = useToast();
  const allRoles = useRoles();
  const profiles = useUserProfiles();
  const [form, setForm] = useState<AppUserRow | 'new' | null>(null);
  const [details, setDetails] = useState<AppUserRow | null>(null);
  const [removing, setRemoving] = useState<AppUserRow | null>(null);
  const list = data.usersOf(dealer.id);
  const roles = useMemo(
    () =>
      PARTNER_ROLES.map((p) => (allRoles.data ?? []).find((r) => r.name === p.name)).filter(
        (r) => !!r,
      ),
    [allRoles.data],
  );
  const roleName = (u: AppUserRow) => allRoles.data?.find((r) => r.id === u.role_id)?.name ?? '';
  const profileOf = (u: AppUserRow) => profiles.data?.find((p) => p.user_id === u.id);
  // Active Partner Admins only: a disabled admin can't sign in, so it doesn't count for the
  // "keep at least one Partner Admin" rule.
  const admins = list.filter(
    (u) => roleName(u) === ADMIN_ROLE && (u.status ?? 'ACTIVE') === 'ACTIVE',
  );

  const addButton = (primary?: boolean) => (
    <Button
      size="sm"
      variant={primary ? 'primary' : 'default'}
      icon="plus"
      onClick={() => setForm('new')}
    >
      Add Partner User
    </Button>
  );

  return (
    <section className="ak-section">
      <Stack justify="space-between">
        <b style={{ fontSize: 14, marginTop: 8 }}>Partner Users</b>
        {addButton()}
      </Stack>
      <p className="ui-muted" style={{ margin: 0 }}>
        People of this partner who sign in to the {APPS.partner.name}. Their sign-in email is their
        Login ID.
      </p>
      {list.length ? (
        <Table<AppUserRow>
          bare
          label="Partner Users"
          rows={list}
          empty=""
          columns={[
            {
              header: 'Name',
              cell: (u) => (
                <Stack dir="col" gap={2} align="flex-start">
                  <b>{u.name}</b>
                  {u.mobile && <span className="ui-muted">{u.mobile}</span>}
                </Stack>
              ),
            },
            { header: 'Sign-in email', cell: (u) => userEmail(u) },
            {
              header: 'Role',
              cell: (u) => (
                <Chip tone={roleName(u) === ADMIN_ROLE ? 'blue' : 'green'}>
                  {roleLabel(roleName(u)) || 'No role'}
                </Chip>
              ),
            },
            {
              header: 'Account Status',
              cell: (u) => <StatusChip status={cap(u.status ?? 'ACTIVE')} />,
            },
            {
              header: 'Last Login',
              cell: (u) => {
                const t = data.lastLogin(dealer.id, u.id);
                return t ? shortDateTime(t) : <span className="ui-muted">Not recorded yet</span>;
              },
            },
            {
              header: '',
              align: 'right',
              cell: (u) => (
                <Stack gap={8} justify="flex-end">
                  <Button size="sm" data-user={u.id} onClick={() => setDetails(u)}>
                    Sign-in details
                  </Button>
                  <Button size="sm" icon="edit" onClick={() => setForm(u)}>
                    Edit
                  </Button>
                  <Button size="sm" variant="ghost" icon="trash" onClick={() => setRemoving(u)}>
                    Delete
                  </Button>
                </Stack>
              ),
            },
          ]}
        />
      ) : (
        <Note tone="red">
          <Stack justify="space-between" wrap>
            <span>
              No one can sign in for this partner yet. Add a Partner Admin so they can use the
              Partner Portal.
            </span>
            {addButton(true)}
          </Stack>
        </Note>
      )}
      {form && (
        <PartnerUserForm
          key={form === 'new' ? 'new' : form.id}
          dealer={dealer}
          user={form === 'new' ? undefined : form}
          profile={form === 'new' ? undefined : profileOf(form)}
          roles={roles}
          onClose={() => setForm(null)}
          onSaved={(u, added) => {
            setForm(null);
            toast({
              type: added ? 'add' : 'update',
              title: added ? 'Partner user added' : 'Partner user saved',
              desc: added ? `${u.name} can sign in now.` : u.name,
            });
            if (added) setDetails(u);
          }}
        />
      )}
      {details && (
        <SignInDetailsDialog
          level="Dealer"
          account={dealer}
          user={details}
          role={roleLabel(roleName(details))}
          tone={roleName(details) === ADMIN_ROLE ? 'blue' : 'green'}
          onClose={() => setDetails(null)}
        />
      )}
      {removing && (
        <DeleteUserDialog
          dealer={dealer}
          user={removing}
          lastAdmin={
            roleName(removing) === ADMIN_ROLE &&
            (removing.status ?? 'ACTIVE') === 'ACTIVE' &&
            admins.length <= 1
          }
          onClose={() => setRemoving(null)}
          onDeleted={() => {
            toast({ type: 'delete', title: 'Partner user deleted', desc: removing.name });
            setRemoving(null);
          }}
        />
      )}
    </section>
  );
}

/** Delete after confirm, logged in the same save; the last Partner Admin can't be deleted. */
function DeleteUserDialog({
  dealer,
  user,
  lastAdmin,
  onClose,
  onDeleted,
}: {
  dealer: DealersRow;
  user: AppUserRow;
  lastAdmin: boolean;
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
            rows: log(dealer.id, [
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
          <Button onClick={onClose}>{lastAdmin || batch.error ? 'Close' : 'Cancel'}</Button>
          {!lastAdmin && !batch.error && (
            <Button variant="danger" disabled={batch.isPending} onClick={del}>
              {batch.isPending ? 'Deleting…' : 'Delete'}
            </Button>
          )}
        </>
      }
    >
      {lastAdmin ? (
        <Note>
          {user.name} is the only Partner Admin of {dealer.name ?? dealer.id}. Add another Partner
          Admin first, so someone can still manage this partner's users.
        </Note>
      ) : batch.error ? (
        <Note tone="red">
          <b>Can't delete.</b> {batch.error.message}
        </Note>
      ) : (
        <p className="ui-muted" style={{ margin: 0 }}>
          {user.name} ({userEmail(user)}) won't be able to sign in to the {APPS.partner.name} any
          more. This can't be undone.
        </p>
      )}
    </Modal>
  );
}
