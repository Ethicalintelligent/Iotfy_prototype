// Support Centre › Live Chat (14 Dec 2026, Heeba; table gps.support_chat_messages, migration core 039,
// core change request 024). Real messages only: nothing is generated and nobody answers automatically.
//  • One design for every user, the Company Admin's (Heeba, the same day: no separate fleet-user rules):
//    the user chats with the EIT Support Team in their own conversation (company_id + user_id).
//  • The EIT Support Team's replies are rows with from_support = true, written by EIT staff (their side,
//    in the Admin Console, is not built yet); they show here with "Support team".
//  • Support sessions (view-only, platform rule): read, cannot send.
// A message shows "Sent" only after Neon saved it ("Seen" once support read it); a failed save shows
// Neon's exact text and keeps the draft. New messages: re-read every 5 s while open (no live socket yet).
import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { useAuth } from '@iotify/auth';
import { useSaveBatch, useSupportChatMessages, type SupportChatMessagesRow } from '@iotify/data';
import { useT } from '@iotify/ui';
import { Portal } from './dialogs';
import { whenShort } from './ref-ui';
import { NS } from './locales';
import type { TicketRole } from '../../tickets';

const POLL_MS = 5000;
const MAX_LEN = 2000;

type Msg = SupportChatMessagesRow;
const time = (m: Msg) => Date.parse(m.created_at ?? '') || 0;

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
  min: '<path d="M5 12h14"/>',
  max: '<path d="M6 15l6-6 6 6"/>',
  x: '<path d="M18 6 6 18M6 6l12 12"/>',
  send: '<path d="m22 2-7 20-4-9-9-4Z"/><path d="M22 2 11 13"/>',
};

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

  const [min, setMin] = useState(false);
  const [draft, setDraft] = useState('');
  const [error, setError] = useState<string | null>(null);

  // re-read while the window is open
  const refetch = q.refetch;
  useEffect(() => {
    if (min) return;
    const h = window.setInterval(() => void refetch(), POLL_MS);
    return () => window.clearInterval(h);
  }, [min, refetch]);

  const thread = useMemo(() => [...(q.data ?? [])].sort((a, b) => time(a) - time(b)), [q.data]);

  // Support's replies are read when the window shows them (not in a view-only session).
  const unreadIds = thread
    .filter((m) => m.from_support && !m.read_at)
    .map((m) => m.id)
    .join(',');
  useEffect(() => {
    if (!unreadIds || min || role === 'viewer') return;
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
  }, [unreadIds, min, role]);

  // keep the newest message in view
  const listRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [thread.length, min]);

  // Esc minimises (the page's other layers keep their own Esc)
  useEffect(() => {
    const key = (e: globalThis.KeyboardEvent) => {
      if (e.key === 'Escape' && !min) {
        e.stopPropagation();
        setMin(true);
      }
    };
    document.addEventListener('keydown', key, true);
    return () => document.removeEventListener('keydown', key, true);
  }, [min]);

  const send = async () => {
    const body = draft.trim();
    if (!body || myNo == null || !canSend || save.isPending) return;
    setError(null);
    const now = new Date().toISOString();
    const row: Msg = {
      id: `${companyId}-CHAT-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
      company_id: Number(companyId),
      user_id: myNo,
      author_id: myNo,
      author_name: me,
      from_support: false,
      body,
      created_at: now,
      updated_at: now,
    };
    try {
      await save.mutateAsync({ upserts: [{ table: 'support_chat_messages', rows: [row] }] } as never);
      setDraft('');
      void refetch();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  };
  const onKey = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      void send();
    }
  };

  const unread = thread.filter((m) => m.from_support && !m.read_at).length;

  return (
    <Portal>
      <section className={`lc${min ? ' is-min' : ''}`} role="dialog" aria-label={tx('live.title')}>
        <header className="lc-head" onClick={min ? () => setMin(false) : undefined}>
          <span className="lc-tile">
            <Ico d={I.chat} size={15} />
          </span>
          <div className="lc-titles">
            <div>{tx('live.title')}</div>
            <div>{tx('live.sub')}</div>
          </div>
          {min && unread > 0 && <span className="lc-badge">{unread}</span>}
          <button
            type="button"
            className="lc-hbtn"
            title={min ? tx('live.restore') : tx('live.minimise')}
            aria-label={min ? tx('live.restore') : tx('live.minimise')}
            onClick={(e) => {
              e.stopPropagation();
              setMin((v) => !v);
            }}
          >
            <Ico d={min ? I.max : I.min} />
          </button>
          <button
            type="button"
            className="lc-hbtn"
            title={tx('common.close')}
            aria-label={tx('common.close')}
            onClick={(e) => {
              e.stopPropagation();
              onClose();
            }}
          >
            <Ico d={I.x} />
          </button>
        </header>

        {!min && (
          <>
            {q.error && (
              <div className="lc-err" role="alert">
                {q.error.message}
              </div>
            )}
            <div className="lc-msgs" ref={listRef}>
              {q.isLoading && <div className="lc-empty">{tx('live.loading')}</div>}
              {!q.isLoading && !thread.length && <div className="lc-empty">{tx('live.startHint')}</div>}
              {thread.map((m) => {
                const mine = !m.from_support;
                return (
                  <div key={m.id} className={`lc-msg${mine ? ' is-mine' : ''}`}>
                    {!mine && (
                      <div className="lc-msg__who">{`${m.author_name} · ${tx('live.supportTeam')}`}</div>
                    )}
                    <div className="lc-bubble" dir="auto">
                      {m.body}
                    </div>
                    <div className="lc-msg__meta">
                      {whenShort(m.created_at)}
                      {mine && ` · ${m.read_at ? tx('live.seen') : tx('live.sent')}`}
                    </div>
                  </div>
                );
              })}
            </div>
            {error && (
              <div className="lc-err" role="alert">
                {error}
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
                  disabled={!draft.trim() || save.isPending}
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
    </Portal>
  );
}
