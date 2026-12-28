// IT-0077: the account menu's right-hand panels (My Profile, Application Settings) exactly as the
// approved reference (EIT Track - Full Prototype): its glass panel, blurred scrim, cards, field
// boxes, buttons and select list, with the reference's own inline values. These panels follow the
// reference look in all three apps (flagged for the core owner: it differs from DESIGN_SYSTEM.md
// for the Admin Console and Partner Portal).
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';
import { useLanguage, useT } from '@iotify/ui';
import { NS } from '../locales';

/** The reference's colour variables (iterations/IT-0077/prototype/ref/vars.json). */
const REF_VARS = {
  '--eit-border-soft': '#F2F4F6',
  '--radius-xl': '12px',
  // the app's brand gradient and bright tone (the accent colour in the Customer Apps); the
  // fallbacks are the reference's own values, the same as the EIT green
  '--eit-grad-brand': 'var(--grad-brand, linear-gradient(90deg, #009863 0%, #005965 100%))',
  '--font-heading':
    '"Instrument Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", "Helvetica Neue", Arial, sans-serif',
  '--text-primary': '#011D32',
  '--text-muted': '#748093',
  '--radius-lg': '10px',
  '--eit-tint-green': '#E7F8EF',
  '--eit-success': '#009863',
  '--eit-teal-deep': '#0E7F5E',
  '--radius-md': '8px',
  '--border-inset-ring': 'inset 0 0 0 1.5px var(--accent-mint, #03AD86)',
  '--glow-brand': '0px 0px 8px 0px var(--accent-mint, #03AD86)',
  '--eit-muted': '#748093',
  '--eit-surface-sub': '#F9F9FB',
  '--border-inset-control': 'inset 0 0 0 1px #D7D8DB',
  '--eit-border': '#D7D8DB',
  '--eit-mint': 'var(--accent-mint, #03AD86)',
  // Panel colours as variables (the reference's literal values), so the dark theme can swap them.
  '--acc-panel': 'rgba(255, 255, 255, 0.72)',
  '--acc-panel-edge': 'rgba(255, 255, 255, 0.6)',
  '--acc-head': 'rgba(255, 255, 255, 0.4)',
  // dark only (28 Dec 2026, Heeba): the Manage drawers' header glow and divider; none in light
  '--acc-head-img': 'none',
  '--acc-head-line': 'transparent',
  '--acc-solid': 'rgb(255, 255, 255)',
  '--acc-card': 'rgba(255, 255, 255, 0.55)',
  '--acc-card-edge': 'rgba(255, 255, 255, 0.8)',
  '--acc-foot': 'rgba(255, 255, 255, 0.86)',
  '--acc-scrim': 'rgba(1, 29, 50, 0.32)',
  '--acc-soft-fg': 'rgb(75, 85, 99)',
  '--acc-ink': 'rgb(11, 27, 43)',
  '--acc-error': '#C62828',
  '--acc-ring-soft': '#e9ecef',
  '--acc-ring-tile': 'rgb(221, 225, 230)',
  '--acc-sel-bg': 'rgb(230, 245, 239)',
  '--acc-sel-fg': 'rgb(11, 110, 88)',
  '--acc-tick': '#12955F',
  '--acc-list-hover': '#f2f7f5',
} as CSSProperties;

