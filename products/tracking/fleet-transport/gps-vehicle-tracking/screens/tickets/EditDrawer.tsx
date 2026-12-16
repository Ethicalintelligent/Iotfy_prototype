// Edit ticket (14 Dec 2026, Heeba's request): the Edit button on the conversation heading opens this
// side panel with the Create form's UI (same drawer, grid, labels and boxes), every box locked. Each field has its own Edit: only that field opens, with Save
// and Cancel; Save shows the field, its previous and its new value, and writes only after Confirm. The
// change goes into the ticket history ("Priority changed from "High" to "Critical"").
import { useEffect, useState } from 'react';
import { useT } from '@iotify/ui';
import { FieldConfirm, Portal } from './dialogs';
import { CATEGORIES, PRIORITIES, sentence, shortId } from './format';
import { NS } from './locales';
import { Dropdown, RIcon } from './ref-ui';
import type { EditableField, Ticket, TicketAction, TicketData } from './useTicketData';

type Edit = { field: EditableField; value: string } | null;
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
  const [edit, setEdit] = useState<Edit>(null);
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Esc: the confirmation first, then the field being edited, then the panel.
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || busy) return;
      if (confirm) setConfirm(false);
      else if (edit) setEdit(null);
      else onClose();
    };
    document.addEventListener('keydown', key);
    return () => document.removeEventListener('keydown', key);
  }, [confirm, edit, busy, onClose]);

  const plateOf = (id: string) => data.vehicles.find((v) => v.id === id)?.plate ?? id;
  const raw = (f: EditableField) => String((f === 'asset_id' ? t.asset_id : t[f]) ?? '');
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

  const save = () => {
    if (!edit) return;
    const v = edit.value.trim();
    if (required(edit.field) && !v) return setError(tx('edit.required', { field: label(edit.field) }));
    if (v === raw(edit.field).trim()) return setEdit(null);
    setError(null);
    setConfirm(true);
  };
  const commit = () => {
    if (!edit || busy) return;
    const f = edit.field;
    // The history line is stored in English, like every other entry (translated when shown).
    const en = (v: string) => (f === 'asset_id' ? (v ? plateOf(v) : '') : v);
    const note = `${FIELD_EN[f]} changed from "${clip(en(raw(f).trim())) || '—'}" to "${clip(en(edit.value.trim())) || '—'}"`;
    setBusy(true);
    apply({ kind: 'field', id: t.id, field: f, value: edit.value, note }).then(
      () => {
        setBusy(false);
        setConfirm(false);
        setEdit(null);
        toast(tx('edit.saved', { field: label(f), id: shortId(t.id) }));
      },
      (msg: string) => {
        setBusy(false);
        setError(msg);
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
                const on = edit?.field === f;
                const value = on ? edit.value : raw(f);
                const set = (v: string) => setEdit({ field: f, value: v });
                const wide = f === 'subject' || f === 'description';
                return (
                  <div key={f} className={`tr-field tr-ef2${wide ? ' is-wide' : ''}${on ? ' is-editing' : ''}`}>
                    <span className="tr-field__label">
                      {label(f)}
                      {required(f) && <em> *</em>}
                      {!on && (
                        <button
                          type="button"
                          className="tr-ef__edit"
                          disabled={!!edit}
                          title={tx('edit.editField', { field: label(f) })}
                          aria-label={tx('edit.editField', { field: label(f) })}
                          onClick={() => {
                            setError(null);
                            setEdit({ field: f, value: raw(f) });
                          }}
                        >
                          <RIcon name="edit" size={13} />
                        </button>
                      )}
                    </span>
                    {f === 'subject' && (
                      <input
                        maxLength={120}
                        autoFocus={on}
                        readOnly={!on}
                        value={value}
                        aria-label={label(f)}
                        onChange={(e) => set(e.target.value)}
                        onKeyDown={(e) => on && e.key === 'Enter' && save()}
                      />
                    )}
                    {f === 'description' && (
                      <textarea
                        maxLength={2000}
                        autoFocus={on}
                        readOnly={!on}
                        value={value}
                        aria-label={label(f)}
                        onChange={(e) => set(e.target.value)}
                      />
                    )}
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
                            : (f === 'priority' ? PRIORITIES : CATEGORIES).map((v) => ({
                                value: v,
                                label: sentence(v),
                              }))
                        }
                        onChange={set}
                      />
                    )}
                    {on && (
                      <>
                        {error && !confirm && (
                          <span className="tr-ef__err" role="alert">
                            {error}
                          </span>
                        )}
                        <div className="tr-ef__btns">
                          <button
                            type="button"
                            className="tr-btn tr-btn--ghost tr-btn--sm"
                            onClick={() => {
                              setEdit(null);
                              setError(null);
                            }}
                          >
                            {tx('common.cancel')}
                          </button>
                          <button type="button" className="tr-btn tr-btn--sm" onClick={save}>
                            {tx('common.save')}
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        </div>
        <div className="tr-drawer__foot">
          <button type="button" className="tr-btn tr-btn--ghost tr-btn--lg" disabled={busy} onClick={onClose}>
            {tx('common.close')}
          </button>
        </div>
      </div>
      {confirm && edit && (
        <FieldConfirm
          field={label(edit.field)}
          from={shown(edit.field, raw(edit.field))}
          to={shown(edit.field, edit.value.trim())}
          busy={busy}
          error={error}
          onConfirm={commit}
          onClose={() => {
            if (busy) return;
            setConfirm(false);
            setError(null);
          }}
        />
      )}
    </Portal>
  );
}
