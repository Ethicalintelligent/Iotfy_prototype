// Support Centre › Email Support (15 Dec 2026, Heeba: "like Live Chat, email support should let the user
// send a mail from here itself"; table gps.support_emails, migration core 040, core change request 025).
//  • A right-hand drawer laid out like Heeba's reference (an Activity feed, same day): the writing box on
//    top (Subject, a formatting bar: bold, italic, bullet list, numbered list, quote, link; message;
//    "Ctrl + Enter to send"; attach + Send), then a timeline of the user's emails, newest first:
//    "<name> sent an email", subject, "To: EIT Support Team", the message in a grey box, date · time,
//    and a "<name> attached a file" entry per file.
//  • Formatting is kept as light markdown in the stored text (**bold**, _italic_, "- ", "1. ", "> ",
//    [text](url)) and shown formatted in the timeline (no HTML is stored or injected).
//  • The prototype has no mail server: the saved row is the sent email. Nothing is generated.
//  • Reply (16 Dec 2026, Heeba): each email received from EIT Support has a Reply button; it fills the
//    Subject with "Re: <subject>", shows "Replying to …" above the box (× cancels) and puts the cursor in
//    the message. The reply is saved like any email (no link column; the subject ties it together).
//  • Support sessions (view-only, platform rule): can read the timeline, cannot send.
// A failed save shows Neon's exact text and keeps the draft.
import { Fragment, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useAuth } from '@iotify/auth';
import { useSaveBatch, useSupportEmails, type SupportEmailsRow } from '@iotify/data';
import { useT } from '@iotify/ui';
import { Portal } from './dialogs';
import { NS } from './locales';
import { fmtDate } from '../shared/time';
import type { TicketRole } from '../../tickets';

const MAX_SUBJECT = 200;
const MAX_BODY = 5000;
const MAX_FILE = 1048576;
const MAX_FILES = 3;

type Mail = SupportEmailsRow;
type File64 = { name: string; size: number; type: string; data: string };
const time = (m: Mail) => Date.parse(m.created_at ?? '') || 0;
const filesOf = (m: Mail): File64[] =>
  Array.isArray(m.attachments) ? (m.attachments as File64[]) : [];
/** Incoming replies: direction 'in' (core 042); the user's own emails are 'out'. */
const isIncoming = (m: Mail) => m.direction === 'in';
/** The record's own status, shown only when it is one the popup knows; nothing is invented. */
const STATUSES = ['Sent', 'Delivered', 'Failed', 'Received', 'Read'] as const;
type Status = (typeof STATUSES)[number];
const statusOf = (m: Mail): Status | null =>
  (STATUSES as readonly string[]).includes(m.status ?? '') ? (m.status as Status) : null;