/** Dark theme (Customer Apps): the same variables pointed at the dark tokens (tokens.css). */
const REF_DARK =
  "[data-theme='dark'] .acc-ref,[data-theme='dark'] .acc-ref-list{" +
  '--text-primary:var(--ink)!important;--text-muted:var(--muted)!important;' +
  '--eit-muted:var(--ink-soft)!important;--eit-surface-sub:var(--glass-navy-field)!important;' +
  '--eit-border:var(--border)!important;--eit-border-soft:var(--border)!important;' +
  '--border-inset-control:var(--ring-control)!important;--eit-tint-green:var(--tint-green)!important;' +
  '--eit-teal-deep:var(--link)!important;' +
  // 26 Dec 2026 (Heeba): the light glass in the side menu's navy, as every GPS Vehicle Tracking popup
  '--acc-panel:var(--glass-navy-panel)!important;--acc-panel-edge:var(--glass-navy-ring)!important;' +
  '--acc-head:var(--glass-navy-head)!important;' +
  // 28 Dec 2026 (Heeba): the header as Manage's Add Vehicle drawer in dark: top-right glow and a 1px divider
  '--acc-head-img:radial-gradient(120% 140% at 100% 0,rgba(0,152,99,.14),transparent 55%)!important;' +
  '--acc-head-line:var(--border)!important;--acc-solid:var(--surface-elevated)!important;' +
  '--acc-card:var(--glass-navy-card)!important;--acc-card-edge:var(--glass-navy-ring)!important;' +
  '--acc-foot:var(--glass-navy-foot)!important;--acc-scrim:var(--glass-navy-scrim)!important;' +
  '--acc-soft-fg:var(--ink-soft)!important;--acc-ink:var(--ink)!important;' +
  '--acc-error:var(--danger)!important;--acc-ring-soft:var(--border)!important;' +
  '--acc-ring-tile:var(--border)!important;--acc-sel-bg:var(--select-bg)!important;' +
  '--acc-sel-fg:var(--select-fg)!important;--acc-tick:var(--select-icon)!important;' +
  '--acc-list-hover:var(--surface-hover)!important;color-scheme:dark}';

export const REF_FONT =
  '"Instrument Sans", Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", "Helvetica Neue", Arial, sans-serif';

/** The reference's shared rules for these panels (close-button hover, focus rings, list hover). */
const REF_CSS =
  '.acc-ref *{box-sizing:border-box}' +
  '.acc-ref .scp4:hover{background:var(--eit-surface-sub) !important;color:var(--text-primary) !important}' +
  '.acc-ref :where(button,a,[role=button],[role=option]):focus-visible{outline:var(--accent-mint,#03ad86) solid 2px;outline-offset:2px}' +
  '.acc-ref input,.acc-ref select,.acc-ref textarea{outline:none}' +
  '.acc-ref input:focus,.acc-ref select:focus,.acc-ref textarea:focus{outline:none;box-shadow:inset 0 0 0 1.5px var(--eit-mint,#03AD86) !important}' +
  '.acc-ref-list [role=option]:hover{background:var(--acc-list-hover) !important}' +
  '.acc-ref-list input{outline:none}' +
  REF_DARK;

const NO_BORDER: CSSProperties = { border: 'none' };

