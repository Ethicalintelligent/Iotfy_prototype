// The operator's phone icon on Tracking's vehicle list cards (30 Dec 2026, prompt P-0144).
import { useEffect, useState } from 'react';
import { T } from '../locales';

/** Copy a text: the Clipboard API, else a hidden text box (pages without clipboard permission). */
async function copyText(v: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(v);
      return true;
    }
  } catch {
    /* falls back below */
  }
  try {
    const t = document.createElement('textarea');
    t.value = v;
    t.setAttribute('readonly', '');
    t.style.cssText = 'position:fixed;opacity:0;pointer-events:none';
    document.body.appendChild(t);
    t.select();
    const ok = document.execCommand('copy');
    t.remove();
    return ok;
  } catch {
    return false;
  }
}

/**
 * The operator's contact number on the vehicle list card (30 Dec 2026, the developer's request; prompt P-0144):
 * only a phone icon after the vehicle type (the card no longer shows the operator's name and ID); hovering it shows
 * only the number in a dark bubble (P-0146: no name), a click copies the number ("Copied …" in the bubble for 1.6 s)
 * without selecting the vehicle. Not shown when nobody is assigned or the operator has no number.
 * A span with role="button", because the list card itself is a button.
 */
export function OperatorPhone({ phone }: { phone: string }) {
  const [hover, setHover] = useState(false);
  const [copied, setCopied] = useState<null | boolean>(null);
  useEffect(() => {
    if (copied == null) return;
    const id = setTimeout(() => setCopied(null), 1600);
    return () => clearTimeout(id);
  }, [copied]);
  const tip = copied == null ? phone : T(copied ? 'list.phoneCopied' : 'list.phoneCopyFailed', { v: phone });
  return (
    <span style={{ position: 'relative', display: 'inline-flex', flexShrink: 0 }}>
      <span
        role="button"
        tabIndex={0}
        className="td-opphone"
        aria-label={T('list.operatorPhone', { v: phone })}
        onMouseEnter={() => setHover(true)}
        onMouseLeave={() => setHover(false)}
        onFocus={() => setHover(true)}
        onBlur={() => setHover(false)}
        onClick={(ev) => {
          ev.stopPropagation();
          ev.preventDefault();
          copyText(phone).then(setCopied);
        }}
        onKeyDown={(ev) => {
          if (ev.key !== 'Enter' && ev.key !== ' ') return;
          ev.stopPropagation();
          ev.preventDefault();
          copyText(phone).then(setCopied);
        }}
        style={{
          width: 18,
          height: 18,
          padding: 0,
          border: 'none',
          borderRadius: '50%',
          display: 'grid',
          placeItems: 'center',
          cursor: 'pointer',
          background: 'var(--stx-bg-e6f5ef, #E6F5EF)',
          color: 'var(--stx-fg-0e7f5e, #0E7F5E)',
        }}
      >
        {copied ? (
          <svg viewBox="0 0 24 24" width="11" height="11" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M20 6 9 17l-5-5" />
          </svg>
        ) : (
          <svg viewBox="0 0 24 24" width="10" height="10" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
          </svg>
        )}
      </span>
      {(hover || copied != null) && (
        <span
          role="status"
          style={{
            position: 'absolute',
            bottom: 'calc(100% + 6px)',
            left: '50%',
            transform: 'translateX(-50%)',
            padding: '4px 8px',
            borderRadius: 6,
            background: '#0B1B2B',
            color: '#fff',
            fontSize: 11,
            lineHeight: '14px',
            fontWeight: 600,
            whiteSpace: 'nowrap',
            unicodeBidi: 'isolate',
            boxShadow: '0 4px 12px rgba(1,29,50,.24)',
            pointerEvents: 'none',
            zIndex: 20,
          }}
        >
          {tip}
        </span>
      )}
    </span>
  );
}

