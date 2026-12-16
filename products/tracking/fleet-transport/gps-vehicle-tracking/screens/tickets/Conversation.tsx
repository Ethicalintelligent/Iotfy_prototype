// The selected ticket in the approved design (IT-0086): conversation (middle) and details (right).
// Live data and actions only: the ticket's history (useTicketData events) as messages, comments and
// attachments through apply(), status / resolve / reopen / delete; Edit opens EditDrawer (14 Dec 2026:
// one Edit per field, confirmed before saving).
import { useEffect, useRef, useState, type ChangeEvent, type ReactNode } from 'react';
import { useT } from '@iotify/ui';
import { PRIORITY, isActive, ms, roleText, sentence, shortId, size } from './format';
import { NS, authorText, historyText, tt } from './locales';
import { Kv, RIcon, StatusPill, useOutside, whenLong, whenShort } from './ref-ui';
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
  onReopen,
  onFollowUp,
  activity,
}: {
  data: TicketData;
  ticket: Ticket;
  apply: Apply;
  toast: (text: string, isError?: boolean) => void;
  onReopen: (t: Ticket) => void;
  onFollowUp: (t: Ticket) => void;
  /** Ticket Details popup (Heeba, 15 Dec 2026): Ticket Activity History in place of the conversation,
   *  no message box; the resolved / closed actions (reopen, confirm, follow-up) stay. */
  activity?: ReactNode;
}) {
  const tx = useT(NS);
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
        toast(tx('toast.commentAdded'));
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
    if (f.size > MAX_FILE) return toast(tx('toast.tooLarge', { name: f.name }), true);
    const rd = new FileReader();
    rd.onload = () =>
      void run(
        {
          kind: 'attach',
          id: t.id,
          file: { name: f.name, type: f.type, size: f.size, dataUrl: String(rd.result) },
        },
        tx('toast.attached', { name: f.name }),
      );
    rd.onerror = () => toast(tx('toast.unreadable', { name: f.name }), true);
    rd.readAsDataURL(f);
  };

  const fileOf = (e: TicketEventsRow): TicketAttachmentsRow | undefined => {
    const name = e.body.replace(/^Attached\s+/, '');
    return files.find((f) => f.file_name === name);
  };
  const who = (name: string) => (name === data.user ? tx('common.you') : authorText(name));

  return (
    <section
      className={`tr-card tr-chat${activity ? ' tr-chat--act' : ''}`}
      aria-label={activity ? tx('act.title') : tx('chat.label')}
    >
      {/* No header (15 Dec 2026, Heeba): subject, category and vehicle are in Ticket Details, whose
          top row now holds Edit and Delete. */}
      {activity ? (
        <div className="tr-thread tr-thread--act">{activity}</div>
      ) : (
        <div className="tr-thread">
          {events.flatMap((e) => {
            const mine = e.author === data.user;
            const isNew = e.id === firstNew;
            const divider = isNew && (
              <div key={`${e.id}-new`} className="tr-new" role="separator">
                {newIds.size === 1
                  ? tx('chat.newMessage')
                  : tx('chat.newMessages', { n: newIds.size })}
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
                // No "Raised from … alert" line (15 Dec 2026, Heeba: unnecessary).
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
                          title={tx('chat.download', { name: f.file_name })}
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
                {historyText(e.body)}
                <small>
                  {who(e.author)} · {whenShort(e.created_at)}
                </small>
              </div>,
            ];
          })}
          {t.resolution && !isActive(t) && (
            <div className="tr-sys">
              {tx('chat.resolution', { text: t.resolution })}
              <small>{whenShort(t.resolved_at)}</small>
            </div>
          )}
          <div ref={end} />
        </div>
      )}
      {t.status === 'Resolved' && (t.next.includes('Closed') || t.can.reopen) ? (
        <div className="tr-foot">
          <div className="tr-warn" role="note">
            <RIcon name="clock" size={14} />
            <div>
              <b>{tx('chat.awaiting')}</b>
              <span>
                {tx('chat.closesAfter', { days: data.settings.auto_close_days })}{' '}
                <b>
                  {tx('chat.autoCloseDate', {
                    date: autoClose(t, data.settings.auto_close_days),
                  })}
                </b>
              </span>
            </div>
          </div>
          <span className="tr-foot__msg">{tx('chat.resolvedMsg')}</span>
          <div className="tr-foot__btns">
            {t.can.reopen && (
              <button type="button" className="tr-btn tr-btn--ghost" onClick={() => onReopen(t)}>
                {tx('chat.reopen')}
              </button>
            )}
            {t.next.includes('Closed') && (
              <button
                type="button"
                className="tr-btn"
                onClick={() =>
                  void run(
                    { kind: 'status', id: t.id, status: 'Closed' },
                    tx('toast.nowClosed', { id: shortId(t.id) }),
                  )
                }
              >
                {tx('chat.confirm')}
              </button>
            )}
          </div>
        </div>
      ) : !isActive(t) ? (
        <div className="tr-foot">
          <span className="tr-foot__msg">
            {t.status === 'Closed' ? tx('chat.closedMsg') : tx('chat.isResolved')}
          </span>
          <div className="tr-foot__btns">
            {t.can.reopen && (
              <button type="button" className="tr-link" onClick={() => onReopen(t)}>
                {tx('chat.reopen')}
              </button>
            )}
            {data.can.create && (
              <button type="button" className="tr-link" onClick={() => onFollowUp(t)}>
                {tx('chat.followUp')}
              </button>
            )}
          </div>
        </div>
      ) : activity ? null : t.can.comment ? (
        <div className="tr-compose">
          <textarea
            placeholder={tx('chat.placeholder')}
            aria-label={tx('chat.message')}
            maxLength={2000}
            value={reply}
            onChange={(e) => setReply(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) send();
            }}
          />
          {t.can.attach && (
            <label
              className="tr-attach"
              title={tx('chat.attach')}
              aria-label={tx('chat.attachAria')}
            >
              <RIcon name="clip" size={15} />
              <input type="file" hidden onChange={attach} />
            </label>
          )}
          <button
            type="button"
            className="tr-send"
            aria-label={tx('chat.send')}
            disabled={!reply.trim() || sending}
            onClick={send}
          >
            <RIcon name="send" size={16} />
          </button>
        </div>
      ) : (
        <div className="tr-foot">
          <span className="tr-foot__msg">{roleText(data.role)}</span>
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

// Ticket Details (14 Dec 2026, Heeba's request): an information header (ID and status, subject,
// vehicle, created by / on, last edited by / on), a horizontal status stepper and the ticket's fields,
// read-only (Edit is on the conversation heading: EditDrawer.tsx, one Edit per field). No SLA rows;
// Assigned To is always EIT Support Team.
/** Status → the s_ icon and colour key of its button. */
const STATUS_KEY: Record<string, string> = {
  Open: 'open',
  'In Progress': 'progress',
  'Awaiting Response': 'await',
  'On Hold': 'hold',
  'Visit Scheduled': 'visit',
  Resolved: 'resolved',
  Closed: 'closed',
};
const STEPS = ['Open', 'In Progress', 'On Hold', 'Resolved', 'Closed'] as const;
/** Statuses shown on the stepper's third step (the step reads the actual status). */
const WAITING = ['On Hold', 'Awaiting Response', 'Visit Scheduled'];
const stepOf = (status?: string | null) =>
  WAITING.includes(status ?? '')
    ? 2
    : Math.max(0, STEPS.indexOf((status ?? 'Open') as (typeof STEPS)[number]));
/** Steps the ticket has really been through (from its history), so a ticket resolved straight from
 *  Open does not show On Hold as done: the order is not a required path. */
function visitedSteps(t: Ticket, data: TicketData): Set<number> {
  const seen = new Set<number>([0, stepOf(t.status)]);
  for (const e of eventsOf(data, t.id)) {
    const m = /^(?:Customer replied: )?[Ss]tatus changed to (.+)$/.exec(e.body ?? '');
    if (m) seen.add(stepOf(m[1]));
    if (e.kind === 'Resolved') seen.add(3);
    if (e.kind === 'Visit') seen.add(2);
    if (e.kind === 'Closed') seen.add(4);
  }
  return seen;
}

export function Info({
  data,
  ticket: t,
  apply,
  toast,
  onResolve,
  onVisit,
  onEdit,
  onDelete,
  onVehicle,
  showDescription = false,
}: {
  data: TicketData;
  ticket: Ticket;
  apply: Apply;
  /** Ticket Details popup (16 Dec 2026, Heeba): the description under the facts, as the popup has no
   *  conversation (where it is the first message); ID and subject are in the popup header. */
  showDescription?: boolean;
  toast: (text: string, isError?: boolean) => void;
  onResolve: (t: Ticket) => void;
  /** Book (or, while Visit Scheduled, reschedule) a field visit (14 Dec 2026). */
  onVisit: (t: Ticket, reschedule: boolean) => void;
  onEdit: (t: Ticket) => void;
  onDelete: (t: Ticket) => void;
  /** The plate opens the vehicle's Grid View popup (15 Dec 2026, Heeba). */
  onVehicle: (vehicleId: string) => void;
}) {
  const tx = useT(NS);
  const run = (action: TicketAction, done: string) =>
    apply(action).then(
      () => toast(done),
      (msg: string) => toast(msg, true),
    );
  const ev = eventsOf(data, t.id);
  const lastEdit = [...ev].reverse().find((e) => e.kind === 'Edited');
  const mine = t.reporter_id != null && t.reporter_id === data.userId;
  const at = stepOf(t.status);
  const visited = visitedSteps(t, data);
  const pt = PRIORITY[t.priority ?? ''] ?? 'amber';
  const moves = t.next.filter((s) => s !== 'Closed' || t.status !== 'Resolved');
  // 15 Dec 2026, Heeba: one "Change status" button with a menu instead of a button per status;
  // Resolve stays its own big button.
  const others = moves.filter((s) => s !== 'Resolved');
  const [menu, setMenu] = useState(false);
  const menuBox = useOutside(menu, () => setMenu(false));
  useEffect(() => setMenu(false), [t.id, t.status]);
  const move = (s: string) => {
    setMenu(false);
    if (s === 'Resolved') onResolve(t);
    else if (s === 'Visit Scheduled') onVisit(t, false);
    else
      void run(
        { kind: 'status', id: t.id, status: s as never },
        tx('toast.nowStatus', { id: shortId(t.id), status: sentence(s, true) }),
      );
  };
  const LABEL: Record<string, string> = {
    Open: tx('info.toOpen'),
    'In Progress': tx('info.toProgress'),
    'Awaiting Response': tx('info.toAwaiting'),
    'On Hold': tx('info.toHold'),
    'Visit Scheduled': tx('info.toVisit'),
    Resolved: tx('info.toResolved'),
    Closed: tx('info.toClosed'),
  };
  return (
    // 14 Dec 2026, Heeba: most important first: ID + status and subject, the key facts as four tiles
    // (priority, vehicle, category, assigned to), progress, description, then who created / last edited
    // it in small text. The status buttons are real buttons (status icon and colour). Scrolls inside.
    <aside className="tr-card tr-info" aria-label={tx('info.label')}>
      <div className="tr-info__body">
        <div className="tr-ihead">
          <div className="tr-info__top">
            <span className="tr-ihead__id">{shortId(t.id)}</span>
            <span className="tr-ihead__end">
              <StatusPill status={t.status} />
              {(t.can.edit || t.can.delete) && (
                <div className="tr-ihead__acts">
                  {t.can.edit && (
                    <button
                      type="button"
                      className="tr-ibtn"
                      aria-label={tx('chat.edit')}
                      title={tx('chat.edit')}
                      onClick={() => onEdit(t)}
                    >
                      <RIcon name="edit" size={13} />
                    </button>
                  )}
                  {t.can.delete && (
                    <button
                      type="button"
                      className="tr-ibtn is-danger"
                      aria-label={tx('chat.delete')}
                      title={tx('chat.delete')}
                      onClick={() => onDelete(t)}
                    >
                      <RIcon name="trash" size={13} />
                    </button>
                  )}
                </div>
              )}
            </span>
          </div>
          <b className="tr-ihead__subj">{t.subject}</b>
        </div>
        <div className="tr-facts">
          <div className="tr-fact">
            <span className="tr-fact__txt">
              <small>{tx('info.priority')}</small>
              <span className={`tr-prio tone-${pt}`}>{sentence(t.priority)}</span>
            </span>
          </div>
          <div className="tr-fact">
            <span className="tr-fact__txt">
              <small>{tx('info.vehicle')}</small>
              <b>
                {t.asset_id ? (
                  <button
                    type="button"
                    className="tr-vlink"
                    title={tx('info.openVehicle')}
                    onClick={() => onVehicle(String(t.asset_id))}
                  >
                    <bdi>{t.plate}</bdi>
                  </button>
                ) : (
                  <bdi>{t.plate}</bdi>
                )}
              </b>
            </span>
          </div>
          <div className="tr-fact">
            <span className="tr-fact__txt">
              <small>{tx('info.category')}</small>
              <b>{sentence(t.category)}</b>
            </span>
          </div>
          <div className="tr-fact">
            <span className="tr-fact__txt">
              <small>{tx('info.assignedTo')}</small>
              <b>{tx('info.supportTeam')}</b>
            </span>
          </div>
        </div>
        {showDescription && <Description key={t.id} text={t.description} />}
        {/* No description (15 Dec 2026, Heeba: it is the first message of the conversation); created /
            last edited above the progress steps (Heeba, the same day). */}
        <div className="tr-imeta">
          <div className="tr-imeta__row">
            <Kv label={tx('info.createdBy')}>
              {t.reporter || '—'}
              {mine ? tx('common.youSuffix') : ''}
            </Kv>
            <Kv label={tx('info.createdOn')}>{whenLong(t.created_at)}</Kv>
          </div>
          <div className="tr-imeta__row">
            <Kv label={tx('info.lastEditedBy')}>
              {lastEdit ? authorText(lastEdit.author) : tx('info.notEdited')}
            </Kv>
            <Kv label={tx('info.lastEditedOn')}>
              {lastEdit ? whenLong(lastEdit.created_at) : '—'}
            </Kv>
          </div>
          {!!t.reopen_count && (
            <div className="tr-kv__tags">
              <span className="tr-tag is-orange">{tx('info.reopened', { n: t.reopen_count })}</span>
            </div>
          )}
        </div>
        <ol className="tr-hsteps" aria-label={tx('info.progress')}>
          {STEPS.map((s, i) => {
            const state =
              i === at ? 'is-cur' : i < at && visited.has(i) ? 'is-done' : i < at ? 'is-skip' : '';
            return (
              <li
                key={s}
                className={`tr-hstep ${state}`}
                aria-current={i === at ? 'step' : undefined}
                // 16 Dec 2026, Heeba: a step the ticket never went through reads as skipped, not as still to come
                title={state === 'is-skip' ? tx('info.skipped') : undefined}
              >
                <span className="tr-hstep__dot">
                  {state === 'is-done' ? (
                    <RIcon name="check" size={11} stroke={3} />
                  ) : state === 'is-skip' ? (
                    <span aria-label={tx('info.skipped')}>–</span>
                  ) : (
                    i + 1
                  )}
                </span>
                <span className="tr-hstep__lbl">
                  {i === 2 && at === 2 ? sentence(t.status) : sentence(s)}
                </span>
              </li>
            );
          })}
        </ol>
        {t.status === 'Visit Scheduled' && t.visit_at && (
          <div className="tr-kv tr-visit">
            <span>{tx('info.visit')}</span>
            <b>{whenLong(t.visit_at)}</b>
            {(t.visit_technician || t.visit_note) && (
              <small className="tr-kv__when">
                {[t.visit_technician, t.visit_note].filter(Boolean).join(' · ')}
              </small>
            )}
            {t.can.edit && (
              <button type="button" className="tr-link" onClick={() => onVisit(t, true)}>
                {tx('info.reschedule')}
              </button>
            )}
          </div>
        )}
      </div>
      {moves.length > 0 && (
        <div className="tr-acts tr-info__foot">
          {others.length > 0 && (
            <div className="tr-smenu" ref={menuBox}>
              <button
                type="button"
                className={`tr-smenu__btn${menu ? ' is-open' : ''}`}
                aria-haspopup="menu"
                aria-expanded={menu}
                onClick={() => setMenu((v) => !v)}
              >
                <RIcon name="s_progress" size={13} />
                <span>{tx('info.changeStatus')}</span>
                <span className="tr-smenu__chev">
                  <RIcon name="chev" size={14} />
                </span>
              </button>
              {menu && (
                <div className="tr-smenu__list" role="menu" aria-label={tx('info.changeStatus')}>
                  {others.map((s) => (
                    <button
                      key={s}
                      type="button"
                      role="menuitem"
                      className={`tr-smenu__item st-${STATUS_KEY[s] ?? 'open'}`}
                      onClick={() => move(s)}
                    >
                      <span className="tr-smenu__ico">
                        <RIcon name={`s_${STATUS_KEY[s] ?? 'open'}`} size={13} />
                      </span>
                      {LABEL[s] ?? s}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
          {moves.includes('Resolved') && (
            <button
              type="button"
              className="tr-btn tr-sbtn is-resolve"
              onClick={() => move('Resolved')}
            >
              <RIcon name="s_resolved" size={13} />
              {LABEL.Resolved}
            </button>
          )}
        </div>
      )}
    </aside>
  );
}

/** The popup's description: 2 lines, "Show more" / "Show less" when longer (16 Dec 2026, Heeba: no
 *  scrolling in the details panel). */
function Description({ text }: { text?: string | null }) {
  const tx = useT(NS);
  const box = useRef<HTMLParagraphElement>(null);
  const [open, setOpen] = useState(false);
  const [long, setLong] = useState(false);
  useEffect(() => {
    const el = box.current;
    if (el && !open) setLong(el.scrollHeight > el.clientHeight + 1);
  }, [text, open]);
  return (
    <div className="tr-idesc">
      <small>{tx('info.description')}</small>
      <p ref={box} dir="auto" className={`${text ? '' : 'is-empty'}${open ? ' is-open' : ''}`}>
        {text || tx('info.noDescription')}
      </p>
      {long && (
        <button
          type="button"
          className="tr-idesc__more"
          aria-expanded={open}
          onClick={() => setOpen((v) => !v)}
        >
          {tx(open ? 'info.showLess' : 'info.showMore')}
        </button>
      )}
    </div>
  );
}