export const S = {
  panel: {
    position: 'fixed',
    right: 0,
    top: 0,
    bottom: 0,
    width: 710,
    maxWidth: '92vw',
    background: 'var(--acc-panel)',
    backdropFilter: 'blur(20px) saturate(160%)',
    WebkitBackdropFilter: 'blur(20px) saturate(160%)',
    zIndex: 81,
    display: 'flex',
    flexDirection: 'column',
    boxShadow: 'rgba(0, 0, 0, 0.25) -12px 0px 40px, var(--acc-panel-edge) 1px 0px 0px inset',
  },
  scrim: {
    position: 'fixed',
    inset: 0,
    background: 'var(--acc-scrim)',
    backdropFilter: 'blur(3px)',
    WebkitBackdropFilter: 'blur(3px)',
    zIndex: 80,
  },
  head: {
    flexShrink: 0,
    display: 'flex',
    alignItems: 'center',
    gap: 12,
    // 24 Dec 2026 (Heeba): 56px like the Manage drawers' header (36px tile + 10px above and below; was 67px)
    padding: '10px 12px',
    // no divider under the header in light (24 Dec 2026, Heeba); dark has Manage's divider and glow (28 Dec)
    background: 'var(--acc-head-img), var(--acc-head)',
    boxShadow: 'inset 0 -1px 0 var(--acc-head-line)',
  },
  headTile: {
    width: 36,
    height: 36,
    borderRadius: 'var(--radius-xl)',
    background: 'var(--eit-grad-brand)',
    display: 'grid',
    placeItems: 'center',
    color: 'rgb(255, 255, 255)',
    flexShrink: 0,
    textShadow: 'rgba(1, 29, 50, 0.35) 0px 1px 2px',
  },
  headTitle: {
    fontFamily: 'var(--font-heading)',
    fontWeight: 600,
    fontSize: 16,
    color: 'var(--text-primary)',
  },
  headSub: { fontSize: 11.5, fontWeight: 600, color: 'var(--text-muted)' },
  close: {
    width: 26,
    height: 26,
    flexShrink: 0,
    ...NO_BORDER,
    borderRadius: 8,
    background: 'var(--acc-solid)',
    boxShadow: 'rgba(1, 29, 50, 0.06) 0px 1px 2px, rgba(1, 29, 50, 0.1) 0px 3px 10px',
    color: 'var(--acc-soft-fg)',
    display: 'grid',
    placeItems: 'center',
    cursor: 'pointer',
  },
  body: {
    flex: '1 1 0%',
    overflow: 'hidden auto',
    padding: 12,
    display: 'flex',
    flexDirection: 'column',
    gap: 12,
  },
  card: {
    borderRadius: 'var(--radius-lg)',
    background: 'var(--acc-card)',
    boxShadow: 'rgba(1, 29, 50, 0.08) 0px 4px 18px, var(--acc-card-edge) 0px 0px 0px 1px inset',
    padding: 12,
  },
  foot: {
    flexShrink: 0,
    position: 'relative',
    zIndex: 2,
    background: 'var(--acc-foot)',
    backdropFilter: 'blur(20px) saturate(160%)',
    WebkitBackdropFilter: 'blur(20px) saturate(160%)',
    padding: 12,
    borderTop: '1px solid var(--eit-border-soft)',
    display: 'flex',
    flexDirection: 'column',
    gap: 10,
  },
  footGrid: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 },
  // 24 Dec 2026 (Heeba): footer buttons as the Manage drawers' (34px, 8px corners, 1.5px ring, no glow)
  btnPrimary: {
    height: 34,
    borderRadius: 'var(--radius-sm)',
    ...NO_BORDER,
    background: 'var(--eit-grad-brand)',
    boxShadow: 'var(--border-inset-ring)',
    color: 'rgb(255, 255, 255)',
    fontFamily: 'inherit',
    fontWeight: 700,
    fontSize: 14,
    cursor: 'pointer',
  },
  btnSecondary: {
    height: 34,
    borderRadius: 'var(--radius-sm)',
    ...NO_BORDER,
    background: 'var(--acc-solid)',
    color: 'var(--text-primary)',
    fontFamily: 'inherit',
    fontWeight: 700,
    fontSize: 12,
    cursor: 'pointer',
  },
  label: {
    fontSize: 12,
    fontWeight: 600,
    color: 'var(--eit-muted)',
    marginBottom: 6,
    display: 'block',
  },
  input: {
    height: 32,
    padding: '0px 12px',
    borderRadius: 8,
    ...NO_BORDER,
    background: 'var(--eit-surface-sub)',
    boxShadow: 'var(--border-inset-control)',
    fontFamily: 'inherit',
    fontSize: 12,
    // The reference's inputs show the browser's regular weight (the shell styles inputs bolder).
    fontWeight: 400,
    color: 'var(--text-primary)',
    width: '100%',
    boxSizing: 'border-box',
  },
  error: {
    fontSize: 12,
    fontWeight: 600,
    color: 'var(--acc-error)',
    lineHeight: 1.45,
    overflowWrap: 'anywhere',
  },
} satisfies Record<string, CSSProperties>;

/** Right to left (Arabic): the panel sits on the left edge, its shadow and inner edge mirrored. */
const PANEL_RTL: CSSProperties = {
  ...S.panel,
  right: 'auto',
  left: 0,
  boxShadow: 'rgba(0, 0, 0, 0.25) 12px 0px 40px, var(--acc-panel-edge) -1px 0px 0px inset',
};

/** The reference's 15px line icon (stroke 2). */
export function RefIcon({
  size = 15,
  children,
  style,
}: {
  size?: number;
  children: ReactNode;
  style?: CSSProperties;
}) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      style={style}
    >
      {children}
    </svg>
  );
}

export const PENCIL = (
  <>
    <path d="M12 20h9" />
    <path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z" />
  </>
);
export const INFO = (
  <>
    <circle cx="12" cy="12" r="10" />
    <path d="M12 16v-4" />
    <path d="M12 8h.01" />
  </>
);
export const ID_CARD = (
  <>
    <rect width="18" height="14" x="3" y="5" rx="2" />
    <circle cx="9" cy="11" r="2" />
    <path d="M5 17c.6-1.5 2-2.5 4-2.5s3.4 1 4 2.5" />
    <path d="M15 10h4" />
    <path d="M15 13.5h3" />
  </>
);

