// Comments and files with ticket actions (16 Dec 2026, brief "Ticket Filters, Personal Ticket Views and
// Action Comments", §3): every action (status change, resolve, reopen, priority or another field) opens
// this confirmation with the change, a rich-text comment and attachments; Confirm saves the action, the
// comment and the files in one transaction (useTicketData `extra`), Cancel saves nothing. The same file
// picker serves the Add Comment box of Ticket Activity History.
import { useEffect, useRef, useState, type ChangeEvent, type ReactNode } from 'react';
import { useT } from '@iotify/ui';
import { Portal } from './dialogs';
import { TkIcon } from './icons';
import { RIcon } from './ref-ui';
import { RichTextArea, plainText } from './RichText';
import { size } from './format';
import { NS } from './locales';
import { ACTION_FILES, type ActionExtra, type PickedFile } from './useTicketData';

/** Types the pickers offer (the brief's list; the save also takes CSV / TXT, as older files). */
export const ACCEPT = '.pdf,.doc,.docx,.xls,.xlsx,.jpg,.jpeg,.png';
const TYPE_OK = /\.(pdf|docx?|xlsx?|jpe?g|png)$/i;

export interface Pick {
  key: string;
  name: string;
  size: number;
  type: string;
  /** 0–100 while the file is read in the browser. */
  progress: number;
  file?: PickedFile;
  problem?: string;
}

/** Picked files: type / size / count checks, read progress, ready files for the save. */
export function useFilePicks() {
  const tx = useT(NS);
  const [picks, setPicks] = useState<Pick[]>([]);
  const add = (list: FileList | null) => {
    if (!list) return;
    const room = ACTION_FILES.max - picks.filter((p) => !p.problem).length;
    Array.from(list).forEach((f, i) => {
      const key = `${Date.now().toString(36)}-${i}-${f.name}`;
      const problem = !TYPE_OK.test(f.name)
        ? tx('axn.badType')
        : f.size > ACTION_FILES.maxBytes
          ? tx('axn.tooBig')
          : i >= room
            ? tx('axn.tooMany', { n: ACTION_FILES.max })
            : undefined;
      const pick: Pick = { key, name: f.name, size: f.size, type: f.type, progress: problem ? 0 : 1, problem };
      setPicks((p) => [...p, pick]);
      if (problem) return;
      const set = (patch: Partial<Pick>) =>
        setPicks((p) => p.map((x) => (x.key === key ? { ...x, ...patch } : x)));
      const rd = new FileReader();
      rd.onprogress = (e) => e.lengthComputable && set({ progress: Math.max(1, Math.round((e.loaded / e.total) * 100)) });
      rd.onload = () =>
        set({
          progress: 100,
          file: { name: f.name, type: f.type, size: f.size, dataUrl: String(rd.result) },
        });
      rd.onerror = () => set({ progress: 0, problem: tx('axn.unreadable') });
      rd.readAsDataURL(f);
    });
  };
  return {
    picks,
    add,
    remove: (key: string) => setPicks((p) => p.filter((x) => x.key !== key)),
    clear: () => setPicks([]),
    reading: picks.some((p) => !p.problem && !p.file),
    bad: picks.some((p) => p.problem),
    ready: picks.filter((p) => p.file).map((p) => p.file!),
  };
}

