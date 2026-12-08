// Add / Edit Partner: ONE form for both, in a right-hand Drawer with the same sections in the same
// order (Partner, Contact, Address, Business Information; fields.ts). Add also asks for the
// Partner Admin's sign-in, and saves the partner, its admin and the log rows in one transaction,
// so the new partner can sign in at once (no second dialog). Edit saves only the changed fields.
// Everything goes to the partner activity log in the same save.
import { useState } from 'react';
import { Button, Drawer, FormSection, Note, TextField } from '@iotify/ui';
import {
  useAppUser,
  useDealers,
  useNextIds,
  useRoles,
  useSaveBatch,
  type AppUserRow,
  type DealersRow,
  type UserProfilesRow,
} from '@iotify/data';
import { APPS, DEMO_PASSWORD_HASH, userEmail } from '@iotify/auth';
import { FieldInputs, nextId } from '@iotify/app-kit';
import { usePartnerLog, type LogEntry } from './activity';
import { INFO_GROUPS, fieldLabel, partnerProblems } from './fields';
import { roleLabel } from './PartnerUserForm';

const ADMIN_ROLE = 'Dealer Admin';
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Log entries for an edit: one for a status change, one listing the other changed fields. */
function editEntries(before: DealersRow, changes: Partial<DealersRow>): LogEntry[] {
  const changed = (Object.keys(changes) as (keyof DealersRow)[]).filter((k) => k !== 'id');
  const out: LogEntry[] = [];
  if (changed.includes('status'))
    out.push({
      action: 'Partner status changed',
      description: `${before.status ?? '—'} → ${changes.status ?? '—'}`,
      ref_table: 'dealers',
      ref_id: before.id,
    });
  const other = changed.filter((k) => k !== 'status');
  if (other.length)
    out.push({
      action: 'Partner information updated',
      description: `Changed: ${other.map(fieldLabel).join(', ')}`,
      ref_table: 'dealers',
      ref_id: before.id,
    });
  return out;
}

