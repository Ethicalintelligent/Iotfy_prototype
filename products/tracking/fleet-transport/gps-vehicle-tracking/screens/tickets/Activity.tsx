// Ticket Activity History (15–16 Dec 2026, Heeba's request) for the Ticket Details popup: an audit trail
// built only from the ticket's own saved history (gps.ticket_events through useTicketData), newest
// first. Since 16 Dec 2026 (brief "Action Comments") comments and files are activity too: Add Comment
// (rich text and files) at the top, each entry's own comment (ticket_events.comment) and files
// (ticket_attachments.event_id) under it. Email / Live Chat are separate tables, so nothing of those
// shows here. The previous status of a
// status change is worked out by replaying the ticket's earlier entries (the stored text holds only the
// new status); the previous / new value of an edited field is the one the edit stored.
import { useRef, useState, type ReactNode } from 'react';
import { useT } from '@iotify/ui';
import { FilePicks, useFilePicks } from './ActionDialog';
import { Formatted, RichTextArea, plainText } from './RichText';
import { sentence, shortId, size } from './format';
import { NS, authorText, historyText } from './locales';
import { RIcon, whenLong } from './ref-ui';
import { TkIcon } from './icons';
import { eventsOf } from './Conversation';
import type { Ticket, TicketAction, TicketData } from './useTicketData';
import type { TicketAttachmentsRow, TicketEventsRow } from '@iotify/data';

type Kind =
  | 'created'
  | 'status'
  | 'priority'
  | 'edited'
  | 'resolved'
  | 'closed'
  | 'reopened'
  | 'visit'
  | 'comment'
  | 'attachment';
interface Activity {
  id: string;
  kind: Kind;
  icon: string;
  /** Previous → new value (status, priority or a field). */
  from?: string;
  to?: string;
  /** Which field changed (Ticket details updated). */
  field?: string;
  /** A note, reason or other detail written with the change. */
  note?: string;
  /** Comment written with the action (or the comment itself, rich text). */
  comment?: string;
  author: string;
  at?: string;
}

/** Status changes (incl. resolve, close, reopen): one compact line "Status changed to X". */
const STATUS_KINDS: Kind[] = ['status', 'resolved', 'closed', 'reopened'];

const FIELD_KEY: Record<string, string> = {
  Subject: 'subject',
  Vehicle: 'vehicle',
  Priority: 'priority',
  Category: 'category',
  Description: 'description',
};

