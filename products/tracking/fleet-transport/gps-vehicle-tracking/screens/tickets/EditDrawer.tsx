// Edit ticket (14 Dec 2026, Heeba's request): the Edit button on Ticket Details opens this side panel with
// the Create form's UI (same drawer, grid, labels and boxes). Since 16 Dec 2026 (Heeba: "one global save
// at the end of the form as usual") the footer has Cancel and Save; since 17 Dec (Heeba) every field is
// locked with its own Edit (pencil) that unlocks it (several may be open; × puts the field back);
// Save shows each changed field with its previous and new value, a comment and files (ActionDialog),
// and writes all changes in one transaction after Confirm: one history entry per field ("Priority
// changed from "High" to "Critical""), the comment and files on the first.
import { useEffect, useState } from 'react';
import { useT } from '@iotify/ui';
import { Portal } from './dialogs';
import { ActionConfirm } from './ActionDialog';
import { Formatted, RichTextArea } from './RichText';
import { PRIORITIES, categoriesOf, sentence, shortId } from './format';
import { NS } from './locales';
import { Dropdown, RIcon } from './ref-ui';
import type { ActionExtra, EditableField, Ticket, TicketAction, TicketData } from './useTicketData';

/** The English field names used in the history line. */
const FIELD_EN: Record<EditableField, string> = {
  subject: 'Subject',
  asset_id: 'Vehicle',
  priority: 'Priority',
  category: 'Category',
  description: 'Description',
};
/** The Create form's order: Plate number | Category | Priority, then Subject and Message (full width). */
const FIELDS: EditableField[] = ['asset_id', 'category', 'priority', 'subject', 'description'];
const clip = (v: string, n = 80) => (v.length > n ? `${v.slice(0, n - 1)}…` : v);