/** The panel's close button (the reference's ".scp4"). */
export function CloseButton({ onClick, size = 15 }: { onClick: () => void; size?: number }) {
  const t = useT(NS);
  return (
    <button
      type="button"
      aria-label={t('common.close')}
      className="scp4"
      style={S.close}
      onClick={onClick}
    >
      <RefIcon size={size}>
        <path strokeWidth="2" vectorEffect="non-scaling-stroke" d="M18 6 6 18M6 6l12 12" />
      </RefIcon>
    </button>
  );
}

/**
 * The scrim and the glass panel, in a layer above the shell. Escape closes an open list first,
 * then the panel; a click on the scrim closes the panel.
 */
export function RefPanel({
  label,
  onClose,
  children,
}: {
  label: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const { dir } = useLanguage();
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (document.querySelector('.acc-ref-list')) return; // the list closes itself
      close.current();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);
  return createPortal(
    <div
      className="acc-ref"
      style={{
        ...REF_VARS,
        fontFamily: REF_FONT,
        color: 'var(--text-primary)',
        fontSize: 13,
        position: 'relative',
        zIndex: 4000,
      }}
    >
      <style>{REF_CSS}</style>
      <div style={S.scrim} onClick={onClose} />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={label}
        style={dir === 'rtl' ? PANEL_RTL : S.panel}
      >
        {children}
      </div>
    </div>,
    document.body,
  );
}

/** The panel header: brand tile with an icon, title, subtitle, close button. */
export function RefHead({
  icon,
  title,
  subtitle,
  onClose,
  style,
  titleSize = 16,
  closeSize,
}: {
  icon: ReactNode;
  title: string;
  subtitle: string;
  onClose: () => void;
  style?: CSSProperties;
  titleSize?: number;
  closeSize?: number;
}) {
  return (
    <div style={{ ...S.head, ...style }}>
      <span style={S.headTile}>{icon}</span>
      <div style={{ minWidth: 0 }}>
        <div style={{ ...S.headTitle, fontSize: titleSize }}>{title}</div>
        <div style={S.headSub}>{subtitle}</div>
      </div>
      <div style={{ flex: '1 1 0%' }} />
      <CloseButton onClick={onClose} size={closeSize} />
    </div>
  );
}

const REF_LIST: CSSProperties = {
  position: 'fixed',
  zIndex: 100000,
  boxSizing: 'border-box',
  padding: 8,
  background: 'var(--acc-solid)',
  borderRadius: 10,
  boxShadow: 'rgba(1,29,50,.18) 0 12px 32px, var(--acc-ring-soft) 0 0 0 1px inset',
  display: 'flex',
  flexDirection: 'column',
  gap: 8,
  fontFamily: REF_FONT,
};

/**
 * The reference's select list: a search box and the options, the selected one in mint with a tick.
 * Opens under `anchor`, as wide as it. Closes on pick, Escape or a click outside.
 */
