// The selected ticket in the approved design (IT-0086): conversation (middle) and details (right).
// Live data and actions only: the ticket's history (useTicketData events) as messages, comments and
// attachments through apply(), status / resolve / reopen / delete; Edit opens EditDrawer (14 Dec 2026:
// one Edit per field, confirmed before saving).
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { alertStyle } from '../alerts/demo';
import { useT } from '@iotify/ui';
import { Formatted, RichTextArea, plainText } from './RichText';
import { FilePicks, useFilePicks } from './ActionDialog';
import { DEFAULT_FEATURE, PRIORITY, featureName, isActive, ms, roleText, sentence, shortId, size } from './format';
import { NS, authorText, historyText, tt } from './locales';
import { Kv, RIcon, StatusPill, useOutside, whenLong, whenShort } from './ref-ui';
import type { Ticket, TicketAction, TicketData } from './useTicketData';
import type { TicketEventsRow, TicketAttachmentsRow } from '@iotify/data';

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
/** Who last edited the ticket and when, for the View Ticket header (20 Dec 2026, Heeba: moved there
 *  from the details list). The newest 'Edited' history entry; "Not edited yet" without one. */
export function LastEdited({ t, data }: { t: Ticket; data: TicketData }) {
  const tx = useT(NS);
  const edit = [...eventsOf(data, t.id)].reverse().find((e) => e.kind === 'Edited');
  const who = edit ? `${authorText(edit.author)}${edit.author === data.user ? tx('common.youSuffix') : ''}` : tx('info.notEdited');
  return (
    // 22 Dec 2026, Heeba: three lines, all left-aligned: "Last edited by", the name, the date and time
    <div className="tr-tkedit tr-tkedit--3">
      <span className="tr-tkedit__lbl">{tx('info.lastEditedBy')}</span>
      <b className="tr-tkedit__who" dir="auto" title={who}>{who}</b>
      {edit && <time className="tr-tkedit__when">{whenLong(edit.created_at)}</time>}
    </div>
  );
}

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
  onStatus,
  onFollowUp,
  activity,
}: {
  data: TicketData;
  ticket: Ticket;
  apply: Apply;
  toast: (text: string, isError?: boolean) => void;
  onReopen: (t: Ticket) => void;
  /** Status change through the action dialog (comment and files, 16 Dec 2026). */
  onStatus: (t: Ticket, status: string) => void;
  onFollowUp: (t: Ticket) => void;
  /** Ticket Details popup (Heeba, 15 Dec 2026): Ticket Activity History in place of the conversation,
   *  no message box; the resolved / closed actions (reopen, confirm, follow-up) stay. */
  activity?: ReactNode;
}) {
  const tx = useT(NS);
  const [reply, setReply] = useState('');
  const [sending, setSending] = useState(false);
  const [boxKey, setBoxKey] = useState(0);
  const picks = useFilePicks();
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
    if (sending) return;
    const text = reply.trim();
    if (!plainText(text).trim() && !picks.ready.length) return toast(tx('refuse.emptyComment'), true);
    if (picks.reading) return toast(tx('axn.wait'), true);
    if (picks.bad) return toast(tx('axn.removeBad'), true);
    setSending(true);
    apply({ kind: 'comment', id: t.id, text, extra: { files: picks.ready } }).then(
      () => {
        setSending(false);
        setReply('');
        picks.clear();
        setBoxKey((k) => k + 1);
        toast(tx('toast.commentAdded'));
      },
      (msg: string) => {
        setSending(false);
        toast(msg, true);
      },
    );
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
                  <div className="tr-msg__bubble ef-rt">
                    {t.description ? <Formatted text={t.description} /> : t.subject}
                  </div>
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
                    {e.kind === 'Comment' && (
                      <>
                        {!/^(Files attached|تم إرفاق ملفات)$/.test(e.body) && (
                          <span className="ef-rt">
                            <Formatted text={e.body} />
                          </span>
                        )}
                        {files
                          .filter((f) => (f as TicketAttachmentsRow & { event_id?: string | null }).event_id === e.id)
                          .map((f) => (
                            <a
                              key={f.id}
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
                          ))}
                      </>
                    )}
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
            {/* Short (29 Dec 2026, Heeba): title + info icon (full explanation on hover) + auto-close date on the right,
                then a short ask. The paragraph under the box was dropped. */}
            <div>
              <b className="tr-warn__title">
                {tx('chat.awaiting')}
                <span
                  className="tr-warn__info"
                  tabIndex={0}
                  role="img"
                  aria-label={`${tx('chat.resolvedMsg')} ${tx('chat.closesAfter', { days: data.settings.auto_close_days })}`}
                  title={`${tx('chat.resolvedMsg')} ${tx('chat.closesAfter', { days: data.settings.auto_close_days })}`}
                >
                  <RIcon name="info" size={13} />
                </span>
                <span className="tr-warn__date">
                  {tx('chat.autoClosesOn', {
                    date: autoClose(t, data.settings.auto_close_days),
                  })}
                </span>
              </b>
              <span>{tx('chat.awaitingAsk')}</span>
            </div>
          </div>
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
                onClick={() => onStatus(t, 'Closed')}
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
        <div className="tr-compose tr-compose--rt">
          <RichTextArea
            key={boxKey}
            value={reply}
            onChange={setReply}
            maxLength={4000}
            label={tx('chat.message')}
            placeholder={tx('chat.placeholder')}
            className="tr-compose__rt"
            onKeyDown={(e) => {
              if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) send();
            }}
          />
          <div className="tr-compose__foot">
            {t.can.attach ? <FilePicks state={picks} disabled={sending} compact /> : <span />}
            <button
              type="button"
              className="tr-btn tr-act__submit"
              disabled={sending || picks.reading}
              aria-busy={sending}
              onClick={send}
            >
              <RIcon name="send" size={13} />
              {sending ? tx('axn.sending') : tx('axn.submitComment')}
            </button>
          </div>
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
  onStatus,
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
  onStatus: (t: Ticket, status: string) => void;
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
  const mine = t.reporter_id != null && t.reporter_id === data.userId;
  const at = stepOf(t.status);
  const visited = visitedSteps(t, data);
  const pt = PRIORITY[t.priority ?? ''] ?? 'amber';
  const moves = t.next.filter((s) => s !== 'Closed' || t.status !== 'Resolved');
  const others = moves.filter((s) => s !== 'Resolved');
  const fact = (label: string, value: ReactNode, cls = '') => (
    <div className={`tr-fact${cls}`}>
      <span className="tr-fact__txt">
        <small>{label}</small>
        {value}
      </span>
    </div>
  );
  const vehicle = (
    <b>
      {t.asset_id ? (
        <button type="button" className="tr-vlink" title={tx('info.openVehicle')} onClick={() => onVehicle(String(t.asset_id))}>
          <bdi>{t.plate}</bdi>
        </button>
      ) : (
        <bdi>{t.plate}</bdi>
      )}
    </b>
  );
  // 20 Dec 2026 (Service Desk brief #7, #8): View Ticket lists Ticket ID, Subject, Vehicle, Priority,
  // Feature, Category, Created by, Created on, then Last edited by / on (where the status was; the
  // status now sits beside Change status), and the Description last. Same two-column rows.
  if (showDescription) {
    // 21 Dec 2026, Heeba's View Ticket redesign: the subject in a light-green band, then Vehicle,
    // Priority, Feature, Category and Created by as icon rows (labels in one column, values lined up),
    // the description in its own soft card; the stepper and Resolve ticket stay fixed at the bottom
    // while the content scrolls. Ticket ID, priority and Created on are in the popup header.
    const row = (icon: string, label: string, value: ReactNode) => (
      <div className="tv-row">
        <span className="tv-row__ico" aria-hidden="true">
          <RIcon name={icon} size={13} />
        </span>
        <span className="tv-row__lbl">{label}</span>
        <span className="tv-row__val">{value}</span>
      </div>
    );
    return (
      <aside className="tr-card tr-info tr-info--view tv" aria-label={tx('info.label')}>
        <div className="tv-body">
          <div className="tv-subj">
            <small>{tx('info.subject')}</small>
            <b dir="auto">{t.subject}</b>
          </div>
          <div className="tv-rows">
            {/* Edit / Delete stay on the table row, not in this pop-up */}
            {row('truck', tx('info.vehicle'), vehicle)}
            {row('flag', tx('info.priority'), <span className={`tr-prio tone-${pt}`}>{sentence(t.priority)}</span>)}
            {row(
              'layers',
              tx('info.feature'),
              <b>{featureName(t.feature, data.features.find((f) => f.id === (t.feature || DEFAULT_FEATURE))?.name)}</b>,
            )}
            {row('tag', tx('info.category'), <b>{sentence(t.category)}</b>)}
            {row('user', tx('info.createdBy'), <b>{t.reporter || '—'}{mine ? tx('common.youSuffix') : ''}</b>)}
            {row('calendar', tx('info.createdOn'), <b>{whenLong(t.created_at)}</b>)}
          </div>
          {!!t.reopen_count && (
            <div className="tr-kv__tags">
              <span className="tr-tag is-orange">{tx('info.reopened', { n: t.reopen_count })}</span>
            </div>
          )}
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
          <Description key={t.id} text={t.description} />
        </div>
        <div className="tv-foot">
          <Steps t={t} at={at} visited={visited} />
          {moves.includes('Resolved') && (
            <button type="button" className="tr-btn tr-sbtn is-resolve tv-resolve" onClick={() => onResolve(t)}>
              <RIcon name="s_resolved" size={14} stroke={2.6} />
              {tx('info.resolveTicket')}
            </button>
          )}
        </div>
      </aside>
    );
  }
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
              <small>{tx('info.feature')}</small>
              <b>{featureName(t.feature, data.features.find((f) => f.id === (t.feature || DEFAULT_FEATURE))?.name)}</b>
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
        {/* 16 Dec 2026 (the brief): Change status above the Description; in the Ticket Details popup it
            sits in the Ticket Activity History heading instead (Heeba, the same day). */}
        {others.length > 0 && !showDescription && (
          <div className="tr-istatus">
            <StatusMenu ticket={t} onResolve={onResolve} onVisit={onVisit} onStatus={onStatus} />
          </div>
        )}
        {/* 17 Dec 2026, Heeba: the Description in its own white card after Assigned to, above
            Created by / on */}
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
          {/* 16 Dec 2026: Last edited by / on removed from View Ticket (the brief); the edits stay in
              the activity history */}
          {!!t.reopen_count && (
            <div className="tr-kv__tags">
              <span className="tr-tag is-orange">{tx('info.reopened', { n: t.reopen_count })}</span>
            </div>
          )}
        </div>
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
      {/* 16 Dec 2026 (the brief): the progress stepper sits right above Resolve, outside the scrolling
          details, so it never moves; without Resolve it closes the panel. */}
      <div className="tr-acts tr-info__foot tr-info__foot--steps">
          <Steps t={t} at={at} visited={visited} />
          {moves.includes('Resolved') && (
            <button
              type="button"
              className="tr-btn tr-sbtn is-resolve"
              onClick={() => onResolve(t)}
            >
              <RIcon name="s_resolved" size={13} />
              {tx('info.toResolved')}
            </button>
          )}
      </div>
    </aside>
  );
}

