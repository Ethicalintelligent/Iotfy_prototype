// The page's pop-ups, with the original's markup: resolve/reopen note, visit, delete confirmation and
// the field-change confirmation of Ticket Details (14 Dec 2026). Rendered on the page body inside the style scope.
import { useState, type FormEvent, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { usePortalRoot } from '../smart-track/kit';
import { TkIcon } from './icons';
import { shortId } from './format';
import type { Ticket, TicketAction } from './useTicketData';
import { useT } from '@iotify/ui';
import { NS } from './locales';

type Apply = (action: TicketAction) => Promise<{ id?: string }>;

export function Portal({ children }: { children: ReactNode }) {
  const root = usePortalRoot();
  return root ? createPortal(children, root) : null;
}

/** The page's dialog frame: head with title and close, error banner, Cancel + the given buttons. */
function TkModal({
  title,
  small,
  error,
  foot,
  onClose,
  onSubmit,
  children,
}: {
  title: string;
  small?: boolean;
  error: string | null;
  foot?: ReactNode;
  onClose: () => void;
  onSubmit?: (e: FormEvent<HTMLFormElement>) => void;
  children: ReactNode;
}) {
  const t = useT(NS);
  return (
    <Portal>
      <div
        className={`td-modal tk-modal${small ? ' tk-modal--sm' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-label={title}
      >
        <div className="td-modal__scrim" onClick={onClose} />
        <form
          className="td-modal__panel tk-form"
          id="m-form"
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            onSubmit?.(e);
          }}
        >
          <div className="tk-modal__head">
            <span className="td-badge td-badge--solid tone-brand">
              <TkIcon name="ticket" />
            </span>
            <h2>{title}</h2>
            <button
              type="button"
              className="td-icon-btn td-icon-btn--sm td-modal__close"
              aria-label={t('common.close')}
              onClick={onClose}
            >
              <TkIcon name="x" size={15} />
            </button>
          </div>
          <div className="td-modal__body">
            <p className="td-form__banner" id="m-error" hidden={!error}>
              {error}
            </p>
            {children}
          </div>
          <div className="tk-modal__foot">
            <button type="button" className="td-btn td-btn--ghost" onClick={onClose}>
              {t('common.cancel')}
            </button>
            {foot}
          </div>
        </form>
      </div>
    </Portal>
  );
}

/** Resolve (needs a resolution) or reopen (needs a reason). */
export function NoteDialog({
  ticket,
  kind,
  apply,
  onClose,
  onDone,
}: {
  ticket: Ticket;
  kind: 'resolve' | 'reopen';
  apply: Apply;
  onClose: () => void;
  onDone: () => void;
}) {
  const t = useT(NS);
  const resolve = kind === 'resolve';
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const submit = () => {
    const text = note.trim();
    if (!text)
      return setError(resolve ? t('note.resolveNeed') : t('note.reopenNeed'));
    setBusy(true);
    apply(
      resolve
        ? { kind: 'status', id: ticket.id, status: 'Resolved', resolution: text }
        : { kind: 'reopen', id: ticket.id, reason: text },
    ).then(
      () => {
        setBusy(false);
        onDone();
      },
      (msg: string) => {
        setBusy(false);
        setError(msg);
      },
    );
  };
  return (
    <TkModal
      title={t(resolve ? 'note.resolveTitle' : 'note.reopenTitle', { id: shortId(ticket.id) })}
      small
      error={error}
      onClose={onClose}
      onSubmit={submit}
      foot={
        <button type="submit" className="td-btn td-btn--primary" disabled={busy}>
          <TkIcon name={resolve ? 'done' : 'reopen'} size={15} />
          {resolve ? t('note.resolve') : t('note.reopen')}
        </button>
      }
    >
      <label className="td-field">
        <span>
          {resolve ? t('note.resolveQ') : t('note.reopenQ')} <em>*</em>
        </span>
        <textarea
          className="tk-text"
          name="note"
          rows={4}
          autoFocus
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder={resolve ? t('note.resolvePh') : t('note.reopenPh')}
        />
      </label>
    </TkModal>
  );
}

/** Book a field visit (status Visit Scheduled) or reschedule the booked one (14 Dec 2026, Heeba):
 *  date and time required, technician and note optional. */
export function VisitDialog({
  ticket,
  reschedule,
  apply,
  onClose,
  onDone,
}: {
  ticket: Ticket;
  reschedule: boolean;
  apply: Apply;
  onClose: () => void;
  onDone: () => void;
}) {
  const t = useT(NS);
  const local = (d: Date) => {
    const p = (n: number) => (n < 10 ? '0' : '') + n;
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
  };
  const start = () => {
    if (ticket.visit_at) return local(new Date(ticket.visit_at));
    const d = new Date();
    d.setDate(d.getDate() + 1);
    d.setHours(10, 0, 0, 0);
    return local(d);
  };
  const [at, setAt] = useState(start);
  const [tech, setTech] = useState(reschedule ? (ticket.visit_technician ?? '') : '');
  const [note, setNote] = useState(reschedule ? (ticket.visit_note ?? '') : '');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const submit = () => {
    const when = at ? new Date(at) : null;
    if (!when || isNaN(when.getTime())) return setError(t('visit.need'));
    const visit = { at: when.toISOString(), technician: tech, note };
    setBusy(true);
    apply(
      reschedule
        ? { kind: 'visit', id: ticket.id, visit }
        : { kind: 'status', id: ticket.id, status: 'Visit Scheduled', visit },
    ).then(
      () => {
        setBusy(false);
        onDone();
      },
      (msg: string) => {
        setBusy(false);
        setError(msg);
      },
    );
  };
  return (
    <TkModal
      title={t(reschedule ? 'visit.rescheduleTitle' : 'visit.title', { id: shortId(ticket.id) })}
      small
      error={error}
      onClose={onClose}
      onSubmit={submit}
      foot={
        <button type="submit" className="td-btn td-btn--primary" disabled={busy}>
          <TkIcon name="visit" size={15} />
          {reschedule ? t('visit.reschedule') : t('visit.schedule')}
        </button>
      }
    >
      <div className="tk-visit">
      <label className="td-field">
        <span>
          {t('visit.when')} <em>*</em>
        </span>
        <input
          className="tk-text"
          type="datetime-local"
          name="visit_at"
          autoFocus
          value={at}
          onChange={(e) => setAt(e.target.value)}
        />
      </label>
      <label className="td-field">
        <span>{t('visit.technician')}</span>
        <input
          className="tk-text"
          name="visit_technician"
          value={tech}
          onChange={(e) => setTech(e.target.value)}
          placeholder={t('visit.technicianPh')}
        />
      </label>
      <label className="td-field">
        <span>{t('visit.note')}</span>
        <textarea
          className="tk-text"
          name="visit_note"
          rows={3}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder={t('visit.notePh')}
        />
      </label>
      </div>
    </TkModal>
  );
}

export function DeleteConfirm({
  ticket,
  apply,
  onClose,
  onDone,
}: {
  ticket: Ticket;
  apply: Apply;
  onClose: () => void;
  onDone: () => void;
}) {
  const t = useT(NS);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const remove = () => {
    setBusy(true);
    apply({ kind: 'delete', id: ticket.id }).then(
      () => {
        setBusy(false);
        onDone();
      },
      (msg: string) => {
        setBusy(false);
        setError(msg);
      },
    );
  };
  return (
    <Portal>
      <div className="td-modal" role="alertdialog" aria-modal="true" aria-label={t('del.aria')}>
        <div className="td-confirm__scrim" onClick={onClose} />
        <div className="td-confirm__box">
          <div className="td-confirm__head">
            <span className="td-confirm__icon">
              <TkIcon name="trash" size={22} />
            </span>
            <h2>{t('del.title')}</h2>
          </div>
          <p>{t('del.text', { id: shortId(ticket.id), subject: ticket.subject })}</p>
          <p className="td-confirm__error" id="c-error" hidden={!error}>
            {error}
          </p>
          <div className="td-confirm__actions">
            {/* 23 Dec 2026, Heeba: Delete on the left, Cancel on the right (every delete pop-up) */}
            <button
              type="button"
              className="td-btn td-confirm__danger"
              id="c-yes"
              disabled={busy}
              onClick={remove}
            >
              {t('common.delete')}
            </button>
            <button type="button" className="td-btn td-btn--ghost" onClick={onClose}>
              {t('common.cancel')}
            </button>
          </div>
        </div>
      </div>
    </Portal>
  );
}

/** Confirm one field change in Ticket Details (14 Dec 2026, Heeba): the field, its previous and its new
 *  value; Confirm saves (once: the button is off while saving), Cancel keeps the old value. */
export function FieldConfirm({
  field,
  from,
  to,
  busy,
  error,
  onConfirm,
  onClose,
}: {
  field: string;
  from: string;
  to: string;
  busy: boolean;
  error: string | null;
  onConfirm: () => void;
  onClose: () => void;
}) {
  const t = useT(NS);
  return (
    <Portal>
      <div className="td-modal tr-fconfirm" role="alertdialog" aria-modal="true" aria-label={t('edit.confirmTitle')}>
        <div className="td-confirm__scrim" onClick={busy ? undefined : onClose} />
        <div className="td-confirm__box">
          <div className="td-confirm__head">
            <span className="td-confirm__icon">
              <TkIcon name="edit" size={20} />
            </span>
            <h2>{t('edit.confirmTitle')}</h2>
          </div>
          <p>{t('edit.confirmText', { field })}</p>
          <dl className="tr-fconfirm__diff">
            <dt>{t('edit.previous')}</dt>
            <dd className="is-old">{from || '—'}</dd>
            <dt>{t('edit.new')}</dt>
            <dd className="is-new">{to || '—'}</dd>
          </dl>
          <p className="td-confirm__error" hidden={!error} role="alert">
            {error}
          </p>
          <div className="td-confirm__actions">
            <button type="button" className="td-btn td-btn--ghost" disabled={busy} onClick={onClose}>
              {t('common.cancel')}
            </button>
            <button type="button" className="td-btn tr-fconfirm__yes" disabled={busy} onClick={onConfirm}>
              {busy ? t('edit.saving') : t('edit.confirm')}
            </button>
          </div>
        </div>
      </div>
    </Portal>
  );
}
