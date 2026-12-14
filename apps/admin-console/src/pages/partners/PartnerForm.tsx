// Add / Edit Partner: ONE form for both, in a right-hand Drawer with the same sections in the same
// order (Partner, Contact, Address, Business Information; fields.ts). Add also asks for the
// Partner Admin's sign-in, and saves the partner, its admin and the log rows in one transaction,
// so the new partner can sign in at once (no second dialog). Edit saves only the changed fields.
// Everything goes to the partner activity log in the same save.
// Bug sheet 12 Dec 2026: Add asks the Partner Admin's full sign-in details (name, Login ID, contact
// number, password; only the PBKDF2 hash is kept, as in Add Partner User) and writes ONE activity
// row, "Partner created", with the details entered (it wrote "Partner created" with an empty
// description plus "Partner user created", which showed first and as the Last Activity).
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
import { APPS, hashPassword, userEmail } from '@iotify/auth';
import { FieldInputs, nextId } from '@iotify/app-kit';
import { usePartnerLog, type LogEntry } from './activity';
import { INFO_GROUPS, fieldLabel, partnerProblems } from './fields';

const ADMIN_ROLE = 'Dealer Admin';
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE = /^\+?[0-9][0-9 ()-]{6,19}$/;
const MIN_PASSWORD = 8;
const PASSWORD_HINT = `At least ${MIN_PASSWORD} characters, with a letter and a number.`;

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
  const [adminMobile, setAdminMobile] = useState('');
  const [adminPassword, setAdminPassword] = useState('');
  const [adminConfirm, setAdminConfirm] = useState('');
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
      if (adminMobile.trim() && !PHONE.test(adminMobile.trim()))
        out.push(
          'Partner Admin contact number: digits, spaces, + ( ) - only, 7–20 characters.',
        );
      if (!adminPassword) out.push('Set the Partner Admin’s password.');
      else if (
        adminPassword.length < MIN_PASSWORD ||
        !/[A-Za-z]/.test(adminPassword) ||
        !/[0-9]/.test(adminPassword)
      )
        out.push(`Partner Admin password: ${PASSWORD_HINT}`);
      else if (adminConfirm !== adminPassword)
        out.push('The Partner Admin passwords do not match.');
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
      const now = new Date().toISOString();
      const mobile = adminMobile.trim() || null;
      const admin: AppUserRow = {
        id: userId,
        public_id: crypto.randomUUID(),
        name: adminName.trim(),
        email: adminEmail.trim().toLowerCase(),
        user_type: 'DEALER',
        dealer_id: id,
        role_id: roles.data!.find((r) => r.name === ADMIN_ROLE)!.id,
        status: 'ACTIVE',
        mobile,
        password_hash: await hashPassword(adminPassword),
        password_changed_at: now,
      };
      // The Partner Admin's profile, written the same way as Partner Users > Add (PartnerUserForm).
      const [first = '', ...rest] = admin.name!.split(' ');
      const profile: Partial<UserProfilesRow> = {
        user_id: userId,
        first_name: first,
        last_name: rest.join(' ') || null,
        mobile,
        active: true,
        updated_at: now,
      };
      // One activity row for the whole creation, with what was entered.
      const details = [
        changes.name,
        changes.reseller_type,
        changes.contact && `contact ${changes.contact}`,
        `Partner Admin ${admin.name} (${admin.email})`,
      ]
        .filter(Boolean)
        .join(' · ');
      // The partner code is given by the database (core.dealers_code_seq).
      await batch.mutateAsync({
        upserts: [
          { table: 'dealers', rows: [{ ...changes, id }] },
          { table: 'app_user', rows: [admin] },
          { table: 'user_profiles', rows: [profile] },
          {
            table: 'partner_activity',
            rows: log(id, [
              { action: 'Partner created', description: details, ref_table: 'dealers', ref_id: id },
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
            hint={`Signs in to the ${APPS.partner.name} with this email.`}
          />
          <TextField
            label="Contact Number"
            type="tel"
            value={adminMobile}
            placeholder="e.g. +971 50 123 4567"
            onChange={(v) => {
              setError(null);
              setAdminMobile(v);
            }}
          />
          <span />
          <TextField
            label="Password"
            type="password"
            required
            value={adminPassword}
            hint={`${PASSWORD_HINT} Only a secure hash is stored.`}
            onChange={(v) => {
              setError(null);
              setAdminPassword(v);
            }}
          />
          <TextField
            label="Confirm Password"
            type="password"
            required
            value={adminConfirm}
            onChange={(v) => {
              setError(null);
              setAdminConfirm(v);
            }}
          />
        </FormSection>
      )}
    </Drawer>
  );
}