/** View Ticket header line (21 Dec 2026, Heeba): the Ticket ID (priority and Created on are in the details rows). */
export function ViewTicketMeta({ ticket: t }: { ticket: Ticket }) {
  const tx = useT(NS);
  return (
    <div className="tv-meta">
      <span className="tv-meta__id" title={tx('info.ticketId')}>
        <RIcon name="hash" size={12} stroke={2.4} />
        <bdi>{shortId(t.id)}</bdi>
      </span>
      {/* 22 Dec 2026, Heeba: an alert ticket's source as a chip beside the id (the table's Alert tag
          with the alert type); the alert's time and place in its tooltip. Manual tickets show none. */}
      {t.source === 'Alert' && (
        <span
          className="tv-meta__src"
          title={[
            tx('info.sourceAlertTitle'),
            t.alert_at ? tx('info.alertWhen', { when: whenLong(t.alert_at) }) : null,
            // the place in a left-to-right isolate so coordinates keep their order in Arabic
            t.alert_location ? tx('info.alertWhere', { where: `\u2066${t.alert_location}\u2069` }) : null,
          ]
            .filter(Boolean)
            .join('\n')}
        >
          <RIcon name="bell" size={11} stroke={2.2} />
          <bdi>
            {sentence('Alert')}
            {/* 22 Dec 2026: an alert code (GEOFENCE_ENTER) shows as the Alerts page names it (Geofence entry) */}
            {t.alert_type ? ` · ${sentence(/^[A-Z0-9_]+$/.test(t.alert_type) ? alertStyle(t.alert_type).label : t.alert_type)}` : ''}
          </bdi>
        </span>
      )}
    </div>
  );
}