export function RefList({
  anchor,
  options,
  current,
  onPick,
  onClose,
}: {
  anchor: HTMLElement;
  options: readonly { value: string; label: string }[];
  current: string;
  onPick: (value: string) => void;
  onClose: () => void;
}) {
  const t = useT(NS);
  const [q, setQ] = useState('');
  const [box, setBox] = useState(() => anchor.getBoundingClientRect());
  const list = useRef<HTMLDivElement>(null);
  const done = useRef(onClose);
  done.current = onClose;
  useLayoutEffect(() => {
    const place = () => setBox(anchor.getBoundingClientRect());
    window.addEventListener('resize', place);
    window.addEventListener('scroll', place, true);
    return () => {
      window.removeEventListener('resize', place);
      window.removeEventListener('scroll', place, true);
    };
  }, [anchor]);
  useEffect(() => {
    const off = (e: MouseEvent) => {
      const t = e.target as Node;
      if (list.current?.contains(t) || anchor.contains(t)) return;
      done.current();
    };
    const esc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        done.current();
      }
    };
    document.addEventListener('mousedown', off, true);
    document.addEventListener('keydown', esc, true);
    return () => {
      document.removeEventListener('mousedown', off, true);
      document.removeEventListener('keydown', esc, true);
    };
  }, [anchor]);
  const items = options.filter((o) => !q || o.label.toLowerCase().includes(q.toLowerCase()));
  return createPortal(
    <div
      ref={list}
      className="acc-ref-list"
      role="listbox"
      style={{ ...REF_VARS, ...REF_LIST, width: box.width, top: box.bottom + 4, left: box.left }}
    >
      <style>{REF_CSS}</style>
      <div
        style={{
          flexShrink: 0,
          display: 'flex',
          alignItems: 'center',
          gap: 8,
          height: 30,
          padding: '0 10px',
          boxSizing: 'border-box',
          borderRadius: 8,
          background: 'var(--eit-surface-sub)',
          boxShadow: 'var(--border-inset-control)',
        }}
      >
        <svg
          width="14"
          height="14"
          viewBox="0 0 24 24"
          fill="none"
          stroke="var(--eit-muted)"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <circle cx="11" cy="11" r="8" />
          <path d="m21 21-4.3-4.3" />
        </svg>
        <input
          type="text"
          autoFocus
          placeholder={t('common.search')}
          aria-label={t('common.searchOptions')}
          value={q}
          onChange={(e) => setQ(e.target.value)}
          style={{
            flex: '1 1 0%',
            minWidth: 0,
            border: 'none',
            outline: 'none',
            background: 'transparent',
            fontFamily: 'inherit',
            fontSize: 12,
            color: 'var(--acc-ink)',
          }}
        />
      </div>
      <div
        style={{
          maxHeight: 220,
          overflowY: 'auto',
          overflowX: 'hidden',
          display: 'flex',
          flexDirection: 'column',
          gap: 2,
        }}
      >
        {items.length === 0 && (
          <div style={{ padding: 8, fontSize: 12, color: 'var(--eit-muted)' }}>
            {t('common.noMatch')}
          </div>
        )}
        {items.map((o) => {
          const on = o.value === current;
          return (
            <div
              key={o.value}
              role="option"
              aria-selected={on}
              tabIndex={0}
              onClick={() => {
                onPick(o.value);
                onClose();
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onPick(o.value);
                  onClose();
                }
              }}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                minHeight: 30,
                flexShrink: 0,
                padding: '0 8px',
                borderRadius: 6,
                fontSize: 12,
                cursor: 'pointer',
                color: on ? 'var(--acc-sel-fg)' : 'var(--acc-ink)',
                fontWeight: on ? 600 : 400,
                background: on ? 'var(--acc-sel-bg)' : 'transparent',
              }}
            >
              <span
                style={{
                  flex: 1,
                  minWidth: 0,
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                }}
              >
                {o.label}
              </span>
              {on && (
                <span style={{ color: 'var(--acc-tick)' }}>
                  <svg
                    width="14"
                    height="14"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.4"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M20 6 9 17l-5-5" />
                  </svg>
                </span>
              )}
            </div>
          );
        })}
      </div>
    </div>,
    document.body,
  );
}

/** The user's photo, or (without one) the same circle with the initials in the brand gradient. */
export function RefPhoto({
  photo,
  initials,
  style,
}: {
  photo: string | null | undefined;
  initials: string;
  style: CSSProperties;
}) {
  const t = useT(NS);
  if (photo)
    return (
      <img
        src={photo}
        alt={t('common.photo')}
        style={{ ...style, objectFit: 'cover', borderRadius: '50%' }}
      />
    );
  return (
    <span
      aria-label={t('common.photo')}
      role="img"
      style={{
        ...style,
        display: 'grid',
        placeItems: 'center',
        borderRadius: '50%',
        background: 'var(--eit-grad-brand)',
        color: '#fff',
        fontWeight: 700,
        // a caller may set a smaller size (My Profile name card: 16px in the 44px circle, 24 Dec 2026)
        fontSize: style.fontSize ?? 22,
        textShadow: 'rgba(1,29,50,.35) 0 1px 2px',
      }}
    >
      {initials}
    </span>
  );
}