/** CC when the record has one. */
const ccOf = (m: Mail): string | null => m.cc?.trim() || null;
/** Opens a stored file in a new tab (browsers block opening data: links directly). */
const openFile = (f: File64) => {
  void fetch(f.data)
    .then((r) => r.blob())
    .then((b) => {
      const url = URL.createObjectURL(b);
      window.open(url, '_blank', 'noopener');
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    });
};
const kb = (n: number) =>
  n >= 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`;
const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join('') || 'ME';
const clock = (iso?: string | null) => {
  if (!iso) return '';
  const d = new Date(iso);
  return d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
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
  mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>',
  x: '<path d="M18 6 6 18M6 6l12 12"/>',
  send: '<path d="m22 2-7 20-4-9-9-4Z"/><path d="M22 2 11 13"/>',
  clip: '<path d="m21.4 11.1-9.2 9.2a6 6 0 0 1-8.5-8.5l9.2-9.2a4 4 0 0 1 5.7 5.7l-9.2 9.2a2 2 0 0 1-2.8-2.8l8.5-8.5"/>',
  upload:
    '<path d="M12 15V4"/><path d="m7 9 5-5 5 5"/><path d="M5 15v4a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-4"/>',
  bold: '<path d="M7 5h6a3.5 3.5 0 0 1 0 7H7z"/><path d="M7 12h7a3.5 3.5 0 0 1 0 7H7z"/>',
  italic: '<path d="M14 5h-4M14 19h-4M14 5l-4 14"/>',
  ul: '<path d="M9 6h11M9 12h11M9 18h11"/><circle cx="4.5" cy="6" r="1"/><circle cx="4.5" cy="12" r="1"/><circle cx="4.5" cy="18" r="1"/>',
  ol: '<path d="M10 6h10M10 12h10M10 18h10"/><path d="M4 5h1v4M4 9h2M4 14h2l-2 3h2"/>',
  quote: '<path d="M7 7h4v4c0 3-2 5-4 5M14 7h4v4c0 3-2 5-4 5"/>',
  reply: '<path d="M9 17 4 12l5-5"/><path d="M20 18v-2a4 4 0 0 0-4-4H4"/>',
  inbox:
    '<path d="M22 12h-6l-2 3h-4l-2-3H2"/><path d="M5.5 5.1 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.5-6.9A2 2 0 0 0 16.8 4H7.2a2 2 0 0 0-1.7 1.1Z"/>',
  open: '<path d="M15 3h6v6"/><path d="M10 14 21 3"/><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>',
  download: '<path d="M12 3v12"/><path d="m7 10 5 5 5-5"/><path d="M5 21h14"/>',
  link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
};

/** Inline marks: **bold**, _italic_, [text](https://…). */
function inline(text: string, key: string): ReactNode[] {
  const out: ReactNode[] = [];
  const re = /\*\*([^*]+)\*\*|_([^_]+)_|\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g;
  let last = 0;
  let m: RegExpExecArray | null;
  let i = 0;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index));
    const k = `${key}-${i++}`;
    if (m[1] != null) out.push(<b key={k}>{m[1]}</b>);
    else if (m[2] != null) out.push(<i key={k}>{m[2]}</i>);
    else
      out.push(
        <a key={k} href={m[4]} target="_blank" rel="noopener noreferrer">
          {m[3]}
        </a>,
      );
    last = re.lastIndex;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

/** The stored light markdown as React: paragraphs, "- " / "1. " lists, "> " quotes. */
function Formatted({ text }: { text: string }) {
  const blocks: ReactNode[] = [];
  const lines = text.split('\n');
  let i = 0;
  while (i < lines.length) {
    const l = lines[i]!;
    const k = `b${i}`;
    if (/^\s*[-*] /.test(l) || /^\s*\d+\. /.test(l)) {
      const ordered = /^\s*\d+\. /.test(l);
      const items: ReactNode[] = [];
      while (
        i < lines.length &&
        (ordered ? /^\s*\d+\. /.test(lines[i]!) : /^\s*[-*] /.test(lines[i]!))
      ) {
        items.push(<li key={i}>{inline(lines[i]!.replace(/^\s*([-*]|\d+\.) /, ''), `l${i}`)}</li>);
        i++;
      }
      blocks.push(ordered ? <ol key={k}>{items}</ol> : <ul key={k}>{items}</ul>);
      continue;
    }
    if (/^> ?/.test(l)) {
      const q: string[] = [];
      while (i < lines.length && /^> ?/.test(lines[i]!)) q.push(lines[i++]!.replace(/^> ?/, ''));
      blocks.push(
        <blockquote key={k}>
          {q.map((x, j) => (
            <Fragment key={j}>
              {j > 0 && <br />}
              {inline(x, `${k}-${j}`)}
            </Fragment>
          ))}
        </blockquote>,
      );
      continue;
    }
    if (!l.trim()) {
      i++;
      continue;
    }
    const p: string[] = [];
    while (
      i < lines.length &&
      lines[i]!.trim() &&
      !/^\s*([-*]|\d+\.) /.test(lines[i]!) &&
      !/^> ?/.test(lines[i]!)
    )
      p.push(lines[i++]!);
    blocks.push(
      <p key={k}>
        {p.map((x, j) => (
          <Fragment key={j}>
            {j > 0 && <br />}
            {inline(x, `${k}-${j}`)}
          </Fragment>
        ))}
      </p>,
    );
  }
  return <>{blocks}</>;
}

export function EmailSupport({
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
  const myMail = (auth.user as { email?: string } | null)?.email ?? null;
  const myNo = auth.user?.id == null ? null : Number(auth.user.id);
  const canSend = role !== 'viewer' && myNo != null;

  const q = useSupportEmails(
    { company_id: Number(companyId), user_id: myNo ?? -1 },
    { enabled: myNo != null },
  );
  const save = useSaveBatch();

  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [files, setFiles] = useState<File64[]>([]);
  const [note, setNote] = useState<{ text: string; error?: boolean } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const area = useRef<HTMLTextAreaElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  /** The received email being answered (Reply), or null for a new email. */
  const [replyTo, setReplyTo] = useState<Mail | null>(null);
  const startReply = (m: Mail) => {
    const subj = (m.subject ?? '').trim();
    setReplyTo(m);
    setSubject((/^re:/i.test(subj) ? subj : `Re: ${subj}`).slice(0, MAX_SUBJECT));
    setNote(null);
    bodyRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
    requestAnimationFrame(() => area.current?.focus());
  };
  const cancelReply = () => {
    setReplyTo(null);
    setSubject('');
  };

  const sent = useMemo(() => [...(q.data ?? [])].sort((a, b) => time(b) - time(a)), [q.data]);

  // Esc closes the drawer (the page's other layers keep their own Esc)
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    document.addEventListener('keydown', key, true);
    return () => document.removeEventListener('keydown', key, true);
  }, [onClose]);

  const pick = (list: FileList | null) => {
    if (!list) return;
    for (const f of Array.from(list)) {
      if (f.size > MAX_FILE) {
        setNote({ text: tx('mail.tooLarge', { name: f.name }), error: true });
        continue;
      }
      const rd = new FileReader();
      rd.onload = () =>
        setFiles((p) => {
          if (p.length >= MAX_FILES) {
            setNote({ text: tx('mail.maxFiles', { n: MAX_FILES }), error: true });
            return p;
          }
          return [...p, { name: f.name, size: f.size, type: f.type, data: String(rd.result) }];
        });
      rd.readAsDataURL(f);
    }
  };

  // Formatting bar: wraps the selection (bold, italic, link) or prefixes the selected lines (lists, quote).
  const format = (kind: 'bold' | 'italic' | 'ul' | 'ol' | 'quote' | 'link') => {
    const el = area.current;
    if (!el) return;
    const { selectionStart: a, selectionEnd: b, value } = el;
    const sel = value.slice(a, b);
    let next = value;
    let caretA = a;
    let caretB = b;
    if (kind === 'bold' || kind === 'italic' || kind === 'link') {
      const word = sel || tx(kind === 'link' ? 'mail.fmtLinkText' : 'mail.fmtText');
      const wrapped =
        kind === 'bold' ? `**${word}**` : kind === 'italic' ? `_${word}_` : `[${word}](https://)`;
      next = value.slice(0, a) + wrapped + value.slice(b);
      const lead = kind === 'bold' ? 2 : 1;
      caretA = a + lead;
      caretB = caretA + word.length;
    } else {
      const lineStart = value.lastIndexOf('\n', a - 1) + 1;
      const block = value.slice(lineStart, b) || '';
      const lines = block.split('\n');
      const done = lines
        .map((l, i) => (kind === 'ul' ? `- ${l}` : kind === 'ol' ? `${i + 1}. ${l}` : `> ${l}`))
        .join('\n');
      next = value.slice(0, lineStart) + done + value.slice(b);
      caretA = caretB = lineStart + done.length;
    }
    setBody(next.slice(0, MAX_BODY));
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(caretA, caretB);
    });
  };

  const ready = subject.trim().length > 0 && body.trim().length > 0;
  const send = async () => {
    if (!ready || myNo == null || !canSend || save.isPending) return;
    setNote(null);
    const now = new Date().toISOString();
    const row: Mail = {
      id: `${companyId}-MAIL-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
      company_id: Number(companyId),
      user_id: myNo,
      author_name: me,
      from_email: myMail,
      subject: subject.trim(),
      body: body.trim(),
      attachments: files,
      status: 'Sent',
      created_at: now,
      updated_at: now,
    };
    try {
      await save.mutateAsync({ upserts: [{ table: 'support_emails', rows: [row] }] } as never);
      setSubject('');
      setBody('');
      setFiles([]);
      setReplyTo(null);
      setNote({ text: tx('mail.sentOk') });
      void q.refetch();
    } catch (err) {
      setNote({ text: err instanceof Error ? err.message : String(err), error: true });
    }
  };

  const stamp = (iso?: string | null) => `${fmtDate(iso ?? '')} · ${clock(iso)}`;
  const tools: [keyof typeof I, 'bold' | 'italic' | 'ul' | 'ol' | 'quote' | 'link', string][] = [
    ['bold', 'bold', tx('mail.fmtBold')],
    ['italic', 'italic', tx('mail.fmtItalic')],
    ['ul', 'ul', tx('mail.fmtUl')],
    ['ol', 'ol', tx('mail.fmtOl')],
    ['quote', 'quote', tx('mail.fmtQuote')],
    ['link', 'link', tx('mail.fmtLink')],
  ];

  return (
    <Portal>
      {/* 15 Dec 2026, Heeba: the Create Support Ticket drawer's frame (glass panel, header, white section cards). */}
      <div className="tr-drawer__scrim" onClick={onClose} />
      <section
        className="tr-drawer em-drawer"
        role="dialog"
        aria-modal="true"
        aria-label={tx('mail.title')}
      >
        <div className="tr-drawer__head">
          <span className="tr-drawer__icon">
            <Ico d={I.mail} size={17} />
          </span>
          <div style={{ minWidth: 0 }}>
            <div className="tr-drawer__title">{tx('mail.title')}</div>
            <div className="tr-drawer__sub">{tx('mail.sub')}</div>
          </div>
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

        <div className="tr-drawer__body ef" ref={bodyRef}>
          <section className="tr-sec">
            <div className="tr-sec__head">
              <Ico d={I.mail} size={16} />
              {tx('mail.newEmail')}
            </div>
            {canSend ? (
              <div className="ef-compose">
                {/* 15 Dec 2026, Heeba: the profile initials sit inside the message box, on the "To" row. */}
                <div className="ef-box">
                  {replyTo && (
                    <div className="em-replying" role="status">
                      <Ico d={I.reply} size={13} />
                      <span className="em-replying__text" dir="auto">
                        {tx('mail.replyingTo')} <b>{replyTo.subject}</b> ·{' '}
                        {stamp(replyTo.created_at)}
                      </span>
                      <button
                        type="button"
                        title={tx('mail.cancelReply')}
                        aria-label={tx('mail.cancelReply')}
                        onClick={cancelReply}
                      >
                        <Ico d={I.x} size={11} />
                      </button>
                    </div>
                  )}
                  <div className="ef-to">
                    <span className="ef-av" aria-hidden="true">
                      {initials(me)}
                    </span>
                    <span>{tx('mail.to')}:</span>
                    <b>{tx('mail.toValue')}</b>
                  </div>
                  <label className="ef-subjrow">
                    <span className="ef-lbl">{tx('mail.subject')}</span>
                    <input
                      className="ef-subj"
                      value={subject}
                      maxLength={MAX_SUBJECT}
                      placeholder={tx('mail.subjectPh')}
                      onChange={(e) => setSubject(e.target.value)}
                    />
                  </label>
                  <span className="ef-lbl ef-lbl--msg">{tx('mail.message')}</span>
                  <div className="ef-tools" role="toolbar" aria-label={tx('mail.fmtBar')}>
                    {tools.map(([icon, kind, label], i) => (
                      <Fragment key={kind}>
                        {(i === 2 || i === 4 || i === 5) && (
                          <span className="ef-sep" aria-hidden="true" />
                        )}
                        <button
                          type="button"
                          title={label}
                          aria-label={label}
                          onMouseDown={(e) => e.preventDefault()}
                          onClick={() => format(kind)}
                        >
                          <Ico d={I[icon]} size={13} />
                        </button>
                      </Fragment>
                    ))}
                  </div>
                  <textarea
                    ref={area}
                    value={body}
                    maxLength={MAX_BODY}
                    placeholder={tx('mail.messagePh')}
                    aria-label={tx('mail.message')}
                    onChange={(e) => setBody(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
                        e.preventDefault();
                        void send();
                      }
                    }}
                  />
                  {files.length > 0 && (
                    <div className="ef-files">
                      {files.map((f, i) => (
                        <span
                          key={f.name + i}
                          className="em-pill"
                          title={`${f.name} · ${kb(f.size)}`}
                        >
                          <span>{f.name}</span>
                          <button
                            type="button"
                            aria-label={tx('mail.remove', { name: f.name })}
                            onClick={() => setFiles((p) => p.filter((_, j) => j !== i))}
                          >
                            <Ico d={I.x} size={10} />
                          </button>
                        </span>
                      ))}
                    </div>
                  )}
                  <div className="ef-foot">
                    <small>{tx('mail.hint', { n: MAX_FILES })}</small>
                    <button
                      type="button"
                      className="ef-attach"
                      title={tx('mail.attach')}
                      aria-label={tx('mail.attach')}
                      disabled={files.length >= MAX_FILES}
                      onClick={() => fileRef.current?.click()}
                    >
                      <Ico d={I.clip} size={13} />
                    </button>
                    <input
                      ref={fileRef}
                      type="file"
                      multiple
                      hidden
                      onChange={(e) => {
                        pick(e.target.files);
                        e.target.value = '';
                      }}
                    />
                    <button
                      type="button"
                      className="em-send"
                      disabled={!ready || save.isPending}
                      title={ready ? tx('mail.send') : tx('mail.needFields')}
                      onClick={() => void send()}
                    >
                      <Ico d={I.send} size={13} />
                      {save.isPending ? tx('mail.sending') : tx('mail.send')}
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <div className="lc-ro">{tx('mail.readOnly')}</div>
            )}
          </section>

          {note && (
            <div
              className={note.error ? 'lc-err ef-note' : 'em-ok ef-note'}
              role={note.error ? 'alert' : 'status'}
            >
              {note.text}
            </div>
          )}
          {q.error && (
            <div className="lc-err ef-note" role="alert">
              {q.error.message}
            </div>
          )}

          <section className="tr-sec">
            <div className="tr-sec__head">
              <Ico d={I.send} size={16} />
              {tx('mail.sentEmails')}
            </div>
            {/* 15 Dec 2026, Heeba: one card per email (no chat bubbles), newest first: direction mark,
                subject, status, From / To (CC when the record has one), the full message, date · time and
                its attachments (open / download). Statuses are the record's own; nothing is invented. */}
            <ol className="ef-feed em-feed" aria-label={tx('mail.sentEmails')}>
              {q.isLoading && <li className="lc-empty">{tx('live.loading')}</li>}
              {!q.isLoading && !sent.length && <li className="lc-empty">{tx('mail.none')}</li>}
              {sent.map((m) => {
                const incoming = isIncoming(m);
                const st = statusOf(m);
                const cc = ccOf(m);
                const files = filesOf(m);
                const sender = incoming ? m.author_name || tx('mail.toValue') : m.author_name;
                return (
                  <li key={m.id} className={`ef-item em-rec ${incoming ? 'is-in' : 'is-out'}`}>
                    <span
                      className="ef-ic em-dir"
                      title={incoming ? tx('mail.incoming') : tx('mail.outgoing')}
                    >
                      <Ico d={incoming ? I.inbox : I.send} size={13} />
                    </span>
                    <article className="em-card">
                      <header className="em-card__head">
                        <h4 className="em-card__subj" dir="auto">
                          {m.subject}
                        </h4>
                        {m.demo && <span className="tr-demo em-demo">{tx('mail.demo')}</span>}
                        {st && (
                          <span className={`em-st is-${st.toLowerCase()}`}>
                            {tx(`mail.st.${st}`)}
                          </span>
                        )}
                      </header>
                      <dl className="em-card__meta">
                        <div>
                          <dt>{tx('mail.from')}:</dt>
                          <dd dir="auto">
                            <b>{sender}</b>
                            {m.from_email && (
                              <span className="em-addr">&lt;{m.from_email}&gt;</span>
                            )}
                          </dd>
                        </div>
                        <div>
                          <dt>{tx('mail.to')}:</dt>
                          <dd dir="auto">{incoming ? me : tx('mail.toValue')}</dd>
                        </div>
                        {cc && (
                          <div>
                            <dt>{tx('mail.cc')}:</dt>
                            <dd dir="auto">{cc}</dd>
                          </div>
                        )}
                        <time className="em-card__time">{stamp(m.created_at)}</time>
                      </dl>
                      <div className="ef-body" dir="auto">
                        <Formatted text={m.body} />
                      </div>
                      {files.length > 0 && (
                        <ul
                          className="em-files"
                          aria-label={tx('mail.attachments', { n: files.length })}
                        >
                          {files.map((f, i) => (
                            <li key={i} className="em-file">
                              <Ico d={I.clip} size={12} />
                              <span className="em-file__name" title={f.name}>
                                {f.name}
                              </span>
                              <span className="em-file__size">{kb(f.size)}</span>
                              <button
                                type="button"
                                className="em-file__btn"
                                title={tx('mail.open')}
                                aria-label={`${tx('mail.open')} ${f.name}`}
                                onClick={() => openFile(f)}
                              >
                                <Ico d={I.open} size={12} />
                              </button>
                              <a
                                className="em-file__btn"
                                href={f.data}
                                download={f.name}
                                title={tx('mail.download')}
                                aria-label={`${tx('mail.download')} ${f.name}`}
                              >
                                <Ico d={I.download} size={12} />
                              </a>
                            </li>
                          ))}
                        </ul>
                      )}
                      {incoming && canSend && (
                        <footer className="em-card__foot">
                          <button
                            type="button"
                            className={`em-reply${replyTo?.id === m.id ? ' is-on' : ''}`}
                            title={tx('mail.replyTitle')}
                            onClick={() => startReply(m)}
                          >
                            <Ico d={I.reply} size={13} />
                            {tx('mail.reply')}
                          </button>
                        </footer>
                      )}
                    </article>
                  </li>
                );
              })}
            </ol>
          </section>
        </div>
      </section>
    </Portal>
  );
}
