// The selected ticket in the approved design (IT-0082): conversation (middle) and details (right).
// Live data and actions only: the ticket's history (useTicketData events) as messages, comments and
// attachments through apply(), status / assign / resolve / reopen / edit / delete as before.
import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { AGENTS, PRIORITY, ROLE_TEXT, isActive, left, ms, sentence, shortId, size } from './format';
import { Dropdown, Kv, RIcon, StatusPill, whenLong, whenShort } from './ref-ui';
import type { Ticket, TicketAction, TicketData } from './useTicketData';
import type { TicketEventsRow, TicketAttachmentsRow } from '@iotify/data';

const MAX_FILE = 1048576;
type Apply = (a: TicketAction) => Promise<{ id?: string }>;

/** Is this history entry new for the user (by someone else, after they last marked all as read)? */
/** Unread: by someone else, after both the user's "Mark all as read" and their last opening of the ticket. */
export function isUnreadEvent(e: TicketEventsRow, data: TicketData) {
  const opened = data.readAt[e.ticket_id];
  const since = Math.max(
    data.seenAt ? Date.parse(data.seenAt) : 0,
    opened ? Date.parse(opened) : 0,
  );
  if (e.author === data.user || ms(e.created_at) <= since) return false;
  // The first entry of a ticket the user raised is theirs (shown as "You"), whatever name it was saved under.
  // So is the first assignment recorded with it (a few seconds after the ticket was created).
  if (e.kind === 'Created' || e.kind === 'Assigned') {
    const t = data.tickets.find((x) => x.id === e.ticket_id);
    const own =
      t && (t.reporter === data.user || (t.reporter_id != null && t.reporter_id === data.userId));
    if (own && (e.kind === 'Created' || ms(e.created_at) - ms(t.created_at) < 5000)) return false;
  }
  return true;
}
/** Who made the current assignment and when: the newest assign / escalation / edit that changed
 *  the assignee; tickets from before assignments were recorded at creation say "Set when raised". */
export function assignedBy(t: Ticket, data: TicketData): { by: string; at: string | null } | null {
  if (!t.assignee) return null;
  const e = eventsOf(data, t.id)
    .filter(
      (x) =>
        x.kind === 'Assigned' ||
        (x.kind === 'Escalated' && /assigned to/i.test(x.body ?? '')) ||
        (x.kind === 'Edited' && /assignee to /i.test(x.body ?? '')),
    )
    .pop();
  if (!e) return { by: 'Set when raised', at: t.created_at ?? null };
  const by =
    e.author === 'System'
      ? e.kind === 'Escalated'
        ? 'System (SLA escalation)'
        : 'System (automatic)'
      : e.author;
  return { by: by === data.user ? `${by} (You)` : by, at: e.created_at ?? null };
}
export const eventsOf = (data: TicketData, id: string) =>
  data.events.filter((e) => e.ticket_id === id).sort((a, b) => ms(a.created_at) - ms(b.created_at));
/** Last change: the newest history entry, else the row's own times. */
export function lastChange(t: Ticket, data: TicketData) {
  const ev = eventsOf(data, t.id);
  const e = ev[ev.length - 1];
  return {
    at: e?.created_at ?? t.updated_at ?? t.created_at ?? null,
    by: e?.author ?? t.reporter ?? '—',
  };
}

