// Light rich text for Support Centre (16 Dec 2026, the brief #7): the Email Support message box's
// formatting (bold, italic, bullet / numbered list, quote, link) as one shared piece, so Add Ticket's
// description, comments and Email Support write and show the same stored text. The text is stored as
// light markdown (**bold**, _italic_, "- ", "1. ", "> ", [text](https://…)) in the existing text
// columns; plain text without marks shows as before.
import { Fragment, useRef, type KeyboardEvent, type ReactNode } from 'react';
import { useT } from '@iotify/ui';
import { NS } from './locales';

export type FormatKind = 'bold' | 'italic' | 'ul' | 'ol' | 'quote' | 'link';

/** Inline marks: **bold**, _italic_, [text](https://…). */
export function inline(text: string, key: string): ReactNode[] {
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
export function Formatted({ text }: { text: string }) {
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

/** The text without its marks (one line previews, search, counts). */
export const plainText = (text?: string | null) =>
  (text ?? '')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/_([^_]+)_/g, '$1')
    .replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '$1')
    .replace(/^\s*([-*]|\d+\.|>) ?/gm, '');

/** One formatting step on a text box's selection: wraps it (bold, italic, link) or prefixes the
 *  selected lines (lists, quote). Returns the new text and the selection to restore. */
export function applyFormat(
  value: string,
  a: number,
  b: number,
  kind: FormatKind,
  placeholder: { text: string; link: string },
): { next: string; caretA: number; caretB: number } {
  const sel = value.slice(a, b);
  if (kind === 'bold' || kind === 'italic' || kind === 'link') {
    const word = sel || (kind === 'link' ? placeholder.link : placeholder.text);
    const wrapped =
      kind === 'bold' ? `**${word}**` : kind === 'italic' ? `_${word}_` : `[${word}](https://)`;
    const caretA = a + (kind === 'bold' ? 2 : 1);
    return { next: value.slice(0, a) + wrapped + value.slice(b), caretA, caretB: caretA + word.length };
  }
  const lineStart = value.lastIndexOf('\n', a - 1) + 1;
  const lines = (value.slice(lineStart, b) || '').split('\n');
  const done = lines
    .map((l, i) => (kind === 'ul' ? `- ${l}` : kind === 'ol' ? `${i + 1}. ${l}` : `> ${l}`))
    .join('\n');
  const caret = lineStart + done.length;
  return { next: value.slice(0, lineStart) + done + value.slice(b), caretA: caret, caretB: caret };
}

const ICONS: Record<FormatKind, string> = {
  bold: '<path d="M7 5h6a3.5 3.5 0 0 1 0 7H7z"/><path d="M7 12h7a3.5 3.5 0 0 1 0 7H7z"/>',
  italic: '<path d="M14 5h-4M14 19h-4M14 5l-4 14"/>',
  ul: '<path d="M9 6h11M9 12h11M9 18h11"/><circle cx="4.5" cy="6" r="1"/><circle cx="4.5" cy="12" r="1"/><circle cx="4.5" cy="18" r="1"/>',
  ol: '<path d="M10 6h10M10 12h10M10 18h10"/><path d="M4 5h1v4M4 9h2M4 14h2l-2 3h2"/>',
  quote: '<path d="M7 7h4v4c0 3-2 5-4 5M14 7h4v4c0 3-2 5-4 5"/>',
  link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
};
const KINDS: FormatKind[] = ['bold', 'italic', 'ul', 'ol', 'quote', 'link'];
const LABEL: Record<FormatKind, string> = {
  bold: 'mail.fmtBold',
  italic: 'mail.fmtItalic',
  ul: 'mail.fmtUl',
  ol: 'mail.fmtOl',
  quote: 'mail.fmtQuote',
  link: 'mail.fmtLink',
};

/** Email Support's formatting bar (same buttons, separators and look, `.ef-tools`). */
export function FormatBar({ onFormat }: { onFormat: (kind: FormatKind) => void }) {
  const tx = useT(NS);
  return (
    <div className="ef-tools" role="toolbar" aria-label={tx('mail.fmtBar')}>
      {KINDS.map((kind, i) => (
        <Fragment key={kind}>
          {(i === 2 || i === 4 || i === 5) && <span className="ef-sep" aria-hidden="true" />}
          <button
            type="button"
            title={tx(LABEL[kind])}
            aria-label={tx(LABEL[kind])}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => onFormat(kind)}
          >
            <svg
              width={13}
              height={13}
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth={2.2}
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
              dangerouslySetInnerHTML={{ __html: ICONS[kind] }}
            />
          </button>
        </Fragment>
      ))}
    </div>
  );
}

/** A text box with Email Support's formatting bar, in Email Support's box look (`.ef-box`). */
export function RichTextArea({
  id,
  value,
  onChange,
  maxLength,
  placeholder,
  label,
  onKeyDown,
  className = '',
  autoFocus,
}: {
  id?: string;
  value: string;
  onChange: (v: string) => void;
  maxLength: number;
  placeholder?: string;
  label?: string;
  onKeyDown?: (e: KeyboardEvent<HTMLTextAreaElement>) => void;
  className?: string;
  autoFocus?: boolean;
}) {
  const tx = useT(NS);
  const area = useRef<HTMLTextAreaElement>(null);
  const format = (kind: FormatKind) => {
    const el = area.current;
    if (!el) return;
    const r = applyFormat(el.value, el.selectionStart, el.selectionEnd, kind, {
      text: tx('mail.fmtText'),
      link: tx('mail.fmtLinkText'),
    });
    onChange(r.next.slice(0, maxLength));
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(r.caretA, r.caretB);
    });
  };
  return (
    <div className={`ef-box rt-box ${className}`}>
      <FormatBar onFormat={format} />
      <textarea
        ref={area}
        id={id}
        value={value}
        maxLength={maxLength}
        placeholder={placeholder}
        aria-label={label}
        autoFocus={autoFocus}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={onKeyDown}
      />
    </div>
  );
}