export function EditDrawer({
  data,
  ticket: t,
  apply,
  toast,
  onClose,
}: {
  data: TicketData;
  ticket: Ticket;
  apply: (a: TicketAction) => Promise<{ id?: string }>;
  toast: (text: string, isError?: boolean) => void;
  onClose: () => void;
}) {
  const tx = useT(NS);
  const raw = (f: EditableField) => String((f === 'asset_id' ? t.asset_id : t[f]) ?? '');
  const start = () => Object.fromEntries(FIELDS.map((f) => [f, raw(f)])) as Record<EditableField, string>;
  const [form, setForm] = useState(start);
  const [open, setOpen] = useState<Set<EditableField>>(new Set());
  const unlock = (f: EditableField) => setOpen((o) => new Set(o).add(f));
  const relock = (f: EditableField) => {
    setOpen((o) => {
      const n = new Set(o);
      n.delete(f);
      return n;
    });
    setForm((x) => ({ ...x, [f]: raw(f) }));
    if (bad === f) {
      setBad(null);
      setError(null);
    }
  };
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [bad, setBad] = useState<EditableField | null>(null);

  const changed = FIELDS.filter((f) => form[f].trim() !== raw(f).trim());

  // Esc: the confirmation first (it handles its own), then the panel.
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || busy || confirm || e.defaultPrevented) return;
      onClose();
    };
    document.addEventListener('keydown', key);
    return () => document.removeEventListener('keydown', key);
  }, [confirm, busy, onClose]);

  const plateOf = (id: string) => data.vehicles.find((v) => v.id === id)?.plate ?? id;
  const shown = (f: EditableField, v: string) =>
    !v ? '' : f === 'asset_id' ? plateOf(v) : f === 'priority' || f === 'category' ? sentence(v) : v;
  const label = (f: EditableField) =>
    tx(
      {
        subject: 'drawer.subject',
        asset_id: 'drawer.plate',
        priority: 'drawer.priority',
        category: 'drawer.category',
        description: 'drawer.message',
      }[f],
    );
  const required = (f: EditableField) => f !== 'description';
  const set = (f: EditableField, v: string) => {
    setForm((x) => ({ ...x, [f]: v }));
    if (bad === f) {
      setBad(null);
      setError(null);
    }
  };

  const save = () => {
    const missing = FIELDS.find((f) => required(f) && !form[f].trim());
    if (missing) {
      setBad(missing);
      return setError(tx('edit.required', { field: label(missing) }));
    }
    if (!changed.length) return;
    setError(null);
    setConfirm(true);
  };
  const commit = (extra: ActionExtra) => {
    // The history lines are stored in English, like every other entry (translated when shown).
    const en = (f: EditableField, v: string) => (f === 'asset_id' ? (v ? plateOf(v) : '') : v);
    const changes = changed.map((f) => ({
      field: f,
      value: form[f],
      note: `${FIELD_EN[f]} changed from "${clip(en(f, raw(f).trim())) || '—'}" to "${clip(en(f, form[f].trim())) || '—'}"`,
    }));
    setBusy(true);
    return apply({ kind: 'fields', id: t.id, changes, extra }).then(
      () => {
        setBusy(false);
        setConfirm(false);
        toast(tx('edit.savedAll', { id: shortId(t.id), n: changes.length }));
        onClose();
      },
      (msg: string) => {
        setBusy(false);
        throw msg;
      },
    );
  };

  return (
    <Portal>
      <div className="tr-drawer__scrim" onClick={busy ? undefined : onClose} />
      <div className="tr-drawer tr-editdrawer" role="dialog" aria-modal="true" aria-label={tx('edit.title', { id: shortId(t.id) })}>
        <div className="tr-drawer__head">
          <span className="tr-drawer__icon">
            <RIcon name="edit" size={18} />
          </span>
          <div style={{ minWidth: 0 }}>
            <div className="tr-drawer__title">{tx('edit.title', { id: shortId(t.id) })}</div>
            <div className="tr-drawer__sub">{tx('edit.sub')}</div>
          </div>
          <button type="button" className="tr-x" aria-label={tx('common.close')} onClick={onClose}>
            <RIcon name="x" size={14} />
          </button>
        </div>
        <div className="tr-drawer__body">
          <section className="tr-sec">
            <div className="tr-sec__head">
              <RIcon name="info" size={16} />
              {tx('drawer.details')}
            </div>
            <div className="tr-fgrid">
              {FIELDS.map((f) => {
                const value = form[f];
                const wide = f === 'subject' || f === 'description';
                const on = open.has(f);
                return (
                  <div
                    key={f}
                    className={`tr-field tr-ef2${wide ? ' is-wide' : ''}${on ? ' is-editing' : ''}${bad === f ? ' is-bad' : ''}`}
                  >
                    <span className="tr-field__label">
                      {label(f)}
                      {required(f) && <em> *</em>}
                      <button
                        type="button"
                        className={`tr-ef__edit${on ? ' is-on' : ''}`}
                        disabled={busy}
                        title={on ? tx('edit.undoField', { field: label(f) }) : tx('edit.editField', { field: label(f) })}
                        aria-label={on ? tx('edit.undoField', { field: label(f) }) : tx('edit.editField', { field: label(f) })}
                        onClick={() => (on ? relock(f) : unlock(f))}
                      >
                        <RIcon name={on ? 'x' : 'edit'} size={13} />
                      </button>
                    </span>
                    {f === 'subject' && (
                      <input
                        maxLength={120}
                        readOnly={!on}
                        autoFocus={on}
                        value={value}
                        aria-label={label(f)}
                        onChange={(e) => set(f, e.target.value)}
                      />
                    )}
                    {f === 'description' &&
                      (on ? (
                        <RichTextArea maxLength={2000} autoFocus value={value} label={label(f)} onChange={(v) => set(f, v)} />
                      ) : (
                        <div className="tr-ef__rt ef-rt" dir="auto" aria-label={label(f)}>
                          {value ? <Formatted text={value} /> : null}
                        </div>
                      ))}
                    {(f === 'asset_id' || f === 'priority' || f === 'category') && (
                      <Dropdown
                        value={value}
                        label={label(f)}
                        placeholder={tx('common.select')}
                        disabled={!on}
                        options={
                          f === 'asset_id'
                            ? data.vehicles.some((v) => v.id === value) || !value
                              ? data.vehicles.map((v) => ({ value: v.id, label: v.plate }))
                              : [{ value, label: t.plate }, ...data.vehicles.map((v) => ({ value: v.id, label: v.plate }))]
                            : (f === 'priority' ? PRIORITIES : categoriesOf(t.feature)).map((v) => ({
                                value: v,
                                label: sentence(v),
                              }))
                        }
                        onChange={(v) => set(f, v)}
                      />
                    )}
                  </div>
                );
              })}
            </div>
            {error && !confirm && (
              <p className="tr-ef__err" role="alert">
                {error}
              </p>
            )}
          </section>
        </div>
        <div className="tr-drawer__foot">
          <button type="button" className="tr-btn tr-btn--ghost tr-btn--lg" disabled={busy} onClick={onClose}>
            {tx('common.cancel')}
          </button>
          <button
            type="button"
            className="tr-btn tr-btn--lg"
            disabled={busy || !changed.length}
            title={changed.length ? undefined : tx('edit.noChanges')}
            onClick={save}
          >
            {tx('common.save')}
          </button>
        </div>
      </div>
      {confirm && (
        <ActionConfirm
          title={tx('edit.confirmTitle')}
          text={tx('edit.confirmAll', { count: changed.length })}
          changes={changed.map((f) => ({ field: label(f), from: shown(f, raw(f)), to: shown(f, form[f].trim()) }))}
          onConfirm={(_c, extra) => commit(extra)}
          onClose={() => {
            if (busy) return;
            setConfirm(false);
          }}
        />
      )}
    </Portal>
  );
}