export function Chat({
  data,
  ticket: t,
  apply,
  toast,
  onEdit,
  onDelete,
  onReopen,
  onFollowUp,
}: {
  data: TicketData;
  ticket: Ticket;
  apply: Apply;
  toast: (text: string, isError?: boolean) => void;
  onEdit: (t: Ticket) => void;
  onDelete: (t: Ticket) => void;
  onReopen: (t: Ticket) => void;
  onFollowUp: (t: Ticket) => void;
}) {
  const [reply, setReply] = useState('');
  const [sending, setSending] = useState(false);
  const end = useRef<HTMLDivElement>(null);
  const events = eventsOf(data, t.id);
  const files = data.attachments.filter((f) => f.ticket_id === t.id);
  // The messages that were new when the ticket was opened keep their "new messages" line while it
  // stays open (opening it marks them read).
  const [newIds] = useState(
    () => new Set(events.filter((e) => isUnreadEvent(e, data)).map((e) => e.id)),
  );
  const firstNew = events.find((e) => newIds.has(e.id))?.id;

  useEffect(() => {
    end.current?.scrollIntoView({ block: 'end' });
  }, [t.id, events.length]);

  const run = (action: TicketAction, done: string) =>
    apply(action).then(
      () => toast(done),
      (msg: string) => toast(msg, true),
    );
  const send = () => {
    const text = reply.trim();
    if (!text) return;
    setSending(true);
    apply({ kind: 'comment', id: t.id, text }).then(
      () => {
        setSending(false);
        setReply('');
        toast('Comment added');
      },
      (msg: string) => {
        setSending(false);
        toast(msg, true);
      },
    );
  };
  const attach = (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    if (f.size > MAX_FILE) return toast(`${f.name} is larger than 1 MB`, true);
    const rd = new FileReader();
    rd.onload = () =>
      void run(
        {
          kind: 'attach',
          id: t.id,
          file: { name: f.name, type: f.type, size: f.size, dataUrl: String(rd.result) },
        },
        `${f.name} attached`,
      );
    rd.onerror = () => toast(`${f.name} could not be read`, true);
    rd.readAsDataURL(f);
  };

  const fileOf = (e: TicketEventsRow): TicketAttachmentsRow | undefined => {
    const name = e.body.replace(/^Attached\s+/, '');
    return files.find((f) => f.file_name === name);
  };
  const who = (name: string) => (name === data.user ? 'You' : name);

  return (
    <section className="tr-card tr-chat" aria-label="Conversation">
      <header className="tr-chat__head">
        <div className="tr-chat__titles">
          <span className="tr-chat__subj">{t.subject}</span>
          <span className="tr-chat__type">
            {sentence(t.category)}
            {t.plate && t.plate !== '—' ? ` · ${t.plate}` : ''}
          </span>
        </div>
        {(t.can.edit || t.can.delete) && (
          <div className="tr-chat__acts">
            {t.can.edit && (
              <button
                type="button"
                className="tr-ibtn"
                aria-label="Edit ticket"
                title="Edit ticket"
                onClick={() => onEdit(t)}
              >
                <RIcon name="edit" size={13} />
              </button>
            )}
            {t.can.delete && (
              <button
                type="button"
                className="tr-ibtn is-danger"
                aria-label="Delete ticket"
                title="Delete ticket"
                onClick={() => onDelete(t)}
              >
                <RIcon name="trash" size={13} />
              </button>
            )}
          </div>
        )}
      </header>
      <div className="tr-thread">
        {events.flatMap((e) => {
          const mine = e.author === data.user;
          const isNew = e.id === firstNew;
          const divider = isNew && (
            <div key={`${e.id}-new`} className="tr-new" role="separator">
              {newIds.size === 1 ? '1 new message' : `${newIds.size} new messages`}
            </div>
          );
          if (e.kind === 'Created') {
            return [
              divider,
              <div key={e.id} className={`tr-msg${mine ? ' is-mine' : ''}`}>
                <span className="tr-msg__meta">
                  <b>{who(t.reporter || e.author)}</b> · {whenShort(t.created_at ?? e.created_at)}
                </span>
                <div className="tr-msg__bubble">{t.description || t.subject}</div>
              </div>,
              t.source === 'Alert' && (
                <div key={`${e.id}-alert`} className="tr-sys is-alert">
                  Raised from a {sentence(t.alert_type, true)} alert · {whenShort(t.alert_at)}
                  {t.alert_location ? ` · ${t.alert_location}` : ''}
                  <small>Demo alert</small>
                </div>
              ),
            ];
          }
          if (e.kind === 'Comment' || e.kind === 'Attachment') {
            const f = e.kind === 'Attachment' ? fileOf(e) : undefined;
            return [
              divider,
              <div key={e.id} className={`tr-msg${mine ? ' is-mine' : ''}`}>
                <span className="tr-msg__meta">
                  <b>{who(e.author)}</b> · {whenShort(e.created_at)}
                </span>
                <div className="tr-msg__bubble">
                  {e.kind === 'Comment' && <span>{e.body}</span>}
                  {e.kind === 'Attachment' &&
                    (f ? (
                      <a
                        className="tr-file"
                        href={f.data_url}
                        download={f.file_name}
                        title={`Download ${f.file_name}`}
                      >
                        <span className="tr-file__icon">
                          <RIcon name="file" size={14} />
                        </span>
                        <span>
                          <b>{f.file_name}</b>
                          <small>{size(f.size_bytes)}</small>
                        </span>
                      </a>
                    ) : (
                      <span>{e.body}</span>
                    ))}
                </div>
              </div>,
            ];
          }
          return [
            divider,
            <div key={e.id} className="tr-sys">
              {e.body}
              <small>
                {who(e.author)} · {whenShort(e.created_at)}
              </small>
            </div>,
          ];
        })}
        {t.resolution && !isActive(t) && (
          <div className="tr-sys">
            Resolution: {t.resolution}
            <small>{whenShort(t.resolved_at)}</small>
          </div>
        )}
        <div ref={end} />
      </div>
      {t.status === 'Resolved' && (t.next.includes('Closed') || t.can.reopen) ? (
        <div className="tr-foot">
          <div className="tr-warn" role="note">
            <RIcon name="clock" size={14} />
            <div>
              <b>Awaiting confirmation</b>
              <span>
                This ticket closes automatically {data.settings.auto_close_days} days after it was
                resolved. <b>Auto-closure date: {autoClose(t, data.settings.auto_close_days)}</b>
              </span>
            </div>
          </div>
          <span className="tr-foot__msg">
            The support team has marked this ticket as resolved. Confirm whether the issue has been
            fixed.
          </span>
          <div className="tr-foot__btns">
            {t.can.reopen && (
              <button type="button" className="tr-btn tr-btn--ghost" onClick={() => onReopen(t)}>
                Reopen ticket
              </button>
            )}
            {t.next.includes('Closed') && (
              <button
                type="button"
                className="tr-btn"
                onClick={() =>
                  void run(
                    { kind: 'status', id: t.id, status: 'Closed' },
                    `${shortId(t.id)} is now closed`,
                  )
                }
              >
                Confirm resolution
              </button>
            )}
          </div>
        </div>
      ) : !isActive(t) ? (
        <div className="tr-foot">
          <span className="tr-foot__msg">
            {t.status === 'Closed'
              ? 'This ticket is closed. If the issue returns, reopen it or create a new ticket.'
              : 'This ticket is resolved.'}
          </span>
          <div className="tr-foot__btns">
            {t.can.reopen && (
              <button type="button" className="tr-link" onClick={() => onReopen(t)}>
                Reopen ticket
              </button>
            )}
            {data.can.create && (
              <button type="button" className="tr-link" onClick={() => onFollowUp(t)}>
                Create follow-up ticket
              </button>
            )}
          </div>
        </div>
      ) : t.can.comment ? (
        <div className="tr-compose">
          <textarea
            placeholder="Type your message"
            aria-label="Message"
            maxLength={2000}
            value={reply}
            onChange={(e) => setReply(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) send();
            }}
          />
          {t.can.attach && (
            <label className="tr-attach" title="Attach file (max 1 MB)" aria-label="Attach file">
              <RIcon name="clip" size={15} />
              <input type="file" hidden onChange={attach} />
            </label>
          )}
          <button
            type="button"
            className="tr-send"
            aria-label="Send"
            disabled={!reply.trim() || sending}
            onClick={send}
          >
            <RIcon name="send" size={16} />
          </button>
        </div>
      ) : (
        <div className="tr-foot">
          <span className="tr-foot__msg">{ROLE_TEXT[data.role] ?? ''}</span>
        </div>
      )}
    </section>
  );
}

