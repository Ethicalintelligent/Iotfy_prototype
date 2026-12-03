// Product Ownership: Product / Sales / Technical Owner, each a searchable combo box over the
// product contacts (core.product_contacts, migration 014). Existing platform-admin users are
// offered too: choosing one creates (once) a contact linked to that user, so no extra application
// user is ever made. "+" adds a new contact (Name, Role); an existing person is offered instead
// of a duplicate. The choice itself is part of Edit → Save of the product.
import { useState } from 'react';
import { Button, ComboBoxField, FieldAction, Modal, Note, TextField, useToast } from '@iotify/ui';
import {
  useAppUser,
  useProductContacts,
  useSaveRecord,
  type NodesRow,
  type ProductContactsRow,
} from '@iotify/data';
import { nextId, type RecordEdit } from '@iotify/app-kit';

const ROLES: [keyof NodesRow & string, string][] = [
  ['product_owner_id', 'Product Owner'],
  ['sales_owner_id', 'Sales Owner'],
  ['technical_owner_id', 'Technical Owner'],
];

/** Contacts and not-yet-linked platform-admin users, as combo box choices. */
export function useOwnerChoices() {
  const contacts = useProductContacts();
  const users = useAppUser({ user_type: 'SUPER_ADMIN' });
  const linked = new Set((contacts.data ?? []).map((c) => c.app_user_id).filter((x) => x != null));
  const options = [
    ...(contacts.data ?? [])
      .slice()
      .sort((a, b) => a.name.localeCompare(b.name))
      .map((c) => ({ value: c.id, label: c.name, detail: c.role ?? undefined })),
    ...(users.data ?? [])
      .filter((u) => u.id != null && !linked.has(u.id))
      .map((u) => ({ value: `U:${u.id}`, label: u.name, detail: 'User account' })),
  ];
  const nameOf = (id: unknown) => {
    const c = contacts.data?.find((x) => x.id === id);
    return c ? c.name : null;
  };
  return { contacts, users, options, nameOf };
}

export function OwnersSection({ edit }: { edit: RecordEdit<NodesRow> }) {
  const { contacts, users, options, nameOf } = useOwnerChoices();
  /** The contact's role, unless it only repeats the name. */
  const roleOf = (id: unknown) => {
    const c = contacts.data?.find((x) => x.id === id);
    return c?.role && c.role !== c.name ? c.role : null;
  };
  const save = useSaveRecord();
  const toast = useToast();
  const [adding, setAdding] = useState<{ key: keyof NodesRow & string; label: string } | null>(
    null,
  );
  const [name, setName] = useState('');
  const [role, setRole] = useState('');
  const [error, setError] = useState<string | null>(null);

  /** Sets an owner; a user choice first becomes (or reuses) a linked contact. */
  const choose = (key: keyof NodesRow & string, v: string, done?: () => void) => {
    if (!v.startsWith('U:')) {
      edit.set(key, (v || null) as never);
      done?.();
      return;
    }
    const u = users.data?.find((x) => String(x.id) === v.slice(2));
    if (!u) return;
    const id = `PC-U${u.id}`;
    save.mutate(
      'product_contacts',
      { id, name: u.name, role: 'Platform admin', app_user_id: u.id } as ProductContactsRow,
      {
        onError: (e) => toast({ type: 'error', title: 'Not saved', desc: e.message }),
        onSuccess: () => {
          edit.set(key, id as never);
          done?.();
        },
      },
    );
  };

  const typed = name.trim().toLowerCase();
  const existing = typed ? options.find((o) => o.label.trim().toLowerCase() === typed) : undefined;
  const close = () => {
    setAdding(null);
    setName('');
    setRole('');
    setError(null);
  };
  const addContact = () => {
    if (!adding) return;
    if (!name.trim()) return setError('Enter a name.');
    const id = nextId('PC', contacts.data ?? []) || 'PC1';
    save.mutate(
      'product_contacts',
      { id, name: name.trim(), role: role.trim() || null } as ProductContactsRow,
      {
        onError: (e) => setError(e.message),
        onSuccess: () => {
          edit.set(adding.key, id as never);
          toast({ type: 'add', title: `${name.trim()} added` });
          close();
        },
      },
    );
  };

  return (
    <section className="ak-section">
      <h3 className="ak-sechead">Product Ownership</h3>
      <div className="ak-grid3">
        {ROLES.map(([key, label]) =>
          edit.readOnly ? (
            <div key={key} className="ak-kvitem">
              <span className="ui-muted">{label}</span>
              <span>
                {nameOf(edit.value(key)) ?? <span className="ui-muted">Unassigned</span>}
                {roleOf(edit.value(key)) && (
                  <span className="ui-muted"> · {roleOf(edit.value(key))}</span>
                )}
              </span>
            </div>
          ) : (
            <ComboBoxField
              key={key}
              label={label}
              value={(edit.value(key) as string | null) ?? ''}
              placeholder="Unassigned"
              clearable
              options={options}
              onChange={(v) => choose(key, v)}
              action={<FieldAction onClick={() => setAdding({ key, label })}>New</FieldAction>}
            />
          ),
        )}
      </div>
      <Modal
        open={!!adding}
        onClose={close}
        title={`New ${adding?.label ?? 'owner'}`}
        maxWidth={420}
        footer={
          <>
            <Button onClick={close}>Cancel</Button>
            <Button variant="primary" disabled={save.isPending || !!existing} onClick={addContact}>
              Save
            </Button>
          </>
        }
      >
        <div className="ak-section">
          <TextField label="Name" required value={name} onChange={setName} />
          <TextField
            label="Role"
            value={role}
            placeholder="e.g. Product Manager"
            onChange={setRole}
          />
          {existing && adding && (
            <Note tone="amber">
              <b>{existing.label}</b> already exists{existing.detail ? ` (${existing.detail})` : ''}
              .{' '}
              <Button size="sm" onClick={() => choose(adding.key, existing.value, close)}>
                Use existing
              </Button>
            </Note>
          )}
          {error && (
            <Note tone="red" role="alert">
              <b>Not saved.</b> {error}
            </Note>
          )}
        </div>
      </Modal>
    </section>
  );
}