/** The ticket's history entries as activity records, oldest first (status replayed on the way). */
function activities(events: TicketEventsRow[]): Activity[] {
  const out: Activity[] = [];
  let status = 'Open';
  for (const e of events) {
    const base = {
      id: e.id,
      author: e.author,
      at: e.created_at,
      comment: (e as TicketEventsRow & { comment?: string | null }).comment ?? undefined,
    };
    let m: RegExpExecArray | null;
    if (e.kind === 'Created') {
      status = 'Open';
      out.push({
        ...base,
        kind: 'created',
        icon: 'plus',
        note: e.body !== 'Ticket created' ? historyText(e.body) : undefined,
      });
    } else if (e.kind === 'Status') {
      const to = /^Status changed (?:from .+ )?to (.+)$/.exec(e.body)?.[1] ?? '';
      // Not a real transition (same status as before): no activity (16 Dec 2026, Heeba).
      if (to && to === status) continue;
      out.push({
        ...base,
        kind: 'status',
        icon: 'refresh',
        from: status,
        to: to || undefined,
        note: to ? undefined : historyText(e.body),
      });
      if (to) status = to;
    } else if (e.kind === 'Resolved') {
      const note = /^Resolved: ([\s\S]*)$/.exec(e.body)?.[1] ?? e.body;
      out.push({
        ...base,
        kind: 'resolved',
        icon: 'checkCircle',
        from: status,
        to: 'Resolved',
        note,
      });
      status = 'Resolved';
    } else if (e.kind === 'Closed') {
      out.push({
        ...base,
        kind: 'closed',
        icon: 's_closed',
        from: status,
        to: 'Closed',
        note: e.body === 'Ticket closed' ? undefined : historyText(e.body),
      });
      status = 'Closed';
    } else if (e.kind === 'Reopened') {
      const note = /^Reopened: ([\s\S]*)$/.exec(e.body)?.[1] ?? e.body;
      out.push({ ...base, kind: 'reopened', icon: 'rotate', from: status, to: 'Open', note });
      status = 'Open';
    } else if (e.kind === 'Visit') {
      out.push({
        ...base,
        kind: 'visit',
        icon: 'calendar',
        from: /^Visit scheduled/.test(e.body) ? status : undefined,
        to: /^Visit scheduled/.test(e.body) ? 'Visit Scheduled' : undefined,
        note: historyText(e.body),
      });
      status = 'Visit Scheduled';
    } else if (e.kind === 'Edited') {
      m =
        /^(Subject|Vehicle|Priority|Category|Description) changed from "([\s\S]*)" to "([\s\S]*)"$/.exec(
          e.body,
        );
      if (m && m[1] === 'Priority')
        out.push({ ...base, kind: 'priority', icon: 'flag', from: m[2], to: m[3] });
      else if (m)
        out.push({
          ...base,
          kind: 'edited',
          icon: 'edit',
          field: FIELD_KEY[m[1]!],
          from: m[2],
          to: m[3],
        });
      else out.push({ ...base, kind: 'edited', icon: 'edit', note: historyText(e.body) });
    }
    else if (e.kind === 'Comment') {
      // A files-only comment keeps its stored placeholder text out of the card.
      const files = /^(Files attached|تم إرفاق ملفات)$/.test(e.body);
      out.push({ ...base, kind: 'comment', icon: 'msg', comment: files ? undefined : e.body });
    } else if (e.kind === 'Attachment') {
      out.push({ ...base, kind: 'attachment', icon: 'clip', note: e.body.replace(/^Attached\s+/, '') });
    }
    // Assigned / Escalated: hidden by useTicketData.
  }
  return out;
}

/** Files of one entry: linked by event_id; an older single "Attached x" entry by its file name. */
function filesOf(a: Activity, files: TicketAttachmentsRow[]) {
  const linked = files.filter((f) => (f as TicketAttachmentsRow & { event_id?: string | null }).event_id === a.id);
  if (linked.length || a.kind !== 'attachment') return linked;
  return files.filter(
    (f) => f.file_name === a.note && !(f as TicketAttachmentsRow & { event_id?: string | null }).event_id,
  ).slice(0, 1);
}

/** Open a stored file in a new tab (the data URL as a blob, so the browser shows PDFs and pictures). */
function openFile(f: TicketAttachmentsRow) {
  fetch(f.data_url)
    .then((r) => r.blob())
    .then((b) => {
      const url = URL.createObjectURL(b);
      window.open(url, '_blank', 'noopener');
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    })
    .catch(() => window.open(f.data_url, '_blank', 'noopener'));
}