/** Progress steps (shared by the ticket screen and View Ticket). */
function Steps({ t, at, visited }: { t: Ticket; at: number; visited: Set<number> }) {
  const tx = useT(NS);
  return (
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
  );
}

/** The popup's description: 2 lines, "Show more" / "Show less" when longer (16 Dec 2026, Heeba: no
 *  scrolling in the details panel). */
function Description({ text }: { text?: string | null }) {
  const tx = useT(NS);
  const box = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [long, setLong] = useState(false);
  useEffect(() => {
    const el = box.current;
    if (el && !open) setLong(el.scrollHeight > el.clientHeight + 1);
  }, [text, open]);
  return (
    <div className="tr-idesc">
      <small>{tx('info.description')}</small>
      <div
        ref={box}
        dir="auto"
        className={`tr-idesc__p ef-rt${text ? '' : ' is-empty'}${open ? ' is-open' : ''}`}
      >
        {text ? <Formatted text={text} /> : tx('info.noDescription')}
      </div>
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

/** Change status: one button with a menu of the next statuses (Resolve stays its own button). */
export function StatusMenu({
  ticket: t,
  onResolve,
  onVisit,
  onStatus,
}: {
  ticket: Ticket;
  onResolve: (t: Ticket) => void;
  onVisit: (t: Ticket, reschedule: boolean) => void;
  onStatus: (t: Ticket, status: string) => void;
}) {
  const tx = useT(NS);
  const others = t.next.filter((s) => s !== 'Resolved' && (s !== 'Closed' || t.status !== 'Resolved'));
  const [menu, setMenu] = useState(false);
  const menuBox = useOutside(menu, () => setMenu(false));
  useEffect(() => setMenu(false), [t.id, t.status]);
  if (!others.length) return null;
  const move = (s: string) => {
    setMenu(false);
    if (s === 'Resolved') onResolve(t);
    else if (s === 'Visit Scheduled') onVisit(t, false);
    else onStatus(t, s);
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
  );
}
