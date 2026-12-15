// Support Centre › Live Chat (14 Dec 2026, Heeba; table gps.support_chat_messages, migrations core 039
// and 043, core change requests 024 and 028).
//  • One design for every user: the user chats with the EIT Support Team in their own conversation
//    (company_id + user_id).
//  • Sessions (16 Dec 2026, Heeba): every opening of Live Chat is a new session (its own session_id);
//    the chat shows only this session. The History button lists every session (newest first; messages
//    from before sessions existed are "Earlier messages") and shows each one again, read-only.
//  • Automatic replies (16 Dec 2026, Heeba): after each message the EIT Support Assistant answers: a
//    suggested question with its help text, anything else with an acknowledgement. They are saved as
//    support messages without an agent (author_id empty) and labelled "Automatic reply". A greeting opens
//    every session (shown, not saved). Real agents' replies (from_support, with an author_id) are written
//    by EIT staff, whose side is not built yet.
//  • Support sessions (view-only, platform rule): read, cannot send.
// A message shows "Sent" only after Neon saved it ("Seen" once support read it); a failed save shows
// Neon's exact text and keeps the draft. New messages: re-read every 5 s while open (no live socket yet).
import { Fragment, useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { useAuth } from '@iotify/auth';
import { useSaveBatch, useSupportChatMessages, type SupportChatMessagesRow } from '@iotify/data';
import { useT } from '@iotify/ui';
import { Portal } from './dialogs';
import { whenShort } from './ref-ui';
import { NS } from './locales';
import type { TicketRole } from '../../tickets';

const POLL_MS = 5000;
const MAX_LEN = 2000;
/** The automatic reply comes after a short "typing" pause. */
const AUTO_REPLY_MS = 1200;
/** Messages saved before sessions existed (no session_id). */
const EARLIER = '__earlier__';

type Msg = SupportChatMessagesRow;
const time = (m: Msg) => Date.parse(m.created_at ?? '') || 0;
const newId = (companyId: string, kind: string) =>
  `${companyId}-${kind}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
/** "15 Dec 2026, 2:47 PM" → ["15 Dec 2026", "2:47 PM"] (in the language shown). */
const dayAndTime = (iso?: string | null): [string, string] => {
  const parts = whenShort(iso).split(', ');
  const t = parts.length > 1 ? parts.pop()! : '';
  return [parts.join(', '), t];
};

function Ico({ d, size = 14 }: { d: string; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2.2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      dangerouslySetInnerHTML={{ __html: d }}
    />
  );
}
const I = {
  chat: '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2Z"/><path d="M8 9h8M8 13h5"/>',
  x: '<path d="M18 6 6 18M6 6l12 12"/>',
  send: '<path d="m22 2-7 20-4-9-9-4Z"/><path d="M22 2 11 13"/>',
  history: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/><path d="M12 7v5l3 2"/>',
  back: '<path d="m15 18-6-6 6-6"/>',
  chev: '<path d="m9 18 6-6-6-6"/>',
};

/** Suggested questions (keys in locales live.q.*; their automatic answers in live.a.*). */
const SUGGESTIONS = [
  'notUpdating',
  'deviceOffline',
  'alerts',
  'report',
  'ticket',
  'password',
] as const;

interface Session {
  key: string;
  msgs: Msg[];
  start: string;
  end: string;
}

export function LiveChat({
  companyId,
  role,
  onClose,
}: {
  companyId: string;
  role: TicketRole;
  onClose: () => void;
}) {
  const tx = useT(NS);
  const auth = useAuth();
  const me = auth.user?.name ?? 'User';
  const myNo = auth.user?.id == null ? null : Number(auth.user.id);
  const canSend = role !== 'viewer' && myNo != null;

  const q = useSupportChatMessages(
    { company_id: Number(companyId), user_id: myNo ?? -1 },
    { enabled: myNo != null },
  );
  const save = useSaveBatch();

  const [sessionId] = useState(() => newId(companyId, 'S'));
  // 'chat' = this session; 'history' = the list of sessions; else the key of a past session
  const [view, setView] = useState<string>('chat');
  const [draft, setDraft] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [typing, setTyping] = useState(false);

  // re-read while the window is open
  const refetch = q.refetch;
  useEffect(() => {
    const h = window.setInterval(() => void refetch(), POLL_MS);
    return () => window.clearInterval(h);
  }, [refetch]);

  const all = useMemo(() => [...(q.data ?? [])].sort((a, b) => time(a) - time(b)), [q.data]);
  const thread = useMemo(() => all.filter((m) => m.session_id === sessionId), [all, sessionId]);
  const sessions = useMemo(() => {
    const by = new Map<string, Msg[]>();
    for (const m of all) {
      const k = m.session_id || EARLIER;
      by.set(k, [...(by.get(k) ?? []), m]);
    }
    return [...by.entries()]
      .map(([key, msgs]): Session => ({
        key,
        msgs,
        start: msgs[0]!.created_at ?? '',
        end: msgs[msgs.length - 1]!.created_at ?? '',
      }))
      .sort((a, b) => Date.parse(b.end) - Date.parse(a.end));
  }, [all]);
  const past = view !== 'chat' && view !== 'history' ? sessions.find((s) => s.key === view) : null;
  const shown = view === 'chat' ? thread : (past?.msgs ?? []);

  // Support's replies are read when the window shows them (not in a view-only session).
  const unreadIds = shown
    .filter((m) => m.from_support && !m.read_at)
    .map((m) => m.id)
    .join(',');
  useEffect(() => {
    if (!unreadIds || role === 'viewer') return;
    const now = new Date().toISOString();
    save.mutate({
      updates: [
        {
          table: 'support_chat_messages',
          rows: unreadIds.split(',').map((id) => ({ id, read_at: now })),
        },
      ],
    } as never);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [unreadIds, role]);

  // keep the newest message in view
  const listRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTop = view === 'history' ? 0 : el.scrollHeight;
  }, [shown.length, typing, view]);

  // Esc: back from a past session or the history, else close
  const viewRef = useRef(view);
  viewRef.current = view;
  useEffect(() => {
    const key = (e: globalThis.KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.stopPropagation();
      const v = viewRef.current;
      if (v === 'chat') onClose();
      else setView(v === 'history' ? 'chat' : 'history');
    };
    document.addEventListener('keydown', key, true);
    return () => document.removeEventListener('keydown', key, true);
  }, [onClose]);

  const row = (body: string, fromSupport: boolean): Msg => {
    const now = new Date().toISOString();
    return {
      id: newId(companyId, 'CHAT'),
      company_id: Number(companyId),
      user_id: myNo!,
      author_id: fromSupport ? null : myNo,
      author_name: fromSupport ? tx('live.assistant') : me,
      from_support: fromSupport,
      body,
      session_id: sessionId,
      created_at: now,
      updated_at: now,
    };
  };

  // text = a suggested question (sent as it is, like the quick replies in chat apps)
  const send = async (text?: string) => {
    const body = (text ?? draft).trim();
    if (!body || myNo == null || !canSend || save.isPending || typing) return;
    setError(null);
    try {
      await save.mutateAsync({
        upserts: [{ table: 'support_chat_messages', rows: [row(body, false)] }],
      } as never);
      if (text == null) setDraft('');
      void refetch();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
      return;
    }
    // the automatic reply
    setTyping(true);
    window.setTimeout(() => {
      const key = SUGGESTIONS.find((k) => tx(`live.q.${k}`) === body);
      save
        .mutateAsync({
          upserts: [
            {
              table: 'support_chat_messages',
              rows: [row(tx(key ? `live.a.${key}` : 'live.a.default'), true)],
            },
          ],
        } as never)
        .then(
          () => void refetch(),
          (err: unknown) => setError(err instanceof Error ? err.message : String(err)),
        )
        .finally(() => setTyping(false));
    }, AUTO_REPLY_MS);
  };
  const onKey = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      void send();
    }
  };

  const tick = (seen: boolean) => (
    <span
      className={`lc-tick${seen ? ' is-seen' : ''}`}
      title={seen ? tx('live.seen') : tx('live.sent')}
      aria-label={seen ? tx('live.seen') : tx('live.sent')}
    >
      <svg
        width="14"
        height="10"
        viewBox="0 0 18 12"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d={seen ? 'M1 6.5 4.5 10 11 2.5M7 9l1 1 7.5-7.5' : 'M4 6.5 7.5 10 14 2.5'} />
      </svg>
    </span>
  );
  const who = (m: Msg) => (
    <div className="lc-msg__who">
      {m.author_id == null ? m.author_name : `${m.author_name} · ${tx('live.supportTeam')}`}
      {m.author_id == null && <span className="lc-auto">{tx('live.auto')}</span>}
    </div>
  );
  // chat-app layout (16 Dec 2026, Heeba): the day once above its messages, the time and the Sent / Seen
  // tick inside each bubble (one tick sent, two green ticks seen)
  const messages = (list: Msg[]) =>
    list.map((m, i) => {
      const mine = !m.from_support;
      const [day, t] = dayAndTime(m.created_at);
      const prevDay = i > 0 ? dayAndTime(list[i - 1]!.created_at)[0] : null;
      return (
        <Fragment key={m.id}>
          {day !== prevDay && (
            <div className="lc-day" role="separator">
              <span>{day}</span>
            </div>
          )}
          <div className={`lc-msg${mine ? ' is-mine' : ''}`}>
            {!mine && who(m)}
            <div className="lc-bubble">
              <span className="lc-bubble__text" dir="auto">
                {m.body}
              </span>
            </div>
            <span className="lc-bubble__meta">
              {t}
              {mine && tick(!!m.read_at)}
            </span>
          </div>
        </Fragment>
      );
    });
  const sessionTitle = (s: Session) => {
    if (s.key === sessionId) return tx('live.current');
    if (s.key === EARLIER) return tx('live.earlier');
    return dayAndTime(s.start)[0];
  };
  const sessionWhen = (s: Session) => {
    const [d1, t1] = dayAndTime(s.start);
    const [d2, t2] = dayAndTime(s.end);
    return d1 === d2 ? `${t1} – ${t2}` : `${d1}, ${t1} – ${d2}, ${t2}`;
  };
  const preview = (s: Session) => (s.msgs.find((m) => !m.from_support) ?? s.msgs[0])?.body ?? '';

  return (
    <Portal>
      {/* 15 Dec 2026, Heeba: the Create Support Ticket drawer's frame (glass panel, header, white section card). */}
      <div className="tr-drawer__scrim" onClick={onClose} />
      <section
        className="tr-drawer lc-drawer"
        role="dialog"
        aria-modal="true"
        aria-label={tx('live.title')}
      >
        <div className="tr-drawer__head">
          <span className="tr-drawer__icon">
            <Ico d={I.chat} size={17} />
          </span>
          <div style={{ minWidth: 0, flex: 1 }}>
            <div className="tr-drawer__title">{tx('live.title')}</div>
            <div className="tr-drawer__sub">{tx('live.sub')}</div>
          </div>
          <button
            type="button"
            className={`tr-x lc-histbtn${view !== 'chat' ? ' is-on' : ''}`}
            title={tx('live.history')}
            aria-label={tx('live.history')}
            aria-pressed={view !== 'chat'}
            onClick={() => setView((v) => (v === 'chat' ? 'history' : 'chat'))}
          >
            <Ico d={I.history} size={15} />
          </button>
          <button
            type="button"
            className="tr-x"
            title={tx('common.close')}
            aria-label={tx('common.close')}
            onClick={onClose}
          >
            <Ico d={I.x} />
          </button>
        </div>
        <div className="tr-drawer__body">
          <section className="tr-sec lc-card" aria-label={tx('live.conversation')}>
            {q.error && (
              <div className="lc-err" role="alert">
                {q.error.message}
              </div>
            )}
            {view !== 'chat' && (
              <div className="lc-histhead">
                <button
                  type="button"
                  className="lc-histback"
                  onClick={() => setView(view === 'history' ? 'chat' : 'history')}
                >
                  <Ico d={I.back} size={14} />
                  {view === 'history' ? tx('live.backToChat') : tx('live.allSessions')}
                </button>
                <b>
                  {view === 'history'
                    ? tx('live.history')
                    : past
                      ? `${sessionTitle(past)} · ${sessionWhen(past)}`
                      : ''}
                </b>
              </div>
            )}
            <div className="lc-msgs" ref={listRef}>
              {q.isLoading && <div className="lc-empty">{tx('live.loading')}</div>}
              {view === 'history' ? (
                !q.isLoading && !sessions.length ? (
                  <div className="lc-empty">{tx('live.noSessions')}</div>
                ) : (
                  <ul className="lc-sessions">
                    {sessions.map((s) => (
                      <li key={s.key}>
                        <button
                          type="button"
                          className="lc-session"
                          onClick={() => setView(s.key === sessionId ? 'chat' : s.key)}
                        >
                          <span className="lc-session__ico">
                            <Ico d={I.chat} size={14} />
                          </span>
                          <span className="lc-session__main">
                            <span className="lc-session__top">
                              <b>{sessionTitle(s)}</b>
                              <small>{sessionWhen(s)}</small>
                            </span>
                            <span className="lc-session__preview" dir="auto">
                              {preview(s)}
                            </span>
                          </span>
                          <span className="lc-session__count">
                            {tx('live.nMessages', { n: s.msgs.length })}
                          </span>
                          <Ico d={I.chev} size={14} />
                        </button>
                      </li>
                    ))}
                  </ul>
                )
              ) : view === 'chat' ? (
                <>
                  {/* greeting of a new session: shown, not saved */}
                  {!q.isLoading && (
                    <div className="lc-msg">
                      <div className="lc-msg__who">
                        {tx('live.assistant')} <span className="lc-auto">{tx('live.auto')}</span>
                      </div>
                      <div className="lc-bubble">
                        <span className="lc-bubble__text">
                          {tx('live.greeting', { name: me.split(' ')[0] })}
                        </span>
                      </div>
                    </div>
                  )}
                  {messages(thread)}
                  {typing && (
                    <div className="lc-msg lc-typing" aria-live="polite">
                      <div className="lc-bubble">
                        <span className="lc-dots" aria-label={tx('live.typing')}>
                          <i />
                          <i />
                          <i />
                        </span>
                      </div>
                    </div>
                  )}
                </>
              ) : (
                messages(shown)
              )}
            </div>
            {error && (
              <div className="lc-err" role="alert">
                {error}
              </div>
            )}
            {view !== 'chat' ? (
              view !== 'history' && <div className="lc-ro">{tx('live.pastSession')}</div>
            ) : (
              <>
                {canSend && (
                  // 15 Dec 2026, Heeba: suggested questions, as in other apps' chats; a click sends it.
                  <div className="lc-sugg" role="group" aria-label={tx('live.suggested')}>
                    <span className="lc-sugg__lbl">{tx('live.suggested')}</span>
                    <div className="lc-sugg__list">
                      {SUGGESTIONS.map((k) => (
                        <button
                          key={k}
                          type="button"
                          className="lc-chip"
                          disabled={save.isPending || typing}
                          onClick={() => void send(tx(`live.q.${k}`))}
                        >
                          {tx(`live.q.${k}`)}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
                {canSend ? (
                  <div className="lc-compose">
                    <textarea
                      value={draft}
                      maxLength={MAX_LEN}
                      rows={2}
                      placeholder={tx('live.placeholder')}
                      aria-label={tx('live.placeholder')}
                      onChange={(e) => setDraft(e.target.value)}
                      onKeyDown={onKey}
                    />
                    <button
                      type="button"
                      className="lc-send"
                      disabled={!draft.trim() || save.isPending || typing}
                      title={tx('live.send')}
                      aria-label={tx('live.send')}
                      onClick={() => void send()}
                    >
                      <Ico d={I.send} size={15} />
                    </button>
                  </div>
                ) : (
                  <div className="lc-ro">{tx('live.readOnly')}</div>
                )}
              </>
            )}
          </section>
        </div>
      </section>
    </Portal>
  );
}