/** Add Comment: rich text, files, Submit comment (one submit at a time). */
function AddComment({
  ticket: t,
  apply,
  toast,
}: {
  ticket: Ticket;
  apply: (a: TicketAction) => Promise<unknown>;
  toast: (text: string, isError?: boolean) => void;
}) {
  const tx = useT(NS);
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [key, setKey] = useState(0);
  const files = useFilePicks();
  const sending = useRef(false);
  const submit = () => {
    if (sending.current) return;
    const v = text.trim();
    if (!plainText(v).trim() && !files.ready.length) return setError(tx('refuse.emptyComment'));
    if (files.reading) return setError(tx('axn.wait'));
    if (files.bad) return setError(tx('axn.removeBad'));
    setError(null);
    sending.current = true;
    setBusy(true);
    apply({ kind: 'comment', id: t.id, text: v, extra: { files: files.ready } }).then(
      () => {
        sending.current = false;
        setBusy(false);
        setText('');
        files.clear();
        setKey((k) => k + 1);
        toast(tx('axn.added', { id: shortId(t.id) }));
      },
      (msg: unknown) => {
        sending.current = false;
        setBusy(false);
        setError(String(msg));
      },
    );
  };
  return (
    <div className="tr-act__add">
      <label className="tr-act__addhead" htmlFor={`ax-add-${t.id}`}>
        <RIcon name="msg" size={13} />
        {tx('axn.addComment')}
      </label>
      <RichTextArea
        key={key}
        id={`ax-add-${t.id}`}
        value={text}
        onChange={(v) => {
          setText(v);
          if (error) setError(null);
        }}
        maxLength={4000}
        label={tx('axn.addComment')}
        placeholder={tx('axn.commentPh')}
        className="tr-act__rt"
        onKeyDown={(e) => {
          if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) submit();
        }}
      />
      <div className="tr-act__addfoot">
        <FilePicks state={files} disabled={busy} compact />
        <button
          type="button"
          className="tr-btn tr-act__submit"
          disabled={busy || files.reading}
          aria-busy={busy}
          onClick={submit}
        >
          <RIcon name="send" size={13} />
          {busy ? tx('axn.sending') : tx('axn.submitComment')}
        </button>
      </div>
      {error && (
        <p className="tr-act__err" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

export function ActivityHistory({
  data,
  ticket: t,
  apply,
  toast,
  headTools,
}: {
  data: TicketData;
  ticket: Ticket;
  /** Change status, in the heading (16 Dec 2026, Heeba). */
  headTools?: ReactNode;
  apply?: (a: TicketAction) => Promise<unknown>;
  toast?: (text: string, isError?: boolean) => void;
}) {
  const tx = useT(NS);
  const tfiles = data.attachments.filter((f) => f.ticket_id === t.id);
  // Newest first by default; Oldest first on request (16 Dec 2026, Heeba).
  const [oldest, setOldest] = useState(false);
  const all = activities(eventsOf(data, t.id));
  const list = oldest ? all : [...all].reverse();
  const value = (a: Activity, v?: string) =>
    !v
      ? '—'
      : a.kind === 'edited' &&
          (a.field === 'subject' || a.field === 'description' || a.field === 'vehicle')
        ? v
        : sentence(v);
  return (
    <section className="tr-act" aria-label={tx('act.title')}>
      <h3 className="tr-act__head">
        <span className="tr-act__hico">
          <RIcon name="clock" size={13} />
        </span>
        {tx('act.title')}
        {list.length > 0 && <span className="tr-act__count">{list.length}</span>}
        {headTools && <span className="tr-act__tools">{headTools}</span>}
        {list.length > 1 && (
          // 16 Dec 2026, Heeba: one icon button that switches the order (the current order in its tooltip).
          <button
            type="button"
            className={`tr-act__sortbtn${oldest ? ' is-oldest' : ''}`}
            title={`${tx(oldest ? 'act.oldest' : 'act.newest')} · ${tx('act.sort')}`}
            aria-label={`${tx('act.sort')}: ${tx(oldest ? 'act.oldest' : 'act.newest')}`}
            onClick={() => setOldest((o) => !o)}
          >
            <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M7 4v16M3 16l4 4 4-4" className="is-down" />
              <path d="M17 20V4M13 8l4-4 4 4" className="is-up" />
            </svg>
          </button>
        )}
      </h3>
      {/* 20 Dec 2026 (Service Desk brief #7): the heading above stays fixed; only this part scrolls */}
      <div className="tr-act__scroll">
      {apply && toast && t.can.comment && <AddComment ticket={t} apply={apply} toast={toast} />}
      {list.length === 0 ? (
        <p className="tr-act__empty">{tx('act.empty')}</p>
      ) : (
        <ol className="tr-act__list">
          {list.map((a) => {
            const fl = filesOf(a, tfiles);
            // 20 Dec 2026 (brief #8): the user's own entries vs other people's (side, tint, name);
            // a status change reads "Status changed to X" on the header line (no previous status).
            const self = a.author === data.user;
            const isStatus = STATUS_KINDS.includes(a.kind) && !!a.to;
            return (
            <li key={a.id} className={`tr-act__item is-${a.kind}${self ? ' is-self' : ' is-other'}`}>
              <span className="tr-act__dot" aria-hidden="true">
                <RIcon name={a.icon} size={12} />
              </span>
              <div className="tr-act__card">
                <div className="tr-act__top">
                  {/* 21 Dec 2026, Heeba: who first (sent / received arrow + name), then what happened; the
                      time on the right of the header (the footer line is gone) */}
                  <span className="tr-act__line">
                    <span className="tr-act__by" title={self ? tx('act.sent') : tx('act.received')}>
                      <svg viewBox="0 0 24 24" width="11" height="11" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        {self ? <path d="M7 17 17 7M9 7h8v8" /> : <path d="M17 7 7 17M15 17H7V9" />}
                      </svg>
                      <b className="tr-act__who">{self ? tx('common.you') : authorText(a.author)}</b>
                      <span className="tr-act__sep" aria-hidden="true">·</span>
                    </span>
                    {isStatus ? (
                      <>
                        <span className="tr-act__title">{tx('act.statusTo')}</span>
                        <span className="tr-act__val is-to" dir="auto">{value(a, a.to)}</span>
                      </>
                    ) : (
                      <>
                        <b className="tr-act__title">{tx(`act.${a.kind}`)}</b>
                        {a.field && <span className="tr-act__field">{tx(`info.${a.field}`)}</span>}
                        {(a.from || a.to) && (
                          <span className="tr-act__change">
                            <span className="tr-act__val is-from" dir="auto">{value(a, a.from)}</span>
                            <span className="tr-act__arrow" aria-label={tx('act.to')}>→</span>
                            <span className="tr-act__val is-to" dir="auto">{value(a, a.to)}</span>
                          </span>
                        )}
                      </>
                    )}
                  </span>
                  <time className="tr-act__when" title={whenLong(a.at)}>
                    <RIcon name="clock" size={11} />
                    {whenLong(a.at)}
                  </time>
                </div>
                {a.note && a.kind !== 'attachment' && (
                  <div className="tr-act__note ef-rt" dir="auto">
                    {a.kind === 'reopened' && <span>{tx('act.reason')}: </span>}
                    <Formatted text={a.note} />
                  </div>
                )}
                {a.comment && (
                  <div className={`tr-act__comment ef-rt${a.kind === 'comment' ? ' is-own' : ''}`} dir="auto">
                    {a.kind !== 'comment' && <span className="tr-act__clabel">{tx('act.commentLabel')}</span>}
                    <Formatted text={a.comment} />
                  </div>
                )}
                {fl.length > 0 && (
                  <ul className="tr-act__files" aria-label={tx('act.files')}>
                    {fl.map((f) => (
                      <li key={f.id}>
                        <button
                          type="button"
                          className="tr-act__file"
                          title={tx('act.open', { name: f.file_name })}
                          onClick={() => openFile(f)}
                        >
                          <RIcon name="file" size={13} />
                          <span dir="auto">{f.file_name}</span>
                          <small>{size(f.size_bytes)}</small>
                        </button>
                        <a
                          className="tr-act__dl"
                          href={f.data_url}
                          download={f.file_name}
                          title={tx('act.download', { name: f.file_name })}
                          aria-label={tx('act.download', { name: f.file_name })}
                        >
                          <TkIcon name="download" size={13} />
                        </a>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </li>
            );
          })}
        </ol>
      )}
      </div>
    </section>
  );
}
