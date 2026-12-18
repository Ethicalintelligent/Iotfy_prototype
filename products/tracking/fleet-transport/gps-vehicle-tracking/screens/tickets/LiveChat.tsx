// Support Centre › Live Chat (14 Dec 2026, Heeba; table gps.support_chat_messages, migrations core 039
// and 044, core change requests 024 and 029).
//  • One design for every user: the user chats with the EIT Support Team in their own conversation
//    (company_id + user_id).
//  • Sessions (16 Dec 2026, Heeba): every opening of Live Chat is a new session (its own session_id);
//    the chat shows only this session. Every session stays saved in Neon (for the support team and
//    disputes); users have no Chat history view (removed 16 Dec 2026, Heeba's manager: not needed).
//  • Automatic replies (16 Dec 2026, Heeba): after each message the EIT Support Assistant answers: a
//    suggested question with its help text, anything else with an acknowledgement. They are saved as
//    support messages without an agent (author_id empty) and labelled "Automatic reply". A greeting opens
//    every session (shown, not saved). Real agents' replies (from_support, with an author_id) are written
//    by EIT staff, whose side is not built yet.
//  • Support sessions (view-only, platform rule): read, cannot send.
// A message shows "Sent" only after Neon saved it ("Seen" once support read it); a failed save shows
// Neon's exact text and keeps the draft. New messages: re-read every 5 s while open (no live socket yet).
import { Fragment, useEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { useAuth } from '@iotify/auth';
import { useSaveBatch, useSupportChatMessages, type SupportChatMessagesRow } from '@iotify/data';
import { useT } from '@iotify/ui';
import { Portal } from './dialogs';
import { whenShort } from './ref-ui';
import { NS, helpTopics } from './locales';
import { ScIcon } from './SupportCentre';
import type { TicketRole } from '../../tickets';

const POLL_MS = 5000;
const MAX_LEN = 2000;
/** The automatic reply comes after a short "typing" pause. */
const AUTO_REPLY_MS = 1200;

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
};

/** Suggested questions (keys in locales live.q.*; their automatic answers in live.a.*). */
export const SUGGESTIONS = [
  'notUpdating',
  'deviceOffline',
  'alerts',
  'report',
  'ticket',
  'password',
] as const;

/** The automatic reply to a message: the picked question's own answer, a suggested question's answer,
 *  or the general acknowledgement. */
export function autoAnswer(tx: (k: string) => string, body: string, answer?: string): string {
  if (answer) return answer;
  const key = SUGGESTIONS.find((k) => tx(`live.q.${k}`) === body);
  return tx(key ? `live.a.${key}` : 'live.a.default');
}

/**
 * The conversation card of Live Chat (17 Dec 2026, Heeba: the same chat in the app and in the sign-in
 * Contact Support): greeting, help topics with their questions, messages (day once, time and Sent / Seen
 * inside the bubble), typing dots, suggested questions (minimisable) and the message box. The caller
 * keeps the messages and does the sending (Neon in the app, on screen only on the sign-in page).
 */