function autoClose(t: Ticket, days: number) {
  const base = ms(t.resolved_at ?? t.updated_at ?? undefined);
  if (isNaN(base)) return '—';
  return whenLong(new Date(base + days * 86400000).toISOString()).replace(/,.*$/, '');
}

const STEPS = ['Open', 'In Progress', 'Resolved', 'Closed'];

export function Info({
  data,
  ticket: t,
  apply,
  toast,
  onResolve,
}: {
  data: TicketData;
  ticket: Ticket;
  apply: Apply;
  toast: (text: string, isError?: boolean) => void;
  onResolve: (t: Ticket) => void;
}) {
  const run = (action: TicketAction, done: string) =>
    apply(action).then(
      () => toast(done),
      (msg: string) => toast(msg, true),
    );
  const last = lastChange(t, data);
  const asg = assignedBy(t, data);
  const mine = t.reporter_id != null && t.reporter_id === data.userId;
  const at = t.status === 'On Hold' ? 1 : Math.max(0, STEPS.indexOf(t.status ?? 'Open'));
  const pt = PRIORITY[t.priority ?? ''] ?? 'amber';
  const moves = t.next.filter((s) => s !== 'Closed' || t.status !== 'Resolved');
  const LABEL: Record<string, string> = {
    Open: 'Back to open',
    'In Progress': 'Start progress',
    'On Hold': 'Put on hold',
    Resolved: 'Resolve',
    Closed: 'Close',
  };
  return (
    <aside className="tr-card tr-info" aria-label="Ticket details">
      <div className="tr-info__top">
        <Kv label="Ticket ID">{shortId(t.id)}</Kv>
        <StatusPill status={t.status} />
      </div>
      <Kv label="Requested by">
        {t.reporter || '—'}
        {mine ? ' (You)' : ''}
      </Kv>
      {/* Priority, Vehicle and Source on one row (Heeba, 9 Dec 2026) */}
      <div className="tr-grid3">
        <div className="tr-kv">
          <span>Priority</span>
          <b>
            <span className={`tr-prio tone-${pt}`}>{t.priority}</span>
          </b>
        </div>
        <Kv label="Vehicle">{t.plate}</Kv>
        <div className="tr-kv">
          <span>Source</span>
          <b>{t.source === 'Alert' ? `Alert · ${sentence(t.alert_type)}` : 'Manual'}</b>
        </div>
      </div>
      <Kv label="Category">{sentence(t.category)}</Kv>
      <div className="tr-kv">
        <span>Assigned to</span>
        {t.can.assign ? (
          <Dropdown
            value={t.assignee ?? ''}
            label="Assign to"
            placeholder="—"
            options={[
              ...(t.assignee && !AGENTS.includes(t.assignee)
                ? [{ value: t.assignee, label: t.assignee }]
                : []),
              ...AGENTS.map((a) => ({ value: a, label: a })),
            ]}
            onChange={(who) =>
              who !== t.assignee &&
              void run(
                { kind: 'assign', id: t.id, assignee: who },
                `${shortId(t.id)} assigned to ${who}`,
              )
            }
          />
        ) : (
          <b>{t.assignee || '—'}</b>
        )}
      </div>
      {asg && (
        <div className="tr-kv">
          <span>Assigned by</span>
          <b>
            {asg.by}
            {asg.at && <small className="tr-kv__when">{whenLong(asg.at)}</small>}
          </b>
        </div>
      )}
      <div className="tr-kv">
        <span>SLA due</span>
        <b className={t.overdue ? 'is-late' : undefined}>
          {isActive(t) ? `${whenLong(t.due_at)} · ${left(t)}` : '—'}
        </b>
        {(!!t.escalation_level || !!t.reopen_count) && (
          <div className="tr-kv__tags">
            {!!t.escalation_level && (
              <span className="tr-tag">Escalated L{t.escalation_level}</span>
            )}
            {!!t.reopen_count && (
              <span className="tr-tag is-orange">Reopened ×{t.reopen_count}</span>
            )}
          </div>
        )}
      </div>
      <div className="tr-grid2">
        <Kv label="Created by">{t.reporter || '—'}</Kv>
        <Kv label="Created on">{whenLong(t.created_at)}</Kv>
        <Kv label="Last updated by">{last.by}</Kv>
        <Kv label="Last updated on">{whenLong(last.at)}</Kv>
      </div>
      <div className="tr-rule" />
      <div className="tr-steps" aria-label="Progress">
        {STEPS.map((s, i) => (
          <div key={s} className={`tr-step${i < at ? ' is-done' : i === at ? ' is-cur' : ''}`}>
            <div className="tr-step__rail">
              <span className="tr-step__num">{i + 1}</span>
              {i < STEPS.length - 1 && <span className="tr-step__line" />}
            </div>
            <b>{i === 1 && t.status === 'On Hold' ? 'On hold' : sentence(s)}</b>
          </div>
        ))}
      </div>
      {moves.length > 0 && (
        <>
          <div className="tr-rule" />
          <div className="tr-acts">
            <div className="tr-kv">
              <span>Change status</span>
            </div>
            <div className="tr-acts__row">
              {moves.map((s) => (
                <button
                  key={s}
                  type="button"
                  className={`tr-btn${s === 'Resolved' ? '' : ' tr-btn--ghost'}`}
                  onClick={() =>
                    s === 'Resolved'
                      ? onResolve(t)
                      : void run(
                          { kind: 'status', id: t.id, status: s },
                          `${shortId(t.id)} is now ${sentence(s, true)}`,
                        )
                  }
                >
                  {LABEL[s] ?? s}
                </button>
              ))}
            </div>
          </div>
        </>
      )}
    </aside>
  );
}