export function PartnerFormDrawer({
  dealer,
  onClose,
  onSaved,
}: {
  /** The partner to edit; none = Add Partner. */
  dealer?: DealersRow;
  onClose: () => void;
  onSaved?: (id: string) => void;
}) {
  const isNew = !dealer;
  const dealers = useDealers();
  const users = useAppUser();
  const roles = useRoles();
  const nextIds = useNextIds();
  const batch = useSaveBatch();
  const log = usePartnerLog();
  const [row, setRow] = useState<Partial<DealersRow>>(
    dealer ?? { status: 'Active', reseller_type: 'Reseller' },
  );
  const [adminName, setAdminName] = useState('');
  const [adminEmail, setAdminEmail] = useState('');
  const [error, setError] = useState<string | null>(null);
  // Any change clears the last "Not saved" message; Save checks again.
  const set = (k: keyof DealersRow, v: unknown) => {
    setError(null);
    setRow((r) => ({ ...r, [k]: v }));
  };

  // Only what was changed is saved (Edit); everything filled in (Add).
  const changes = Object.fromEntries(
    Object.entries(row).filter(
      ([k, v]) => isNew || String(dealer[k as keyof DealersRow] ?? '') !== String(v ?? ''),
    ),
  ) as Partial<DealersRow>;
  if (changes.account_manager_id != null)
    changes.account_manager_id = Number(changes.account_manager_id);
  const dirty = isNew || Object.keys(changes).length > 0;

  const problems = () => {
    const out = partnerProblems(isNew ? { name: '', ...row } : changes);
    // One partner per name (case and spaces ignored): no duplicate partner records.
    const nameKey = String(row.name ?? '').trim().toLowerCase();
    const sameName = nameKey
      ? (dealers.data ?? []).find(
          (d) => d.id !== dealer?.id && String(d.name ?? '').trim().toLowerCase() === nameKey,
        )
      : undefined;
    if (sameName)
      out.push(
        `A partner named “${sameName.name}” already exists (${sameName.code ?? sameName.id}). Use another name.`,
      );
    if (isNew) {
      const login = adminEmail.trim().toLowerCase();
      if (!adminName.trim()) out.push('Fill in the Partner Admin’s name.');
      if (!EMAIL.test(login)) out.push('Fill in a valid Login ID (email) for the Partner Admin.');
      const taken = (users.data ?? []).find((u) => userEmail(u).toLowerCase() === login);
      if (taken) out.push(`${login} is already used by ${taken.name}. Use another Login ID.`);
      if (!roles.data?.some((r) => r.name === ADMIN_ROLE))
        out.push(`The ${ADMIN_ROLE} role is missing in Roles & Permissions.`);
    }
    return out;
  };

  const save = async () => {
    setError(null);
    const p = problems();
    if (p.length) return setError(p.join(' '));
    try {
      if (!isNew) {
        await batch.mutateAsync({
          updates: [{ table: 'dealers', rows: [{ ...changes, id: dealer.id }] }],
          upserts: [
            { table: 'partner_activity', rows: log(dealer.id, editEntries(dealer, changes)) },
          ],
        });
        onSaved?.(dealer.id);
        return onClose();
      }
      const id = nextId('DL', dealers.data ?? []);
      const [userId] = await nextIds('app_user');
      const admin: AppUserRow = {
        id: userId,
        public_id: crypto.randomUUID(),
        name: adminName.trim(),
        email: adminEmail.trim().toLowerCase(),
        user_type: 'DEALER',
        dealer_id: id,
        role_id: roles.data!.find((r) => r.name === ADMIN_ROLE)!.id,
        password_hash: DEMO_PASSWORD_HASH,
      };
      // The Partner Admin's profile, written the same way as Partner Users > Add (PartnerUserForm).
      const [first = '', ...rest] = admin.name!.split(' ');
      const profile: Partial<UserProfilesRow> = {
        user_id: userId,
        first_name: first,
        last_name: rest.join(' ') || null,
        active: true,
        updated_at: new Date().toISOString(),
      };
      // The partner code is given by the database (core.dealers_code_seq).
      await batch.mutateAsync({
        upserts: [
          { table: 'dealers', rows: [{ ...changes, id }] },
          { table: 'app_user', rows: [admin] },
          { table: 'user_profiles', rows: [profile] },
          {
            table: 'partner_activity',
            rows: log(id, [
              { action: 'Partner created', ref_table: 'dealers', ref_id: id },
              {
                action: 'Partner user created',
                description: `${admin.name} (${admin.email}) · ${roleLabel(ADMIN_ROLE)}`,
                ref_table: 'app_user',
                ref_id: String(userId),
              },
            ]),
          },
        ],
      });
      onSaved?.(id);
      onClose();
    } catch (e) {
      setError((e as Error).message);
    }
  };

  const busy = batch.isPending;
  return (
    <Drawer
      open
      onClose={onClose}
      icon={isNew ? 'plus' : 'edit'}
      title={isNew ? 'Add Partner' : `Edit Partner · ${dealer.name ?? dealer.id}`}
      subtitle={
        isNew
          ? 'Partner details and its first sign-in. The Partner Code is given automatically.'
          : `Partner Code ${dealer.code ?? '—'}`
      }
      steps={[
        ...INFO_GROUPS.map((g) => ({ key: g.key, label: g.title })),
        ...(isNew ? [{ key: 'signin', label: 'Partner Admin' }] : []),
      ]}
      notice={
        error && (
          <Note tone="red" role="alert">
            <b>Not saved.</b> {error}
          </Note>
        )
      }
      footer={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button variant="primary" disabled={busy || !dirty} onClick={() => void save()}>
            {busy ? 'Saving…' : isNew ? 'Add Partner' : 'Save'}
          </Button>
        </>
      }
    >
      {INFO_GROUPS.map((g) => (
        <FormSection
          key={g.key}
          id={g.key}
          title={g.hint ? `${g.title} (${g.hint.replace('.', '').toLowerCase()})` : g.title}
          icon={g.icon}
          cols={1}
        >
          <FieldInputs
            fields={g.fields.filter((f) => !(isNew && f.key === 'code'))}
            get={(k) => row[k]}
            set={set}
            readOnly={false}
          />
        </FormSection>
      ))}
      {isNew && (
        <FormSection id="signin" title="Partner Admin (sign-in)" icon="key" cols={2}>
          <TextField
            label="Admin Name"
            required
            value={adminName}
            onChange={(v) => {
              setError(null);
              setAdminName(v);
            }}
          />
          <TextField
            label="Login ID (email)"
            type="email"
            required
            value={adminEmail}
            onChange={(v) => {
              setError(null);
              setAdminEmail(v);
            }}
            hint={`Signs in to the ${APPS.partner.name} with this email. Demo: any password works.`}
          />
        </FormSection>
      )}
    </Drawer>
  );
}