export function ChatView({
  name,
  messages: thread,
  typing,
  busy,
  canSend,
  loadError,
  error,
  onSend,
}: {
  /** The person chatting (the greeting uses the first name). */
  name: string;
  messages: Msg[];
  typing: boolean;
  /** A message is being saved. */
  busy: boolean;
  canSend: boolean;
  loadError?: string | null;
  error?: string | null;
  /** Sends a message (and its automatic reply); resolves true when it was sent. */
  onSend: (body: string, answer?: string) => Promise<boolean>;
}) {
  const tx = useT(NS);
  const [greetAt] = useState(() => new Date().toISOString());
  const [draft, setDraft] = useState('');
  // 17 Dec 2026, Heeba: the Suggested questions row can be minimised (arrow), and minimises itself
  // when the user starts typing; it stays as left until the chat is closed.
  const [suggOpen, setSuggOpen] = useState(true);
  const typingDraft = !!draft.trim();
  useEffect(() => {
    if (typingDraft) setSuggOpen(false);
  }, [typingDraft]);
  const topics = helpTopics();
  // 16 Dec 2026, Heeba ("why does it open a new page?"): a topic no longer replaces the chat; the pick
  // shows as the user's message and the support team answers with that topic's questions as reply
  // buttons, in the same conversation. A question goes to the chat with its answer, as before.
  const [picked, setPicked] = useState<{ id: string; at: string } | null>(null);
  const pickedTopic = topics.find((t) => t.id === picked?.id) ?? null;
  const listRef = useRef<HTMLDivElement>(null);
  const pickTopic = (id: string) => {
    setPicked({ id, at: new Date().toISOString() });
    requestAnimationFrame(() => {
      const el = listRef.current;
      if (el) el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
    });
  };
  // keep the newest message in view
  useEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [thread.length, typing]);

  // text = a suggested question (sent as it is, like the quick replies in chat apps)
  const send = async (text?: string, answer?: string) => {
    const body = (text ?? draft).trim();
    if (!body || !canSend || busy || typing) return;
    const ok = await onSend(body, answer);
    if (ok && text == null) setDraft('');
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
      const prevDay = i > 0 ? dayAndTime(list[i - 1]!.created_at)[0] : dayAndTime(greetAt)[0];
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

  return (
    <section className="tr-sec lc-card" aria-label={tx('live.conversation')}>
      {loadError && (
        <div className="lc-err" role="alert">
          {loadError}
        </div>
      )}
      <div className="lc-msgs" ref={listRef}>
        {/* 17 Dec 2026, Heeba ("not smooth"): no "Loading messages" page; the greeting and topics show at once, saved messages follow when read.
            16 Dec 2026, Heeba: one conversation: the greeting, the topics, a picked topic's questions, then the
            messages, all in one scrolling chat (nothing leaves the screen). The greeting is shown, not saved;
            it looks like a chat: a message from the support team, the topics as reply buttons under it. */}
        <div className="lc-day" role="separator">
          <span>{dayAndTime(greetAt)[0]}</span>
        </div>
        <div className="lc-greet">
          <div className="lc-msg lc-greet__msg">
            <div className="lc-msg__who">{tx('info.supportTeam')}</div>
            <div className="lc-bubble">
              <span className="lc-bubble__text" dir="auto">
                {tx('live.pickTopic', { name: name.split(' ')[0] })}
              </span>
            </div>
            <span className="lc-bubble__meta">{dayAndTime(greetAt)[1]}</span>
          </div>
        </div>
        <div className="lc-quick__label">{tx('live.faqLabel')}</div>
        <div className="lc-topics__grid lc-quick">
          {topics.map((t) => (
            <button
              key={t.id}
              type="button"
              role="listitem"
              className={`lc-topic${picked?.id === t.id ? ' is-on' : ''}`}
              title={t.title}
              onClick={() => pickTopic(t.id)}
            >
              <span className="lc-topic__ico">
                <ScIcon name={t.icon} size={16} />
              </span>
              <span className="lc-topic__txt">
                <b>{t.title}</b>
              </span>
              <span className="lc-topic__go" aria-hidden="true">
                <ScIcon name="chev" size={14} />
              </span>
            </button>
          ))}
        </div>
        {pickedTopic && (
          <>
            <div className="lc-msg is-mine">
              <div className="lc-bubble">
                <span className="lc-bubble__text" dir="auto">
                  {pickedTopic.title}
                </span>
              </div>
              <span className="lc-bubble__meta">{dayAndTime(picked!.at)[1]}</span>
            </div>
            <div className="lc-msg lc-greet__msg">
              <div className="lc-msg__who">{tx('info.supportTeam')}</div>
              <div className="lc-bubble">
                <span className="lc-bubble__text" dir="auto">
                  {tx('live.topicReply', { topic: pickedTopic.title })}
                </span>
              </div>
              <span className="lc-bubble__meta">{dayAndTime(picked!.at)[1]}</span>
            </div>
            <div className="lc-qlist" role="group" aria-label={pickedTopic.title}>
              {pickedTopic.faqs.map(([qq, aa]) => (
                <button
                  key={qq}
                  type="button"
                  className="lc-qbtn"
                  disabled={!canSend || busy || typing}
                  onClick={() => void send(qq, aa)}
                >
                  <span dir="auto">{qq}</span>
                  <ScIcon name="chev" size={12} />
                </button>
              ))}
            </div>
          </>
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
      </div>
      {error && (
        <div className="lc-err" role="alert">
          {error}
        </div>
      )}
      {canSend && thread.length > 0 && (
        // 15 Dec 2026, Heeba: suggested questions, as in other apps' chats; a click sends it.
        <div className={`lc-sugg${suggOpen ? '' : ' is-min'}`} role="group" aria-label={tx('live.suggested')}>
          <button
            type="button"
            className="lc-sugg__head"
            aria-expanded={suggOpen}
            aria-controls="lc-sugg-list"
            title={tx(suggOpen ? 'live.hideSugg' : 'live.showSugg')}
            onClick={() => setSuggOpen((o) => !o)}
          >
            <span className="lc-sugg__lbl">{tx('live.suggested')}</span>
            <ScIcon name="chevDown" size={14} />
          </button>
          {suggOpen && (
            <div className="lc-sugg__list" id="lc-sugg-list">
              <button
                type="button"
                className="lc-chip lc-chip--topics"
                onClick={() => listRef.current?.scrollTo({ top: 0, behavior: 'smooth' })}
              >
                {tx('live.allTopics')}
              </button>
              {SUGGESTIONS.map((k) => (
                <button
                  key={k}
                  type="button"
                  className="lc-chip"
                  disabled={busy || typing}
                  onClick={() => void send(tx(`live.q.${k}`))}
                >
                  {tx(`live.q.${k}`)}
                </button>
              ))}
            </div>
          )}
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
            disabled={!draft.trim() || busy || typing}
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
    </section>
  );
}

export function LiveChat({
  companyId,
  role,
  onClose,
  tabs,
  swapped = false,
}: {
  companyId: string;
  role: TicketRole;
  onClose: () => void;
  /** Call / Live Chat / Email tabs (16 Dec 2026, the brief #3), fixed under the header. */
  tabs?: ReactNode;
  /** Opened from a tab of another pop-up: shown in place, without sliding in. */
  swapped?: boolean;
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

  // Support's replies are read when the window shows them (not in a view-only session).
  const unreadIds = thread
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

  // Esc closes the chat
  useEffect(() => {
    const key = (e: globalThis.KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.stopPropagation();
      onClose();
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

  // saved in Neon first ("Sent" only after the save), then the automatic reply
  const send = async (body: string, answer?: string): Promise<boolean> => {
    if (myNo == null || !canSend || save.isPending || typing) return false;
    setError(null);
    try {
      await save.mutateAsync({
        upserts: [{ table: 'support_chat_messages', rows: [row(body, false)] }],
      } as never);
      void refetch();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
      return false;
    }
    setTyping(true);
    window.setTimeout(() => {
      save
        .mutateAsync({
          upserts: [{ table: 'support_chat_messages', rows: [row(autoAnswer(tx, body, answer), true)] }],
        } as never)
        .then(
          () => void refetch(),
          (err: unknown) => setError(err instanceof Error ? err.message : String(err)),
        )
        .finally(() => setTyping(false));
    }, AUTO_REPLY_MS);
    return true;
  };

  return (
    <Portal>
      {/* 15 Dec 2026, Heeba: the Create Support Ticket drawer's frame (glass panel, header, white section card). */}
      <div className="tr-drawer__scrim" onClick={onClose} />
      <section
        className={`tr-drawer lc-drawer${swapped ? ' is-swap' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-label={tx('live.title')}
      >
        <div className="tr-drawer__head">
          <span className="tr-drawer__icon">
            <Ico d={I.chat} size={17} />
          </span>
          <div className="sc-swapin" style={{ minWidth: 0, flex: 1 }}>
            <div className="tr-drawer__title">{tx('live.title')}</div>
            <div className="tr-drawer__sub">{tx('live.sub')}</div>
          </div>
          {tabs}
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
        <div className="tr-drawer__body sc-swapin">
          <ChatView
            name={me}
            messages={thread}
            typing={typing}
            busy={save.isPending}
            canSend={canSend}
            loadError={q.error?.message ?? null}
            error={error}
            onSend={send}
          />
        </div>
      </section>
    </Portal>
  );
}