/** "Attach files" button and the picked files: name, size, progress / ready / problem, remove. */
export function FilePicks({
  state,
  disabled,
  compact,
}: {
  state: ReturnType<typeof useFilePicks>;
  disabled?: boolean;
  compact?: boolean;
}) {
  const tx = useT(NS);
  const input = useRef<HTMLInputElement>(null);
  const pick = (e: ChangeEvent<HTMLInputElement>) => {
    state.add(e.target.files);
    e.target.value = '';
  };
  return (
    <div className={`ax-files${compact ? ' is-compact' : ''}`}>
      <div className="ax-files__bar">
        <button
          type="button"
          className="ax-files__btn"
          disabled={disabled}
          onClick={() => input.current?.click()}
        >
          <RIcon name="clip" size={13} />
          {tx('axn.attach')}
        </button>
        <span className="ax-files__hint">{tx('axn.attachHint', { n: ACTION_FILES.max })}</span>
        <input ref={input} type="file" multiple hidden accept={ACCEPT} onChange={pick} />
      </div>
      {state.picks.length > 0 && (
        <ul className="ax-files__list">
          {state.picks.map((p) => (
            <li key={p.key} className={p.problem ? 'is-bad' : p.file ? 'is-ok' : 'is-busy'}>
              <span className="ax-files__ico" aria-hidden="true">
                <RIcon name={p.problem ? 'info' : p.file ? 'check' : 'cloud'} size={12} />
              </span>
              <span className="ax-files__name" title={p.name} dir="auto">
                {p.name}
              </span>
              <span className="ax-files__size">{size(p.size)}</span>
              <span className="ax-files__state" role={p.problem ? 'alert' : undefined}>
                {p.problem ?? (p.file ? tx('axn.ready') : tx('axn.reading', { n: p.progress }))}
              </span>
              {!p.problem && !p.file && (
                <span className="ax-files__prog" aria-hidden="true">
                  <i style={{ width: `${p.progress}%` }} />
                </span>
              )}
              <button
                type="button"
                className="ax-files__x"
                disabled={disabled}
                aria-label={tx('axn.remove', { name: p.name })}
                title={tx('axn.remove', { name: p.name })}
                onClick={() => state.remove(p.key)}
              >
                <RIcon name="x" size={11} />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** The confirmation of one ticket action: what changes, then comment and files. */
export function ActionConfirm({
  title,
  text,
  icon = 'edit',
  field,
  from,
  to,
  changes,
  comment: c = {},
  confirmLabel,
  onConfirm,
  onClose,
}: {
  title: string;
  text: ReactNode;
  icon?: string;
  /** The changed field and its previous / new value (omit for none). */
  field?: string;
  from?: string;
  to?: string;
  /** Several changed fields at once (Edit ticket's one Save). */
  changes?: { field: string; from: string; to: string }[];
  comment?: { required?: boolean; label?: string; placeholder?: string; need?: string };
  confirmLabel?: string;
  /** Saves the action; rejects with Neon's (or the rules') message, shown in the dialog. */
  onConfirm: (comment: string, extra: ActionExtra) => Promise<unknown>;
  onClose: () => void;
}) {
  const tx = useT(NS);
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const files = useFilePicks();
  // One submit at a time (a double click must not save twice).
  const sending = useRef(false);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || busy) return;
      e.preventDefault();
      e.stopPropagation();
      onClose();
    };
    window.addEventListener('keydown', key, true);
    return () => window.removeEventListener('keydown', key, true);
  }, [busy, onClose]);
  const confirm = () => {
    if (sending.current || busy) return;
    const textOf = note.trim();
    if (c.required && !plainText(textOf).trim()) return setError(c.need ?? tx('axn.need'));
    if (files.reading) return setError(tx('axn.wait'));
    if (files.bad) return setError(tx('axn.removeBad'));
    setError(null);
    sending.current = true;
    setBusy(true);
    onConfirm(textOf, { comment: textOf || undefined, files: files.ready }).then(
      () => {
        sending.current = false;
        setBusy(false);
      },
      (msg: unknown) => {
        sending.current = false;
        setBusy(false);
        setError(String(msg));
      },
    );
  };
  return (
    <Portal>
      <div className="td-modal tr-fconfirm ax-dlg" role="alertdialog" aria-modal="true" aria-label={title}>
        <div className="td-confirm__scrim" onClick={busy ? undefined : onClose} />
        <div className="td-confirm__box">
          <div className="td-confirm__head">
            <span className="td-confirm__icon">
              <TkIcon name={icon as never} size={20} />
            </span>
            <h2>{title}</h2>
          </div>
          <p>{text}</p>
          {changes && changes.length > 0 && (
            <ul className="ax-dlg__changes">
              {changes.map((ch) => (
                <li key={ch.field}>
                  <b>{ch.field}</b>
                  <span className="tr-act__change">
                    <span className="tr-act__val is-from" dir="auto">
                      {ch.from || '—'}
                    </span>
                    <span className="tr-act__arrow" aria-label={tx('act.to')}>
                      →
                    </span>
                    <span className="tr-act__val is-to" dir="auto">
                      {ch.to || '—'}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          )}
          {field && (
            <dl className="tr-fconfirm__diff">
              <dt>{tx('axn.action')}</dt>
              <dd className="is-act">{field}</dd>
              <dt>{tx('edit.previous')}</dt>
              <dd className="is-old">{from || '—'}</dd>
              <dt>{tx('edit.new')}</dt>
              <dd className="is-new">{to || '—'}</dd>
            </dl>
          )}
          <label className="ax-dlg__label" htmlFor="ax-comment">
            {c.label ?? tx('axn.comment')}{' '}
            {c.required ? <em>*</em> : <small>{tx('axn.optional')}</small>}
          </label>
          <RichTextArea
            id="ax-comment"
            value={note}
            onChange={setNote}
            maxLength={4000}
            autoFocus
            label={c.label ?? tx('axn.comment')}
            placeholder={c.placeholder ?? tx('axn.placeholder')}
            className="ax-dlg__rt"
          />
          <FilePicks state={files} disabled={busy} />
          <p className="td-confirm__error" hidden={!error} role="alert">
            {error}
          </p>
          <div className="td-confirm__actions">
            <button type="button" className="td-btn td-btn--ghost" disabled={busy} onClick={onClose}>
              {tx('common.cancel')}
            </button>
            <button
              type="button"
              className="td-btn tr-fconfirm__yes"
              disabled={busy || files.reading}
              aria-busy={busy}
              onClick={confirm}
            >
              {busy ? tx('edit.saving') : (confirmLabel ?? tx('edit.confirm'))}
            </button>
          </div>
        </div>
      </div>
    </Portal>
  );
}
